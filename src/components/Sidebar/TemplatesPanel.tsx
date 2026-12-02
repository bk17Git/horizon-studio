import React from 'react';
import { LayoutTemplate, Clock, Sparkles } from 'lucide-react';

export const TemplatesPanel: React.FC = () => {
  return (
    <div className="flex flex-col space-y-4 p-4 pb-10">
      <div className="shrink-0">
        <div className="flex items-center gap-1.5">
          <LayoutTemplate className="w-4 h-4 text-scrl-primary" />
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">Templates</h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
          Designer carousel layouts & curated collections.
        </p>
      </div>

      <div className="p-6 rounded-2xl bg-gradient-to-br from-slate-50 to-sky-50/70 dark:from-slate-800/60 dark:to-slate-900 border border-slate-200 dark:border-slate-700/80 text-center space-y-3 shrink-0">
        <div className="w-12 h-12 rounded-2xl bg-scrl-primary/10 text-scrl-primary dark:text-scrl-accent flex items-center justify-center mx-auto">
          <Clock className="w-6 h-6" />
        </div>
        <div>
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-scrl-primary/10 text-scrl-primary dark:text-scrl-accent text-[10px] font-extrabold uppercase tracking-wider mb-1.5">
            <Sparkles className="w-3 h-3" /> In Progress
          </span>
          <h4 className="text-sm font-extrabold text-slate-900 dark:text-white">
            Templates coming soon
          </h4>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
            We&apos;re rebuilding curated templates from the ground up so every slide, grid, and filter stays bug-free. Build your own carousel right now with <strong>Photos</strong>, <strong>Grids</strong>, <strong>Filters</strong>, and <strong>Text</strong>.
          </p>
        </div>
      </div>
    </div>
  );
};
