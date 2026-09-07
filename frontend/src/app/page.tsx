"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ShieldAlert, Users, Droplets } from "lucide-react";

export default function Home() {
  const router = useRouter();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    if (localStorage.getItem('antariksh_role')) {
      router.push('/dashboard');
    }
  }, [router]);

  const handleLogin = (role: string) => {
    localStorage.setItem('antariksh_role', role);
    router.push('/dashboard');
  };

  if (!mounted) return null;

  return (
    <div className="min-h-screen bg-[#0B1120] text-slate-50 font-sans selection:bg-indigo-500/30 flex relative overflow-hidden">
      
      {/* Left side: Earth background / Title */}
      <div className="hidden lg:flex flex-1 relative flex-col justify-center p-12 overflow-hidden bg-[url('https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?q=80&w=2000&auto=format&fit=crop')] bg-cover bg-center">
        <div className="absolute inset-0 bg-[#0B1120]/60 backdrop-blur-[2px]"></div>
        
        {/* Glow effects */}
        <div className="absolute top-1/4 left-1/4 w-[600px] h-[600px] bg-blue-600/30 blur-[150px] rounded-full pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-full h-[400px] bg-gradient-to-t from-[#0B1120] to-transparent pointer-events-none" />
        
        <div className="relative z-10 max-w-2xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <h1 className="text-7xl font-extrabold tracking-tight bg-clip-text text-transparent bg-gradient-to-br from-white via-slate-200 to-slate-500 mb-4">
              ANTARIKSH-OS
            </h1>
            <p className="text-2xl text-slate-400 font-light mb-8">
              Real-time Earth Monitoring &<br/> Intelligence Platform
            </p>
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-500/10 border border-blue-500/20 text-blue-400 text-sm font-medium">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-500"></span>
              </span>
              System Online | Edge AI Accelerated
            </div>
          </motion.div>
        </div>
      </div>

      {/* Right side: Login Panel */}
      <div className="flex-1 flex items-center justify-center p-6 z-10 relative">
        <motion.div 
          initial={{ opacity: 0, scale: 0.95 }} 
          animate={{ opacity: 1, scale: 1 }} 
          transition={{ duration: 0.5, delay: 0.2 }}
          className="w-full max-w-md bg-[#0F172A]/80 backdrop-blur-2xl border border-slate-800/60 rounded-3xl p-8 shadow-2xl"
        >
          <div className="text-center mb-8">
            <div className="w-16 h-16 rounded-2xl bg-indigo-500/10 flex items-center justify-center border border-indigo-500/20 shadow-[0_0_15px_rgba(99,102,241,0.2)] mx-auto mb-6 relative overflow-hidden">
              <Image src="/logo.png" alt="Antariksh Logo" fill style={{ objectFit: 'cover' }} />
            </div>
            <h2 className="text-3xl font-black text-white tracking-wider mb-2">ANTARIKSH-OS</h2>
            <p className="text-slate-400 text-sm">Space Intelligence Engine</p>
          </div>

          <div className="space-y-4">
            <button 
              onClick={() => handleLogin('COMMANDER')} 
              className="w-full flex items-center gap-4 p-4 rounded-xl border border-indigo-500/30 bg-slate-900/50 hover:bg-indigo-600/20 hover:border-indigo-500 transition-all group text-left"
            >
              <div className="w-12 h-12 rounded-lg bg-indigo-500/10 flex items-center justify-center group-hover:bg-indigo-500/20 transition-colors">
                <ShieldAlert className="w-6 h-6 text-indigo-400" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">HQ Commander</h3>
                <p className="text-xs text-slate-400">Master System Access</p>
              </div>
            </button>

            <button 
              onClick={() => handleLogin('RESPONDER')} 
              className="w-full flex items-center gap-4 p-4 rounded-xl border border-orange-500/30 bg-slate-900/50 hover:bg-orange-600/20 hover:border-orange-500 transition-all group text-left"
            >
              <div className="w-12 h-12 rounded-lg bg-orange-500/10 flex items-center justify-center group-hover:bg-orange-500/20 transition-colors">
                <Users className="w-6 h-6 text-orange-400" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Field Responder</h3>
                <p className="text-xs text-slate-400">Emergency Routing Access</p>
              </div>
            </button>

            <button 
              onClick={() => handleLogin('AGRONOMIST')} 
              className="w-full flex items-center gap-4 p-4 rounded-xl border border-emerald-500/30 bg-slate-900/50 hover:bg-emerald-600/20 hover:border-emerald-500 transition-all group text-left"
            >
              <div className="w-12 h-12 rounded-lg bg-emerald-500/10 flex items-center justify-center group-hover:bg-emerald-500/20 transition-colors">
                <Droplets className="w-6 h-6 text-emerald-400" />
              </div>
              <div>
                <h3 className="font-bold text-white text-sm">Agronomist</h3>
                <p className="text-xs text-slate-400">Crop Analysis Access</p>
              </div>
            </button>
          </div>

          <div className="mt-8 text-center">
            <p className="text-xs text-slate-500">
              © 2026 ANTARIKSH-OS. All rights reserved.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
