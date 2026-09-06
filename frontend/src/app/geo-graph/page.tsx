"use client";

import { useState } from "react";
import { Map, Zap, AlertTriangle, ShieldAlert, ArrowLeft, Crosshair, MapPin } from "lucide-react";
import Link from "next/link";
import { motion } from "framer-motion";

export default function GeoGraphPage() {
  const [activeTab, setActiveTab] = useState("routing");
  const [startNode, setStartNode] = useState("10");
  const [endNode, setEndNode] = useState("25");
  const [isLoading, setIsLoading] = useState(false);
  const [loadingPhase, setLoadingPhase] = useState("");
  const [routeData, setRouteData] = useState<any>(null);

  const handleRoute = async () => {
    setIsLoading(true);
    setRouteData(null);
    
    // Simulate pipeline integration phases for UI demonstration
    setLoadingPhase("Calling AETHER-SAR: Removing Cloud Cover...");
    await new Promise(r => setTimeout(r, 1000));
    
    setLoadingPhase("Calling SPECTRA-FLOW: Fetching Flood Mask...");
    let floodNodes: number[] = [];
    try {
      const spectraRes = await fetch("http://localhost:8002/api/analyze/satellite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lat: 18.5204, lng: 73.8567, date_start: "2026-08-14", date_end: "2026-08-21" })
      });
      if (spectraRes.ok) {
         // Mock mapping flooded pixels to graph nodes for the UI Demo
         floodNodes = [15, 16, 17];
      }
    } catch(err) {
      console.warn("SPECTRA-FLOW offline, continuing without flood mask");
    }

    setLoadingPhase("Extracting Topological Road Network...");
    await new Promise(r => setTimeout(r, 1000));
    setLoadingPhase("Computing Optimal Dijkstra A* Route...");

    try {
      const apiUrl = process.env.NEXT_PUBLIC_GEOGRAPH_API_URL || "http://localhost:8001";
      const res = await fetch(`${apiUrl}/api/route`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          start_node: parseInt(startNode),
          end_node: parseInt(endNode),
          flood_mask_nodes: floodNodes
        })
      });
      const data = await res.json();
      if (res.ok) setRouteData(data);
      else alert("Error: " + data.detail);
    } catch (err) {
      alert(`Failed to connect to GEO-GRAPH Backend on ${process.env.NEXT_PUBLIC_GEOGRAPH_API_URL || "port 8001"}`);
    } finally {
      setIsLoading(false);
    }
  };
  
  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 font-sans selection:bg-orange-500/30">
      {/* Header */}
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur-xl sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link href="/" className="p-2 hover:bg-slate-800 rounded-lg transition-colors">
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-orange-500 to-amber-500 flex items-center justify-center">
                <Map className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="font-bold tracking-wide">GEO-GRAPH</h1>
                <p className="text-xs text-slate-400">Topological Routing & Network Healing</p>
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
                  onClick={() => setActiveTab("routing")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'routing' ? 'bg-orange-500 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <MapPin className="w-4 h-4 inline-block mr-2" />
                  Routing
                </button>
                <button 
                  onClick={() => setActiveTab("stress")}
                  className={`flex-1 py-2 text-sm font-medium rounded-lg transition-all ${activeTab === 'stress' ? 'bg-orange-500 text-white shadow-lg' : 'text-slate-400 hover:text-slate-200'}`}
                >
                  <Zap className="w-4 h-4 inline-block mr-2" />
                  Stress Test
                </button>
              </div>

              {activeTab === 'routing' ? (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Evacuation Start</label>
                    <div className="relative">
                      <Crosshair className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                      <input type="text" value={startNode} onChange={e => setStartNode(e.target.value)} placeholder="Start Node ID (e.g. 10)" className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-orange-500 transition-colors" />
                    </div>
                  </div>
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Destination (Safe Zone)</label>
                    <div className="relative">
                      <ShieldAlert className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
                      <input type="text" value={endNode} onChange={e => setEndNode(e.target.value)} placeholder="End Node ID (e.g. 25)" className="w-full bg-slate-950 border border-slate-800 rounded-lg pl-10 pr-4 py-2 text-sm focus:outline-none focus:border-orange-500 transition-colors" />
                    </div>
                  </div>
                  <button onClick={handleRoute} disabled={isLoading} className="w-full mt-4 bg-orange-600 hover:bg-orange-500 disabled:bg-orange-800 disabled:opacity-50 text-white font-medium py-3 rounded-xl transition-all shadow-lg shadow-orange-500/20 active:scale-[0.98]">
                    {isLoading ? "Running Pipeline..." : "Compute Safe Route"}
                  </button>
                </div>
              ) : (
                <div className="space-y-4 animate-in fade-in slide-in-from-bottom-2">
                  <div>
                    <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 block">Disaster Scenario</label>
                    <select className="w-full bg-slate-950 border border-slate-800 rounded-lg px-4 py-2 text-sm focus:outline-none focus:border-orange-500 transition-colors appearance-none">
                      <option>🌊 Mula-Mutha River Overflow (Deccan)</option>
                      <option>🌉 Hinjewadi IT Park Gridlock</option>
                      <option>🚧 Pune-Mumbai Expressway Landslide</option>
                      <option>💥 Swargate Junction Flash Flood</option>
                    </select>
                  </div>
                  <button className="w-full mt-4 bg-red-600 hover:bg-red-500 text-white font-medium py-3 rounded-xl transition-all shadow-lg shadow-red-500/20 active:scale-[0.98]">
                    Simulate Failure
                  </button>
                </div>
              )}
            </div>

            <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 backdrop-blur-sm">
              <h3 className="text-sm font-semibold text-slate-400 uppercase tracking-wider flex items-center gap-2 mb-4">
                <AlertTriangle className="w-4 h-4" /> Graph Topology Metrics
              </h3>
              <div className="space-y-3">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Connectivity Ratio</span>
                  <span className="font-mono text-orange-400">0.998</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Connected Components</span>
                  <span className="font-mono text-orange-400">1</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-500">Avg Path Length</span>
                  <span className="font-mono">14.2 km</span>
                </div>
              </div>
            </div>
          </div>

          {/* Main Visualizer (Mocked for now) */}
          <div className="lg:col-span-2 space-y-6">
            <div className="p-1 rounded-2xl bg-gradient-to-br from-slate-800 to-slate-900 border border-slate-800/50 shadow-2xl relative overflow-hidden min-h-[600px] flex items-center justify-center">
              <div className="absolute inset-0 bg-[url('https://api.mapbox.com/styles/v1/mapbox/dark-v10/static/73.8567,18.5204,12/1000x800?access_token=pk.eyJ1IjoibWFwYm94IiwiYSI6ImNpejY4M296YTAyZ3ozM3A4MnhrZW9rZnEifQ.uT0r_U8V1Wv7h5x2w-W-gQ')] bg-cover bg-center opacity-40 mix-blend-screen" />
              
              <div className="relative z-10 text-center flex flex-col items-center">
                {isLoading ? (
                  <div className="animate-in fade-in zoom-in duration-300">
                    <div className="w-16 h-16 rounded-full bg-slate-800/90 border border-orange-500/50 flex items-center justify-center mx-auto mb-6 backdrop-blur-md shadow-[0_0_30px_rgba(249,115,22,0.3)]">
                      <Map className="w-8 h-8 text-orange-500 animate-pulse" />
                    </div>
                    
                    <div className="bg-slate-900/90 p-5 rounded-xl backdrop-blur-md border border-slate-700 text-left min-w-[320px]">
                      <div className="flex items-center gap-3 mb-4">
                        <div className={`w-2 h-2 rounded-full ${loadingPhase.includes("AETHER") ? "bg-blue-500 animate-ping" : "bg-emerald-500"}`} />
                        <span className={`text-sm font-medium ${loadingPhase.includes("AETHER") ? "text-blue-400" : "text-emerald-400"}`}>
                          1. AETHER-SAR Cloud Removal
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className={`w-2 h-2 rounded-full ${loadingPhase.includes("SPECTRA") ? "bg-purple-500 animate-ping" : loadingPhase.includes("Topological") || loadingPhase.includes("Route") ? "bg-emerald-500" : "bg-slate-700"}`} />
                        <span className={`text-sm font-medium ${loadingPhase.includes("SPECTRA") ? "text-purple-400" : loadingPhase.includes("Topological") || loadingPhase.includes("Route") ? "text-emerald-400" : "text-slate-500"}`}>
                          2. SPECTRA-FLOW Flood Mask
                        </span>
                      </div>
                      <div className="flex items-center gap-3 mb-4">
                        <div className={`w-2 h-2 rounded-full ${loadingPhase.includes("Topological") ? "bg-orange-500 animate-ping" : loadingPhase.includes("Route") ? "bg-emerald-500" : "bg-slate-700"}`} />
                        <span className={`text-sm font-medium ${loadingPhase.includes("Topological") ? "text-orange-400" : loadingPhase.includes("Route") ? "text-emerald-400" : "text-slate-500"}`}>
                          3. Network Extraction
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className={`w-2 h-2 rounded-full ${loadingPhase.includes("Route") ? "bg-orange-500 animate-ping" : "bg-slate-700"}`} />
                        <span className={`text-sm font-medium ${loadingPhase.includes("Route") ? "text-orange-400" : "text-slate-500"}`}>
                          4. Dijkstra A* Routing
                        </span>
                      </div>
                    </div>
                  </div>
                ) : routeData ? (
                  <>
                    <div className="w-16 h-16 rounded-full bg-green-500/20 border border-green-500/50 flex items-center justify-center mx-auto mb-4 backdrop-blur-md">
                      <ShieldAlert className="w-8 h-8 text-green-400" />
                    </div>
                    <div className="bg-slate-900/90 p-6 rounded-xl backdrop-blur-md border border-slate-700 text-left w-80 max-h-96 overflow-y-auto">
                      <h4 className="text-green-400 font-bold mb-2">Route Found!</h4>
                      <p className="text-sm text-slate-300 mb-4">Evacuation Path Generated:</p>
                      <div className="font-mono text-xs text-slate-400 flex flex-wrap gap-2">
                        {routeData.path.map((node: any, i: number) => (
                          <span key={i} className="bg-slate-800 px-2 py-1 rounded">
                            {typeof node === 'object' ? `(${node[0]},${node[1]})` : node}
                            {i < routeData.path.length - 1 && " →"}
                          </span>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="w-16 h-16 rounded-full bg-slate-800/80 border border-slate-700 flex items-center justify-center mx-auto mb-4 backdrop-blur-md">
                      <Map className="w-8 h-8 text-orange-500" />
                    </div>
                    <p className="text-slate-300 font-medium bg-slate-900/80 px-4 py-2 rounded-lg backdrop-blur-md inline-block">
                      Awaiting graph data and Leaflet maps integration...
                    </p>
                  </>
                )}
              </div>
            </div>
          </div>
          
        </div>
      </main>
    </div>
  );
}
