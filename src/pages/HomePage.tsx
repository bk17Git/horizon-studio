import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Image as ImageIcon,
  Layers,
  Film,
  LayoutTemplate,
  ArrowRight,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import { getTodayLocalIso, loadContentPlans } from '../utils/workflowStorage';
import { ContentPlanItem, PLATFORM_META, WORKFLOW_STAGES } from '../types/workflow';
import { AspectRatioType } from '../types/scrl';
import {
  markTutorialSeen,
  readNewProjectDraftPrefs,
  saveNewProjectDraftPrefs,
} from '../utils/storage';
import { TEMPLATES_CATALOG, TemplateCatalogItem } from '../data/templatePresets';
import { TemplateCard } from '../components/Templates/TemplateCard';
import { AppShellNav } from '../components/Navigation/AppShellNav';
import { NewProjectModal, CreateProjectTab } from '../components/Modals/NewProjectModal';
import { TutorialModal } from '../components/Modals/TutorialModal';
import { PWAInstallPrompt } from '../components/PWA/PWAInstallPrompt';
import { useAuth } from '../context/AuthContext';
import { trackEvent } from '../utils/analytics';

const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

interface WeekDaySlot {
  iso: string;
  weekday: string;
  dayNum: number;
  shortLabel: string;
  isToday: boolean;
}

function buildCurrentWeek(today: Date): WeekDaySlot[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  start.setDate(start.getDate() - start.getDay());
  const todayIso = getTodayLocalIso(today);
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    const iso = getTodayLocalIso(d);
    return {
      iso,
      weekday: WEEKDAY_SHORT[d.getDay()],
      dayNum: d.getDate(),
      shortLabel: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      isToday: iso === todayIso,
    };
  });
}

