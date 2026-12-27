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
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 bg-[#faf8fb] dark:bg-[#0e0b16] text-[#1f1e24] dark:text-[#f5f2fa]"
    >
      <AppShellNav activeTab="projects" />

      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-14 space-y-5 sm:space-y-6">
        {/* Dedicated Projects Top Header: small "+" circle on mobile, "+ New Project" on desktop */}
        <header className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight">Projects</h1>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-[#fdeaf1] dark:bg-[#f47ca4]/20 text-[#e86390] dark:text-[#f8a3bf]">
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
            className="sm:hidden w-9 h-9 rounded-full bg-[#f47ca4] hover:bg-[#e86390] text-white flex items-center justify-center shadow-morfy-rose shrink-0 transition-transform active:scale-95"
          >
            <Plus className="w-5 h-5 stroke-[2.5]" />
          </button>

          {/* Desktop: balanced "+ New Project" button */}
          <button
            type="button"
            data-projects-add-desktop
            onClick={() => openCreate(projectFilter === 'video' ? 'video' : 'photo')}
            className="hidden sm:inline-flex horizon-cta-shine items-center gap-1.5 px-4 py-2 rounded-full bg-[#f47ca4] hover:bg-[#e86390] text-white text-sm font-bold shadow-morfy-rose shrink-0 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>New Project</span>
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
              className="w-full pl-10 pr-9 py-2.5 rounded-full border border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#171324] shadow-tool text-sm focus:outline-none focus:ring-2 focus:ring-[#f47ca4]/40"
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

          <label className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-full border border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#171324] shadow-tool text-xs font-bold text-[#777382] dark:text-[#a9a2bc] shrink-0 self-start sm:self-auto">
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
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-bold whitespace-nowrap shrink-0 border transition-all active:scale-95 ${
                  active
                    ? 'bg-[#f47ca4] text-white border-[#f47ca4] shadow-morfy-rose'
                    : 'bg-white dark:bg-[#171324] text-[#777382] dark:text-[#a9a2bc] border-[#ece8f1] dark:border-[#2a233d] hover:border-[#f47ca4]/50'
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

        {/* Projects Grid */}
        {!loaded ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {[0, 1, 2].map((idx) => (
              <div
                key={idx}
                className="h-24 rounded-2xl border border-slate-200/80 dark:border-slate-800 bg-white/70 dark:bg-slate-900/50 animate-pulse"
              />
            ))}
          </div>
        ) : filteredItems.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {filteredItems.map((item) => {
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
                  className="group flex items-center gap-3.5 p-3.5 rounded-[1.5rem] border cursor-pointer transition-all hover:shadow-morfy bg-white dark:bg-[#171324] border-[#ece8f1] dark:border-[#2a233d] hover:border-[#f47ca4]/50"
                >
                  <div
                    className={`w-16 h-16 rounded-2xl overflow-hidden shrink-0 flex items-center justify-center ${
                      isVideo
                        ? 'bg-gradient-to-br from-[#f4c6e5] via-[#cbb9fb] to-[#a7d5fb]'
                        : item.kind === 'carousel'
                          ? 'bg-gradient-to-br from-[#d9e8ff] via-[#e4d9ff] to-[#fde5ef]'
                          : 'bg-gradient-to-br from-[#ffe4dc] via-[#fde5f0] to-[#ebe5ff]'
                    }`}
                  >
                    {item.kind !== 'video' && item.thumbnailUrl ? (
                      <img src={item.thumbnailUrl} alt="" className="w-full h-full object-cover" />
                    ) : isVideo ? (
                      <Film className="w-6 h-6 text-[#e86390]" />
                    ) : item.kind === 'carousel' ? (
                      <Layers className="w-6 h-6 text-[#7c61e2]" />
                    ) : (
                      <ImageIcon className="w-6 h-6 text-[#e07a64]" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1 space-y-1">
                    <p className="text-sm font-bold truncate group-hover:text-[#e86390] transition-colors">
                      {item.title}
                    </p>
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                          isVideo
                            ? 'bg-[#fdeaf1] dark:bg-[#f47ca4]/20 text-[#e86390] dark:text-[#f8a3bf]'
                            : item.kind === 'carousel'
                              ? 'bg-[#efeafe] dark:bg-[#b8a6f8]/20 text-[#7c61e2] dark:text-[#c9bafa]'
                              : 'bg-[#e8f3ff] dark:bg-[#8bc6f8]/20 text-[#4895dc] dark:text-[#9dd1fa]'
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
          <div className="rounded-[2rem] border border-dashed border-[#e5dce9] dark:border-[#2a233d] bg-white/75 dark:bg-[#171324]/50 p-10 sm:p-14 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-[#fdeaf1] text-[#e86390] flex items-center justify-center mx-auto">
              <FolderOpen className="w-6 h-6" />
            </div>
            <p className="text-base font-extrabold">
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
                  className="px-5 py-2.5 rounded-full bg-[#f47ca4] text-white text-xs font-bold shadow-morfy-rose"
                >
                  Clear Filters
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => openCreate('photo', 0)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs font-bold text-white bg-[#f47ca4] hover:bg-[#e86390] shadow-morfy-rose"
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    New Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreate('photo', 3)}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Layers className="w-3.5 h-3.5" />
                    New Carousel
                  </button>
                  <button
                    type="button"
                    onClick={() => openCreate('video')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl text-xs font-bold border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800"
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
