import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Image as ImageIcon,
  Layers,
  Film,
  Trash2,
  ArrowRight,
  Sparkles,
  Calendar,
  Send,
  MoreVertical,
  Plus,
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
import { IdeaComposer } from '../components/Workflow/IdeaComposer';
import { NewProjectModal, CreateProjectTab } from '../components/Modals/NewProjectModal';
import { TutorialModal } from '../components/Modals/TutorialModal';
import { PWAInstallPrompt } from '../components/PWA/PWAInstallPrompt';
import { useAuth } from '../context/AuthContext';
import { trackEvent } from '../utils/analytics';
import { computeWorkflowStats, loadContentPlans } from '../utils/workflowStorage';
import { ContentPlanItem } from '../types/workflow';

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
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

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
    setOpenMenuId(null);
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

  const totalProjects = recentProjects.length + recentVideos.length;
  const workflowStats = useMemo(() => computeWorkflowStats(contentPlans), [contentPlans]);

  return (
    <div
      data-page="app-home"
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 bg-[#f6f6f7] dark:bg-[#09090c] text-[#0e0e11] dark:text-[#f5f5f8]"
    >
      <AppShellNav
        activeTab="home"
        onOpenCreate={() => openCreate('photo')}
        onOpenHelp={() => setShowHelpModal(true)}
      />

      <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-28 md:pb-16 space-y-8 sm:space-y-10">
        {/* Editorial Two-Tone Hero + Rough-Idea AI Composer */}
        <section className="space-y-5 sm:space-y-6">
          <div className="space-y-1">
            {firstName && (
              <p className="text-xs font-semibold text-[#8f5cff] mb-1">
                Welcome back, {firstName}
              </p>
            )}
            <h1 className="text-[2.15rem] sm:text-5xl tracking-tight leading-[1.06]">
              <span className="obsidian-stroke-text block">Make Every Idea</span>
              <span className="font-bold text-[#0e0e11] dark:text-white block">
                Unforgettable
              </span>
            </h1>
            <p className="text-xs sm:text-sm text-[#6e6e78] dark:text-[#9898a6] pt-1 max-w-lg">
              Drop a rough thought below—nourish it into hooks, a script, captions, and a ready-to-edit project.
            </p>
          </div>

          <IdeaComposer
            onPlanSaved={(saved) =>
              setContentPlans((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)])
            }
          />
        </section>

        {/* Continue Editing — Rounded Photo/Video Overlay Cards */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg sm:text-xl tracking-tight">
              <span className="font-extrabold text-[#0e0e11] dark:text-white">Continue </span>
              <span className="obsidian-stroke-text">Editing</span>
            </h2>
            <div className="flex items-center gap-3">
              <button
                type="button"
                data-action="create-new-project"
                onClick={() => openCreate('photo')}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#0e0e11] dark:text-white hover:text-[#8f5cff] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                New
              </button>
              <Link
                to="/projects"
                data-nav-see-all-projects
                className="text-xs font-semibold text-[#6e6e78] dark:text-[#9898a6] hover:text-[#0e0e11] dark:hover:text-white transition-colors"
              >
                View all
              </Link>
            </div>
          </div>

          {recentPreview.length > 0 ? (
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
              {recentPreview.map((item) => {
                const isVideo = item.kind === 'video';
                const dest = isVideo
                  ? `/video?projectId=${encodeURIComponent(item.id)}`
                  : `/editor?projectId=${encodeURIComponent(item.id)}`;
                return (
                  <div
                    key={`${item.kind}-${item.id}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => navigate(dest)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        navigate(dest);
                      }
                    }}
                    className="group relative aspect-[4/3] rounded-[1.5rem] overflow-hidden cursor-pointer border border-black/[0.06] dark:border-white/10 shadow-sm hover:shadow-lg transition-all"
                  >
                    {item.kind !== 'video' && item.thumbnailUrl ? (
                      <img
                        src={item.thumbnailUrl}
                        alt=""
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    ) : (
                      <div
                        className="w-full h-full flex items-center justify-center"
                        style={{
                          background: isVideo
                            ? 'radial-gradient(circle at 30% 25%, #7c5cff 0%, #1c1829 52%, #0a0a0e 100%)'
                            : 'linear-gradient(135deg, #272730 0%, #4b3d75 55%, #18181f 100%)',
                        }}
                      >
                        {isVideo ? (
                          <Film className="w-8 h-8 text-white/75" />
                        ) : item.kind === 'carousel' ? (
                          <Layers className="w-8 h-8 text-white/75" />
                        ) : (
                          <ImageIcon className="w-8 h-8 text-white/75" />
                        )}
                      </div>
                    )}

                    {/* Bottom Dark Legibility Scrim */}
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/3 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

                    {/* Circular White Menu Button */}
                    <div className="absolute top-2.5 right-2.5 z-10">
                      <button
                        type="button"
                        aria-label={`More options for ${item.title}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          setOpenMenuId((prev) => (prev === item.id ? null : item.id));
                        }}
                        className="w-8 h-8 rounded-full bg-white/95 text-[#0e0e11] shadow flex items-center justify-center hover:scale-105 transition-transform"
                      >
                        <MoreVertical className="w-3.5 h-3.5" />
                      </button>

                      {openMenuId === item.id && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute right-0 mt-1.5 w-32 rounded-2xl bg-white dark:bg-[#16161d] border border-[#e3e3ea] dark:border-white/10 shadow-xl p-1 z-20"
                        >
                          <button
                            type="button"
                            aria-label={`Delete ${item.title}`}
                            onClick={(e) => void handleDeleteProject(item, e)}
                            className="w-full px-3 py-2 rounded-xl text-left text-xs font-semibold text-rose-500 hover:bg-rose-500/10 inline-flex items-center gap-1.5"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Delete
                          </button>
                        </div>
                      )}
                    </div>

                    {/* Title + Meta */}
                    <div className="absolute inset-x-3 bottom-3 text-white space-y-0.5">
                      <p className="text-xs sm:text-sm font-bold truncate drop-shadow">
                        {item.title}
                      </p>
                      <p className="text-[10px] sm:text-[11px] text-white/80 font-medium truncate">
                        {item.kind === 'video'
                          ? `Video · ${formatTimeUs(item.durationUs)}`
                          : item.kind === 'carousel'
                            ? `${item.slideCount} Slides · ${item.aspectRatio}`
                            : `Photo · ${item.aspectRatio}`}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-[1.75rem] border border-dashed border-[#d4d4dc] dark:border-white/15 bg-white/70 dark:bg-[#131318] p-7 text-center space-y-3">
              <p className="text-sm font-bold">No edits on this device yet</p>
              <p className="text-xs text-[#6e6e78] dark:text-[#9898a6] max-w-sm mx-auto">
                Start from an idea above, or open a fresh Photo, Carousel, or Video canvas directly—stored locally only.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => openCreate('photo', 0)}
                  className="obsidian-cta inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-white"
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  New Photo
                </button>
                <button
                  type="button"
                  onClick={() => openCreate('video')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold border border-[#d6d6e0] dark:border-white/15 bg-white dark:bg-white/[0.04]"
                >
                  <Film className="w-3.5 h-3.5" />
                  New Video
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Compact Creator Journey Bar */}
        <section
          data-section="workflow-strip"
          className="rounded-[1.75rem] border border-[#e7e7ec] dark:border-white/[0.08] bg-white dark:bg-[#131318] p-4 sm:p-5 space-y-3 shadow-sm"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-extrabold tracking-tight">Your Creator Journey</h2>
            <Link
              to="/calendar"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#6e6e78] dark:text-[#a2a2b2] hover:text-[#0e0e11] dark:hover:text-white"
            >
              Open Calendar
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <Link
              to="/ideas"
              className="p-3 rounded-2xl border border-[#ececf1] dark:border-white/[0.06] bg-[#f6f6f8] dark:bg-white/[0.03] hover:border-[#8f5cff]/50 transition-colors flex items-center gap-2.5"
            >
              <span className="w-8 h-8 rounded-full bg-[#0b0b0f] dark:bg-white text-white dark:text-[#0b0b0f] flex items-center justify-center shrink-0">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Ideas</p>
                <p className="text-[10px] text-[#6e6e78] dark:text-[#9898a6] truncate">
                  {workflowStats.byStage.idea + workflowStats.byStage.scripting} saved
                </p>
              </div>
            </Link>

            <button
              type="button"
              onClick={() => openCreate('photo')}
              className="p-3 rounded-2xl border border-[#ececf1] dark:border-white/[0.06] bg-[#f6f6f8] dark:bg-white/[0.03] hover:border-[#8f5cff]/50 transition-colors flex items-center gap-2.5 text-left"
            >
              <span className="w-8 h-8 rounded-full bg-[#e9e4f8] dark:bg-[#8f5cff]/25 text-[#5b3cc4] dark:text-[#d5c3ff] flex items-center justify-center shrink-0">
                <Layers className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Studio</p>
                <p className="text-[10px] text-[#6e6e78] dark:text-[#9898a6] truncate">
                  {totalProjects} local draft{totalProjects === 1 ? '' : 's'}
                </p>
              </div>
            </button>

            <Link
              to="/calendar"
              className="p-3 rounded-2xl border border-[#ececf1] dark:border-white/[0.06] bg-[#f6f6f8] dark:bg-white/[0.03] hover:border-[#8f5cff]/50 transition-colors flex items-center gap-2.5"
            >
              <span className="w-8 h-8 rounded-full bg-[#0b0b0f] dark:bg-white text-white dark:text-[#0b0b0f] flex items-center justify-center shrink-0">
                <Calendar className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Calendar</p>
                <p className="text-[10px] text-[#6e6e78] dark:text-[#9898a6] truncate">
                  {workflowStats.scheduledThisMonth} scheduled
                </p>
              </div>
            </Link>

            <Link
              to="/calendar"
              className="p-3 rounded-2xl border border-[#ececf1] dark:border-white/[0.06] bg-[#f6f6f8] dark:bg-white/[0.03] hover:border-[#8f5cff]/50 transition-colors flex items-center gap-2.5"
            >
              <span className="w-8 h-8 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center shrink-0">
                <Send className="w-3.5 h-3.5" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-bold truncate">Publish</p>
                <p className="text-[10px] text-[#6e6e78] dark:text-[#9898a6] truncate">
                  {workflowStats.publishedThisMonth} live · {workflowStats.streakDays}d
                </p>
              </div>
            </Link>
          </div>
        </section>

        {/* Trending Templates Row */}
        <section className="space-y-3.5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg sm:text-xl tracking-tight">
              <span className="font-extrabold text-[#0e0e11] dark:text-white">Trending </span>
              <span className="obsidian-stroke-text">Templates</span>
            </h2>
            <button
              type="button"
              data-nav-templates
              onClick={() => navigate('/templates')}
              className="text-xs font-semibold text-[#6e6e78] dark:text-[#9898a6] hover:text-[#0e0e11] dark:hover:text-white inline-flex items-center gap-1"
            >
              View all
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

        {/* Minimal Legal Footer */}
        <footer className="pt-6 border-t border-[#e7e7ec] dark:border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#8b8b96]">
          <span>Horizon Studio from LightWayCo · Local-only files</span>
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
