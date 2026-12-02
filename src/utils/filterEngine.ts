import { PhotoAdjustments } from '../types/scrl';

// Cache for loaded LUT image data
const lutCache = new Map<string, ImageData>();

/**
 * Load and cache LUT image pixel data
 */
export async function loadLutImageData(lutSrc: string): Promise<ImageData | null> {
  if (lutCache.has(lutSrc)) {
    return lutCache.get(lutSrc)!;
  }

  try {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    await new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = (e) => reject(e);
      img.src = lutSrc;
    });

    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || 512;
    canvas.height = img.naturalHeight || 512;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;

    ctx.drawImage(img, 0, 0);
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    lutCache.set(lutSrc, data);
    return data;
  } catch (err) {
    console.warn('Failed to load LUT:', lutSrc, err);
    return null;
  }
}

/**
 * Check whether adjustments require a per-pixel tone/color pass beyond fast CSS filters
 */
export function needsPixelPass(adj: PhotoAdjustments): boolean {
  return Boolean(
    adj.chromaKeyEnabled ||
      adj.activeLutId ||
      (adj.highlights && adj.highlights !== 0) ||
      (adj.shadows && adj.shadows !== 0) ||
      (adj.warmth && adj.warmth !== 0) ||
      (adj.vibrance && adj.vibrance !== 0)
  );
}

/**
 * Parse a 3-digit or 6-digit hex color into [r, g, b]. Falls back to studio greenscreen #00b140.
 */
export function parseHexColor(hex?: string | null): [number, number, number] {
  if (!hex || typeof hex !== 'string') return [0, 177, 64];
  const clean = hex.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return [0, 177, 64];
}

/**
 * Remove target chroma backdrop color using YCbCr + luminance distance, smooth edge feathering,
 * and green/blue edge spill suppression.
 */
export function applyChromaKeyToImageData(imgData: ImageData, adj: PhotoAdjustments): void {
  if (!adj.chromaKeyEnabled) return;

  const data = imgData.data;
  const [tr, tg, tb] = parseHexColor(adj.chromaKeyColor);
  const nr = tr / 255;
  const ng = tg / 255;
  const nb = tb / 255;
  const tY = 0.299 * nr + 0.587 * ng + 0.114 * nb;
  const tCb = 0.564 * (nb - tY);
  const tCr = 0.713 * (nr - tY);
  const tSat = Math.max(nr, ng, nb) - Math.min(nr, ng, nb);
  const isChromatic = tSat >= 0.095;
  const lumWeight = isChromatic ? 0.25 : 1.0;

  const isGreenKey = isChromatic && tg >= tr + 20 && tg >= tb + 20;
  const isBlueKey = isChromatic && tb >= tr + 20 && tb >= tg + 20;

  const similarity = Math.min(100, Math.max(0, adj.chromaKeySimilarity ?? 38));
  const smoothness = Math.min(50, Math.max(0, adj.chromaKeySmoothness ?? 14));
  const spill = Math.min(100, Math.max(0, adj.chromaKeySpill ?? 40)) / 100;

  const tol = (similarity / 100) * 0.48;
  const feather = Math.max(0.005, (smoothness / 100) * 0.32);
  const spillReach = tol + feather * 2.5;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;

    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    const pr = r / 255;
    const pg = g / 255;
    const pb = b / 255;
    const pY = 0.299 * pr + 0.587 * pg + 0.114 * pb;
    const pCb = 0.564 * (pb - pY);
    const pCr = 0.713 * (pr - pY);

    const dist = Math.hypot(pCb - tCb, pCr - tCr, lumWeight * (pY - tY));

    if (dist <= tol) {
      data[i + 3] = 0;
      continue;
    }

    let mask = 1;
    if (dist < tol + feather) {
      const t = (dist - tol) / feather;
      mask = t * t * (3 - 2 * t);
    }

    const nextAlpha = Math.round(a * mask);
    data[i + 3] = nextAlpha;
    if (nextAlpha === 0) continue;

    if (spill > 0 && dist < spillReach) {
      const spillWeight = spill * Math.max(0.2, 1 - (dist - tol) / Math.max(0.01, spillReach - tol));
      if (isGreenKey) {
        const cap = (r + b) * 0.55;
        if (g > cap) {
          g = Math.round(g - (g - cap) * Math.min(1, spillWeight));
          data[i + 1] = g;
        }
      } else if (isBlueKey) {
        const cap = (r + g) * 0.55;
        if (b > cap) {
          b = Math.round(b - (b - cap) * Math.min(1, spillWeight));
          data[i + 2] = b;
        }
      }
    }
  }
}

