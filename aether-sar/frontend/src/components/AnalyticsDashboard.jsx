import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingUp, CheckCircle, Layers } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function AnalyticsDashboard() {
  const { getIdToken } = useAuth();
  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const token = await getIdToken();
        const data = await apiFetch('/api/history?limit=100', { token });
        setHistory(data.history || []);
      } catch (err) {
        console.error("Failed to load user history", err);
      } finally {
        setLoading(false);
      }
    })();
  }, [getIdToken]);

  const totalRuns = history.length;
  const recentRuns = history.filter(h => new Date(h.timestamp) > new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)).length;

  const stats = [
    { icon: Layers, label: 'Your Total Predictions', value: loading ? '...' : totalRuns },
    { icon: CheckCircle, label: 'Success Rate', value: '100%' },
    { icon: TrendingUp, label: 'Recent (7 Days)', value: loading ? '...' : recentRuns },
  ];

  // Group history by date for the chart
  const chartData = [];
  if (!loading && totalRuns > 0) {
    const counts = {};
    history.forEach(item => {
      const date = new Date(item.timestamp).toLocaleDateString();
      counts[date] = (counts[date] || 0) + 1;
    });
    Object.keys(counts).forEach(date => {
      chartData.push({ name: date.split('/')[1] + '/' + date.split('/')[0], count: counts[date] });
    });
    // Reverse to show chronological order
    chartData.reverse();
  } else {
    // Fallback empty chart if no runs yet
    chartData.push({ name: 'No data', count: 0 });
  }

  return (
    <div className="card p-5 animate-fade-in">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">
        Your Personal Analytics
      </h3>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-5">
        {stats.map(({ icon: Icon, label, value }) => (
          <div key={label} className="p-3 rounded-lg bg-slate-50 border border-slate-100 flex flex-col items-center justify-center text-center">
            <Icon className="w-4 h-4 text-aether-600 mb-1" />
            <p className="text-[11px] text-slate-500">{label}</p>
            <p className="text-lg font-semibold text-slate-800">{value}</p>
          </div>
        ))}
      </div>

      <div className="h-36">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={chartData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
            <XAxis dataKey="name" tick={{ fontSize: 11 }} />
            <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" fill="#0c87eb" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
