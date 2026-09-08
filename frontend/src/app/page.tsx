"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import Image from "next/image";
import Link from "next/link";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";

export default function Home() {
  const router = useRouter();
  const { user, loading } = useAuth();
  
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!loading && user) {
      router.push('/dashboard');
    }
  }, [user, loading, router]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      router.push('/dashboard');
    } catch (err: any) {
      setError(err.message || "Failed to login");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading || user) return <div className="min-h-screen bg-[#0B1120] flex items-center justify-center text-indigo-500"><div className="w-8 h-8 rounded-full border-4 border-t-transparent border-indigo-500 animate-spin" /></div>;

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
              System Online | Secure Access Required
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
            <p className="text-slate-400 text-sm">Sign in to your account</p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            {error && (
              <div className="p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
                {error}
              </div>
            )}
            
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Email Address</label>
              <input 
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-[#050914] border border-slate-700/60 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder-slate-600"
                placeholder="commander@isro.gov.in"
              />
            </div>
            
            <div>
              <label className="block text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2">Password</label>
              <input 
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-[#050914] border border-slate-700/60 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-all placeholder-slate-600"
                placeholder="••••••••"
              />
            </div>

            <button 
              type="submit"
              disabled={isSubmitting}
              className="w-full mt-6 bg-indigo-600 hover:bg-indigo-500 text-white font-bold py-3 rounded-xl transition-all shadow-[0_0_15px_rgba(99,102,241,0.3)] hover:shadow-[0_0_25px_rgba(99,102,241,0.5)] disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? "Authenticating..." : "Access System"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <p className="text-sm text-slate-400">
              Don't have clearance? <Link href="/register" className="text-indigo-400 hover:text-indigo-300 font-semibold transition-colors">Request Access</Link>
            </p>
          </div>

          <div className="mt-8 text-center">
            <p className="text-xs text-slate-600">
              © 2026 ANTARIKSH-OS. All rights reserved.
            </p>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
