export default function ResultViewer({ cloudFreeUrl, uncertaintyUrl, mode }) {
  if (!cloudFreeUrl && !uncertaintyUrl) return null;

  return (
    <div className="card p-6 animate-slide-up">
      <div className="flex items-center justify-between mb-5">
        <h3 className="text-lg font-semibold text-slate-800">Inference Results</h3>
        {mode && (
          <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-aether-100 text-aether-700">
            {mode === 'model' ? 'Neural Network' : 'Mock Pipeline'}
          </span>
        )}
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div>
          <p className="text-sm font-medium text-slate-600 mb-2">Cloud-Free Reconstruction</p>
          <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
            <img src={cloudFreeUrl} alt="Cloud-free reconstruction" className="w-full h-56 object-cover" />
          </div>
        </div>
        <div>
          <p className="text-sm font-medium text-slate-600 mb-2">Epistemic Uncertainty Heatmap</p>
          <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-50 relative">
            <img
              src={uncertaintyUrl}
              alt="Uncertainty heatmap"
              className="w-full h-56 object-cover"
              style={{ filter: 'contrast(1.2)' }}
            />
            <div className="absolute bottom-2 right-2 flex items-center gap-1 text-[10px] bg-white/90 px-2 py-1 rounded border border-slate-200">
              <span className="w-3 h-3 rounded-sm bg-blue-200" /> Low
              <span className="w-3 h-3 rounded-sm bg-yellow-400 ml-1" />
              <span className="w-3 h-3 rounded-sm bg-red-500" /> High
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
