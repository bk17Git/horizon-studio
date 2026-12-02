import { GridTemplateAsset } from '../data/assetsManifest';

interface ScrlMovableAnchor {
  anchor_id: string;
  starting_percentual_x: number;
  starting_percentual_y: number;
}

interface ScrlGridCorner {
  x_anchor_id: string;
  y_anchor_id: string;
}

interface ScrlGridSlot {
  slot_id: string;
  corners: {
    top_left: ScrlGridCorner;
    top_right: ScrlGridCorner;
    bottom_right: ScrlGridCorner;
    bottom_left: ScrlGridCorner;
  };
}

interface ScrlGridJson {
  movable_anchors?: ScrlMovableAnchor[];
  grid_slots?: ScrlGridSlot[];
  grid_slot_corner_radius?: number;
  spacing?: number;
  inset?: number;
}

export interface ComputedGridRect {
  x: number;
  y: number;
  width: number;
  height: number;
  borderRadius: number;
}

const COLLAGE_SAMPLE_PHOTOS = [
  'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1516205651411-aef33a44f7c2?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=800&auto=format&fit=crop&q=80',
];

export function getCollageSamplePhoto(index: number): string {
  return COLLAGE_SAMPLE_PHOTOS[index % COLLAGE_SAMPLE_PHOTOS.length];
}

/**
 * Parse a real SCRL anchor-based grid JSON file into pixel rectangles on the target slide.
 */
export function resolveScrlGridRects(
  gridJson: ScrlGridJson,
  slideWidth: number,
  slideHeight: number,
  slideOffsetX: number = 0
): ComputedGridRect[] {
  const outerPad = Math.max(36, gridJson.inset || 0);
  const gap = Math.max(16, gridJson.spacing || 0);
  const radius = Math.max(12, gridJson.grid_slot_corner_radius || 0);

  const usableW = slideWidth - outerPad * 2;
  const usableH = slideHeight - outerPad * 2;

  const xAnchors: Record<string, number> = {
    left_grid_edge: 0,
    right_grid_edge: 1,
  };
  const yAnchors: Record<string, number> = {
    top_grid_edge: 0,
    bottom_grid_edge: 1,
  };

  for (const anchor of gridJson.movable_anchors || []) {
    xAnchors[anchor.anchor_id] = anchor.starting_percentual_x;
    yAnchors[anchor.anchor_id] = anchor.starting_percentual_y;
  }

  const rects: ComputedGridRect[] = [];
  for (const slot of gridJson.grid_slots || []) {
    const tl = slot.corners.top_left;
    const br = slot.corners.bottom_right;

    const x0Norm = xAnchors[tl.x_anchor_id] ?? 0;
    const x1Norm = xAnchors[br.x_anchor_id] ?? 1;
    const y0Norm = yAnchors[tl.y_anchor_id] ?? 0;
    const y1Norm = yAnchors[br.y_anchor_id] ?? 1;

    const halfGapL = x0Norm > 0 ? gap / 2 : 0;
    const halfGapR = x1Norm < 1 ? gap / 2 : 0;
    const halfGapT = y0Norm > 0 ? gap / 2 : 0;
    const halfGapB = y1Norm < 1 ? gap / 2 : 0;

    const x = Math.round(slideOffsetX + outerPad + x0Norm * usableW + halfGapL);
    const y = Math.round(outerPad + y0Norm * usableH + halfGapT);
    const width = Math.max(60, Math.round((x1Norm - x0Norm) * usableW - halfGapL - halfGapR));
    const height = Math.max(60, Math.round((y1Norm - y0Norm) * usableH - halfGapT - halfGapB));

    rects.push({ x, y, width, height, borderRadius: radius });
  }

  return rects;
}

/**
 * Fetch and compute layout rectangles for a SCRL GridTemplateAsset, with clean fallback
 */
export async function loadScrlGridRects(
  grid: GridTemplateAsset,
  slideWidth: number,
  slideHeight: number,
  slideOffsetX: number = 0
): Promise<ComputedGridRect[]> {
  try {
    const res = await fetch(grid.file);
    if (res.ok) {
      const json: ScrlGridJson = await res.json();
      const parsed = resolveScrlGridRects(json, slideWidth, slideHeight, slideOffsetX);
      if (parsed.length > 0) return parsed;
    }
  } catch (err) {
    console.warn('Could not fetch SCRL grid JSON, using fallback:', grid.file, err);
  }

  // Fallback balanced grid
  const count = grid.slotCount;
  const padding = 40;
  const gap = 20;
  const totalSlotW = slideWidth - padding * 2;
  const totalSlotH = slideHeight - padding * 2;
  const cols = count <= 2 ? count : Math.ceil(Math.sqrt(count));
  const rows = Math.ceil(count / cols);
  const slotW = Math.round((totalSlotW - (cols - 1) * gap) / cols);
  const slotH = Math.round((totalSlotH - (rows - 1) * gap) / rows);

  return Array.from({ length: count }).map((_, i) => ({
    x: slideOffsetX + padding + (i % cols) * (slotW + gap),
    y: padding + Math.floor(i / cols) * (slotH + gap),
    width: slotW,
    height: slotH,
    borderRadius: 16,
  }));
}
