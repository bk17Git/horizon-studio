import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { LayoutTemplate, Search, X } from 'lucide-react';
import {
  TEMPLATES_CATALOG,
  TemplateCategory,
  TemplateCatalogItem,
} from '../data/templatePresets';
import { TemplateCard } from '../components/Templates/TemplateCard';
import { AppShellNav } from '../components/Navigation/AppShellNav';
import { NewProjectModal } from '../components/Modals/NewProjectModal';
import { useTheme } from '../context/ThemeContext';
import { trackEvent } from '../utils/analytics';
import { readNewProjectDraftPrefs } from '../utils/storage';
import { AspectRatioType } from '../types/scrl';

const ALL_CATEGORIES: ('All' | TemplateCategory)[] = [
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

export const TemplatesPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isDoomsday } = useTheme();

  const initialCategory = searchParams.get('category');
  const validInitialCat = ALL_CATEGORIES.find(
    (c) => c.toLowerCase() === (initialCategory || '').toLowerCase()
  );
  const initialMode = searchParams.get('mode');
  const validInitialMode: 'all' | 'carousel' | 'single' =
    initialMode === 'carousel' || initialMode === 'single' ? initialMode : 'all';

  const [modeFilter, setModeFilter] = useState<'all' | 'carousel' | 'single'>(validInitialMode);
  const [categoryFilter, setCategoryFilter] = useState<'All' | TemplateCategory>(
    validInitialCat || 'All'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const prefs = readNewProjectDraftPrefs();
  const [selectedRatio, setSelectedRatio] = useState<AspectRatioType>(prefs.aspectRatio);
  const [slideCount, setSlideCount] = useState(prefs.slideCount);
  const [bgColor, setBgColor] = useState(prefs.backgroundColor);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  useEffect(() => {
    const paramCat = searchParams.get('category');
    const matchedCat = ALL_CATEGORIES.find(
      (c) => c.toLowerCase() === (paramCat || '').toLowerCase()
    );
    setCategoryFilter(matchedCat || 'All');
  }, [searchParams]);

  const filteredTemplates = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TEMPLATES_CATALOG.filter((item) => {
      if (modeFilter !== 'all' && item.mode !== modeFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.category} ${item.description} ${item.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [modeFilter, categoryFilter, searchQuery]);

  const handleOpenTemplate = (tmpl: TemplateCatalogItem) => {
    trackEvent('open_template', {
      template_id: tmpl.id,
      mode: tmpl.mode,
      category: tmpl.category,
      slides: tmpl.slides,
    });
    navigate(`/editor?template=${encodeURIComponent(tmpl.id)}`);
  };

  const selectCategory = (cat: 'All' | TemplateCategory) => {
    setCategoryFilter(cat);
    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        if (cat === 'All') next.delete('category');
        else next.set('category', cat);
        return next;
      },
      { replace: true }
    );
  };

  return (
    <div
      className={`min-h-screen overflow-x-hidden font-sans transition-colors duration-200 ${isDoomsday
          ? 'bg-[#050606] text-[#DBD8CC]'
          : 'bg-white dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100'
        }`}
    >
      <AppShellNav
        activeTab="templates"
        onOpenCreate={() => setShowCreateModal(true)}
      />

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-7 sm:pt-10 pb-28 md:pb-14">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-8">
          <div className="horizon-stagger" style={{ animationDelay: '30ms' }}>
            <div
              className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-bold mb-3 border ${isDoomsday
                  ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/50'
                  : 'bg-[#0492c2]/10 text-[#0492c2] border-[#0492c2]/20'
                }`}
            >
              <LayoutTemplate className="w-3.5 h-3.5 horizon-icon-breathe" />
              {TEMPLATES_CATALOG.length} Ready-Made Templates · Free
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Creator &amp; Couples Templates
            </h1>
            <p className="mt-2 text-sm sm:text-base text-slate-500 dark:text-slate-400 max-w-2xl">
              Explore full multi-slide carousels and single-photo Story/Feed layouts across Couples, Coquette, Photo Dumps, Digicam HUDs, Editorial Newspapers, and Travel.
            </p>
          </div>

          {/* Search & Mode Switcher */}
          <div
            className="horizon-stagger flex flex-col sm:flex-row items-stretch sm:items-center gap-3"
            style={{ animationDelay: '100ms' }}
          >
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search couples, digicam, coquette..."
                aria-label="Search templates"
                className={`w-full sm:w-64 pl-9 pr-8 py-2 rounded-2xl border text-xs sm:text-sm focus:outline-none focus:ring-2 ${isDoomsday
                    ? 'border-[#585855]/45 bg-[#090d0a] text-[#DBD8CC] placeholder-[#9ca39b] focus:ring-[#4ade80]'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-slate-900 dark:text-white focus:ring-[#0492c2]'
                  }`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div
              className={`grid grid-cols-3 w-full sm:w-auto sm:inline-flex items-center gap-1 p-1 rounded-2xl border ${isDoomsday
                  ? 'bg-[#090d0a] border-[#585855]/40'
                  : 'bg-slate-100 dark:bg-slate-900 border-slate-200 dark:border-slate-800'
                }`}
            >
              {(
                [
                  { id: 'all', mobileLabel: `All (${TEMPLATES_CATALOG.length})`, label: `All (${TEMPLATES_CATALOG.length})` },
                  {
                    id: 'carousel',
                    mobileLabel: `Carousels (${TEMPLATES_CATALOG.filter((t) => t.mode === 'carousel').length})`,
                    label: `Carousels (${TEMPLATES_CATALOG.filter((t) => t.mode === 'carousel').length})`,
                  },
                  {
                    id: 'single',
                    mobileLabel: `Single (${TEMPLATES_CATALOG.filter((t) => t.mode === 'single').length})`,
                    label: `Single Photo (${TEMPLATES_CATALOG.filter((t) => t.mode === 'single').length})`,
                  },
                ] as { id: 'all' | 'carousel' | 'single'; mobileLabel: string; label: string }[]
              ).map((tab) => {
                const active = modeFilter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    data-template-mode-tab={tab.id}
                    onClick={() => setModeFilter(tab.id)}
                    className={`min-h-[38px] sm:min-h-[34px] px-2 sm:px-3.5 rounded-xl text-[11px] sm:text-xs font-bold transition-all whitespace-nowrap flex items-center justify-center ${active
                        ? isDoomsday
                          ? 'bg-[#1D761C] text-white shadow-sm'
                          : 'bg-white dark:bg-slate-800 text-[#0492c2] shadow-sm'
                        : isDoomsday
                          ? 'text-[#9ca39b] hover:text-[#DBD8CC]'
                          : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                      }`}
                  >
                    <span className="sm:hidden">{tab.mobileLabel}</span>
                    <span className="hidden sm:inline">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Niche Pills */}
        <div className="flex items-center gap-2 overflow-x-auto overscroll-x-contain touch-pan-x -mx-4 px-4 sm:mx-0 sm:px-0 pb-3 mb-7 no-scrollbar">
          {ALL_CATEGORIES.map((cat) => {
            const active = categoryFilter === cat;
            return (
              <button
                key={cat}
                type="button"
                data-template-category-pill={cat}
                onClick={() => selectCategory(cat)}
                className={`min-h-[34px] px-3.5 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-all duration-200 active:scale-95 ${active
                    ? isDoomsday
                      ? 'bg-[#1D761C] text-white border-[#4ade80]/50 shadow-sm'
                      : 'bg-[#0492c2] text-white border-[#0492c2] shadow-sm'
                    : isDoomsday
                      ? 'bg-[#090d0a] text-[#9ca39b] border-[#585855]/40 hover:border-[#4ade80]/50'
                      : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0492c2]/50'
                  }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Grid */}
        <div
          key={`${modeFilter}-${categoryFilter}`}
          className="horizon-panel-enter grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5 items-stretch"
        >
          {filteredTemplates.map((tmpl) => (
            <TemplateCard
              key={tmpl.id}
              template={tmpl}
              onSelect={handleOpenTemplate}
              isDoomsday={isDoomsday}
            />
          ))}
        </div>

        {filteredTemplates.length === 0 && (
          <div className="p-12 text-center rounded-3xl border border-dashed border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
            <p className="font-bold text-base">No templates match "{searchQuery}"</p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setModeFilter('all');
                selectCategory('All');
              }}
              className="mt-3 px-4 py-2 rounded-xl bg-[#0492c2] text-white text-xs font-bold"
            >
              Reset Filters
            </button>
          </div>
        )}
      </main>

      {showCreateModal && (
        <NewProjectModal
          selectedRatio={selectedRatio}
          setSelectedRatio={setSelectedRatio}
          slideCount={slideCount}
          setSlideCount={setSlideCount}
          bgColor={bgColor}
          setBgColor={setBgColor}
          isDoomsday={isDoomsday}
          onClose={() => setShowCreateModal(false)}
        />
      )}
    </div>
  );
};
