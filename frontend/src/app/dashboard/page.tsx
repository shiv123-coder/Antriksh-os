"use client";

import React, { useEffect, useState, useRef } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Satellite, Activity, Layers, ArrowUpRight } from "lucide-react";
import Link from "next/link";
import createGlobe from "cobe";
import { motion, AnimatePresence } from "framer-motion";

type AlertType = "red" | "blue" | "amber" | "emerald";

interface AlertItem {
  id: number;
  title: string;
  loc: string;
  time: string;
  type: AlertType;
}

const INITIAL_ALERTS: AlertItem[] = [
  { id: 1, title: "Forest fire detected", loc: "Kanha, Madhya Pradesh", time: "10:34", type: "red" },
  { id: 2, title: "Flood extent rising", loc: "Brahmaputra, Assam", time: "09:15", type: "blue" },
  { id: 3, title: "Canopy heatwave stress", loc: "Vidarbha, Maharashtra", time: "08:45", type: "amber" },
  { id: 4, title: "Land cover shift", loc: "Jaisalmer, Rajasthan", time: "Yesterday", type: "emerald" },
];

const NEW_ALERTS_POOL: Omit<AlertItem, "id" | "time">[] = [
  { title: "Canopy clearing detected", loc: "Western Ghats, Karnataka", type: "red" },
  { title: "Urban boundary expansion", loc: "Gurugram, Haryana", type: "emerald" },
  { title: "Coastal shoreline erosion", loc: "Kochi Coast, Kerala", type: "amber" },
  { title: "Reservoir algal bloom", loc: "Ujani Dam, Maharashtra", type: "blue" },
  { title: "Monsoon cloudburst cell", loc: "Mumbai Suburban", type: "blue" },
];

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

const lngToPhi = (lng: number) => -((lng * Math.PI) / 180) + Math.PI / 2;

