import { NextRequest, NextResponse } from "next/server";
import {
  degreesLat,
  degreesLong,
  eciToGeodetic,
  gstime,
  propagate,
  twoline2satrec,
} from "satellite.js";

export const runtime = "nodejs";

export interface TelemetryAircraft {
  hex: string;
  callsign: string;
  type: string;
  lat: number;
  lng: number;
  altFt: number;
  speedKt: number;
  heading: number;
}

export interface TelemetryQuake {
  id: string;
  place: string;
  mag: number;
  lat: number;
  lng: number;
  time: number;
}

export interface TelemetrySatPos {
  name: string;
  group: "sentinel" | "station";
  lat: number;
  lng: number;
  altKm: number;
  trail: Array<{ lat: number; lng: number; altM: number }>;
}

function parseAndPropagateTle(
  raw: string,
  group: "sentinel" | "station",
  limit: number,
  now: Date
): TelemetrySatPos[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const out: TelemetrySatPos[] = [];
  for (let i = 0; i + 2 < lines.length && out.length < limit; i += 3) {
    const [name, line1, line2] = [lines[i], lines[i + 1], lines[i + 2]];
    if (!line1.startsWith("1 ") || !line2.startsWith("2 ")) continue;
    try {
      const satrec = twoline2satrec(line1, line2);
      const pv = propagate(satrec, now);
      if (!pv || typeof pv.position !== "object" || !pv.position) continue;
      const geo = eciToGeodetic(pv.position, gstime(now));
      const lat = degreesLat(geo.latitude);
      const lng = degreesLong(geo.longitude);
      const altKm = geo.height;
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(altKm)) continue;

      const trail: Array<{ lat: number; lng: number; altM: number }> = [];
      for (let m = -24; m <= 24; m += 4) {
        const t = new Date(now.getTime() + m * 60_000);
        const tpv = propagate(satrec, t);
        if (!tpv || typeof tpv.position !== "object" || !tpv.position) continue;
        const tGeo = eciToGeodetic(tpv.position, gstime(t));
        const tLat = degreesLat(tGeo.latitude);
        const tLng = degreesLong(tGeo.longitude);
        if (Number.isFinite(tLat) && Number.isFinite(tLng)) {
          trail.push({ lat: tLat, lng: tLng, altM: Math.max(100_000, tGeo.height * 1000) });
        }
      }
      out.push({ name, group, lat, lng, altKm, trail });
    } catch {
      // Skip malformed TLE records
    }
  }
  return out;
}

async function fetchTextWithTimeout(url: string, ms = 7000): Promise<string> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      next: { revalidate: 30 },
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.text();
  } finally {
    clearTimeout(timer);
  }
}

export async function GET(req: NextRequest) {
  const rawLat = parseFloat(req.nextUrl.searchParams.get("lat") ?? "18.5204");
  const rawLng = parseFloat(req.nextUrl.searchParams.get("lng") ?? "73.8567");
  if (!Number.isFinite(rawLat) || !Number.isFinite(rawLng) || Math.abs(rawLat) > 90 || Math.abs(rawLng) > 180) {
    return NextResponse.json({ detail: "Invalid coordinates" }, { status: 400 });
  }

  const lat = Number(rawLat.toFixed(4));
  const lng = Number(rawLng.toFixed(4));
  const now = new Date();

  const [adsbRes, sentinelRes, issRes, usgsRes] = await Promise.allSettled([
    fetchTextWithTimeout(`https://api.adsb.lol/v2/lat/${lat}/lon/${lng}/dist/120`, 7000),
    fetchTextWithTimeout("https://celestrak.org/NORAD/elements/gp.php?NAME=SENTINEL&FORMAT=tle", 7000),
    fetchTextWithTimeout("https://celestrak.org/NORAD/elements/gp.php?CATNR=25544&FORMAT=tle", 7000),
    fetchTextWithTimeout("https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/2.5_day.geojson", 7000),
  ]);

  let aircraft: TelemetryAircraft[] = [];
  if (adsbRes.status === "fulfilled") {
    try {
      const parsed = JSON.parse(adsbRes.value) as { ac?: Array<Record<string, unknown>> };
      aircraft = (parsed.ac ?? [])
        .filter((a) => typeof a.lat === "number" && typeof a.lon === "number")
        .slice(0, 35)
        .map((a) => ({
          hex: String(a.hex ?? ""),
          callsign: String(a.flight ?? a.r ?? a.hex ?? "AIRCRAFT").trim() || "AIRCRAFT",
          type: String(a.t ?? "ACFT"),
          lat: Number(a.lat),
          lng: Number(a.lon),
          altFt: typeof a.alt_baro === "number" ? a.alt_baro : 0,
          speedKt: typeof a.gs === "number" ? Math.round(a.gs) : 0,
          heading: typeof a.track === "number" ? a.track : 0,
        }));
    } catch {
      aircraft = [];
    }
  }

  const satellites: TelemetrySatPos[] = [];
  if (sentinelRes.status === "fulfilled") {
    satellites.push(...parseAndPropagateTle(sentinelRes.value, "sentinel", 10, now));
  }
  if (issRes.status === "fulfilled") {
    satellites.push(...parseAndPropagateTle(issRes.value, "station", 1, now));
  }

  let earthquakes: TelemetryQuake[] = [];
  if (usgsRes.status === "fulfilled") {
    try {
      const parsed = JSON.parse(usgsRes.value) as {
        features?: Array<{
          id?: string;
          properties?: { place?: string; mag?: number; time?: number };
          geometry?: { coordinates?: [number, number, number?] };
        }>;
      };
      earthquakes = (parsed.features ?? [])
        .filter((f) => Array.isArray(f.geometry?.coordinates) && f.geometry!.coordinates!.length >= 2)
        .slice(0, 25)
        .map((f) => ({
          id: String(f.id ?? ""),
          place: String(f.properties?.place ?? "Seismic event"),
          mag: Number(f.properties?.mag ?? 0),
          lng: Number(f.geometry!.coordinates![0]),
          lat: Number(f.geometry!.coordinates![1]),
          time: Number(f.properties?.time ?? 0),
        }));
    } catch {
      earthquakes = [];
    }
  }

  return NextResponse.json(
    {
      aircraft,
      satellites,
      earthquakes,
      fetchedAt: Date.now(),
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=20, stale-while-revalidate=40",
      },
    }
  );
}
