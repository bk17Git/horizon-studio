import React from 'react';
import { ArrowRight, Image as ImageIcon, Layers } from 'lucide-react';
import { TemplateCatalogItem } from '../../data/templatePresets';

interface TemplateCardProps {
  template: TemplateCatalogItem;
  onSelect: (template: TemplateCatalogItem) => void;
  isDoomsday?: boolean;
  className?: string;
}

export const TemplateCard: React.FC<TemplateCardProps> = ({
  template: tmpl,
  onSelect,
  isDoomsday = false,
  className = '',
}) => {
  return (
    <button
      type="button"
      data-template-id={tmpl.id}
      data-template-mode={tmpl.mode}
      onClick={() => onSelect(tmpl)}
      className={`group text-left rounded-3xl border overflow-hidden flex flex-col justify-between transition-all duration-300 shadow-sm hover:shadow-xl hover:-translate-y-1 active:scale-[0.99] ${
        isDoomsday
          ? 'border-[#585855]/45 bg-[#090d0a] hover:border-[#4ade80]'
          : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#0492c2]'
      } ${className}`}
    >
      <div className="relative h-48 w-full overflow-hidden bg-slate-100 dark:bg-slate-800">
        <img
          src={tmpl.preview}
          alt={tmpl.name}
          loading="lazy"
          className="horizon-ken-burns w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-black/60 backdrop-blur-md text-white border border-white/15">
            {tmpl.mode === 'single' ? (
              <>
                <ImageIcon className="w-3 h-3 text-sky-300" />
                Single Photo · 0 Slides
              </>
            ) : (
              <>
                <Layers className="w-3 h-3 text-sky-300" />
                {tmpl.slides} Slides · {tmpl.ratio}
              </>
            )}
          </span>
        </div>

        <div className="absolute top-3 right-3 flex items-center gap-1">
          <span
            className="w-4 h-4 rounded-full border border-white/70 shadow-sm transition-transform duration-300 group-hover:scale-110"
            style={{ backgroundColor: tmpl.bg }}
          />
          <span
            className="w-4 h-4 rounded-full border border-white/70 shadow-sm transition-transform duration-300 delay-75 group-hover:scale-110"
            style={{ backgroundColor: tmpl.accentColor }}
          />
        </div>

        <div className="absolute bottom-3 left-3.5 right-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
            {tmpl.category}
          </span>
          <h3 className="text-base font-extrabold text-white leading-snug">
            {tmpl.name}
          </h3>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <p
          className={`text-xs leading-relaxed line-clamp-2 ${
            isDoomsday ? 'text-[#9ca39b]' : 'text-slate-600 dark:text-slate-300'
          }`}
        >
          {tmpl.description}
        </p>
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1">
            {tmpl.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  isDoomsday
                    ? 'bg-[#152416] text-[#9ca39b]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tag}
              </span>
            ))}
          </div>
          <span
            className={`inline-flex items-center gap-1 text-xs font-extrabold group-hover:translate-x-1 transition-transform duration-300 ${
              isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'
            }`}
          >
            Use
            <ArrowRight className="w-3.5 h-3.5 horizon-arrow-nudge" />
          </span>
        </div>
      </div>
    </button>
  );
};
