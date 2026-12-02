import React from 'react';
import { ImageLayer, Layer, PhotoAdjustments, DEFAULT_ADJUSTMENTS } from '../../types/scrl';
import {
  Sliders,
  RotateCcw,
  Sun,
  Contrast,
  Droplets,
  Flame,
  Eye,
  Film,
  Wand2,
  CopyCheck,
  Scissors,
  Pipette,
} from 'lucide-react';

interface AdjustPanelProps {
  selectedLayer: Layer | null;
  onUpdateLayer: (layerId: string, updates: Partial<ImageLayer>, commit?: boolean) => void;
  onCommit?: () => void;
  onSyncAllImages?: (adjustments: PhotoAdjustments) => void;
  onOpenPhotos?: () => void;
  onStartChromaPick?: () => void;
  isChromaPicking?: boolean;
}

const CHROMA_PRESETS = [
  { label: 'Green', color: '#00b140' },
  { label: 'Blue', color: '#0047bb' },
  { label: 'White', color: '#ffffff' },
  { label: 'Black', color: '#000000' },
];

export const AdjustPanel: React.FC<AdjustPanelProps> = ({
  selectedLayer,
  onUpdateLayer,
  onCommit,
  onSyncAllImages,
  onOpenPhotos,
  onStartChromaPick,
  isChromaPicking = false,
}) => {
  const isImageSelected = selectedLayer?.type === 'image';
  const imgLayer = isImageSelected ? (selectedLayer as ImageLayer) : null;
  const adj = imgLayer?.adjustments || DEFAULT_ADJUSTMENTS;

  const updateAdjFields = (fields: Partial<PhotoAdjustments>, commit: boolean = false) => {
    if (!imgLayer) return;
    onUpdateLayer(
      imgLayer.id,
      {
        adjustments: {
          ...imgLayer.adjustments,
          ...fields,
        },
      },
      commit
    );
  };

  const updateAdj = (key: keyof PhotoAdjustments, value: number) => {
    updateAdjFields({ [key]: value }, false);
  };

  const handleAutoEnhance = () => {
    if (!imgLayer) return;
    updateAdjFields(
      {
        exposure: 6,
        contrast: 14,
        vibrance: 22,
        saturation: 8,
        warmth: 6,
        shadows: 12,
        highlights: -8,
      },
      true
    );
  };

  const handleReset = () => {
    if (!imgLayer) return;
    onUpdateLayer(
      imgLayer.id,
      {
        adjustments: {
          ...DEFAULT_ADJUSTMENTS,
          activeLutId: imgLayer.adjustments.activeLutId,
        },
      },
      true
    );
  };

  const chromaEnabled = Boolean(adj.chromaKeyEnabled);
  const chromaColor = adj.chromaKeyColor || '#00b140';
  const chromaSimilarity = adj.chromaKeySimilarity ?? 38;
  const chromaSmoothness = adj.chromaKeySmoothness ?? 14;
  const chromaSpill = adj.chromaKeySpill ?? 40;

  const controls = [
    { key: 'exposure', label: 'Exposure', min: -100, max: 100, icon: Sun },
    { key: 'brightness', label: 'Brightness', min: -100, max: 100, icon: Sun },
    { key: 'contrast', label: 'Contrast', min: -100, max: 100, icon: Contrast },
    { key: 'saturation', label: 'Saturation', min: -100, max: 100, icon: Droplets },
    { key: 'vibrance', label: 'Vibrance', min: -100, max: 100, icon: Droplets },
    { key: 'warmth', label: 'Warmth', min: -100, max: 100, icon: Flame },
    { key: 'hue', label: 'Hue Shift', min: -180, max: 180, icon: Droplets },
    { key: 'sepia', label: 'Vintage Sepia', min: 0, max: 100, icon: Film },
    { key: 'grayscale', label: 'B&W Mono', min: 0, max: 100, icon: Contrast },
    { key: 'highlights', label: 'Highlights', min: -100, max: 100, icon: Sun },
    { key: 'shadows', label: 'Shadows', min: -100, max: 100, icon: Contrast },
    { key: 'grain', label: 'Film Grain', min: 0, max: 100, icon: Film },
    { key: 'blur', label: 'Blur Effect', min: 0, max: 25, icon: Eye },
    { key: 'vignette', label: 'Vignette', min: 0, max: 100, icon: Eye },
  ] as const;

  return (
    <div className="flex flex-col space-y-4 p-4 pb-10">
      <div className="flex items-center justify-between shrink-0">
        <div>
          <div className="flex items-center gap-1.5">
            <Sliders className="w-4 h-4 text-scrl-primary" />
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Fine Adjustments</h3>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Tone curves, Chroma Key, and optical enhancements.
          </p>
        </div>
        {isImageSelected && (
          <button
            onClick={handleReset}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-scrl-primary dark:hover:text-scrl-accent hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-colors"
            title="Reset Adjustments"
          >
            <RotateCcw className="w-3 h-3" /> Reset
          </button>
        )}
      </div>

      {!isImageSelected ? (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-center my-auto shrink-0 space-y-2.5">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Select a photo on the canvas</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Apply Chroma Key background removal, exposure, warmth, contrast, and film grain.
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
        <div className="space-y-4 pt-1">
          {/* Quick Pro Actions: Auto-Enhance + Sync All */}
          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={handleAutoEnhance}
              className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-scrl-primary to-sky-500 text-white font-bold text-xs shadow-sm hover:opacity-95 active:scale-95 transition-all"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>Auto Enhance</span>
            </button>
            {onSyncAllImages && (
              <button
                onClick={() => imgLayer && onSyncAllImages(imgLayer.adjustments)}
                title="Apply these exact adjustments to all photos in your carousel"
                className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-xs active:scale-95 transition-all"
              >
                <CopyCheck className="w-3.5 h-3.5 text-scrl-primary" />
                <span>Sync All</span>
              </button>
            )}
          </div>

          {/* Chroma Key (Green / Blue / Custom Color Background Remove) */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-700/80 bg-slate-50/80 dark:bg-slate-800/40 p-3 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-7 h-7 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <Scissors className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-800 dark:text-slate-100 leading-tight">
                    Chroma Key
                  </p>
                  <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                    Remove green screen or color backdrop
                  </p>
                </div>
              </div>
              <button
                type="button"
                data-action="toggle-chroma-key"
                aria-pressed={chromaEnabled}
                onClick={() => updateAdjFields({ chromaKeyEnabled: !chromaEnabled }, true)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-bold shrink-0 transition-all ${
                  chromaEnabled
                    ? 'bg-emerald-600 text-white shadow-sm'
                    : 'bg-slate-200 dark:bg-slate-700 text-slate-600 dark:text-slate-300'
                }`}
              >
                {chromaEnabled ? 'ON' : 'OFF'}
              </button>
            </div>

            {/* Target Color Swatches + Color Picker + Tap-to-Sample Eyedropper */}
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5">
                {CHROMA_PRESETS.map((preset) => {
                  const isActive =
                    chromaEnabled && chromaColor.toLowerCase() === preset.color.toLowerCase();
                  return (
                    <button
                      key={preset.label}
                      type="button"
                      data-chroma-preset={preset.label.toLowerCase()}
                      title={`Key ${preset.label} (${preset.color})`}
                      onClick={() =>
                        updateAdjFields({ chromaKeyEnabled: true, chromaKeyColor: preset.color }, true)
                      }
                      className={`w-6 h-6 rounded-full border border-slate-300 dark:border-slate-600 transition-transform ${
                        isActive ? 'scale-115 ring-2 ring-emerald-500 ring-offset-1' : 'hover:scale-105'
                      }`}
                      style={{ backgroundColor: preset.color }}
                    />
                  );
                })}
                <input
                  type="color"
                  data-input="chroma-color"
                  title="Pick Custom Key Color"
                  value={chromaColor}
                  onChange={(e) =>
                    updateAdjFields({ chromaKeyEnabled: true, chromaKeyColor: e.target.value }, false)
                  }
                  onBlur={() => onCommit?.()}
                  className="w-6 h-6 rounded-full border border-slate-300 dark:border-slate-600 cursor-pointer p-0"
                />
              </div>

              {onStartChromaPick && (
                <button
                  type="button"
                  data-action="pick-chroma-color"
                  onClick={onStartChromaPick}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all active:scale-95 ${
                    isChromaPicking
                      ? 'bg-emerald-600 text-white shadow-sm'
                      : 'bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-emerald-500'
                  }`}
                >
                  <Pipette className="w-3 h-3" />
                  <span>{isChromaPicking ? 'Picking...' : 'Pick'}</span>
                </button>
              )}
            </div>

            {chromaEnabled && (
              <div className="space-y-2.5 pt-1 border-t border-slate-200/70 dark:border-slate-700/70">
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    <span>Color Tolerance</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                      {chromaSimilarity}%
                    </span>
                  </div>
                  <input
                    type="range"
                    data-slider="chroma-similarity"
                    min={5}
                    max={100}
                    value={chromaSimilarity}
                    onChange={(e) =>
                      updateAdjFields({ chromaKeySimilarity: Number(e.target.value) }, false)
                    }
                    onPointerUp={() => onCommit?.()}
                    onTouchEnd={() => onCommit?.()}
                    className="w-full cursor-pointer accent-emerald-600"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    <span>Edge Feather</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                      {chromaSmoothness}%
                    </span>
                  </div>
                  <input
                    type="range"
                    data-slider="chroma-smoothness"
                    min={0}
                    max={50}
                    value={chromaSmoothness}
                    onChange={(e) =>
                      updateAdjFields({ chromaKeySmoothness: Number(e.target.value) }, false)
                    }
                    onPointerUp={() => onCommit?.()}
                    onTouchEnd={() => onCommit?.()}
                    className="w-full cursor-pointer accent-emerald-600"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-slate-700 dark:text-slate-300">
                    <span>Spill Cleanup</span>
                    <span className="font-mono text-emerald-600 dark:text-emerald-400 font-bold">
                      {chromaSpill}%
                    </span>
                  </div>
                  <input
                    type="range"
                    data-slider="chroma-spill"
                    min={0}
                    max={100}
                    value={chromaSpill}
                    onChange={(e) =>
                      updateAdjFields({ chromaKeySpill: Number(e.target.value) }, false)
                    }
                    onPointerUp={() => onCommit?.()}
                    onTouchEnd={() => onCommit?.()}
                    className="w-full cursor-pointer accent-emerald-600"
                  />
                </div>
              </div>
            )}
          </div>

          {controls.map(({ key, label, min, max, icon: Icon }) => {
            const val = (adj[key] as number) ?? 0;
            return (
              <div key={key} className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span className="flex items-center gap-1.5">
                    <Icon className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500" />
                    {label}
                  </span>
                  <span className="font-mono text-[11px] text-scrl-primary dark:text-scrl-accent font-bold">
                    {val > 0 && min < 0 ? `+${val}` : val}
                  </span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={val}
                  onChange={(e) => updateAdj(key, Number(e.target.value))}
                  onPointerUp={() => onCommit?.()}
                  onTouchEnd={() => onCommit?.()}
                  className="w-full cursor-pointer"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
