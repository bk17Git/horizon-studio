import JSZip from 'jszip';
import { ProjectState, ASPECT_RATIOS, Layer, ImageLayer, TextLayer, ShapeLayer, getCanvasMetrics } from '../types/scrl';
import { applyAdjustmentsToCanvas } from './filterEngine';
import { POLYGON_SHAPES } from './shapes';

function enableHighQualitySmoothing(ctx: CanvasRenderingContext2D): void {
  ctx.imageSmoothingEnabled = true;
  if ('imageSmoothingQuality' in ctx) {
    ctx.imageSmoothingQuality = 'high';
  }
}

// Helper to load and decode multi-megapixel images cleanly before rasterization
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      if (typeof img.decode === 'function') {
        img.decode().catch(() => undefined).finally(() => resolve(img));
      } else {
        resolve(img);
      }
    };
    img.onerror = (e) => reject(e);
    img.src = src;
  });
}

/**
 * Prepare and cache an image layer's adjusted canvas once per export batch
 */
async function prepareAdjustedImageCanvas(
  layer: ImageLayer,
  cache: Map<string, HTMLCanvasElement>
): Promise<HTMLCanvasElement | null> {
  if (cache.has(layer.id)) return cache.get(layer.id)!;

  try {
    const rawImg = await loadImage(layer.src);
    const buf = document.createElement('canvas');
    buf.width = rawImg.naturalWidth || layer.width;
    buf.height = rawImg.naturalHeight || layer.height;
    const bCtx = buf.getContext('2d');
    if (!bCtx) return null;

    enableHighQualitySmoothing(bCtx);
    if (layer.flipH || layer.flipV) {
      bCtx.translate(layer.flipH ? buf.width : 0, layer.flipV ? buf.height : 0);
      bCtx.scale(layer.flipH ? -1 : 1, layer.flipV ? -1 : 1);
    }
    bCtx.drawImage(rawImg, 0, 0);

    const adjustedCanvas = await applyAdjustmentsToCanvas(buf, layer.adjustments);
    cache.set(layer.id, adjustedCanvas);
    return adjustedCanvas;
  } catch (err) {
    console.warn('Failed to render image layer:', layer.id, err);
    return null;
  }
}

/**
 * Draw image using CSS object-fit: cover math with progressive step-downsampling
 * when shrinking multi-megapixel photos > 2x, keeping fine details crisp on iOS & Android.
 */
function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLCanvasElement,
  dx: number,
  dy: number,
  dw: number,
  dh: number
) {
  const sw = source.width;
  const sh = source.height;
  if (!sw || !sh || !dw || !dh) return;

  enableHighQualitySmoothing(ctx);

  const srcAspect = sw / sh;
  const dstAspect = dw / dh;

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

  let currentSource: HTMLCanvasElement = source;
  let curSx = sx;
  let curSy = sy;
  let curW = cropW;
  let curH = cropH;

  if (curW > dw * 2 || curH > dh * 2) {
    const extractW = Math.max(1, Math.round(curW));
    const extractH = Math.max(1, Math.round(curH));
    let stepCanvas = document.createElement('canvas');
    stepCanvas.width = extractW;
    stepCanvas.height = extractH;
    const firstCtx = stepCanvas.getContext('2d');
    if (firstCtx) {
      enableHighQualitySmoothing(firstCtx);
      firstCtx.drawImage(currentSource, curSx, curSy, curW, curH, 0, 0, extractW, extractH);
      currentSource = stepCanvas;
      curSx = 0;
      curSy = 0;
      curW = extractW;
      curH = extractH;

      while (curW > dw * 2 || curH > dh * 2) {
        const nextW = Math.max(Math.round(dw), Math.round(curW * 0.5));
        const nextH = Math.max(Math.round(dh), Math.round(curH * 0.5));
        const nextCanvas = document.createElement('canvas');
        nextCanvas.width = nextW;
        nextCanvas.height = nextH;
        const nCtx = nextCanvas.getContext('2d');
        if (!nCtx) break;
        enableHighQualitySmoothing(nCtx);
        nCtx.drawImage(currentSource, 0, 0, curW, curH, 0, 0, nextW, nextH);
        currentSource = nextCanvas;
        curW = nextW;
        curH = nextH;
      }
    }
  }

  ctx.drawImage(currentSource, curSx, curSy, curW, curH, dx, dy, dw, dh);
}