/**
 * Convert adjustments into a fast CSS filter string for real-time UI preview and export pre-pass
 */
export function getCssFilterString(adj: PhotoAdjustments): string {
  const parts: string[] = [];

  // Brightness & Exposure
  const brightness = 1 + (adj.brightness + adj.exposure * 0.8) / 100;
  if (brightness !== 1) parts.push(`brightness(${Math.max(0.1, brightness).toFixed(2)})`);

  // Contrast
  const contrast = 1 + adj.contrast / 100;
  if (contrast !== 1) parts.push(`contrast(${Math.max(0.1, contrast).toFixed(2)})`);

  // Saturation
  const saturation = 1 + (adj.saturation || 0) / 100;
  if (saturation !== 1) parts.push(`saturate(${Math.max(0, saturation).toFixed(2)})`);

  // Hue Shift
  if (adj.hue && adj.hue !== 0) {
    parts.push(`hue-rotate(${adj.hue}deg)`);
  }

  // Sepia / Vintage Fade
  if (adj.sepia && adj.sepia > 0) {
    parts.push(`sepia(${adj.sepia}%)`);
  }

  // Grayscale / B&W
  if (adj.grayscale && adj.grayscale > 0) {
    parts.push(`grayscale(${adj.grayscale}%)`);
  }

  // Blur
  if (adj.blur > 0) {
    parts.push(`blur(${adj.blur}px)`);
  }

  return parts.join(' ') || 'none';
}

/**
 * Apply Hald 3D LUT + Warmth + Highlights + Shadows + Vibrance (+ optional Grain/Vignette)
 * directly to pixel buffer so live preview and high-res export behave identically.
 */
