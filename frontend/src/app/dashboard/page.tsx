"use client";

import React from 'react';
import DashboardLayout from '@/components/DashboardLayout';
import { Satellite, MapPin, AlertTriangle, Database, ArrowRight } from 'lucide-react';
import Link from 'next/link';

export default function DashboardPage() {
  return (
    <DashboardLayout>
      <div className="space-y-6 animate-in fade-in zoom-in duration-500">
        
        {/* Top Header */}
        <div>
          <h1 className="text-2xl font-bold text-white mb-1">Dashboard</h1>
          <p className="text-slate-400 text-sm">Real-time overview of Earth Monitoring</p>
        </div>

        {/* Top Metrics Row */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 flex items-center justify-center border border-emerald-500/20">
              <Satellite className="w-6 h-6 text-emerald-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Satellites Online</p>
              <div className="flex items-baseline gap-2">
                <span className="text-2xl font-bold text-white">12</span>
                <span className="text-xs text-slate-500">/ 15</span>
              </div>
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-blue-500/10 flex items-center justify-center border border-blue-500/20">
              <MapPin className="w-6 h-6 text-blue-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Areas Monitored</p>
              <h3 className="text-2xl font-bold text-white">128</h3>
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-red-500/10 flex items-center justify-center border border-red-500/20">
              <AlertTriangle className="w-6 h-6 text-red-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Alerts Today</p>
              <h3 className="text-2xl font-bold text-white">07</h3>
            </div>
          </div>
          <div className="p-5 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl bg-amber-500/10 flex items-center justify-center border border-amber-500/20">
              <Database className="w-6 h-6 text-amber-400" />
            </div>
            <div>
              <p className="text-xs text-slate-400 mb-1">Data Processed</p>
              <h3 className="text-2xl font-bold text-white">2.45 TB</h3>
            </div>
          </div>
        </div>

        {/* Main Dashboard Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          
          {/* Earth Overview */}
          <div className="lg:col-span-2 p-6 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm flex flex-col">
            <div className="flex justify-between items-center mb-4">
              <h3 className="text-lg font-bold text-white">Live Earth Overview</h3>
              <Link href="/geo-graph" className="text-xs text-indigo-400 hover:text-indigo-300 font-medium">View Full Map →</Link>
            </div>
            <div className="flex-1 rounded-xl bg-slate-900 border border-slate-800 relative overflow-hidden min-h-[300px] flex items-center justify-center">
               <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1614730321146-b6fa6a46bcb4?q=80&w=1000&auto=format&fit=crop')] bg-cover bg-center opacity-40"></div>
               <div className="absolute w-3 h-3 rounded-full bg-red-500 shadow-[0_0_15px_#ef4444] animate-ping" style={{ top: '45%', left: '60%' }}></div>
               <div className="relative z-10 text-center">
                  <p className="text-sm text-slate-300 bg-slate-900/80 px-3 py-1 rounded-full border border-slate-700 backdrop-blur-sm">Global monitoring active. 3 regions flagged.</p>
               </div>
            </div>
          </div>

          {/* Recent Alerts */}
          <div className="p-6 rounded-2xl bg-[#0F172A]/80 border border-slate-800/60 backdrop-blur-sm">
            <div className="flex justify-between items-center mb-6">
              <h3 className="text-lg font-bold text-white">Recent Alerts</h3>
              <span className="text-xs text-indigo-400 hover:text-indigo-300 font-medium cursor-pointer">View All</span>
            </div>
            <div className="space-y-4">
              <div className="p-3 rounded-lg bg-red-500/5 border border-red-500/10 hover:bg-red-500/10 transition-colors flex gap-3">
                <AlertTriangle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-white">Forest Fire Detected</h4>
                  <p className="text-xs text-slate-400">Kanha, Madhya Pradesh</p>
                  <p className="text-[10px] text-slate-500 mt-1">10:34 AM</p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-blue-500/5 border border-blue-500/10 hover:bg-blue-500/10 transition-colors flex gap-3">
                <AlertTriangle className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-white">Flood Detected</h4>
                  <p className="text-xs text-slate-400">Brahmaputra, Assam</p>
                  <p className="text-[10px] text-slate-500 mt-1">09:15 AM</p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/10 hover:bg-amber-500/10 transition-colors flex gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-white">Heatwave Warning</h4>
                  <p className="text-xs text-slate-400">Vidarbha, Maharashtra</p>
                  <p className="text-[10px] text-slate-500 mt-1">08:45 AM</p>
                </div>
              </div>
              <div className="p-3 rounded-lg bg-emerald-500/5 border border-emerald-500/10 hover:bg-emerald-500/10 transition-colors flex gap-3">
                <AlertTriangle className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
                <div>
                  <h4 className="text-sm font-semibold text-white">Land Changes Detected</h4>
                  <p className="text-xs text-slate-400">Rajasthan, India</p>
                  <p className="text-[10px] text-slate-500 mt-1">Yesterday</p>
                </div>
              </div>
            </div>
          </div>
        </div>

      </div>
    </DashboardLayout>
  );
}
