import React from 'react';
import { Layer, ProjectState } from '../../types/scrl';
import { Layers, Eye, EyeOff, Lock, Unlock, Trash2, ArrowUp, ArrowDown, Copy } from 'lucide-react';

interface LayersPanelProps {
  project: ProjectState;
  onSelectLayer: (layerId: string | null) => void;
  onUpdateLayer: (layerId: string, updates: Partial<Layer>) => void;
  onDeleteLayer: (layerId: string) => void;
  onDuplicateLayer: (layerId: string) => void;
  onReorderLayer: (layerId: string, direction: 'up' | 'down') => void;
}

export const LayersPanel: React.FC<LayersPanelProps> = ({
  project,
  onSelectLayer,
  onUpdateLayer,
  onDeleteLayer,
  onDuplicateLayer,
  onReorderLayer,
}) => {
  // Sort layers by zIndex descending (top layers first)
  const sortedLayers = [...project.layers].sort((a, b) => b.zIndex - a.zIndex);

  return (
    <div className="flex flex-col space-y-4 p-4 pb-10">
      <div className="shrink-0">
        <div className="flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-scrl-primary" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Layers Hierarchy</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Order, lock, and manage elements spanning your canvas.
        </p>
      </div>

      {project.layers.length === 0 ? (
        <div className="p-6 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-800 text-center my-auto">
          <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">No layers on canvas</p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500 mt-1">
            Add photos, text, or shapes from the left toolbar.
          </p>
        </div>
      ) : (
        <div className="space-y-1.5">
          {sortedLayers.map((layer, index) => {
            const isSelected = layer.id === project.selectedLayerId;

            return (
              <div
                key={layer.id}
                onClick={() => onSelectLayer(layer.id)}
                className={`p-2.5 rounded-2xl border transition-all cursor-pointer flex items-center justify-between gap-2 ${
                  isSelected
                    ? 'border-scrl-primary bg-scrl-light/50 dark:bg-scrl-dark/30 shadow-sm'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 bg-white dark:bg-slate-800/40'
                }`}
              >
                {/* Layer icon & name */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-7 h-7 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-xs font-bold text-slate-500 dark:text-slate-400 shrink-0">
                    {layer.type === 'image' ? '🖼️' : layer.type === 'text' ? '🔤' : '🔷'}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate">{layer.name}</p>
                    <p className="text-[10px] text-slate-400 dark:text-slate-500 capitalize">{layer.type}</p>
                  </div>
                </div>

                {/* Layer controls */}
                <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                  {/* Reorder Up */}
                  <button
                    disabled={index === 0}
                    onClick={() => onReorderLayer(layer.id, 'up')}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                    title="Bring Forward"
                  >
                    <ArrowUp className="w-3.5 h-3.5" />
                  </button>

                  {/* Reorder Down */}
                  <button
                    disabled={index === sortedLayers.length - 1}
                    onClick={() => onReorderLayer(layer.id, 'down')}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 disabled:opacity-30"
                    title="Send Backward"
                  >
                    <ArrowDown className="w-3.5 h-3.5" />
                  </button>

                  {/* Visibility */}
                  <button
                    onClick={() => onUpdateLayer(layer.id, { visible: !layer.visible })}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    title={layer.visible ? 'Hide Layer' : 'Show Layer'}
                  >
                    {layer.visible ? (
                      <Eye className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                    ) : (
                      <EyeOff className="w-3.5 h-3.5 text-slate-300 dark:text-slate-600" />
                    )}
                  </button>

                  {/* Lock */}
                  <button
                    onClick={() => onUpdateLayer(layer.id, { locked: !layer.locked })}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    title={layer.locked ? 'Unlock Layer' : 'Lock Layer'}
                  >
                    {layer.locked ? (
                      <Lock className="w-3.5 h-3.5 text-amber-500" />
                    ) : (
                      <Unlock className="w-3.5 h-3.5 text-slate-400" />
                    )}
                  </button>

                  {/* Duplicate */}
                  <button
                    onClick={() => onDuplicateLayer(layer.id)}
                    className="p-1 hover:bg-slate-100 dark:hover:bg-slate-700 rounded-lg text-slate-400 hover:text-scrl-primary dark:hover:text-scrl-accent"
                    title="Duplicate Layer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  {/* Delete */}
                  <button
                    onClick={() => onDeleteLayer(layer.id)}
                    className="p-1 hover:bg-rose-50 dark:hover:bg-rose-950/40 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 rounded-lg"
                    title="Delete Layer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
