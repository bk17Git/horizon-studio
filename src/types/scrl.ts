export type AspectRatioType = '4:5' | '1:1' | '9:16' | '16:9' | '3:4';

export interface AspectRatioConfig {
  id: AspectRatioType;
  label: string;
  sublabel: string;
  width: number;
  height: number;
  ratio: number;
  iconName: string;
}

export const ASPECT_RATIOS: Record<AspectRatioType, AspectRatioConfig> = {
  '4:5': {
    id: '4:5',
    label: '4:5 Portrait',
    sublabel: 'Instagram Carousel Post (Recommended)',
    width: 1080,
    height: 1350,
    ratio: 4 / 5,
    iconName: 'Instagram',
  },
  '1:1': {
    id: '1:1',
    label: '1:1 Square',
    sublabel: 'Classic Post',
    width: 1080,
    height: 1080,
    ratio: 1,
    iconName: 'Square',
  },
  '9:16': {
    id: '9:16',
    label: '9:16 Vertical',
    sublabel: 'Stories & Reels & TikTok',
    width: 1080,
    height: 1920,
    ratio: 9 / 16,
    iconName: 'Smartphone',
  },
  '3:4': {
    id: '3:4',
    label: '3:4 Standard',
    sublabel: 'Portrait Photography',
    width: 1080,
    height: 1440,
    ratio: 3 / 4,
    iconName: 'RectangleVertical',
  },
  '16:9': {
    id: '16:9',
    label: '16:9 Landscape',
    sublabel: 'Cinematic Widescreen',
    width: 1920,
    height: 1080,
    ratio: 16 / 9,
    iconName: 'RectangleHorizontal',
  },
};

export interface PhotoAdjustments {
  brightness: number;  // -100 to 100
  contrast: number;    // -100 to 100
  saturation: number;  // -100 to 100
  vibrance: number;    // -100 to 100
  exposure: number;    // -100 to 100
  warmth: number;      // -100 to 100
  tint: number;        // -100 to 100
  highlights: number;  // -100 to 100
  shadows: number;     // -100 to 100
  grain: number;       // 0 to 100
  blur: number;        // 0 to 30
  vignette: number;    // 0 to 100
  hue?: number;        // -180 to 180
  sepia?: number;      // 0 to 100
  grayscale?: number;  // 0 to 100
  activeLutId: string | null;
  lutIntensity: number; // 0 to 100
  chromaKeyEnabled?: boolean;
  chromaKeyColor?: string;       // hex color e.g. #00b140
  chromaKeySimilarity?: number;  // 0 to 100
  chromaKeySmoothness?: number;  // 0 to 50
  chromaKeySpill?: number;       // 0 to 100
}

export const DEFAULT_ADJUSTMENTS: PhotoAdjustments = {
  brightness: 0,
  contrast: 0,
  saturation: 0,
  vibrance: 0,
  exposure: 0,
  warmth: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  grain: 0,
  blur: 0,
  vignette: 0,
  hue: 0,
  sepia: 0,
  grayscale: 0,
  activeLutId: null,
  lutIntensity: 100,
  chromaKeyEnabled: false,
  chromaKeyColor: '#00b140',
  chromaKeySimilarity: 38,
  chromaKeySmoothness: 14,
  chromaKeySpill: 40,
};

export type LayerType = 'image' | 'text' | 'shape';
export type BlendModeType = 'normal' | 'multiply' | 'screen' | 'overlay' | 'soft-light';

export interface BaseLayer {
  id: string;
  type: LayerType;
  name: string;
  x: number;       // relative to full continuous canvas width
  y: number;       // relative to canvas height
  width: number;
  height: number;
  rotation: number;
  opacity: number; // 0 to 1
  blendMode?: BlendModeType;
  locked: boolean;
  visible: boolean;
  zIndex: number;
}

export interface ImageLayer extends BaseLayer {
  type: 'image';
  src: string;
  originalWidth: number;
  originalHeight: number;
  borderRadius: number;
  borderWidth: number;
  borderColor: string;
  borderStyle: 'solid' | 'dashed' | 'dotted';
  isPolaroid: boolean;
  polaroidCaption?: string;
  shadowBlur: number;
  shadowColor: string;
  shadowOffsetX: number;
  shadowOffsetY: number;
  flipH: boolean;
  flipV: boolean;
  adjustments: PhotoAdjustments;
}

