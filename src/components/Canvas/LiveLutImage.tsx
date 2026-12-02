import React, { useEffect, useState } from 'react';
import { PhotoAdjustments } from '../../types/scrl';
import {
  getCssFilterString,
  loadLutImageData,
  needsPixelPass,
  applyPixelAdjustmentsToImageData,
} from '../../utils/filterEngine';

interface LiveLutImageProps {
  src: string;
  alt: string;
  className?: string;
  adjustments: PhotoAdjustments;
  flipH?: boolean;
  flipV?: boolean;
  compareOriginal?: boolean;
}

const gradedCache = new Map<string, string>();
const scaledSourceCache = new Map<string, HTMLCanvasElement>();

async function getScaledSourceCanvas(src: string): Promise<HTMLCanvasElement> {
  if (scaledSourceCache.has(src)) {
    return scaledSourceCache.get(src)!;
  }

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      el.crossOrigin = 'anonymous';
    }
    el.onload = () => resolve(el);
    el.onerror = reject;
    el.src = src;
  });

  const maxDim = 480;
  const scale = Math.min(1, maxDim / Math.max(img.naturalWidth || 480, img.naturalHeight || 480));
  const w = Math.max(1, Math.round((img.naturalWidth || 480) * scale));
  const h = Math.max(1, Math.round((img.naturalHeight || 480) * scale));

  const buf = document.createElement('canvas');
  buf.width = w;
  buf.height = h;
  const ctx = buf.getContext('2d', { willReadFrequently: true });
  if (ctx) {
    ctx.drawImage(img, 0, 0, w, h);
  }

  if (scaledSourceCache.size > 24) scaledSourceCache.clear();
  scaledSourceCache.set(src, buf);
  return buf;
}

/**
 * Renders an image with real-time CSS filters plus per-pixel Hald 3D LUT, Warmth,
 * Highlights, Shadows, Vibrance, Vignette, and Film Grain preview.
 */
