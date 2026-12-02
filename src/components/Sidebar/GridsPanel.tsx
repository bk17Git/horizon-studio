import React, { useState, useEffect } from 'react';
import { GRIDS_MANIFEST, GridTemplateAsset } from '../../data/assetsManifest';
import { ProjectState } from '../../types/scrl';
import { resolveScrlGridRects, ComputedGridRect } from '../../utils/gridLoader';
import { LayoutGrid } from 'lucide-react';

interface GridsPanelProps {
  project: ProjectState;
  onApplyGrid: (grid: GridTemplateAsset) => void;
}

const previewRectsCache = new Map<string, ComputedGridRect[]>();

export const GridsPanel: React.FC<GridsPanelProps> = ({ onApplyGrid }) => {
  const [slotFilter, setSlotFilter] = useState<number | 'all'>('all');
  const [previewsReady, setPreviewsReady] = useState(0);

  // Preload proportional miniature layouts from real SCRL grid JSONs for crisp visual thumbnails
  useEffect(() => {
    let active = true;
    const pending = GRIDS_MANIFEST.filter((g) => !previewRectsCache.has(g.id));
    if (pending.length === 0) return;

    Promise.all(
      pending.map(async (grid) => {
        try {
          const res = await fetch(grid.file);
          if (!res.ok) return;
          const json = await res.json();
          previewRectsCache.set(grid.id, resolveScrlGridRects(json, 1080, 1350, 0));
        } catch {
          // Ignore individual JSON errors cleanly
        }
      })
    ).then(() => {
      if (active) setPreviewsReady((v) => v + 1);
    });

    return () => {
      active = false;
    };
  }, []);

  const filteredGrids =
    slotFilter === 'all'
      ? GRIDS_MANIFEST
      : GRIDS_MANIFEST.filter((g) => g.slotCount === slotFilter);

  return (
    <div className="flex flex-col space-y-4 p-4 pb-10">
      <div className="shrink-0">
        <div className="flex items-center gap-1.5">
          <LayoutGrid className="w-4 h-4 text-scrl-primary" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Collage Grids</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Tap a layout to insert photo slots, then tap any slot to Replace or Crop.
        </p>
      </div>

      {/* Filter by slot count (shrink-0 prevents flex compression on mobile touchsheets) */}
      <div className="flex flex-nowrap gap-1.5 overflow-x-auto pb-1 scrollbar-none shrink-0 touch-pan-x">
        {(['all', 2, 3, 4, 5, 6, 9] as const).map((count) => (
          <button
            key={String(count)}
            onClick={() => setSlotFilter(count)}
            className={`px-3.5 py-1.5 min-h-[34px] rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-colors active:scale-95 ${
              slotFilter === count
                ? 'bg-scrl-primary text-white shadow-sm'
                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {count === 'all' ? 'All' : `${count} Slots`}
          </button>
        ))}
      </div>

      {/* Grid Templates List (touch-friendly spacing & proportional SVG diagrams) */}
      <div className="grid grid-cols-2 gap-3 shrink-0" data-previews={previewsReady}>
        {filteredGrids.map((grid) => {
          const rects = previewRectsCache.get(grid.id);

          return (
            <button
              key={grid.id}
              onClick={() => onApplyGrid(grid)}
              className="p-3 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-scrl-primary active:border-scrl-primary dark:hover:border-scrl-accent bg-white dark:bg-slate-800/50 active:scale-[0.97] transition-all text-left group shadow-sm flex flex-col justify-between"
            >
              {/* True Miniature Layout Diagram */}
              <div className="w-full h-24 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-100 dark:border-slate-700 p-2 flex items-center justify-center mb-2.5 group-hover:border-scrl-primary/40 transition-colors">
                {rects && rects.length > 0 ? (
                  <svg viewBox="0 0 1080 1350" className="h-full w-auto drop-shadow-xs">
                    <rect
                      x="8"
                      y="8"
                      width="1064"
                      height="1334"
                      rx="60"
                      className="fill-white dark:fill-slate-800 stroke-slate-200 dark:stroke-slate-700"
                      strokeWidth="16"
                    />
                    {rects.map((r, i) => (
                      <rect
                        key={i}
                        x={r.x}
                        y={r.y}
                        width={r.width}
                        height={r.height}
                        rx={Math.max(28, r.borderRadius)}
                        className="fill-scrl-primary/25 stroke-scrl-primary/70 dark:fill-scrl-accent/25 dark:stroke-scrl-accent/70"
                        strokeWidth="14"
                      />
                    ))}
                  </svg>
                ) : (
                  <div className="w-12 h-14 border border-slate-300 dark:border-slate-600 rounded flex flex-wrap gap-1 p-1 items-center justify-center">
                    {Array.from({ length: Math.min(grid.slotCount, 9) }).map((_, i) => (
                      <div
                        key={i}
                        className="flex-1 min-w-[30%] min-h-[30%] bg-slate-200 dark:bg-slate-600 rounded-sm"
                      />
                    ))}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <span className="text-xs font-bold text-slate-800 dark:text-slate-200 block truncate group-hover:text-scrl-primary dark:group-hover:text-scrl-accent transition-colors">
                  {grid.name}
                </span>
                <div className="flex items-center justify-between mt-1 text-[10px] text-slate-400 dark:text-slate-500">
                  <span>{grid.slotCount} Photos</span>
                  <span className="font-semibold text-scrl-primary dark:text-scrl-accent">{grid.category}</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