/**
 * Render a single layer onto a target 2D context
 */
async function drawLayerOnContext(
  ctx: CanvasRenderingContext2D,
  layer: Layer,
  imageCache: Map<string, HTMLCanvasElement>
) {
  ctx.save();
  ctx.globalAlpha = layer.opacity ?? 1;
  if (layer.blendMode && layer.blendMode !== 'normal') {
    ctx.globalCompositeOperation = layer.blendMode as GlobalCompositeOperation;
  }

  const centerX = layer.x + layer.width / 2;
  const centerY = layer.y + layer.height / 2;
  ctx.translate(centerX, centerY);
  if (layer.rotation) {
    ctx.rotate((layer.rotation * Math.PI) / 180);
  }
  ctx.translate(-centerX, -centerY);

  if (layer.type === 'image') {
    await renderImageLayer(ctx, layer as ImageLayer, imageCache);
  } else if (layer.type === 'text') {
    renderTextLayer(ctx, layer as TextLayer);
  } else if (layer.type === 'shape') {
    renderShapeLayer(ctx, layer as ShapeLayer);
  }

  ctx.restore();
}

/**
 * Render an individual slide cleanly at native slide resolution (safe on iOS/Android GPU limits)
 */
export async function renderSingleSlideCanvas(
  project: ProjectState,
  slideIndex: number,
  imageCache: Map<string, HTMLCanvasElement> = new Map()
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }
  const { slideWidth, slideHeight, totalWidth } = getCanvasMetrics(project);
  const slideStart = slideIndex * slideWidth;
  const slideEnd = slideStart + slideWidth;

  const canvas = document.createElement('canvas');
  canvas.width = slideWidth;
  canvas.height = slideHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D context for slide export');
  enableHighQualitySmoothing(ctx);

  // Fill background continuous across full panorama coordinate space so gradients flow seamlessly
  ctx.save();
  ctx.translate(-slideStart, 0);
  fillCanvasBackground(ctx, project.backgroundColor || '#ffffff', totalWidth, slideHeight);

  const sortedLayers = [...project.layers]
    .filter((l) => l.visible !== false)
    .sort((a, b) => a.zIndex - b.zIndex);

  for (const layer of sortedLayers) {
    // Include generous margin for rotated layers spanning across slide boundaries
    const margin = Math.max(layer.width, layer.height) * 0.5;
    if (layer.x + layer.width + margin < slideStart || layer.x - margin > slideEnd) {
      continue;
    }
    await drawLayerOnContext(ctx, layer, imageCache);
  }

  ctx.restore();
  return canvas;
}

/**
 * Render the entire project onto a single full-resolution continuous canvas
 */
export async function renderFullPanoramaCanvas(
  project: ProjectState,
  onProgress?: (progress: number, status: string) => void
): Promise<HTMLCanvasElement> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready.catch(() => undefined);
  }
  const { totalWidth, totalHeight } = getCanvasMetrics(project);

  const canvas = document.createElement('canvas');
  canvas.width = totalWidth;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D context for export');
  enableHighQualitySmoothing(ctx);

  onProgress?.(10, 'Rendering background...');
  fillCanvasBackground(ctx, project.backgroundColor || '#ffffff', totalWidth, totalHeight);

  const sortedLayers = [...project.layers]
    .filter((l) => l.visible !== false)
    .sort((a, b) => a.zIndex - b.zIndex);

  const imageCache = new Map<string, HTMLCanvasElement>();
  const totalLayers = sortedLayers.length;

  for (let idx = 0; idx < totalLayers; idx++) {
    const layer = sortedLayers[idx];
    const pct = 10 + Math.floor(((idx + 1) / (totalLayers || 1)) * 70);
    onProgress?.(pct, `Rendering layer ${idx + 1} of ${totalLayers}...`);
    await drawLayerOnContext(ctx, layer, imageCache);
  }

  onProgress?.(85, 'Finalizing panorama rendering...');
  return canvas;
}