export function applyPixelAdjustmentsToImageData(
  imgData: ImageData,
  adj: PhotoAdjustments,
  lutData: ImageData | null,
  width: number,
  height: number,
  includeGrainAndVignette: boolean = true,
  skipChromaKey: boolean = false
) {
  if (!skipChromaKey && adj.chromaKeyEnabled) {
    applyChromaKeyToImageData(imgData, adj);
  }

  const data = imgData.data;
  const len = data.length;
  const lutPixels = lutData?.data || null;
  const lutWeight = (adj.lutIntensity ?? 100) / 100;

  const warmth = adj.warmth || 0;
  const highlights = adj.highlights || 0;
  const shadows = adj.shadows || 0;
  const vibrance = adj.vibrance || 0;
  const hasGrain = includeGrainAndVignette && adj.grain > 0;
  const hasVignette = includeGrainAndVignette && adj.vignette > 0;

  if (!lutPixels && warmth === 0 && highlights === 0 && shadows === 0 && vibrance === 0 && !hasGrain && !hasVignette) {
    return;
  }

  const grainAmount = ((adj.grain || 0) / 100) * 35;
  const vignetteAmount = (adj.vignette || 0) / 100;
  const cx = width / 2;
  const cy = height / 2;
  const maxDist = Math.sqrt(cx * cx + cy * cy) || 1;

  for (let i = 0; i < len; i += 4) {
    if (data[i + 3] === 0) continue;

    let r = data[i];
    let g = data[i + 1];
    let b = data[i + 2];

    // 1. Hald 3D LUT color grading
    if (lutPixels) {
      const bIdx = Math.floor((b * 63) / 255);
      const tileX = bIdx % 8;
      const tileY = Math.floor(bIdx / 8);
      const rIdx = Math.floor((r * 63) / 255);
      const gIdx = Math.floor((g * 63) / 255);
      const lutOffset = ((tileY * 64 + gIdx) * 512 + (tileX * 64 + rIdx)) * 4;

      r = Math.round(r * (1 - lutWeight) + lutPixels[lutOffset] * lutWeight);
      g = Math.round(g * (1 - lutWeight) + lutPixels[lutOffset + 1] * lutWeight);
      b = Math.round(b * (1 - lutWeight) + lutPixels[lutOffset + 2] * lutWeight);
    }

    // 2. Color Temperature / Warmth (warmer amber-red vs cooler cobalt-blue)
    if (warmth !== 0) {
      const shift = warmth * 0.55;
      r = Math.min(255, Math.max(0, r + shift));
      g = Math.min(255, Math.max(0, g + shift * 0.12));
      b = Math.min(255, Math.max(0, b - shift));
    }

    // 3. Shadows & Highlights tone recovery
    if (shadows !== 0 || highlights !== 0) {
      const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
      let delta = 0;
      if (shadows !== 0 && lum < 0.55) {
        const shadowWeight = Math.pow(1 - lum / 0.55, 1.4);
        delta += (shadows / 100) * 90 * shadowWeight;
      }
      if (highlights !== 0 && lum > 0.45) {
        const hiWeight = Math.pow((lum - 0.45) / 0.55, 1.4);
        delta += (highlights / 100) * 90 * hiWeight;
      }
      if (delta !== 0) {
        r = Math.min(255, Math.max(0, r + delta));
        g = Math.min(255, Math.max(0, g + delta));
        b = Math.min(255, Math.max(0, b + delta));
      }
    }

    // 4. Smart Vibrance (boosts muted colors more than already saturated ones)
    if (vibrance !== 0) {
      const maxC = Math.max(r, g, b);
      const minC = Math.min(r, g, b);
      const sat = maxC > 0 ? (maxC - minC) / maxC : 0;
      const avg = (r + g + b) / 3;
      const vibFactor = (vibrance / 100) * (1 - sat) * 1.35;
      r = Math.min(255, Math.max(0, r + (r - avg) * vibFactor));
      g = Math.min(255, Math.max(0, g + (g - avg) * vibFactor));
      b = Math.min(255, Math.max(0, b + (b - avg) * vibFactor));
    }

    // 5. Photographic Film Grain
    if (hasGrain) {
      const noise = (Math.random() - 0.5) * grainAmount;
      r = Math.min(255, Math.max(0, r + noise));
      g = Math.min(255, Math.max(0, g + noise));
      b = Math.min(255, Math.max(0, b + noise));
    }

    // 6. Vignette
    if (hasVignette) {
      const pixelIdx = i / 4;
      const px = pixelIdx % width;
      const py = Math.floor(pixelIdx / width);
      const dist = Math.hypot(px - cx, py - cy);
      const factor = Math.max(0, 1 - (dist / maxDist) * vignetteAmount);
      r = Math.round(r * factor);
      g = Math.round(g * factor);
      b = Math.round(b * factor);
    }

    data[i] = Math.round(r);
    data[i + 1] = Math.round(g);
    data[i + 2] = Math.round(b);
  }
}

/**
 * High-precision pixel processing for full-res export and offline render
 */
export async function applyAdjustmentsToCanvas(
  sourceCanvas: HTMLCanvasElement,
  adj: PhotoAdjustments,
  targetCanvas?: HTMLCanvasElement
): Promise<HTMLCanvasElement> {
  const outCanvas = targetCanvas || document.createElement('canvas');
  outCanvas.width = sourceCanvas.width;
  outCanvas.height = sourceCanvas.height;
  const ctx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return sourceCanvas;

  const cssFilter = getCssFilterString(adj);

  // When Chroma Key is enabled, key against raw pixels first so CSS hue/sepia/brightness
  // edits never prevent green/blue/custom color background detection.
  if (adj.chromaKeyEnabled) {
    const preCanvas = document.createElement('canvas');
    preCanvas.width = sourceCanvas.width;
    preCanvas.height = sourceCanvas.height;
    const preCtx = preCanvas.getContext('2d', { willReadFrequently: true });
    if (preCtx) {
      preCtx.drawImage(sourceCanvas, 0, 0);
      const rawData = preCtx.getImageData(0, 0, preCanvas.width, preCanvas.height);
      applyChromaKeyToImageData(rawData, adj);
      preCtx.putImageData(rawData, 0, 0);
      ctx.clearRect(0, 0, outCanvas.width, outCanvas.height);
      ctx.filter = cssFilter;
      ctx.drawImage(preCanvas, 0, 0);
      ctx.filter = 'none';
    }
  } else {
    // 1. Draw source with CSS filter pre-pass for hardware acceleration
    ctx.filter = cssFilter;
    ctx.drawImage(sourceCanvas, 0, 0);
    ctx.filter = 'none';
  }

  // 2. If LUT, warmth, highlights, shadows, vibrance, grain, or vignette is active, perform pixel pass
  if (needsPixelPass({ ...adj, chromaKeyEnabled: false }) || adj.grain > 0 || adj.vignette > 0) {
    const imgData = ctx.getImageData(0, 0, outCanvas.width, outCanvas.height);

    let lutData: ImageData | null = null;
    if (adj.activeLutId) {
      lutData = await loadLutImageData(adj.activeLutId);
    }

    applyPixelAdjustmentsToImageData(imgData, adj, lutData, outCanvas.width, outCanvas.height, true, true);
    ctx.putImageData(imgData, 0, 0);
  }

  return outCanvas;
}

