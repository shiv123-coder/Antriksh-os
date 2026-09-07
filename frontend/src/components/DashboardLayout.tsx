"use client";

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { 
  LayoutDashboard, Map, Satellite, LineChart, Brain, 
  Bell, Database, FileText, Settings, User, LogOut, 
  Menu, ShieldAlert 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, href: '/dashboard' },
  { id: 'surya-shield', label: 'Space Defense', icon: ShieldAlert, href: '/surya-shield' },
  { id: 'geo-graph', label: 'Routing Map', icon: Map, href: '/geo-graph' },
  { id: 'aether-sar', label: 'Cloud Removal', icon: Satellite, href: '/aether-sar' },
  { id: 'spectra-flow', label: 'Crop Analysis', icon: Brain, href: '/spectra-flow' },
];

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [role, setRole] = useState<string | null>(null);

  useEffect(() => {
    const storedRole = localStorage.getItem('antariksh_role');
    if (!storedRole) {
      router.push('/');
    } else {
      setRole(storedRole);
    }
    
    // Update browser tab title dynamically based on the current route
    const currentItem = NAV_ITEMS.find(i => i.href === pathname);
    if (currentItem) {
      document.title = `${currentItem.label} | Antariksh-OS`;
    } else {
      document.title = 'Antariksh-OS';
    }
  }, [pathname, router]);

  if (!role) return null;

  const handleLogout = () => {
    localStorage.removeItem('antariksh_role');
    router.push('/');
  };

  return (
    <div className="flex h-screen bg-[#0B1120] text-slate-300 font-sans overflow-hidden selection:bg-indigo-500/30">
      
      <motion.aside 
        initial={{ width: 260 }}
        animate={{ width: isSidebarOpen ? 260 : 80 }}
        className="flex flex-col h-full bg-[#0F172A]/90 border-r border-slate-800/60 backdrop-blur-xl z-50 shrink-0 relative"
      >
        <div className="h-16 flex items-center justify-between px-4 border-b border-slate-800/60">
          <Link href="/dashboard" className="flex items-center gap-3 overflow-hidden">
            <div className="w-8 h-8 rounded bg-gradient-to-br from-indigo-500 to-blue-600 flex items-center justify-center shrink-0 shadow-[0_0_15px_rgba(99,102,241,0.4)]">
              <ShieldAlert className="w-4 h-4 text-white" />
            </div>
            <AnimatePresence>
              {isSidebarOpen && (
                <motion.span 
                  initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -10 }}
                  className="font-bold text-white tracking-wide whitespace-nowrap"
                >
                  ANTARIKSH-OS
                </motion.span>
              )}
            </AnimatePresence>
          </Link>
          <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="text-slate-400 hover:text-white p-1 rounded-md hover:bg-slate-800 transition-colors shrink-0">
            <Menu className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 px-3 space-y-1 scrollbar-thin scrollbar-thumb-slate-800">
          {NAV_ITEMS.map((item) => {
            const isActive = pathname === item.href;
            if (role === 'RESPONDER' && !['/geo-graph', '/dashboard'].includes(item.href)) return null;
            if (role === 'AGRONOMIST' && !['/spectra-flow', '/dashboard'].includes(item.href)) return null;

            return (
              <Link key={item.id} href={item.href} className={`flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all group ${isActive ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' : 'hover:bg-slate-800/50 hover:text-slate-200 border border-transparent'}`}>
                <item.icon className={`w-5 h-5 shrink-0 ${isActive ? 'text-indigo-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
                <AnimatePresence>
                  {isSidebarOpen && (
                    <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="font-medium whitespace-nowrap text-sm">
                      {item.label}
                    </motion.span>
                  )}
                </AnimatePresence>
                {isActive && isSidebarOpen && (
                  <motion.div layoutId="activeNav" className="absolute left-0 w-1 h-8 bg-indigo-500 rounded-r-md" />
                )}
              </Link>
            );
          })}
        </div>

        <div className="p-3 border-t border-slate-800/60 space-y-1 overflow-hidden">
          <Link href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-800/50 hover:text-slate-200 transition-all group">
            <Settings className="w-5 h-5 shrink-0 text-slate-500 group-hover:text-slate-300" />
            <AnimatePresence>
              {isSidebarOpen && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="font-medium text-sm whitespace-nowrap">Settings</motion.span>}
            </AnimatePresence>
          </Link>
          <Link href="#" className="flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-slate-800/50 hover:text-slate-200 transition-all group">
            <User className="w-5 h-5 shrink-0 text-slate-500 group-hover:text-slate-300" />
            <AnimatePresence>
              {isSidebarOpen && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="font-medium text-sm whitespace-nowrap">Profile</motion.span>}
            </AnimatePresence>
          </Link>
          <button onClick={handleLogout} className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg hover:bg-red-500/10 text-slate-500 hover:text-red-400 transition-all group">
            <LogOut className="w-5 h-5 shrink-0 group-hover:text-red-400" />
            <AnimatePresence>
              {isSidebarOpen && <motion.span initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="font-medium text-sm whitespace-nowrap">Logout</motion.span>}
            </AnimatePresence>
          </button>
        </div>
      </motion.aside>

      <div className="flex-1 flex flex-col h-full min-w-0 bg-[#0B1120] relative">
        <div className="absolute top-[-20%] left-[-10%] w-[800px] h-[800px] bg-indigo-600/5 blur-[150px] rounded-full pointer-events-none" />
        <div className="absolute bottom-[-20%] right-[-10%] w-[600px] h-[600px] bg-blue-600/5 blur-[120px] rounded-full pointer-events-none" />

        <header className="h-16 flex items-center justify-between px-6 border-b border-slate-800/60 bg-[#0F172A]/50 backdrop-blur-md z-40 shrink-0">
          <div className="flex items-center gap-4">
             <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                <div className="w-1.5 h-6 bg-indigo-500 rounded-full" />
                {NAV_ITEMS.find(i => i.href === pathname)?.label || "Dashboard"}
             </h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="hidden md:flex items-center gap-2 bg-slate-800/50 border border-slate-700/50 px-3 py-1.5 rounded-lg">
              <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-xs font-medium text-slate-300">System Online</span>
            </div>
            <div className="flex items-center gap-3 pl-4 border-l border-slate-700/50">
              <div className="text-right hidden sm:block">
                <p className="text-sm font-bold text-white">{role === 'COMMANDER' ? 'Admin User' : role === 'RESPONDER' ? 'Field Officer' : 'Agronomist'}</p>
                <p className="text-xs text-indigo-400">{role}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-slate-700 border-2 border-indigo-500 overflow-hidden flex items-center justify-center shadow-[0_0_10px_rgba(99,102,241,0.3)]">
                <User className="w-5 h-5 text-slate-300" />
              </div>
            </div>
          </div>
        </header>

        <main className="flex-1 overflow-auto relative z-10 p-6 scrollbar-thin scrollbar-thumb-slate-800">
          {children}
        </main>
      </div>
    </div>
  );
}
