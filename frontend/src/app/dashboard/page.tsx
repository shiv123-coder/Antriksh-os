"use client";

import React, { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { Satellite, Activity, Layers, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import createGlobe, { type Marker } from "cobe";
import { motion, AnimatePresence } from "framer-motion";
import type {
  TelemetryAircraft,
  TelemetryQuake,
  TelemetrySatPos,
} from "@/app/api/telemetry/route";

type AlertType = "red" | "blue" | "amber" | "emerald";

interface TelemetrySnapshot {
  aircraft: TelemetryAircraft[];
  satellites: TelemetrySatPos[];
  earthquakes: TelemetryQuake[];
  fetchedAt: number;
}

const STATIONS = [
  { id: "pune", label: "Pune HQ", coords: [18.5204, 73.8567] as [number, number] },
  { id: "kanha", label: "Kanha", coords: [22.3333, 80.5] as [number, number] },
  { id: "assam", label: "Assam", coords: [26.2, 91.7] as [number, number] },
  { id: "california", label: "California", coords: [37.77, -122.41] as [number, number] },
];

const DOT_COLOR: Record<AlertType, string> = {
  red: "bg-[#dc2626]",
  blue: "bg-[#0066cc]",
  amber: "bg-[#d97706]",
  emerald: "bg-[#16a34a]",
};

const MODULES = [
  {
    step: "01",
    name: "Aether-SAR Cloud Removal",
    href: "/cloud-removal",
    status: "Ready",
    summary: "Sentinel-1 SAR + Sentinel-2 optical fusion for monsoon cloud removal",
    icon: Satellite,
  },
  {
    step: "02",
    name: "Epistemic Uncertainty",
    href: "/cloud-removal",
    status: "Ready",
    summary: "Per-pixel confidence heatmaps highlighting radar-reconstructed zones",
    icon: Activity,
  },
  {
    step: "03",
    name: "3D Terrain & Land Cover",
    href: "/cloud-removal",
    status: "Ready",
    summary: "NASA SRTM 3D elevation modeling and NDVI/NDWI surface classification",
    icon: Layers,
  },
];

const lngToPhi = (lng: number) => -Math.PI / 2 - (lng * Math.PI) / 180;

const STATION_MARKERS: Marker[] = STATIONS.map((s, idx) => ({
  location: s.coords,
  size: idx === 0 ? 0.08 : 0.05,
}));

export default function DashboardPage() {
  const apiUrl = process.env.NEXT_PUBLIC_AETHER_API_URL || "http://localhost:8000";
  const { user, role, loading: authLoading } = useAuth();
  const globeReady = !authLoading && Boolean(user && role);

  const [telemetry, setTelemetry] = useState<TelemetrySnapshot | null>(null);
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "waking" | "offline">("checking");
  const [selectedStation, setSelectedStation] = useState(STATIONS[0]);
  const targetPhiRef = useRef(lngToPhi(STATIONS[0].coords[1]));
  const markersRef = useRef<Marker[]>(STATION_MARKERS);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // Pre-warm inference backend and check real health once on mount
  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const wakeTimer = setTimeout(() => {
      if (active) setBackendStatus("waking");
    }, 2500);
    const timeoutTimer = setTimeout(() => controller.abort(), 65000);

    fetch(`${apiUrl}/api/health`, { cache: "no-store", signal: controller.signal })
      .then((res) => {
        if (active) setBackendStatus(res.ok ? "online" : "offline");
      })
      .catch(() => {
        if (active) setBackendStatus("offline");
      })
      .finally(() => {
        clearTimeout(wakeTimer);
        clearTimeout(timeoutTimer);
      });

    return () => {
      active = false;
      clearTimeout(wakeTimer);
      clearTimeout(timeoutTimer);
      controller.abort();
    };
  }, [apiUrl]);

  // Poll live telemetry (CelesTrak SGP4 satellites, ADS-B aircraft, USGS seismic feed)
  useEffect(() => {
    let active = true;
    const controller = new AbortController();

    const loadTelemetry = async () => {
      try {
        const res = await fetch(
          `/api/telemetry?lat=${selectedStation.coords[0].toFixed(4)}&lng=${selectedStation.coords[1].toFixed(4)}`,
          { signal: controller.signal }
        );
        if (!res.ok) return;
        const data = (await res.json()) as TelemetrySnapshot;
        if (!active) return;
        setTelemetry(data);
        markersRef.current = [
          ...STATION_MARKERS,
          ...(data.satellites ?? []).map((sat) => ({
            location: [sat.lat, sat.lng] as [number, number],
            size: sat.group === "station" ? 0.055 : 0.04,
            color: (sat.group === "station" ? [0.85, 0.47, 0.02] : [0.09, 0.64, 0.29]) as [number, number, number],
          })),
        ];
      } catch {
        // Ignore aborted or transient fetch errors cleanly
      }
    };

    loadTelemetry();
    const interval = setInterval(loadTelemetry, 30000);

    return () => {
      active = false;
      controller.abort();
      clearInterval(interval);
    };
  }, [selectedStation]);

  useEffect(() => {
    targetPhiRef.current = lngToPhi(selectedStation.coords[1]);
  }, [selectedStation]);

  useEffect(() => {
    if (!globeReady || !canvasRef.current) return;
    let phi = targetPhiRef.current;
    let frameId = 0;

    const globe = createGlobe(canvasRef.current, {
      devicePixelRatio: 2,
      width: 960,
      height: 960,
      phi,
      theta: 0.25,
      dark: 0,
      diffuse: 1.15,
      mapSamples: 16000,
      mapBrightness: 2.2,
      baseColor: [0.95, 0.96, 0.98],
      markerColor: [0.0, 0.4, 0.8],
      glowColor: [0.9, 0.93, 0.97],
      arcColor: [0.0, 0.4, 0.8],
      arcWidth: 0.4,
      arcHeight: 0.22,
      markers: markersRef.current,
      arcs: STATIONS.slice(1).map((s) => ({
        from: STATIONS[0].coords,
        to: s.coords,
      })),
    });

    const tick = () => {
      const rawDiff = targetPhiRef.current - phi;
      const shortest = Math.atan2(Math.sin(rawDiff), Math.cos(rawDiff));
      phi += shortest * 0.08 + 0.001;
      targetPhiRef.current += 0.001;
      globe.update({ phi, markers: markersRef.current });
      frameId = window.requestAnimationFrame(tick);
    };
    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      globe.destroy();
    };
  }, [globeReady]);

  const topQuakes = [...(telemetry?.earthquakes ?? [])]
    .sort((a, b) => b.time - a.time)
    .slice(0, 5);

  const backendLabel =
    backendStatus === "online"
      ? "Online"
      : backendStatus === "waking"
      ? "Waking"
      : backendStatus === "checking"
      ? "Checking"
      : "Offline";

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Page Header */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-[28px] font-medium tracking-[-0.02em] leading-[1.15] text-[#111827]">
              Mission overview
            </h2>
            <p className="text-[14px] text-[#4b5565] mt-1">
              Real-time SGP4 orbital tracking, ADS-B airspace, and USGS seismic feed
            </p>
          </div>
          <span className="text-[12px] font-mono tabular-nums text-[#6b7487]">
            Focus {selectedStation.coords[0].toFixed(2)} N, {selectedStation.coords[1].toFixed(2)} E
          </span>
        </div>

        {/* Top Metric Strip (Live feeds) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[13px] text-[#4b5565]">Tracked spacecraft</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-[30px] font-medium tabular-nums leading-none text-[#111827]">
                {telemetry ? telemetry.satellites.length : "—"}
              </span>
              <span className="text-[13px] font-mono text-[#6b7487]">SGP4 live</span>
            </div>
            <p className="mt-2 text-[12px] text-[#6b7487]">Sentinel fleet &amp; ISS via CelesTrak</p>
          </div>

          <div className="p-5 rounded-xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[13px] text-[#4b5565]">Live flights nearby</p>
            <div className="mt-2 text-[30px] font-medium tabular-nums leading-none text-[#111827]">
              {telemetry ? telemetry.aircraft.length : "—"}
            </div>
            <p className="mt-2 text-[12px] text-[#16a34a]">ADS-B within 120 NM of {selectedStation.label}</p>
          </div>

          <div className="p-5 rounded-xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[13px] text-[#4b5565]">Global M2.5+ quakes</p>
            <div className="mt-2 text-[30px] font-medium tabular-nums leading-none text-[#111827]">
              {telemetry ? telemetry.earthquakes.length : "—"}
            </div>
            <p className="mt-2 text-[12px] text-[#6b7487]">USGS 24h seismic feed</p>
          </div>

          <div className="p-5 rounded-xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[13px] text-[#4b5565]">Aether-SAR engine</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span
                className={`text-[24px] font-medium leading-none ${
                  backendStatus === "online"
                    ? "text-[#16a34a]"
                    : backendStatus === "offline"
                    ? "text-[#dc2626]"
                    : "text-[#111827]"
                }`}
              >
                {backendLabel}
              </span>
            </div>
            <p className="mt-2 text-[12px] text-[#6b7487]">DualHeadUNet ONNX API</p>
          </div>
        </div>

        {/* Main Split: Daylight Globe (2/3) + Live USGS Seismic Feed (1/3) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-[16px] font-medium text-[#111827]">Global station view</h3>
                <p className="text-[13px] text-[#4b5565]">
                  Ground hubs (blue) and live tracked satellites (green)
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 bg-[#f5f7fa] p-1 rounded-lg border border-[var(--hairline)]">
                {STATIONS.map((station) => {
                  const active = selectedStation.id === station.id;
                  return (
                    <button
                      key={station.id}
                      type="button"
                      onClick={() => setSelectedStation(station)}
                      className={`px-2.5 h-7 rounded-md text-[12px] transition-colors ${
                        active
                          ? "bg-[#ffffff] text-[#111827] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                          : "text-[#4b5565] hover:text-[#111827]"
                      }`}
                    >
                      {station.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="relative flex-1 min-h-[340px] sm:min-h-[420px] rounded-xl bg-[#f5f7fa] border border-[var(--hairline)] flex items-center justify-center overflow-hidden p-4">
              <div className="w-[320px] sm:w-[420px] max-w-full aspect-square">
                <canvas
                  ref={canvasRef}
                  style={{ width: "100%", height: "100%" }}
                />
              </div>
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between px-3.5 py-2 rounded-lg bg-[#ffffff]/90 backdrop-blur-sm border border-[var(--hairline)] text-[12px]">
                <span className="text-[#4b5565]">
                  Station <span className="font-medium text-[#111827]">{selectedStation.label}</span>
                  {telemetry && (
                    <span className="ml-2 font-mono text-[#6b7487]">
                      · {telemetry.satellites.length} sats · {telemetry.aircraft.length} flights
                    </span>
                  )}
                </span>
                <Link
                  href="/cloud-removal"
                  className="inline-flex items-center gap-1 text-[#0066cc] hover:text-[#0052a3] font-medium transition-colors"
                >
                  Open cloud removal
                  <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                </Link>
              </div>
            </div>
          </section>

          <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[16px] font-medium text-[#111827]">Live seismic events</h3>
              <span className="text-[12px] font-mono text-[#6b7487]">USGS feed</span>
            </div>

            <div className="flex-1 divide-y divide-[var(--hairline)]">
              <AnimatePresence initial={false}>
                {topQuakes.length === 0 ? (
                  <p className="py-4 text-[13px] text-[#6b7487]">
                    {telemetry ? "No recent M2.5+ events reported." : "Loading live USGS seismic feed..."}
                  </p>
                ) : (
                  topQuakes.map((q) => {
                    const sev: AlertType = q.mag >= 5.0 ? "red" : q.mag >= 4.0 ? "amber" : "blue";
                    const timeStr = q.time
                      ? new Date(q.time).toLocaleTimeString([], {
                          hour: "2-digit",
                          minute: "2-digit",
                          hour12: false,
                        })
                      : "—";
                    return (
                      <motion.div
                        key={q.id}
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                        className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                      >
                        <div className="flex items-start gap-3 min-w-0">
                          <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${DOT_COLOR[sev]}`} />
                          <div className="min-w-0">
                            <p className="text-[14px] font-medium text-[#111827] truncate">
                              M{q.mag.toFixed(1)} earthquake
                            </p>
                            <p className="text-[13px] text-[#4b5565] truncate">{q.place}</p>
                          </div>
                        </div>
                        <span className="text-[12px] font-mono tabular-nums text-[#6b7487] shrink-0">
                          {timeStr}
                        </span>
                      </motion.div>
                    );
                  })
                )}
              </AnimatePresence>
            </div>
          </section>
        </div>

        {/* Core Capabilities */}
        <section className="space-y-3">
          <h3 className="text-[16px] font-medium text-[#111827]">Aether-SAR capabilities</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {MODULES.map((mod) => {
              const Icon = mod.icon;
              return (
                <Link
                  key={mod.step}
                  href={mod.href}
                  className="group p-5 rounded-xl bg-[#ffffff] border border-[var(--hairline)] hover:border-[#111827]/20 shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div className="w-9 h-9 rounded-lg bg-[#f5f7fa] border border-[var(--hairline)] flex items-center justify-center text-[#111827] group-hover:text-[#0066cc] transition-colors">
                        <Icon className="w-4 h-4" strokeWidth={1.5} />
                      </div>
                      <span className="text-[12px] font-mono text-[#6b7487]">
                        {mod.step} · {mod.status}
                      </span>
                    </div>
                    <h4 className="text-[15px] font-medium text-[#111827] group-hover:text-[#0066cc] transition-colors">
                      {mod.name}
                    </h4>
                    <p className="mt-1.5 text-[13px] leading-relaxed text-[#4b5565]">
                      {mod.summary}
                    </p>
                  </div>
                  <div className="inline-flex items-center gap-1 text-[13px] font-medium text-[#0066cc]">
                    Open workspace
                    <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
                  </div>
                </Link>
              );
            })}
          </div>
        </section>
      </div>
    </DashboardLayout>
  );
}
