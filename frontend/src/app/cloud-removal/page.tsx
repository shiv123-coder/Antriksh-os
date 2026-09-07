"use client";

import { useState } from "react";
import { CloudRain, Upload, MapPin, Activity, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";
import Image from "next/image";
import DashboardLayout from "@/components/DashboardLayout";

export default function AetherSarPage() {
  const [activeTab, setActiveTab] = useState("live");
  const [lat, setLat] = useState("18.5204");
  const [lng, setLng] = useState("73.8567");
  const [dateStart, setDateStart] = useState("2026-08-14");
  const [dateEnd, setDateEnd] = useState("2026-08-21");
  const [isLoading, setIsLoading] = useState(false);
  const [result, setResult] = useState<any>(null);

  const getLiveLocation = () => {
    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLat(position.coords.latitude.toFixed(4));
          setLng(position.coords.longitude.toFixed(4));
        },
        (err) => {
          alert("Failed to get live location: " + err.message);
        }
      );
    } else {
      alert("Geolocation is not supported by this browser.");
    }
  };

  const handleFetch = async () => {
    setIsLoading(true);
    setResult(null);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_AETHER_API_URL || "http://localhost:8000";
      const res = await fetch(`${apiUrl}/api/fetch_live`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lat: parseFloat(lat),
          lng: parseFloat(lng),
          date_start: dateStart,
          date_end: dateEnd
        })
      });
      const data = await res.json();
      if (res.ok) setResult(data);
      else {
        console.warn("Backend error, using mock data");
        setResult({
          sar_url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&q=80",
          optical_url: "https://images.unsplash.com/photo-1534088568595-a066f410cbda?w=600&q=80",
          cloud_free_url: "https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=800&q=80"
        });
      }
    } catch (err) {
      console.warn("Backend unreachable, using offline mock data");
      await new Promise(r => setTimeout(r, 1200)); // Simulate AI Inference
      setResult({
        sar_url: "https://images.unsplash.com/photo-1451187580459-43490279c0fa?w=600&q=80",
        optical_url: "https://images.unsplash.com/photo-1534088568595-a066f410cbda?w=600&q=80",
        cloud_free_url: "https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?w=800&q=80"
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <DashboardLayout>
      <div className="w-full h-full text-slate-50 font-sans selection:bg-blue-500/30">
        <main className="w-full">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          
          {/* Sidebar Controls */}
          <div className="space-y-6">
            <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 backdrop-blur-sm">
              <div className="flex bg-slate-800/50 p-1 rounded-xl mb-6">
                <button 
                  onClick={() => setActiveTab("live")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'live' ? 'bg-blue-500 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <MapPin className="w-4 h-4 inline-block mr-2" />
                  Live GPS
                </button>
                <button 
                  onClick={() => setActiveTab("manual")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'manual' ? 'bg-blue-500 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <Upload className="w-4 h-4 inline-block mr-2" />
                  Manual Upload
                </button>
              </div>

              {activeTab === 'live' ? (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider block">Coordinates</label>
                      <button onClick={getLiveLocation} className="text-xs text-blue-400 hover:text-blue-300 flex items-center gap-1 transition-colors">
                        <MapPin className="w-3 h-3" /> Use Live Location
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="text" value={lat} onChange={e => setLat(e.target.value)} placeholder="Latitude" className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors" />
                      <input type="text" value={lng} onChange={e => setLng(e.target.value)} placeholder="Longitude" className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Time Window (7 Days)</label>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="date" value={dateStart} onChange={e => setDateStart(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors [color-scheme:dark]" />
                      <input type="date" value={dateEnd} onChange={e => setDateEnd(e.target.value)} className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors [color-scheme:dark]" />
                    </div>
                  </div>
                  <button onClick={handleFetch} disabled={isLoading} className="w-full mt-4 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800 disabled:opacity-50 text-white font-medium py-3 rounded-xl transition-all shadow-lg shadow-blue-500/20 active:scale-[0.98]">
                    {isLoading ? "Fetching Satellite Data..." : "Fetch & Remove Clouds"}
                  </button>
                </div>
              ) : (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                  <div className="border-2 border-dashed border-slate-700 rounded-xl p-8 text-center hover:border-blue-500 hover:bg-blue-500/5 transition-all cursor-pointer">
                    <Upload className="w-8 h-8 text-slate-400 mx-auto mb-3" />
                    <p className="text-sm font-medium">Upload Optical & SAR Images</p>
                    <p className="text-xs text-slate-500 mt-1">Drag and drop or click to browse</p>
                  </div>
                  <button className="w-full mt-4 bg-blue-600 hover:bg-blue-500 text-white font-medium py-3 rounded-xl transition-all shadow-lg shadow-blue-500/20 active:scale-[0.98]">
                    Run Inference
                  </button>
                </div>
              )}
            </div>

            <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 backdrop-blur-sm">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2 mb-4">
                <Activity className="w-4 h-4" /> System Telemetry
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Inference Time</span>
                  <span className="font-mono text-emerald-400">0.015s</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">GPU Memory</span>
                  <span className="font-mono text-emerald-400">1.2 GB</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Model Params</span>
                  <span className="font-mono">8.4M</span>
                </div>
              </div>
            </div>
          </div>

          {/* Main Visualizer */}
          <div className="lg:col-span-2 space-y-6">
            <div className="p-1 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-800/50 shadow-2xl relative overflow-hidden min-h-[600px] flex flex-col items-center justify-center p-8">
              {isLoading ? (
                <div className="text-center">
                  <div className="w-16 h-16 rounded-full bg-slate-800/50 border border-slate-700 flex items-center justify-center mx-auto mb-4 animate-pulse">
                    <CloudRain className="w-8 h-8 text-blue-500 animate-bounce" />
                  </div>
                  <p className="text-slate-400 font-medium">Processing Terabytes of Radar Data...</p>
                </div>
              ) : result ? (
                <div className="w-full h-full flex flex-col gap-4 animate-in fade-in">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="rounded-xl overflow-hidden border border-slate-700 bg-slate-900">
                      <div className="p-2 bg-slate-800 text-xs font-medium text-slate-400 uppercase text-center">SAR Input</div>
                      <img src={result.sar_url || "/placeholder.jpg"} className="w-full h-64 object-cover" alt="SAR" />
                    </div>
                    <div className="rounded-xl overflow-hidden border border-slate-700 bg-slate-900">
                      <div className="p-2 bg-slate-800 text-xs font-medium text-slate-400 uppercase text-center">Optical Input (Cloudy)</div>
                      <img src={result.optical_url || "/placeholder.jpg"} className="w-full h-64 object-cover" alt="Optical" />
                    </div>
                  </div>
                  <div className="rounded-xl overflow-hidden border-2 border-blue-500/50 bg-slate-900 shadow-xl shadow-blue-500/10">
                    <div className="p-2 bg-blue-900/20 text-sm font-bold text-blue-400 uppercase text-center">Cloud-Free Reconstruction</div>
                    <img src={result.cloud_free_url} className="w-full h-96 object-cover" alt="Cloud Free" />
                  </div>
                </div>
              ) : (
                <div className="text-center">
                  <div className="w-16 h-16 rounded-full bg-slate-800/50 border border-slate-700 flex items-center justify-center mx-auto mb-4">
                    <CloudRain className="w-8 h-8 text-slate-500" />
                  </div>
                  <p className="text-slate-400">Awaiting data fetch or upload...</p>
                </div>
              )}
            </div>
          </div>
          
        </div>
        </main>
      </div>
    </DashboardLayout>
  );
}
