import React, { useState } from 'react';
import { LUTS_MANIFEST } from '../../data/assetsManifest';
import { ImageLayer, Layer, PhotoAdjustments } from '../../types/scrl';
import { Sparkles, SlidersHorizontal, Check, CopyCheck } from 'lucide-react';

interface FiltersPanelProps {
  selectedLayer: Layer | null;
  onUpdateLayer: (layerId: string, updates: Partial<ImageLayer>, commit?: boolean) => void;
  onCommit?: () => void;
  onSyncAllImages?: (adjustments: PhotoAdjustments) => void;
  onOpenPhotos?: () => void;
}

const CATEGORIES = ['All', 'Cinematic', 'Vintage', 'Film', 'Golden', 'Black & White', 'Travel'];

export const FiltersPanel: React.FC<FiltersPanelProps> = ({
  selectedLayer,
  onUpdateLayer,
  onCommit,
  onSyncAllImages,
  onOpenPhotos,
}) => {
  const [activeCategory, setActiveCategory] = useState('All');

  const isImageSelected = selectedLayer?.type === 'image';
  const imgLayer = isImageSelected ? (selectedLayer as ImageLayer) : null;

  const filteredLuts =
    activeCategory === 'All'
      ? LUTS_MANIFEST
      : LUTS_MANIFEST.filter((lut) => lut.category === activeCategory);

  const handleSelectLut = (lutId: string | null) => {
    if (!imgLayer) return;
    onUpdateLayer(
      imgLayer.id,
      {
        adjustments: {
          ...imgLayer.adjustments,
          activeLutId: lutId,
        },
      },
      true
    );
  };

  const handleIntensityChange = (val: number) => {
    if (!imgLayer) return;
    onUpdateLayer(
      imgLayer.id,
      {
        adjustments: {
          ...imgLayer.adjustments,
          lutIntensity: val,
        },
      },
      false
    );
  };

  return (
    <div className="flex flex-col space-y-4 p-4 pb-10">
      <div className="shrink-0">
        <div className="flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-scrl-primary" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Horizon Color Filters</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Film-grade 3D LUT color grading presets.
        </p>
      </div>

      {!isImageSelected ? (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-center my-auto shrink-0 space-y-2.5">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Select a photo on the canvas</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Tap any photo layer to apply filters and adjust color tones.
          </p>
          {onOpenPhotos && (
            <button
              onClick={onOpenPhotos}
              className="px-4 py-2 rounded-xl bg-scrl-primary text-white font-bold text-xs shadow-sm active:scale-95 transition-all"
            >
              Add a Photo
            </button>
          )}
        </div>
      ) : (
        <>
          {/* Intensity Slider */}
          {imgLayer?.adjustments.activeLutId && (
            <div className="p-3 bg-scrl-light/40 dark:bg-scrl-dark/20 rounded-2xl border border-scrl-primary/20 space-y-2 shrink-0">
              <div className="flex items-center justify-between text-xs font-bold text-slate-700 dark:text-slate-300">
                <span className="flex items-center gap-1">
                  <SlidersHorizontal className="w-3.5 h-3.5 text-scrl-primary" /> Filter Intensity
                </span>
                <span className="text-scrl-primary dark:text-scrl-accent">{imgLayer.adjustments.lutIntensity ?? 100}%</span>
              </div>
              <input
                type="range"
                min="0"
                max="100"
                value={imgLayer.adjustments.lutIntensity ?? 100}
                onChange={(e) => handleIntensityChange(Number(e.target.value))}
                onPointerUp={() => onCommit?.()}
                onTouchEnd={() => onCommit?.()}
                className="w-full cursor-pointer"
              />
              {onSyncAllImages && (
                <button
                  onClick={() => imgLayer && onSyncAllImages(imgLayer.adjustments)}
                  className="w-full flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-white dark:bg-slate-800 border border-scrl-primary/30 text-scrl-primary dark:text-scrl-accent font-bold text-[11px] hover:bg-scrl-light/50 transition-colors active:scale-95"
                >
                  <CopyCheck className="w-3.5 h-3.5" />
                  <span>Apply Filter to All Slides</span>
                </button>
              )}
            </div>
          )}

          {/* Categories Pill Nav (shrink-0 prevents vertical flex-squashing on mobile!) */}
          <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 scrollbar-none shrink-0 touch-pan-x">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={`px-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors active:scale-95 ${
                  activeCategory === cat
                    ? 'bg-scrl-primary text-white shadow-sm'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Filter Cards Grid */}
          <div className="grid grid-cols-2 gap-2.5 shrink-0">
            {/* None / Original option */}
            <button
              onClick={() => handleSelectLut(null)}
              className={`p-3 rounded-2xl border text-left transition-all relative ${
                !imgLayer?.adjustments.activeLutId
                  ? 'border-scrl-primary bg-scrl-light/40 dark:bg-scrl-dark/25 shadow-sm'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-800/40'
              }`}
            >
              <div className="w-full h-12 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-bold text-xs text-slate-400 mb-2">
                ORIGINAL
              </div>
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block">Natural</span>
              <span className="text-[10px] text-slate-400 dark:text-slate-500">No color grade</span>
              {!imgLayer?.adjustments.activeLutId && (
                <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-scrl-primary text-white flex items-center justify-center">
                  <Check className="w-2.5 h-2.5" />
                </div>
              )}
            </button>

            {/* Authentic LUTs */}
            {filteredLuts.map((lut) => {
              const isSelected = imgLayer?.adjustments.activeLutId === lut.file;
              return (
                <button
                  key={lut.id}
                  onClick={() => handleSelectLut(lut.file)}
                  className={`p-2.5 rounded-2xl border text-left transition-all relative ${
                    isSelected
                      ? 'border-scrl-primary bg-scrl-light/40 dark:bg-scrl-dark/25 shadow-sm'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-800/40'
                  }`}
                >
                  {/* Color Swatch Preview Bar */}
                  <div className="w-full h-12 rounded-xl overflow-hidden flex mb-2 shadow-inner border border-slate-100 dark:border-slate-700">
                    {lut.previewColors.map((color, idx) => (
                      <div key={idx} className="flex-1 h-full" style={{ backgroundColor: color }} />
                    ))}
                  </div>

                  <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate">
                    {lut.name}
                  </span>
                  <span className="text-[10px] text-scrl-primary dark:text-scrl-accent font-semibold">
                    {lut.category}
                  </span>

                  {isSelected && (
                    <div className="absolute top-2 right-2 w-4 h-4 rounded-full bg-scrl-primary text-white flex items-center justify-center">
                      <Check className="w-2.5 h-2.5" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
};