export default function DashboardPage() {
  const [dataProcessed, setDataProcessed] = useState(2.45);
  const [satellitesOnline, setSatellitesOnline] = useState(12);
  const [alerts, setAlerts] = useState<AlertItem[]>(INITIAL_ALERTS);
  const [areasMonitored, setAreasMonitored] = useState(128);
  const [selectedStation, setSelectedStation] = useState(STATIONS[0]);
  const targetPhiRef = useRef(lngToPhi(STATIONS[0].coords[1]));
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const dataInterval = setInterval(() => {
      setDataProcessed((prev) => +(prev + 0.01).toFixed(2));
    }, 2400);

    const satInterval = setInterval(() => {
      setSatellitesOnline(12 + Math.floor(Math.random() * 3));
    }, 6000);

    const areaInterval = setInterval(() => {
      setAreasMonitored((prev) => prev + Math.floor(Math.random() * 2));
    }, 10000);

    const alertInterval = setInterval(() => {
      const sample = NEW_ALERTS_POOL[Math.floor(Math.random() * NEW_ALERTS_POOL.length)];
      const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
      setAlerts((prev) => [{ ...sample, id: Date.now(), time: now }, ...prev].slice(0, 5));
    }, 12000);

    return () => {
      clearInterval(dataInterval);
      clearInterval(satInterval);
      clearInterval(areaInterval);
      clearInterval(alertInterval);
    };
  }, []);

  useEffect(() => {
    targetPhiRef.current = lngToPhi(selectedStation.coords[1]);
  }, [selectedStation]);

  useEffect(() => {
    if (!canvasRef.current) return;
    let phi = targetPhiRef.current;
    let frameId = 0;

    const globe = createGlobe(canvasRef.current, {
      devicePixelRatio: 2,
      width: 1100,
      height: 1100,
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
      markers: STATIONS.map((s, idx) => ({
        location: s.coords,
        size: idx === 0 ? 0.08 : 0.05,
      })),
      arcs: STATIONS.slice(1).map((s) => ({
        from: STATIONS[0].coords,
        to: s.coords,
      })),
    });

    const tick = () => {
      const diff = targetPhiRef.current - phi;
      phi += diff * 0.06 + 0.0012;
      targetPhiRef.current += 0.0012;
      globe.update({ phi });
      frameId = window.requestAnimationFrame(tick);
    };
    frameId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(frameId);
      globe.destroy();
    };
  }, []);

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
              Orbital coverage, live telemetry alerts, and edge processing pipeline
            </p>
          </div>
          <span className="text-[12px] font-mono tabular-nums text-[#6b7487]">
            Focus {selectedStation.coords[0].toFixed(2)} N, {selectedStation.coords[1].toFixed(2)} E
          </span>
        </div>

        {/* Top Metric Strip (Numbers only per design system) */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-5 rounded-xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[13px] text-[#4b5565]">Satellites online</p>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-[30px] font-medium tabular-nums leading-none text-[#111827]">
                {satellitesOnline}
              </span>
              <span className="text-[13px] font-mono tabular-nums text-[#6b7487]">of 15</span>
            </div>
            <p className="mt-2 text-[12px] text-[#6b7487]">Sentinel-1 and Sentinel-2</p>
          </div>

          <div className="p-5 rounded-xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[13px] text-[#4b5565]">Areas monitored</p>
            <div className="mt-2 text-[30px] font-medium tabular-nums leading-none text-[#111827]">
              {areasMonitored}
            </div>
            <p className="mt-2 text-[12px] text-[#16a34a]">Active regional tiles</p>
          </div>

          <div className="p-5 rounded-xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[13px] text-[#4b5565]">Active alerts</p>
            <div className="mt-2 text-[30px] font-medium tabular-nums leading-none text-[#111827]">
              {alerts.length}
            </div>
            <p className="mt-2 text-[12px] text-[#6b7487]">Across monitored basins</p>
          </div>

          <div className="p-5 rounded-xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)]">
            <p className="text-[13px] text-[#4b5565]">Telemetry processed</p>
            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-[30px] font-medium tabular-nums leading-none text-[#111827]">
                {dataProcessed.toFixed(2)}
              </span>
              <span className="text-[14px] font-mono text-[#6b7487]">TB</span>
            </div>
            <p className="mt-2 text-[12px] text-[#6b7487]">Local edge archive</p>
          </div>
        </div>

        {/* Main Split: Daylight Globe (2/3) + Live Alert Feed (1/3) */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <section className="lg:col-span-2 p-6 rounded-2xl bg-[#ffffff] border border-[var(--hairline)] shadow-[0_1px_2px_rgba(0,0,0,0.04)] flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
              <div>
                <h3 className="text-[16px] font-medium text-[#111827]">Global station view</h3>
                <p className="text-[13px] text-[#4b5565]">Select a ground station to rotate orbit</p>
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

            <div className="relative flex-1 min-h-[340px] sm:min-h-[400px] rounded-xl bg-[#f5f7fa] border border-[var(--hairline)] flex items-center justify-center overflow-hidden">
              <canvas
                ref={canvasRef}
                style={{ width: "100%", height: "100%", maxWidth: 480, maxHeight: 480, objectFit: "contain" }}
              />
              <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between px-3.5 py-2 rounded-lg bg-[#ffffff]/90 backdrop-blur-sm border border-[var(--hairline)] text-[12px]">
                <span className="text-[#4b5565]">
                  Station <span className="font-medium text-[#111827]">{selectedStation.label}</span>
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
              <h3 className="text-[16px] font-medium text-[#111827]">Recent alerts</h3>
              <span className="text-[12px] font-mono text-[#6b7487]">Live feed</span>
            </div>

            <div className="flex-1 divide-y divide-[var(--hairline)]">
              <AnimatePresence initial={false}>
                {alerts.map((alert) => (
                  <motion.div
                    key={alert.id}
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
                    className="py-3 first:pt-1 last:pb-1 flex items-start justify-between gap-3"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className={`w-2 h-2 rounded-full mt-1.5 shrink-0 ${DOT_COLOR[alert.type]}`} />
                      <div className="min-w-0">
                        <p className="text-[14px] font-medium text-[#111827] truncate">{alert.title}</p>
                        <p className="text-[13px] text-[#4b5565] truncate">{alert.loc}</p>
                      </div>
                    </div>
                    <span className="text-[12px] font-mono tabular-nums text-[#6b7487] shrink-0">
                      {alert.time}
                    </span>
                  </motion.div>
                ))}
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
