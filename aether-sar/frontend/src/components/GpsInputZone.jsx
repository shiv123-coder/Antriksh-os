import { useState } from 'react';
import { MapPin, Calendar } from 'lucide-react';

export default function GpsInputZone({ onFetch, disabled }) {
  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  
  // Default to the last 7 days
  const today = new Date();
  const lastWeek = new Date(today);
  lastWeek.setDate(lastWeek.getDate() - 7);
  
  const [dateStart, setDateStart] = useState(lastWeek.toISOString().split('T')[0]);
  const [dateEnd, setDateEnd] = useState(today.toISOString().split('T')[0]);

  const handleFetchClick = () => {
    if (!lat || !lng) return;
    onFetch({
      lat: parseFloat(lat),
      lng: parseFloat(lng),
      date_start: dateStart,
      date_end: dateEnd
    });
  };

  return (
    <div className="w-full p-6 border-2 border-slate-200/60 border-dashed rounded-2xl bg-white/40 backdrop-blur-sm transition-all hover:bg-white/60 hover:border-aether-300 hover:shadow-lg group">
      <div className="flex flex-col items-center justify-center text-center space-y-4">
        <div className="p-4 bg-gradient-to-br from-white to-slate-50 rounded-full shadow-sm border border-slate-100 group-hover:scale-110 transition-transform duration-300">
          <MapPin className="w-8 h-8 text-aether-500 group-hover:animate-bounce" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-slate-700">Live GPS Fetch (Earth Engine)</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm">
            Enter coordinates. The system will automatically download the latest Sentinel-1 and Sentinel-2 data for this region.
          </p>
        </div>
        
        <div className="flex flex-wrap gap-4 justify-center mt-4">
          <div className="flex flex-col items-start">
            <label className="text-xs text-slate-500 mb-1">Latitude</label>
            <input 
              type="number" 
              step="any"
              value={lat}
              onChange={e => setLat(e.target.value)}
              placeholder="e.g. 18.5204"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-32 focus:ring-2 focus:ring-aether-500 outline-none"
              disabled={disabled}
            />
          </div>
          <div className="flex flex-col items-start">
            <label className="text-xs text-slate-500 mb-1">Longitude</label>
            <input 
              type="number" 
              step="any"
              value={lng}
              onChange={e => setLng(e.target.value)}
              placeholder="e.g. 73.8567"
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-32 focus:ring-2 focus:ring-aether-500 outline-none"
              disabled={disabled}
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4 justify-center mt-2">
          <div className="flex flex-col items-start">
            <label className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Calendar className="w-3 h-3"/> Start Date</label>
            <input 
              type="date" 
              value={dateStart}
              onChange={e => setDateStart(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-36 focus:ring-2 focus:ring-aether-500 outline-none"
              disabled={disabled}
            />
          </div>
          <div className="flex flex-col items-start">
            <label className="text-xs text-slate-500 mb-1 flex items-center gap-1"><Calendar className="w-3 h-3"/> End Date</label>
            <input 
              type="date" 
              value={dateEnd}
              onChange={e => setDateEnd(e.target.value)}
              className="px-3 py-2 border border-slate-300 rounded-lg text-sm w-36 focus:ring-2 focus:ring-aether-500 outline-none"
              disabled={disabled}
            />
          </div>
        </div>

        <button 
          onClick={handleFetchClick}
          disabled={disabled || !lat || !lng || !dateStart || !dateEnd}
          className="mt-6 btn-primary w-48"
        >
          {disabled ? 'Processing...' : 'Fetch Live Data'}
        </button>

      </div>
    </div>
  );
}
