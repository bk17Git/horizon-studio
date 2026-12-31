import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Search,
  X,
  Image as ImageIcon,
  Layers,
  Film,
  FolderOpen,
  Clock,
  Trash2,
  ArrowUpDown,
} from 'lucide-react';
import { AspectRatioType } from '../types/scrl';
import { SavedVideoProjectMeta } from '../types/video';
import {
  loadSavedProjects,
  deleteSavedProject,
  SavedProjectMeta,
  readNewProjectDraftPrefs,
  saveNewProjectDraftPrefs,
} from '../utils/storage';
import {
  loadSavedVideoProjects,
  deleteSavedVideoProject,
} from '../utils/videoStorage';
import { formatTimeUs } from '../engine/time';
import { AppShellNav } from '../components/Navigation/AppShellNav';
import { NewProjectModal, CreateProjectTab } from '../components/Modals/NewProjectModal';

type ProjectFilter = 'all' | 'photo' | 'carousel' | 'video';
type SortOrder = 'newest' | 'oldest' | 'name';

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

/**
 * Dedicated Projects workspace (/projects) distinct from Home.
 * Mobile places just a compact circular "+" button at the top; desktop shows "+ New Project".
 */
export const ProjectsPage: React.FC = () => {
  const navigate = useNavigate();

  const initialDraftPrefs = readNewProjectDraftPrefs();
  const [selectedRatio, setSelectedRatio] = useState<AspectRatioType>(initialDraftPrefs.aspectRatio);
  const [slideCount, setSlideCount] = useState(initialDraftPrefs.slideCount);
  const [bgColor, setBgColor] = useState(initialDraftPrefs.backgroundColor);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [createInitialTab, setCreateInitialTab] = useState<CreateProjectTab>('photo');

  const [recentProjects, setRecentProjects] = useState<SavedProjectMeta[]>([]);
  const [recentVideos, setRecentVideos] = useState<SavedVideoProjectMeta[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [projectFilter, setProjectFilter] = useState<ProjectFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');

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
      Promise.all([loadSavedProjects(), loadSavedVideoProjects()])
        .then(([photos, videos]) => {
          if (!active) return;
          setRecentProjects(photos);
          setRecentVideos(videos);
          setLoaded(true);
        })
        .catch(() => {
          if (active) setLoaded(true);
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

  const allItems = useMemo<UnifiedProjectItem[]>(() => {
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
    return [...photos, ...videos];
  }, [recentProjects, recentVideos]);

  const counts = useMemo(() => {
    let photo = 0;
    let carousel = 0;
    let video = 0;
    for (const item of allItems) {
      if (item.kind === 'photo') photo += 1;
      else if (item.kind === 'carousel') carousel += 1;
      else video += 1;
    }
    return { all: allItems.length, photo, carousel, video };
  }, [allItems]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = allItems.filter((item) => {
      if (projectFilter !== 'all' && item.kind !== projectFilter) return false;
      if (q && !item.title.toLowerCase().includes(q) && !item.kind.includes(q)) return false;
      return true;
    });
    if (sortOrder === 'oldest') return [...list].sort((a, b) => a.updatedAt - b.updatedAt);
    if (sortOrder === 'name') return [...list].sort((a, b) => a.title.localeCompare(b.title));
    return [...list].sort((a, b) => b.updatedAt - a.updatedAt);
  }, [allItems, projectFilter, searchQuery, sortOrder]);

  const openCreate = (tab: CreateProjectTab = 'photo', defaultSlides?: number) => {
    if (typeof defaultSlides === 'number') setSlideCount(defaultSlides);
    setCreateInitialTab(tab);
    setShowCreateModal(true);
  };

  const handleOpenProject = (item: UnifiedProjectItem) => {
    navigate(
      item.kind === 'video'
        ? `/video?projectId=${encodeURIComponent(item.id)}`
        : `/editor?projectId=${encodeURIComponent(item.id)}`
    );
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

  const filterPills: { id: ProjectFilter; label: string; count: number; icon: React.ElementType }[] = [
    { id: 'all', label: 'All', count: counts.all, icon: FolderOpen },
    { id: 'photo', label: 'Photos', count: counts.photo, icon: ImageIcon },
    { id: 'carousel', label: 'Carousels', count: counts.carousel, icon: Layers },
    { id: 'video', label: 'Videos', count: counts.video, icon: Film },
  ];

  const hasFilters = projectFilter !== 'all' || searchQuery.trim().length > 0;

  return (
    <div
      data-page="projects"
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 horizon-liquid-bg text-slate-900 dark:text-slate-100"
    >
      <AppShellNav activeTab="projects" />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-14 space-y-5 sm:space-y-6">
        {/* Dedicated Projects Top Header: small "+" circle on mobile, "+ New Project" on desktop */}
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Projects</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-200/80 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                {counts.all}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Saved locally on this device — never uploaded to our cloud.
            </p>
          </div>

          {/* Mobile: compact small "+" button at top */}
          <button
            type="button"
            data-projects-add-mobile
            aria-label="Create new project"
            onClick={() => openCreate(projectFilter === 'video' ? 'video' : 'photo')}
            className="sm:hidden w-9 h-9 rounded-full horizon-glass-cta text-white flex items-center justify-center shrink-0 transition-transform active:scale-95"
          >
            <Plus className="w-5 h-5 stroke-[2.5] relative z-10" />
          </button>

          {/* Desktop: balanced "+ New Project" button */}
          <button
            type="button"
            data-projects-add-desktop
            onClick={() => openCreate(projectFilter === 'video' ? 'video' : 'photo')}
            className="hidden sm:inline-flex horizon-cta-shine horizon-glass-cta items-center gap-1.5 px-4 py-2 rounded-full text-white text-sm font-bold shrink-0 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 stroke-[2.5] relative z-10" />
            <span className="relative z-10">New Project</span>
          </button>
        </header>

        {/* Search & Sort Controls */}
        <section className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              data-projects-search
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search your projects..."
              aria-label="Search projects"
              className="w-full pl-10 pr-9 py-2.5 rounded-full horizon-glass-inset text-sm focus:outline-none focus:ring-2 focus:ring-[#0492c2]/40"
            />
            {searchQuery && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full horizon-glass-btn text-xs font-bold text-slate-600 dark:text-slate-200 shrink-0 self-start sm:self-auto">
            <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
            <select
              aria-label="Sort projects"
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as SortOrder)}
              className="bg-transparent focus:outline-none cursor-pointer"
            >
              <option value="newest">Newest first</option>
              <option value="oldest">Oldest first</option>
              <option value="name">Name A–Z</option>
            </select>
          </label>
        </section>

        {/* Filter Pills with Counts */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 sm:mx-0 sm:px-0 scrollbar-none">
          {filterPills.map(({ id, label, count, icon: Icon }) => {
            const active = projectFilter === id;
            return (
              <button
                key={id}
                type="button"
                data-project-filter={id}
                onClick={() => setProjectFilter(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 transition-all active:scale-95 ${
                  active
                    ? 'horizon-glass-cta text-white'
                    : 'horizon-glass-btn text-slate-600 dark:text-slate-300'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
                <span
                  className={`px-1.5 py-0.2 rounded-full text-[10px] font-bold ${
                    active ? 'bg-white/20 text-white' : 'bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        {/* Projects List — serene hairline group instead of boxy cards */}
        {!loaded ? (
          <div className="horizon-list-group divide-y divide-slate-200/45 dark:divide-white/[0.06] overflow-hidden">
            {[0, 1, 2].map((idx) => (
              <div key={idx} className="h-20 px-4 py-3 animate-pulse" />
            ))}
          </div>
        ) : filteredItems.length > 0 ? (
          <div className="horizon-list-group overflow-hidden grid grid-cols-1 md:grid-cols-2 divide-y divide-slate-200/45 dark:divide-white/[0.06] md:divide-y-0">
            {filteredItems.map((item, idx) => {
              const isVideo = item.kind === 'video';
              return (
                <div
                  key={`${item.kind}-${item.id}`}
                  role="button"
                  tabIndex={0}
                  onClick={() => handleOpenProject(item)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      handleOpenProject(item);
                    }
                  }}
                  className={`group flex items-center gap-3.5 px-4 py-3.5 cursor-pointer transition-colors hover:bg-white/45 dark:hover:bg-white/[0.04] ${
                    idx >= 2 ? 'md:border-t md:border-slate-200/45 md:dark:border-white/[0.06]' : ''
                  } ${idx % 2 === 1 ? 'md:border-l md:border-slate-200/45 md:dark:border-white/[0.06]' : ''}`}
                >
                  <div
                    className={`w-14 h-14 rounded-xl overflow-hidden shrink-0 flex items-center justify-center ${
                      isVideo
                        ? 'bg-gradient-to-br from-[#0284c7] to-[#0f172a]'
                        : 'bg-sky-500/10 dark:bg-white/[0.07]'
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
                    <p className="text-sm font-semibold truncate group-hover:text-[#0492c2] dark:group-hover:text-[#38bdf8] transition-colors">
                      {item.title}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5 truncate">
                      <span className="font-medium text-[#0492c2] dark:text-[#38bdf8]">
                        {item.kind === 'video'
                          ? `Video · ${formatTimeUs(item.durationUs)}`
                          : item.kind === 'carousel'
                            ? `${item.slideCount} slides`
                            : `Photo · ${item.aspectRatio}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 text-slate-400">
                        <Clock className="w-3 h-3" />
                        {formatUpdatedLabel(item.updatedAt)}
                      </span>
                    </p>
                  </div>

                  <button
                    type="button"
                    aria-label={`Delete ${item.title}`}
                    onClick={(e) => void handleDeleteProject(item, e)}
                    className="p-2 rounded-full text-slate-400 hover:text-rose-500 hover:bg-rose-500/10 transition-colors shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="horizon-list-group p-10 sm:p-14 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#0492c2]/10 text-[#0492c2] flex items-center justify-center mx-auto">
              <FolderOpen className="w-6 h-6" />
            </div>
            <p className="text-base font-bold">
              {hasFilters ? 'No matching projects' : 'Your workspace is empty'}
            </p>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
              {hasFilters
                ? 'Try clearing your search or switching to another filter pill.'
                : 'Start a photo, multi-slide carousel, or video project. Everything saves locally in your browser.'}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              {hasFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setProjectFilter('all');
                  }}
                  className="px-4 py-2 rounded-full horizon-glass-cta text-white text-xs font-semibold"
                >
                  <span className="relative z-10">Clear Filters</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => openCreate('photo', 0)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold text-white horizon-glass-cta"
                  >
                    <ImageIcon className="w-3.5 h-3.5 relative z-10" />
                    <span className="relative z-10">New Photo</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreate('photo', 3)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold horizon-glass-btn"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    New Carousel
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreate('video')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-semibold horizon-glass-btn"
                  >
                    <Film className="w-3.5 h-3.5" />
                    New Video
                  </button>
                </>
              )}
            </div>
          </div>
        )}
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
    </div>
  );
};