export const LiveLutImage: React.FC<LiveLutImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  adjustments,
  flipH,
  flipV,
  compareOriginal = false,
}) => {
  const [gradedUrl, setGradedUrl] = useState<string | null>(null);
  const [pixelBlocked, setPixelBlocked] = useState(false);

  const lutId = compareOriginal ? null : adjustments.activeLutId;
  const lutIntensity = adjustments.lutIntensity ?? 100;
  const highlights = compareOriginal ? 0 : adjustments.highlights || 0;
  const shadows = compareOriginal ? 0 : adjustments.shadows || 0;
  const warmth = compareOriginal ? 0 : adjustments.warmth || 0;
  const vibrance = compareOriginal ? 0 : adjustments.vibrance || 0;
  const chromaKeyEnabled = compareOriginal ? false : Boolean(adjustments.chromaKeyEnabled);
  const chromaKeyColor = adjustments.chromaKeyColor || '#00b140';
  const chromaKeySimilarity = adjustments.chromaKeySimilarity ?? 38;
  const chromaKeySmoothness = adjustments.chromaKeySmoothness ?? 14;
  const chromaKeySpill = adjustments.chromaKeySpill ?? 40;

  const shouldRunPixelPass =
    !compareOriginal &&
    needsPixelPass({
      ...adjustments,
      activeLutId: lutId,
      highlights,
      shadows,
      warmth,
      vibrance,
      chromaKeyEnabled,
    });

  useEffect(() => {
    if (!shouldRunPixelPass) {
      setGradedUrl(null);
      setPixelBlocked(false);
      return;
    }

    const cacheKey = `${src}::${lutId || ''}::${lutIntensity}::${highlights}::${shadows}::${warmth}::${vibrance}::${chromaKeyEnabled ? `${chromaKeyColor}:${chromaKeySimilarity}:${chromaKeySmoothness}:${chromaKeySpill}` : '0'}`;
    if (gradedCache.has(cacheKey)) {
      setGradedUrl(gradedCache.get(cacheKey)!);
      setPixelBlocked(false);
      return;
    }

    let cancelled = false;
    let rafId = 0;

    rafId = window.requestAnimationFrame(async () => {
      try {
        const [lutData, baseCanvas] = await Promise.all([
          lutId ? loadLutImageData(lutId) : Promise.resolve(null),
          getScaledSourceCanvas(src),
        ]);

        if (cancelled) return;

        const w = baseCanvas.width;
        const h = baseCanvas.height;
        const work = document.createElement('canvas');
        work.width = w;
        work.height = h;
        const ctx = work.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;

        ctx.drawImage(baseCanvas, 0, 0);
        const imgData = ctx.getImageData(0, 0, w, h);

        applyPixelAdjustmentsToImageData(
          imgData,
          {
            ...adjustments,
            activeLutId: lutId,
            lutIntensity,
            highlights,
            shadows,
            warmth,
            vibrance,
            chromaKeyEnabled,
            chromaKeyColor,
            chromaKeySimilarity,
            chromaKeySmoothness,
            chromaKeySpill,
          },
          lutData,
          w,
          h,
          false
        );

        ctx.putImageData(imgData, 0, 0);
        // PNG preserves full 8-bit transparency for Chroma Key cutouts; JPEG stays lightweight for standard photos
        const outUrl = chromaKeyEnabled ? work.toDataURL('image/png') : work.toDataURL('image/jpeg', 0.88);
        if (gradedCache.size > 60) gradedCache.clear();
        gradedCache.set(cacheKey, outUrl);
        if (!cancelled) {
          setGradedUrl(outUrl);
          setPixelBlocked(false);
        }
      } catch {
        if (!cancelled) {
          setGradedUrl(null);
          setPixelBlocked(true);
        }
      }
    });

    return () => {
      cancelled = true;
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [
    src,
    shouldRunPixelPass,
    lutId,
    lutIntensity,
    highlights,
    shadows,
    warmth,
    vibrance,
    chromaKeyEnabled,
    chromaKeyColor,
    chromaKeySimilarity,
    chromaKeySmoothness,
    chromaKeySpill,
  ]);

  const filterCss = compareOriginal ? 'none' : getCssFilterString(adjustments);
  const vignette = compareOriginal ? 0 : adjustments.vignette || 0;
  const grain = compareOriginal ? 0 : adjustments.grain || 0;

  return (
    <div className="relative w-full h-full">
      <img
        src={gradedUrl || src}
        alt={alt}
        className={className}
        style={{
          filter: filterCss,
          transform: `${flipH ? 'scaleX(-1)' : ''} ${flipV ? 'scaleY(-1)' : ''}`.trim() || undefined,
        }}
        draggable={false}
      />

      {/* Fallback optical warmth tint only if a non-CORS external image prevented canvas pixel read */}
      {pixelBlocked && warmth !== 0 && (
        <div
          className="absolute inset-0 pointer-events-none mix-blend-soft-light"
          style={{
            backgroundColor:
              warmth > 0
                ? `rgba(255, 145, 50, ${(warmth / 100) * 0.4})`
                : `rgba(56, 152, 255, ${(Math.abs(warmth) / 100) * 0.4})`,
          }}
        />
      )}

      {/* Live Vignette Preview */}
      {vignette > 0 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            background: `radial-gradient(circle, transparent 45%, rgba(0,0,0,${(vignette / 100) * 0.85}) 100%)`,
          }}
        />
      )}

      {/* Live Film Grain Preview */}
      {grain > 0 && (
        <div
          className="absolute inset-0 pointer-events-none mix-blend-overlay"
          style={{
            opacity: (grain / 100) * 0.45,
            backgroundImage:
              'radial-gradient(rgba(255,255,255,0.4) 1px, transparent 0), radial-gradient(rgba(0,0,0,0.4) 1px, transparent 0)',
            backgroundSize: '4px 4px',
            backgroundPosition: '0 0, 2px 2px',
          }}
        />
      )}
    </div>
  );
};
