"use client";

import DashboardLayout from "@/components/DashboardLayout";
import { useAuth } from "@/context/AuthContext";
import { User, ShieldAlert, Users, Droplets, Mail, Calendar } from "lucide-react";
import { motion } from "framer-motion";

export default function ProfilePage() {
  const { user, role } = useAuth();

  const getRoleIcon = () => {
    switch (role) {
      case "COMMANDER": return <ShieldAlert className="w-8 h-8 text-indigo-400" />;
      case "RESPONDER": return <Users className="w-8 h-8 text-orange-400" />;
      case "AGRONOMIST": return <Droplets className="w-8 h-8 text-emerald-400" />;
      default: return <User className="w-8 h-8 text-slate-400" />;
    }
  };

  const getRoleColor = () => {
    switch (role) {
      case "COMMANDER": return "bg-indigo-500/10 border-indigo-500/30 text-indigo-400";
      case "RESPONDER": return "bg-orange-500/10 border-orange-500/30 text-orange-400";
      case "AGRONOMIST": return "bg-emerald-500/10 border-emerald-500/30 text-emerald-400";
      default: return "bg-slate-500/10 border-slate-500/30 text-slate-400";
    }
  };

  return (
    <DashboardLayout>
      <div className="w-full h-full p-8 overflow-y-auto">
        <div className="max-w-4xl mx-auto space-y-8">
          
          <div>
            <h1 className="text-3xl font-black text-white tracking-tight mb-2">OPERATOR PROFILE</h1>
            <p className="text-slate-400">Manage your clearance details and system identity.</p>
          </div>

          <motion.div 
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="p-8 rounded-3xl border border-slate-800 bg-slate-900/50 backdrop-blur-xl relative overflow-hidden"
          >
            {/* Background Glow */}
            <div className="absolute top-0 right-0 w-64 h-64 bg-indigo-500/5 blur-[100px] rounded-full pointer-events-none" />
            
            <div className="flex flex-col md:flex-row items-center gap-8 relative z-10">
              <div className={`w-32 h-32 rounded-3xl flex items-center justify-center border-2 shadow-2xl ${getRoleColor()}`}>
                {getRoleIcon()}
              </div>
              
              <div className="flex-1 text-center md:text-left">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border mb-4 text-xs font-bold tracking-widest uppercase ${getRoleColor()}">
                  {role || "UNKNOWN ROLE"} CLEARANCE
                </div>
                <h2 className="text-4xl font-black text-white mb-2">{user?.displayName || "Authorized Operator"}</h2>
                <div className="flex flex-col md:flex-row items-center gap-4 text-slate-400">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4" />
                    <span>{user?.email}</span>
                  </div>
                  <div className="hidden md:block w-1 h-1 rounded-full bg-slate-700" />
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    <span>Joined {user?.metadata?.creationTime ? new Date(user.metadata.creationTime).toLocaleDateString() : "Recently"}</span>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="p-6 rounded-2xl border border-slate-800 bg-slate-900/30">
              <h3 className="text-lg font-bold text-white mb-4">Security Credentials</h3>
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">Authentication Provider</label>
                  <p className="text-slate-300 bg-slate-950 px-4 py-2 rounded-lg border border-slate-800">Firebase Auth (Email/Password)</p>
                </div>
                <div>
                  <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider block mb-1">Unique Identifier (UID)</label>
                  <p className="text-slate-300 bg-slate-950 px-4 py-2 rounded-lg border border-slate-800 font-mono text-xs">{user?.uid}</p>
                </div>
              </div>
            </motion.div>

            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="p-6 rounded-2xl border border-slate-800 bg-slate-900/30">
              <h3 className="text-lg font-bold text-white mb-4">Assigned Protocols</h3>
              <ul className="space-y-3 text-slate-400">
                <li className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                  Real-time Telemetry Access
                </li>
                <li className="flex items-center gap-3">
                  <div className="w-2 h-2 rounded-full bg-emerald-500" />
                  Encrypted Data Transmission
                </li>
                {role === "COMMANDER" && (
                  <li className="flex items-center gap-3">
                    <div className="w-2 h-2 rounded-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
                    <span className="text-indigo-300 font-medium">Master Override Protocols</span>
                  </li>
                )}
              </ul>
            </motion.div>
          </div>

        </div>
      </div>
    </DashboardLayout>
  );
}