async function renderImageLayer(
  ctx: CanvasRenderingContext2D,
  layer: ImageLayer,
  imageCache: Map<string, HTMLCanvasElement>
) {
  const adjustedCanvas = await prepareAdjustedImageCanvas(layer, imageCache);
  if (!adjustedCanvas) return;

  ctx.save();

  if (layer.shadowBlur > 0) {
    ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,0.2)';
    ctx.shadowBlur = layer.shadowBlur;
    ctx.shadowOffsetX = layer.shadowOffsetX || 0;
    ctx.shadowOffsetY = layer.shadowOffsetY || 4;
  }

  if (layer.isPolaroid) {
    const padding = 20;
    const bottomPadding = 60;
    const polaroidW = layer.width;
    const polaroidH = layer.height;

    ctx.fillStyle = '#ffffff';
    roundRect(ctx, layer.x, layer.y, polaroidW, polaroidH, 8);
    ctx.fill();

    ctx.shadowColor = 'transparent';

    const innerX = layer.x + padding;
    const innerY = layer.y + padding;
    const innerW = polaroidW - padding * 2;
    const innerH = polaroidH - padding - bottomPadding;

    ctx.save();
    roundRect(ctx, innerX, innerY, innerW, innerH, 4);
    ctx.clip();
    drawCoverImage(ctx, adjustedCanvas, innerX, innerY, innerW, innerH);
    ctx.restore();

    if (layer.polaroidCaption) {
      ctx.font = '24px "Playfair Display", serif';
      ctx.fillStyle = '#1e293b';
      ctx.textAlign = 'center';
      ctx.fillText(layer.polaroidCaption, layer.x + polaroidW / 2, layer.y + polaroidH - 22);
    }
  } else {
    ctx.save();
    if (layer.borderRadius > 0) {
      roundRect(ctx, layer.x, layer.y, layer.width, layer.height, layer.borderRadius);
      ctx.clip();
    }

    drawCoverImage(ctx, adjustedCanvas, layer.x, layer.y, layer.width, layer.height);
    ctx.restore();

    if (layer.borderWidth > 0) {
      ctx.shadowColor = 'transparent';
      ctx.lineWidth = layer.borderWidth;
      ctx.strokeStyle = layer.borderColor || '#000000';
      if (layer.borderStyle === 'dashed') ctx.setLineDash([12, 8]);
      else if (layer.borderStyle === 'dotted') ctx.setLineDash([4, 6]);
      else ctx.setLineDash([]);

      roundRect(ctx, layer.x, layer.y, layer.width, layer.height, layer.borderRadius || 0);
      ctx.stroke();
    }
  }

  ctx.restore();
}