function formatIsoShort(iso?: string | null): string {
  if (!iso) return 'Unscheduled';
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) return iso;
  return new Date(y, m - 1, d).toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const initialDraftPrefs = readNewProjectDraftPrefs();
  const [selectedRatio, setSelectedRatio] = useState<AspectRatioType>(initialDraftPrefs.aspectRatio);
  const [slideCount, setSlideCount] = useState(initialDraftPrefs.slideCount);
  const [bgColor, setBgColor] = useState(initialDraftPrefs.backgroundColor);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createInitialTab, setCreateInitialTab] = useState<CreateProjectTab>('chooser');
  const [showHelpModal, setShowHelpModal] = useState(false);

  const [contentPlans, setContentPlans] = useState<ContentPlanItem[]>([]);
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);

  useEffect(() => {
    saveNewProjectDraftPrefs({
      aspectRatio: selectedRatio,
      slideCount,
      backgroundColor: bgColor,
    });
  }, [selectedRatio, slideCount, bgColor]);

  useEffect(() => {
    let active = true;
    const refresh = () => {
      loadContentPlans().then((list) => {
        if (active) setContentPlans(list);
      });
    };
    refresh();
    const onVis = () => {
      if (document.visibilityState === 'visible') refresh();
    };
    window.addEventListener('pageshow', refresh);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      active = false;
      window.removeEventListener('pageshow', refresh);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  const openCreate = (tab: CreateProjectTab = 'chooser', defaultSlides?: number) => {
    if (typeof defaultSlides === 'number') setSlideCount(defaultSlides);
    setCreateInitialTab(tab);
    setShowCreateModal(true);
  };

  const handleOpenTemplate = (tmpl: TemplateCatalogItem) => {
    trackEvent('open_template', {
      template_id: tmpl.id,
      mode: tmpl.mode,
      category: tmpl.category,
      slides: tmpl.slides,
    });
    navigate(`/editor?template=${encodeURIComponent(tmpl.id)}`);
  };

  const weekDays = useMemo(() => buildCurrentWeek(new Date()), []);
  const weekIsoSet = useMemo(() => new Set(weekDays.map((d) => d.iso)), [weekDays]);
  const weekRangeLabel = `${weekDays[0].shortLabel} – ${weekDays[6].shortLabel}`;

  const postsByDay = useMemo(() => {
    const map = new Map<string, ContentPlanItem[]>();
    for (const item of contentPlans) {
      if (!item.scheduledDate || !weekIsoSet.has(item.scheduledDate)) continue;
      const list = map.get(item.scheduledDate) || [];
      list.push(item);
      map.set(item.scheduledDate, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => (a.scheduledTime || '18:00').localeCompare(b.scheduledTime || '18:00'));
    }
    return map;
  }, [contentPlans, weekIsoSet]);

  const visibleWeekPosts = useMemo(() => {
    if (selectedDayIso) {
      return postsByDay.get(selectedDayIso) || [];
    }
    return weekDays.flatMap((d) => postsByDay.get(d.iso) || []);
  }, [selectedDayIso, postsByDay, weekDays]);

  const popularTemplates = useMemo(() => {
    const picks = ['ft-her-soft-launch', 'coquette-ribbon-diary', 'paris-editorial', 'y2k-digicam-flash'];
    return picks
      .map((id) => TEMPLATES_CATALOG.find((t) => t.id === id))
      .filter((t): t is TemplateCatalogItem => Boolean(t));
  }, []);

  const firstName = useMemo(() => {
    const full =
      (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
      (typeof user?.user_metadata?.name === 'string' && user.user_metadata.name) ||
      '';
    if (full.trim()) return full.trim().split(/\s+/)[0];
    if (user?.email) return user.email.split('@')[0];
    return '';
  }, [user]);

  const quickActions: {
    id: string;
    label: string;
    sublabel: string;
    icon: React.ElementType;
    onClick: () => void;
  }[] = [
    {
      id: 'photo',
      label: 'Photo',
      sublabel: 'Direct edit',
      icon: ImageIcon,
      onClick: () => openCreate('photo', 0),
    },
    {
      id: 'carousel',
      label: 'Carousel',
      sublabel: 'Multi-slide',
      icon: Layers,
      onClick: () => openCreate('photo', Math.max(2, slideCount || 3)),
    },
    {
      id: 'video',
      label: 'Video',
      sublabel: 'Timeline & MP4',
      icon: Film,
      onClick: () => openCreate('video'),
    },
    {
      id: 'templates',
      label: 'Templates',
      sublabel: `${TEMPLATES_CATALOG.length} layouts`,
      icon: LayoutTemplate,
      onClick: () => navigate('/templates'),
    },
  ];

  return (
    <div
      data-page="app-home"
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 horizon-liquid-bg text-slate-900 dark:text-slate-100"
    >
      <AppShellNav
        activeTab="home"
        onOpenCreate={() => openCreate('chooser')}
        onOpenHelp={() => setShowHelpModal(true)}
      />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-12 space-y-7 sm:space-y-9">
        {/* Personalized Greeting */}
        <section className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-[#0492c2] dark:text-[#38bdf8]">
              {firstName ? `Welcome back, ${firstName}` : 'Horizon Studio'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight mt-0.5">
              What are you creating today?
            </h1>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 dark:text-slate-400">
            Stored on device · Free Plan
          </span>
        </section>

        {/* Classic Hero Create Banner (4-option chooser modal) + Quick Start */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          <button
            type="button"
            data-action="create-new-project"
            onClick={() => openCreate('chooser')}
            className="group relative lg:col-span-7 overflow-hidden rounded-[2rem] p-7 sm:p-9 text-white text-center flex flex-col items-center justify-center gap-3 transition-all hover:scale-[1.01] active:scale-[0.985] horizon-glass-cta"
          >
            <span className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/15 transition-transform duration-500 group-hover:scale-110" />
            <span className="pointer-events-none absolute -left-16 -bottom-20 h-56 w-56 rounded-full bg-white/10" />
            <span className="pointer-events-none absolute right-10 bottom-2 h-24 w-24 rounded-full bg-white/10" />

            <span className="relative z-10 w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-white/80 bg-white/15 flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:rotate-90">
              <Plus className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.5]" />
            </span>

            <div className="relative z-10 space-y-1">
              <span className="block text-xl sm:text-2xl font-extrabold tracking-tight">
                Create New Project
              </span>
              <span className="block text-xs sm:text-sm font-medium text-white/85">
                Start from an idea, edit photos or videos, or schedule a post
              </span>
            </div>

            <div className="relative z-10 flex flex-wrap items-center justify-center gap-2 mt-1">
              <span className="px-2.5 py-1 rounded-full bg-white/20 text-[10px] font-bold">
                Idea
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/20 text-[10px] font-bold">
                Photo
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/20 text-[10px] font-bold">
                Video
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/20 text-[10px] font-bold">
                Schedule
              </span>
            </div>
          </button>

          {/* Quick Action Buttons — open tonal surface, no stacked inner borders */}
          <div className="lg:col-span-5 rounded-[2rem] p-5 sm:p-6 flex flex-col justify-center horizon-glass">
            <p className="hidden lg:block text-sm font-semibold text-slate-500 dark:text-slate-400 mb-4">
              Quick start
            </p>
            <div className="grid grid-cols-4 lg:grid-cols-2 gap-3 sm:gap-3.5">
              {quickActions.map(({ id, label, sublabel, icon: Icon, onClick }) => (
                <button
                  key={id}
                  type="button"
                  data-quick-action={id}
                  onClick={onClick}
                  className="group flex flex-col lg:flex-row items-center lg:gap-3.5 gap-2 lg:p-3 lg:rounded-2xl transition-all active:scale-95 text-center lg:text-left lg:hover:bg-slate-900/[0.035] lg:dark:hover:bg-white/[0.06]"
                >
                  <span className="w-14 h-14 lg:w-11 lg:h-11 rounded-full flex items-center justify-center transition-all group-hover:scale-105 shrink-0 horizon-glass-btn text-[#0492c2] dark:text-[#38bdf8]">
                    <Icon className="w-5 h-5" strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs sm:text-sm font-semibold leading-tight truncate">
                      {label}
                    </span>
                    <span className="hidden lg:block text-xs text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {sublabel}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Weekly Calendar & Scheduled Posts */}
        <section
          data-section="weekly-calendar"
          className="space-y-3"
        >
          <div className="flex items-center justify-between gap-2 px-1">
            <div>
              <h2 className="text-base sm:text-lg font-bold tracking-tight">This Week</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">{weekRangeLabel}</p>
            </div>
            <div className="flex items-center gap-3">
              {selectedDayIso && (
                <button
                  type="button"
                  onClick={() => setSelectedDayIso(null)}
                  className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                >
                  Show week
                </button>
              )}
              <Link
                to="/calendar"
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0492c2] dark:text-[#38bdf8] hover:underline"
              >
                Full Calendar
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>

          <div className="horizon-list-group overflow-hidden">
            {/* 7-day strip */}
            <div className="grid grid-cols-7 px-2 py-3 sm:px-4 sm:py-3.5">
              {weekDays.map((day) => {
                const dayPosts = postsByDay.get(day.iso) || [];
                const isSelected = selectedDayIso === day.iso;
                return (
                  <button
                    key={day.iso}
                    type="button"
                    data-week-day={day.iso}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedDayIso((prev) => (prev === day.iso ? null : day.iso))}
                    className={`flex flex-col items-center gap-1.5 py-2 rounded-2xl transition-colors ${
                      isSelected
                        ? 'bg-[#0492c2]/12 dark:bg-[#38bdf8]/16'
                        : 'hover:bg-slate-900/[0.035] dark:hover:bg-white/[0.04]'
                    }`}
                  >
                    <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                      {day.weekday}
                    </span>
                    <span
                      className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold tabular-nums transition-colors ${
                        day.isToday
                          ? 'bg-[#0492c2] text-white'
                          : isSelected
                            ? 'text-[#0492c2] dark:text-[#38bdf8]'
                            : 'text-slate-800 dark:text-slate-100'
                      }`}
                    >
                      {day.dayNum}
                    </span>
                    <span className="flex items-center justify-center gap-1 h-1.5">
                      {dayPosts.slice(0, 3).map((post) => {
                        const stageMeta =
                          WORKFLOW_STAGES.find((s) => s.id === post.stage) || WORKFLOW_STAGES[0];
                        return (
                          <span
                            key={post.id}
                            className={`w-1.5 h-1.5 rounded-full ${stageMeta.dotClass}`}
                          />
                        );
                      })}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Scheduled posts list for the week (or tapped day) */}
            <div className="border-t border-slate-200/45 dark:border-white/[0.06]">
              {visibleWeekPosts.length > 0 ? (
                <div className="divide-y divide-slate-200/45 dark:divide-white/[0.06]">
                  {visibleWeekPosts.map((post) => {
                    const stageMeta =
                      WORKFLOW_STAGES.find((s) => s.id === post.stage) || WORKFLOW_STAGES[0];
                    const platformMeta = PLATFORM_META[post.platform];
                    return (
                      <Link
                        key={post.id}
                        to="/calendar"
                        className="flex items-center justify-between gap-3 px-4 py-3.5 hover:bg-white/45 dark:hover:bg-white/[0.04] transition-colors"
                      >
                        <div className="flex items-center gap-3 min-w-0 flex-1">
                          <span className={`w-2 h-2 rounded-full shrink-0 ${stageMeta.dotClass}`} />
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <p className="text-sm font-semibold truncate">{post.title}</p>
                            <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                              {formatIsoShort(post.scheduledDate)}
                              {post.scheduledTime ? ` · ${post.scheduledTime}` : ''}
                              {' · '}
                              {platformMeta.label}
                              {' · '}
                              {stageMeta.shortLabel}
                            </p>
                          </div>
                        </div>
                        <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                      </Link>
                    );
                  })}
                </div>
              ) : (
                <div className="px-4 py-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-center sm:text-left">
                  <div className="flex flex-col sm:flex-row items-center gap-2.5">
                    <Calendar className="w-4 h-4 text-slate-400 shrink-0" />
                    <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                      {selectedDayIso
                        ? `No posts scheduled for ${formatIsoShort(selectedDayIso)}.`
                        : 'No posts scheduled for this week yet.'}
                    </p>
                  </div>
                  <Link
                    to="/calendar"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-full horizon-glass-btn text-xs font-semibold text-[#0492c2] dark:text-[#38bdf8] shrink-0"
                  >
                    Schedule a post
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Templates Section: compact button on mobile, 4-card grid on desktop */}
        <section className="space-y-4">
          <button
            type="button"
            data-nav-templates-mobile
            onClick={() => navigate('/templates')}
            className="md:hidden w-full horizon-list-group px-4 py-4 flex items-center justify-between gap-3 text-left transition-colors active:scale-[0.99]"
          >
            <div className="flex items-center gap-3.5 min-w-0">
              <span className="w-10 h-10 rounded-full bg-[#0492c2]/12 text-[#0492c2] dark:text-[#38bdf8] flex items-center justify-center shrink-0">
                <LayoutTemplate className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold truncate">Browse Templates</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {TEMPLATES_CATALOG.length} ready-made carousel &amp; photo layouts
                </p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-[#0492c2] dark:text-[#38bdf8] shrink-0" />
          </button>

          <div className="hidden md:block space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">Popular Templates</h2>
              <button
                type="button"
                data-nav-templates
                onClick={() => navigate('/templates')}
                className="inline-flex items-center gap-1 text-xs font-bold text-[#0492c2] dark:text-[#38bdf8] hover:underline"
              >
                See All
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
              {popularTemplates.map((tmpl) => (
                <TemplateCard
                  key={tmpl.id}
                  template={tmpl}
                  onSelect={handleOpenTemplate}
                />
              ))}
            </div>
          </div>
        </section>

        {/* Compact Legal Footer */}
        <footer className="pt-6 border-t border-slate-200/80 dark:border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
          <span>Horizon Studio from LightWayCo · Stored locally on your device</span>
          <div className="flex items-center gap-4">
            <Link to="/privacy" data-footer-privacy className="hover:underline">
              Privacy Policy
            </Link>
            <Link to="/terms" data-footer-terms className="hover:underline">
              Terms of Service
            </Link>
          </div>
        </footer>
      </main>

      {showCreateModal && (
        <NewProjectModal
          initialTab={createInitialTab}
          selectedRatio={selectedRatio}
          setSelectedRatio={setSelectedRatio}
          slideCount={slideCount}
          setSlideCount={setSlideCount}
          bgColor={bgColor}
          setBgColor={setBgColor}
          onClose={() => setShowCreateModal(false)}
        />
      )}

      {showHelpModal && (
        <TutorialModal
          onClose={() => {
            markTutorialSeen();
            setShowHelpModal(false);
          }}
        />
      )}

      <PWAInstallPrompt />
    </div>
  );
};
