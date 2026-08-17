import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Database, FileText, HardDrive, Users } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../lib/api';

export default function AdminDashboard() {
  const { getIdToken } = useAuth();
  const [logs, setLogs] = useState([]);
  const [predictions, setPredictions] = useState([]);
  const [storage, setStorage] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const [logsData, predsData, storageData] = await Promise.all([
          apiFetch('/api/admin/logs?limit=50', { token }),
          apiFetch('/api/admin/predictions?limit=50', { token }),
          apiFetch('/api/admin/storage', { token }),
        ]);
        setLogs(logsData.logs || []);
        setPredictions(predsData.predictions || []);
        setStorage(storageData);
      } catch {
        /* admin fetch failed */
      } finally {
        setLoading(false);
      }
    })();
  }, [getIdToken]);

  const uniqueUsers = [...new Set(predictions.map((p) => p.user_email).filter(Boolean))];

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50/80">
      <header className="border-b border-slate-200 bg-white sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <Link to="/" className="btn-secondary text-sm py-2 px-3">
              <ArrowLeft className="w-4 h-4" /> Back
            </Link>
            <div>
              <h1 className="text-xl font-bold text-slate-800">Admin Dashboard</h1>
              <p className="text-xs text-slate-500">System monitoring & user management</p>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
        <div className="grid sm:grid-cols-3 gap-4 animate-slide-up">
          <div className="card p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-aether-50 border border-aether-100">
              <HardDrive className="w-6 h-6 text-aether-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Storage Used</p>
              <p className="text-xl font-bold text-slate-800">{storage?.total_mb ?? '—'} MB</p>
              <p className="text-[11px] text-slate-400">{storage?.file_count ?? 0} files</p>
            </div>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
              <Users className="w-6 h-6 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Active Users</p>
              <p className="text-xl font-bold text-slate-800">{uniqueUsers.length}</p>
            </div>
          </div>
          <div className="card p-5 flex items-center gap-4">
            <div className="p-3 rounded-xl bg-violet-50 border border-violet-100">
              <Database className="w-6 h-6 text-violet-600" />
            </div>
            <div>
              <p className="text-xs text-slate-500">Total Predictions</p>
              <p className="text-xl font-bold text-slate-800">{predictions.length}</p>
            </div>
          </div>
        </div>

        <div className="grid lg:grid-cols-2 gap-6">
          <div className="card p-5 animate-fade-in">
            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
              <FileText className="w-4 h-4" /> System Logs
            </h3>
            {loading ? (
              <p className="text-sm text-slate-400">Loading...</p>
            ) : logs.length === 0 ? (
              <p className="text-sm text-slate-400">No logs recorded yet.</p>
            ) : (
              <div className="max-h-80 overflow-y-auto space-y-2">
                {logs.map((log) => (
                  <div key={log.id} className="text-xs p-2 rounded-lg bg-slate-50 border border-slate-100">
                    <div className="flex items-center justify-between mb-1">
                      <span className={`font-medium uppercase ${log.level === 'error' ? 'text-red-600' : 'text-aether-600'}`}>
                        {log.level}
                      </span>
                      <span className="text-slate-400">{log.timestamp ? new Date(log.timestamp).toLocaleString() : ''}</span>
                    </div>
                    <p className="text-slate-600">{log.message}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card p-5 animate-fade-in">
            <h3 className="text-sm font-semibold text-slate-700 mb-4 flex items-center gap-2">
              <Users className="w-4 h-4" /> All Users & Predictions
            </h3>
            {loading ? (
              <p className="text-sm text-slate-400">Loading...</p>
            ) : predictions.length === 0 ? (
              <p className="text-sm text-slate-400">No predictions in Firestore.</p>
            ) : (
              <div className="max-h-80 overflow-y-auto">
                <table className="w-full text-xs">
                  <thead>
                    <tr className="text-left text-slate-500 border-b border-slate-200">
                      <th className="pb-2 font-medium">User</th>
                      <th className="pb-2 font-medium">Run</th>
                      <th className="pb-2 font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {predictions.map((p) => (
                      <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50">
                        <td className="py-2 text-slate-700 truncate max-w-[140px]">{p.user_email || p.user_id}</td>
                        <td className="py-2 text-slate-500">{p.run_id}</td>
                        <td className="py-2">
                          <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700">{p.status}</span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