function renderTextLayer(ctx: CanvasRenderingContext2D, layer: TextLayer) {
  ctx.save();

  if (layer.shadowBlur > 0) {
    ctx.shadowColor = layer.shadowColor || 'rgba(0,0,0,0.3)';
    ctx.shadowBlur = layer.shadowBlur;
  }

  if (layer.backgroundColor && layer.backgroundColor !== 'transparent') {
    const pad = layer.backgroundPadding || 8;
    ctx.fillStyle = layer.backgroundColor;
    roundRect(
      ctx,
      layer.x - pad,
      layer.y - pad,
      layer.width + pad * 2,
      layer.height + pad * 2,
      layer.borderRadius || 6
    );
    ctx.fill();
  }

  const fontSize = layer.fontSize || 32;
  ctx.fillStyle = layer.color || '#000000';
  ctx.font = `${layer.fontStyle === 'italic' ? 'italic ' : ''}${layer.fontWeight || '600'} ${fontSize}px "${layer.fontFamily || 'Inter'}", sans-serif`;
  if ('letterSpacing' in ctx) {
    (ctx as CanvasRenderingContext2D & { letterSpacing?: string }).letterSpacing = `${layer.letterSpacing || 0}px`;
  }
  ctx.textAlign = layer.textAlign || 'left';
  ctx.textBaseline = 'top';

  const textX =
    layer.textAlign === 'center'
      ? layer.x + layer.width / 2
      : layer.textAlign === 'right'
      ? layer.x + layer.width
      : layer.x;

  // Wrap lines cleanly within layer.width while preserving explicit line breaks
  const paragraphs = (layer.text || '').split('\n');
  const wrappedLines: string[] = [];
  const maxWidth = Math.max(40, layer.width - (layer.backgroundPadding || 0) * 2);

  for (const para of paragraphs) {
    const words = para.split(' ');
    let currentLine = '';
    for (const word of words) {
      const testLine = currentLine ? `${currentLine} ${word}` : word;
      if (ctx.measureText(testLine).width > maxWidth && currentLine) {
        wrappedLines.push(currentLine);
        currentLine = word;
      } else {
        currentLine = testLine;
      }
    }
    wrappedLines.push(currentLine);
  }

  const lineH = fontSize * (layer.lineHeight || 1.25);
  const totalTextH = wrappedLines.length * lineH;
  const startY = layer.y + Math.max(0, (layer.height - totalTextH) / 2);

  wrappedLines.forEach((line, i) => {
    const yPos = startY + i * lineH;
    ctx.fillText(line, textX, yPos);

    if (layer.textDecoration === 'underline' || layer.textDecoration === 'line-through') {
      const lineW = ctx.measureText(line).width;
      const lineX =
        layer.textAlign === 'center'
          ? textX - lineW / 2
          : layer.textAlign === 'right'
          ? textX - lineW
          : textX;
      const offsetY = layer.textDecoration === 'underline' ? yPos + fontSize * 0.95 : yPos + fontSize * 0.5;
      ctx.beginPath();
      ctx.strokeStyle = layer.color || '#000000';
      ctx.lineWidth = Math.max(2, Math.round(fontSize / 16));
      ctx.moveTo(lineX, offsetY);
      ctx.lineTo(lineX + lineW, offsetY);
      ctx.stroke();
    }
  });

  ctx.restore();
}

