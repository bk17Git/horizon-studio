import JSZip from 'jszip';
import { ProjectState, ASPECT_RATIOS, Layer, ImageLayer, TextLayer, ShapeLayer } from '../types/scrl';
import { applyAdjustmentsToCanvas } from './filterEngine';
import { POLYGON_SHAPES } from './shapes';

// Helper to load image safely
function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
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
 * Draw image using CSS object-fit: cover math so exports match the live canvas pixel-for-pixel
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

  ctx.drawImage(source, sx, sy, cropW, cropH, dx, dy, dw, dh);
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
  const cfg = ASPECT_RATIOS[project.aspectRatio];
  const slideWidth = cfg.width;
  const slideHeight = cfg.height;
  const totalWidth = slideWidth * project.slideCount;
  const slideStart = slideIndex * slideWidth;
  const slideEnd = slideStart + slideWidth;

  const canvas = document.createElement('canvas');
  canvas.width = slideWidth;
  canvas.height = slideHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D context for slide export');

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
  const cfg = ASPECT_RATIOS[project.aspectRatio];
  const slideWidth = cfg.width;
  const slideHeight = cfg.height;
  const totalWidth = slideWidth * project.slideCount;
  const totalHeight = slideHeight;

  const canvas = document.createElement('canvas');
  canvas.width = totalWidth;
  canvas.height = totalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not get 2D context for export');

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
}

/**
 * Render each slide individually (safe on iOS/Android Safari limits, returns all carousel slides)
 */
export async function exportIndividualSlides(
  project: ProjectState,
  onProgress?: (progress: number, status: string) => void
): Promise<SlicedSlideOutput[]> {
  const slideCount = project.slideCount;
  const results: SlicedSlideOutput[] = [];
  const imageCache = new Map<string, HTMLCanvasElement>();

  for (let i = 0; i < slideCount; i++) {
    onProgress?.(
      10 + Math.floor(((i + 1) / slideCount) * 88),
      `Preparing slide ${i + 1} of ${slideCount}...`
    );
    const slideCanvas = await renderSingleSlideCanvas(project, i, imageCache);
    const blob = await new Promise<Blob>((resolve) => {
      slideCanvas.toBlob((b) => resolve(b!), 'image/jpeg', 0.95);
    });
    results.push({
      index: i + 1,
      filename: `Horizon_Slide_${i + 1}_of_${slideCount}.jpg`,
      blob,
      dataUrl: slideCanvas.toDataURL('image/jpeg', 0.85),
    });
  }

  onProgress?.(100, `All ${slideCount} slides ready!`);
  return results;
}
