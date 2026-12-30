"use client";

import { useState, useEffect } from "react";
import dynamic from "next/dynamic";
import { auth } from "@/lib/firebase";
import {
  CloudRain,
  Link2,
  MapPin,
  Activity,
  Crosshair,
  Layers,
  Eye,
  Maximize2,
  SlidersHorizontal,
  Globe,
  Plane,
  ZoomIn,
  ZoomOut,
  X,
  Download,
} from "lucide-react";
import DashboardLayout from "@/components/DashboardLayout";
import {
  OFFLINE_SAR_PREVIEW,
  OFFLINE_OPTICAL_CLOUDY_PREVIEW,
  OFFLINE_CLOUD_FREE_PREVIEW,
} from "@/lib/offlinePreviews";
import type {
  TelemetryAircraft,
  TelemetryQuake,
  TelemetrySatPos,
} from "@/app/api/telemetry/route";

const AetherMap = dynamic(() => import("@/components/AetherMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#f5f7fa] rounded-xl">
      <div className="text-center">
        <div className="w-6 h-6 rounded-full border-2 border-[#111827]/15 border-t-[#0066cc] animate-spin mx-auto mb-2" />
        <p className="text-[#4b5565] text-[13px]">Loading map</p>
      </div>
    </div>
  ),
});

const Terrain3D = dynamic(() => import("@/components/Terrain3D"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#f5f7fa]">
      <div className="text-center">
        <div className="w-6 h-6 rounded-full border-2 border-[#111827]/15 border-t-[#0066cc] animate-spin mx-auto mb-2" />
        <p className="text-[#4b5565] text-[12px]">Loading 3D elevation</p>
      </div>
    </div>
  ),
});

const GodsEye3D = dynamic(() => import("@/components/GodsEye3D"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#0b1120] rounded-xl">
      <div className="text-center">
        <div className="w-6 h-6 rounded-full border-2 border-white/20 border-t-[#38bdf8] animate-spin mx-auto mb-2" />
        <p className="text-white/75 text-[13px]">Booting 3D globe...</p>
      </div>
    </div>
  ),
});

interface CloudRemovalResult {
  sar_url?: string;
  optical_url?: string;
  cloud_free_url: string;
  uncertainty_url?: string;
  mode?: string;
  sar_date?: string | null;
  optical_date?: string | null;
  radius_m?: number;
  buffer_km?: number;
}

interface AlphaEarthInsight {
  latest_year: number;
  baseline_year: number;
  embedding_url: string;
  change_url?: string | null;
  changed_pct: number;
  mean_shift: number;
}

interface LandAnalysis {
  farmland: number;
  urban: number;
  water: number;
  vegetation: number;
  segmentation_url?: string | null;
  alpha_earth?: AlphaEarthInsight | null;
}

interface TerrainData {
  heightmap_url: string;
  min_elev: number;
  max_elev: number;
}

