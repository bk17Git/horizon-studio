import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Image as ImageIcon,
  Layers,
  Film,
  LayoutTemplate,
  Trash2,
  ArrowRight,
  Clock,
  Sparkles,
  Calendar,
  Send,
  MoreVertical,
  User,
  Menu,
} from 'lucide-react';
import { computeWorkflowStats, loadContentPlans } from '../utils/workflowStorage';
import { ContentPlanItem } from '../types/workflow';
import { IdeaScriptComposer } from '../components/Workflow/IdeaScriptComposer';
import { ThemeToggle } from '../components/ThemeToggle/ThemeToggle';
import { AspectRatioType } from '../types/scrl';
import { SavedVideoProjectMeta } from '../types/video';
import {
  loadSavedProjects,
  deleteSavedProject,
  SavedProjectMeta,
  markTutorialSeen,
  readNewProjectDraftPrefs,
  saveNewProjectDraftPrefs,
} from '../utils/storage';
import {
  loadSavedVideoProjects,
  deleteSavedVideoProject,
} from '../utils/videoStorage';
import { formatTimeUs } from '../engine/time';
import { TEMPLATES_CATALOG, TemplateCatalogItem } from '../data/templatePresets';
import { TemplateCard } from '../components/Templates/TemplateCard';
import { AppShellNav } from '../components/Navigation/AppShellNav';
import { NewProjectModal, CreateProjectTab } from '../components/Modals/NewProjectModal';
import { TutorialModal } from '../components/Modals/TutorialModal';
import { PWAInstallPrompt } from '../components/PWA/PWAInstallPrompt';
import { useAuth } from '../context/AuthContext';
import { trackEvent } from '../utils/analytics';

type UnifiedProjectItem =
  | {
      kind: 'photo' | 'carousel';
      id: string;
      title: string;
      updatedAt: number;
      aspectRatio: string;
      slideCount: number;
      thumbnailUrl?: string;
    }
  | {
      kind: 'video';
      id: string;
      title: string;
      updatedAt: number;
      aspectRatio: string;
      durationUs: number;
    };

