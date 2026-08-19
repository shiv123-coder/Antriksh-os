import { useCallback, useState } from 'react';
import { Upload, ImageIcon, X } from 'lucide-react';

export default function ImageUploadZone({ label, sublabel, file, onFileSelect, disabled }) {
  const [dragOver, setDragOver] = useState(false);

  const handleDrop = useCallback(
    (e) => {
      e.preventDefault();
      setDragOver(false);
      if (disabled) return;
      const dropped = e.dataTransfer.files[0];
      if (dropped?.type.startsWith('image/')) onFileSelect(dropped);
    },
    [disabled, onFileSelect]
  );

  return (
    <div className="flex-1 min-w-[280px]">
      <p className="text-sm font-semibold text-slate-700 mb-1">{label}</p>
      <p className="text-xs text-slate-500 mb-3">{sublabel}</p>

      <div
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
        className={`relative border-2 border-dashed rounded-2xl p-6 transition-all duration-300 cursor-pointer overflow-hidden group
          ${dragOver ? 'border-aether-500 bg-aether-50/80 scale-[1.02] shadow-lg shadow-aether-500/20' : 'border-slate-300/80 bg-white/40 backdrop-blur-sm'}
          ${disabled ? 'opacity-50 pointer-events-none' : 'hover:border-aether-400 hover:bg-white/60 hover:shadow-md'}`}
      >
        <input
          type="file"
          accept="image/*"
          disabled={disabled}
          className="absolute inset-0 opacity-0 cursor-pointer"
          onChange={(e) => e.target.files[0] && onFileSelect(e.target.files[0])}
        />

        {file ? (
          <div className="animate-fade-in">
            <div className="relative">
              <img
                src={URL.createObjectURL(file)}
                alt={label}
                className="w-full h-40 object-cover rounded-lg border border-slate-200"
              />
              {!disabled && (
                <button
                  type="button"
                  onClick={(e) => { e.stopPropagation(); onFileSelect(null); }}
                  className="absolute top-2 right-2 p-1 rounded-full bg-white/90 border border-slate-200 shadow-sm hover:bg-red-50"
                >
                  <X className="w-4 h-4 text-slate-600" />
                </button>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-500 truncate">{file.name}</p>
          </div>
        ) : (
          <div className="flex flex-col items-center py-6 text-slate-500">
            <div className="p-3 rounded-full bg-white border border-slate-200 mb-3">
              {label.includes('SAR') ? <Upload className="w-6 h-6 text-aether-600" /> : <ImageIcon className="w-6 h-6 text-aether-600" />}
            </div>
            <p className="text-sm font-medium text-slate-700">Drag & drop or click to upload</p>
            <p className="text-xs mt-1">PNG, JPG, TIFF supported</p>
          </div>
        )}
      </div>
    </div>
  );
}
