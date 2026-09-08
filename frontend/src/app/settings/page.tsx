"use client";

import { useState } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import { Bell, Monitor, Lock, HardDrive, Wifi, Shield } from "lucide-react";
import { motion } from "framer-motion";

export default function SettingsPage() {
  const [notifications, setNotifications] = useState(true);
  const [autoSync, setAutoSync] = useState(true);
  const [dataCollection, setDataCollection] = useState(false);
  const [highContrast, setHighContrast] = useState(false);

  const Toggle = ({ enabled, onChange }: { enabled: boolean, onChange: (v: boolean) => void }) => (
    <div 
      onClick={() => onChange(!enabled)}
      className={`w-12 h-6 rounded-full cursor-pointer relative transition-colors ${enabled ? 'bg-indigo-500' : 'bg-slate-700'}`}
    >
      <div className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${enabled ? 'translate-x-6' : 'translate-x-0'}`} />
    </div>
  );

  return (
    <DashboardLayout>
      <div className="w-full h-full p-8 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-8">
          
          <div>
            <h1 className="text-3xl font-black text-white tracking-tight mb-2">SYSTEM SETTINGS</h1>
            <p className="text-slate-400">Configure global preferences and node connections.</p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            
            <div className="lg:col-span-2 space-y-6">
              
              {/* Network Settings */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 backdrop-blur-sm">
                <div className="flex items-center gap-3 mb-6">
                  <Wifi className="w-5 h-5 text-indigo-400" />
                  <h2 className="text-xl font-bold text-white">Network & Sync</h2>
                </div>
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-slate-200">Satellite Auto-Sync</h3>
                      <p className="text-sm text-slate-400">Automatically pull latest imagery when available</p>
                    </div>
                    <Toggle enabled={autoSync} onChange={setAutoSync} />
                  </div>
                  <div className="w-full h-px bg-slate-800" />
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-slate-200">Push Notifications</h3>
                      <p className="text-sm text-slate-400">Alerts for severe weather or security events</p>
                    </div>
                    <Toggle enabled={notifications} onChange={setNotifications} />
                  </div>
                </div>
              </motion.div>

              {/* Display Settings */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 backdrop-blur-sm">
                <div className="flex items-center gap-3 mb-6">
                  <Monitor className="w-5 h-5 text-indigo-400" />
                  <h2 className="text-xl font-bold text-white">Display Preferences</h2>
                </div>
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-slate-200">High Contrast Mode</h3>
                      <p className="text-sm text-slate-400">Increase UI contrast for harsh sunlight conditions</p>
                    </div>
                    <Toggle enabled={highContrast} onChange={setHighContrast} />
                  </div>
                </div>
              </motion.div>

              {/* Security Settings */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 backdrop-blur-sm">
                <div className="flex items-center gap-3 mb-6">
                  <Lock className="w-5 h-5 text-indigo-400" />
                  <h2 className="text-xl font-bold text-white">Security & Privacy</h2>
                </div>
                <div className="space-y-6">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-slate-200">Diagnostic Data Collection</h3>
                      <p className="text-sm text-slate-400">Send anonymous usage data to improve Antariksh-OS</p>
                    </div>
                    <Toggle enabled={dataCollection} onChange={setDataCollection} />
                  </div>
                  <div className="w-full h-px bg-slate-800" />
                  <button className="px-4 py-2 rounded-lg border border-slate-700 hover:bg-slate-800 text-sm font-medium text-white transition-colors">
                    Change Password
                  </button>
                </div>
              </motion.div>

            </div>

            {/* Side Status Panel */}
            <div className="space-y-6">
              <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 backdrop-blur-sm">
                <div className="flex items-center gap-3 mb-4">
                  <Shield className="w-5 h-5 text-emerald-400" />
                  <h3 className="font-bold text-white">System Status</h3>
                </div>
                <div className="space-y-3">
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-400">Version</span>
                    <span className="text-slate-200 font-mono">v2.4.0-edge</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-400">Server</span>
                    <span className="text-emerald-400 font-medium">Connected</span>
                  </div>
                  <div className="flex justify-between items-center text-sm">
                    <span className="text-slate-400">Last Backup</span>
                    <span className="text-slate-200">2 hours ago</span>
                  </div>
                </div>
              </div>

              <div className="p-6 rounded-2xl border border-slate-800 bg-slate-900/50 backdrop-blur-sm">
                <div className="flex items-center gap-3 mb-4">
                  <HardDrive className="w-5 h-5 text-blue-400" />
                  <h3 className="font-bold text-white">Local Storage</h3>
                </div>
                <div className="mb-2 flex justify-between text-xs text-slate-400">
                  <span>2.4 GB Used</span>
                  <span>10 GB Total</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-800 overflow-hidden">
                  <div className="h-full bg-blue-500 w-[24%]" />
                </div>
                <button className="w-full mt-4 text-xs text-slate-400 hover:text-white transition-colors py-2 border border-slate-800 rounded-lg hover:bg-slate-800">
                  Clear Cache
                </button>
              </div>
            </div>

          </div>

        </div>
      </div>
    </DashboardLayout>
  );
}
