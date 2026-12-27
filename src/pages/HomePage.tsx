import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Plus,
  Image as ImageIcon,
  Layers,
  Film,
  LayoutTemplate,
  Trash2,
  ChevronRight,
  Clock,
  Play,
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

  const quickTools: {
    id: string;
    label: string;
    sublabel: string;
    icon: React.ElementType;
    bg: string;
    accent: string;
    onClick: () => void;
  }[] = [
    {
      id: 'photo',
      label: 'Photo',
      sublabel: 'Direct edit',
      icon: ImageIcon,
      bg: 'bg-[#efeafe] dark:bg-[#231b3c]',
      accent: 'text-[#7c61e2] dark:text-[#c9bafa]',
      onClick: () => openCreate('photo', 0),
    },
    {
      id: 'carousel',
      label: 'Carousel',
      sublabel: 'Multi-slide',
      icon: Layers,
      bg: 'bg-[#e8f3ff] dark:bg-[#19283f]',
      accent: 'text-[#4895dc] dark:text-[#9dd1fa]',
      onClick: () => openCreate('photo', Math.max(2, slideCount || 3)),
    },
    {
      id: 'video',
      label: 'Video',
      sublabel: 'Timeline & MP4',
      icon: Film,
      bg: 'bg-[#fdeaf1] dark:bg-[#331a2c]',
      accent: 'text-[#e86390] dark:text-[#f8a3bf]',
      onClick: () => openCreate('video'),
    },
    {
      id: 'templates',
      label: 'Templates',
      sublabel: `${TEMPLATES_CATALOG.length} layouts`,
      icon: LayoutTemplate,
      bg: 'bg-[#fff0ea] dark:bg-[#34211e]',
      accent: 'text-[#e07a64] dark:text-[#f9c3b8]',
      onClick: () => navigate('/templates'),
    },
  ];

  const totalProjects = recentProjects.length + recentVideos.length;

  return (
    <div
      data-page="app-home"
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 bg-[#faf8fb] dark:bg-[#0e0b16] text-[#1f1e24] dark:text-[#f5f2fa]"
    >
      {/* Subtle futuristic iridescent backdrop glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 opacity-70 dark:opacity-25"
        style={{
          background:
            'radial-gradient(ellipse 55% 40% at 85% 4%, rgba(244, 124, 164, 0.14), transparent 65%), radial-gradient(ellipse 50% 35% at 10% 10%, rgba(184, 166, 248, 0.16), transparent 65%)',
        }}
      />

      <AppShellNav
        activeTab="home"
        onOpenCreate={() => openCreate('photo')}
        onOpenHelp={() => setShowHelpModal(true)}
      />

      <main className="relative z-10 flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-12 space-y-7 sm:space-y-9">
        {/* Personalized Greeting */}
        <section className="flex items-end justify-between gap-4">
          <div>
            <p className="text-xs font-bold text-[#f47ca4]">
              {firstName ? `Welcome back, ${firstName}` : 'Horizon Studio'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5 text-[#1f1e24] dark:text-white">
              My Studio
            </h1>
          </div>
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[11px] font-bold bg-white/90 dark:bg-[#171324] border border-[#ece8f1] dark:border-[#2a233d] text-[#777382] dark:text-[#a9a2bc] shadow-tool">
            <Sparkles className="w-3 h-3 text-[#f47ca4]" />
            Local-only · Free Plan
          </span>
        </section>

        {/* Hero Iridescent Create Card + My Projects Showcase */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-baseline gap-2.5">
              <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">My Projects</h2>
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#9895a3]">
                {totalProjects} saved locally
              </span>
            </div>
            <button
              type="button"
              data-action="create-new-project"
              onClick={() => openCreate('photo')}
              className="inline-flex items-center gap-1 text-xs sm:text-sm font-bold text-[#f47ca4] hover:text-[#e86390] transition-colors"
            >
              <Plus className="w-4 h-4 stroke-[2.5]" />
              Create
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-5 items-stretch">
            {/* Primary Morfy-style Iridescent Create Card */}
            <button
              type="button"
              onClick={() => openCreate('photo')}
              className="group relative lg:col-span-5 overflow-hidden rounded-[2rem] p-6 sm:p-7 text-left flex items-center justify-between gap-4 bg-white dark:bg-[#171324] border border-[#ece8f1] dark:border-[#2a233d] shadow-morfy transition-all hover:scale-[1.01] active:scale-[0.985]"
            >
              {/* Soft iridescent glow */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 rounded-full blur-2xl opacity-70 transition-transform duration-500 group-hover:scale-110"
                style={{
                  background:
                    'radial-gradient(circle, rgba(244,124,164,0.34), rgba(184,166,248,0.28) 55%, rgba(139,198,248,0.18) 100%)',
                }}
              />
              <div className="relative z-10 space-y-2 min-w-0">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#fdeaf1] dark:bg-[#f47ca4]/20 text-[#e86390] dark:text-[#f8a3bf]">
                  New Canvas
                </span>
                <span className="block text-xl sm:text-2xl font-extrabold tracking-tight text-[#1f1e24] dark:text-white leading-tight">
                  Create New Project
                </span>
                <span className="block text-xs text-[#777382] dark:text-[#a9a2bc]">
                  Photo, seamless carousel, or video reel
                </span>
                <span className="inline-flex items-center gap-1.5 mt-1 px-4 py-2 rounded-full bg-gradient-to-r from-[#f47ca4] via-[#d792ee] to-[#8bc6f8] text-white text-xs font-bold shadow-morfy-rose">
                  <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
                  Start Creating
                </span>
              </div>

              <div className="relative z-10 w-20 h-20 sm:w-24 sm:h-24 shrink-0 horizon-liquid-orb" aria-hidden="true" />
            </button>

            {/* Recent Project Cards (horizontal scroll on mobile, 2x2 grid on desktop) */}
            <div className="lg:col-span-7 flex flex-col justify-between gap-3">
              {recentPreview.length > 0 ? (
                <>
                  <div className="flex sm:grid sm:grid-cols-2 gap-3 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none snap-x snap-mandatory">
                    {recentPreview.map((item, idx) => {
                      const isVideo = item.kind === 'video';
                      const coverBg = isVideo
                        ? 'from-[#f4c6e5] via-[#cbb9fb] to-[#a7d5fb]'
                        : item.kind === 'carousel'
                          ? 'from-[#d9e8ff] via-[#e4d9ff] to-[#fde5ef]'
                          : 'from-[#ffe4dc] via-[#fde5f0] to-[#ebe5ff]';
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
                          className="group snap-start shrink-0 w-[250px] sm:w-auto rounded-[1.6rem] p-2.5 border bg-white dark:bg-[#171324] border-[#ece8f1] dark:border-[#2a233d] shadow-morfy cursor-pointer transition-all hover:-translate-y-0.5 flex flex-col gap-2.5"
                        >
                          <div className="flex items-stretch gap-2 h-24">
                            <div
                              className={`relative flex-1 rounded-2xl overflow-hidden bg-gradient-to-br ${coverBg} flex items-center justify-center`}
                            >
                              {item.kind !== 'video' && item.thumbnailUrl ? (
                                <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                              ) : (
                                <span className="w-9 h-9 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center shadow-sm text-[#e86390]">
                                  {isVideo ? (
                                    <Play className="w-4 h-4 ml-0.5 fill-current" />
                                  ) : item.kind === 'carousel' ? (
                                    <Layers className="w-4 h-4" />
                                  ) : (
                                    <ImageIcon className="w-4 h-4" />
                                  )}
                                </span>
                              )}
                            </div>

                            {/* Signature Morfy Vertical "EDIT" Rose Pill on first card */}
                            {idx === 0 && (
                              <span className="w-7 rounded-xl bg-[#f47ca4] text-white flex items-center justify-center text-[8px] font-extrabold tracking-widest uppercase [writing-mode:vertical-rl] rotate-180 shrink-0 shadow-sm">
                                EDIT MORE
                              </span>
                            )}
                          </div>

                          <div className="flex items-center justify-between gap-2 px-1">
                            <div className="min-w-0">
                              <p className="text-[9px] font-bold uppercase tracking-wider text-[#9895a3] flex items-center gap-1">
                                <span className="text-[#f47ca4]">
                                  {isVideo
                                    ? `VIDEO · ${formatTimeUs(item.durationUs)}`
                                    : item.kind === 'carousel'
                                      ? `${item.slideCount} SLIDES`
                                      : `PHOTO · ${item.aspectRatio}`}
                                </span>
                                <span>·</span>
                                <Clock className="w-2.5 h-2.5" />
                                <span className="truncate">{formatUpdatedLabel(item.updatedAt)}</span>
                              </p>
                              <p className="text-xs sm:text-sm font-extrabold truncate mt-0.5 text-[#1f1e24] dark:text-white">
                                {item.title}
                              </p>
                            </div>
                            <button
                              type="button"
                              aria-label={`Delete ${item.title}`}
                              onClick={(e) => void handleDeleteProject(item, e)}
                              className="p-1.5 rounded-full text-[#9895a3] hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-1.5">
                      {recentPreview.map((item, i) => (
                        <span
                          key={item.id}
                          className={`h-1.5 rounded-full transition-all ${
                            i === 0 ? 'w-5 bg-[#f47ca4]' : 'w-1.5 bg-[#e6dbe6] dark:bg-[#2a233d]'
                          }`}
                        />
                      ))}
                    </div>
                    <Link
                      to="/projects"
                      data-nav-see-all-projects
                      className="inline-flex items-center gap-0.5 text-xs font-bold text-[#f47ca4] hover:text-[#e86390]"
                    >
                      All projects
                      <ChevronRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </>
              ) : (
                <div className="h-full rounded-[2rem] border border-dashed border-[#e5dce9] dark:border-[#2a233d] bg-white/70 dark:bg-[#171324]/60 p-7 flex flex-col items-center justify-center text-center gap-2">
                  <p className="text-sm font-extrabold">No projects on this device yet</p>
                  <p className="text-xs text-[#777382] dark:text-[#a9a2bc] max-w-xs">
                    Everything stays private in your browser. Start a photo, carousel, or video below.
                  </p>
                </div>
              )}
            </div>
          </div>
        </section>

        {/* Quick Tools Row (Morfy pastel "Character Voices" rainbow cards!) */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">Quick Tools</h2>
            <div className="flex items-center gap-1.5 text-[#777382] dark:text-[#a9a2bc]">
              <span className="w-6 h-6 rounded-full border border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#171324] flex items-center justify-center">
                <ChevronRight className="w-3.5 h-3.5 rotate-180 opacity-45" />
              </span>
              <span className="w-6 h-6 rounded-full border border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#171324] flex items-center justify-center">
                <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          <div className="grid grid-cols-4 gap-2.5 sm:gap-4">
            {quickTools.map(({ id, label, sublabel, icon: Icon, bg, accent, onClick }) => (
              <button
                key={id}
                type="button"
                data-quick-action={id}
                onClick={onClick}
                className={`group rounded-[1.5rem] sm:rounded-[1.8rem] p-3 sm:p-5 flex flex-col items-center justify-between gap-2.5 sm:gap-3 transition-all hover:-translate-y-1 active:scale-95 border border-white/80 dark:border-white/5 shadow-morfy ${bg}`}
              >
                <span className={`text-[11px] sm:text-sm font-extrabold truncate max-w-full text-[#1f1e24] dark:text-white`}>
                  {label}
                </span>
                <span className="text-[10px] text-[#777382] dark:text-[#b2abc4] hidden sm:block -mt-2">
                  {sublabel}
                </span>
                <span
                  className={`w-9 h-9 sm:w-12 sm:h-12 rounded-full bg-white/90 dark:bg-[#171324]/90 shadow-sm flex items-center justify-center transition-transform group-hover:scale-110 ${accent}`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" strokeWidth={2.2} />
                </span>
              </button>
            ))}
          </div>
        </section>

        {/* Popular Templates Row */}
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">Templates</h2>
            <button
              type="button"
              data-nav-templates
              onClick={() => navigate('/templates')}
              className="inline-flex items-center gap-0.5 text-xs font-bold text-[#f47ca4] hover:text-[#e86390]"
            >
              More
              <ChevronRight className="w-3.5 h-3.5" />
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
        <footer className="pt-6 border-t border-[#ece8f1] dark:border-[#241d36] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#9895a3]">
          <span>Horizon Studio from LightWayCo · Stored locally on your device</span>
          <div className="flex items-center gap-4">
            <Link to="/privacy" data-footer-privacy className="hover:text-[#f47ca4] hover:underline">
              Privacy Policy
            </Link>
            <Link to="/terms" data-footer-terms className="hover:text-[#f47ca4] hover:underline">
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
