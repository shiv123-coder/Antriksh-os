import { useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, Shield, Sparkles, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { uploadToStorage } from '../hooks/useUpload';
import { apiFetch } from '../lib/api';
import ImageUploadZone from '../components/ImageUploadZone';
import GpsInputZone from '../components/GpsInputZone';
import ResultViewer from '../components/ResultViewer';
import SystemStatus from '../components/SystemStatus';
import RecentUploads from '../components/RecentUploads';
import AnalyticsDashboard from '../components/AnalyticsDashboard';

export default function Dashboard() {
  const { user, isAdmin, logout, getIdToken } = useAuth();
  const [inputMode, setInputMode] = useState('manual'); // 'manual' or 'live'
  const [sarFile, setSarFile] = useState(null);
  const [opticalFile, setOpticalFile] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [progress, setProgress] = useState('');
  const [result, setResult] = useState(null);
  const [error, setError] = useState('');

  const handleLiveFetch = async (gpsData) => {
    setError('');
    setProcessing(true);
    setResult(null);

    try {
      setProgress('Connecting to Google Earth Engine... pulling live data...');
      const token = await getIdToken();
      const data = await apiFetch('/api/fetch-live', {
        token,
        method: 'POST',
        body: gpsData,
      });

      setResult(data);
      setProgress('');
    } catch (err) {
      setError(err.message || 'Live fetch failed');
    } finally {
      setProcessing(false);
    }
  };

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
      const token = await getIdToken();
      const sarUrl = await uploadToStorage(sarFile, user.uid, 'sar', token);

      setProgress('Uploading Cloudy Optical image...');
      const opticalUrl = await uploadToStorage(opticalFile, user.uid, 'optical', token);

      setProgress('Running Dual-Head U-Net inference...');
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
    <div className="min-h-screen relative overflow-hidden">
      <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')] opacity-[0.03] pointer-events-none mix-blend-multiply"></div>
      <header className="border-b border-white/20 bg-white/40 backdrop-blur-xl sticky top-0 z-10 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between">
          <div>
            <h1 className="text-xl font-bold text-slate-800 flex items-center gap-2 group">
              <Sparkles className="w-5 h-5 text-aether-600 animate-pulse-soft group-hover:rotate-12 transition-transform" />
              <span className="bg-clip-text text-transparent bg-gradient-to-r from-slate-800 to-aether-900">AETHER-SAR</span>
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
        <section className="animate-slide-up relative z-0">
          <div className="absolute -top-20 -left-20 w-72 h-72 bg-aether-400/20 rounded-full blur-3xl -z-10 animate-float"></div>
          <div className="absolute top-40 -right-20 w-96 h-96 bg-purple-400/10 rounded-full blur-3xl -z-10 animate-float" style={{animationDelay: '2s'}}></div>
          
          <h2 className="text-3xl font-extrabold tracking-tight text-slate-800 mb-2">Cloud Removal Engine</h2>
          <p className="text-slate-500 text-base mb-8 max-w-2xl">
            Harness the power of radar-guided AI to perfectly reconstruct optical imagery through dense cloud cover.
          </p>

          <div className="glass-panel p-8 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/40 to-transparent -translate-x-full group-hover:animate-shimmer pointer-events-none"></div>
            <div className="flex justify-center gap-4 mb-6 border-b border-slate-100 pb-4">
              <button 
                className={`px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${inputMode === 'manual' ? 'border-aether-600 text-aether-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                onClick={() => setInputMode('manual')}
              >
                Manual Upload
              </button>
              <button 
                className={`px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${inputMode === 'live' ? 'border-aether-600 text-aether-600' : 'border-transparent text-slate-500 hover:text-slate-700'}`}
                onClick={() => setInputMode('live')}
              >
                Live GPS Fetch
              </button>
            </div>

            {inputMode === 'manual' ? (
              <>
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
              </>
            ) : (
              <>
                <GpsInputZone onFetch={handleLiveFetch} disabled={processing} />
                
                {error && (
                  <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-4 py-2 mt-4">{error}</p>
                )}

                {progress && (
                  <p className="text-sm text-aether-700 bg-aether-50 border border-aether-100 rounded-lg px-4 py-2 mt-4 flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin" /> {progress}
                  </p>
                )}
              </>
            )}
          </div>
        </section>

        {result && (
          <ResultViewer
            cloudFreeUrl={result.cloud_free_url}
            uncertaintyUrl={result.uncertainty_url}
            mode={result.mode}
          />
        )}

        <section className="grid lg:grid-cols-3 gap-8 mt-12 animate-slide-up" style={{animationDelay: '0.2s'}}>
          <SystemStatus />
          <RecentUploads />
          <AnalyticsDashboard />
        </section>
      </main>
    </div>
  );
}