export default function AetherSarPage() {
  const today = new Date();
  const prior30 = new Date(today);
  prior30.setDate(today.getDate() - 30);
  const fmt = (d: Date) => d.toISOString().split("T")[0];

  const apiUrl = process.env.NEXT_PUBLIC_AETHER_API_URL || "http://localhost:8000";

  const [activeTab, setActiveTab] = useState<"live" | "pair">("live");
  const [lat, setLat] = useState("18.5204");
  const [lng, setLng] = useState("73.8567");
  const [dateStart, setDateStart] = useState(fmt(prior30));
  const [dateEnd, setDateEnd] = useState(fmt(today));
  const [sarPairUrl, setSarPairUrl] = useState("");
  const [opticalPairUrl, setOpticalPairUrl] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<CloudRemovalResult | null>(null);
  const [isOfflineMock, setIsOfflineMock] = useState(false);
  const [flyTrigger, setFlyTrigger] = useState(0);
  const [showOverlay, setShowOverlay] = useState(true);
  const [showResults, setShowResults] = useState(false);
  const [landAnalysis, setLandAnalysis] = useState<LandAnalysis | null>(null);
  const [terrainData, setTerrainData] = useState<TerrainData | null>(null);
  const [pipelineSpeed, setPipelineSpeed] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [gpsNote, setGpsNote] = useState("");
  const [enhancedUrl, setEnhancedUrl] = useState<string | null>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);
  const [enhanceError, setEnhanceError] = useState("");
  const [pairError, setPairError] = useState("");
  const [compareView, setCompareView] = useState(false);
  const [comparePos, setComparePos] = useState(55);
  const [preferCloudy, setPreferCloudy] = useState(false);
  const [windowPreset, setWindowPreset] = useState<"latest30" | "cloudy30" | "monsoon" | "custom">("latest30");
  const [passLabel, setPassLabel] = useState("Latest orbital pass");
  const [radiusM, setRadiusM] = useState<800 | 1200 | 5000>(1200);
  const [activeRadiusM, setActiveRadiusM] = useState<number>(1200);
  const [lightbox, setLightbox] = useState<{
    title: string;
    url: string;
    compareUrl?: string;
  } | null>(null);
  const [lightboxZoom, setLightboxZoom] = useState(1);
  const [lightboxSplit, setLightboxSplit] = useState(55);
  const [lightboxCompare, setLightboxCompare] = useState(false);
  const [overlayOpacity, setOverlayOpacity] = useState(0.85);
  const [mapMode, setMapMode] = useState<"2d" | "3d">("2d");
  const [showTelemetry, setShowTelemetry] = useState(true);
  const [telemetry, setTelemetry] = useState<{
    aircraft: TelemetryAircraft[];
    satellites: TelemetrySatPos[];
    earthquakes: TelemetryQuake[];
  }>({ aircraft: [], satellites: [], earthquakes: [] });
  const [backendStatus, setBackendStatus] = useState<"checking" | "online" | "waking" | "offline">("checking");

  const getAuthHeaders = async (): Promise<Record<string, string>> => {
    const token = await auth.currentUser?.getIdToken();
    if (!token) {
      throw new Error("Authentication required");
    }
    return {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    };
  };

  const isValidHttpsUrl = (value: string): boolean => {
    try {
      return new URL(value.trim()).protocol === "https:";
    } catch {
      return false;
    }
  };

  const fetchWithTimeout = async (url: string, init: RequestInit, timeoutMs = 95000) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      return await fetch(url, { ...init, signal: controller.signal });
    } finally {
      clearTimeout(timer);
    }
  };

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

  const parseCoord = (raw: string): number | null => {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    const val = Number(trimmed);
    return Number.isFinite(val) ? val : null;
  };

  const formatApiError = (detail: unknown, fallback: string): string => {
    if (typeof detail === "string" && detail) return detail;
    if (Array.isArray(detail) && detail.length > 0) {
      const first = detail[0] as { msg?: string };
      if (first?.msg) return first.msg;
    }
    return fallback;
  };

  const numLat = parseCoord(lat) ?? 18.5204;
  const numLng = parseCoord(lng) ?? 73.8567;

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      fetch(`/api/telemetry?lat=${numLat.toFixed(4)}&lng=${numLng.toFixed(4)}`)
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (active && data) {
            setTelemetry({
              aircraft: data.aircraft ?? [],
              satellites: data.satellites ?? [],
              earthquakes: data.earthquakes ?? [],
            });
          }
        })
        .catch(() => { });
    }, 450);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [numLat, numLng]);

  const handleLocationChange = (newLat: number, newLng: number) => {
    setLat(newLat.toFixed(4));
    setLng(newLng.toFixed(4));
  };

  const getLiveLocation = () => {
    if (!("geolocation" in navigator)) {
      setGpsStatus("error");
      setGpsNote("Geolocation unavailable in this browser");
      return;
    }
    setGpsStatus("loading");
    setGpsNote("");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLat(position.coords.latitude.toFixed(4));
        setLng(position.coords.longitude.toFixed(4));
        setGpsStatus("done");
        setFlyTrigger((prev) => prev + 1);
        setTimeout(() => setGpsStatus("idle"), 3000);
      },
      (err) => {
        setGpsStatus("error");
        setGpsNote(
          err.code === 1
            ? "Location permission denied"
            : err.code === 2
              ? "Position unavailable"
              : "Location request timed out"
        );
        setTimeout(() => setGpsStatus("idle"), 4000);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleFetch = async () => {
    const parsedLat = parseCoord(lat);
    const parsedLng = parseCoord(lng);
    if (
      parsedLat === null ||
      parsedLng === null ||
      parsedLat < -90 ||
      parsedLat > 90 ||
      parsedLng < -180 ||
      parsedLng > 180 ||
      dateStart < "2015-01-01" ||
      dateStart > dateEnd
    ) {
      setIsOfflineMock(true);
      setResult({
        sar_url: OFFLINE_SAR_PREVIEW,
        optical_url: OFFLINE_OPTICAL_CLOUDY_PREVIEW,
        cloud_free_url: OFFLINE_CLOUD_FREE_PREVIEW,
        mode: "Local preview (Invalid coordinates or date range)",
      });
      setShowResults(true);
      return;
    }

    setIsLoading(true);
    setResult(null);
    setLandAnalysis(null);
    setTerrainData(null);
    setEnhancedUrl(null);
    setEnhanceError("");
    setShowResults(false);
    setIsOfflineMock(false);

    const startTime = performance.now();
    setFlyTrigger((prev) => prev + 1);

    try {
      const headers = await getAuthHeaders();
      const payload = {
        lat: parsedLat,
        lng: parsedLng,
        date_start: dateStart,
        date_end: dateEnd,
        prefer_cloudy: preferCloudy,
        radius_m: radiusM,
      };

      const [res, landRes, terrainRes] = await Promise.all([
        fetchWithTimeout(`${apiUrl}/api/fetch_live`, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        }),
        fetchWithTimeout(`${apiUrl}/api/analyze_land`, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        }).catch(() => null),
        fetchWithTimeout(`${apiUrl}/api/fetch_3d`, {
          method: "POST",
          headers,
          body: JSON.stringify(payload),
        }).catch(() => null),
      ]);

      const data = await res.json();
      if (res.ok) {
        setPassLabel(
          windowPreset === "cloudy30"
            ? "Cloudiest 30d pass"
            : windowPreset === "monsoon"
              ? "Monsoon window pass"
              : preferCloudy
                ? "Cloudy window pass"
                : "Latest orbital pass"
        );
        setResult(data);
        setActiveRadiusM(data.radius_m || (data.buffer_km ? data.buffer_km * 1000 : radiusM));
        if (landRes && landRes.ok) setLandAnalysis(await landRes.json());
        if (terrainRes && terrainRes.ok) setTerrainData(await terrainRes.json());
        setPipelineSpeed(Math.round(performance.now() - startTime));
        setShowResults(true);
      } else {
        throw new Error(formatApiError(data.detail, "Backend error"));
      }
    } catch (err) {
      await new Promise((r) => setTimeout(r, 600));
      setIsOfflineMock(true);
      const reason = err instanceof Error && err.message ? err.message : "Backend offline";
      setResult({
        sar_url: OFFLINE_SAR_PREVIEW,
        optical_url: OFFLINE_OPTICAL_CLOUDY_PREVIEW,
        cloud_free_url: OFFLINE_CLOUD_FREE_PREVIEW,
        mode: `Local preview (${reason})`,
      });
      setPipelineSpeed(Math.round(performance.now() - startTime));
      setShowResults(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handlePairPredict = async () => {
    setPairError("");
    if (!sarPairUrl || !opticalPairUrl) return;
    if (!isValidHttpsUrl(sarPairUrl) || !isValidHttpsUrl(opticalPairUrl)) {
      setPairError("Both SAR and optical URLs must be valid https:// URLs.");
      return;
    }

    setIsLoading(true);
    setResult(null);
    setLandAnalysis(null);
    setTerrainData(null);
    setEnhancedUrl(null);
    setEnhanceError("");
    setShowResults(false);
    setIsOfflineMock(false);

    const startTime = performance.now();

    try {
      const headers = await getAuthHeaders();
      const res = await fetchWithTimeout(`${apiUrl}/api/predict`, {
        method: "POST",
        headers,
        body: JSON.stringify({ sar_url: sarPairUrl.trim(), optical_url: opticalPairUrl.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(formatApiError(data.detail, "Inference failed"));
      setResult({
        sar_url: sarPairUrl.trim(),
        optical_url: opticalPairUrl.trim(),
        cloud_free_url: data.cloud_free_url,
        uncertainty_url: data.uncertainty_url,
        mode: data.mode,
      });
      setPipelineSpeed(Math.round(performance.now() - startTime));
      setShowResults(true);
    } catch {
      setIsOfflineMock(true);
      setResult({
        sar_url: sarPairUrl.trim() || OFFLINE_SAR_PREVIEW,
        optical_url: opticalPairUrl.trim() || OFFLINE_OPTICAL_CLOUDY_PREVIEW,
        cloud_free_url: OFFLINE_CLOUD_FREE_PREVIEW,
        mode: "Offline preview",
      });
      setPipelineSpeed(Math.round(performance.now() - startTime));
      setShowResults(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnhance = async () => {
    if (!result?.cloud_free_url) return;
    setIsEnhancing(true);
    setEnhanceError("");
    try {
      const headers = await getAuthHeaders();
      const res = await fetchWithTimeout(
        `${apiUrl}/api/enhance`,
        {
          method: "POST",
          headers,
          body: JSON.stringify({ image_url: result.cloud_free_url }),
        },
        45000
      );
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || "Upscale failed");
      }
      setEnhancedUrl(data.enhanced_url);
    } catch (err) {
      setEnhanceError(err instanceof Error ? err.message : "Image upscale failed");
    } finally {
      setIsEnhancing(false);
    }
  };

  const primaryCloudFree = enhancedUrl || result?.cloud_free_url || OFFLINE_CLOUD_FREE_PREVIEW;

  return (
    <DashboardLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-[28px] font-medium tracking-[-0.02em] text-[#111827]">
              Cloud removal
            </h2>
            <p className="text-[14px] text-[#4b5565] mt-1">
              Radar-guided optical reconstruction via Sentinel-1 VV and Sentinel-2 RGB
            </p>
          </div>
          <div className="flex items-center gap-3 text-[12px] font-mono text-[#6b7487]">
            {result?.mode ? (
              <span>{result.mode}</span>
            ) : (
              <span className="inline-flex items-center gap-1.5">
                <span
                  className={`w-1.5 h-1.5 rounded-full ${backendStatus === "online"
                      ? "bg-[#16a34a]"
                      : backendStatus === "offline"
                        ? "bg-[#dc2626]"
                        : "bg-[#d97706] animate-pulse"
                    }`}
                />
                {backendStatus === "online"
                  ? "Backend ready"
                  : backendStatus === "waking"
                    ? "Waking cloud backend..."
                    : backendStatus === "offline"
                      ? "Local preview mode"
                      : "Connecting backend..."}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Controls Column */}
          <div className="lg:col-span-4 space-y-4">
            <section className="p-5 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5">
              <div className="grid grid-cols-2 gap-1 bg-[#f5f7fa] p-1 rounded-xl border border-[var(--hairline)]">
                <button
                  type="button"
                  onClick={() => setActiveTab("live")}
                  className={`flex items-center justify-center gap-1.5 h-8 rounded-lg text-[13px] transition-colors ${activeTab === "live"
                      ? "bg-[#ffffff] text-[#111827] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                      : "text-[#4b5565] hover:text-[#111827]"
                    }`}
                >
                  <MapPin className="w-4 h-4" strokeWidth={1.5} />
                  Live region
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("pair")}
                  className={`flex items-center justify-center gap-1.5 h-8 rounded-lg text-[13px] transition-colors ${activeTab === "pair"
                      ? "bg-[#ffffff] text-[#111827] font-medium shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                      : "text-[#4b5565] hover:text-[#111827]"
                    }`}
                >
                  <Link2 className="w-4 h-4" strokeWidth={1.5} />
                  Image pair
                </button>
              </div>

              {activeTab === "live" ? (
                <div className="space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[13px] font-medium text-[#111827]">Coordinates</span>
                      <button
                        type="button"
                        onClick={getLiveLocation}
                        disabled={gpsStatus === "loading"}
                        className="text-[12px] text-[#0066cc] hover:text-[#0052a3] inline-flex items-center gap-1 transition-colors disabled:opacity-50"
                      >
                        <Crosshair className="w-3.5 h-3.5" strokeWidth={1.5} />
                        {gpsStatus === "loading"
                          ? "Locating..."
                          : gpsStatus === "done"
                            ? "Location updated"
                            : "Use device GPS"}
                      </button>
                    </div>
                    {gpsNote && <p className="text-[12px] text-[#dc2626] mb-1.5">{gpsNote}</p>}
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label htmlFor="sar-lat" className="text-[12px] text-[#6b7487] mb-1 block">
                          Latitude
                        </label>
                        <input
                          id="sar-lat"
                          type="text"
                          value={lat}
                          onChange={(e) => setLat(e.target.value)}
                          className="w-full h-9 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3 text-[13px] font-mono tabular-nums text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff]"
                        />
                      </div>
                      <div>
                        <label htmlFor="sar-lng" className="text-[12px] text-[#6b7487] mb-1 block">
                          Longitude
                        </label>
                        <input
                          id="sar-lng"
                          type="text"
                          value={lng}
                          onChange={(e) => setLng(e.target.value)}
                          className="w-full h-9 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3 text-[13px] font-mono tabular-nums text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff]"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <span className="text-[13px] font-medium text-[#111827] block mb-1.5">
                      Acquisition window
                    </span>
                    <div className="grid grid-cols-3 gap-1.5 mb-2">
                      <button
                        type="button"
                        onClick={() => {
                          const now = new Date();
                          const p30 = new Date(now);
                          p30.setDate(now.getDate() - 30);
                          setDateStart(fmt(p30));
                          setDateEnd(fmt(now));
                          setPreferCloudy(false);
                          setWindowPreset("latest30");
                        }}
                        className={`h-7 px-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap transition-colors ${windowPreset === "latest30"
                            ? "bg-[#0066cc]/10 text-[#0066cc] border-[#0066cc]/30"
                            : "bg-[#f5f7fa] text-[#4b5565] border-[var(--hairline)] hover:text-[#111827]"
                          }`}
                      >
                        Latest 30d
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const now = new Date();
                          const p30 = new Date(now);
                          p30.setDate(now.getDate() - 30);
                          setDateStart(fmt(p30));
                          setDateEnd(fmt(now));
                          setPreferCloudy(true);
                          setWindowPreset("cloudy30");
                        }}
                        className={`h-7 px-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap transition-colors ${windowPreset === "cloudy30"
                            ? "bg-[#0066cc]/10 text-[#0066cc] border-[#0066cc]/30"
                            : "bg-[#f5f7fa] text-[#4b5565] border-[var(--hairline)] hover:text-[#111827]"
                          }`}
                      >
                        Cloudiest 30d
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setDateStart("2026-07-01");
                          setDateEnd("2026-08-15");
                          setPreferCloudy(true);
                          setWindowPreset("monsoon");
                        }}
                        className={`h-7 px-1.5 rounded-lg text-[11px] font-medium border whitespace-nowrap transition-colors ${windowPreset === "monsoon"
                            ? "bg-[#0066cc]/10 text-[#0066cc] border-[#0066cc]/30"
                            : "bg-[#f5f7fa] text-[#4b5565] border-[var(--hairline)] hover:text-[#111827]"
                          }`}
                      >
                        Monsoon clouds
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={dateStart}
                        onChange={(e) => {
                          setDateStart(e.target.value);
                          setWindowPreset("custom");
                        }}
                        aria-label="Start date"
                        className="h-9 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-2.5 text-[13px] font-mono tabular-nums text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff]"
                      />
                      <input
                        type="date"
                        value={dateEnd}
                        onChange={(e) => {
                          setDateEnd(e.target.value);
                          setWindowPreset("custom");
                        }}
                        aria-label="End date"
                        className="h-9 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-2.5 text-[13px] font-mono tabular-nums text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[13px] font-medium text-[#111827]">Spatial zoom</span>
                      <span className="text-[11px] font-mono text-[#6b7487]">
                        {radiusM === 800
                          ? "Max block (10m)"
                          : radiusM === 1200
                          ? "Houses (10m)"
                          : "City wide"}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { value: 800, label: "800 m" },
                          { value: 1200, label: "1.2 km" },
                          { value: 5000, label: "5 km" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => setRadiusM(opt.value)}
                          className={`h-8 rounded-lg text-[12px] font-medium border transition-colors ${
                            radiusM === opt.value
                              ? "bg-[#0066cc]/10 text-[#0066cc] border-[#0066cc]/30"
                              : "bg-[#f5f7fa] text-[#4b5565] border-[var(--hairline)] hover:text-[#111827]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2 pt-1">
                    <button
                      type="button"
                      onClick={() => setFlyTrigger((prev) => prev + 1)}
                      className="w-full h-9 rounded-lg bg-[#f5f7fa] hover:bg-[#eceff4] border border-[var(--hairline-strong)] text-[13px] font-medium text-[#111827] transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <MapPin className="w-4 h-4 text-[#4b5565]" strokeWidth={1.5} />
                      Center map on coordinates
                    </button>

                    <button
                      type="button"
                      onClick={handleFetch}
                      disabled={isLoading}
                      className="w-full h-10 rounded-lg bg-[#0066cc] hover:bg-[#0052a3] text-white text-[13px] font-medium transition-[background-color,transform] duration-150 active:scale-[0.98] disabled:opacity-50 inline-flex items-center justify-center gap-2"
                    >
                      <CloudRain className="w-4 h-4" strokeWidth={1.5} />
                      {isLoading ? "Processing scene..." : "Fetch and remove clouds"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div>
                    <label htmlFor="pair-sar" className="text-[13px] font-medium text-[#111827] mb-1 block">
                      SAR image URL
                    </label>
                    <input
                      id="pair-sar"
                      type="url"
                      value={sarPairUrl}
                      onChange={(e) => setSarPairUrl(e.target.value)}
                      placeholder="https://.../sar_vv.png"
                      className="w-full h-9 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3 text-[13px] text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff]"
                    />
                  </div>
                  <div>
                    <label htmlFor="pair-opt" className="text-[13px] font-medium text-[#111827] mb-1 block">
                      Cloudy optical URL
                    </label>
                    <input
                      id="pair-opt"
                      type="url"
                      value={opticalPairUrl}
                      onChange={(e) => setOpticalPairUrl(e.target.value)}
                      placeholder="https://.../optical_rgb.png"
                      className="w-full h-9 bg-[#f5f7fa] border border-[var(--hairline-strong)] rounded-lg px-3 text-[13px] text-[#111827] focus:outline-none focus:border-[#0066cc] focus:bg-[#ffffff]"
                    />
                  </div>
                  {pairError && <p className="text-[12px] text-[#dc2626]">{pairError}</p>}
                  <button
                    type="button"
                    onClick={handlePairPredict}
                    disabled={isLoading || !sarPairUrl || !opticalPairUrl}
                    className="w-full h-10 rounded-lg bg-[#0066cc] hover:bg-[#0052a3] text-white text-[13px] font-medium transition-colors disabled:opacity-50"
                  >
                    {isLoading ? "Running inference..." : "Run pair inference"}
                  </button>
                </div>
              )}
            </section>

            <section className="p-5 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
              <div className="flex items-center gap-2 text-[14px] font-medium text-[#111827]">
                <Activity className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                Telemetry
              </div>
              <div className="space-y-2.5 text-[13px]">
                <div className="flex justify-between">
                  <span className="text-[#4b5565]">Architecture</span>
                  <span className="font-mono text-[#111827]">DualHead-UNet</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4b5565]">Round-trip</span>
                  <span className="font-mono tabular-nums text-[#111827]">
                    {pipelineSpeed !== null ? `${pipelineSpeed} ms` : "Idle"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4b5565]">Ground sampling</span>
                  <span className="font-mono tabular-nums text-[#111827]">
                    {activeRadiusM <= 900
                      ? "10 m · 0.8 km"
                      : activeRadiusM <= 1500
                      ? "10 m · 1.2 km"
                      : "19 m · 5.0 km"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4b5565]">Live OSINT</span>
                  <span className="font-mono tabular-nums text-[#111827]">
                    {telemetry.aircraft.length} flights · {telemetry.satellites.length} sats
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#4b5565]">Sensors</span>
                  <span className="font-mono text-[#111827]">S1/S2 + AlphaEarth</span>
                </div>
              </div>
            </section>

            <section className="p-5 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-3">
              <div className="flex items-center gap-2 text-[14px] font-medium text-[#111827]">
                <Layers className="w-4 h-4 text-[#0066cc]" strokeWidth={1.5} />
                Map layers
              </div>
              <button
                type="button"
                onClick={() => setShowTelemetry(!showTelemetry)}
                className={`w-full h-9 px-3 rounded-lg border text-[13px] flex items-center justify-between transition-colors ${showTelemetry
                    ? "bg-[#0066cc]/8 border-[#0066cc]/25 text-[#0052a3] font-medium"
                    : "bg-[#f5f7fa] border-[var(--hairline-strong)] text-[#4b5565]"
                  }`}
              >
                <span className="inline-flex items-center gap-2">
                  <Plane className="w-4 h-4" strokeWidth={1.5} />
                  Live flights &amp; quakes
                </span>
                <span className="font-mono text-[12px]">{showTelemetry ? "On" : "Off"}</span>
              </button>
              {result && (
                <>
                  <button
                    type="button"
                    onClick={() => setShowOverlay(!showOverlay)}
                    className={`w-full h-9 px-3 rounded-lg border text-[13px] flex items-center justify-between transition-colors ${showOverlay
                        ? "bg-[#0066cc]/8 border-[#0066cc]/25 text-[#0052a3] font-medium"
                        : "bg-[#f5f7fa] border-[var(--hairline-strong)] text-[#4b5565]"
                      }`}
                  >
                    <span className="inline-flex items-center gap-2">
                      <Eye className="w-4 h-4" strokeWidth={1.5} />
                      Cloud-free footprint
                    </span>
                    <span className="font-mono text-[12px]">{showOverlay ? "Visible" : "Hidden"}</span>
                  </button>
                  {showOverlay && (
                    <div className="flex items-center gap-2.5 pt-0.5">
                      <span className="text-[12px] text-[#6b7487]">Opacity</span>
                      <input
                        type="range"
                        min={20}
                        max={100}
                        value={Math.round(overlayOpacity * 100)}
                        onChange={(e) => setOverlayOpacity(Number(e.target.value) / 100)}
                        aria-label="Overlay opacity"
                        className="flex-1 accent-[#0066cc]"
                      />
                      <span className="text-[11px] font-mono tabular-nums text-[#4b5565] w-9 text-right">
                        {Math.round(overlayOpacity * 100)}%
                      </span>
                    </div>
                  )}
                </>
              )}
            </section>
          </div>

          {/* Map & Results Column */}
          <div className="lg:col-span-8 space-y-6">
              <div className="rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] p-2 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-1">
                  <div className="inline-flex items-center gap-1 bg-[#f5f7fa] p-0.5 rounded-lg border border-[var(--hairline)]">
                    <button
                      type="button"
                      onClick={() => setMapMode("2d")}
                      className={`px-3 py-1 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${mapMode === "2d"
                          ? "bg-[#ffffff] text-[#111827] shadow-[0_1px_2px_rgba(0,0,0,0.06)]"
                          : "text-[#4b5565] hover:text-[#111827]"
                        }`}
                    >
                      <Layers className="w-3.5 h-3.5" strokeWidth={1.5} />
                      2D Aerial Map
                    </button>
                    <button
                      type="button"
                      onClick={() => setMapMode("3d")}
                      className={`px-3 py-1 rounded-md text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${mapMode === "3d"
                          ? "bg-[#0066cc] text-white"
                          : "text-[#4b5565] hover:text-[#111827]"
                        }`}
                    >
                      <Globe className="w-3.5 h-3.5" strokeWidth={1.5} />
                      God&apos;s Eye 3D Globe
                    </button>
                  </div>
                  <span className="text-[11px] font-mono text-[#6b7487]">
                    {mapMode === "3d"
                      ? "Cesium 3D · Esri / Google 3D Tiles · SGP4 Satellites"
                      : "Esri 0.5m Aerial / OSM · Exact ROI overlay"}
                  </span>
                </div>
                <div className="h-[460px]">
                  {mapMode === "2d" ? (
                    <AetherMap
                      lat={numLat}
                      lng={numLng}
                      radiusM={activeRadiusM}
                      onLocationChange={handleLocationChange}
                      cloudFreeUrl={showOverlay ? result?.cloud_free_url : null}
                      overlayOpacity={overlayOpacity}
                      aircraft={telemetry.aircraft}
                      earthquakes={telemetry.earthquakes}
                      showTelemetry={showTelemetry}
                      isLoading={isLoading}
                      flyTrigger={flyTrigger}
                    />
                  ) : (
                    <GodsEye3D
                      lat={numLat}
                      lng={numLng}
                      radiusM={activeRadiusM}
                      cloudFreeUrl={showOverlay ? result?.cloud_free_url : null}
                      aircraft={showTelemetry ? telemetry.aircraft : []}
                      satellites={showTelemetry ? telemetry.satellites : []}
                      earthquakes={showTelemetry ? telemetry.earthquakes : []}
                    />
                  )}
                </div>
              </div>

              {result && showResults && (
                <section className="p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <h3 className="text-[16px] font-medium text-[#111827]">Reconstruction output</h3>
                      <p className="text-[13px] text-[#4b5565]">
                        Compare cloudy optical input with radar-fused reconstruction
                      </p>
                      {(result.sar_date || result.optical_date) && (
                        <p className="mt-1 text-[11px] font-mono text-[#6b7487]">
                          {passLabel} ·{" "}
                          {result.sar_date ? `SAR ${result.sar_date}` : ""}
                          {result.sar_date && result.optical_date ? " · " : ""}
                          {result.optical_date ? `Optical ${result.optical_date}` : ""}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setCompareView(!compareView)}
                        className={`h-8 px-3 rounded-lg border text-[12px] font-medium inline-flex items-center gap-1.5 transition-colors ${compareView
                            ? "bg-[#0066cc] text-white border-[#0066cc]"
                            : "bg-[#f5f7fa] text-[#111827] border-[var(--hairline-strong)] hover:bg-[#eceff4]"
                          }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5" strokeWidth={1.5} />
                        {compareView ? "Grid view" : "Split compare"}
                      </button>
                      {!enhancedUrl && (
                        <button
                          type="button"
                          onClick={handleEnhance}
                          disabled={isEnhancing || isOfflineMock}
                          className="h-8 px-3 rounded-lg bg-[#f5f7fa] hover:bg-[#eceff4] border border-[var(--hairline-strong)] text-[12px] font-medium text-[#111827] inline-flex items-center gap-1.5 transition-colors disabled:opacity-50"
                        >
                          <Maximize2 className="w-3.5 h-3.5" strokeWidth={1.5} />
                          {isEnhancing ? "Upscaling..." : "ESRGAN upscale"}
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setShowResults(false)}
                        className="h-8 px-2.5 text-[12px] text-[#6b7487] hover:text-[#111827] transition-colors"
                      >
                        Hide
                      </button>
                    </div>
                  </div>

                  {enhanceError && (
                    <div className="px-3.5 py-2 rounded-lg bg-red-50 border border-red-200 text-[12px] text-[#dc2626]">
                      {enhanceError}
                    </div>
                  )}

                  {compareView ? (
                    <div className="space-y-3">
                      <div className="relative h-72 sm:h-80 rounded-xl overflow-hidden border border-[var(--hairline)] bg-[#f5f7fa] select-none">
                        <img
                          src={primaryCloudFree}
                          alt="Cloud-free reconstruction"
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        <img
                          src={result.optical_url || OFFLINE_OPTICAL_CLOUDY_PREVIEW}
                          alt="Cloudy optical input"
                          style={{ clipPath: `inset(0 ${100 - comparePos}% 0 0)` }}
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                        <div
                          style={{ left: `${comparePos}%` }}
                          className="absolute top-0 bottom-0 w-0.5 bg-white ring-1 ring-[#111827]/15"
                        />
                        <span className="absolute top-3 left-3 px-2 py-1 rounded-md bg-[#ffffff]/90 border border-[var(--hairline)] text-[11px] font-medium text-[#111827]">
                          Cloudy optical
                        </span>
                        <span className="absolute top-3 right-3 px-2 py-1 rounded-md bg-[#ffffff]/90 border border-[var(--hairline)] text-[11px] font-medium text-[#0066cc]">
                          Cloud-free
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-[12px] text-[#6b7487]">Comparison split</span>
                        <input
                          type="range"
                          min={0}
                          max={100}
                          value={comparePos}
                          onChange={(e) => setComparePos(Number(e.target.value))}
                          aria-label="Before and after split position"
                          className="flex-1 accent-[#0066cc]"
                        />
                        <span className="text-[12px] font-mono tabular-nums text-[#4b5565] w-10 text-right">
                          {comparePos}%
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div
                      className={`grid grid-cols-1 gap-4 ${result.uncertainty_url ? "md:grid-cols-4" : "md:grid-cols-3"
                        }`}
                    >
                      <figure className="rounded-xl overflow-hidden border border-[var(--hairline)] bg-[#f5f7fa]">
                        <figcaption className="px-3 py-2 text-[12px] font-medium text-[#4b5565] border-b border-[var(--hairline)] bg-[#ffffff]">
                          SAR VV input
                        </figcaption>
                        <img
                          src={result.sar_url || OFFLINE_SAR_PREVIEW}
                          alt="SAR VV input"
                          onClick={() => {
                            setLightboxZoom(1);
                            setLightboxCompare(false);
                            setLightbox({
                              title: "SAR VV Input",
                              url: result.sar_url || OFFLINE_SAR_PREVIEW,
                            });
                          }}
                          onError={(e) => {
                            e.currentTarget.src = OFFLINE_SAR_PREVIEW;
                          }}
                          className="w-full h-44 object-cover cursor-zoom-in hover:opacity-95 transition-opacity"
                        />
                      </figure>

                      <figure className="rounded-xl overflow-hidden border border-[var(--hairline)] bg-[#f5f7fa]">
                        <figcaption className="px-3 py-2 text-[12px] font-medium text-[#4b5565] border-b border-[var(--hairline)] bg-[#ffffff]">
                          Optical input
                        </figcaption>
                        <img
                          src={result.optical_url || OFFLINE_OPTICAL_CLOUDY_PREVIEW}
                          alt="Cloudy optical input"
                          onClick={() => {
                            setLightboxZoom(1);
                            setLightboxCompare(false);
                            setLightbox({
                              title: "Optical Input",
                              url: result.optical_url || OFFLINE_OPTICAL_CLOUDY_PREVIEW,
                            });
                          }}
                          onError={(e) => {
                            e.currentTarget.src = OFFLINE_OPTICAL_CLOUDY_PREVIEW;
                          }}
                          className="w-full h-44 object-cover cursor-zoom-in hover:opacity-95 transition-opacity"
                        />
                      </figure>

                      <figure className="rounded-xl overflow-hidden border border-[#0066cc]/35 bg-[#f5f7fa]">
                        <figcaption className="px-3 py-2 text-[12px] font-medium text-[#0066cc] border-b border-[var(--hairline)] bg-[#ffffff] flex items-center justify-between">
                          <span>Cloud-free output</span>
                          <button
                            type="button"
                            onClick={() => {
                              setLightboxZoom(1);
                              setLightboxCompare(false);
                              setLightbox({
                                title: enhancedUrl ? "Cloud-free Output (Upscaled)" : "Cloud-free Output",
                                url: primaryCloudFree,
                                compareUrl: result.optical_url || OFFLINE_OPTICAL_CLOUDY_PREVIEW,
                              });
                            }}
                            className="font-mono text-[11px] hover:underline"
                          >
                            {enhancedUrl ? "Upscaled · Inspect" : "Inspect"}
                          </button>
                        </figcaption>
                        <img
                          src={primaryCloudFree}
                          alt="Cloud-free output"
                          onClick={() => {
                            setLightboxZoom(1);
                            setLightboxCompare(false);
                            setLightbox({
                              title: enhancedUrl ? "Cloud-free Output (Upscaled)" : "Cloud-free Output",
                              url: primaryCloudFree,
                              compareUrl: result.optical_url || OFFLINE_OPTICAL_CLOUDY_PREVIEW,
                            });
                          }}
                          onError={(e) => {
                            e.currentTarget.src = OFFLINE_CLOUD_FREE_PREVIEW;
                          }}
                          className="w-full h-44 object-cover cursor-zoom-in hover:opacity-95 transition-opacity"
                        />
                      </figure>

                      {result.uncertainty_url && (
                        <figure className="rounded-xl overflow-hidden border border-[var(--hairline)] bg-[#f5f7fa]">
                          <figcaption className="px-3 py-2 text-[12px] font-medium text-[#4b5565] border-b border-[var(--hairline)] bg-[#ffffff]">
                            Epistemic uncertainty
                          </figcaption>
                          <img
                            src={result.uncertainty_url}
                            alt="Epistemic uncertainty map"
                            onClick={() => {
                              setLightboxZoom(1);
                              setLightboxCompare(false);
                              setLightbox({
                                title: "Epistemic Uncertainty Heatmap",
                                url: result.uncertainty_url!,
                              });
                            }}
                            className="w-full h-44 object-cover cursor-zoom-in hover:opacity-95 transition-opacity"
                          />
                        </figure>
                      )}
                    </div>
                  )}

                  {landAnalysis && (
                    <div className="pt-5 border-t border-[var(--hairline)] space-y-4">
                      <h4 className="text-[15px] font-medium text-[#111827]">
                        Land cover and terrain
                      </h4>
                      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                        <div className="rounded-xl overflow-hidden border border-[var(--hairline)] bg-[#f5f7fa] relative h-56">
                          {terrainData ? (
                            <>
                              <Terrain3D
                                colorUrl={result.cloud_free_url}
                                heightmapUrl={terrainData.heightmap_url}
                                minElev={terrainData.min_elev}
                                maxElev={terrainData.max_elev}
                              />
                              <span className="absolute top-2.5 left-2.5 bg-[#ffffff]/90 px-2 py-0.5 rounded border border-[var(--hairline)] text-[11px] font-mono text-[#111827] pointer-events-none">
                                NASA SRTM DEM
                              </span>
                            </>
                          ) : (
                            <div className="h-full flex items-center justify-center text-[12px] text-[#6b7487]">
                              Elevation unavailable
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl overflow-hidden border border-[var(--hairline)] bg-[#f5f7fa] relative h-56">
                          {landAnalysis.segmentation_url ? (
                            <>
                              <img
                                src={result.optical_url || OFFLINE_OPTICAL_CLOUDY_PREVIEW}
                                alt="Optical base"
                                className="absolute inset-0 w-full h-full object-cover opacity-55"
                              />
                              <img
                                src={landAnalysis.segmentation_url}
                                alt="Semantic classification"
                                className="absolute inset-0 w-full h-full object-cover mix-blend-multiply opacity-85"
                              />
                              <span className="absolute top-2.5 left-2.5 bg-[#ffffff]/90 px-2 py-0.5 rounded border border-[var(--hairline)] text-[11px] font-mono text-[#111827]">
                                NDVI + NDWI mask
                              </span>
                            </>
                          ) : (
                            <div className="h-full flex items-center justify-center text-[12px] text-[#6b7487]">
                              Segmentation unavailable
                            </div>
                          )}
                        </div>

                        <div className="rounded-xl border border-[var(--hairline)] bg-[#f5f7fa] p-4 min-h-56 flex flex-col justify-between">
                          <div className="flex items-center justify-between mb-2">
                            <span className="text-[13px] font-medium text-[#111827]">
                              Class distribution
                            </span>
                            <span className="text-[11px] font-mono text-[#6b7487]">
                              {activeRadiusM <= 2000 ? "10 m scale" : "30 m scale"}
                            </span>
                          </div>
                          <div className="space-y-2.5">
                            {[
                              { label: "Farmland", val: landAnalysis.farmland, bar: "bg-[#16a34a]" },
                              { label: "Urban and barren", val: landAnalysis.urban, bar: "bg-[#6b7487]" },
                              { label: "Water bodies", val: landAnalysis.water, bar: "bg-[#0066cc]" },
                              { label: "Dense forest", val: landAnalysis.vegetation, bar: "bg-[#15803d]" },
                            ].map((row) => (
                              <div key={row.label} className="space-y-1">
                                <div className="flex justify-between text-[12px]">
                                  <span className="text-[#4b5565]">{row.label}</span>
                                  <span className="font-mono tabular-nums text-[#111827]">
                                    {row.val}%
                                  </span>
                                </div>
                                <div className="w-full h-1.5 bg-[#e5e7eb] rounded-full overflow-hidden">
                                  <div className={`h-full rounded-full ${row.bar}`} style={{ width: `${row.val}%` }} />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </div>

                      {landAnalysis.alpha_earth && (
                        <div className="pt-2 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <h5 className="text-[14px] font-medium text-[#111827]">
                              AlphaEarth Foundations (DeepMind 64-D annual embeddings)
                            </h5>
                            <span className="text-[11px] font-mono text-[#6b7487]">
                              10 m native · Optical + SAR + LiDAR fusion
                            </span>
                          </div>
                          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                            <div className="rounded-xl overflow-hidden border border-[var(--hairline)] bg-[#f5f7fa] relative h-52">
                              <img
                                src={landAnalysis.alpha_earth.embedding_url}
                                alt="AlphaEarth 64-D semantic embedding projection"
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute top-2.5 left-2.5 bg-[#ffffff]/90 px-2 py-0.5 rounded border border-[var(--hairline)] text-[11px] font-mono text-[#111827]">
                                A00–A02 ({landAnalysis.alpha_earth.latest_year})
                              </span>
                            </div>

                            <div className="rounded-xl overflow-hidden border border-[var(--hairline)] bg-[#0f172a] relative h-52">
                              {landAnalysis.alpha_earth.change_url ? (
                                <>
                                  <img
                                    src={landAnalysis.alpha_earth.change_url}
                                    alt="AlphaEarth multi-year cosine shift heatmap"
                                    className="w-full h-full object-cover"
                                  />
                                  <span className="absolute top-2.5 left-2.5 bg-[#ffffff]/90 px-2 py-0.5 rounded border border-[var(--hairline)] text-[11px] font-mono text-[#111827]">
                                    Shift {landAnalysis.alpha_earth.baseline_year} → {landAnalysis.alpha_earth.latest_year}
                                  </span>
                                </>
                              ) : (
                                <div className="h-full flex items-center justify-center text-[12px] text-white/60">
                                  Single-year archive only
                                </div>
                              )}
                            </div>

                            <div className="rounded-xl border border-[var(--hairline)] bg-[#f5f7fa] p-4 flex flex-col justify-between">
                              <div>
                                <p className="text-[13px] font-medium text-[#111827]">
                                  Multi-year land shift
                                </p>
                                <p className="text-[12px] text-[#4b5565] mt-1 leading-relaxed">
                                  Cloud-immune cosine distance across 64 semantic dimensions from{" "}
                                  {landAnalysis.alpha_earth.baseline_year} to{" "}
                                  {landAnalysis.alpha_earth.latest_year}.
                                </p>
                              </div>
                              <div className="space-y-2 pt-3 border-t border-[var(--hairline)] text-[12px]">
                                <div className="flex justify-between">
                                  <span className="text-[#4b5565]">Significant shift area</span>
                                  <span className="font-mono font-medium tabular-nums text-[#0066cc]">
                                    {landAnalysis.alpha_earth.changed_pct}%
                                  </span>
                                </div>
                                <div className="flex justify-between">
                                  <span className="text-[#4b5565]">Mean cosine drift</span>
                                  <span className="font-mono tabular-nums text-[#111827]">
                                    {landAnalysis.alpha_earth.mean_shift}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </section>
              )}
            </div>
          </div>
        </div>

        {lightbox && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightbox.title}
            className="fixed inset-0 z-50 bg-[#0b1120]/90 backdrop-blur-sm flex flex-col p-4 sm:p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 text-white pb-3 border-b border-white/15">
              <div className="flex items-center gap-3">
                <h3 className="text-[15px] font-medium">{lightbox.title}</h3>
                <span className="text-[12px] font-mono text-white/60">
                  {lightboxZoom}x zoom
                </span>
              </div>
              <div className="flex items-center gap-2">
                {lightbox.compareUrl && (
                  <button
                    type="button"
                    onClick={() => setLightboxCompare((v) => !v)}
                    className={`h-8 px-3 rounded-lg text-[12px] font-medium border transition-colors ${
                      lightboxCompare
                        ? "bg-[#0066cc] text-white border-[#0066cc]"
                        : "bg-white/10 text-white border-white/20 hover:bg-white/15"
                    }`}
                  >
                    {lightboxCompare ? "Single view" : "Split compare"}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setLightboxZoom((z) => Math.max(1, +(z - 0.5).toFixed(1)))}
                  aria-label="Zoom out"
                  className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20"
                >
                  <ZoomOut className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => setLightboxZoom((z) => Math.min(4, +(z + 0.5).toFixed(1)))}
                  aria-label="Zoom in"
                  className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
                <a
                  href={lightbox.url}
                  download={`${lightbox.title.toLowerCase().replace(/\s+/g, "_")}.png`}
                  target="_blank"
                  rel="noreferrer"
                  className="h-8 px-3 rounded-lg bg-white/10 hover:bg-white/20 border border-white/20 text-[12px] inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Save
                </a>
                <button
                  type="button"
                  onClick={() => setLightbox(null)}
                  aria-label="Close lightbox"
                  className="h-8 px-2.5 rounded-lg bg-white/10 hover:bg-red-500/80 border border-white/20"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto flex items-center justify-center pt-4">
              <div
                style={{ transform: `scale(${lightboxZoom})`, transformOrigin: "center" }}
                className="relative max-w-2xl w-full aspect-square rounded-xl overflow-hidden border border-white/20 bg-black transition-transform duration-150"
              >
                <img
                  src={lightbox.url}
                  alt={lightbox.title}
                  className="w-full h-full object-contain"
                />
                {lightboxCompare && lightbox.compareUrl && (
                  <>
                    <img
                      src={lightbox.compareUrl}
                      alt="Original optical input"
                      style={{ clipPath: `inset(0 ${100 - lightboxSplit}% 0 0)` }}
                      className="absolute inset-0 w-full h-full object-contain"
                    />
                    <div
                      style={{ left: `${lightboxSplit}%` }}
                      className="absolute top-0 bottom-0 w-0.5 bg-white"
                    />
                  </>
                )}
              </div>
            </div>

            {lightboxCompare && lightbox.compareUrl && (
              <div className="max-w-lg w-full mx-auto pt-3 flex items-center gap-3 text-white text-[12px]">
                <span>Optical</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={lightboxSplit}
                  onChange={(e) => setLightboxSplit(Number(e.target.value))}
                  aria-label="Lightbox comparison split"
                  className="flex-1 accent-[#38bdf8]"
                />
                <span>Cloud-free</span>
              </div>
            )}
          </div>
        )}
    </DashboardLayout>
  );
}
