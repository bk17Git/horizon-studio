import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  Plus,
  Search,
  LayoutGrid,
  Table2,
  Kanban,
  ArrowLeft,
  ArrowRight,
  Play,
  Film,
  Download,
  Upload,
  Copy,
  Check,
  History,
  Maximize2,
  Minimize2,
  Trash2,
  Sparkles,
  X,
  MoreHorizontal,
  SlidersHorizontal,
  PanelLeft,
} from 'lucide-react';
import {
  ContentFormat,
  ContentPlanItem,
  PLATFORM_META,
  ScriptBlock,
  ScriptSnapshot,
  SocialPlatformId,
  WORKFLOW_STAGES,
  WorkflowStage,
} from '../types/workflow';
import { createBlankContentItem } from '../data/creatorIdeas';
import {
  DEFAULT_SCRIPT_WPM,
  DURATION_PRESETS,
  SCRIPT_EMOJI_PICKS,
  SCRIPT_TEMPLATES,
  ScriptTemplateDef,
  computeScriptMetrics,
  createScriptBlock,
  ensureScriptBlocks,
  exportScriptToMarkdown,
  extractWikilinkTitles,
  formatSecondsCompact,
  importMarkdownToScriptBlocks,
  syncBlocksToPlanFields,
} from '../data/scriptTemplates';
import { requestAiText } from '../platform/aiClient';
import {
  deleteContentPlan,
  downloadTextFile,
  loadContentPlans,
  loadCreatorProfile,
  saveContentPlan,
} from '../utils/workflowStorage';
import { loadSavedProjects, SavedProjectMeta } from '../utils/storage';
import { loadSavedVideoProjects } from '../utils/videoStorage';
import { SavedVideoProjectMeta } from '../types/video';
import { AppShellNav } from '../components/Navigation/AppShellNav';
import { ScriptBlockEditor } from '../components/Scripts/ScriptBlockEditor';
import { TeleprompterModal } from '../components/Scripts/TeleprompterModal';

type DatabaseView = 'grid' | 'kanban' | 'table';

function formatShortDate(ts: number): string {
  if (!ts) return 'Local';
  try {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return 'Local';
  }
}

/**
 * Simplified, Apple-editorial Script Studio (/scripts):
 * - Open calm writing canvas (zero boxy dashboard clutter)
 * - Technical settings (target length, speed, sponsor, versions, Markdown, research notes)
 *   live neatly inside the "Details" slide-over sheet so reading stays effortless
 * - Launches the dual-mode Teleprompter (Classic or Camera with top-edge reading strip)
 */
