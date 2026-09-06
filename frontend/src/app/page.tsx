"use client";

import { motion } from "framer-motion";
import { ShieldAlert, CloudRain, Droplets, Map, ChevronRight } from "lucide-react";
import Link from "next/link";
import { SystemRequirements } from "@/components/SystemRequirements";
const modules = [
  {
    id: "surya-shield",
    title: "SURYA-SHIELD",
    subtitle: "Space Protection",
    description: "Removes clouds using SAR radar (No hallucinations)",
    icon: ShieldAlert,
    color: "from-purple-600 to-indigo-600",
    bg: "bg-purple-900/20",
    border: "border-purple-500/30",
    disabled: true,
  },
  {
    id: "aether-sar",
    title: "AETHER-SAR",
    subtitle: "Cloud Removal",
    description: "Penetrates thick cloud cover using microwave SAR radar data.",
    icon: CloudRain,
    color: "from-blue-500 to-cyan-500",
    bg: "bg-blue-900/20",
    border: "border-blue-500/30",
    disabled: false,
    href: "/aether-sar",
  },
  {
    id: "spectra-flow",
    title: "SPECTRA-FLOW",
    subtitle: "Hyperspectral Inversion",
    description: "Converts RGB to 64 spectral bands & detects crop water stress.",
    icon: Droplets,
    color: "from-emerald-500 to-teal-500",
    bg: "bg-emerald-900/20",
    border: "border-emerald-500/30",
    disabled: false,
    href: "/spectra-flow",
  },
  {
    id: "geo-graph",
    title: "GEO-GRAPH",
    subtitle: "Topological Routing",
    description: "Computes safe evacuation routes during floods via AI road extraction.",
    icon: Map,
    color: "from-orange-500 to-amber-500",
    bg: "bg-orange-900/20",
    border: "border-orange-500/30",
    disabled: false,
    href: "/geo-graph",
  },
];

export default function Home() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-50 font-sans selection:bg-indigo-500/30 relative overflow-hidden">
      {/* Background glow effects */}
      <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-indigo-600/20 blur-[120px] rounded-full pointer-events-none" />
      <div className="absolute bottom-0 left-0 w-[500px] h-[500px] bg-blue-600/10 blur-[100px] rounded-full pointer-events-none" />
      
      <main className="max-w-7xl mx-auto px-6 py-20 relative z-10 flex flex-col items-center">
        
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.8, ease: "easeOut" }}
          className="text-center mb-16 space-y-4"
        >
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 text-sm font-medium mb-4">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-indigo-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2 w-2 bg-indigo-500"></span>
            </span>
            System Online & Active
          </div>
          
          <h1 className="text-6xl md:text-7xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-br from-white via-slate-200 to-slate-500">
            ANTARIKSH-OS
          </h1>
          <p className="text-xl text-slate-400 max-w-2xl mx-auto font-light">
            AI-Powered Real-Time Decision System. <br/>
            <span className="text-slate-300 font-medium">15ms Inference | 60+ FPS | CPU Only | Offline</span>
          </p>
        </motion.div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full max-w-5xl">
          {modules.map((mod, i) => (
            <motion.div
              key={mod.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
            >
              {mod.disabled ? (
                <div className={`relative h-full p-8 rounded-3xl border border-slate-800 bg-slate-900/50 backdrop-blur-xl overflow-hidden group`}>
                  <div className="absolute inset-0 bg-slate-950/50 z-10 flex items-center justify-center backdrop-blur-[2px]">
                    <span className="px-4 py-2 rounded-full bg-slate-800 text-slate-400 text-sm font-medium border border-slate-700">
                      In Development
                    </span>
                  </div>
                  
                  <div className="relative z-0 opacity-40">
                    <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${mod.color} flex items-center justify-center mb-6 shadow-lg`}>
                      <mod.icon className="w-7 h-7 text-white" />
                    </div>
                    <h3 className="text-2xl font-bold mb-1">{mod.title}</h3>
                    <h4 className="text-sm font-semibold tracking-wider text-slate-400 uppercase mb-3">{mod.subtitle}</h4>
                    <p className="text-slate-400 leading-relaxed">{mod.description}</p>
                  </div>
                </div>
              ) : (
                <Link href={mod.href!} className="block h-full group">
                  <div className={`relative h-full p-8 rounded-3xl border ${mod.border} ${mod.bg} backdrop-blur-xl overflow-hidden transition-all duration-300 hover:scale-[1.02] hover:shadow-2xl hover:shadow-${mod.color.split('-')[1]}-500/20`}>
                    
                    {/* Hover gradient overlay */}
                    <div className={`absolute inset-0 opacity-0 group-hover:opacity-10 bg-gradient-to-br ${mod.color} transition-opacity duration-300`} />
                    
                    <div className="relative z-10">
                      <div className="flex justify-between items-start mb-6">
                        <div className={`w-14 h-14 rounded-2xl bg-gradient-to-br ${mod.color} flex items-center justify-center shadow-lg shadow-${mod.color.split('-')[1]}-500/30`}>
                          <mod.icon className="w-7 h-7 text-white" />
                        </div>
                        <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center group-hover:bg-white/10 transition-colors">
                          <ChevronRight className="w-5 h-5 text-white/50 group-hover:text-white group-hover:translate-x-0.5 transition-all" />
                        </div>
                      </div>
                      
                      <h3 className="text-2xl font-bold mb-1 text-white group-hover:text-transparent group-hover:bg-clip-text group-hover:bg-gradient-to-r group-hover:from-white group-hover:to-slate-300 transition-all">
                        {mod.title}
                      </h3>
                      <h4 className={`text-sm font-semibold tracking-wider uppercase mb-3 bg-clip-text text-transparent bg-gradient-to-r ${mod.color}`}>
                        {mod.subtitle}
                      </h4>
                      <p className="text-slate-300 leading-relaxed group-hover:text-slate-200 transition-colors">
                        {mod.description}
                      </p>
                    </div>
                  </div>
                </Link>
              )}
            </motion.div>
          ))}
        </div>
      </main>
      <SystemRequirements />
    </div>
  );
}
