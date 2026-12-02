import React from 'react';
import { Layer, ShapeKind, ShapeLayer } from '../../types/scrl';
import { SHAPE_CATALOG } from '../../utils/shapes';
import { ShapeGraphic } from '../Canvas/ShapeGraphic';
import { Palette, Ban } from 'lucide-react';

interface ShapesPanelProps {
  selectedLayer: Layer | null;
  onAddShape: (kind: ShapeKind, preset?: Partial<ShapeLayer>) => void;
  onUpdateLayer: (layerId: string, updates: Partial<Layer>, commit?: boolean) => void;
  onCommit?: () => void;
}

const QUICK_COLORS = [
  '#0492c2',
  '#0f172a',
  '#ffffff',
  '#f43f5e',
  '#f59e0b',
  '#10b981',
  '#8b5cf6',
  '#ec4899',
  '#e2e8f0',
];

export const ShapesPanel: React.FC<ShapesPanelProps> = ({
  selectedLayer,
  onAddShape,
  onUpdateLayer,
  onCommit,
}) => {
  const activeShape = selectedLayer?.type === 'shape' ? (selectedLayer as ShapeLayer) : null;

  return (
    <div className="flex flex-col space-y-5 p-4 pb-10">
      <div className="shrink-0">
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Shapes &amp; Stickers</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Add geometric shapes, callouts, swipe arrows, badges, and stickers.
        </p>
      </div>

      {/* Add Shape Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-2 gap-2.5">
        {SHAPE_CATALOG.map((item) => {
          const thumbFill =
            item.preset.fill === '#ffffff' ? '#cbd5e1' : item.preset.fill || '#0492c2';
          return (
            <button
              key={item.kind}
              data-shape-kind={item.kind}
              onClick={() => onAddShape(item.kind, item.preset)}
              className="flex flex-col items-center justify-center gap-2 p-3 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/50 hover:border-scrl-primary hover:bg-scrl-light/30 dark:hover:bg-scrl-dark/30 transition-all group active:scale-95"
            >
              <div className="w-10 h-10 rounded-xl bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center p-2 group-hover:scale-110 transition-transform">
                <ShapeGraphic
                  shapeKind={item.kind}
                  fill={thumbFill}
                  stroke={item.preset.stroke || 'transparent'}
                  strokeWidth={item.kind === 'speech' ? 3 : 0}
                  thumbnail
                />
              </div>
              <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 text-center leading-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>

      {/* Edit Selected Shape */}
      {activeShape ? (
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-scrl-primary" />
            <span className="text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300">
              Style Selected Shape
            </span>
          </div>

          {/* Fill Color (including No Fill / Outline Only) */}
          <div>
            <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-2">
              Fill Color
            </label>
            <div className="flex items-center gap-2 flex-wrap">
              {activeShape.shapeKind !== 'line' && (
                <button
                  onClick={() => {
                    onUpdateLayer(activeShape.id, {
                      fill: 'transparent',
                      stroke:
                        !activeShape.stroke || activeShape.stroke === 'transparent'
                          ? '#0492c2'
                          : activeShape.stroke,
                      strokeWidth: Math.max(4, activeShape.strokeWidth || 0),
                    });
                  }}
                  title="Outline Only (Transparent Fill)"
                  aria-label="No Fill"
                  className={`w-6 h-6 rounded-full border border-slate-300 dark:border-slate-600 flex items-center justify-center bg-white dark:bg-slate-800 text-rose-500 transition-transform ${
                    activeShape.fill === 'transparent'
                      ? 'scale-125 ring-2 ring-scrl-primary ring-offset-1'
                      : ''
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                </button>
              )}
              {QUICK_COLORS.map((col) => (
                <button
                  key={col}
                  onClick={() => onUpdateLayer(activeShape.id, { fill: col })}
                  className={`w-6 h-6 rounded-full border border-slate-300 dark:border-slate-600 transition-transform ${
                    activeShape.fill === col ? 'scale-125 ring-2 ring-scrl-primary ring-offset-1' : ''
                  }`}
                  style={{ backgroundColor: col }}
                />
              ))}
              <input
                type="color"
                value={
                  activeShape.fill && activeShape.fill !== 'transparent' ? activeShape.fill : '#0492c2'
                }
                onChange={(e) => onUpdateLayer(activeShape.id, { fill: e.target.value })}
                className="w-6 h-6 rounded-full border border-slate-300 dark:border-slate-600 cursor-pointer p-0"
              />
            </div>
          </div>

          {/* Corner Radius (for rectangle) */}
          {activeShape.shapeKind === 'rectangle' && (
            <div>
              <div className="flex justify-between text-xs mb-1">
                <span className="font-semibold text-slate-600 dark:text-slate-400">Corner Radius</span>
                <span className="font-mono text-scrl-primary font-bold">{activeShape.borderRadius || 0}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={120}
                value={activeShape.borderRadius || 0}
                onChange={(e) => onUpdateLayer(activeShape.id, { borderRadius: Number(e.target.value) }, false)}
                onPointerUp={() => onCommit?.()}
                onTouchEnd={() => onCommit?.()}
                className="w-full cursor-pointer"
              />
            </div>
          )}

          {/* Stroke Width / Line Thickness */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold text-slate-600 dark:text-slate-400">
                {activeShape.shapeKind === 'line' ? 'Line Thickness' : 'Border Width'}
              </span>
              <span className="font-mono text-scrl-primary font-bold">{activeShape.strokeWidth || 0}px</span>
            </div>
            <input
              type="range"
              min={activeShape.shapeKind === 'line' ? 2 : 0}
              max={24}
              value={activeShape.strokeWidth || 0}
              onChange={(e) => {
                const nextWidth = Number(e.target.value);
                onUpdateLayer(
                  activeShape.id,
                  {
                    strokeWidth: nextWidth,
                    stroke:
                      nextWidth > 0 && (!activeShape.stroke || activeShape.stroke === 'transparent')
                        ? '#0f172a'
                        : activeShape.stroke,
                  },
                  false
                );
              }}
              onPointerUp={() => onCommit?.()}
              onTouchEnd={() => onCommit?.()}
              className="w-full cursor-pointer"
            />
          </div>

          {/* Solid vs Dashed Line/Border Style */}
          {(activeShape.shapeKind === 'line' || (activeShape.strokeWidth || 0) > 0) && (
            <div className="grid grid-cols-2 gap-2">
              {(['solid', 'dashed'] as const).map((style) => (
                <button
                  key={style}
                  onClick={() => onUpdateLayer(activeShape.id, { strokeStyle: style })}
                  className={`py-1.5 rounded-xl text-xs font-bold capitalize border transition-all ${
                    (activeShape.strokeStyle || 'solid') === style
                      ? 'border-scrl-primary bg-scrl-light dark:bg-scrl-dark/40 text-scrl-primary dark:text-scrl-accent'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {style} Stroke
                </button>
              ))}
            </div>
          )}

          {/* Border Color */}
          {activeShape.shapeKind !== 'line' && (activeShape.strokeWidth || 0) > 0 && (
            <div>
              <label className="text-xs font-semibold text-slate-600 dark:text-slate-400 block mb-2">
                Border Color
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {QUICK_COLORS.slice(0, 6).map((col) => (
                  <button
                    key={col}
                    onClick={() => onUpdateLayer(activeShape.id, { stroke: col })}
                    className={`w-6 h-6 rounded-full border border-slate-300 dark:border-slate-600 ${
                      activeShape.stroke === col ? 'ring-2 ring-scrl-primary ring-offset-1' : ''
                    }`}
                    style={{ backgroundColor: col }}
                  />
                ))}
                <input
                  type="color"
                  value={activeShape.stroke === 'transparent' ? '#ffffff' : activeShape.stroke || '#ffffff'}
                  onChange={(e) => onUpdateLayer(activeShape.id, { stroke: e.target.value })}
                  className="w-6 h-6 rounded-full border border-slate-300 dark:border-slate-600 cursor-pointer p-0"
                />
              </div>
            </div>
          )}

          {/* Opacity */}
          <div>
            <div className="flex justify-between text-xs mb-1">
              <span className="font-semibold text-slate-600 dark:text-slate-400">Shape Opacity</span>
              <span className="font-mono text-scrl-primary font-bold">
                {Math.round((activeShape.opacity ?? 1) * 100)}%
              </span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={Math.round((activeShape.opacity ?? 1) * 100)}
              onChange={(e) => onUpdateLayer(activeShape.id, { opacity: Number(e.target.value) / 100 }, false)}
              onPointerUp={() => onCommit?.()}
              onTouchEnd={() => onCommit?.()}
              className="w-full cursor-pointer"
            />
          </div>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200/70 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 text-center">
          Tap any shape above to drop it onto the canvas, or select an existing shape to customize its fill, outline, and opacity.
        </div>
      )}
    </div>
  );
};
