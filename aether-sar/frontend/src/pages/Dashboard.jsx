import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Shield, Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { uploadToStorage } from '../hooks/useUpload';
import { apiFetch } from '../lib/api';
import ImageUploadZone from '../components/ImageUploadZone';
import ResultViewer from '../components/ResultViewer';
import SystemStatus from '../components/SystemStatus';
import RecentUploads from '../components/RecentUploads';
import AnalyticsDashboard from '../components/AnalyticsDashboard';

export default function Dashboard() {
  const { user, isAdmin, logout, getIdToken } = useAuth();
  const [sarFile, setSarFile] = useState(null);
  const [opticalFile, setOpticalFile] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handlePredict = async () => {
    if (!sarFile || !opticalFile) {
      setError('Please upload both SAR and Cloudy Optical images.');
      return;
    }

    setError('');
    setProcessing(true);
    setResult(null);

    try {
      setProgress('Uploading SAR image to Cloud Storage...');
      const sarUrl = await uploadToStorage(sarFile, user.uid, 'sar');

      setProgress('Uploading Cloudy Optical image...');
      const opticalUrl = await uploadToStorage(opticalFile, user.uid, 'optical');

      setProgress('Running Dual-Head U-Net inference...');
      const token = await getIdToken();
      const data = await apiFetch('/api/predict', {
        token,
        method: 'POST',
        body: { sar_url: sarUrl, optical_url: opticalUrl },
      });

      setResult(data);
      setProgress('');
    } catch (err) {
      setError(err.message || 'Prediction failed');
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-slate-50/80">
      <header className="border-b border-slate-200 bg-white/80 backdrop-blur-sm sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-aether-600" />
              AETHER-SAR
            </h1>
            <p className="text-xs text-slate-500">ANTARIKSH-OS · Epistemic Uncertainty Mapping</p>
          </div>
          <div className="flex items-center gap-3">
            {isAdmin && (
              <Link to="/admin" className="btn-secondary text-sm py-2 px-3">
                <Shield className="w-4 h-4" /> Admin
              </Link>
            )}
            <span className="text-sm text-slate-600 hidden sm:inline">{user?.email}</span>
            <button onClick={logout} className="btn-secondary text-sm py-2 px-3">
              <LogOut className="w-4 h-4" /> Logout
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-8">
        <section className="animate-slide-up">
          <h2 className="text-2xl font-bold text-slate-800 mb-1">Cloud Removal Pipeline</h2>
          <p className="text-slate-500 text-sm mb-6">
            Upload Sentinel-1 SAR and Sentinel-2 cloudy optical imagery for radar-guided reconstruction.
          </p>

          <div className="card p-6">
            <div className="flex flex-wrap gap-6 mb-6">
              <ImageUploadZone
                label="SAR Image (Sentinel-1)"
                sublabel="Radar imagery — penetrates cloud cover"
                file={sarFile}
                onFileSelect={setSarFile}
                disabled={processing}
              />
              <ImageUploadZone
                label="Cloudy Optical (Sentinel-2)"
                sublabel="RGB optical image with cloud obstruction"
                file={opticalFile}
                onFileSelect={setOpticalFile}
                disabled={processing}
              />
            </div>

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-2 mb-4">{error}</p>
            )}

            {progress && (
              <p className="text-sm text-aether-700 bg-aether-50 border border-aether-100 rounded-lg px-4 py-2 mb-4 flex items-center gap-2">
                <Loader2 className="w-4 h-4 animate-spin" /> {progress}
              </p>
            )}

            <button
              onClick={handlePredict}
              disabled={processing || !sarFile || !opticalFile}
              className="btn-primary"
            >
              {processing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              {processing ? 'Processing...' : 'Run Cloud Removal'}
            </button>
          </div>
        </section>

        {result && (
          <ResultViewer
            cloudFreeUrl={result.cloud_free_url}
            uncertaintyUrl={result.uncertainty_url}
            mode={result.mode}
          />
        )}

        <section className="grid lg:grid-cols-3 gap-6">
          <SystemStatus />
          <RecentUploads />
          <AnalyticsDashboard />
        </section>
      </main>
    </div>
  );
}
