import { useEffect, useState } from 'react';
import { Clock, Image } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function RecentUploads() {
  const { getIdToken } = useAuth();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const data = await apiFetch('/api/history?limit=5', { token });
        setItems(data.predictions || []);
      } catch {
        setItems([]);
      } finally {
        setLoading(false);
      }
    })();
  }, [getIdToken]);

  return (
    <div className="card p-5 animate-fade-in">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">Recent Uploads</h3>

      {loading ? (
        <p className="text-sm text-slate-400">Loading history...</p>
      ) : items.length === 0 ? (
        <p className="text-sm text-slate-400">No predictions yet. Upload SAR + optical images to begin.</p>
      ) : (
        <ul className="space-y-3">
          {items.map((item) => (
            <li key={item.id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-slate-50 transition-colors">
              <div className="p-2 rounded-lg bg-aether-50 border border-aether-100">
                <Image className="w-4 h-4 text-aether-600" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-slate-700 truncate">Run {item.run_id}</p>
                <p className="text-[11px] text-slate-400 flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {item.created_at ? new Date(item.created_at).toLocaleString() : '—'}
                </p>
              </div>
              <span className={`text-[10px] font-medium px-2 py-0.5 rounded-full ${item.status === 'completed' ? 'bg-emerald-100 text-emerald-700' : 'bg-amber-100 text-amber-700'}`}>
                {item.status}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
