import { useEffect, useState } from 'react';
import { Activity, Cpu, Server, Wifi } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function SystemStatus() {
  const { getIdToken } = useAuth();
  const [status, setStatus] = useState({ status: 'checking', module: 'AETHER-SAR' });

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const data = await apiFetch('/api/health', { token });
        setStatus({ ...data, online: true });
      } catch {
        setStatus({ status: 'offline', online: false });
      }
    })();
  }, [getIdToken]);

  const items = [
    { icon: Server, label: 'API Server', value: status.online ? 'Online' : 'Offline', ok: status.online },
    { icon: Cpu, label: 'Inference Engine', value: 'Dual-Head U-Net', ok: true },
    { icon: Activity, label: 'Module', value: status.module || 'AETHER-SAR', ok: true },
    { icon: Wifi, label: 'Firebase', value: 'Connected', ok: true },
  ];

  return (
    <div className="card p-5 animate-fade-in">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">System Status</h3>
      <div className="space-y-3">
        {items.map(({ icon: Icon, label, value, ok }) => (
          <div key={label} className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm text-slate-600">
              <Icon className="w-4 h-4" />
              {label}
            </div>
            <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${ok ? 'bg-emerald-100 text-emerald-700' : 'bg-red-100 text-red-700'}`}>
              {value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