export const ScriptsPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedId = searchParams.get('id');

  const [profile] = useState(() => loadCreatorProfile());
  const [items, setItems] = useState<ContentPlanItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [localPhotos, setLocalPhotos] = useState<SavedProjectMeta[]>([]);
  const [localVideos, setLocalVideos] = useState<SavedVideoProjectMeta[]>([]);

  // Database state
  const [dbView, setDbView] = useState<DatabaseView>('grid');
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | WorkflowStage>('all');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragStage, setDragStage] = useState<WorkflowStage | null>(null);

  // Active editor state
  const [draft, setDraft] = useState<ContentPlanItem | null>(null);
  const [blocks, setBlocks] = useState<ScriptBlock[]>([]);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [focusMode, setFocusMode] = useState(false);
  const [showSidebar, setShowSidebar] = useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showDetailsDrawer, setShowDetailsDrawer] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [showTeleprompter, setShowTeleprompter] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState(false);
  const [aiPolishing, setAiPolishing] = useState(false);
  const [importText, setImportText] = useState('');
  const [copiedSpoken, setCopiedSpoken] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const saveTimerRef = useRef<number | null>(null);
  const activeDraftRef = useRef<{ draft: ContentPlanItem; blocks: ScriptBlock[] } | null>(null);

  const flash = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast((prev) => (prev === msg ? null : prev)), 2200);
  }, []);

  useEffect(() => {
    let alive = true;
    Promise.all([loadContentPlans(), loadSavedProjects(), loadSavedVideoProjects()])
      .then(([plans, photos, videos]) => {
        if (!alive) return;
        setItems(plans);
        setLocalPhotos(photos);
        setLocalVideos(videos);
        setLoaded(true);
      })
      .catch(() => {
        if (alive) setLoaded(true);
      });
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    if (!loaded) return;
    if (!selectedId) {
      setDraft(null);
      setBlocks([]);
      return;
    }
    const found = items.find((i) => i.id === selectedId);
    if (found) {
      setDraft((prev) => (prev?.id === found.id ? prev : found));
      setBlocks((prev) =>
        draft?.id === found.id && prev.length > 0 ? prev : ensureScriptBlocks(found)
      );
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, loaded, items.length]);

  const persistNow = useCallback(async (targetDraft: ContentPlanItem, targetBlocks: ScriptBlock[]) => {
    setSaveState('saving');
    const synced = syncBlocksToPlanFields(targetBlocks, targetDraft);
    const merged: ContentPlanItem = {
      ...targetDraft,
      ...synced,
      updatedAt: Date.now(),
    };
    const saved = await saveContentPlan(merged);
    setItems((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
    setSaveState('saved');
    return saved;
  }, []);

  const scheduleAutoSave = useCallback(
    (nextDraft: ContentPlanItem, nextBlocks: ScriptBlock[]) => {
      setDraft(nextDraft);
      setBlocks(nextBlocks);
      activeDraftRef.current = { draft: nextDraft, blocks: nextBlocks };
      setSaveState('saving');
      if (saveTimerRef.current !== null) window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null;
        if (activeDraftRef.current) {
          void persistNow(activeDraftRef.current.draft, activeDraftRef.current.blocks);
        }
      }, 450);
    },
    [persistNow]
  );

  useEffect(() => {
    return () => {
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current);
        if (activeDraftRef.current) {
          void persistNow(activeDraftRef.current.draft, activeDraftRef.current.blocks);
        }
      }
    };
  }, [persistNow]);

  const openScript = (id: string) => {
    const found = items.find((i) => i.id === id);
    if (found) {
      setDraft(found);
      setBlocks(ensureScriptBlocks(found));
      setShowEmojiPicker(false);
      setShowMoreMenu(false);
      setShowDetailsDrawer(false);
    }
    setSearchParams({ id });
  };

  const closeScript = () => {
    if (saveTimerRef.current !== null && activeDraftRef.current) {
      window.clearTimeout(saveTimerRef.current);
      saveTimerRef.current = null;
      void persistNow(activeDraftRef.current.draft, activeDraftRef.current.blocks);
    }
    setFocusMode(false);
    setShowDetailsDrawer(false);
    setSearchParams({});
  };

  const createFromTemplate = async (tmpl: ScriptTemplateDef, customTitle?: string) => {
    const freshBlocks = tmpl.buildBlocks();
    const base = createBlankContentItem({
      title: customTitle || (tmpl.id === 'blank' ? 'Untitled script' : tmpl.name),
      niche: profile.followedNiches[0] || 'creator-growth',
      platform: profile.defaultPlatform,
      format: tmpl.recommendedFormat,
      stage: 'scripting',
      scriptBlocks: freshBlocks,
      scriptLayout: 'document',
      scriptWpm: DEFAULT_SCRIPT_WPM,
      targetSeconds: tmpl.targetSeconds,
      iconEmoji: tmpl.emoji,
    });
    const synced = syncBlocksToPlanFields(freshBlocks, base);
    const saved = await saveContentPlan({ ...base, ...synced });
    setItems((prev) => [saved, ...prev]);
    setDraft(saved);
    setBlocks(freshBlocks);
    setShowTemplatePicker(false);
    setSearchParams({ id: saved.id });
    flash(`Started ${tmpl.name}`);
  };

  const applyTemplateToCurrent = (tmpl: ScriptTemplateDef) => {
    if (!draft) return;
    const freshBlocks = tmpl.buildBlocks();
    scheduleAutoSave(
      {
        ...draft,
        targetSeconds: tmpl.targetSeconds,
        iconEmoji: draft.iconEmoji || tmpl.emoji,
      },
      freshBlocks
    );
    setShowTemplatePicker(false);
    flash(`Switched to ${tmpl.name}`);
  };

  const handleMoveItemStage = async (itemId: string, nextStage: WorkflowStage) => {
    const target = items.find((i) => i.id === itemId);
    if (!target || target.stage === nextStage) return;
    const saved = await saveContentPlan({
      ...target,
      stage: nextStage,
      publishedAt: nextStage === 'published' ? Date.now() : target.publishedAt,
    });
    setItems((prev) => [saved, ...prev.filter((x) => x.id !== saved.id)]);
    if (draft?.id === saved.id) setDraft(saved);
    flash(`Moved to ${WORKFLOW_STAGES.find((s) => s.id === nextStage)?.label || nextStage}`);
  };

  const handleDeleteCurrent = async () => {
    if (!draft) return;
    await deleteContentPlan(draft.id);
    setItems((prev) => prev.filter((x) => x.id !== draft.id));
    setDraft(null);
    setBlocks([]);
    setShowMoreMenu(false);
    setShowDetailsDrawer(false);
    setSearchParams({});
    flash('Script deleted');
  };

  const handleSaveSnapshot = () => {
    if (!draft) return;
    const existing = Array.isArray(draft.scriptSnapshots) ? draft.scriptSnapshots : [];
    const nextSnap: ScriptSnapshot = {
      id: `snap-${Date.now().toString(36)}`,
      label: `Version ${existing.length + 1} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      createdAt: Date.now(),
      blocks: blocks.map((b) => ({ ...b })),
    };
    scheduleAutoSave({ ...draft, scriptSnapshots: [nextSnap, ...existing].slice(0, 10) }, blocks);
    flash(`Saved ${nextSnap.label}`);
  };

  const handleRestoreSnapshot = (snap: ScriptSnapshot) => {
    if (!draft) return;
    scheduleAutoSave(draft, snap.blocks.map((b) => ({ ...b })));
    flash(`Restored ${snap.label}`);
  };

  const handleAiPolishScript = async () => {
    if (!draft) return;
    const spokenDump = blocks
      .filter((b) => (b.type === 'spoken' || (b.type === 'callout' && b.tone === 'hook')) && b.text.trim())
      .map((b) => b.text.trim())
      .join('\n');
    if (!spokenDump && !draft.title.trim()) {
      flash('Write a line or title first');
      return;
    }

    setAiPolishing(true);
    const inferredLength =
      draft.platform === 'youtube' || (draft.targetSeconds ?? 0) >= 240
        ? 'long'
        : (draft.targetSeconds ?? 0) >= 90
          ? 'medium'
          : 'short';
    const res = await requestAiText({
      task: 'polish_script',
      prompt: `Polish and expand this creator script titled "${draft.title || 'Untitled'}" into a complete, word-for-word camera-ready script (hook, full body, and closing CTA).`,
      format: draft.format,
      platform: draft.platform,
      tone: 'punchy',
      targetLength: inferredLength,
      niche: draft.niche,
      currentScript: spokenDump,
    });
    setAiPolishing(false);

    if (!res.ok) {
      flash(res.message);
      return;
    }

    if (res.data.beats.length < 3) {
      flash('AI draft was too short — kept your script unchanged');
      return;
    }

    const existingSnaps = Array.isArray(draft.scriptSnapshots) ? draft.scriptSnapshots : [];
    const backupSnap: ScriptSnapshot = {
      id: `snap-pre-ai-${Date.now().toString(36)}`,
      label: `Before polish · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      createdAt: Date.now(),
      blocks: blocks.map((b) => ({ ...b })),
    };

    const hookText = res.data.hooks[0]?.text || res.data.beats[0]?.spoken || draft.hook;
    const firstBeatSpoken = (res.data.beats[0]?.spoken || '').trim().toLowerCase();
    const hookNorm = hookText.trim().toLowerCase();
    const bodyBeats =
      res.data.beats.length > 1 && firstBeatSpoken === hookNorm
        ? res.data.beats.slice(1)
        : res.data.beats;

    const nextBlocks: ScriptBlock[] = [
      createScriptBlock('heading', { text: 'Opening hook' }),
      createScriptBlock('callout', {
        tone: 'hook',
        text: hookText,
        broll: res.data.beats[0]?.visualCue || 'Start mid-action.',
      }),
      createScriptBlock('toggle', {
        open: false,
        text: 'More hook options',
        details: res.data.hooks.map((h) => `• ${h.text}`).join('\n'),
      }),
      createScriptBlock('heading', { text: 'Full script' }),
      ...bodyBeats.map((beat) =>
        createScriptBlock('spoken', {
          text: beat.spoken,
          broll: `${beat.label} — ${beat.visualCue}`,
        })
      ),
    ];

    scheduleAutoSave(
      {
        ...draft,
        caption: res.data.caption || draft.caption,
        hashtags: res.data.hashtags.length > 0 ? res.data.hashtags : draft.hashtags,
        scriptSnapshots: [backupSnap, ...existingSnaps].slice(0, 10),
      },
      nextBlocks
    );
    flash('Polished — previous draft saved in Details');
  };

  const handleExportMd = () => {
    if (!draft) return;
    const m = computeScriptMetrics(blocks, draft.scriptWpm ?? DEFAULT_SCRIPT_WPM, draft.targetSeconds);
    const md = exportScriptToMarkdown(draft, blocks, m);
    const slug = (draft.title || 'script').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);
    downloadTextFile(md, `${slug}.md`, 'text/markdown;charset=utf-8');
    setShowMoreMenu(false);
    flash('Exported Markdown');
  };

  const handleImportMd = async () => {
    if (!importText.trim()) return;
    const parsedBlocks = importMarkdownToScriptBlocks(importText);
    const heading = parsedBlocks.find((b) => b.type === 'heading' && b.text.trim());
    const base = createBlankContentItem({
      title: heading?.text.trim() || 'Imported script',
      niche: profile.followedNiches[0] || 'creator-growth',
      platform: profile.defaultPlatform,
      format: 'video',
      stage: 'scripting',
      scriptBlocks: parsedBlocks,
      scriptLayout: 'document',
      scriptWpm: DEFAULT_SCRIPT_WPM,
      targetSeconds: 60,
      iconEmoji: '📝',
    });
    const synced = syncBlocksToPlanFields(parsedBlocks, base);
    const saved = await saveContentPlan({ ...base, ...synced });
    setItems((prev) => [saved, ...prev]);
    setDraft(saved);
    setBlocks(parsedBlocks);
    setImportText('');
    setShowImportModal(false);
    setSearchParams({ id: saved.id });
    flash('Imported script');
  };

  const handleCopySpoken = async () => {
    const text = blocks
      .filter((b) => (b.type === 'spoken' || (b.type === 'callout' && b.tone === 'hook')) && b.text.trim())
      .map((b) => b.text.trim())
      .join('\n\n');
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSpoken(true);
      window.setTimeout(() => setCopiedSpoken(false), 1800);
      setShowMoreMenu(false);
      flash('Copied spoken lines');
    } catch {
      // Ignore
    }
  };

  const handleOpenEditor = async () => {
    if (!draft) return;
    await persistNow(draft, blocks);
    if (draft.linkedProjectId) {
      navigate(
        draft.linkedProjectKind === 'video'
          ? `/video?projectId=${encodeURIComponent(draft.linkedProjectId)}`
          : `/editor?projectId=${encodeURIComponent(draft.linkedProjectId)}`
      );
      return;
    }
    if (draft.format === 'video') navigate('/video?ratio=9:16');
    else if (draft.format === 'photo') navigate('/editor?slides=0&ratio=4:5');
    else navigate('/editor?slides=5&ratio=4:5');
  };

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (stageFilter !== 'all' && item.stage !== stageFilter) return false;
      if (
        q &&
        !item.title.toLowerCase().includes(q) &&
        !(item.hook || '').toLowerCase().includes(q) &&
        !(item.sponsor || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, stageFilter, searchQuery]);

  const metrics = useMemo(
    () =>
      draft
        ? computeScriptMetrics(blocks, draft.scriptWpm ?? DEFAULT_SCRIPT_WPM, draft.targetSeconds)
        : null,
    [draft, blocks]
  );

  const wikilinks = useMemo(
    () => (draft ? extractWikilinkTitles(blocks, draft.researchNotes || '') : []),
    [draft, blocks]
  );

  const linkOptions = useMemo(
    () => [
      ...localVideos.map((v) => ({ id: v.id, kind: 'video' as ContentFormat, title: v.title, label: `Video · ${v.title}` })),
      ...localPhotos.map((p) => ({
        id: p.id,
        kind: (p.slideCount === 0 ? 'photo' : 'carousel') as ContentFormat,
        title: p.title,
        label: `${p.slideCount === 0 ? 'Photo' : `Carousel (${p.slideCount})`} · ${p.title}`,
      })),
    ],
    [localPhotos, localVideos]
  );

  const handleOpenOrCreateWikilink = async (targetTitle: string) => {
    const existing = items.find((i) => i.title.trim().toLowerCase() === targetTitle.toLowerCase());
    if (existing) {
      openScript(existing.id);
      return;
    }
    await createFromTemplate(SCRIPT_TEMPLATES[5], targetTitle);
  };

  const isEditing = Boolean(draft && selectedId);

  return (
    <div
      data-page="scripts"
      className="min-h-screen font-sans overflow-x-hidden flex flex-col transition-colors duration-200 horizon-liquid-bg text-slate-900 dark:text-slate-100"
    >
      {!focusMode && (
        <AppShellNav
          activeTab="scripts"
          onBack={isEditing ? closeScript : undefined}
          backLabel={isEditing ? 'Back to Scripts' : 'Go back'}
        />
      )}

      {/* ================= CALM EDITORIAL WRITING CANVAS ================= */}
      {isEditing && draft && metrics ? (
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 pt-5 pb-28 md:pb-16 flex gap-6">
          {/* Optional Collapsible Script Sidebar (desktop) */}
          {showSidebar && !focusMode && (
            <aside className="hidden lg:flex flex-col w-60 shrink-0 h-[calc(100vh-7rem)] sticky top-20 gap-3 pr-2 border-r border-slate-200/50 dark:border-white/[0.06]">
              <div className="flex items-center justify-between">
                <button
                  type="button"
                  onClick={closeScript}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  All scripts
                </button>
                <button
                  type="button"
                  onClick={() => setShowTemplatePicker(true)}
                  aria-label="New script"
                  className="p-1.5 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 text-[#0492c2]"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-0.5">
                {items.map((row) => {
                  const active = row.id === draft.id;
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => openScript(row.id)}
                      className={`w-full text-left px-3 py-2 rounded-xl transition-colors flex items-center gap-2 ${
                        active
                          ? 'bg-[#0492c2]/12 text-[#0492c2] dark:text-[#7dd3fc] font-semibold'
                          : 'hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <span className="text-sm shrink-0">{row.iconEmoji || '📝'}</span>
                      <span className="text-xs truncate">{row.title}</span>
                    </button>
                  );
                })}
              </div>
            </aside>
          )}

          {/* Main Reading & Writing Sheet */}
          <div className={`flex-1 min-w-0 mx-auto ${focusMode ? 'max-w-2xl pt-4' : 'max-w-3xl'} space-y-6`}>
            {/* Minimal Floating Action Bar */}
            <div className="flex items-center justify-between gap-2 flex-wrap sticky top-2 md:top-[4.5rem] z-30 py-2">
              <div className="flex items-center gap-1.5">
                {focusMode ? (
                  <button
                    type="button"
                    onClick={() => setFocusMode(false)}
                    className="px-3.5 py-2 rounded-full horizon-glass-strong text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    Exit focus
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={closeScript}
                      className="px-3 py-1.5 rounded-full horizon-glass-strong text-xs font-semibold inline-flex items-center gap-1 text-slate-700 dark:text-slate-200"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Scripts
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSidebar((v) => !v)}
                      aria-label="Toggle script list"
                      className="hidden lg:inline-flex p-2 rounded-full horizon-glass-btn text-slate-500"
                    >
                      <PanelLeft className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1.5 relative">
                <button
                  type="button"
                  data-action="script-launch-teleprompter"
                  onClick={() => setShowTeleprompter(true)}
                  className="px-4 py-2 rounded-full horizon-glass-cta text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Teleprompter
                </button>

                <button
                  type="button"
                  data-action="script-ai-polish"
                  disabled={aiPolishing}
                  onClick={() => void handleAiPolishScript()}
                  className="px-3.5 py-2 rounded-full horizon-glass-strong text-xs font-semibold inline-flex items-center gap-1.5 text-[#0492c2] dark:text-[#38bdf8] disabled:opacity-60"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${aiPolishing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">{aiPolishing ? 'Polishing…' : 'Polish'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleOpenEditor()}
                  className="hidden sm:inline-flex px-3.5 py-2 rounded-full horizon-glass-strong text-xs font-semibold items-center gap-1.5 text-slate-700 dark:text-slate-200"
                >
                  <Film className="w-3.5 h-3.5" />
                  Edit {draft.format === 'video' ? 'video' : 'slides'}
                </button>

                <button
                  type="button"
                  aria-label="More script options"
                  onClick={() => setShowMoreMenu((v) => !v)}
                  className="w-9 h-9 rounded-full horizon-glass-strong flex items-center justify-center text-slate-600 dark:text-slate-200"
                >
                  <MoreHorizontal className="w-4 h-4" />
                </button>

                {showMoreMenu && (
                  <div className="absolute right-0 top-full mt-2 w-56 rounded-2xl horizon-glass-strong p-1.5 z-40 text-xs font-medium space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setShowDetailsDrawer(true);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.08] flex items-center gap-2.5"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5 text-[#0492c2]" />
                      Details, notes &amp; versions
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        void handleOpenEditor();
                      }}
                      className="sm:hidden w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.08] flex items-center gap-2.5"
                    >
                      <Film className="w-3.5 h-3.5 text-[#0492c2]" />
                      Edit {draft.format === 'video' ? 'video' : 'slides'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setFocusMode((v) => !v);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.08] flex items-center gap-2.5"
                    >
                      <Maximize2 className="w-3.5 h-3.5 text-slate-400" />
                      {focusMode ? 'Exit focus mode' : 'Focus mode'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setShowMoreMenu(false);
                        setShowTemplatePicker(true);
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.08] flex items-center gap-2.5"
                    >
                      <Sparkles className="w-3.5 h-3.5 text-slate-400" />
                      Switch template
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopySpoken()}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.08] flex items-center gap-2.5"
                    >
                      {copiedSpoken ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5 text-slate-400" />}
                      Copy spoken script
                    </button>
                    <button
                      type="button"
                      onClick={handleExportMd}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.08] flex items-center gap-2.5"
                    >
                      <Download className="w-3.5 h-3.5 text-slate-400" />
                      Export Markdown (.md)
                    </button>
                    <hr className="my-1 border-slate-200/60 dark:border-white/10" />
                    <button
                      type="button"
                      onClick={() => void handleDeleteCurrent()}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-rose-500/10 text-rose-500 flex items-center gap-2.5"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      Delete script
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Clean Editorial Sheet (Single Glass Surface, Zero Nested Boxes) */}
            <article className="rounded-[2rem] horizon-glass px-5 sm:px-9 py-6 sm:py-9 space-y-6">
              {/* Emoji + Title + Quiet Single-Line Read Time */}
              <div className="space-y-3 pb-5 border-b border-slate-200/60 dark:border-white/[0.07]">
                <div className="flex items-start gap-3">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowEmojiPicker((v) => !v)}
                      aria-label="Change icon"
                      className="text-2xl sm:text-3xl leading-none pt-1 hover:scale-110 transition-transform"
                    >
                      {draft.iconEmoji || '📝'}
                    </button>
                    {showEmojiPicker && (
                      <div className="absolute left-0 top-full mt-2 z-30 rounded-2xl horizon-glass-strong p-2 grid grid-cols-6 gap-1 w-52">
                        {SCRIPT_EMOJI_PICKS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => {
                              scheduleAutoSave({ ...draft, iconEmoji: em }, blocks);
                              setShowEmojiPicker(false);
                            }}
                            className="w-7 h-7 rounded-lg hover:bg-slate-200/70 dark:hover:bg-white/10 text-lg flex items-center justify-center"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <input
                    type="text"
                    data-input="script-title"
                    value={draft.title}
                    onChange={(e) => scheduleAutoSave({ ...draft, title: e.target.value }, blocks)}
                    placeholder="Untitled script…"
                    className="flex-1 min-w-0 bg-transparent text-2xl sm:text-3xl font-bold tracking-tight focus:outline-none placeholder:text-slate-400"
                  />
                </div>

                {/* Single Quiet Meta Line + Hairline Pacing Bar */}
                <div data-section="script-pacing-bar" className="space-y-2">
                  <div className="flex items-center justify-between gap-3 flex-wrap text-xs text-slate-500 dark:text-slate-400">
                    <span>
                      About <strong className="text-slate-800 dark:text-slate-100">{metrics.formattedDuration}</strong> read
                      {draft.targetSeconds ? ` of ${formatSecondsCompact(draft.targetSeconds)}` : ''}
                      {' · '}
                      {metrics.spokenWords} words
                      {' · '}
                      {PLATFORM_META[draft.platform].label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowDetailsDrawer(true)}
                      className="text-xs font-medium text-[#0492c2] dark:text-[#38bdf8] hover:underline"
                    >
                      {saveState === 'saving' ? 'Saving…' : 'Saved · Edit details'}
                    </button>
                  </div>
                  {draft.targetSeconds ? (
                    <div className="h-1 rounded-full bg-slate-900/[0.06] dark:bg-white/[0.08] overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          metrics.pacingStatus === 'over'
                            ? 'bg-rose-500'
                            : metrics.pacingStatus === 'under'
                              ? 'bg-[#0492c2]/60'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${metrics.progressPct}%` }}
                      />
                    </div>
                  ) : null}
                </div>
              </div>

              {/* Clean Writing Canvas */}
              <ScriptBlockEditor
                blocks={blocks}
                layout={draft.scriptLayout || 'document'}
                focusMode={focusMode}
                onLayoutChange={(nextLayout) =>
                  scheduleAutoSave({ ...draft, scriptLayout: nextLayout }, blocks)
                }
                onChange={(nextBlocks) => scheduleAutoSave(draft, nextBlocks)}
              />

              {/* Linked Scripts (shown only if present) */}
              {wikilinks.length > 0 && (
                <div className="pt-4 border-t border-slate-200/50 dark:border-white/[0.06] flex items-center gap-2 flex-wrap">
                  <span className="text-xs text-slate-400">Linked:</span>
                  {wikilinks.map((wl) => (
                    <button
                      key={wl}
                      type="button"
                      onClick={() => void handleOpenOrCreateWikilink(wl)}
                      className="px-2.5 py-1 rounded-full bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] text-xs font-medium"
                    >
                      {wl}
                    </button>
                  ))}
                </div>
              )}
            </article>
          </div>
        </main>
      ) : (
        /* ================= CLEAN SCRIPTS LIBRARY ================= */
        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 sm:pt-10 pb-28 md:pb-16 space-y-8">
          {/* Calm Header */}
          <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-3xl font-bold tracking-tight">Scripts</h1>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Write simply, read on camera, and move straight to editing.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                data-action="scripts-import-md"
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full horizon-glass-btn text-xs font-semibold"
              >
                <Upload className="w-3.5 h-3.5" />
                Import
              </button>
              <button
                type="button"
                data-action="scripts-new"
                onClick={() => setShowTemplatePicker(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full horizon-glass-cta text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                New script
              </button>
            </div>
          </header>

          {/* Subtle Starter Strip (borderless tonal tiles) */}
          <section className="space-y-3">
            <p className="text-xs font-medium text-slate-400">Start from a format</p>
            <div className="flex gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
              {SCRIPT_TEMPLATES.map((tmpl) => (
                <button
                  key={tmpl.id}
                  type="button"
                  data-script-template={tmpl.id}
                  onClick={() => void createFromTemplate(tmpl)}
                  className="w-[190px] shrink-0 text-left rounded-2xl horizon-list-group p-4 space-y-1 hover:bg-white/90 dark:hover:bg-white/[0.07] transition-colors"
                >
                  <span className="text-lg block">{tmpl.emoji}</span>
                  <p className="text-sm font-semibold leading-tight pt-1">{tmpl.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{tmpl.badge}</p>
                </button>
              ))}
            </div>
          </section>

          {/* Search & View Switch */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search scripts…"
                  className="w-full pl-10 pr-4 py-2 rounded-full horizon-glass-inset text-sm focus:outline-none"
                />
              </div>
              {dbView !== 'kanban' && (
                <select
                  aria-label="Filter by status"
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value as 'all' | WorkflowStage)}
                  className="px-3 py-2 rounded-full horizon-glass-btn text-xs font-medium"
                >
                  <option value="all">All</option>
                  {WORKFLOW_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>{st.label}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="inline-flex p-0.5 rounded-full bg-slate-900/[0.04] dark:bg-white/[0.06] text-xs font-medium self-start sm:self-auto">
              {[
                { id: 'grid', label: 'Cards', icon: LayoutGrid },
                { id: 'kanban', label: 'Board', icon: Kanban },
                { id: 'table', label: 'List', icon: Table2 },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  data-scripts-view={id}
                  onClick={() => setDbView(id as DatabaseView)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full transition-all ${
                    dbView === id
                      ? 'bg-white dark:bg-white/[0.15] text-slate-900 dark:text-white shadow-sm font-semibold'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* Script Collections */}
          {!loaded ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[0, 1, 2].map((k) => (
                <div key={k} className="h-28 rounded-3xl horizon-list-group animate-pulse" />
              ))}
            </div>
          ) : filteredItems.length === 0 && dbView !== 'kanban' ? (
            <div className="rounded-3xl horizon-list-group p-12 text-center space-y-3">
              <p className="text-base font-semibold">No scripts yet</p>
              <p className="text-sm text-slate-500 dark:text-slate-400">
                Pick a starter format above or create a blank page to begin writing.
              </p>
            </div>
          ) : dbView === 'kanban' ? (
            <section className="flex gap-4 overflow-x-auto pb-3 -mx-4 px-4 sm:mx-0 sm:px-0">
              {WORKFLOW_STAGES.map((stage, stageIdx) => {
                const colItems = filteredItems.filter((i) => i.stage === stage.id);
                const isOver = dragStage === stage.id;
                return (
                  <div
                    key={stage.id}
                    data-kanban-col={stage.id}
                    onDragOver={(e) => {
                      e.preventDefault();
                      if (dragStage !== stage.id) setDragStage(stage.id);
                    }}
                    onDragLeave={() => {
                      if (dragStage === stage.id) setDragStage(null);
                    }}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragStage(null);
                      if (draggedId) {
                        void handleMoveItemStage(draggedId, stage.id);
                        setDraggedId(null);
                      }
                    }}
                    className={`w-[252px] shrink-0 rounded-2xl p-3 space-y-2.5 transition-colors ${
                      isOver
                        ? 'bg-[#0492c2]/10 ring-1 ring-[#0492c2]/40'
                        : 'bg-slate-900/[0.025] dark:bg-white/[0.03]'
                    }`}
                  >
                    <div className="flex items-center justify-between px-1.5">
                      <span className="inline-flex items-center gap-2 text-xs font-semibold">
                        <span className={`w-2 h-2 rounded-full ${stage.dotClass}`} />
                        {stage.label}
                      </span>
                      <span className="text-xs text-slate-400">{colItems.length}</span>
                    </div>

                    <div className="space-y-2 min-h-[100px]">
                      {colItems.map((item) => {
                        const m = computeScriptMetrics(
                          ensureScriptBlocks(item),
                          item.scriptWpm ?? DEFAULT_SCRIPT_WPM,
                          item.targetSeconds
                        );
                        return (
                          <div
                            key={item.id}
                            draggable
                            onDragStart={() => setDraggedId(item.id)}
                            onDragEnd={() => {
                              setDraggedId(null);
                              setDragStage(null);
                            }}
                            className="rounded-xl bg-white/85 dark:bg-white/[0.06] p-3 space-y-2 cursor-grab active:cursor-grabbing hover:bg-white dark:hover:bg-white/[0.1] transition-colors shadow-xs"
                          >
                            <button
                              type="button"
                              onClick={() => openScript(item.id)}
                              className="w-full text-left space-y-1"
                            >
                              <p className="text-sm font-semibold leading-snug line-clamp-2">
                                {item.iconEmoji ? `${item.iconEmoji} ` : ''}{item.title}
                              </p>
                              <p className="text-xs text-slate-400">
                                {PLATFORM_META[item.platform].label} · {m.formattedDuration}
                              </p>
                            </button>

                            <div className="flex items-center justify-between pt-1">
                              <button
                                type="button"
                                disabled={stageIdx === 0}
                                onClick={() => void handleMoveItemStage(item.id, WORKFLOW_STAGES[stageIdx - 1].id)}
                                aria-label="Move back"
                                className="p-1 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-400 disabled:opacity-25"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                disabled={stageIdx === WORKFLOW_STAGES.length - 1}
                                onClick={() => void handleMoveItemStage(item.id, WORKFLOW_STAGES[stageIdx + 1].id)}
                                aria-label="Move forward"
                                className="p-1 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-400 disabled:opacity-25"
                              >
                                <ArrowRight className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </section>
          ) : dbView === 'grid' ? (
            <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredItems.map((item) => {
                const st = WORKFLOW_STAGES.find((s) => s.id === item.stage) || WORKFLOW_STAGES[0];
                const m = computeScriptMetrics(
                  ensureScriptBlocks(item),
                  item.scriptWpm ?? DEFAULT_SCRIPT_WPM,
                  item.targetSeconds
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openScript(item.id)}
                    className="text-left rounded-3xl horizon-glass p-5 sm:p-6 space-y-3 hover:translate-y-[-2px] transition-all flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span className="inline-flex items-center gap-1.5">
                          <span className={`w-2 h-2 rounded-full ${st.dotClass}`} />
                          {st.shortLabel}
                        </span>
                        <span className="font-mono text-[#0492c2] dark:text-[#38bdf8]">
                          {m.formattedDuration}
                        </span>
                      </div>
                      <h3 className="text-base font-bold leading-snug">
                        {item.iconEmoji ? `${item.iconEmoji} ` : ''}{item.title}
                      </h3>
                      <p className="text-sm text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">
                        {item.hook || 'Open to write your opening hook and script lines.'}
                      </p>
                    </div>
                    <p className="text-xs text-slate-400 pt-2">
                      {PLATFORM_META[item.platform].label} · Updated {formatShortDate(item.updatedAt)}
                    </p>
                  </button>
                );
              })}
            </section>
          ) : (
            <section className="horizon-list-group overflow-hidden divide-y divide-slate-200/50 dark:divide-white/[0.06]">
              {filteredItems.map((item) => {
                const st = WORKFLOW_STAGES.find((s) => s.id === item.stage) || WORKFLOW_STAGES[0];
                const m = computeScriptMetrics(
                  ensureScriptBlocks(item),
                  item.scriptWpm ?? DEFAULT_SCRIPT_WPM,
                  item.targetSeconds
                );
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openScript(item.id)}
                    className="w-full text-left px-5 py-4 hover:bg-white/50 dark:hover:bg-white/[0.04] transition-colors flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="text-lg shrink-0">{item.iconEmoji || '📝'}</span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{item.title}</p>
                        <p className="text-xs text-slate-400">
                          {PLATFORM_META[item.platform].label} · {st.shortLabel}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-[#0492c2] dark:text-[#38bdf8] shrink-0">
                      {m.formattedDuration}
                    </span>
                  </button>
                );
              })}
            </section>
          )}
        </main>
      )}

      {/* Details & Settings Slide-Over Sheet (keeps writing canvas ultra-clean!) */}
      {showDetailsDrawer && draft && (
        <div
          onClick={() => setShowDetailsDrawer(false)}
          className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-sm"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm h-full horizon-glass-strong p-6 overflow-y-auto space-y-6"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold">Script details</h2>
              <button
                type="button"
                onClick={() => setShowDetailsDrawer(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-sm">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-400">Status</span>
                <select
                  value={draft.stage}
                  onChange={(e) =>
                    scheduleAutoSave({ ...draft, stage: e.target.value as WorkflowStage }, blocks)
                  }
                  className="w-full px-3 py-2 rounded-xl horizon-glass-inset font-medium"
                >
                  {WORKFLOW_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>{st.label}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-400">Platform</span>
                <select
                  value={draft.platform}
                  onChange={(e) =>
                    scheduleAutoSave({ ...draft, platform: e.target.value as SocialPlatformId }, blocks)
                  }
                  className="w-full px-3 py-2 rounded-xl horizon-glass-inset font-medium"
                >
                  {Object.values(PLATFORM_META).map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-400">Goal length</span>
                  <select
                    value={draft.targetSeconds ?? 60}
                    onChange={(e) =>
                      scheduleAutoSave({ ...draft, targetSeconds: Number(e.target.value) }, blocks)
                    }
                    className="w-full px-3 py-2 rounded-xl horizon-glass-inset font-medium"
                  >
                    {DURATION_PRESETS.map((dp) => (
                      <option key={dp.seconds} value={dp.seconds}>{dp.label}</option>
                    ))}
                  </select>
                </label>

                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-400">Reading pace</span>
                  <select
                    value={draft.scriptWpm ?? DEFAULT_SCRIPT_WPM}
                    onChange={(e) =>
                      scheduleAutoSave({ ...draft, scriptWpm: Number(e.target.value) }, blocks)
                    }
                    className="w-full px-3 py-2 rounded-xl horizon-glass-inset font-medium"
                  >
                    {[120, 135, 150, 165, 180, 200].map((v) => (
                      <option key={v} value={v}>{v} wpm</option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-400">Publish date</span>
                <input
                  type="date"
                  value={draft.scheduledDate || ''}
                  onChange={(e) =>
                    scheduleAutoSave({ ...draft, scheduledDate: e.target.value || null }, blocks)
                  }
                  className="w-full px-3 py-2 rounded-xl horizon-glass-inset"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-400">Sponsor (optional)</span>
                <input
                  type="text"
                  value={draft.sponsor || ''}
                  onChange={(e) => scheduleAutoSave({ ...draft, sponsor: e.target.value }, blocks)}
                  placeholder="Brand name…"
                  className="w-full px-3 py-2 rounded-xl horizon-glass-inset"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-400">Linked project</span>
                <select
                  value={draft.linkedProjectId || ''}
                  onChange={(e) => {
                    const picked = linkOptions.find((o) => o.id === e.target.value);
                    scheduleAutoSave(
                      {
                        ...draft,
                        linkedProjectId: picked?.id,
                        linkedProjectKind: picked?.kind,
                        linkedProjectTitle: picked?.title,
                      },
                      blocks
                    );
                  }}
                  className="w-full px-3 py-2 rounded-xl horizon-glass-inset"
                >
                  <option value="">None</option>
                  {linkOptions.map((o) => (
                    <option key={o.id} value={o.id}>{o.label}</option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-400">Research &amp; reference notes</span>
                <textarea
                  rows={4}
                  value={draft.researchNotes || ''}
                  onChange={(e) =>
                    scheduleAutoSave({ ...draft, researchNotes: e.target.value }, blocks)
                  }
                  placeholder="Links, reminders, or [[Another script]]…"
                  className="w-full px-3 py-2.5 rounded-xl horizon-glass-inset text-xs leading-relaxed"
                />
              </label>
            </div>

            {/* Saved Draft Versions */}
            <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-500 inline-flex items-center gap-1.5">
                  <History className="w-3.5 h-3.5" /> Saved versions
                </span>
                <button
                  type="button"
                  onClick={handleSaveSnapshot}
                  className="text-xs font-semibold text-[#0492c2] dark:text-[#38bdf8] hover:underline"
                >
                  + Save now
                </button>
              </div>
              {(draft.scriptSnapshots || []).length === 0 ? (
                <p className="text-xs text-slate-400">
                  Save a copy anytime before making big edits.
                </p>
              ) : (
                <div className="space-y-1">
                  {(draft.scriptSnapshots || []).map((snap) => (
                    <button
                      key={snap.id}
                      type="button"
                      onClick={() => handleRestoreSnapshot(snap)}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-slate-900/[0.04] dark:hover:bg-white/[0.08] text-xs flex items-center justify-between"
                    >
                      <span className="font-medium">{snap.label}</span>
                      <span className="text-slate-400">Restore</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Template Picker Modal */}
      {showTemplatePicker && (
        <div
          onClick={() => setShowTemplatePicker(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl horizon-glass-strong p-6 space-y-5 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">
                  {isEditing ? 'Switch format' : 'New script'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Pick a ready-made flow or start blank.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplatePicker(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SCRIPT_TEMPLATES.map((tmpl) => (
                <button
                  key={tmpl.id}
                  type="button"
                  onClick={() =>
                    isEditing ? applyTemplateToCurrent(tmpl) : void createFromTemplate(tmpl)
                  }
                  className="text-left rounded-2xl horizon-glass-inset p-4 space-y-1 hover:bg-white/80 dark:hover:bg-white/[0.08] transition-colors"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{tmpl.emoji}</span>
                    <span className="text-xs font-medium text-[#0492c2] dark:text-[#38bdf8]">
                      {tmpl.badge}
                    </span>
                  </div>
                  <p className="text-sm font-bold pt-1">{tmpl.name}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{tmpl.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Import Markdown Modal */}
      {showImportModal && (
        <div
          onClick={() => setShowImportModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl horizon-glass-strong p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-bold">Import script</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paste notes from Notion, Obsidian, or Google Docs.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="w-8 h-8 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={8}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder="Paste your script here…"
              className="w-full rounded-2xl horizon-glass-inset p-4 text-sm leading-relaxed focus:outline-none"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-full horizon-glass-btn text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={() => void handleImportMd()}
                className="px-5 py-2 rounded-full horizon-glass-cta text-white text-xs font-bold disabled:opacity-45"
              >
                Import
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dual-Mode Teleprompter (Classic or Camera) */}
      {showTeleprompter && draft && (
        <TeleprompterModal
          title={draft.title}
          blocks={blocks}
          initialWpm={draft.scriptWpm ?? DEFAULT_SCRIPT_WPM}
          onWpmChange={(nextWpm) => scheduleAutoSave({ ...draft, scriptWpm: nextWpm }, blocks)}
          onClose={() => setShowTeleprompter(false)}
        />
      )}

      {toast && (
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
};