/**
 * Sample an averaged 3x3 #rrggbb hex color at a clicked/tapped local coordinate inside an ImageLayer,
 * honoring object-fit: cover cropping, Polaroid frame insets, and horizontal/vertical flips.
 */
export async function sampleCoverColorAtLayerPoint(
  src: string,
  layerWidth: number,
  layerHeight: number,
  localX: number,
  localY: number,
  flipH?: boolean,
  flipV?: boolean,
  isPolaroid?: boolean
): Promise<string | null> {
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      if (!src.startsWith('data:') && !src.startsWith('blob:')) {
        el.crossOrigin = 'anonymous';
      }
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = src;
    });

    const natW = img.naturalWidth || layerWidth || 480;
    const natH = img.naturalHeight || layerHeight || 480;
    const scaleDown = Math.min(1, 640 / Math.max(natW, natH));
    const sw = Math.max(1, Math.round(natW * scaleDown));
    const sh = Math.max(1, Math.round(natH * scaleDown));

    const canvas = document.createElement('canvas');
    canvas.width = sw;
    canvas.height = sh;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, sw, sh);

    const boxX = isPolaroid ? 20 : 0;
    const boxY = isPolaroid ? 20 : 0;
    const boxW = Math.max(1, isPolaroid ? layerWidth - 40 : layerWidth);
    const boxH = Math.max(1, isPolaroid ? layerHeight - 76 : layerHeight);

    let u = Math.min(1, Math.max(0, (localX - boxX) / boxW));
    let v = Math.min(1, Math.max(0, (localY - boxY) / boxH));
    if (flipH) u = 1 - u;
    if (flipV) v = 1 - v;

    const srcAspect = sw / sh;
    const dstAspect = boxW / boxH;
    let sx = 0;
    let sy = 0;
    let cropW = sw;
    let cropH = sh;
    if (srcAspect > dstAspect) {
      cropW = sh * dstAspect;
      sx = (sw - cropW) / 2;
    } else if (srcAspect < dstAspect) {
      cropH = sw / dstAspect;
      sy = (sh - cropH) / 2;
    }

    const px = Math.min(sw - 1, Math.max(0, Math.round(sx + u * cropW)));
    const py = Math.min(sh - 1, Math.max(0, Math.round(sy + v * cropH)));
    const x0 = Math.max(0, px - 1);
    const y0 = Math.max(0, py - 1);
    const rw = Math.min(sw - x0, 3);
    const rh = Math.min(sh - y0, 3);

    const sample = ctx.getImageData(x0, y0, rw, rh).data;
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    const count = Math.max(1, sample.length / 4);
    for (let i = 0; i < sample.length; i += 4) {
      rSum += sample[i];
      gSum += sample[i + 1];
      bSum += sample[i + 2];
    }

    const toHex = (n: number) => Math.min(255, Math.max(0, Math.round(n))).toString(16).padStart(2, '0');
    return `#${toHex(rSum / count)}${toHex(gSum / count)}${toHex(bSum / count)}`;
  } catch {
    return null;
  }
}
