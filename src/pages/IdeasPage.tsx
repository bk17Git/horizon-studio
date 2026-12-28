import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  RefreshCw,
  Plus,
  Bookmark,
  CalendarPlus,
  Image as ImageIcon,
  Layers,
  Film,
  Search,
  Check,
  ArrowRight,
  Calendar,
} from 'lucide-react';
import {
  ContentFormat,
  ContentPillar,
  ContentPlanItem,
  CreatorBrandProfile,
  CreatorNiche,
  PILLAR_META,
  PLATFORM_META,
  SocialPlatformId,
  WORKFLOW_STAGES,
  WorkflowStage,
} from '../types/workflow';
import {
  NICHE_CATALOG,
  createBlankContentItem,
  generateIdeaDeck,
  generateMonthPlanTemplate,
} from '../data/creatorIdeas';
import {
  deleteContentPlan,
  getTodayLocalIso,
  loadContentPlans,
  loadCreatorProfile,
  saveContentPlan,
  saveContentPlansBatch,
  saveCreatorProfile,
} from '../utils/workflowStorage';
import { AppShellNav } from '../components/Navigation/AppShellNav';
import { ContentItemDrawer } from '../components/Workflow/ContentItemDrawer';
import { IdeaScriptComposer } from '../components/Workflow/IdeaScriptComposer';

function formatIcon(format: ContentFormat) {
  if (format === 'video') return Film;
  if (format === 'photo') return ImageIcon;
  return Layers;
}

/**
 * Creator Ideation & Hook Studio (/ideas):
 * - Follow niches to get tailored, zero-API-key hooks, outlines, captions & hashtag packs
 * - Save ideas into a local-only Idea Bank & Pipeline
 * - Jump straight into Photo/Carousel/Video editing or auto-fill an entire month's calendar
 */
