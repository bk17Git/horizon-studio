import React, { useMemo, useState } from 'react';
import { LayoutTemplate, Layers, Image as ImageIcon, ArrowRight } from 'lucide-react';
import {
  TEMPLATES_CATALOG,
  TemplateCategory,
  TemplateCatalogItem,
} from '../../data/templatePresets';

interface TemplatesPanelProps {
  onApplyTemplate?: (templateId: string) => void;
  activeSlideCount?: number;
}

type ModeFilter = 'all' | 'carousel' | 'single';

const CATEGORIES: ('All' | TemplateCategory)[] = [
  'All',
  'Couples',
  'Coquette',
  'Photo Dump',
  'Digicam',
  'Editorial',
  'Lifestyle',
  'Travel',
  'Minimal',
];

export const TemplatesPanel: React.FC<TemplatesPanelProps> = ({
  onApplyTemplate,
  activeSlideCount,
}) => {
  const [modeFilter, setModeFilter] = useState<ModeFilter>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | TemplateCategory>('All');

  const filteredTemplates = useMemo(() => {
    return TEMPLATES_CATALOG.filter((item) => {
      if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [modeFilter, categoryFilter]);

  return (
    <div className="flex flex-col space-y-3 p-4 pb-12">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-extrabold text-[#1f1e24] dark:text-white flex items-center gap-1.5">
            <LayoutTemplate className="w-4 h-4 text-[#f47ca4]" />
            Creator Templates
          </h3>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5 leading-snug">
            Tap a layout to load it onto your canvas. Swap photos anytime or Undo.
          </p>
        </div>
        {typeof activeSlideCount === 'number' && (
          <span className="shrink-0 px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
            {activeSlideCount === 0 ? '0 Slides' : `${activeSlideCount} Slides`}
          </span>
        )}
      </div>

      {/* Mode Switcher: All / Carousels / Single Photo */}
      <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200/70 dark:border-slate-700/70">
        {(
          [
            { id: 'all', label: `All (${TEMPLATES_CATALOG.length})` },
            { id: 'carousel', label: 'Carousels' },
            { id: 'single', label: 'Single Photo' },
          ] as { id: ModeFilter; label: string }[]
        ).map((tab) => {
          const active = modeFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setModeFilter(tab.id)}
              className={`min-h-[34px] px-2 rounded-lg text-[11px] font-bold transition-all whitespace-nowrap ${
                active
                  ? 'bg-white dark:bg-[#171324] text-[#e05688] dark:text-[#f9a6c3] shadow-sm'
                  : 'text-[#777382] dark:text-[#a69fb8] hover:text-[#1f1e24] dark:hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-1.5 overflow-x-auto overscroll-x-contain touch-pan-x pb-1 no-scrollbar">
        {CATEGORIES.map((cat) => {
          const active = categoryFilter === cat;
          return (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`min-h-[34px] px-3 rounded-full text-[11px] font-bold whitespace-nowrap shrink-0 border transition-all ${
                active
                  ? 'bg-[#f47ca4] text-white border-[#f47ca4] shadow-sm'
                  : 'bg-white dark:bg-[#171324] text-[#5c5868] dark:text-[#c9c3d8] border-[#ece8f1] dark:border-[#2a233d] hover:border-[#f47ca4]/50'
              }`}
            >
              {cat}
            </button>
          );
        })}
      </div>

      {/* Templates List */}
      <div className="grid grid-cols-1 gap-3 pt-1">
        {filteredTemplates.map((tmpl: TemplateCatalogItem) => (
          <button
            key={tmpl.id}
            type="button"
            data-template-card={tmpl.id}
            data-template-mode={tmpl.mode}
            onClick={() => onApplyTemplate?.(tmpl.id)}
            className="group text-left rounded-[1.25rem] border border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#171324] hover:border-[#f47ca4] dark:hover:border-[#f47ca4] overflow-hidden shadow-morfy transition-all"
          >
            <div className="relative h-28 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
              <img
                src={tmpl.preview}
                alt={tmpl.name}
                loading="lazy"
                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <div
                className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent"
              />
              <div className="absolute top-2 left-2 flex items-center gap-1.5">
                <span
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold backdrop-blur-md bg-black/55 text-white border border-white/15"
                >
                  {tmpl.mode === 'single' ? (
                    <>
                      <ImageIcon className="w-2.5 h-2.5 text-sky-300" />
                      Single Photo · 0 Slides
                    </>
                  ) : (
                    <>
                      <Layers className="w-2.5 h-2.5 text-sky-300" />
                      {tmpl.slides} Slides · {tmpl.ratio}
                    </>
                  )}
                </span>
              </div>
              <div className="absolute top-2 right-2 flex items-center gap-1">
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/60 shadow-sm"
                  style={{ backgroundColor: tmpl.bg }}
                  title={`Background ${tmpl.bg}`}
                />
                <span
                  className="w-3.5 h-3.5 rounded-full border border-white/60 shadow-sm"
                  style={{ backgroundColor: tmpl.accentColor }}
                  title={`Accent ${tmpl.accentColor}`}
                />
              </div>
              <div className="absolute bottom-2 left-2.5 right-2.5 flex items-end justify-between gap-2">
                <div>
                  <span className="text-[10px] uppercase tracking-wider font-bold text-white/80">
                    {tmpl.category}
                  </span>
                  <h4 className="text-sm font-extrabold text-white leading-tight">
                    {tmpl.name}
                  </h4>
                </div>
                <span className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-white text-[#1f1e24] text-[10px] font-extrabold shadow group-hover:bg-[#f47ca4] group-hover:text-white transition-colors">
                  Use
                  <ArrowRight className="w-3 h-3" />
                </span>
              </div>
            </div>

            <div className="p-2.5 flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-600 dark:text-slate-300 line-clamp-2 leading-snug">
                {tmpl.description}
              </p>
            </div>
          </button>
        ))}

        {filteredTemplates.length === 0 && (
          <div className="p-6 text-center rounded-2xl border border-dashed border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            No templates match those filters.
          </div>
        )}
      </div>
    </div>
  );
};
