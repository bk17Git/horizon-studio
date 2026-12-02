import React from 'react';
import { BlendModeType, ImageLayer, Layer } from '../../types/scrl';
import { Frame, Square, Circle, Layers } from 'lucide-react';

interface FramesPanelProps {
  selectedLayer: Layer | null;
  onUpdateLayer: (layerId: string, updates: Partial<ImageLayer>, commit?: boolean) => void;
  onCommit?: () => void;
}

export const FramesPanel: React.FC<FramesPanelProps> = ({
  selectedLayer,
  onUpdateLayer,
  onCommit,
}) => {
  const isImageSelected = selectedLayer?.type === 'image';
  const imgLayer = isImageSelected ? (selectedLayer as ImageLayer) : null;

  return (
    <div className="flex flex-col space-y-4 p-4 pb-10">
      <div className="shrink-0">
        <div className="flex items-center gap-1.5">
          <Frame className="w-4 h-4 text-scrl-primary" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Frames & Borders</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Polaroid cards, editorial borders, and rounded corners.
        </p>
      </div>

      {!isImageSelected ? (
        <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-center my-auto">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-300">Select a photo on the canvas</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Click on any photo to turn it into a Polaroid or customize borders.
          </p>
        </div>
      ) : (
        <div className="space-y-4 pt-1">
          {/* Polaroid Mode Toggle */}
          <div className="p-3.5 bg-scrl-light/40 dark:bg-scrl-dark/20 rounded-2xl border border-scrl-primary/20 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-200">Polaroid Instant Print</span>
              <button
                onClick={() =>
                  onUpdateLayer(imgLayer!.id, {
                    isPolaroid: !imgLayer!.isPolaroid,
                    shadowBlur: !imgLayer!.isPolaroid ? 16 : imgLayer!.shadowBlur,
                  })
                }
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                  imgLayer!.isPolaroid ? 'bg-scrl-primary' : 'bg-slate-300 dark:bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    imgLayer!.isPolaroid ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {imgLayer!.isPolaroid && (
              <div className="pt-2">
                <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                  Polaroid Caption
                </label>
                <input
                  type="text"
                  placeholder="e.g. Summer Memories '26"
                  value={imgLayer!.polaroidCaption || ''}
                  onChange={(e) => onUpdateLayer(imgLayer!.id, { polaroidCaption: e.target.value })}
                  className="w-full p-2 text-xs bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl outline-none focus:border-scrl-primary"
                />
              </div>
            )}
          </div>

          {!imgLayer!.isPolaroid && (
            <>
              {/* Corner Radius */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>Corner Radius</span>
                  <span className="text-scrl-primary dark:text-scrl-accent font-bold">{imgLayer!.borderRadius || 0}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="100"
                  value={imgLayer!.borderRadius || 0}
                  onChange={(e) => onUpdateLayer(imgLayer!.id, { borderRadius: Number(e.target.value) }, false)}
                  onPointerUp={() => onCommit?.()}
                  onTouchEnd={() => onCommit?.()}
                  className="w-full cursor-pointer"
                />
              </div>

              {/* Border Width */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>Border Thickness</span>
                  <span className="text-scrl-primary dark:text-scrl-accent font-bold">{imgLayer!.borderWidth || 0}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="30"
                  value={imgLayer!.borderWidth || 0}
                  onChange={(e) => onUpdateLayer(imgLayer!.id, { borderWidth: Number(e.target.value) }, false)}
                  onPointerUp={() => onCommit?.()}
                  onTouchEnd={() => onCommit?.()}
                  className="w-full cursor-pointer"
                />
              </div>

              {/* Border Style & Color */}
              {imgLayer!.borderWidth > 0 && (
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                      Border Style
                    </label>
                    <select
                      value={imgLayer!.borderStyle || 'solid'}
                      onChange={(e) =>
                        onUpdateLayer(imgLayer!.id, {
                          borderStyle: e.target.value as 'solid' | 'dashed' | 'dotted',
                        })
                      }
                      className="w-full p-2 text-xs bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-xl outline-none"
                    >
                      <option value="solid">Solid Line</option>
                      <option value="dashed">Dashed</option>
                      <option value="dotted">Dotted</option>
                    </select>
                  </div>
                  <div>
                    <label className="text-[11px] font-semibold text-slate-600 dark:text-slate-400 block mb-1">
                      Border Color
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={imgLayer!.borderColor || '#ffffff'}
                        onChange={(e) => onUpdateLayer(imgLayer!.id, { borderColor: e.target.value })}
                        className="w-8 h-8 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer p-0"
                      />
                      <span className="text-xs font-mono uppercase text-slate-500 dark:text-slate-400">
                        {imgLayer!.borderColor || '#ffffff'}
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* Drop Shadow */}
              <div className="space-y-1 pt-2">
                <div className="flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-300">
                  <span>Drop Shadow Elevation</span>
                  <span className="text-scrl-primary dark:text-scrl-accent font-bold">{imgLayer!.shadowBlur || 0}px</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="50"
                  value={imgLayer!.shadowBlur || 0}
                  onChange={(e) => onUpdateLayer(imgLayer!.id, { shadowBlur: Number(e.target.value) }, false)}
                  onPointerUp={() => onCommit?.()}
                  onTouchEnd={() => onCommit?.()}
                  className="w-full cursor-pointer"
                />
              </div>
            </>
          )}

          {/* Blend Modes (Double Exposure / Editorial Effects) */}
          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700 dark:text-slate-300">
              <Layers className="w-3.5 h-3.5 text-scrl-primary" />
              <span>Blend Mode</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {(['normal', 'multiply', 'screen', 'overlay', 'soft-light'] as BlendModeType[]).map((mode) => (
                <button
                  key={mode}
                  onClick={() => onUpdateLayer(imgLayer!.id, { blendMode: mode })}
                  className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold capitalize border transition-all ${
                    (imgLayer!.blendMode || 'normal') === mode
                      ? 'border-scrl-primary bg-scrl-light dark:bg-scrl-dark/40 text-scrl-primary dark:text-scrl-accent'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {mode}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
