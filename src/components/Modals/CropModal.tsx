import React, { useState, useRef, useEffect } from 'react';
import { ImageLayer } from '../../types/scrl';
import { X, Crop, Check, RotateCcw } from 'lucide-react';

interface CropModalProps {
  layer: ImageLayer;
  onApplyCrop: (croppedSrc: string, croppedW: number, croppedH: number) => void;
  onClose: () => void;
}

type CropRatioOption = {
  id: string;
  label: string;
  ratio: number | null; // null = Free
};

const CROP_RATIOS: CropRatioOption[] = [
  { id: 'free', label: 'Free', ratio: null },
  { id: '1:1', label: '1:1', ratio: 1 },
  { id: '4:5', label: '4:5', ratio: 4 / 5 },
  { id: '3:4', label: '3:4', ratio: 3 / 4 },
  { id: '16:9', label: '16:9', ratio: 16 / 9 },
  { id: '9:16', label: '9:16', ratio: 9 / 16 },
];

export const CropModal: React.FC<CropModalProps> = ({ layer, onApplyCrop, onClose }) => {
  const imgRef = useRef<HTMLImageElement>(null);
  const [imgDims, setImgDims] = useState({ w: layer.originalWidth || 800, h: layer.originalHeight || 800 });
  const [selectedRatioId, setSelectedRatioId] = useState<string>('free');
  const [isApplying, setIsApplying] = useState(false);

  // Normalized crop box [0..1]
  const [cropBox, setCropBox] = useState({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
  const dragRef = useRef<{
    mode: 'move' | 'nw' | 'ne' | 'se' | 'sw';
    startX: number;
    startY: number;
    startBox: { x: number; y: number; w: number; h: number };
  } | null>(null);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const clearDrag = () => {
      dragRef.current = null;
    };
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') clearDrag();
    };
    window.addEventListener('keydown', handleKey);
    window.addEventListener('blur', clearDrag);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('keydown', handleKey);
      window.removeEventListener('blur', clearDrag);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [onClose]);

  const applyAspectPreset = (opt: CropRatioOption) => {
    setSelectedRatioId(opt.id);
    if (!opt.ratio) {
      setCropBox({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
      return;
    }

    const imgAspect = imgDims.w / imgDims.h;
    const targetAspect = opt.ratio;
    // wNorm * imgAspect / hNorm = targetAspect => wNorm / hNorm = targetAspect / imgAspect
    const normRatio = targetAspect / imgAspect;

    let w = 0.85;
    let h = w / normRatio;
    if (h > 0.85) {
      h = 0.85;
      w = h * normRatio;
    }
    setCropBox({
      x: (1 - w) / 2,
      y: (1 - h) / 2,
      w,
      h,
    });
  };

  const handlePointerDown = (
    e: React.PointerEvent,
    mode: 'move' | 'nw' | 'ne' | 'se' | 'sw'
  ) => {
    e.stopPropagation();
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    dragRef.current = {
      mode,
      startX: e.clientX,
      startY: e.clientY,
      startBox: { ...cropBox },
    };
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;

    const dx = (e.clientX - dragRef.current.startX) / rect.width;
    const dy = (e.clientY - dragRef.current.startY) / rect.height;
    const { mode, startBox } = dragRef.current;

    if (mode === 'move') {
      const nx = Math.min(1 - startBox.w, Math.max(0, startBox.x + dx));
      const ny = Math.min(1 - startBox.h, Math.max(0, startBox.y + dy));
      setCropBox({ ...startBox, x: nx, y: ny });
      return;
    }

    let { x, y, w, h } = startBox;
    const minSize = 0.15;

    if (mode.includes('e')) {
      w = Math.min(1 - x, Math.max(minSize, startBox.w + dx));
    }
    if (mode.includes('s')) {
      h = Math.min(1 - y, Math.max(minSize, startBox.h + dy));
    }
    if (mode.includes('w')) {
      const newW = Math.min(startBox.x + startBox.w, Math.max(minSize, startBox.w - dx));
      x = startBox.x + (startBox.w - newW);
      w = newW;
    }
    if (mode.includes('n')) {
      const newH = Math.min(startBox.y + startBox.h, Math.max(minSize, startBox.h - dy));
      y = startBox.y + (startBox.h - newH);
      h = newH;
    }

    // Lock ratio if an aspect preset is active
    const preset = CROP_RATIOS.find((r) => r.id === selectedRatioId);
    if (preset?.ratio) {
      const normRatio = preset.ratio / (imgDims.w / imgDims.h);
      h = Math.min(1 - y, w / normRatio);
      w = h * normRatio;
    }

    setCropBox({ x, y, w, h });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const handleConfirmCrop = async () => {
    try {
      setIsApplying(true);
      const img = new Image();
      if (!layer.src.startsWith('data:')) {
        img.crossOrigin = 'anonymous';
      }
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = layer.src;
      });

      const natW = img.naturalWidth || imgDims.w;
      const natH = img.naturalHeight || imgDims.h;
      const sx = Math.round(cropBox.x * natW);
      const sy = Math.round(cropBox.y * natH);
      const sw = Math.max(20, Math.round(cropBox.w * natW));
      const sh = Math.max(20, Math.round(cropBox.h * natH));

      const canvas = document.createElement('canvas');
      canvas.width = sw;
      canvas.height = sh;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.imageSmoothingEnabled = true;
      if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      const croppedUrl = canvas.toDataURL('image/jpeg', 0.94);
      onApplyCrop(croppedUrl, sw, sh);
      onClose();
    } catch (err) {
      console.error('Crop failed:', err);
      onClose();
    } finally {
      setIsApplying(false);
    }
  };

  return (
    <div className="horizon-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="horizon-modal-card relative max-w-lg w-full max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-4 sm:p-6 border border-slate-100 dark:border-slate-800 flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 sm:mb-4">
          <div className="flex items-center gap-2">
            <Crop className="w-5 h-5 text-scrl-primary" />
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">Crop Photo</h2>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() => applyAspectPreset(CROP_RATIOS[0])}
              title="Reset Crop"
              className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 text-xs font-semibold flex items-center gap-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Reset</span>
            </button>
            <button
              onClick={onClose}
              aria-label="Close crop modal"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Aspect Ratio Presets */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-2 mb-3">
          {CROP_RATIOS.map((opt) => (
            <button
              key={opt.id}
              data-crop-ratio={opt.id}
              aria-pressed={selectedRatioId === opt.id}
              onClick={() => applyAspectPreset(opt)}
              className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap transition-all ${
                selectedRatioId === opt.id
                  ? 'bg-scrl-primary text-white shadow-sm'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>

        {/* Interactive Crop Canvas Area */}
        <div
          className="relative w-full bg-slate-950 rounded-2xl overflow-hidden flex items-center justify-center p-3 select-none touch-none min-h-[240px] max-h-[50vh]"
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          onPointerLeave={handlePointerUp}
        >
          <div className="relative inline-block max-w-full max-h-[45vh]">
            <img
              ref={imgRef}
              src={layer.src}
              alt="Crop preview"
              crossOrigin={layer.src.startsWith('data:') || layer.src.startsWith('blob:') ? undefined : 'anonymous'}
              onLoad={(e) => {
                const el = e.currentTarget;
                if (el.naturalWidth && el.naturalHeight) {
                  setImgDims({ w: el.naturalWidth, h: el.naturalHeight });
                }
              }}
              className="max-w-full max-h-[45vh] object-contain block opacity-45"
              draggable={false}
            />

            {/* Highlighted Crop Box */}
            <div
              onPointerDown={(e) => handlePointerDown(e, 'move')}
              className="absolute border-2 border-white shadow-[0_0_0_9999px_rgba(0,0,0,0.45)] cursor-move touch-none"
              style={{
                left: `${cropBox.x * 100}%`,
                top: `${cropBox.y * 100}%`,
                width: `${cropBox.w * 100}%`,
                height: `${cropBox.h * 100}%`,
              }}
            >
              {/* Rule-of-thirds inside crop */}
              <div className="absolute inset-y-0 left-1/3 border-l border-white/40 pointer-events-none" />
              <div className="absolute inset-y-0 left-2/3 border-l border-white/40 pointer-events-none" />
              <div className="absolute inset-x-0 top-1/3 border-t border-white/40 pointer-events-none" />
              <div className="absolute inset-x-0 top-2/3 border-t border-white/40 pointer-events-none" />

              {/* 4 Corner Touch Handles */}
              {(['nw', 'ne', 'se', 'sw'] as const).map((corner) => (
                <div
                  key={corner}
                  onPointerDown={(e) => handlePointerDown(e, corner)}
                  className="absolute w-5 h-5 bg-scrl-primary border-2 border-white rounded-full shadow-md touch-none before:absolute before:-inset-2 before:content-['']"
                  style={{
                    top: corner.includes('n') ? '-10px' : undefined,
                    bottom: corner.includes('s') ? '-10px' : undefined,
                    left: corner.includes('w') ? '-10px' : undefined,
                    right: corner.includes('e') ? '-10px' : undefined,
                    cursor: `${corner}-resize`,
                  }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center gap-2 mt-4">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-bold text-xs"
          >
            Cancel
          </button>
          <button
            onClick={handleConfirmCrop}
            disabled={isApplying}
            className="flex-1 py-2.5 rounded-xl bg-scrl-primary hover:bg-scrl-hover text-white font-bold text-xs shadow-md flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>{isApplying ? 'Cropping...' : 'Apply Crop'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
