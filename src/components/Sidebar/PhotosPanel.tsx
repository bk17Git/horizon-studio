import React, { useRef, useState } from 'react';
import { Upload, Shield } from 'lucide-react';
import { loadImageDimensions, readImageFileAsset } from '../../platform/media';
import { useTheme } from '../../context/ThemeContext';
import { DOOMSDAY_POSTERS } from '../../data/doomsdayAssets';

interface PhotosPanelProps {
  onAddImage: (src: string, width: number, height: number) => void;
}

// Curated high quality sample photos for instant testing
const SAMPLE_PHOTOS = [
  {
    name: 'Ocean Coast',
    url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80',
    aspect: 1.5,
  },
  {
    name: 'Sunset Dunes',
    url: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1200&auto=format&fit=crop&q=80',
    aspect: 1.5,
  },
  {
    name: 'Urban Architecture',
    url: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=1200&auto=format&fit=crop&q=80',
    aspect: 1.2,
  },
  {
    name: 'Vintage Camera',
    url: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=1200&auto=format&fit=crop&q=80',
    aspect: 1.0,
  },
  {
    name: 'Palm Minimal',
    url: 'https://images.unsplash.com/photo-1516205651411-aef33a44f7c2?w=1200&auto=format&fit=crop&q=80',
    aspect: 0.8,
  },
  {
    name: 'Coffee Aesthetic',
    url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200&auto=format&fit=crop&q=80',
    aspect: 1.3,
  },
];

export const PhotosPanel: React.FC<PhotosPanelProps> = ({ onAddImage }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isImporting, setIsImporting] = useState(false);
  const { isDoomsday } = useTheme();

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    e.target.value = '';
    if (selected.length === 0) return;

    setIsImporting(true);
    try {
      for (const file of selected) {
        const asset = await readImageFileAsset(file);
        if (asset) {
          onAddImage(asset.src, asset.width, asset.height);
        }
      }
    } finally {
      setIsImporting(false);
    }
  };

  const handleSampleClick = async (url: string) => {
    const asset = await loadImageDimensions(url);
    if (asset) {
      onAddImage(asset.src, asset.width, asset.height);
    }
  };

  return (
    <div className="flex flex-col space-y-4 p-4 pb-10">
      <div className="shrink-0">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Add Photos</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Drop photos freely onto your canvas. Seamlessly span them across slides.
        </p>
      </div>

      {/* Upload Button */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        onChange={handleFileUpload}
        className="hidden"
      />
      <button
        onClick={() => fileInputRef.current?.click()}
        disabled={isImporting}
        aria-busy={isImporting}
        className="flex flex-col items-center justify-center p-6 rounded-2xl border-2 border-dashed border-scrl-primary/40 hover:border-scrl-primary bg-scrl-light/30 dark:bg-slate-800/40 hover:bg-scrl-light/60 dark:hover:bg-slate-800/80 transition-all duration-200 group w-full disabled:opacity-60"
      >
        <div className="w-12 h-12 rounded-full bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center text-scrl-primary dark:text-scrl-accent group-hover:scale-110 transition-transform mb-2">
          {isImporting ? (
            <div className="w-5 h-5 border-2 border-scrl-primary border-t-transparent rounded-full animate-spin" />
          ) : (
            <Upload className="w-5 h-5" />
          )}
        </div>
        <span className="text-xs font-bold text-slate-800 dark:text-slate-200">
          {isImporting ? 'Loading Gallery Photos...' : 'Upload Your Photos'}
        </span>
        <span className="text-[10px] text-slate-400 dark:text-slate-500 mt-0.5">PNG, JPG, WEBP (Multi-select)</span>
      </button>

      {/* Doomsday Posters (only shown in Doomsday Look) */}
      {isDoomsday && (
        <div className="pt-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold text-[#DBD8CC] flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-[#4ade80]" />
              <span>Doomsday Posters</span>
            </span>
            <span className="text-[10px] text-[#9ca39b]">Click to add</span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {DOOMSDAY_POSTERS.map((poster) => (
              <button
                key={poster.id}
                onClick={() => handleSampleClick(poster.file)}
                className="group relative h-24 rounded-xl overflow-hidden border border-[#585855]/50 hover:border-[#4ade80] bg-[#050606] transition-all duration-200 shadow-sm"
                title={poster.title}
              >
                <img
                  src={poster.file}
                  alt={poster.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent flex items-end p-1.5">
                  <span className="text-[9px] font-bold text-[#DBD8CC] leading-tight truncate">
                    {poster.title.split(' ')[0]}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Sample Photography Library */}
      <div className="pt-2">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs font-bold text-slate-700 dark:text-slate-300">Sample Library</span>
          <span className="text-[10px] text-slate-400 dark:text-slate-500">Click to add</span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          {SAMPLE_PHOTOS.map((photo, i) => (
            <button
              key={i}
              onClick={() => handleSampleClick(photo.url)}
              className="group relative h-24 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-800 hover:border-scrl-primary transition-all duration-200 shadow-sm"
            >
              <img
                src={photo.url}
                alt={photo.name}
                crossOrigin="anonymous"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition-opacity flex items-end p-2">
                <span className="text-[10px] font-bold text-white leading-tight">
                  {photo.name}
                </span>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};
