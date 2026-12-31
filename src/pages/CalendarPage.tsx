import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Download,
  Sparkles,
  Calendar as CalendarIcon,
  List,
  Send,
  Image as ImageIcon,
  Layers,
  Film,
  Copy,
  Check,
  ExternalLink,
  CheckCircle2,
  X,
} from 'lucide-react';
import {
  ContentPillar,
  ContentPlanItem,
  CreatorBrandProfile,
  PILLAR_META,
  PLATFORM_META,
  SocialPlatformId,
  WORKFLOW_STAGES,
} from '../types/workflow';
import {
  createBlankContentItem,
  generateMonthPlanTemplate,
} from '../data/creatorIdeas';
import {
  buildPublishPacket,
  computeWorkflowStats,
  deleteContentPlan,
  downloadTextFile,
  exportMonthCalendarToIcs,
  getTodayLocalIso,
  loadContentPlans,
  loadCreatorProfile,
  saveContentPlan,
  saveContentPlansBatch,
  saveCreatorProfile,
} from '../utils/workflowStorage';
import { AppShellNav } from '../components/Navigation/AppShellNav';
import { ContentItemDrawer } from '../components/Workflow/ContentItemDrawer';

type CalendarViewMode = 'month' | 'list' | 'queue';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function formatIcon(format: ContentPlanItem['format']) {
  if (format === 'video') return Film;
  if (format === 'photo') return ImageIcon;
  return Layers;
}

/**
 * Monthly Content Calendar & Publishing Queue (/calendar):
 * - Full interactive 7-column month planner (desktop drag-and-drop rescheduling) + mobile agenda
 * - Auto-Fill Month wizard (balanced Educate / Prove / Entertain / Convert rhythm)
 * - RFC 5545 .ics export for Apple/Google Calendar reminders
 * - Dedicated Ready-to-Publish Queue with one-tap copy, direct app links & Mark Published
 */
