import React from 'react';
import { ArrowRight, Image as ImageIcon, Layers } from 'lucide-react';
import { TemplateCatalogItem } from '../../data/templatePresets';

interface TemplateCardProps {
  template: TemplateCatalogItem;
  onSelect: (template: TemplateCatalogItem) => void;
  className?: string;
}

export const TemplateCard: React.FC<TemplateCardProps> = ({
  template: tmpl,
  onSelect,
  className = '',
}) => {
  return (
    <button
      type="button"
      data-template-id={tmpl.id}
      data-template-mode={tmpl.mode}
      onClick={() => onSelect(tmpl)}
      className={`group text-left rounded-[1.75rem] border overflow-hidden flex flex-col justify-between transition-all duration-300 shadow-morfy hover:shadow-xl hover:-translate-y-1 active:scale-[0.99] border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#171324] hover:border-[#f47ca4]/60 ${className}`}
    >
      <div className="relative h-48 w-full overflow-hidden bg-[#f4eff7] dark:bg-[#221b35]">
        <img
          src={tmpl.preview}
          alt={tmpl.name}
          loading="lazy"
          className="horizon-ken-burns w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-[#1f1b2e]/75 via-[#1f1b2e]/15 to-transparent" />

        <div className="absolute top-3 left-3 flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold bg-white/88 backdrop-blur-md text-[#1f1e24] shadow-sm">
            {tmpl.mode === 'single' ? (
              <>
                <ImageIcon className="w-3 h-3 text-[#f47ca4]" />
                Single Photo
              </>
            ) : (
              <>
                <Layers className="w-3 h-3 text-[#8c6de8]" />
                {tmpl.slides} Slides · {tmpl.ratio}
              </>
            )}
          </span>
        </div>

        <div className="absolute top-3 right-3 flex items-center gap-1">
          <span
            className="w-4 h-4 rounded-full border border-white/80 shadow-sm transition-transform duration-300 group-hover:scale-110"
            style={{ backgroundColor: tmpl.bg }}
          />
          <span
            className="w-4 h-4 rounded-full border border-white/80 shadow-sm transition-transform duration-300 delay-75 group-hover:scale-110"
            style={{ backgroundColor: tmpl.accentColor }}
          />
        </div>

        <div className="absolute bottom-3 left-3.5 right-3.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-white/85">
            {tmpl.category}
          </span>
          <h3 className="text-base font-extrabold text-white leading-snug">
            {tmpl.name}
          </h3>
        </div>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <p className="text-xs leading-relaxed line-clamp-2 text-[#777382] dark:text-[#a9a2bc]">
          {tmpl.description}
        </p>
        <div className="flex items-center justify-between gap-2 pt-1">
          <div className="flex flex-wrap gap-1">
            {tmpl.tags.slice(0, 2).map((tag) => (
              <span
                key={tag}
                className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#fdeaf1] dark:bg-[#f47ca4]/15 text-[#e86390] dark:text-[#f8a3bf]"
              >
                {tag}
              </span>
            ))}
          </div>
          <span className="inline-flex items-center gap-1 text-xs font-extrabold group-hover:translate-x-1 transition-transform duration-300 text-[#f47ca4]">
            Use
            <ArrowRight className="w-3.5 h-3.5 horizon-arrow-nudge" />
          </span>
        </div>
      </div>
    </button>
  );
};
