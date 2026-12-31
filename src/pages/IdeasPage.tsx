import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Image as ImageIcon,
  Layers,
  Film,
  Search,
  Check,
  ArrowRight,
  Calendar,
  FileText,
} from 'lucide-react';
import {
  ContentFormat,
  ContentPlanItem,
  CreatorBrandProfile,
  CreatorNiche,
  PLATFORM_META,
  SocialPlatformId,
  WORKFLOW_STAGES,
  WorkflowStage,
} from '../types/workflow';
import {
  NICHE_CATALOG,
  createBlankContentItem,
  generateMonthPlanTemplate,
} from '../data/creatorIdeas';
import {
  deleteContentPlan,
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

  const filteredBank = useMemo(() => {
    const q = search.trim().toLowerCase();
    return savedItems.filter((item) => {
      if (bankStage !== 'all' && item.stage !== bankStage) return false;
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
  }, [savedItems, bankStage, search]);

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
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 horizon-liquid-bg text-slate-900 dark:text-slate-100"
    >
      <AppShellNav activeTab="ideas" />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-14 space-y-6">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Ideas &amp; Hooks
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Turn a rough thought into hooks and a script, then save or schedule it.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <button
              type="button"
              data-action="ideas-open-scripts"
              onClick={() => navigate('/scripts')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full horizon-glass-btn text-xs font-semibold"
            >
              <FileText className="w-3.5 h-3.5 text-[#0492c2]" />
              Scripts
            </button>
            <button
              type="button"
              data-action="ideas-autofill-month"
              onClick={() => void handleAutoFillMonth()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full horizon-glass-btn text-[#0492c2] dark:text-[#38bdf8] text-xs font-semibold"
            >
              <Calendar className="w-3.5 h-3.5" />
              Fill Month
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
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full horizon-glass-cta text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">New Idea</span>
            </button>
          </div>
        </header>

        {/* Rough Idea -> Nourished Script Composer (shared on mobile & desktop) */}
        <section className="max-w-3xl">
          <IdeaScriptComposer
            variant="studio"
            defaultNiche={profile.followedNiches[0] || 'creator-growth'}
            followedNiches={profile.followedNiches}
            defaultPlatform={profile.defaultPlatform}
            onSaved={(saved) => {
              setSavedItems((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
              flash('Saved to Idea Bank!');
            }}
          />
        </section>

        {/* Follow Your Niches — open borderless layout */}
        <section className="space-y-3 pt-1">
          <div className="flex items-center justify-between gap-2 flex-wrap px-1">
            <span className="text-sm font-semibold text-slate-700 dark:text-slate-200">
              Your topics <span className="text-slate-400 font-normal">({profile.followedNiches.length})</span>
            </span>
            <select
              aria-label="Default platform"
              value={profile.defaultPlatform}
              onChange={(e) => {
                const updated = { ...profile, defaultPlatform: e.target.value as SocialPlatformId };
                setProfile(updated);
                saveCreatorProfile(updated);
              }}
              className="px-3 py-1.5 rounded-full horizon-glass-inset text-xs font-medium focus:outline-none"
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
                  className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-xs font-medium transition-all ${
                    active
                      ? 'bg-[#0492c2] text-white'
                      : 'horizon-glass-btn text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {active && <Check className="w-3 h-3" />}
                  {niche.label}
                </button>
              );
            })}
          </div>
        </section>

        {/* Saved Idea Bank — calm hairline list surface */}
        <section className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-1">
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold tracking-tight">Saved Idea Bank</h2>
              <span className="text-xs font-medium text-slate-400 tabular-nums">
                {savedItems.length}
              </span>
            </div>
            <div className="relative w-full sm:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ideas..."
                className="w-full pl-8 pr-3 py-1.5 rounded-full horizon-glass-inset text-xs focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none pb-0.5">
            <button
              type="button"
              onClick={() => setBankStage('all')}
              className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-colors ${
                bankStage === 'all'
                  ? 'horizon-glass-cta text-white'
                  : 'horizon-glass-btn text-slate-600 dark:text-slate-300'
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
                  className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-colors ${
                    bankStage === st.id
                      ? 'horizon-glass-cta text-white'
                      : 'horizon-glass-btn text-slate-600 dark:text-slate-300'
                  }`}
                >
                  {st.shortLabel} ({cnt})
                </button>
              );
            })}
          </div>

          {filteredBank.length === 0 ? (
            <div className="horizon-list-group p-8 text-center space-y-2">
              <p className="text-sm font-semibold">No saved ideas match yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Try <strong>Write with Free AI</strong> or <strong>Generate Random Ideas</strong> above, or tap <strong>New Idea</strong>.
              </p>
            </div>
          ) : (
            <div className="horizon-list-group overflow-hidden divide-y divide-slate-200/45 dark:divide-white/[0.06]">
              {filteredBank.map((item) => {
                const FormatIcon = formatIcon(item.format);
                const stageMeta = WORKFLOW_STAGES.find((s) => s.id === item.stage) || WORKFLOW_STAGES[0];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveDrawerItem({ item, isNew: false })}
                    className="w-full text-left px-4 py-3.5 hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <span className={`w-2 h-2 rounded-full shrink-0 ${stageMeta.dotClass}`} />
                        <span className="font-medium text-slate-600 dark:text-slate-300">{stageMeta.shortLabel}</span>
                        <span aria-hidden="true">·</span>
                        <span>{PLATFORM_META[item.platform].label}</span>
                        {item.scheduledDate && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{item.scheduledDate}</span>
                          </>
                        )}
                      </div>
                      <p className="text-sm font-semibold truncate">{item.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {item.hook || 'Tap to write hook, script, caption & schedule'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 text-slate-400">
                      <FormatIcon className="w-4 h-4 text-[#0492c2]" />
                      <ArrowRight className="w-4 h-4" />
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