export const CalendarPage: React.FC = () => {
  const today = useMemo(() => new Date(), []);
  const todayIso = useMemo(() => getTodayLocalIso(today), [today]);

  const [cursorYear, setCursorYear] = useState(today.getFullYear());
  const [cursorMonth, setCursorMonth] = useState(today.getMonth());
  const [viewMode, setViewMode] = useState<CalendarViewMode>('month');
  const [items, setItems] = useState<ContentPlanItem[]>([]);
  const [profile, setProfile] = useState<CreatorBrandProfile>(() => loadCreatorProfile());
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<{ item: ContentPlanItem; isNew: boolean } | null>(null);
  const [showAutoFill, setShowAutoFill] = useState(false);
  const [autoPostsPerWeek, setAutoPostsPerWeek] = useState<3 | 4 | 5 | 7>(profile.postsPerWeek);
  const [autoPlatforms, setAutoPlatforms] = useState<SocialPlatformId[]>([profile.defaultPlatform]);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    loadContentPlans().then((rows) => {
      if (alive) setItems(rows);
    });
    return () => {
      alive = false;
    };
  }, []);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2300);
  };

  const monthPrefix = `${cursorYear}-${String(cursorMonth + 1).padStart(2, '0')}`;
  const monthLabel = new Date(cursorYear, cursorMonth, 1).toLocaleString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const stats = useMemo(() => computeWorkflowStats(items, today), [items, today]);

  const itemsByDate = useMemo(() => {
    const map = new Map<string, ContentPlanItem[]>();
    for (const item of items) {
      if (!item.scheduledDate) continue;
      const list = map.get(item.scheduledDate) || [];
      list.push(item);
      map.set(item.scheduledDate, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.scheduledTime || '18:00').localeCompare(b.scheduledTime || '18:00'));
    }
    return map;
  }, [items]);

  const monthItems = useMemo(
    () =>
      items
        .filter((i) => i.scheduledDate && i.scheduledDate.startsWith(monthPrefix))
        .sort((a, b) => (a.scheduledDate || '').localeCompare(b.scheduledDate || '')),
    [items, monthPrefix]
  );

  const publishQueue = useMemo(
    () =>
      items
        .filter(
          (i) =>
            i.stage !== 'published' &&
            (i.stage === 'ready' ||
              (i.scheduledDate && i.scheduledDate <= todayIso))
        )
        .sort((a, b) => (a.scheduledDate || '9999-99-99').localeCompare(b.scheduledDate || '9999-99-99')),
    [items, todayIso]
  );

  // Build padded 7-column calendar cells
  const calendarCells = useMemo(() => {
    const firstDay = new Date(cursorYear, cursorMonth, 1).getDay();
    const daysInMonth = new Date(cursorYear, cursorMonth + 1, 0).getDate();
    const cells: { day: number | null; iso: string | null }[] = [];
    for (let i = 0; i < firstDay; i += 1) cells.push({ day: null, iso: null });
    for (let d = 1; d <= daysInMonth; d += 1) {
      cells.push({
        day: d,
        iso: `${monthPrefix}-${String(d).padStart(2, '0')}`,
      });
    }
    while (cells.length % 7 !== 0) cells.push({ day: null, iso: null });
    return cells;
  }, [cursorYear, cursorMonth, monthPrefix]);

  const stepMonth = (delta: number) => {
    const next = new Date(cursorYear, cursorMonth + delta, 1);
    setCursorYear(next.getFullYear());
    setCursorMonth(next.getMonth());
  };

  const handleSaveItem = async (item: ContentPlanItem) => {
    const saved = await saveContentPlan(item);
    setItems((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
    flash('Schedule saved');
  };

  const handleDeleteItem = async (id: string) => {
    await deleteContentPlan(id);
    setItems((prev) => prev.filter((x) => x.id !== id));
    flash('Post deleted');
  };

  const handleRescheduleDrop = async (targetDateIso: string) => {
    setDragOverDate(null);
    if (!draggedId) return;
    const item = items.find((i) => i.id === draggedId);
    setDraggedId(null);
    if (!item || item.scheduledDate === targetDateIso) return;
    const updated: ContentPlanItem = {
      ...item,
      scheduledDate: targetDateIso,
      stage: item.stage === 'idea' || item.stage === 'scripting' ? 'scheduled' : item.stage,
      updatedAt: Date.now(),
    };
    await handleSaveItem(updated);
    flash(`Moved to ${targetDateIso}`);
  };

  const handleRunAutoFill = async () => {
    const occupied = new Set(
      items.map((i) => i.scheduledDate).filter((d): d is string => Boolean(d))
    );
    const isCurrentMonth =
      cursorYear === today.getFullYear() && cursorMonth === today.getMonth();
    const generated = generateMonthPlanTemplate(
      profile.followedNiches,
      cursorYear,
      cursorMonth,
      {
        postsPerWeek: autoPostsPerWeek,
        platforms: autoPlatforms.length > 0 ? autoPlatforms : ['instagram'],
        existingDates: occupied,
        startDay: isCurrentMonth ? today.getDate() : 1,
      }
    );
    const nextProfile = { ...profile, postsPerWeek: autoPostsPerWeek };
    setProfile(nextProfile);
    saveCreatorProfile(nextProfile);
    setShowAutoFill(false);

    if (generated.length === 0) {
      flash('All planned days already have posts!');
      return;
    }
    await saveContentPlansBatch(generated);
    setItems((prev) => [...generated, ...prev]);
    flash(`Added ${generated.length} balanced posts to ${monthLabel}`);
  };

  const handleExportMonthIcs = () => {
    if (monthItems.length === 0) {
      flash('No scheduled posts in this month to export');
      return;
    }
    const ics = exportMonthCalendarToIcs(monthItems, `Horizon Studio — ${monthLabel}`);
    downloadTextFile(ics, `horizon-${monthPrefix}.ics`, 'text/calendar;charset=utf-8');
    flash(`Exported ${monthItems.length} reminders (.ics)`);
  };

  const handleCopyQueueCaption = async (item: ContentPlanItem) => {
    const packet = buildPublishPacket(item);
    try {
      await navigator.clipboard.writeText(packet.text);
      setCopiedId(item.id);
      window.setTimeout(() => setCopiedId((prev) => (prev === item.id ? null : prev)), 1800);
    } catch {
      // Ignore
    }
  };

  const totalPillarCount = Math.max(
    1,
    Object.values(stats.byPillar).reduce((a, b) => a + b, 0)
  );

  return (
    <div
      data-page="calendar"
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 horizon-liquid-bg text-slate-900 dark:text-slate-100"
    >
      <AppShellNav activeTab="calendar" />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-14 space-y-5">
        {/* Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
              Calendar
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
              Plan your month and keep track of what&apos;s ready to post.
            </p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              data-action="calendar-autofill-open"
              onClick={() => setShowAutoFill(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full horizon-glass-btn text-[#0492c2] dark:text-[#38bdf8] text-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Fill Month
            </button>
            <button
              type="button"
              data-action="calendar-export-ics"
              onClick={handleExportMonthIcs}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full horizon-glass-btn text-xs font-semibold"
            >
              <Download className="w-3.5 h-3.5 text-[#0492c2]" />
              Export .ics
            </button>
            <button
              type="button"
              data-action="calendar-add-post"
              onClick={() =>
                setActiveDrawer({
                  isNew: true,
                  item: createBlankContentItem({
                    niche: profile.followedNiches[0] || 'creator-growth',
                    platform: profile.defaultPlatform,
                    scheduledDate: todayIso,
                    stage: 'scheduled',
                  }),
                })
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full horizon-glass-cta text-white text-xs font-semibold"
            >
              <Plus className="w-3.5 h-3.5 relative z-10" />
              <span className="relative z-10">Add Post</span>
            </button>
          </div>
        </header>

        {/* Stats Strip + Pillar Balance — single calm hairline metric bar */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-3.5">
          <div className="lg:col-span-7 horizon-list-group grid grid-cols-4 divide-x divide-slate-200/50 dark:divide-white/[0.07] py-3.5">
            {[
              { label: 'Scheduled', value: stats.scheduledThisMonth, color: 'text-[#0492c2] dark:text-[#38bdf8]' },
              { label: 'Published', value: stats.publishedThisMonth, color: 'text-emerald-600 dark:text-emerald-300' },
              { label: 'Ready', value: publishQueue.length, color: 'text-amber-600 dark:text-amber-300' },
              { label: 'Streak', value: `${stats.streakDays}d`, color: 'text-indigo-600 dark:text-indigo-300' },
            ].map((s) => (
              <div key={s.label} className="px-2 text-center">
                <p className={`text-lg sm:text-xl font-bold tabular-nums leading-tight ${s.color}`}>
                  {s.value}
                </p>
                <p className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mt-0.5 truncate">
                  {s.label}
                </p>
              </div>
            ))}
          </div>

          <div className="lg:col-span-5 horizon-list-group p-4 flex flex-col justify-center gap-2">
            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span className="font-medium">Content mix</span>
              <span className="tabular-nums">{items.length} planned</span>
            </div>
            <div className="h-2 w-full rounded-full overflow-hidden flex bg-slate-900/[0.06] dark:bg-white/[0.08]">
              {(['educate', 'entertain', 'prove', 'convert'] as ContentPillar[]).map((p) => {
                const pct = items.length > 0 ? (stats.byPillar[p] / totalPillarCount) * 100 : 25;
                if (pct <= 0) return null;
                return (
                  <div
                    key={p}
                    className={`${PILLAR_META[p].barClass} h-full transition-all`}
                    style={{ width: `${pct}%` }}
                    title={`${PILLAR_META[p].label}: ${stats.byPillar[p]}`}
                  />
                );
              })}
            </div>
            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 flex-wrap">
              {(['educate', 'entertain', 'prove', 'convert'] as ContentPillar[]).map((p) => (
                <span key={p} className="inline-flex items-center gap-1">
                  <span className={`w-1.5 h-1.5 rounded-full ${PILLAR_META[p].barClass}`} />
                  {PILLAR_META[p].label} ({stats.byPillar[p]})
                </span>
              ))}
            </div>
          </div>
        </section>

        {/* Month Switcher + View Mode Tabs */}
        <section className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              aria-label="Previous month"
              className="p-2 rounded-full horizon-glass-btn"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h2 className="text-base sm:text-lg font-extrabold min-w-[140px] text-center">
              {monthLabel}
            </h2>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              aria-label="Next month"
              className="p-2 rounded-full horizon-glass-btn"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setCursorYear(today.getFullYear());
                setCursorMonth(today.getMonth());
              }}
              className="px-3 py-1.5 rounded-full horizon-glass-btn text-[11px] font-bold"
            >
              Today
            </button>
          </div>

          <div className="inline-flex p-1 rounded-full horizon-glass text-xs font-bold">
            {[
              { id: 'month', label: 'Month', icon: CalendarIcon },
              { id: 'list', label: 'List', icon: List },
              { id: 'queue', label: `Publish (${publishQueue.length})`, icon: Send },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                data-calendar-view={id}
                onClick={() => setViewMode(id as CalendarViewMode)}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg transition-all ${
                  viewMode === id
                    ? 'bg-white dark:bg-slate-800 text-[#0492c2] dark:text-[#38bdf8] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                {label}
              </button>
            ))}
          </div>
        </section>

        {/* MONTH VIEW */}
        {viewMode === 'month' && (
          <section className="rounded-3xl horizon-glass overflow-hidden">
            <div className="grid grid-cols-7 border-b border-slate-200/45 dark:border-white/[0.06]">
              {WEEKDAY_LABELS.map((wd) => (
                <div
                  key={wd}
                  className="py-2.5 text-center text-[11px] font-medium text-slate-400"
                >
                  {wd}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 divide-x divide-y divide-slate-200/35 dark:divide-white/[0.05]">
              {calendarCells.map((cell, idx) => {
                if (!cell.iso || !cell.day) {
                  return <div key={`empty-${idx}`} className="min-h-[68px] sm:min-h-[112px] bg-slate-50/40 dark:bg-slate-950/30" />;
                }
                const dayItems = itemsByDate.get(cell.iso) || [];
                const isToday = cell.iso === todayIso;
                const isDropTarget = dragOverDate === cell.iso;

                return (
                  <div
                    key={cell.iso}
                    data-calendar-day={cell.iso}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragOverDate !== cell.iso) setDragOverDate(cell.iso);
                    }}
                    onDragLeave={() => {
                      if (dragOverDate === cell.iso) setDragOverDate(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      void handleRescheduleDrop(cell.iso!);
                    }}
                    className={`group min-h-[68px] sm:min-h-[112px] p-1 sm:p-2 flex flex-col gap-1 transition-colors ${
                      isDropTarget
                        ? 'bg-[#0492c2]/15 ring-2 ring-inset ring-[#0492c2]'
                        : isToday
                          ? 'bg-[#0492c2]/5'
                          : ''
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span
                        className={`text-[10px] sm:text-xs font-extrabold w-5 h-5 sm:w-6 sm:h-6 rounded-full flex items-center justify-center ${
                          isToday
                            ? 'bg-[#0492c2] text-white'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        {cell.day}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          setActiveDrawer({
                            isNew: true,
                            item: createBlankContentItem({
                              niche: profile.followedNiches[0] || 'creator-growth',
                              platform: profile.defaultPlatform,
                              scheduledDate: cell.iso,
                              stage: 'scheduled',
                            }),
                          })
                        }
                        aria-label={`Add post on ${cell.iso}`}
                        className="opacity-0 group-hover:opacity-100 focus:opacity-100 hidden sm:flex w-5 h-5 rounded-md items-center justify-center text-slate-400 hover:bg-[#0492c2]/15 hover:text-[#0492c2] transition-opacity"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                    </div>

                    {/* Desktop rich chips */}
                    <div className="hidden sm:flex flex-col gap-1 min-w-0">
                      {dayItems.slice(0, 3).map((post) => {
                        const stageMeta =
                          WORKFLOW_STAGES.find((s) => s.id === post.stage) || WORKFLOW_STAGES[0];
                        return (
                          <button
                            key={post.id}
                            type="button"
                            draggable
                            onDragStart={() => setDraggedId(post.id)}
                            onDragEnd={() => {
                              setDraggedId(null);
                              setDragOverDate(null);
                            }}
                            onClick={() => setActiveDrawer({ item: post, isNew: false })}
                            className={`w-full text-left px-1.5 py-1 rounded-lg border text-[10px] font-bold truncate flex items-center gap-1 cursor-grab active:cursor-grabbing ${stageMeta.badgeClass}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${stageMeta.dotClass}`} />
                            <span className="truncate">{post.title}</span>
                          </button>
                        );
                      })}
                      {dayItems.length > 3 && (
                        <span className="text-[9px] font-bold text-slate-400 px-1">
                          +{dayItems.length - 3} more
                        </span>
                      )}
                    </div>

                    {/* Mobile compact color dots (tap cell opens first post or creates new) */}
                    <div className="flex sm:hidden flex-wrap gap-1 mt-auto">
                      {dayItems.slice(0, 4).map((post) => {
                        const stageMeta =
                          WORKFLOW_STAGES.find((s) => s.id === post.stage) || WORKFLOW_STAGES[0];
                        return (
                          <button
                            key={post.id}
                            type="button"
                            onClick={() => setActiveDrawer({ item: post, isNew: false })}
                            aria-label={post.title}
                            className={`w-2.5 h-2.5 rounded-full ${stageMeta.dotClass}`}
                          />
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* LIST VIEW (also great on mobile for reading the month!) */}
        {viewMode === 'list' && (
          <section>
            {monthItems.length === 0 ? (
              <div className="horizon-list-group p-10 text-center space-y-3">
                <p className="text-sm font-semibold">Nothing scheduled for {monthLabel}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Use Fill Month to build a balanced schedule in one tap.
                </p>
                <button
                  type="button"
                  onClick={() => setShowAutoFill(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full horizon-glass-cta text-white text-xs font-semibold"
                >
                  <Sparkles className="w-3.5 h-3.5 relative z-10" />
                  <span className="relative z-10">Fill Month</span>
                </button>
              </div>
            ) : (
              <div className="horizon-list-group overflow-hidden divide-y divide-slate-200/45 dark:divide-white/[0.06]">
                {monthItems.map((post) => {
                  const FormatIcon = formatIcon(post.format);
                  const stageMeta =
                    WORKFLOW_STAGES.find((s) => s.id === post.stage) || WORKFLOW_STAGES[0];
                  return (
                    <button
                      key={post.id}
                      type="button"
                      onClick={() => setActiveDrawer({ item: post, isNew: false })}
                      className="w-full text-left px-4 py-3.5 hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <div className="w-12 text-center shrink-0">
                          <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
                            {post.scheduledDate?.slice(5, 7)}/{post.scheduledDate?.slice(8, 10)}
                          </span>
                          <span className="block text-[11px] text-[#0492c2] tabular-nums">
                            {post.scheduledTime || '18:00'}
                          </span>
                        </div>
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <p className="text-sm font-semibold truncate">{post.title}</p>
                          <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${stageMeta.dotClass}`} />
                            <span>{stageMeta.shortLabel}</span>
                            <span aria-hidden="true">·</span>
                            <span>{PLATFORM_META[post.platform].label}</span>
                            <span aria-hidden="true">·</span>
                            <span>{PILLAR_META[post.pillar].label}</span>
                          </div>
                        </div>
                      </div>
                      <FormatIcon className="w-4 h-4 text-[#0492c2] shrink-0" />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* PUBLISH QUEUE VIEW */}
        {viewMode === 'queue' && (
          <section>
            {publishQueue.length === 0 ? (
              <div className="horizon-list-group p-10 text-center space-y-2">
                <p className="text-sm font-semibold">Publish Queue is clear</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Posts marked &ldquo;Ready&rdquo; or due today will appear here for quick copy and posting.
                </p>
              </div>
            ) : (
              <div className="horizon-list-group overflow-hidden divide-y divide-slate-200/45 dark:divide-white/[0.06]">
                {publishQueue.map((post) => {
                  const meta = PLATFORM_META[post.platform];
                  return (
                    <div
                      key={post.id}
                      className="px-4 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          <span className="font-medium text-[#0492c2] dark:text-[#38bdf8]">{meta.label}</span>
                          <span aria-hidden="true"> · </span>
                          {post.scheduledDate || 'Unscheduled'} at {post.scheduledTime || meta.recommendedTime}
                        </p>
                        <button
                          type="button"
                          onClick={() => setActiveDrawer({ item: post, isNew: false })}
                          className="text-sm font-semibold hover:text-[#0492c2] text-left truncate block max-w-full"
                        >
                          {post.title}
                        </button>
                        <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-1">
                          {post.hook || post.caption}
                        </p>
                      </div>

                      <div className="flex items-center gap-2 shrink-0 flex-wrap">
                        <button
                          type="button"
                          onClick={() => void handleCopyQueueCaption(post)}
                          className="px-3 py-1.5 rounded-full horizon-glass-btn text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          {copiedId === post.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-500" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          {copiedId === post.id ? 'Copied' : 'Copy'}
                        </button>
                        <a
                          href={meta.openUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-full horizon-glass-btn text-xs font-medium inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-[#0492c2]" />
                          {meta.shortLabel}
                        </a>
                        <button
                          type="button"
                          onClick={() =>
                            void handleSaveItem({
                              ...post,
                              stage: 'published',
                              publishedAt: Date.now(),
                              scheduledDate: post.scheduledDate || todayIso,
                            })
                          }
                          className="px-3 py-1.5 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Mark Live
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* Helpful Mobile Hint when in Month View */}
        {viewMode === 'month' && (
          <p className="text-[11px] text-slate-400 text-center sm:text-left">
            Desktop: drag any post chip onto another date to reschedule. Mobile: switch to <strong>List</strong> or tap any colored dot to edit.
          </p>
        )}
      </main>

      {/* Auto-Fill Month Modal */}
      {showAutoFill && (
        <div
          onClick={() => setShowAutoFill(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl horizon-glass-strong p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold">Auto-Fill {monthLabel}</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Creates a balanced Educate → Prove → Entertain → Convert rhythm using your followed niches. Existing posts are never overwritten.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowAutoFill(false)}
                className="p-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                Posting cadence
              </span>
              <div className="grid grid-cols-4 gap-2">
                {([3, 4, 5, 7] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setAutoPostsPerWeek(n)}
                    className={`py-2.5 rounded-full text-xs font-semibold transition-colors ${
                      autoPostsPerWeek === n
                        ? 'bg-[#0492c2] text-white'
                        : 'horizon-glass-inset text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {n}× / wk
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 block">
                Target platforms
              </span>
              <div className="grid grid-cols-2 gap-2">
                {Object.values(PLATFORM_META).map((p) => {
                  const selected = autoPlatforms.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setAutoPlatforms((prev) =>
                          selected
                            ? prev.length > 1
                              ? prev.filter((x) => x !== p.id)
                              : prev
                            : [...prev, p.id]
                        )
                      }
                      className={`py-2.5 px-3.5 rounded-full text-xs font-medium flex items-center justify-between transition-colors ${
                        selected
                          ? 'bg-[#0492c2]/12 text-[#0492c2] dark:text-[#38bdf8]'
                          : 'horizon-glass-inset text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span>{p.label}</span>
                      {selected && <Check className="w-3.5 h-3.5" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              data-action="calendar-autofill-confirm"
              onClick={() => void handleRunAutoFill()}
              className="w-full py-3 rounded-full horizon-glass-cta text-white text-sm font-semibold"
            >
              <span className="relative z-10">Generate Monthly Plan</span>
            </button>
          </div>
        </div>
      )}

      {activeDrawer && (
        <ContentItemDrawer
          item={activeDrawer.item}
          isNew={activeDrawer.isNew}
          onSave={handleSaveItem}
          onDelete={activeDrawer.isNew ? undefined : handleDeleteItem}
          onClose={() => setActiveDrawer(null)}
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