export interface TextLayer extends BaseLayer {
  type: 'text';
  text: string;
  fontFamily: string;
  fontSize: number;
  fontWeight: string;
  fontStyle: 'normal' | 'italic';
  textDecoration: 'none' | 'underline' | 'line-through';
  color: string;
  textAlign: 'left' | 'center' | 'right';
  letterSpacing: number;
  lineHeight: number;
  backgroundColor?: string;
  backgroundPadding?: number;
  borderRadius?: number;
  shadowBlur: number;
  shadowColor: string;
}

export type ShapeKind =
  | 'rectangle'
  | 'circle'
  | 'triangle'
  | 'diamond'
  | 'pentagon'
  | 'hexagon'
  | 'star'
  | 'burst'
  | 'heart'
  | 'badge'
  | 'ribbon'
  | 'speech'
  | 'arrow-right'
  | 'line';

export interface ShapeLayer extends BaseLayer {
  type: 'shape';
  shapeKind: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed';
  borderRadius: number;
}

export type Layer = ImageLayer | TextLayer | ShapeLayer;

export interface ProjectState {
  id: string;
  title: string;
  aspectRatio: AspectRatioType;
  slideCount: number; // 0 = Direct Photo Mode (no slide grid), 1 to 10 = Carousel slides
  canvasWidth?: number;
  canvasHeight?: number;
  backgroundColor: string;
  layers: Layer[];
  selectedLayerId: string | null;
  zoom: number; // 0.2 to 2.0
  activeTab: 'templates' | 'photos' | 'adjust' | 'filters' | 'text' | 'frames' | 'shapes' | 'layers' | 'grids';
}

export interface CanvasMetrics {
  isDirectPhoto: boolean;
  slideWidth: number;
  slideHeight: number;
  totalWidth: number;
  totalHeight: number;
  effectiveSlides: number;
  label: string;
}

/**
 * Compute virtual canvas pixel dimensions consistently across 0-slide Direct Photo Mode
 * and 1..10-slide Carousel Mode so canvas, grids, and exports never divide by zero.
 */
export function getCanvasMetrics(
  project: Pick<ProjectState, 'aspectRatio' | 'slideCount' | 'canvasWidth' | 'canvasHeight'>
): CanvasMetrics {
  const cfg = ASPECT_RATIOS[project.aspectRatio];
  if (project.slideCount === 0) {
    const width =
      project.canvasWidth && Number.isFinite(project.canvasWidth) && project.canvasWidth > 0
        ? Math.round(project.canvasWidth)
        : cfg.width;
    const height =
      project.canvasHeight && Number.isFinite(project.canvasHeight) && project.canvasHeight > 0
        ? Math.round(project.canvasHeight)
        : cfg.height;
    return {
      isDirectPhoto: true,
      slideWidth: width,
      slideHeight: height,
      totalWidth: width,
      totalHeight: height,
      effectiveSlides: 1,
      label: `Direct Photo (${width} × ${height})`,
    };
  }

  const slides = Math.min(10, Math.max(1, Math.round(project.slideCount || 1)));
  return {
    isDirectPhoto: false,
    slideWidth: cfg.width,
    slideHeight: cfg.height,
    totalWidth: cfg.width * slides,
    totalHeight: cfg.height,
    effectiveSlides: slides,
    label: cfg.label,
  };
}

/**
 * Scale an imported photo's natural resolution into crisp GPU-safe working canvas dimensions
 * (exact aspect ratio preserved, max side capped cleanly at 2048px for mobile compatibility).
 */
export function computeDirectPhotoCanvasSize(
  naturalWidth: number,
  naturalHeight: number
): { width: number; height: number } {
  const w = Math.max(1, naturalWidth || 1080);
  const h = Math.max(1, naturalHeight || 1080);
  const maxSide = Math.max(w, h);
  const minSide = Math.min(w, h);

  let scale = 1;
  if (maxSide > 2048) {
    scale = 2048 / maxSide;
  } else if (minSide < 640 && maxSide < 1400) {
    scale = Math.min(2048 / maxSide, 640 / minSide);
  }

  return {
    width: Math.max(64, Math.round(w * scale)),
    height: Math.max(64, Math.round(h * scale)),
  };
}
