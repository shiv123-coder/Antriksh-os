"use client";

import { useState } from "react";
import { CloudRain, Upload, MapPin, Activity, ArrowLeft } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";

export default function AetherSarPage() {
  const [activeTab, setActiveTab] = useState("live");
  
  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 font-sans selection:bg-blue-500/30">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-blue-500 to-cyan-500 flex items-center justify-center">
                <CloudRain className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="font-bold tracking-wide">AETHER-SAR</h1>
                <p className="text-xs text-slate-400">ZeroGPU Cloud Removal</p>
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
            </span>
            <span className="text-xs font-medium text-emerald-400 uppercase tracking-wider">Backend Online</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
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
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Coordinates</label>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="text" placeholder="Latitude" defaultValue="15.5204" className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors" />
                      <input type="text" placeholder="Longitude" defaultValue="73.8567" className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Time Window (7 Days)</label>
                    <div className="grid grid-cols-2 gap-3">
                      <input type="date" className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors [color-scheme:dark]" />
                      <input type="date" className="bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-blue-500 transition-colors [color-scheme:dark]" />
                    </div>
                  </div>
                  <button className="w-full mt-4 bg-blue-600 hover:bg-blue-500 text-white font-medium py-3 rounded-xl transition-all shadow-lg shadow-blue-500/20 active:scale-[0.98]">
                    Fetch & Remove Clouds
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
            <div className="p-1 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-800/50 shadow-2xl relative overflow-hidden h-[600px] flex items-center justify-center">
              <div className="text-center">
                <div className="w-16 h-16 rounded-full bg-slate-800/50 border border-slate-700 flex items-center justify-center mx-auto mb-4 animate-pulse">
                  <CloudRain className="w-8 h-8 text-slate-500" />
                </div>
                <p className="text-slate-400">Awaiting data fetch or upload...</p>
              </div>
            </div>
          </div>
          
        </div>
      </main>
    </div>
  );
}
