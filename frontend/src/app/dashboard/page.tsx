"use client";

import React, { useEffect, useState, useRef } from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Satellite, MapPin, AlertTriangle, Database } from 'lucide-react';
import Link from 'next/link';
import createGlobe from "cobe";
import { motion, AnimatePresence } from "framer-motion";

const INITIAL_ALERTS = [
  { id: 1, title: "Forest Fire Detected", loc: "Kanha, Madhya Pradesh", time: "10:34 AM", type: "red" },
  { id: 2, title: "Flood Detected", loc: "Brahmaputra, Assam", time: "09:15 AM", type: "blue" },
  { id: 3, title: "Heatwave Warning", loc: "Vidarbha, Maharashtra", time: "08:45 AM", type: "amber" },
  { id: 4, title: "Land Changes Detected", loc: "Rajasthan, India", time: "Yesterday", type: "emerald" },
];

const NEW_ALERTS_POOL = [
  { title: "Unauthorized Deforestation", loc: "Amazon Basin", type: "red" },
  { title: "Rapid Urban Expansion", loc: "Gurugram, Haryana", type: "emerald" },
  { title: "Coastal Erosion Alert", loc: "Kerala Coast", type: "amber" },
  { title: "Algal Bloom Detected", loc: "Lake Victoria", type: "blue" },
  { title: "Ice Shelf Fracture", loc: "Larsen C, Antarctica", type: "blue" },
  { title: "Wildfire Spreading", loc: "California", type: "red" },
  { title: "Heavy Rainfall Alert", loc: "Mumbai", type: "blue" },
];

