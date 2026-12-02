import { ShapeKind, ShapeLayer } from '../types/scrl';

export type NormalizedPoint = readonly [number, number];

export interface ShapeDefinition {
  kind: ShapeKind;
  label: string;
  preset: Partial<ShapeLayer>;
}

/**
 * Complete catalog of canvas shapes & vector stickers available in the Editor.
 */
export const SHAPE_CATALOG: readonly ShapeDefinition[] = [
  { kind: 'rectangle', label: 'Rectangle', preset: { width: 320, height: 220, borderRadius: 20 } },
  { kind: 'circle', label: 'Circle', preset: { width: 240, height: 240 } },
  { kind: 'triangle', label: 'Triangle', preset: { width: 240, height: 210, fill: '#0492c2' } },
  { kind: 'diamond', label: 'Diamond', preset: { width: 220, height: 220, fill: '#8b5cf6' } },
  { kind: 'pentagon', label: 'Pentagon', preset: { width: 230, height: 220, fill: '#0ea5e9' } },
  { kind: 'hexagon', label: 'Hexagon', preset: { width: 240, height: 220, fill: '#10b981' } },
  { kind: 'star', label: 'Star Sticker', preset: { width: 180, height: 180, fill: '#f59e0b' } },
  { kind: 'burst', label: 'Sparkle 4pt', preset: { width: 180, height: 180, fill: '#f59e0b' } },
  { kind: 'heart', label: 'Heart Sticker', preset: { width: 180, height: 180, fill: '#f43f5e' } },
  { kind: 'badge', label: 'Pill Badge', preset: { width: 340, height: 90, borderRadius: 45 } },
  { kind: 'ribbon', label: 'Ribbon Tag', preset: { width: 180, height: 240, fill: '#0f172a' } },
  { kind: 'speech', label: 'Speech Bubble', preset: { width: 320, height: 220, fill: '#ffffff', stroke: '#0f172a', strokeWidth: 4 } },
  { kind: 'arrow-right', label: 'Swipe Arrow', preset: { width: 260, height: 140, fill: '#0492c2' } },
  { kind: 'line', label: 'Divider Line', preset: { width: 420, height: 24, strokeWidth: 8 } },
];

/**
 * Shared [x, y] vertices in normalized [0..1] box coordinates for polygon shapes.
 * Used identically by SVG previews/canvas DOM and Canvas 2D export rendering.
 */
export const POLYGON_SHAPES: Partial<Record<ShapeKind, readonly NormalizedPoint[]>> = {
  triangle: [
    [0.5, 0.08],
    [0.94, 0.9],
    [0.06, 0.9],
  ],
  diamond: [
    [0.5, 0.05],
    [0.95, 0.5],
    [0.5, 0.95],
    [0.05, 0.5],
  ],
  pentagon: [
    [0.5, 0.06],
    [0.94, 0.38],
    [0.77, 0.91],
    [0.23, 0.91],
    [0.06, 0.38],
  ],
  hexagon: [
    [0.27, 0.08],
    [0.73, 0.08],
    [0.96, 0.5],
    [0.73, 0.92],
    [0.27, 0.92],
    [0.04, 0.5],
  ],
  star: [
    [0.5, 0.05],
    [0.63, 0.35],
    [0.95, 0.38],
    [0.71, 0.59],
    [0.78, 0.91],
    [0.5, 0.74],
    [0.22, 0.91],
    [0.29, 0.59],
    [0.05, 0.38],
    [0.37, 0.35],
  ],
  burst: [
    [0.5, 0.04],
    [0.61, 0.39],
    [0.96, 0.5],
    [0.61, 0.61],
    [0.5, 0.96],
    [0.39, 0.61],
    [0.04, 0.5],
    [0.39, 0.39],
  ],
  ribbon: [
    [0.14, 0.06],
    [0.86, 0.06],
    [0.86, 0.94],
    [0.5, 0.74],
    [0.14, 0.94],
  ],
  'arrow-right': [
    [0.06, 0.34],
    [0.56, 0.34],
    [0.56, 0.14],
    [0.95, 0.5],
    [0.56, 0.86],
    [0.56, 0.66],
    [0.06, 0.66],
  ],
};

export const HEART_SVG_PATH =
  'M50 88 C20 65 5 42 12 24 C19 8 39 8 50 24 C61 8 81 8 88 24 C95 42 80 65 50 88 Z';

export const SPEECH_SVG_PATH =
  'M 17 8 H 83 Q 95 8 95 20 V 62 Q 95 74 83 74 H 40 L 14 94 L 24 74 H 17 Q 5 74 5 62 V 20 Q 5 8 17 8 Z';

export function getSvgPolygonPoints(kind: ShapeKind): string | null {
  const pts = POLYGON_SHAPES[kind];
  if (!pts) return null;
  return pts.map(([px, py]) => `${Math.round(px * 1000) / 10},${Math.round(py * 1000) / 10}`).join(' ');
}