function formatUpdatedLabel(ts: number): string {
  if (!ts) return 'Saved locally';
  try {
    return new Date(ts).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return 'Saved locally';
  }
}

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();

  const initialDraftPrefs = readNewProjectDraftPrefs();
  const [selectedRatio, setSelectedRatio] = useState<AspectRatioType>(initialDraftPrefs.aspectRatio);
  const [slideCount, setSlideCount] = useState(initialDraftPrefs.slideCount);
  const [bgColor, setBgColor] = useState(initialDraftPrefs.backgroundColor);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createInitialTab, setCreateInitialTab] = useState<CreateProjectTab>('photo');
  const [showHelpModal, setShowHelpModal] = useState(false);

  const [recentProjects, setRecentProjects] = useState<SavedProjectMeta[]>([]);
  const [recentVideos, setRecentVideos] = useState<SavedVideoProjectMeta[]>([]);
  const [contentPlans, setContentPlans] = useState<ContentPlanItem[]>([]);
  const [mobileMenuId, setMobileMenuId] = useState<string | null>(null);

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
      loadSavedProjects().then((list) => {
        if (active) setRecentProjects(list);
      });
      loadSavedVideoProjects().then((list) => {
        if (active) setRecentVideos(list);
      });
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

  const openCreate = (tab: CreateProjectTab = 'photo', defaultSlides?: number) => {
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

  const handleDeleteProject = async (item: UnifiedProjectItem, e: React.MouseEvent) => {
    e.stopPropagation();
    if (item.kind === 'video') {
      await deleteSavedVideoProject(item.id);
      setRecentVideos((prev) => prev.filter((v) => v.id !== item.id));
    } else {
      await deleteSavedProject(item.id);
      setRecentProjects((prev) => prev.filter((p) => p.id !== item.id));
    }
  };

  const recentPreview = useMemo<UnifiedProjectItem[]>(() => {
    const photos: UnifiedProjectItem[] = recentProjects.map((p) => {
      const firstImg = p.state.layers.find(
        (l): l is Extract<typeof l, { type: 'image' }> => l.type === 'image' && Boolean(l.src)
      );
      return {
        kind: p.slideCount === 0 ? 'photo' : 'carousel',
        id: p.id,
        title: p.title || (p.slideCount === 0 ? 'Direct Photo' : 'Untitled Carousel'),
        updatedAt: p.updatedAt || 0,
        aspectRatio: p.aspectRatio,
        slideCount: p.slideCount,
        thumbnailUrl: firstImg?.src,
      };
    });
    const videos: UnifiedProjectItem[] = recentVideos.map((v) => ({
      kind: 'video',
      id: v.id,
      title: v.title || 'Untitled Video',
      updatedAt: v.updatedAt || 0,
      aspectRatio: v.aspectRatio,
      durationUs: v.durationUs,
    }));
    return [...photos, ...videos]
      .sort((a, b) => b.updatedAt - a.updatedAt)
      .slice(0, 4);
  }, [recentProjects, recentVideos]);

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

  const totalProjects = recentProjects.length + recentVideos.length;
  const workflowStats = useMemo(() => computeWorkflowStats(contentPlans), [contentPlans]);

  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string' &&
    user.user_metadata.avatar_url.startsWith('https://')
      ? user.user_metadata.avatar_url
      : null;

  return (
    <div
      data-page="app-home"
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 bg-slate-50/70 dark:bg-[#070b14] text-slate-900 dark:text-slate-100"
    >
      <AppShellNav
        activeTab="home"
        hideMobileTopBar
        onOpenCreate={() => openCreate('photo')}
        onOpenHelp={() => setShowHelpModal(true)}
      />

      {/* ================= MOBILE-ONLY EDITORIAL IDEA-TO-SCRIPT HOME (< md) ================= */}
      <main
        data-mobile-home
        className="md:hidden flex-1 w-full max-w-md mx-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-28 space-y-6"
      >
        {/* Minimal Mobile Top Row: Avatar · Calendar Pill · Theme · Projects Menu */}
        <header className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => navigate('/profile')}
            aria-label="Open profile"
            className="w-10 h-10 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center shadow-xs shrink-0"
          >
            {avatarUrl ? (
              <img src={avatarUrl} alt="" className="w-full h-full object-cover" />
            ) : (
              <User className="w-4 h-4 text-[#0492c2]" />
            )}
          </button>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/calendar"
              className="h-9 px-3.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-xs font-bold inline-flex items-center gap-1.5 shadow-xs text-slate-800 dark:text-slate-100"
            >
              <Calendar className="w-3.5 h-3.5 text-[#0492c2]" />
              <span>Plan{workflowStats.scheduledThisMonth > 0 ? ` (${workflowStats.scheduledThisMonth})` : ''}</span>
            </Link>
            <ThemeToggle className="w-9 h-9 rounded-full" />
            <button
              type="button"
              onClick={() => navigate('/projects')}
              aria-label="All projects"
              className="w-9 h-9 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 flex items-center justify-center text-slate-700 dark:text-slate-200 shadow-xs"
            >
              <Menu className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Editorial Two-Line Display Headline */}
        <section className="space-y-0.5 pt-0.5">
          <h1 className="text-[2rem] leading-[1.08] tracking-tight">
            <span className="block font-medium text-slate-400 dark:text-slate-500">
              Make Every Idea
            </span>
            <span className="block font-extrabold text-slate-900 dark:text-white">
              Unforgettable
            </span>
          </h1>
        </section>

        {/* Hero Rough Idea -> Nourished Script Composer */}
        <IdeaScriptComposer
          variant="mobile-hero"
          onSaved={(saved) =>
            setContentPlans((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)])
          }
        />

        {/* Continue Editing 2-Up Visual Cards */}
        <section className="space-y-3 pt-1">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-tight">
              Continue <span className="font-normal text-slate-400 dark:text-slate-500">Editing</span>
            </h2>
            <Link
              to="/projects"
              className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0492c2]"
            >
              View all
            </Link>
          </div>

          {recentPreview.length > 0 ? (
            <div className="grid grid-cols-2 gap-3">
              {recentPreview.slice(0, 2).map((item) => {
                const isVideo = item.kind === 'video';
                const openTarget = isVideo
                  ? `/video?projectId=${encodeURIComponent(item.id)}`
                  : `/editor?projectId=${encodeURIComponent(item.id)}`;
                const menuOpen = mobileMenuId === item.id;
                return (
                  <div
                    key={`mob-${item.kind}-${item.id}`}
                    className="relative aspect-[4/3.6] rounded-[1.35rem] overflow-hidden border border-slate-200/80 dark:border-slate-800 shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => navigate(openTarget)}
                      className="w-full h-full block text-left relative"
                    >
                      {item.kind !== 'video' && item.thumbnailUrl ? (
                        <img
                          src={item.thumbnailUrl}
                          alt={item.title}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div
                          className={`w-full h-full flex items-center justify-center ${
                            isVideo
                              ? 'bg-gradient-to-br from-[#0284c7] via-[#0492c2] to-[#0f172a]'
                              : 'bg-gradient-to-br from-sky-200 via-cyan-100 to-slate-100 dark:from-slate-800 dark:via-[#0b2a3c] dark:to-slate-900'
                          }`}
                        >
                          {isVideo ? (
                            <Film className="w-8 h-8 text-white/80" />
                          ) : item.kind === 'carousel' ? (
                            <Layers className="w-8 h-8 text-[#0492c2]/80" />
                          ) : (
                            <ImageIcon className="w-8 h-8 text-[#0492c2]/80" />
                          )}
                        </div>
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent" />
                      <div className="absolute bottom-2.5 left-3 right-3 text-white">
                        <p className="text-xs font-extrabold truncate">{item.title}</p>
                        <p className="text-[10px] text-white/80 truncate">
                          {item.kind === 'video'
                            ? `Video · ${formatTimeUs(item.durationUs)}`
                            : item.kind === 'carousel'
                              ? `${item.slideCount} Slides · ${item.aspectRatio}`
                              : `Photo · ${item.aspectRatio}`}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      aria-label={`More options for ${item.title}`}
                      onClick={(e) => {
                        e.stopPropagation();
                        setMobileMenuId(menuOpen ? null : item.id);
                      }}
                      className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/90 text-slate-800 flex items-center justify-center shadow"
                    >
                      <MoreVertical className="w-3.5 h-3.5" />
                    </button>

                    {menuOpen && (
                      <div className="absolute top-10 right-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1 z-20 min-w-[96px]">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileMenuId(null);
                            navigate(openTarget);
                          }}
                          className="w-full px-3 py-1.5 text-left text-[11px] font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                        >
                          Open
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            setMobileMenuId(null);
                            void handleDeleteProject(item, e);
                          }}
                          className="w-full px-3 py-1.5 text-left text-[11px] font-bold text-rose-500 hover:bg-rose-500/10"
                        >
                          Delete
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => openCreate('photo', 0)}
                className="aspect-[4/3] rounded-[1.35rem] border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-3 flex flex-col items-center justify-center gap-1.5 text-center"
              >
                <ImageIcon className="w-5 h-5 text-[#0492c2]" />
                <span className="text-xs font-bold">New Photo</span>
              </button>
              <button
                type="button"
                onClick={() => openCreate('video')}
                className="aspect-[4/3] rounded-[1.35rem] border border-dashed border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/60 p-3 flex flex-col items-center justify-center gap-1.5 text-center"
              >
                <Film className="w-5 h-5 text-[#0492c2]" />
                <span className="text-xs font-bold">New Video</span>
              </button>
            </div>
          )}
        </section>

        {/* Trending Templates Horizontal Peek */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-extrabold tracking-tight">
              Trending <span className="font-normal text-slate-400 dark:text-slate-500">Templates</span>
            </h2>
            <button
              type="button"
              onClick={() => navigate('/templates')}
              className="text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-[#0492c2]"
            >
              View all
            </button>
          </div>
          <div className="flex gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 pb-1">
            {popularTemplates.map((tmpl) => (
              <button
                key={`mob-tmpl-${tmpl.id}`}
                type="button"
                onClick={() => handleOpenTemplate(tmpl)}
                className="w-[152px] shrink-0 rounded-[1.25rem] overflow-hidden border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 text-left shadow-xs"
              >
                <div className="h-24 w-full overflow-hidden relative bg-slate-100 dark:bg-slate-800">
                  <img src={tmpl.preview} alt={tmpl.name} className="w-full h-full object-cover" />
                </div>
                <div className="p-2.5">
                  <p className="text-[11px] font-bold truncate">{tmpl.name}</p>
                  <p className="text-[9px] text-slate-400">{tmpl.mode === 'single' ? 'Photo' : `${tmpl.slides} slides`}</p>
                </div>
              </button>
            ))}
          </div>
        </section>

        <footer className="flex items-center justify-center gap-4 text-[11px] text-slate-400 pt-1">
          <Link to="/privacy" className="hover:underline">Privacy Policy</Link>
          <span>·</span>
          <Link to="/terms" className="hover:underline">Terms of Service</Link>
        </footer>
      </main>

      {/* ================= DESKTOP LANDSCAPE HOME (2-COLUMN SPLIT md+) ================= */}
      <main className="hidden md:block flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-12 space-y-7 sm:space-y-9">
        {/* Personalized Greeting */}
        <section className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#0492c2] dark:text-[#38bdf8]">
              {firstName ? `Welcome back, ${firstName}` : 'Horizon Studio'}
            </p>
            <h1 className="text-3xl font-extrabold tracking-tight mt-0.5 leading-tight">
              <span className="font-medium text-slate-400 dark:text-slate-500">Make Every Idea </span>
              <span className="text-slate-900 dark:text-white">Unforgettable</span>
            </h1>
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800">
            <Sparkles className="w-3 h-3 text-[#0492c2]" />
            Local-only · Free Plan
          </span>
        </section>

        {/* Landscape 2-Column Hero: Idea->Script Composer (Left) + Create & Quick Tools (Right) */}
        <section
          data-desktop-hero-split
          className="grid grid-cols-1 md:grid-cols-12 gap-5 lg:gap-6 items-start"
        >
          {/* LEFT: Rough Idea -> Script Composer Box */}
          <div className="md:col-span-7 rounded-[1.75rem] border p-5 sm:p-6 bg-white dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800/80 shadow-sm">
            <IdeaScriptComposer
              variant="studio"
              onSaved={(saved) =>
                setContentPlans((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)])
              }
            />
          </div>

          {/* RIGHT: Create New Project + Quick Start Grid */}
          <div className="md:col-span-5 flex flex-col gap-4">
            <button
              type="button"
              data-action="create-new-project"
              onClick={() => openCreate('photo')}
              className="group relative overflow-hidden rounded-[1.75rem] p-6 text-white flex items-center justify-between gap-4 shadow-xl transition-all hover:scale-[1.01] active:scale-[0.985] bg-gradient-to-br from-[#0284c7] via-[#0492c2] to-[#06b6d4] shadow-[#0492c2]/25 text-left"
            >
              <span className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full bg-white/15 blur-sm transition-transform duration-500 group-hover:scale-110" />
              <div className="relative z-10 space-y-1 min-w-0">
                <span className="block text-xl font-extrabold tracking-tight">
                  Create New Project
                </span>
                <span className="block text-xs font-medium text-white/85">
                  Photo, seamless carousel, or video timeline
                </span>
                <div className="flex items-center gap-1.5 pt-1">
                  <span className="px-2 py-0.5 rounded-full bg-white/18 text-[10px] font-bold backdrop-blur-sm">
                    Photo
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white/18 text-[10px] font-bold backdrop-blur-sm">
                    Carousel
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-white/18 text-[10px] font-bold backdrop-blur-sm">
                    Video
                  </span>
                </div>
              </div>
              <span className="relative z-10 w-12 h-12 rounded-full border-2 border-white/80 bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:rotate-90 shrink-0">
                <Plus className="w-6 h-6 stroke-[2.5]" />
              </span>
            </button>

            <div className="rounded-[1.75rem] border p-5 flex flex-col justify-center bg-white dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800/80 shadow-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3.5">
                Quick Start
              </p>
              <div className="grid grid-cols-2 gap-3">
                {quickActions.map(({ id, label, sublabel, icon: Icon, onClick }) => (
                  <button
                    key={id}
                    type="button"
                    data-quick-action={id}
                    onClick={onClick}
                    className="group flex items-center gap-3 p-3 rounded-2xl border transition-all active:scale-95 text-left border-slate-200/70 dark:border-slate-800 hover:border-[#0492c2]/40 bg-slate-50/80 dark:bg-slate-800/50"
                  >
                    <span className="w-10 h-10 rounded-full flex items-center justify-center border transition-all group-hover:scale-105 shrink-0 bg-white dark:bg-slate-900 border-slate-200/70 dark:border-slate-700 text-[#0492c2] dark:text-[#38bdf8] group-hover:bg-[#0492c2]/10">
                      <Icon className="w-4 h-4" strokeWidth={2} />
                    </span>
                    <div className="min-w-0">
                      <span className="block text-sm font-bold leading-tight truncate">
                        {label}
                      </span>
                      <span className="block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                        {sublabel}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* Creator Workflow Pipeline Strip */}
        <section
          data-section="workflow-strip"
          className="rounded-3xl border border-slate-200/80 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5 shadow-sm space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-extrabold tracking-tight">Creator Workflow</h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Idea → Edit → Schedule → Publish
              </p>
            </div>
            <Link
              to="/calendar"
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0492c2] dark:text-[#38bdf8] hover:underline"
            >
              Open Calendar
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <Link
              to="/ideas"
              className="p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-[#0492c2]/45 transition-colors flex items-center gap-3"
            >
              <span className="w-9 h-9 rounded-xl bg-[#0492c2]/10 text-[#0492c2] flex items-center justify-center shrink-0">
                <Sparkles className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">1. Ideas</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {workflowStats.byStage.idea + workflowStats.byStage.scripting} saved
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => openCreate('photo')}
              className="p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-[#0492c2]/45 transition-colors flex items-center gap-3 text-left"
            >
              <span className="w-9 h-9 rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
                <Layers className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">2. Edit</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {totalProjects} local draft{totalProjects === 1 ? '' : 's'}
                </p>
              </div>
            </button>

            <Link
              to="/calendar"
              className="p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-[#0492c2]/45 transition-colors flex items-center gap-3"
            >
              <span className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 flex items-center justify-center shrink-0">
                <Calendar className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">3. Calendar</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {workflowStats.scheduledThisMonth} this month
                </p>
              </div>
            </Link>

            <Link
              to="/calendar"
              className="p-3 rounded-2xl border border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 hover:border-[#0492c2]/45 transition-colors flex items-center gap-3"
            >
              <span className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Send className="w-4 h-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-extrabold truncate">4. Publish</p>
                <p className="text-[10px] text-slate-500 dark:text-slate-400 truncate">
                  {workflowStats.publishedThisMonth} live · {workflowStats.streakDays}d streak
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* Compact Recent Projects (top 4 only — full manager lives at /projects) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">Recent Projects</h2>
              <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {totalProjects}
              </span>
            </div>
            <Link
              to="/projects"
              data-nav-see-all-projects
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0492c2] dark:text-[#38bdf8] hover:underline"
            >
              See All
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          {recentPreview.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {recentPreview.map((item) => {
                const isVideo = item.kind === 'video';
                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() =>
                      navigate(
                        isVideo
                          ? `/video?projectId=${encodeURIComponent(item.id)}`
                          : `/editor?projectId=${encodeURIComponent(item.id)}`
                      )
                    }
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(
                          isVideo
                            ? `/video?projectId=${encodeURIComponent(item.id)}`
                            : `/editor?projectId=${encodeURIComponent(item.id)}`
                        );
                      }
                    }}
                    className="group flex items-center gap-3.5 p-3 rounded-2xl border cursor-pointer transition-all hover:shadow-md bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-[#0492c2]/50"
                  >
                    <div
                      className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 flex items-center justify-center border ${
                        isVideo
                          ? 'bg-gradient-to-br from-[#0284c7] to-[#0f172a] border-slate-700/20'
                          : 'bg-gradient-to-br from-sky-100 to-cyan-50 dark:from-slate-800 dark:to-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {item.kind !== 'video' && item.thumbnailUrl ? (
                        <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                      ) : isVideo ? (
                        <Film className="w-5 h-5 text-white/90" />
                      ) : item.kind === 'carousel' ? (
                        <Layers className="w-5 h-5 text-[#0492c2]" />
                      ) : (
                        <ImageIcon className="w-5 h-5 text-[#0492c2]" />
                      )}
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <p className="text-sm font-bold truncate">{item.title}</p>
                      <p className="text-[11px] font-semibold text-[#0492c2] dark:text-[#38bdf8]">
                        {item.kind === 'video'
                          ? `Video · ${formatTimeUs(item.durationUs)}`
                          : item.kind === 'carousel'
                            ? `Carousel · ${item.slideCount} slides`
                            : `Photo · ${item.aspectRatio}`}
                      </p>
                      <p className="flex items-center gap-1 text-[10px] text-slate-400">
                        <Clock className="w-3 h-3" />
                        {formatUpdatedLabel(item.updatedAt)}
                      </p>
                    </div>

                    <button
                      type="button"
                      aria-label={`Delete ${item.title}`}
                      onClick={(e) => void handleDeleteProject(item, e)}
                      className="p-2 rounded-xl text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-3xl border border-dashed border-slate-300/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40 p-7 sm:p-9 text-center space-y-3">
              <p className="text-sm font-bold">No projects on this device yet</p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Everything you create is saved locally in your browser—start with a photo, carousel, or video.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openCreate('photo', 0)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white bg-[#0492c2]"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  New Photo
                </button>
                <button
                  type="button"
                  onClick={() => openCreate('video')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <Film className="w-3.5 h-3.5" />
                  New Video
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Popular Templates Row */}
        <section className="space-y-4">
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-stretch">
            {popularTemplates.map((tmpl) => (
              <TemplateCard
                key={tmpl.id}
                template={tmpl}
                onSelect={handleOpenTemplate}
              />
            ))}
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
