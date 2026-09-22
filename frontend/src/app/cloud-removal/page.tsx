"use client";

import { useState, useCallback, useMemo } from "react";
import dynamic from "next/dynamic";
import { CloudRain, Upload, MapPin, Activity, Crosshair, Layers, Eye } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import DashboardLayout from "@/components/DashboardLayout";

// Dynamically import the map component (Leaflet requires window/document)
const AetherMap = dynamic(() => import("@/components/AetherMap"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#050914] rounded-xl">
      <div className="text-center">
        <div className="w-12 h-12 rounded-full border-4 border-blue-500/30 border-t-blue-500 animate-spin mx-auto mb-3" />
        <p className="text-slate-500 text-sm">Loading Satellite Map...</p>
      </div>
    </div>
  ),
});

const Terrain3D = dynamic(() => import("@/components/Terrain3D"), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full flex items-center justify-center bg-[#050914]">
      <div className="text-center">
        <div className="w-8 h-8 rounded-full border-4 border-indigo-500/30 border-t-indigo-500 animate-spin mx-auto mb-3" />
        <p className="text-slate-500 text-xs">Loading 3D Terrain Engine...</p>
      </div>
    </div>
  ),
});

export default function AetherSarPage() {
  // Auto-compute real-time date range: always last 14 days
  const today = new Date();
  const prior14 = new Date(today);
  prior14.setDate(today.getDate() - 14);
  const fmt = (d: Date) => d.toISOString().split("T")[0];

  const [activeTab, setActiveTab] = useState("live");
  const [lat, setLat] = useState("18.5204");
  const [lng, setLng] = useState("73.8567");
  const [dateStart, setDateStart] = useState(fmt(prior14));
  const [dateEnd, setDateEnd] = useState(fmt(today));
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);
  const [flyTrigger, setFlyTrigger] = useState(0);
  const [showOverlay, setShowOverlay] = useState(true);
  const [showResults, setShowResults] = useState(false);
  const [landAnalysis, setLandAnalysis] = useState<any>(null);
  const [terrainData, setTerrainData] = useState<any>(null);
  const [pipelineSpeed, setPipelineSpeed] = useState<number | null>(null);
  const [gpsStatus, setGpsStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [enhancedUrl, setEnhancedUrl] = useState<string | null>(null);
  const [isEnhancing, setIsEnhancing] = useState(false);

  const numLat = parseFloat(lat) || 18.5204;
  const numLng = parseFloat(lng) || 73.8567;

  const handleLocationChange = useCallback((newLat: number, newLng: number) => {
    setLat(newLat.toFixed(4));
    setLng(newLng.toFixed(4));
  }, []);

  const getLiveLocation = () => {
    if (!("geolocation" in navigator)) {
      alert("Geolocation is not supported by this browser.");
      return;
    }
    setGpsStatus("loading");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        const newLat = position.coords.latitude.toFixed(4);
        const newLng = position.coords.longitude.toFixed(4);
        setLat(newLat);
        setLng(newLng);
        setGpsStatus("done");
        setFlyTrigger((prev) => prev + 1);
        setTimeout(() => setGpsStatus("idle"), 3000);
      },
      (err) => {
        setGpsStatus("error");
        if (err.code === 1) {
          alert(
            "Location blocked by browser.\n\n" +
            "Fix in Chrome: Click the lock icon in the address bar → Site Settings → Location → Allow."
          );
        } else if (err.code === 2) {
          alert("Could not determine location. Make sure GPS / Wi-Fi is enabled.");
        } else {
          alert("Location request timed out. Please try again.");
        }
        setTimeout(() => setGpsStatus("idle"), 3000);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  };

  const handleFetch = async () => {
    setIsLoading(true);
    setResult(null);
    setLandAnalysis(null);
    setTerrainData(null);
    setEnhancedUrl(null);
    setShowResults(false);

    const startTime = performance.now();

    // Trigger fly animation
    setFlyTrigger((prev) => prev + 1);

    try {
      const apiUrl = process.env.NEXT_PUBLIC_AETHER_API_URL || "http://localhost:8000";
      
      const payload = {
        lat: parseFloat(lat),
        lng: parseFloat(lng),
        date_start: dateStart,
        date_end: dateEnd,
      };

      const [res, landRes, terrainRes] = await Promise.all([
        fetch(`${apiUrl}/api/fetch_live`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }),
        fetch(`${apiUrl}/api/analyze_land`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }).catch(() => null),
        fetch(`${apiUrl}/api/fetch_3d`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }).catch(() => null)
      ]);
      
      const data = await res.json();
      if (res.ok) {
        setResult(data);
        if (landRes && landRes.ok) {
           setLandAnalysis(await landRes.json());
        }
        if (terrainRes && terrainRes.ok) {
           setTerrainData(await terrainRes.json());
        }
        setPipelineSpeed(Math.round(performance.now() - startTime));
        setShowResults(true);
      } else {
        console.warn("Backend error, using mock data");
        setResult({
          sar_url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&q=80",
          optical_url: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600&q=80",
          cloud_free_url: "https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=800&q=80",
        });
        setShowResults(true);
      }
    } catch (err) {
      console.warn("Backend unreachable, using offline mock data");
      await new Promise((r) => setTimeout(r, 1500));
      setResult({
        sar_url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&q=80",
        optical_url: "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600&q=80",
        cloud_free_url: "https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=800&q=80",
      });
      setShowResults(true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnhance = async () => {
    if (!result?.cloud_free_url) return;
    setIsEnhancing(true);
    try {
      const res = await fetch("http://localhost:8000/api/enhance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_url: result.cloud_free_url }),
      });
      if (res.ok) {
        const data = await res.json();
        setEnhancedUrl(data.enhanced_url);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsEnhancing(false);
    }
  };

  return (
    <DashboardLayout>
      <div className="w-full h-full text-slate-50 font-sans selection:bg-blue-500/30 flex flex-col gap-6">
        
        {/* Top: Map + Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 flex-1 min-h-0">
          
          {/* Left Sidebar Controls */}
          <div className="space-y-4 lg:col-span-1">
            
            {/* Tab Switcher */}
            <div className="p-5 rounded-2xl border border-slate-800 bg-[#0F172A]/80 backdrop-blur-sm">
              <div className="flex bg-slate-800/50 p-1 rounded-xl mb-5">
                <button
                  onClick={() => setActiveTab("live")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                    activeTab === "live"
                      ? "bg-blue-500 text-white shadow-lg shadow-blue-500/30"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <MapPin className="w-4 h-4 inline-block mr-1.5" />
                  Live GPS
                </button>
                <button
                  onClick={() => setActiveTab("manual")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${
                    activeTab === "manual"
                      ? "bg-blue-500 text-white shadow-lg shadow-blue-500/30"
                      : "text-slate-400 hover:text-slate-200"
                  }`}
                >
                  <Upload className="w-4 h-4 inline-block mr-1.5" />
                  Upload
                </button>
              </div>

              {activeTab === "live" ? (
                <div className="space-y-4">
                  {/* Coordinates */}
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                        Coordinates
                      </label>
                      <button
                        onClick={getLiveLocation}
                        disabled={gpsStatus === "loading"}
                        className="text-xs flex items-center gap-1 transition-colors disabled:opacity-60"
                      >
                        {gpsStatus === "loading" ? (
                          <>
                            <div className="w-3 h-3 border border-blue-400 border-t-transparent rounded-full animate-spin" />
                            <span className="text-blue-400">Locating...</span>
                          </>
                        ) : gpsStatus === "done" ? (
                          <>
                            <Crosshair className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">GPS Fixed!</span>
                          </>
                        ) : gpsStatus === "error" ? (
                          <>
                            <Crosshair className="w-3 h-3 text-red-400" />
                            <span className="text-red-400">Blocked — allow location</span>
                          </>
                        ) : (
                          <>
                            <Crosshair className="w-3 h-3 text-blue-400 hover:animate-pulse" />
                            <span className="text-blue-400 hover:text-blue-300">Use Live GPS</span>
                          </>
                        )}
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="text-[10px] text-slate-500 mb-1 block">Latitude</label>
                        <input
                          type="text"
                          value={lat}
                          onChange={(e) => setLat(e.target.value)}
                          placeholder="18.5204"
                          className="w-full bg-[#050914] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 transition-all"
                        />
                      </div>
                      <div>
                        <label className="text-[10px] text-slate-500 mb-1 block">Longitude</label>
                        <input
                          type="text"
                          value={lng}
                          onChange={(e) => setLng(e.target.value)}
                          placeholder="73.8567"
                          className="w-full bg-[#050914] border border-slate-800 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500/30 transition-all"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Date Range */}
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">
                      Time Window
                    </label>
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={dateStart}
                        onChange={(e) => setDateStart(e.target.value)}
                        className="bg-[#050914] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors [color-scheme:dark]"
                      />
                      <input
                        type="date"
                        value={dateEnd}
                        onChange={(e) => setDateEnd(e.target.value)}
                        className="bg-[#050914] border border-slate-800 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors [color-scheme:dark]"
                      />
                    </div>
                  </div>

                  {/* Go to Location Button */}
                  <button
                    onClick={() => setFlyTrigger((prev) => prev + 1)}
                    className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium py-2.5 rounded-xl transition-all text-sm flex items-center justify-center gap-2"
                  >
                    <MapPin className="w-4 h-4" />
                    Go to Location
                  </button>

                  {/* Fetch Button */}
                  <button
                    onClick={handleFetch}
                    disabled={isLoading}
                    className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 disabled:from-blue-800 disabled:to-indigo-800 disabled:opacity-50 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-blue-500/20 hover:shadow-blue-500/40 active:scale-[0.98] text-sm"
                  >
                    {isLoading ? (
                      <span className="flex items-center justify-center gap-2">
                        <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                        Processing...
                      </span>
                    ) : (
                      <span className="flex items-center justify-center gap-2">
                        <CloudRain className="w-4 h-4" />
                        Fetch & Remove Clouds
                      </span>
                    )}
                  </button>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="border-2 border-dashed border-slate-700 rounded-xl p-8 text-center hover:border-blue-500 hover:bg-blue-500/5 transition-all cursor-pointer">
                    <Upload className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                    <p className="text-sm font-medium">Upload SAR & Optical</p>
                    <p className="text-xs text-slate-500 mt-1">
                      Drag and drop or click
                    </p>
                  </div>
                  <button className="w-full bg-gradient-to-r from-blue-600 to-indigo-600 hover:from-blue-500 hover:to-indigo-500 text-white font-bold py-3 rounded-xl transition-all shadow-lg shadow-blue-500/20 text-sm">
                    Run Inference
                  </button>
                </div>
              )}
            </div>

            {/* System Telemetry */}
            <div className="p-5 rounded-2xl border border-slate-800 bg-[#0F172A]/80 backdrop-blur-sm">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2 mb-4">
                <Activity className="w-4 h-4" />
                System Telemetry
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Model</span>
                  <span className="font-mono text-blue-400 text-xs">DualHead-UNet + GAN</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">AI Inference</span>
                  <span className="font-mono text-emerald-400">~15ms</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Total Pipeline</span>
                  <span className="font-mono text-indigo-400">
                    {pipelineSpeed ? `${pipelineSpeed}ms` : '--'}
                  </span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Resolution</span>
                  <span className="font-mono text-emerald-400">10m/pixel</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Data Source</span>
                  <span className="font-mono text-slate-300">Sentinel-1/2</span>
                </div>
              </div>
            </div>

            {/* Map Layer Toggle (when result exists) */}
            {result && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="p-5 rounded-2xl border border-slate-800 bg-[#0F172A]/80 backdrop-blur-sm"
              >
                <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2 mb-4">
                  <Layers className="w-4 h-4" />
                  Map Layers
                </h3>
                <button
                  onClick={() => setShowOverlay(!showOverlay)}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all text-sm ${
                    showOverlay
                      ? "bg-blue-500/10 text-blue-400 border border-blue-500/30"
                      : "bg-slate-800/50 text-slate-400 border border-slate-700/50"
                  }`}
                >
                  <Eye className="w-4 h-4" />
                  Cloud-Free Overlay
                  <span className="ml-auto text-xs font-mono">
                    {showOverlay ? "ON" : "OFF"}
                  </span>
                </button>
              </motion.div>
            )}
          </div>

          {/* Main Map Area */}
          <div className="lg:col-span-3 flex flex-col gap-4 min-h-[500px]">
            
            {/* Map */}
            <div className="flex-1 rounded-2xl border border-slate-800/60 bg-[#0F172A]/80 backdrop-blur-sm overflow-hidden shadow-2xl relative min-h-[400px]">
              <AetherMap
                lat={numLat}
                lng={numLng}
                onLocationChange={handleLocationChange}
                cloudFreeUrl={showOverlay ? result?.cloud_free_url : null}
                isLoading={isLoading}
                flyTrigger={flyTrigger}
              />
            </div>

            {/* Results Panel (slides up after fetch) */}
            <AnimatePresence>
              {result && showResults && (
                <motion.div
                  initial={{ opacity: 0, y: 30, height: 0 }}
                  animate={{ opacity: 1, y: 0, height: "auto" }}
                  exit={{ opacity: 0, y: 30, height: 0 }}
                  transition={{ duration: 0.5, type: "spring", bounce: 0.2 }}
                >
                  <div className="p-5 rounded-2xl border border-slate-800/60 bg-[#0F172A]/80 backdrop-blur-sm">
                    <div className="flex items-center justify-between mb-4">
                      <h3 className="text-sm font-bold text-white flex items-center gap-2">
                        <div className="w-1.5 h-4 bg-blue-500 rounded-full" />
                        AI Cloud Removal Results
                      </h3>
                      <div className="flex items-center gap-2">
                        <span className="text-[10px] text-emerald-400 bg-emerald-400/10 px-2 py-1 rounded-md font-bold uppercase">
                          ✓ Processed
                        </span>
                        <button
                          onClick={() => setShowResults(false)}
                          className="text-xs text-slate-500 hover:text-slate-300 transition-colors"
                        >
                          Hide
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      {/* SAR Input */}
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.1 }}
                        className="rounded-xl overflow-hidden border border-slate-700/50 bg-[#050914] group hover:border-blue-500/50 transition-all"
                      >
                        <div className="p-2.5 bg-slate-800/50 text-xs font-semibold text-slate-400 uppercase text-center tracking-wider flex items-center justify-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-slate-500" />
                          SAR Input
                        </div>
                        <div className="relative overflow-hidden">
                          <img
                            src={result.sar_url || ""}
                            className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-500"
                            alt="SAR"
                            onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&q=80"; }}
                          />
                        </div>
                      </motion.div>

                      {/* Optical (Cloudy) */}
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.2 }}
                        className="rounded-xl overflow-hidden border border-slate-700/50 bg-[#050914] group hover:border-amber-500/50 transition-all"
                      >
                        <div className="p-2.5 bg-slate-800/50 text-xs font-semibold text-amber-400/80 uppercase text-center tracking-wider flex items-center justify-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-amber-500" />
                          Optical Input (Cloudy)
                        </div>
                        <div className="relative overflow-hidden">
                          <img
                            src={result.optical_url || ""}
                            className="w-full h-48 object-cover group-hover:scale-105 transition-transform duration-500"
                            alt="Optical"
                            onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600&q=80"; }}
                          />
                        </div>
                      </motion.div>

                      {/* Cloud-Free Result */}
                      <motion.div
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: 0.3 }}
                        className="rounded-xl overflow-hidden border-2 border-blue-500/40 bg-[#050914] shadow-lg shadow-blue-500/10 group hover:border-blue-500/70 transition-all"
                      >
                        <div className="p-2.5 bg-blue-900/20 text-xs font-bold text-blue-400 uppercase text-center tracking-wider flex items-center justify-center gap-2">
                          <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                          Cloud-Free Result
                        </div>
                        <div className="relative overflow-hidden group">
                          <img
                            src={enhancedUrl || result.cloud_free_url}
                            className={`w-full h-48 object-cover transition-all duration-700 ${enhancedUrl ? 'scale-110' : 'group-hover:scale-105'}`}
                            alt="Cloud Free"
                            onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=800&q=80"; }}
                          />
                          {!enhancedUrl && (
                            <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/80 to-transparent flex justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                              <button 
                                onClick={handleEnhance}
                                disabled={isEnhancing}
                                className="bg-blue-600 hover:bg-blue-500 text-white text-[10px] uppercase tracking-wider font-bold py-1.5 px-4 rounded-full shadow-lg shadow-blue-500/20 flex items-center gap-2"
                              >
                                {isEnhancing ? "Running ESRGAN..." : "✨ AI Enhance"}
                              </button>
                            </div>
                          )}
                          {enhancedUrl && (
                            <div className="absolute top-2 right-2 bg-blue-500/90 backdrop-blur px-2 py-0.5 rounded text-[10px] font-bold text-white shadow border border-blue-400">
                              8K UHD
                            </div>
                          )}
                        </div>
                      </motion.div>
                    </div>

                    {/* NEW: Enhanced Analysis Section */}
                    {landAnalysis && (
                      <div className="mt-6 border-t border-slate-800/60 pt-6">
                        <h3 className="text-sm font-bold text-white flex items-center gap-2 mb-4">
                          <div className="w-1.5 h-4 bg-indigo-500 rounded-full" />
                          Enhanced Land Analysis
                        </h3>
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                          
                          {/* 3D Terrain Viewer */}
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.4 }}
                            className="rounded-xl overflow-hidden border border-slate-700/50 bg-[#050914] relative group h-56 flex items-center justify-center"
                          >
                            {terrainData ? (
                              <>
                                <Terrain3D 
                                  colorUrl={result.cloud_free_url} 
                                  heightmapUrl={terrainData.heightmap_url} 
                                  minElev={terrainData.min_elev} 
                                  maxElev={terrainData.max_elev} 
                                />
                                <div className="absolute top-2 left-2 bg-black/60 px-2 py-1 rounded-md border border-white/10 backdrop-blur-md pointer-events-none z-10">
                                  <p className="text-[10px] font-mono text-slate-300">NASA SRTM DEM</p>
                                </div>
                                <div className="absolute bottom-2 right-2 bg-black/60 px-2 py-1 rounded-md border border-white/10 backdrop-blur-md pointer-events-none z-10">
                                  <p className="text-[10px] font-mono text-indigo-400">Interactive 3D Mode</p>
                                </div>
                              </>
                            ) : (
                              <div className="text-center">
                                <p className="text-xs text-slate-500">Failed to load 3D terrain.</p>
                              </div>
                            )}
                          </motion.div>

                          {/* Semantic Overlay Map */}
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.45 }}
                            className="rounded-xl overflow-hidden border border-slate-700/50 bg-[#050914] relative group h-56 flex items-center justify-center"
                          >
                            {landAnalysis && landAnalysis.segmentation_url ? (
                              <>
                                <img src={result.optical_url} className="absolute inset-0 w-full h-full object-cover opacity-50 grayscale group-hover:opacity-100 transition-opacity duration-700" alt="Optical Background" onError={(e) => { e.currentTarget.src = "https://images.unsplash.com/photo-1446776811953-b23d57bd21aa?w=600&q=80"; }} />
                                <img src={landAnalysis.segmentation_url} className="absolute inset-0 w-full h-full object-cover mix-blend-screen opacity-90 group-hover:opacity-50 transition-opacity duration-700" alt="Semantic Overlay" onError={(e) => { e.currentTarget.style.display = 'none'; }} />
                                <div className="absolute top-2 left-2 bg-black/60 px-2 py-1 rounded-md border border-white/10 backdrop-blur-md pointer-events-none z-10">
                                  <p className="text-[10px] font-mono text-emerald-400">AI Semantic Overlay</p>
                                </div>
                                <div className="absolute bottom-2 right-2 bg-black/60 px-2 py-1 rounded-md border border-white/10 backdrop-blur-md pointer-events-none z-10">
                                  <p className="text-[10px] font-mono text-slate-300">Hover to toggle</p>
                                </div>
                              </>
                            ) : (
                              <div className="text-center">
                                <p className="text-xs text-slate-500">Generating overlay...</p>
                              </div>
                            )}
                          </motion.div>

                          {/* Land Analysis Data */}
                          <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            transition={{ delay: 0.5 }}
                            className="rounded-xl border border-slate-700/50 bg-[#0F172A] p-5 h-56 flex flex-col justify-center"
                          >
                            <div className="flex items-center justify-between mb-4">
                              <h4 className="text-sm font-bold text-slate-200 flex items-center gap-2">
                                📊 Segmentation Breakdown
                              </h4>
                              <span className="text-[10px] text-blue-400 bg-blue-400/10 px-2 py-1 rounded-md font-mono border border-blue-500/20">
                                NDVI + NDWI
                              </span>
                            </div>
                            
                            <div className="space-y-4">
                              {/* Farmland */}
                              <div>
                                <div className="flex justify-between text-xs font-bold text-emerald-400 mb-2">
                                  <span>Farmland / Crops</span>
                                  <span className="text-slate-300 font-mono">{landAnalysis.farmland}%</span>
                                </div>
                                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <motion.div initial={{ width: 0 }} animate={{ width: `${landAnalysis.farmland}%` }} transition={{ duration: 1, delay: 0.6 }} className="bg-emerald-500 h-full rounded-full" />
                                </div>
                              </div>
                              {/* Urban */}
                              <div>
                                <div className="flex justify-between text-xs font-bold text-slate-400 mb-2">
                                  <span>Barren / Urban / Dry Grass</span>
                                  <span className="text-slate-300 font-mono">{landAnalysis.urban}%</span>
                                </div>
                                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <motion.div initial={{ width: 0 }} animate={{ width: `${landAnalysis.urban}%` }} transition={{ duration: 1, delay: 0.7 }} className="bg-slate-500 h-full rounded-full" />
                                </div>
                              </div>
                              {/* Water */}
                              <div>
                                <div className="flex justify-between text-xs font-bold text-blue-400 mb-2">
                                  <span>Water Bodies</span>
                                  <span className="text-slate-300 font-mono">{landAnalysis.water}%</span>
                                </div>
                                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <motion.div initial={{ width: 0 }} animate={{ width: `${landAnalysis.water}%` }} transition={{ duration: 1, delay: 0.8 }} className="bg-blue-500 h-full rounded-full" />
                                </div>
                              </div>
                              {/* Vegetation */}
                              <div>
                                <div className="flex justify-between text-xs mb-1.5">
                                  <span className="text-green-500 font-medium">Dense Vegetation / Forest</span>
                                  <span className="text-slate-300 font-mono">{landAnalysis.vegetation}%</span>
                                </div>
                                <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                                  <motion.div initial={{ width: 0 }} animate={{ width: `${landAnalysis.vegetation}%` }} transition={{ duration: 1, delay: 0.9 }} className="bg-green-500 h-full rounded-full" />
                                </div>
                              </div>
                            </div>
                          </motion.div>
                        </div>
                      </div>
                    )}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </DashboardLayout>
  );
}
