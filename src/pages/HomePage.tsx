import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Image as ImageIcon,
  Layers,
  Film,
  LayoutTemplate,
  Trash2,
  ArrowRight,
  Clock,
  FolderOpen,
  Sparkles,
} from 'lucide-react';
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
import { DoomTriggerButton } from '../components/Branding/DoomTriggerButton';
import {
  DoomDecreeOverlay,
  DoomEffectBurst,
  playDoomDecreeAudio,
} from '../components/Effects/DoomDecreeOverlay';
import { DOOMSDAY_EVENT_ENABLED } from '../data/doomsdayAssets';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';
import { trackEvent } from '../utils/analytics';

type ProjectFilter = 'all' | 'photo' | 'carousel' | 'video';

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
  const [searchParams, setSearchParams] = useSearchParams();
  const { isDoomsday, setSiteLook } = useTheme();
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
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>('all');

  const [doomQuaking, setDoomQuaking] = useState(false);
  const [doomBurst, setDoomBurst] = useState<DoomEffectBurst>(null);
  const prevDoomRef = useRef(isDoomsday);
  const skipNextAutoRewindRef = useRef(false);
  const projectsRef = useRef<HTMLElement>(null);

  const isProjectsTab = searchParams.get('view') === 'projects';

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

  useEffect(() => {
    if (isProjectsTab) {
      window.setTimeout(() => {
        projectsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    }
  }, [isProjectsTab]);

  useEffect(() => {
    if (prevDoomRef.current && !isDoomsday) {
      if (skipNextAutoRewindRef.current) {
        skipNextAutoRewindRef.current = false;
      } else {
        playDoomDecreeAudio('rewind');
        setDoomBurst({
          id: Date.now(),
          mode: 'rewind',
          x: typeof window !== 'undefined' ? window.innerWidth / 2 : 300,
          y: 36,
        });
      }
    }
    prevDoomRef.current = isDoomsday;
  }, [isDoomsday]);

  useEffect(() => {
    if (isDoomsday) document.documentElement.setAttribute('data-doom-decree', 'active');
    else document.documentElement.removeAttribute('data-doom-decree');
    return () => document.documentElement.removeAttribute('data-doom-decree');
  }, [isDoomsday]);

  const handleToggleDoomDecree = (origin?: { x: number; y: number }) => {
    const nextDoom = !isDoomsday;
    if (!nextDoom) skipNextAutoRewindRef.current = true;
    playDoomDecreeAudio(nextDoom ? 'summon' : 'rewind');
    setDoomBurst({
      id: Date.now(),
      mode: nextDoom ? 'summon' : 'rewind',
      x: origin?.x ?? window.innerWidth / 2,
      y: origin?.y ?? window.innerHeight / 2,
    });
    setSiteLook(nextDoom ? 'doomsday' : 'classic');
    setDoomQuaking(true);
    window.setTimeout(() => setDoomQuaking(false), 380);
  };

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

  const unifiedProjects = useMemo<UnifiedProjectItem[]>(() => {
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
      .filter((item) => projectFilter === 'all' || item.kind === projectFilter);
  }, [recentProjects, recentVideos, projectFilter]);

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

  const filterPills: { id: ProjectFilter; label: string; icon: React.ElementType }[] = [
    { id: 'all', label: 'All', icon: FolderOpen },
    { id: 'photo', label: 'Photos', icon: ImageIcon },
    { id: 'carousel', label: 'Carousels', icon: Layers },
    { id: 'video', label: 'Videos', icon: Film },
  ];

  const totalProjects = recentProjects.length + recentVideos.length;

  return (
    <div
      data-page="app-home"
      className={`min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 ${
        isDoomsday
          ? 'bg-[#050606] text-[#DBD8CC]'
          : 'bg-slate-50/70 dark:bg-[#070b14] text-slate-900 dark:text-slate-100'
      }`}
    >
      <AppShellNav
        activeTab={isProjectsTab ? 'projects' : 'home'}
        onSelectProjects={() => {
          setSearchParams({ view: 'projects' }, { replace: true });
          projectsRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }}
        onOpenCreate={() => openCreate('photo')}
        onOpenHelp={() => setShowHelpModal(true)}
      />

      <main
        className={`flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-12 space-y-7 sm:space-y-9 ${
          doomQuaking ? 'horizon-doom-quake' : ''
        }`}
      >
        {/* Subtle personalized greeting */}
        <section className="flex items-end justify-between gap-4">
          <div>
            <p
              className={`text-xs font-semibold ${
                isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2] dark:text-[#38bdf8]'
              }`}
            >
              {firstName ? `Welcome back, ${firstName}` : 'Horizon Studio'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
              What are you creating today?
            </h1>
          </div>
          <span
            className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${
              isDoomsday
                ? 'bg-[#152416] text-[#4ade80] border-[#1D761C]/50'
                : 'bg-white dark:bg-slate-900 text-slate-500 dark:text-slate-400 border-slate-200 dark:border-slate-800'
            }`}
          >
            <Sparkles className="w-3 h-3 text-[#0492c2]" />
            Local-only · Free Plan
          </span>
        </section>

        {/* Hero Create Banner + Quick Actions (ClipCraft-inspired, Horizon Cyan palette) */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
          {/* Primary Create New Project Gradient Banner */}
          <button
            type="button"
            data-action="create-new-project"
            onClick={() => openCreate('photo')}
            className={`group relative lg:col-span-7 overflow-hidden rounded-[1.75rem] p-7 sm:p-9 text-white text-center flex flex-col items-center justify-center gap-3 shadow-xl transition-all hover:scale-[1.01] active:scale-[0.985] ${
              isDoomsday
                ? 'bg-gradient-to-br from-[#0c2610] via-[#1D761C] to-[#0f3d16] shadow-[#1D761C]/35 border border-[#4ade80]/30'
                : 'bg-gradient-to-br from-[#0284c7] via-[#0492c2] to-[#06b6d4] shadow-[#0492c2]/25'
            }`}
          >
            {/* Layered decorative wave arcs */}
            <span className="pointer-events-none absolute -right-14 -top-14 h-48 w-48 rounded-full bg-white/15 blur-sm transition-transform duration-500 group-hover:scale-110" />
            <span className="pointer-events-none absolute -left-16 -bottom-20 h-56 w-56 rounded-full bg-white/10" />
            <span className="pointer-events-none absolute right-10 bottom-2 h-24 w-24 rounded-full bg-white/10" />

            <span className="relative z-10 w-14 h-14 sm:w-16 sm:h-16 rounded-full border-2 border-white/80 bg-white/15 backdrop-blur-sm flex items-center justify-center shadow-lg transition-transform duration-300 group-hover:rotate-90">
              <Plus className="w-7 h-7 sm:w-8 sm:h-8 stroke-[2.5]" />
            </span>

            <div className="relative z-10 space-y-1">
              <span className="block text-xl sm:text-2xl font-extrabold tracking-tight">
                Create New Project
              </span>
              <span className="block text-xs sm:text-sm font-medium text-white/85">
                Start a photo, carousel, or video project
              </span>
            </div>

            <div className="relative z-10 flex items-center gap-2 mt-1">
              <span className="px-2.5 py-1 rounded-full bg-white/18 text-[10px] font-bold backdrop-blur-sm">
                Photo
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/18 text-[10px] font-bold backdrop-blur-sm">
                Carousel
              </span>
              <span className="px-2.5 py-1 rounded-full bg-white/18 text-[10px] font-bold backdrop-blur-sm">
                Video
              </span>
            </div>
          </button>

          {/* Quick Action Circular Buttons (4 equal options) */}
          <div
            className={`lg:col-span-5 rounded-[1.75rem] border p-5 sm:p-6 flex flex-col justify-center ${
              isDoomsday
                ? 'bg-[#090d0a] border-[#585855]/40'
                : 'bg-white dark:bg-slate-900/80 border-slate-200/80 dark:border-slate-800/80'
            }`}
          >
            <p className="hidden lg:block text-xs font-bold uppercase tracking-wider text-slate-400 mb-4">
              Quick Start
            </p>
            <div className="grid grid-cols-4 lg:grid-cols-2 gap-3 sm:gap-4">
              {quickActions.map(({ id, label, sublabel, icon: Icon, onClick }) => (
                <button
                  key={id}
                  type="button"
                  data-quick-action={id}
                  onClick={onClick}
                  className="group flex flex-col lg:flex-row items-center lg:gap-3.5 gap-2 lg:p-3 lg:rounded-2xl lg:border transition-all active:scale-95 text-center lg:text-left border-transparent lg:hover:border-[#0492c2]/35 lg:bg-slate-50/80 lg:dark:bg-slate-800/50"
                >
                  <span
                    className={`w-14 h-14 lg:w-12 lg:h-12 rounded-full flex items-center justify-center border transition-all group-hover:scale-105 shrink-0 ${
                      isDoomsday
                        ? 'bg-[#152416] border-[#1D761C]/50 text-[#4ade80]'
                        : 'bg-slate-100 dark:bg-slate-800 border-slate-200/70 dark:border-slate-700 text-[#0492c2] dark:text-[#38bdf8] group-hover:bg-[#0492c2]/10'
                    }`}
                  >
                    <Icon className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2} />
                  </span>
                  <div className="min-w-0">
                    <span className="block text-xs sm:text-sm font-bold leading-tight truncate">
                      {label}
                    </span>
                    <span className="hidden lg:block text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {sublabel}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* Your Projects Section */}
        <section ref={projectsRef} id="your-projects" className="scroll-mt-20 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">Your Projects</h2>
              <span
                className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${
                  isDoomsday
                    ? 'bg-[#152416] text-[#4ade80]'
                    : 'bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {totalProjects}
              </span>
            </div>
            <button
              type="button"
              onClick={() => openCreate(projectFilter === 'video' ? 'video' : 'photo')}
              className={`text-xs font-bold inline-flex items-center gap-1 ${
                isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2] dark:text-[#38bdf8]'
              } hover:underline`}
            >
              <Plus className="w-3.5 h-3.5" />
              New
            </button>
          </div>

          {/* Filter Pills (All / Photos / Carousels / Videos) */}
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none">
            {filterPills.map(({ id, label, icon: Icon }) => {
              const active = projectFilter === id;
              return (
                <button
                  key={id}
                  type="button"
                  data-project-filter={id}
                  onClick={() => setProjectFilter(id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-all active:scale-95 ${
                    active
                      ? isDoomsday
                        ? 'bg-[#1D761C] text-white border-[#4ade80]/50 shadow-sm'
                        : 'bg-[#0492c2] text-white border-[#0492c2] shadow-sm'
                      : isDoomsday
                        ? 'bg-[#090d0a] text-[#9ca39b] border-[#585855]/45'
                        : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              );
            })}
          </div>

          {/* Projects List */}
          {unifiedProjects.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {unifiedProjects.map((item) => {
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
                        navigate(
                          isVideo
                            ? `/video?projectId=${encodeURIComponent(item.id)}`
                            : `/editor?projectId=${encodeURIComponent(item.id)}`
                        );
                      }
                    }}
                    className={`group flex items-center gap-3.5 p-3 rounded-2xl border cursor-pointer transition-all hover:shadow-md ${
                      isDoomsday
                        ? 'bg-[#090d0a] border-[#585855]/40 hover:border-[#4ade80]/60'
                        : 'bg-white dark:bg-slate-900 border-slate-200/80 dark:border-slate-800 hover:border-[#0492c2]/50'
                    }`}
                  >
                    {/* Thumbnail */}
                    <div
                      className={`w-16 h-16 rounded-xl overflow-hidden shrink-0 flex items-center justify-center border ${
                        isDoomsday
                          ? 'bg-gradient-to-br from-[#152416] to-[#050606] border-[#1D761C]/40'
                          : isVideo
                            ? 'bg-gradient-to-br from-[#0284c7] to-[#0f172a] border-slate-700/20'
                            : 'bg-gradient-to-br from-sky-100 to-cyan-50 dark:from-slate-800 dark:to-slate-900 border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      {item.kind !== 'video' && item.thumbnailUrl ? (
                        <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                      ) : isVideo ? (
                        <Film className="w-6 h-6 text-white/90" />
                      ) : item.kind === 'carousel' ? (
                        <Layers className="w-6 h-6 text-[#0492c2]" />
                      ) : (
                        <ImageIcon className="w-6 h-6 text-[#0492c2]" />
                      )}
                    </div>

                    {/* Metadata */}
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="text-sm font-bold truncate">{item.title}</p>
                      <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                            isVideo
                              ? 'bg-cyan-500/15 text-[#0492c2] dark:text-[#38bdf8]'
                              : item.kind === 'carousel'
                                ? 'bg-sky-500/15 text-sky-600 dark:text-sky-300'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {item.kind === 'video'
                            ? `Video · ${formatTimeUs(item.durationUs)}`
                            : item.kind === 'carousel'
                              ? `Carousel · ${item.slideCount} slides`
                              : `Photo · ${item.aspectRatio}`}
                        </span>
                      </div>
                      <p className="flex items-center gap-1 text-[10px] text-slate-400">
                        <Clock className="w-3 h-3" />
                        {formatUpdatedLabel(item.updatedAt)}
                      </p>
                    </div>

                    {/* Delete */}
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
            <div
              className={`rounded-3xl border border-dashed p-8 sm:p-10 text-center space-y-3 ${
                isDoomsday
                  ? 'border-[#585855]/45 bg-[#090d0a]/60'
                  : 'border-slate-300/80 dark:border-slate-800 bg-white/60 dark:bg-slate-900/40'
              }`}
            >
              <p className="text-sm font-bold">
                {projectFilter === 'all' ? 'No projects on this device yet' : `No ${projectFilter} projects yet`}
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                Everything you create is saved locally in your browser—start with a photo, carousel, or video.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => openCreate('photo', 0)}
                  className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white ${
                    isDoomsday ? 'bg-[#1D761C]' : 'bg-[#0492c2]'
                  }`}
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

        {/* Popular Templates Row (ClipCraft middle-screen vibe) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">Popular Templates</h2>
            <button
              type="button"
              data-nav-templates
              onClick={() => navigate('/templates')}
              className={`inline-flex items-center gap-1 text-xs font-bold ${
                isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2] dark:text-[#38bdf8]'
              } hover:underline`}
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
                isDoomsday={isDoomsday}
              />
            ))}
          </div>
        </section>

        {/* Optional Doomsday Event Trigger (compact, non-intrusive) */}
        {DOOMSDAY_EVENT_ENABLED && (
          <section className="flex items-center justify-start">
            <DoomTriggerButton
              active={isDoomsday}
              onTrigger={handleToggleDoomDecree}
              compact
            />
          </section>
        )}

        {/* Compact Legal Footer */}
        <footer
          className={`pt-6 border-t flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400 ${
            isDoomsday ? 'border-[#585855]/30' : 'border-slate-200/80 dark:border-slate-800/80'
          }`}
        >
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
          isDoomsday={isDoomsday}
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

      <DoomDecreeOverlay burst={doomBurst} />
      {!isDoomsday && <PWAInstallPrompt />}
    </div>
  );
};