export const IdeasPage: React.FC = () => {
  const navigate = useNavigate();
  const [profile, setProfile] = useState<CreatorBrandProfile>(() => loadCreatorProfile());
  const [savedItems, setSavedItems] = useState<ContentPlanItem[]>([]);
  const [deckSeed, setDeckSeed] = useState(0);
  const [pillarFilter, setPillarFilter] = useState<ContentPillar | 'all'>('all');
  const [formatFilter, setFormatFilter] = useState<ContentFormat | 'all'>('all');
  const [bankStage, setBankStage] = useState<'all' | WorkflowStage>('all');
  const [search, setSearch] = useState('');
  const [activeDrawerItem, setActiveDrawerItem] = useState<{ item: ContentPlanItem; isNew: boolean } | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadContentPlans().then((rows) => {
      if (alive) setSavedItems(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2200);
  };

  const toggleNiche = (niche: CreatorNiche) => {
    setProfile((prev) => {
      const exists = prev.followedNiches.includes(niche);
      const nextNiches = exists
        ? prev.followedNiches.length > 1
          ? prev.followedNiches.filter((n) => n !== niche)
          : prev.followedNiches
        : [...prev.followedNiches, niche];
      const updated = { ...prev, followedNiches: nextNiches };
      saveCreatorProfile(updated);
      return updated;
    });
  };

  const ideaDeck = useMemo(
    () =>
      generateIdeaDeck(profile.followedNiches, {
        count: 6,
        seed: deckSeed,
        pillarFilter,
        formatFilter,
        platform: profile.defaultPlatform,
      }),
    [profile.followedNiches, profile.defaultPlatform, deckSeed, pillarFilter, formatFilter]
  );

  const savedTitlesSet = useMemo(
    () => new Set(savedItems.map((i) => i.title.trim().toLowerCase())),
    [savedItems]
  );

  const filteredBank = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedItems.filter((item) => {
      if (bankStage !== 'all' && item.stage !== bankStage) return false;
      if (pillarFilter !== 'all' && item.pillar !== pillarFilter) return false;
      if (formatFilter !== 'all' && item.format !== formatFilter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !item.hook.toLowerCase().includes(q) &&
        !item.caption.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [savedItems, bankStage, pillarFilter, formatFilter, search]);

  const handleSaveItem = async (item: ContentPlanItem) => {
    const saved = await saveContentPlan(item);
    setSavedItems((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
    flash('Saved to Idea Bank');
  };

  const handleDeleteItem = async (id: string) => {
    await deleteContentPlan(id);
    setSavedItems((prev) => prev.filter((x) => x.id !== id));
    flash('Removed from plan');
  };

  const handleQuickSaveFromDeck = async (idea: ContentPlanItem, scheduleToday = false) => {
    const payload: ContentPlanItem = {
      ...idea,
      id: `idea-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
      scheduledDate: scheduleToday ? getTodayLocalIso() : null,
      scheduledTime: scheduleToday ? PLATFORM_META[idea.platform].recommendedTime : null,
      stage: scheduleToday ? 'scheduled' : 'idea',
    };
    await handleSaveItem(payload);
    if (scheduleToday) flash('Scheduled on Calendar for today!');
  };

  const handleAutoFillMonth = async () => {
    const now = new Date();
    const occupied = new Set(
      savedItems.map((i) => i.scheduledDate).filter((d): d is string => Boolean(d))
    );
    const batch = generateMonthPlanTemplate(
      profile.followedNiches,
      now.getFullYear(),
      now.getMonth(),
      {
        postsPerWeek: profile.postsPerWeek,
        platforms: [profile.defaultPlatform, 'instagram', 'tiktok'].filter(
          (v, idx, arr) => arr.indexOf(v) === idx
        ) as SocialPlatformId[],
        existingDates: occupied,
        startDay: now.getDate(),
      }
    );
    if (batch.length === 0) {
      navigate('/calendar');
      return;
    }
    await saveContentPlansBatch(batch);
    setSavedItems((prev) => [...batch, ...prev]);
    flash(`Planned ${batch.length} posts for this month!`);
    navigate('/calendar');
  };

  return (
    <div
      data-page="ideas"
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 bg-slate-50/70 dark:bg-[#070b14] text-slate-900 dark:text-slate-100"
    >
      <AppShellNav activeTab="ideas" />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-14 space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#0492c2] dark:text-[#38bdf8] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Step 1 · Idea &amp; Hook Studio (Local-Only)
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
              Content Ideas &amp; Hooks
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Follow your niches to generate scroll-stopping hooks, slide outlines, and captions—zero API keys needed.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              data-action="ideas-autofill-month"
              onClick={() => void handleAutoFillMonth()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#0492c2]/30 bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] text-xs font-bold hover:bg-[#0492c2]/20"
            >
              <Calendar className="w-3.5 h-3.5" />
              Auto-Fill Month
            </button>
            <button
              type="button"
              data-action="ideas-new-custom"
              onClick={() =>
                setActiveDrawerItem({
                  isNew: true,
                  item: createBlankContentItem({
                    niche: profile.followedNiches[0] || 'creator-growth',
                    platform: profile.defaultPlatform,
                  }),
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0492c2] hover:bg-[#037ea8] text-white text-xs font-bold shadow-sm"
            >
              <Plus className="w-3.5 h-3.5" />
              New Idea
            </button>
          </div>
        </header>

        {/* Rough Idea -> Nourished Script Composer (shared on mobile & desktop) */}
        <section className="max-w-3xl">
          <IdeaScriptComposer
            variant="studio"
            defaultNiche={profile.followedNiches[0] || 'creator-growth'}
            defaultPlatform={profile.defaultPlatform}
            onSaved={(saved) => {
              setSavedItems((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
              flash('Saved to Idea Bank!');
            }}
          />
        </section>

        {/* Follow Your Niches */}
        <section className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 space-y-3 shadow-sm">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Follow Your Niches ({profile.followedNiches.length})
            </span>
            <select
              aria-label="Default platform"
              value={profile.defaultPlatform}
              onChange={(e) => {
                const updated = { ...profile, defaultPlatform: e.target.value as SocialPlatformId };
                setProfile(updated);
                saveCreatorProfile(updated);
              }}
              className="px-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-[11px] font-bold"
            >
              {Object.values(PLATFORM_META).map((p) => (
                <option key={p.id} value={p.id}>
                  Default: {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {NICHE_CATALOG.map((niche) => {
              const active = profile.followedNiches.includes(niche.id);
              return (
                <button
                  key={niche.id}
                  type="button"
                  data-niche-pill={niche.id}
                  onClick={() => toggleNiche(niche.id)}
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-bold border transition-all ${
                    active
                      ? 'bg-[#0492c2] text-white border-[#0492c2] shadow-sm'
                      : 'bg-slate-50 dark:bg-slate-800/60 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0492c2]/50'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {niche.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Pillar & Format Filters */}
        <section className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none">
            {(['all', 'educate', 'entertain', 'prove', 'convert'] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPillarFilter(p)}
                className={`px-3 py-1.5 rounded-full text-xs font-bold border shrink-0 transition-colors ${
                  pillarFilter === p
                    ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900 border-transparent'
                    : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-800'
                }`}
              >
                {p === 'all' ? 'All Pillars' : PILLAR_META[p].label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            {(['all', 'photo', 'carousel', 'video'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFormatFilter(f)}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold border capitalize ${
                  formatFilter === f
                    ? 'bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] border-[#0492c2]/30'
                    : 'border-slate-200 dark:border-slate-800 text-slate-500'
                }`}
              >
                {f}
              </button>
            ))}
          </div>
        </section>

        {/* Smart Idea Generator Deck */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-lg font-extrabold tracking-tight">Fresh Idea Deck</h2>
            <button
              type="button"
              data-action="ideas-shuffle"
              onClick={() => setDeckSeed((s) => s + 3)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0492c2] text-xs font-bold"
            >
              <RefreshCw className="w-3.5 h-3.5 text-[#0492c2]" />
              Shuffle Ideas
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {ideaDeck.map((idea) => {
              const FormatIcon = formatIcon(idea.format);
              const alreadySaved = savedTitlesSet.has(idea.title.trim().toLowerCase());
              const nicheLabel = NICHE_CATALOG.find((n) => n.id === idea.niche)?.label || idea.niche;
              return (
                <article
                  key={idea.id}
                  data-idea-card
                  className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-[#0492c2]/50 transition-colors"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${PILLAR_META[idea.pillar].badgeClass}`}
                      >
                        {PILLAR_META[idea.pillar].label}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-slate-400">
                        <FormatIcon className="w-3 h-3 text-[#0492c2]" />
                        <span className="capitalize">{idea.format}</span>
                      </span>
                    </div>

                    <div>
                      <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                        {nicheLabel}
                      </p>
                      <h3 className="text-sm font-extrabold leading-snug mt-0.5">{idea.title}</h3>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 bg-slate-50 dark:bg-slate-800/50 border border-slate-100 dark:border-slate-800 rounded-xl p-2.5 italic leading-relaxed">
                      &ldquo;{idea.hook}&rdquo;
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <button
                      type="button"
                      disabled={alreadySaved}
                      onClick={() => void handleQuickSaveFromDeck(idea, false)}
                      className="flex-1 py-2 px-2.5 rounded-xl bg-[#0492c2] hover:bg-[#037ea8] text-white text-[11px] font-bold inline-flex items-center justify-center gap-1 disabled:opacity-50"
                    >
                      {alreadySaved ? <Check className="w-3 h-3" /> : <Bookmark className="w-3 h-3" />}
                      {alreadySaved ? 'Saved' : 'Save Idea'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleQuickSaveFromDeck(idea, true)}
                      title="Schedule on Calendar for today"
                      className="py-2 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0492c2] text-[11px] font-bold inline-flex items-center gap-1"
                    >
                      <CalendarPlus className="w-3.5 h-3.5 text-[#0492c2]" />
                      Schedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveDrawerItem({ item: idea, isNew: true })}
                      className="py-2 px-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0492c2] text-[11px] font-bold"
                    >
                      Open
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Saved Idea Bank & Pipeline */}
        <section className="space-y-4 pt-2 border-t border-slate-200/80 dark:border-slate-800">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg font-extrabold tracking-tight">Saved Idea Bank</h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {savedItems.length}
              </span>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ideas or hooks..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#0492c2]/40"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            <button
              type="button"
              onClick={() => setBankStage('all')}
              className={`px-3 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                bankStage === 'all'
                  ? 'bg-[#0492c2] text-white border-[#0492c2]'
                  : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-800'
              }`}
            >
              All ({savedItems.length})
            </button>
            {WORKFLOW_STAGES.map((st) => {
              const cnt = savedItems.filter((x) => x.stage === st.id).length;
              return (
                <button
                  key={st.id}
                  type="button"
                  onClick={() => setBankStage(st.id)}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold border shrink-0 ${
                    bankStage === st.id
                      ? 'bg-[#0492c2] text-white border-[#0492c2]'
                      : 'bg-white dark:bg-slate-900 text-slate-500 border-slate-200 dark:border-slate-800'
                  }`}
                >
                  {st.shortLabel} ({cnt})
                </button>
              );
            })}
          </div>

          {filteredBank.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 dark:border-slate-800 p-8 text-center space-y-2 bg-white/50 dark:bg-slate-900/30">
              <p className="text-sm font-bold">No saved ideas match yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Save any card from the Fresh Idea Deck above, write your own, or Auto-Fill your month.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredBank.map((item) => {
                const FormatIcon = formatIcon(item.format);
                const stageMeta = WORKFLOW_STAGES.find((s) => s.id === item.stage) || WORKFLOW_STAGES[0];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveDrawerItem({ item, isNew: false })}
                    className="text-left p-4 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-[#0492c2]/50 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${stageMeta.badgeClass}`}>
                          {stageMeta.label}
                        </span>
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${PLATFORM_META[item.platform].pillClass}`}>
                          {PLATFORM_META[item.platform].shortLabel}
                        </span>
                        {item.scheduledDate && (
                          <span className="text-[10px] font-mono text-slate-400">
                            {item.scheduledDate}
                          </span>
                        )}
                      </div>
                      <p className="text-sm font-bold truncate">{item.title}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                        {item.hook || 'Tap to write hook, script, caption & schedule'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                        <FormatIcon className="w-4 h-4 text-[#0492c2]" />
                      </span>
                      <ArrowRight className="w-4 h-4 text-slate-400" />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {activeDrawerItem && (
        <ContentItemDrawer
          item={activeDrawerItem.item}
          isNew={activeDrawerItem.isNew}
          onSave={handleSaveItem}
          onDelete={activeDrawerItem.isNew ? undefined : handleDeleteItem}
          onClose={() => setActiveDrawerItem(null)}
        />
      )}

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