function fillCanvasBackground(
  ctx: CanvasRenderingContext2D,
  bg: string,
  w: number,
  h: number
) {
  if (bg === 'transparent') {
    ctx.clearRect(0, 0, w, h);
    return;
  }
  if (bg.startsWith('linear-gradient')) {
    const colors = bg.match(/#[0-9a-fA-F]{3,8}|rgba?\([^)]+\)/g);
    if (colors && colors.length >= 2) {
      const grad = ctx.createLinearGradient(0, 0, w, h);
      colors.forEach((col, i) => {
        grad.addColorStop(i / (colors.length - 1), col);
      });
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      return;
    }
  }
  ctx.fillStyle = bg || '#ffffff';
  ctx.fillRect(0, 0, w, h);
}

function renderShapeLayer(ctx: CanvasRenderingContext2D, layer: ShapeLayer) {
  ctx.save();
  const hasFill = Boolean(layer.fill && layer.fill !== 'transparent' && layer.fill !== 'none');
  const hasStroke = Boolean((layer.strokeWidth || 0) > 0 && layer.stroke && layer.stroke !== 'transparent' && layer.stroke !== 'none');

  ctx.fillStyle = hasFill ? layer.fill : 'transparent';
  ctx.strokeStyle = hasStroke ? layer.stroke : 'transparent';
  ctx.lineWidth = layer.strokeWidth || 0;
  ctx.lineJoin = 'round';
  if (layer.strokeStyle === 'dashed') ctx.setLineDash([12, 8]);

  const polyPoints = POLYGON_SHAPES[layer.shapeKind];
  if (polyPoints && polyPoints.length >= 3) {
    ctx.beginPath();
    polyPoints.forEach(([px, py], idx) => {
      const vx = layer.x + px * layer.width;
      const vy = layer.y + py * layer.height;
      if (idx === 0) ctx.moveTo(vx, vy);
      else ctx.lineTo(vx, vy);
    });
    ctx.closePath();
    if (hasFill) ctx.fill();
    if (hasStroke) ctx.stroke();
  } else if (layer.shapeKind === 'rectangle' || layer.shapeKind === 'badge') {
    const r = layer.shapeKind === 'badge' ? Math.min(layer.width, layer.height) / 2 : layer.borderRadius || 0;
    roundRect(ctx, layer.x, layer.y, layer.width, layer.height, r);
    if (hasFill) ctx.fill();
    if (hasStroke) ctx.stroke();
  } else if (layer.shapeKind === 'circle') {
    ctx.beginPath();
    ctx.ellipse(
      layer.x + layer.width / 2,
      layer.y + layer.height / 2,
      layer.width / 2,
      layer.height / 2,
      0,
      0,
      Math.PI * 2
    );
    if (hasFill) ctx.fill();
    if (hasStroke) ctx.stroke();
  } else if (layer.shapeKind === 'line') {
    ctx.strokeStyle = hasFill ? layer.fill : hasStroke ? layer.stroke : '#0492c2';
    ctx.lineWidth = Math.max(2, layer.strokeWidth || 6);
    ctx.lineCap = 'round';
    if (layer.strokeStyle === 'dashed') ctx.setLineDash([16, 12]);
    ctx.beginPath();
    ctx.moveTo(layer.x, layer.y + layer.height / 2);
    ctx.lineTo(layer.x + layer.width, layer.y + layer.height / 2);
    ctx.stroke();
  } else if (layer.shapeKind === 'heart') {
    const x = layer.x;
    const y = layer.y;
    const w = layer.width;
    const h = layer.height;
    ctx.beginPath();
    ctx.moveTo(x + w / 2, y + h * 0.88);
    ctx.bezierCurveTo(x + w * 0.05, y + h * 0.58, x, y + h * 0.22, x + w * 0.25, y + h * 0.12);
    ctx.bezierCurveTo(x + w * 0.42, y + h * 0.05, x + w / 2, y + h * 0.22, x + w / 2, y + h * 0.28);
    ctx.bezierCurveTo(x + w / 2, y + h * 0.22, x + w * 0.58, y + h * 0.05, x + w * 0.75, y + h * 0.12);
    ctx.bezierCurveTo(x + w, y + h * 0.22, x + w * 0.95, y + h * 0.58, x + w / 2, y + h * 0.88);
    ctx.closePath();
    if (hasFill) ctx.fill();
    if (hasStroke) ctx.stroke();
  } else if (layer.shapeKind === 'speech') {
    const x = layer.x;
    const y = layer.y;
    const w = layer.width;
    const h = layer.height;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.17, y + h * 0.08);
    ctx.lineTo(x + w * 0.83, y + h * 0.08);
    ctx.quadraticCurveTo(x + w * 0.95, y + h * 0.08, x + w * 0.95, y + h * 0.2);
    ctx.lineTo(x + w * 0.95, y + h * 0.62);
    ctx.quadraticCurveTo(x + w * 0.95, y + h * 0.74, x + w * 0.83, y + h * 0.74);
    ctx.lineTo(x + w * 0.4, y + h * 0.74);
    ctx.lineTo(x + w * 0.14, y + h * 0.94);
    ctx.lineTo(x + w * 0.24, y + h * 0.74);
    ctx.lineTo(x + w * 0.17, y + h * 0.74);
    ctx.quadraticCurveTo(x + w * 0.05, y + h * 0.74, x + w * 0.05, y + h * 0.62);
    ctx.lineTo(x + w * 0.05, y + h * 0.2);
    ctx.quadraticCurveTo(x + w * 0.05, y + h * 0.08, x + w * 0.17, y + h * 0.08);
    ctx.closePath();
    if (hasFill) ctx.fill();
    if (hasStroke) ctx.stroke();
  }

  ctx.restore();
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Slice carousel into individual slides using GPU-safe per-slide rendering and package into a ZIP
 */
export async function exportSlicedCarouselZip(
  project: ProjectState,
  onProgress?: (progress: number, status: string) => void
): Promise<Blob> {
  const slideCount = project.slideCount;
  const zip = new JSZip();
  const folder = zip.folder(`Horizon_Carousel_${project.aspectRatio.replace(':', '_')}`);
  const imageCache = new Map<string, HTMLCanvasElement>();

  for (let i = 0; i < slideCount; i++) {
    onProgress?.(
      10 + Math.floor(((i + 1) / slideCount) * 80),
      `Rendering slide ${i + 1} of ${slideCount}...`
    );

    const slideCanvas = await renderSingleSlideCanvas(project, i, imageCache);
    const blob = await new Promise<Blob>((resolve) => {
      slideCanvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.95);
    });

    const filename = `Slide_${i + 1}_of_${slideCount}.jpg`;
    folder?.file(filename, blob);
  }

  onProgress?.(95, 'Compressing ZIP package...');
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100, 'Complete!');
  return zipBlob;
}