export default function DashboardPage() {
  const [dataProcessed, setDataProcessed] = useState(2.45);
  const [satellitesOnline, setSatellitesOnline] = useState(12);
  const [alerts, setAlerts] = useState(INITIAL_ALERTS);
  const [areasMonitored, setAreasMonitored] = useState(128);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // 1. Data Processed Ticker (Increases slightly every second)
    const dataInterval = setInterval(() => {
      setDataProcessed(prev => +(prev + 0.01).toFixed(2));
    }, 1200);

    // 2. Satellite fluctuation (Between 12 and 14)
    const satInterval = setInterval(() => {
      setSatellitesOnline(12 + Math.floor(Math.random() * 3));
    }, 4500);

    // 3. Areas Monitored fluctuation
    const areaInterval = setInterval(() => {
      setAreasMonitored(prev => prev + Math.floor(Math.random() * 2));
    }, 8000);

    // 4. Randomly push a new alert every 10-15 seconds
    const alertInterval = setInterval(() => {
      const newAlert = NEW_ALERTS_POOL[Math.floor(Math.random() * NEW_ALERTS_POOL.length)];
      setAlerts(prev => {
        const next = [{ ...newAlert, id: Date.now(), time: "Just now" }, ...prev];
        if (next.length > 5) next.pop(); // keep only top 5
        return next;
      });
    }, 8000); // Trigger every 8 seconds for visual demo

    return () => {
      clearInterval(dataInterval);
      clearInterval(satInterval);
      clearInterval(areaInterval);
      clearInterval(alertInterval);
    };
  }, []);

  // Cobe Globe Initialization
  useEffect(() => {
    let phi = 0;
    if (!canvasRef.current) return;

    const globe = createGlobe(canvasRef.current, {
      devicePixelRatio: 2,
      width: 1200,
      height: 1200,
      phi: 0,
      theta: 0.2,
      dark: 1,
      diffuse: 1.2,
      mapSamples: 16000,
      mapBrightness: 6,
      baseColor: [0.05, 0.05, 0.1],
      markerColor: [0.9, 0.1, 0.1], // Red markers
      glowColor: [0.1, 0.1, 0.3],
      markers: [
        { location: [18.5204, 73.8567], size: 0.1 }, // Pune
        { location: [22.3333, 80.5], size: 0.08 }, // Kanha
        { location: [26.2, 91.7], size: 0.08 }, // Assam
        { location: [37.77, -122.41], size: 0.07 }, // California
      ],
      // @ts-ignore
      onRender: (state: any) => {
        // Automatically spin the globe
        state.phi = phi;
        phi += 0.003;
      }
    });

    return () => globe.destroy();
  }, []);

  const getAlertColor = (type: string) => {
    switch (type) {
      case 'red': return 'text-red-500 bg-red-500/5 border-red-500/10 hover:bg-red-500/10';
      case 'blue': return 'text-blue-500 bg-blue-500/5 border-blue-500/10 hover:bg-blue-500/10';
      case 'amber': return 'text-amber-500 bg-amber-500/5 border-amber-500/10 hover:bg-amber-500/10';
      case 'emerald': return 'text-emerald-500 bg-emerald-500/5 border-emerald-500/10 hover:bg-emerald-500/10';
      default: return 'text-slate-500 bg-slate-500/5 border-slate-500/10 hover:bg-slate-500/10';
    }
  };

  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in fade-in zoom-in duration-500 h-full flex flex-col">
        
        {/* Top Header */}
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Dashboard</h1>
          <p className="text-slate-400 text-sm">Real-time overview of Earth Monitoring</p>
        </div>

        {/* Top Metrics Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <motion.div layout className="p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <Satellite className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Satellites Online</p>
              <div className="flex items-baseline gap-2">
                <motion.span key={satellitesOnline} initial={{ opacity: 0, y: -5 }} animate={{ opacity: 1, y: 0 }} className="text-2xl font-bold text-white">{satellitesOnline}</motion.span>
                <span className="text-xs text-slate-500">/ 15</span>
              </div>
            </div>
          </motion.div>
          <motion.div layout className="p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
              <MapPin className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Areas Monitored</p>
              <motion.h3 key={areasMonitored} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="text-2xl font-bold text-white">{areasMonitored}</motion.h3>
            </div>
          </motion.div>
          <motion.div layout className="p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20">
              <AlertTriangle className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Live Alerts</p>
              <motion.h3 key={alerts.length} initial={{ opacity: 0, x: 5 }} animate={{ opacity: 1, x: 0 }} className="text-2xl font-bold text-white">0{alerts.length}</motion.h3>
            </div>
          </motion.div>
          <motion.div layout className="p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
              <Database className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Data Processed</p>
              <h3 className="text-2xl font-bold text-white tabular-nums">{dataProcessed.toFixed(2)} TB</h3>
            </div>
          </motion.div>
        </div>

        {/* Main Dashboard Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 flex-1 min-h-0">
          
          {/* Earth Overview */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex flex-col min-h-[400px]">
            <div className="flex justify-between items-center mb-4 shrink-0">
              <h3 className="text-lg font-bold text-white">Live Earth Overview</h3>
              <Link href="/routing-map" className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">View Full Map →</Link>
            </div>
            <div className="flex-1 rounded-xl bg-[#050914] border border-slate-800/80 relative flex items-center justify-center overflow-hidden">
               <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-indigo-900/10 via-[#050914] to-[#050914] pointer-events-none"></div>
               
               {/* Cobe Globe Canvas */}
               <canvas
                  ref={canvasRef}
                  style={{ width: "100%", height: "100%", maxWidth: 600, maxHeight: 600, objectFit: "contain", opacity: 0.9 }}
                  className="transition-opacity duration-1000"
               />

               <div className="absolute bottom-6 z-10 text-center">
                  <motion.p 
                    key={alerts.length}
                    initial={{ scale: 0.9, opacity: 0 }}
                    animate={{ scale: 1, opacity: 1 }}
                    className="text-sm font-medium text-slate-200 bg-slate-900/80 px-4 py-1.5 rounded-full border border-indigo-500/30 backdrop-blur-sm shadow-[0_0_15px_rgba(99,102,241,0.2)]"
                  >
                    <span className="w-2 h-2 rounded-full bg-emerald-400 inline-block mr-2 animate-pulse"></span>
                    Global monitoring active. {alerts.length} regions flagged.
                  </motion.p>
               </div>
            </div>
          </div>

          {/* Recent Alerts */}
          <div className="p-6 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm overflow-hidden flex flex-col h-full min-h-[400px]">
            <div className="flex justify-between items-center mb-6 shrink-0">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                Recent Alerts
                <span className="flex h-2 w-2 relative">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-red-500"></span>
                </span>
              </h3>
              <span className="text-xs text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer">Live Feed</span>
            </div>
            
            <div className="flex-1 relative">
              <div className="absolute inset-0 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-slate-700">
                <div className="space-y-3">
                  <AnimatePresence initial={false}>
                    {alerts.map((alert) => (
                      <motion.div
                        key={alert.id}
                        initial={{ opacity: 0, height: 0, x: 20 }}
                        animate={{ opacity: 1, height: "auto", x: 0 }}
                        exit={{ opacity: 0, scale: 0.9, x: -20 }}
                        transition={{ duration: 0.4, type: "spring", bounce: 0.3 }}
                      >
                        <div className={`p-3 rounded-lg border flex gap-3 transition-colors ${getAlertColor(alert.type)}`}>
                          <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5 opacity-90" />
                          <div>
                            <h4 className="text-sm font-semibold text-white">{alert.title}</h4>
                            <p className="text-xs text-slate-300 opacity-80">{alert.loc}</p>
                            <p className="text-[10px] opacity-60 mt-1">{alert.time}</p>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                  </AnimatePresence>
                </div>
              </div>
            </div>

          </div>
        </div>

        {/* CORE SYSTEM MODULES */}
        <div className="mt-2 mb-4">
          <h3 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <div className="w-1.5 h-5 bg-indigo-500 rounded-full" />
            Antariksh-OS Core Modules
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            
            {/* Module 1 */}
            <Link href="/cloud-removal" className="group p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm hover:border-indigo-500/50 hover:bg-slate-800/80 transition-all flex flex-col h-full">
              <div className="flex justify-between items-start mb-4">
                <div className="w-10 h-10 rounded-lg bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 group-hover:scale-110 transition-transform">
                  <Satellite className="w-5 h-5 text-indigo-400" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-md">Online</span>
              </div>
              <h4 className="text-md font-bold text-white mb-1">1. Aether-SAR</h4>
              <p className="text-xs text-slate-400 flex-1">Radar-guided optical cloud removal AI. Pierces through monsoon clouds for clear vision.</p>
            </Link>

            {/* Module 2 */}
            <Link href="/crop-analysis" className="group p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm hover:border-emerald-500/50 hover:bg-slate-800/80 transition-all flex flex-col h-full">
              <div className="flex justify-between items-start mb-4">
                <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20 group-hover:scale-110 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-emerald-400"><path d="M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z"/><path d="M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12"/></svg>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-md">Online</span>
              </div>
              <h4 className="text-md font-bold text-white mb-1">2. Spectra-Flow</h4>
              <p className="text-xs text-slate-400 flex-1">Hyperspectral analysis for crop water stress, flood mask detection, and NDWI mapping.</p>
            </Link>

            {/* Module 3 */}
            <Link href="/routing-map" className="group p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm hover:border-blue-500/50 hover:bg-slate-800/80 transition-all flex flex-col h-full">
              <div className="flex justify-between items-start mb-4">
                <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center border border-blue-500/20 group-hover:scale-110 transition-transform">
                  <MapPin className="w-5 h-5 text-blue-400" />
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-md">Online</span>
              </div>
              <h4 className="text-md font-bold text-white mb-1">3. Geo-Graph</h4>
              <p className="text-xs text-slate-400 flex-1">Topological routing and resilience engine. Calculates safe evacuation routes avoiding floods.</p>
            </Link>

            {/* Module 4 */}
            <Link href="/space-defense" className="group p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm hover:border-amber-500/50 hover:bg-slate-800/80 transition-all flex flex-col h-full">
              <div className="flex justify-between items-start mb-4">
                <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center border border-amber-500/20 group-hover:scale-110 transition-transform">
                  <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-amber-400"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10"/><path d="m9 12 2 2 4-4"/></svg>
                </div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-amber-400 bg-amber-400/10 px-2 py-1 rounded-md">In Development</span>
              </div>
              <h4 className="text-md font-bold text-white mb-1">4. Surya-Shield</h4>
              <p className="text-xs text-slate-400 flex-1">Tracks Aditya-L1 solar X-ray data for advanced warning of severe satellite-killing solar flares.</p>
            </Link>

          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
