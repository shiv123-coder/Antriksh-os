import { useEffect, useState } from 'react';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { TrendingUp, Users, CheckCircle, Layers } from 'lucide-react';
import { apiFetch } from '../lib/api';
import { useAuth } from '../context/AuthContext';

export default function AnalyticsDashboard() {
  const { getIdToken, isAdmin } = useAuth();
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => {
    if (!isAdmin) return;
    (async () => {
      try {
        const token = await getIdToken();
        const data = await apiFetch('/api/admin/analytics', { token });
        setAnalytics(data);
      } catch {
        setAnalytics(null);
      }
    })();
  }, [getIdToken, isAdmin]);

  const stats = analytics
    ? [
        { icon: Layers, label: 'Total Predictions', value: analytics.total_predictions },
        { icon: CheckCircle, label: 'Successful', value: analytics.successful_predictions },
        { icon: Users, label: 'Unique Users', value: analytics.unique_users },
        { icon: TrendingUp, label: 'Success Rate', value: `${analytics.success_rate}%` },
      ]
    : [
        { icon: Layers, label: 'Your Session', value: 'Active' },
        { icon: CheckCircle, label: 'Pipeline', value: 'Ready' },
        { icon: TrendingUp, label: 'Model', value: 'U-Net Dual-Head' },
      ];

  const chartData = analytics
    ? [
        { name: 'Total', count: analytics.total_predictions },
        { name: 'Success', count: analytics.successful_predictions },
        { name: 'Users', count: analytics.unique_users },
      ]
    : [
        { name: 'SAR', count: 1 },
        { name: 'Optical', count: 1 },
        { name: 'Output', count: 2 },
      ];

  return (
    <div className="card p-5 animate-fade-in">
      <h3 className="text-sm font-semibold text-slate-700 mb-4">
        {isAdmin ? 'Analytics Dashboard' : 'Pipeline Overview'}
      </h3>

      <div className="grid grid-cols-2 gap-3 mb-5">
        {stats.map(({ icon: Icon, label, value }) => (
          <div key={label} className="p-3 rounded-lg bg-slate-50 border border-slate-100">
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
            <YAxis tick={{ fontSize: 11 }} />
            <Tooltip />
            <Bar dataKey="count" fill="#0c87eb" radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