/**
 * Export full continuous panorama image
 */
export async function exportPanoramaBanner(
  project: ProjectState,
  onProgress?: (progress: number, status: string) => void
): Promise<Blob> {
  const fullCanvas = await renderFullPanoramaCanvas(project, onProgress);
  return new Promise((resolve) => {
    fullCanvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.95);
  });
}

export interface SlicedSlideOutput {
  index: number;
  filename: string;
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
}

export interface InstagramTargetSize {
  width: number;
  height: number;
  resized: boolean;
}

/**
 * Compute Instagram's optimal native ingestion width (max 1080px) while preserving exact aspect ratio,
 * preventing iOS Share Sheet and Android Instagram Share Extensions from forcing double downscaling.
 */
export function computeInstagramShareDimensions(
  width: number,
  height: number
): InstagramTargetSize {
  const safeW = Math.max(1, Math.round(width || 1080));
  const safeH = Math.max(1, Math.round(height || 1080));
  if (safeW <= 1080) {
    return { width: safeW, height: safeH, resized: false };
  }
  const scaledH = Math.max(1, Math.round((safeH * 1080) / safeW));
  return { width: 1080, height: scaledH, resized: true };
}

/**
 * Apply subtle luminance-only edge crispness (0.12 strength) so resized photos stay sharp
 * even after Instagram applies mobile upload re-compression on iOS or Android.
 */
export function applyLightOutputSharpen(
  imgData: ImageData,
  strength: number = 0.12
): void {
  const { width, height, data } = imgData;
  if (width < 3 || height < 3 || strength <= 0) return;

  const src = new Uint8ClampedArray(data);
  const stride = width * 4;

  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const idx = y * stride + x * 4;
      if (src[idx + 3] === 0) continue;

      const cLum = 0.299 * src[idx] + 0.587 * src[idx + 1] + 0.114 * src[idx + 2];
      const top = idx - stride;
      const bot = idx + stride;
      const lft = idx - 4;
      const rgt = idx + 4;

      const avgLum =
        0.25 *
        ((0.299 * src[top] + 0.587 * src[top + 1] + 0.114 * src[top + 2]) +
          (0.299 * src[bot] + 0.587 * src[bot + 1] + 0.114 * src[bot + 2]) +
          (0.299 * src[lft] + 0.587 * src[lft + 1] + 0.114 * src[lft + 2]) +
          (0.299 * src[rgt] + 0.587 * src[rgt + 1] + 0.114 * src[rgt + 2]));

      const delta = (cLum - avgLum) * strength;
      data[idx] = Math.min(255, Math.max(0, Math.round(src[idx] + delta)));
      data[idx + 1] = Math.min(255, Math.max(0, Math.round(src[idx + 1] + delta)));
      data[idx + 2] = Math.min(255, Math.max(0, Math.round(src[idx + 2] + delta)));
    }
  }
}

/**
 * Downsample cleanly to Instagram native width (<= 1080px) with progressive smoothing & crispness.
 */
function renderInstagramOptimizedCanvas(sourceCanvas: HTMLCanvasElement): HTMLCanvasElement {
  const target = computeInstagramShareDimensions(sourceCanvas.width, sourceCanvas.height);

  let curCanvas = sourceCanvas;
  let curW = sourceCanvas.width;
  let curH = sourceCanvas.height;

  while (curW > target.width * 2) {
    const nextW = Math.max(target.width, Math.round(curW * 0.5));
    const nextH = Math.max(target.height, Math.round(curH * 0.5));
    const step = document.createElement('canvas');
    step.width = nextW;
    step.height = nextH;
    const sCtx = step.getContext('2d');
    if (!sCtx) break;
    enableHighQualitySmoothing(sCtx);
    sCtx.drawImage(curCanvas, 0, 0, nextW, nextH);
    curCanvas = step;
    curW = nextW;
    curH = nextH;
  }

  const outCanvas = document.createElement('canvas');
  outCanvas.width = target.width;
  outCanvas.height = target.height;
  const ctx = outCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return sourceCanvas;

  enableHighQualitySmoothing(ctx);
  ctx.drawImage(curCanvas, 0, 0, target.width, target.height);

  const imgData = ctx.getImageData(0, 0, target.width, target.height);
  applyLightOutputSharpen(imgData, target.resized ? 0.15 : 0.1);
  ctx.putImageData(imgData, 0, 0);

  return outCanvas;
}

/**
 * Render each slide individually (safe on iOS/Android Safari limits, returns all carousel slides)
 */
export async function exportIndividualSlides(
  project: ProjectState,
  onProgress?: (progress: number, status: string) => void,
  options?: { optimizeForInstagram?: boolean }
): Promise<SlicedSlideOutput[]> {
  const metrics = getCanvasMetrics(project);
  const slideCount = metrics.effectiveSlides;
  const results: SlicedSlideOutput[] = [];
  const imageCache = new Map<string, HTMLCanvasElement>();

  for (let i = 0; i < slideCount; i++) {
    onProgress?.(
      10 + Math.floor(((i + 1) / slideCount) * 88),
      metrics.isDirectPhoto ? 'Rendering HD photo...' : `Preparing slide ${i + 1} of ${slideCount}...`
    );
    const rawSlideCanvas = await renderSingleSlideCanvas(project, i, imageCache);
    const outputCanvas = options?.optimizeForInstagram
      ? renderInstagramOptimizedCanvas(rawSlideCanvas)
      : rawSlideCanvas;

    const blob = await new Promise<Blob>((resolve) => {
      outputCanvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.95);
    });
    results.push({
      index: i + 1,
      filename: metrics.isDirectPhoto
        ? `Horizon_Photo_${Date.now()}.jpg`
        : `Horizon_Slide_${i + 1}_of_${slideCount}.jpg`,
      blob,
      dataUrl: outputCanvas.toDataURL('image/jpeg', 0.88),
      width: outputCanvas.width,
      height: outputCanvas.height,
    });
  }

  onProgress?.(100, metrics.isDirectPhoto ? 'Photo ready!' : `All ${slideCount} slides ready!`);
  return results;
}

/**
 * Render Direct Photo Mode output as either high-quality JPEG or alpha-transparent PNG
 * (preserving transparency automatically when Chroma Key is enabled on a default background).
 */
export async function exportDirectPhoto(
  project: ProjectState,
  format: 'jpeg' | 'png' = 'jpeg',
  onProgress?: (progress: number, status: string) => void
): Promise<SlicedSlideOutput> {
  const hasChromaKey = project.layers.some(
    (l) => l.type === 'image' && l.visible !== false && l.adjustments?.chromaKeyEnabled
  );
  const renderProject: ProjectState =
    format === 'png' && hasChromaKey && project.backgroundColor === '#ffffff'
      ? { ...project, backgroundColor: 'transparent' }
      : project;

  const canvas = await renderFullPanoramaCanvas(renderProject, onProgress);
  const mime = format === 'png' ? 'image/png' : 'image/jpeg';
  const ext = format === 'png' ? 'png' : 'jpg';

  const blob = await new Promise<Blob>((resolve) => {
    canvas.toBlob((b) => resolve(b!), mime, format === 'png' ? undefined : 0.95);
  });

  return {
    index: 1,
    filename: `Horizon_Photo_${Date.now()}.${ext}`,
    blob,
    dataUrl: canvas.toDataURL(mime, format === 'png' ? undefined : 0.9),
    width: canvas.width,
    height: canvas.height,
  };
}
