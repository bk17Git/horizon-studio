import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  FileText,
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
  Clock,
  Briefcase,
  Link2,
  BookOpen,
  Sparkles,
  X,
  PanelLeft,
  ChevronRight,
  Calendar,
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

type DatabaseView = 'kanban' | 'grid' | 'table';

function formatShortDate(ts: number): string {
  if (!ts) return 'Local';
  try {
    return new Date(ts).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  } catch {
    return 'Local';
  }
}

/**
 * Notion- & Obsidian-inspired Local-Only Video Scripting Studio (/scripts):
 * - Database views: Kanban pipeline (drag-and-drop), Cards Grid, and Table
 * - Modular block editor with "/" slash commands, 2-Column A-Roll / B-Roll split, Toggles & Callouts
 * - Live speaking-time pacing bar (counts spoken lines only) + camera-ready Teleprompter
 * - Local revision snapshots, Markdown (.md) import/export, [[wikilinks]], and direct Video Editor handoff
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
  const [dbView, setDbView] = useState<DatabaseView>('kanban');
  const [searchQuery, setSearchQuery] = useState('');
  const [stageFilter, setStageFilter] = useState<'all' | WorkflowStage>('all');
  const [draggedId, setDraggedId] = useState<string | null>(null);
  const [dragStage, setDragStage] = useState<WorkflowStage | null>(null);

  // Active editor state
  const [draft, setDraft] = useState<ContentPlanItem | null>(null);
  const [blocks, setBlocks] = useState<ScriptBlock[]>([]);
  const [saveState, setSaveState] = useState<'saved' | 'saving'>('saved');
  const [focusMode, setFocusMode] = useState(false);
  const [showSidebar, setShowSidebar] = useState(true);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [showProperties, setShowProperties] = useState(true);
  const [showResearch, setShowResearch] = useState(false);
  const [showSnapshots, setShowSnapshots] = useState(false);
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

  // Load local database & media project links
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

  // Sync active document from ?id= query param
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
      setBlocks((prev) => (draft?.id === found.id && prev.length > 0 ? prev : ensureScriptBlocks(found)));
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

  // Flush pending autosave on unmount or tab hide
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
      setShowSnapshots(false);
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
    setSearchParams({});
  };

  const createFromTemplate = async (tmpl: ScriptTemplateDef, customTitle?: string) => {
    const freshBlocks = tmpl.buildBlocks();
    const base = createBlankContentItem({
      title: customTitle || (tmpl.id === 'blank' ? 'Untitled Script' : `${tmpl.name} Draft`),
      niche: profile.followedNiches[0] || 'creator-growth',
      platform: profile.defaultPlatform,
      format: tmpl.recommendedFormat,
      stage: 'scripting',
      scriptBlocks: freshBlocks,
      scriptLayout: 'two-column',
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
    flash(`Created from ${tmpl.name}`);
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
    flash(`Applied ${tmpl.name}`);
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
    setSearchParams({});
    flash('Script deleted');
  };

  const handleSaveSnapshot = () => {
    if (!draft) return;
    const existing = Array.isArray(draft.scriptSnapshots) ? draft.scriptSnapshots : [];
    const nextSnap: ScriptSnapshot = {
      id: `snap-${Date.now().toString(36)}`,
      label: `v${existing.length + 1} · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      createdAt: Date.now(),
      blocks: blocks.map((b) => ({ ...b })),
    };
    scheduleAutoSave({ ...draft, scriptSnapshots: [nextSnap, ...existing].slice(0, 10) }, blocks);
    flash(`Saved snapshot ${nextSnap.label}`);
  };

  const handleAiPolishScript = async () => {
    if (!draft) return;
    const spokenDump = blocks
      .filter((b) => (b.type === 'spoken' || (b.type === 'callout' && b.tone === 'hook')) && b.text.trim())
      .map((b) => b.text.trim())
      .join('\n');
    if (!spokenDump && !draft.title.trim()) {
      flash('Write a rough line or title first');
      return;
    }

    setAiPolishing(true);
    const res = await requestAiText({
      task: 'polish_script',
      prompt: `Polish and tighten this creator script titled "${draft.title || 'Untitled'}" with punchy spoken flow and strong visual cues.`,
      format: draft.format,
      platform: draft.platform,
      tone: 'punchy',
      niche: draft.niche,
      currentScript: spokenDump,
    });
    setAiPolishing(false);

    if (!res.ok) {
      flash(res.message);
      return;
    }

    // Automatically snapshot the user's original blocks before replacing (1-tap undo!)
    const existingSnaps = Array.isArray(draft.scriptSnapshots) ? draft.scriptSnapshots : [];
    const backupSnap: ScriptSnapshot = {
      id: `snap-pre-ai-${Date.now().toString(36)}`,
      label: `Before AI · ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      createdAt: Date.now(),
      blocks: blocks.map((b) => ({ ...b })),
    };

    const nextBlocks: ScriptBlock[] = [
      createScriptBlock('heading', { text: 'Polished Opening Hook' }),
      createScriptBlock('callout', {
        tone: 'hook',
        text: res.data.hooks[0]?.text || draft.hook,
        broll: res.data.beats[0]?.visualCue || 'Strong mid-action opening shot.',
      }),
      createScriptBlock('toggle', {
        open: false,
        text: 'Alternate AI Hooks (A/B Test)',
        details: res.data.hooks.map((h) => `• [${h.label}] ${h.text}`).join('\n'),
      }),
      createScriptBlock('heading', { text: 'Polished Script Beats' }),
      ...res.data.beats.map((beat) =>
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
    flash(
      `Polished via ${res.provider === 'groq' ? 'Groq ZDR' : 'Cloudflare AI'} (old draft saved in Snapshots)`
    );
  };

  const handleRestoreSnapshot = (snap: ScriptSnapshot) => {
    if (!draft) return;
    scheduleAutoSave(draft, snap.blocks.map((b) => ({ ...b })));
    setShowSnapshots(false);
    flash(`Restored ${snap.label}`);
  };

  const handleExportMd = () => {
    if (!draft) return;
    const m = computeScriptMetrics(blocks, draft.scriptWpm ?? DEFAULT_SCRIPT_WPM, draft.targetSeconds);
    const md = exportScriptToMarkdown(draft, blocks, m);
    const slug = (draft.title || 'script').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48);
    downloadTextFile(md, `${slug}.md`, 'text/markdown;charset=utf-8');
    flash('Exported Markdown (.md)');
  };

  const handleImportMd = async () => {
    if (!importText.trim()) return;
    const parsedBlocks = importMarkdownToScriptBlocks(importText);
    const heading = parsedBlocks.find((b) => b.type === 'heading' && b.text.trim());
    const base = createBlankContentItem({
      title: heading?.text.trim() || 'Imported Script',
      niche: profile.followedNiches[0] || 'creator-growth',
      platform: profile.defaultPlatform,
      format: 'video',
      stage: 'scripting',
      scriptBlocks: parsedBlocks,
      scriptLayout: 'two-column',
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
    flash('Imported Markdown script!');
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
      flash('Copied clean spoken script');
    } catch {
      // Ignore clipboard restriction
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
      {!focusMode && <AppShellNav activeTab="scripts" />}

      {/* ================= SCRIPT DOCUMENT WORKSPACE ================= */}
      {isEditing && draft && metrics ? (
        <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 pt-4 pb-28 md:pb-12 flex gap-5">
          {/* Desktop Notion-like Sidebar Switcher */}
          {showSidebar && !focusMode && (
            <aside className="hidden lg:flex flex-col w-64 shrink-0 rounded-3xl horizon-glass p-3.5 h-[calc(100vh-7rem)] sticky top-20 gap-3">
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={closeScript}
                  className="inline-flex items-center gap-1.5 text-xs font-extrabold text-slate-600 dark:text-slate-300 hover:text-[#0492c2]"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  All Scripts ({items.length})
                </button>
                <button
                  type="button"
                  onClick={() => void createFromTemplate(SCRIPT_TEMPLATES[0])}
                  aria-label="New script"
                  className="w-7 h-7 rounded-full horizon-glass-btn flex items-center justify-center text-[#0492c2]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto space-y-1 pr-0.5">
                {items.map((row) => {
                  const active = row.id === draft.id;
                  const rowStage = WORKFLOW_STAGES.find((s) => s.id === row.stage) || WORKFLOW_STAGES[0];
                  return (
                    <button
                      key={row.id}
                      type="button"
                      onClick={() => openScript(row.id)}
                      className={`w-full text-left p-2.5 rounded-2xl transition-colors flex items-center gap-2 ${
                        active
                          ? 'bg-[#0492c2]/15 text-[#0492c2] dark:text-[#7dd3fc] border border-[#0492c2]/25'
                          : 'border border-transparent hover:bg-white/50 dark:hover:bg-white/5 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      <span className="text-sm shrink-0">{row.iconEmoji || '📝'}</span>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold truncate">{row.title}</p>
                        <p className="text-[10px] text-slate-400 flex items-center gap-1">
                          <span className={`w-1.5 h-1.5 rounded-full ${rowStage.dotClass}`} />
                          {rowStage.shortLabel}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </aside>
          )}

          {/* Main Script Canvas */}
          <div className={`flex-1 min-w-0 space-y-4 ${focusMode ? 'max-w-4xl mx-auto pt-2' : ''}`}>
            {/* Workspace Action Bar */}
            <div className="rounded-3xl horizon-glass p-2.5 sm:px-4 flex items-center justify-between gap-2 flex-wrap sticky top-2 md:top-[4.5rem] z-30">
              <div className="flex items-center gap-1.5">
                {focusMode ? (
                  <button
                    type="button"
                    onClick={() => setFocusMode(false)}
                    className="px-3 py-1.5 rounded-full horizon-glass-btn text-xs font-bold inline-flex items-center gap-1.5"
                  >
                    <Minimize2 className="w-3.5 h-3.5" />
                    Exit Focus
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={closeScript}
                      className="lg:hidden px-3 py-1.5 rounded-full horizon-glass-btn text-xs font-bold inline-flex items-center gap-1"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      Scripts
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowSidebar((v) => !v)}
                      title="Toggle scripts sidebar"
                      className="hidden lg:inline-flex p-2 rounded-full horizon-glass-btn text-slate-600 dark:text-slate-200"
                    >
                      <PanelLeft className="w-4 h-4" />
                    </button>
                  </>
                )}

                <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 px-2 hidden sm:inline">
                  {saveState === 'saving' ? 'Saving locally…' : 'Saved on device'}
                </span>
              </div>

              <div className="flex items-center gap-1.5 flex-wrap justify-end">
                <button
                  type="button"
                  data-action="script-launch-teleprompter"
                  onClick={() => setShowTeleprompter(true)}
                  className="px-3.5 py-1.5 rounded-full horizon-glass-cta text-white text-xs font-extrabold inline-flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  <span>Teleprompter</span>
                </button>

                <button
                  type="button"
                  data-action="script-ai-polish"
                  disabled={aiPolishing}
                  onClick={() => void handleAiPolishScript()}
                  title="Polish script via free Cloudflare AI / Groq (auto-saves snapshot first)"
                  className="px-3 py-1.5 rounded-full horizon-glass-btn text-xs font-bold inline-flex items-center gap-1 text-[#0492c2] dark:text-[#38bdf8] disabled:opacity-60"
                >
                  <Sparkles className={`w-3.5 h-3.5 ${aiPolishing ? 'animate-spin' : ''}`} />
                  <span className="hidden sm:inline">{aiPolishing ? 'Polishing…' : 'AI Polish'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleOpenEditor()}
                  className="px-3 py-1.5 rounded-full horizon-glass-btn text-xs font-bold inline-flex items-center gap-1 text-[#0492c2] dark:text-[#38bdf8]"
                >
                  <Film className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Edit {draft.format === 'video' ? 'Video' : 'Slides'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setFocusMode((v) => !v)}
                  title={focusMode ? 'Exit Zen focus mode' : 'Zen Focus mode'}
                  aria-label="Toggle focus mode"
                  className="hidden sm:inline-flex p-2 rounded-full horizon-glass-btn text-slate-600 dark:text-slate-200"
                >
                  {focusMode ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowSnapshots((v) => !v)}
                    title="Revision history snapshots"
                    aria-label="Revision snapshots"
                    className="p-2 rounded-full horizon-glass-btn text-slate-600 dark:text-slate-200"
                  >
                    <History className="w-3.5 h-3.5" />
                  </button>
                  {showSnapshots && (
                    <div className="absolute right-0 top-full mt-2 w-64 rounded-2xl horizon-glass-strong p-3 space-y-2 z-40">
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
                          Draft Snapshots
                        </span>
                        <button
                          type="button"
                          onClick={handleSaveSnapshot}
                          className="px-2.5 py-1 rounded-full horizon-glass-cta text-white text-[10px] font-bold"
                        >
                          + Save Version
                        </button>
                      </div>
                      {(draft.scriptSnapshots || []).length === 0 ? (
                        <p className="text-[11px] text-slate-400">
                          Save a version before rewriting hooks or cutting beats.
                        </p>
                      ) : (
                        <div className="space-y-1 max-h-48 overflow-y-auto">
                          {(draft.scriptSnapshots || []).map((snap) => (
                            <button
                              key={snap.id}
                              type="button"
                              onClick={() => handleRestoreSnapshot(snap)}
                              className="w-full text-left px-2.5 py-1.5 rounded-xl hover:bg-[#0492c2]/10 text-[11px] flex items-center justify-between"
                            >
                              <span className="font-bold">{snap.label}</span>
                              <span className="text-[10px] text-slate-400">{snap.blocks.length} blk</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => void handleCopySpoken()}
                  title="Copy clean spoken script"
                  aria-label="Copy spoken script"
                  className="p-2 rounded-full horizon-glass-btn text-slate-600 dark:text-slate-200"
                >
                  {copiedSpoken ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                </button>

                <button
                  type="button"
                  onClick={handleExportMd}
                  title="Export Markdown (.md) for Obsidian / Notion"
                  aria-label="Export Markdown"
                  className="p-2 rounded-full horizon-glass-btn text-slate-600 dark:text-slate-200"
                >
                  <Download className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleDeleteCurrent()}
                  title="Delete script"
                  aria-label="Delete script"
                  className="p-2 rounded-full horizon-glass-btn text-slate-400 hover:text-rose-500"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Document Surface Card */}
            <article className="rounded-[2rem] horizon-glass p-4 sm:p-7 space-y-5">
              {/* Page Emoji + Title */}
              <div className="flex items-start gap-3">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowEmojiPicker((v) => !v)}
                    aria-label="Change script icon"
                    className="w-11 h-11 rounded-2xl horizon-glass-btn text-2xl flex items-center justify-center shrink-0"
                  >
                    {draft.iconEmoji || '📝'}
                  </button>
                  {showEmojiPicker && (
                    <div className="absolute left-0 top-full mt-1.5 z-30 rounded-2xl horizon-glass-strong p-2 grid grid-cols-6 gap-1 w-52">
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
                  placeholder="Untitled Video Script..."
                  className="flex-1 min-w-0 bg-transparent text-2xl sm:text-3xl font-extrabold tracking-tight focus:outline-none placeholder:text-slate-400"
                />
              </div>

              {/* Speaking-Time & Target Pacing Bar */}
              <div
                data-section="script-pacing-bar"
                className="rounded-2xl horizon-glass-inset p-3 sm:px-4 space-y-2"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap text-xs">
                  <div className="flex items-center gap-3 flex-wrap">
                    <span className="inline-flex items-center gap-1.5 font-extrabold text-[#0492c2] dark:text-[#38bdf8]">
                      <Clock className="w-3.5 h-3.5" />
                      {metrics.formattedDuration}
                      {draft.targetSeconds ? (
                        <span className="text-slate-400 font-semibold">
                          / {formatSecondsCompact(draft.targetSeconds)} target
                        </span>
                      ) : null}
                    </span>
                    <span className="font-mono font-bold text-slate-600 dark:text-slate-300">
                      {metrics.spokenWords} spoken words
                    </span>
                    <span className="text-slate-400 hidden sm:inline">
                      {metrics.brollCueCount} B-roll cue{metrics.brollCueCount === 1 ? '' : 's'}
                    </span>
                    {metrics.todoTotal > 0 && (
                      <span className="text-slate-400">
                        {metrics.todoDone}/{metrics.todoTotal} prep tasks
                      </span>
                    )}
                  </div>

                  {draft.targetSeconds ? (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${
                        metrics.pacingStatus === 'over'
                          ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                          : metrics.pacingStatus === 'under'
                            ? 'bg-amber-500/15 text-amber-700 dark:text-amber-300'
                            : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                      }`}
                    >
                      {metrics.pacingStatus === 'over'
                        ? 'Over cap — trim beats'
                        : metrics.pacingStatus === 'under'
                          ? 'Room for detail'
                          : 'On target'}
                    </span>
                  ) : null}
                </div>
                {draft.targetSeconds ? (
                  <div className="h-1.5 rounded-full bg-slate-200/70 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        metrics.pacingStatus === 'over'
                          ? 'bg-rose-500'
                          : metrics.pacingStatus === 'under'
                            ? 'bg-amber-400'
                            : 'bg-emerald-500'
                      }`}
                      style={{ width: `${metrics.progressPct}%` }}
                    />
                  </div>
                ) : null}
              </div>

              {/* Notion-Style Properties Toggle & Grid */}
              {!focusMode && (
                <div className="space-y-2.5 border-b border-slate-200/60 dark:border-white/10 pb-4">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setShowProperties((v) => !v)}
                      className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400 inline-flex items-center gap-1 hover:text-[#0492c2]"
                    >
                      <ChevronRight className={`w-3.5 h-3.5 transition-transform ${showProperties ? 'rotate-90' : ''}`} />
                      Properties
                    </button>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setShowResearch((v) => !v)}
                        className="text-[11px] font-bold text-slate-500 dark:text-slate-300 hover:text-[#0492c2] inline-flex items-center gap-1"
                      >
                        <BookOpen className="w-3 h-3" />
                        Research Notes
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowTemplatePicker(true)}
                        className="text-[11px] font-bold text-[#0492c2] dark:text-[#38bdf8] hover:underline inline-flex items-center gap-1"
                      >
                        <Sparkles className="w-3 h-3" />
                        Switch Template
                      </button>
                    </div>
                  </div>

                  {showProperties && (
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                      <label className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Stage</span>
                        <select
                          value={draft.stage}
                          onChange={(e) =>
                            scheduleAutoSave({ ...draft, stage: e.target.value as WorkflowStage }, blocks)
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl horizon-glass-inset font-bold"
                        >
                          {WORKFLOW_STAGES.map((st) => (
                            <option key={st.id} value={st.id}>{st.label}</option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Platform</span>
                        <select
                          value={draft.platform}
                          onChange={(e) =>
                            scheduleAutoSave({ ...draft, platform: e.target.value as SocialPlatformId }, blocks)
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl horizon-glass-inset font-bold"
                        >
                          {Object.values(PLATFORM_META).map((p) => (
                            <option key={p.id} value={p.id}>{p.label}</option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Target Length</span>
                        <select
                          value={draft.targetSeconds ?? 60}
                          onChange={(e) =>
                            scheduleAutoSave({ ...draft, targetSeconds: Number(e.target.value) }, blocks)
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl horizon-glass-inset font-bold"
                        >
                          {DURATION_PRESETS.map((dp) => (
                            <option key={dp.seconds} value={dp.seconds}>{dp.label}</option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase block">Pacing (WPM)</span>
                        <select
                          value={draft.scriptWpm ?? DEFAULT_SCRIPT_WPM}
                          onChange={(e) =>
                            scheduleAutoSave({ ...draft, scriptWpm: Number(e.target.value) }, blocks)
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl horizon-glass-inset font-bold"
                        >
                          {[120, 135, 150, 165, 180, 200].map((v) => (
                            <option key={v} value={v}>{v} WPM</option>
                          ))}
                        </select>
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <Calendar className="w-2.5 h-2.5" /> Publish Date
                        </span>
                        <input
                          type="date"
                          value={draft.scheduledDate || ''}
                          onChange={(e) =>
                            scheduleAutoSave({ ...draft, scheduledDate: e.target.value || null }, blocks)
                          }
                          className="w-full px-2.5 py-1.5 rounded-xl horizon-glass-inset font-mono text-[11px]"
                        />
                      </label>

                      <label className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <Briefcase className="w-2.5 h-2.5" /> Sponsor
                        </span>
                        <input
                          type="text"
                          value={draft.sponsor || ''}
                          onChange={(e) => scheduleAutoSave({ ...draft, sponsor: e.target.value }, blocks)}
                          placeholder="Optional brand..."
                          className="w-full px-2.5 py-1.5 rounded-xl horizon-glass-inset font-semibold"
                        />
                      </label>

                      <label className="space-y-1 col-span-2">
                        <span className="text-[10px] font-bold text-slate-400 uppercase flex items-center gap-1">
                          <Link2 className="w-2.5 h-2.5" /> Linked Local Project
                        </span>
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
                          className="w-full px-2.5 py-1.5 rounded-xl horizon-glass-inset font-semibold truncate"
                        >
                          <option value="">None (create new when editing)</option>
                          {linkOptions.map((o) => (
                            <option key={o.id} value={o.id}>{o.label}</option>
                          ))}
                        </select>
                      </label>
                    </div>
                  )}

                  {showResearch && (
                    <div className="rounded-2xl horizon-glass-inset p-3 space-y-1.5">
                      <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 block">
                        Research Notes &amp; [[Wikilinks]] (excluded from Teleprompter)
                      </span>
                      <textarea
                        rows={3}
                        value={draft.researchNotes || ''}
                        onChange={(e) =>
                          scheduleAutoSave({ ...draft, researchNotes: e.target.value }, blocks)
                        }
                        placeholder="Paste source URLs, stats, viewer comments, or link another script using [[Script Title]]..."
                        className="w-full bg-transparent text-xs leading-relaxed resize-y focus:outline-none placeholder:text-slate-400"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* Notion-Style Modular Block Editor */}
              <ScriptBlockEditor
                blocks={blocks}
                layout={draft.scriptLayout || 'two-column'}
                focusMode={focusMode}
                onLayoutChange={(nextLayout) =>
                  scheduleAutoSave({ ...draft, scriptLayout: nextLayout }, blocks)
                }
                onChange={(nextBlocks) => scheduleAutoSave(draft, nextBlocks)}
              />

              {/* Obsidian-Style [[Wikilinks]] */}
              {wikilinks.length > 0 && (
                <div className="pt-4 border-t border-slate-200/60 dark:border-white/10 flex items-center gap-2 flex-wrap">
                  <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    Linked Notes:
                  </span>
                  {wikilinks.map((wl) => (
                    <button
                      key={wl}
                      type="button"
                      onClick={() => void handleOpenOrCreateWikilink(wl)}
                      className="px-2.5 py-1 rounded-full horizon-glass-btn text-[11px] font-bold text-[#0492c2] dark:text-[#38bdf8]"
                    >
                      [[{wl}]]
                    </button>
                  ))}
                </div>
              )}
            </article>
          </div>
        </main>
      ) : (
        /* ================= SCRIPTS DATABASE (KANBAN / GRID / TABLE) ================= */
        <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5 sm:pt-8 pb-28 md:pb-14 space-y-6">
          {/* Header */}
          <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold text-[#0492c2] dark:text-[#38bdf8] flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5" />
                Notion-Style Scripting · Local-Only
              </p>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight mt-0.5">
                Script Studio
              </h1>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
                2-column A/B scripts, slash blocks, live WPM timing, teleprompter, Kanban pipeline &amp; Markdown export—all saved privately on this device.
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap shrink-0">
              <button
                type="button"
                data-action="scripts-import-md"
                onClick={() => setShowImportModal(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full horizon-glass-btn text-xs font-bold"
              >
                <Upload className="w-3.5 h-3.5 text-[#0492c2]" />
                Import .md
              </button>
              <button
                type="button"
                data-action="scripts-new"
                onClick={() => setShowTemplatePicker(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full horizon-glass-cta text-white text-xs font-bold"
              >
                <Plus className="w-3.5 h-3.5" />
                New Script
              </button>
            </div>
          </header>

          {/* Quick-Start Template Cards */}
          <section className="space-y-2.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-400">
              Start From a Proven Template
            </span>
            <div className="flex gap-3 overflow-x-auto scrollbar-none -mx-4 px-4 sm:mx-0 sm:px-0 pb-1">
              {SCRIPT_TEMPLATES.map((tmpl) => (
                <button
                  key={tmpl.id}
                  type="button"
                  data-script-template={tmpl.id}
                  onClick={() => void createFromTemplate(tmpl)}
                  className="w-[210px] shrink-0 text-left rounded-3xl horizon-glass p-4 space-y-1.5 hover:border-[#0492c2]/60 transition-all hover:-translate-y-0.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{tmpl.emoji}</span>
                    <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8]">
                      {tmpl.badge}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold leading-tight pt-1">{tmpl.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 leading-snug">
                    {tmpl.description}
                  </p>
                </button>
              ))}
            </div>
          </section>

          {/* Filter + View Switcher Bar */}
          <section className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search scripts, hooks, sponsors..."
                  className="w-full pl-9 pr-3 py-2 rounded-full horizon-glass-inset text-xs focus:outline-none focus:ring-2 focus:ring-[#0492c2]/40"
                />
              </div>
              {dbView !== 'kanban' && (
                <select
                  aria-label="Filter by stage"
                  value={stageFilter}
                  onChange={(e) => setStageFilter(e.target.value as 'all' | WorkflowStage)}
                  className="px-3 py-2 rounded-full horizon-glass-btn text-xs font-bold"
                >
                  <option value="all">All stages</option>
                  {WORKFLOW_STAGES.map((st) => (
                    <option key={st.id} value={st.id}>{st.label}</option>
                  ))}
                </select>
              )}
            </div>

            <div className="inline-flex p-1 rounded-full horizon-glass text-xs font-bold self-start sm:self-auto">
              {[
                { id: 'kanban', label: 'Board', icon: Kanban },
                { id: 'grid', label: 'Cards', icon: LayoutGrid },
                { id: 'table', label: 'Table', icon: Table2 },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  data-scripts-view={id}
                  onClick={() => setDbView(id as DatabaseView)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full transition-all ${
                    dbView === id
                      ? 'bg-white dark:bg-white/[0.16] text-[#0492c2] dark:text-[#7dd3fc] shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </section>

          {/* DATABASE CONTENT */}
          {!loaded ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[0, 1, 2].map((k) => (
                <div key={k} className="h-32 rounded-3xl horizon-glass animate-pulse" />
              ))}
            </div>
          ) : dbView === 'kanban' ? (
            <section className="flex gap-3.5 overflow-x-auto pb-3 -mx-4 px-4 sm:mx-0 sm:px-0">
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
                    className={`w-[270px] shrink-0 rounded-3xl p-3 space-y-2.5 transition-colors ${
                      isOver
                        ? 'horizon-glass-strong ring-2 ring-[#0492c2]'
                        : 'horizon-glass'
                    }`}
                  >
                    <div className="flex items-center justify-between px-1">
                      <span className="inline-flex items-center gap-1.5 text-xs font-extrabold">
                        <span className={`w-2 h-2 rounded-full ${stage.dotClass}`} />
                        {stage.label}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-slate-400">
                        {colItems.length}
                      </span>
                    </div>

                    <div className="space-y-2 min-h-[120px]">
                      {colItems.map((item) => {
                        const rowBlocks = ensureScriptBlocks(item);
                        const m = computeScriptMetrics(rowBlocks, item.scriptWpm ?? DEFAULT_SCRIPT_WPM, item.targetSeconds);
                        return (
                          <div
                            key={item.id}
                            draggable
                            onDragStart={() => setDraggedId(item.id)}
                            onDragEnd={() => {
                              setDraggedId(null);
                              setDragStage(null);
                            }}
                            className="rounded-2xl horizon-glass-inset p-3 space-y-2 cursor-grab active:cursor-grabbing hover:border-[#0492c2]/50 transition-all"
                          >
                            <button
                              type="button"
                              onClick={() => openScript(item.id)}
                              className="w-full text-left space-y-1"
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold border ${PLATFORM_META[item.platform].pillClass}`}>
                                  {PLATFORM_META[item.platform].shortLabel}
                                </span>
                                <span className="text-[10px] font-mono font-bold text-[#0492c2] dark:text-[#38bdf8]">
                                  {m.formattedDuration}
                                </span>
                              </div>
                              <p className="text-xs font-extrabold leading-snug line-clamp-2">
                                {item.iconEmoji ? `${item.iconEmoji} ` : ''}{item.title}
                              </p>
                              {item.sponsor && (
                                <p className="text-[10px] font-semibold text-emerald-600 dark:text-emerald-300 truncate">
                                  Sponsor: {item.sponsor}
                                </p>
                              )}
                            </button>

                            <div className="flex items-center justify-between pt-1 border-t border-slate-200/50 dark:border-white/10">
                              <button
                                type="button"
                                disabled={stageIdx === 0}
                                onClick={() => void handleMoveItemStage(item.id, WORKFLOW_STAGES[stageIdx - 1].id)}
                                aria-label="Move to previous stage"
                                className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-400 disabled:opacity-25"
                              >
                                <ArrowLeft className="w-3 h-3" />
                              </button>
                              <span className="text-[9px] text-slate-400">{m.spokenWords}w · {m.brollCueCount} B-roll</span>
                              <button
                                type="button"
                                disabled={stageIdx === WORKFLOW_STAGES.length - 1}
                                onClick={() => void handleMoveItemStage(item.id, WORKFLOW_STAGES[stageIdx + 1].id)}
                                aria-label="Move to next stage"
                                className="p-1 rounded-md hover:bg-slate-200/70 dark:hover:bg-white/10 text-slate-400 disabled:opacity-25"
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
            <section className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredItems.map((item) => {
                const st = WORKFLOW_STAGES.find((s) => s.id === item.stage) || WORKFLOW_STAGES[0];
                const m = computeScriptMetrics(ensureScriptBlocks(item), item.scriptWpm ?? DEFAULT_SCRIPT_WPM, item.targetSeconds);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openScript(item.id)}
                    className="text-left rounded-3xl horizon-glass p-5 space-y-3 hover:border-[#0492c2]/55 transition-all"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.badgeClass}`}>
                        {st.label}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-[#0492c2] dark:text-[#38bdf8]">
                        {m.formattedDuration}
                      </span>
                    </div>
                    <div>
                      <p className="text-base font-extrabold leading-snug">
                        {item.iconEmoji ? `${item.iconEmoji} ` : ''}{item.title}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 mt-1">
                        {item.hook || 'Open to write your hook, A-roll lines, and B-roll cues.'}
                      </p>
                    </div>
                    <div className="flex items-center justify-between text-[10px] font-semibold text-slate-400 pt-2 border-t border-slate-200/50 dark:border-white/10">
                      <span>{PLATFORM_META[item.platform].label} · {m.spokenWords} words</span>
                      <span>{formatShortDate(item.updatedAt)}</span>
                    </div>
                  </button>
                );
              })}
            </section>
          ) : (
            <section className="rounded-3xl horizon-glass overflow-x-auto">
              <table className="w-full text-left text-xs min-w-[640px]">
                <thead className="border-b border-slate-200/60 dark:border-white/10 text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-3 px-4">Script Title</th>
                    <th className="py-3 px-3">Stage</th>
                    <th className="py-3 px-3">Platform</th>
                    <th className="py-3 px-3">Est. Read</th>
                    <th className="py-3 px-3">Sponsor</th>
                    <th className="py-3 px-4 text-right">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200/40 dark:divide-white/5">
                  {filteredItems.map((item) => {
                    const st = WORKFLOW_STAGES.find((s) => s.id === item.stage) || WORKFLOW_STAGES[0];
                    const m = computeScriptMetrics(ensureScriptBlocks(item), item.scriptWpm ?? DEFAULT_SCRIPT_WPM, item.targetSeconds);
                    return (
                      <tr
                        key={item.id}
                        onClick={() => openScript(item.id)}
                        className="hover:bg-[#0492c2]/5 cursor-pointer transition-colors"
                      >
                        <td className="py-3 px-4 font-bold">
                          {item.iconEmoji ? `${item.iconEmoji} ` : ''}{item.title}
                        </td>
                        <td className="py-3 px-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${st.badgeClass}`}>
                            {st.shortLabel}
                          </span>
                        </td>
                        <td className="py-3 px-3">{PLATFORM_META[item.platform].label}</td>
                        <td className="py-3 px-3 font-mono text-[#0492c2] dark:text-[#38bdf8]">
                          {m.formattedDuration} ({m.spokenWords}w)
                        </td>
                        <td className="py-3 px-3 text-slate-500">{item.sponsor || '—'}</td>
                        <td className="py-3 px-4 text-right text-slate-400">{formatShortDate(item.updatedAt)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}
        </main>
      )}

      {/* Template Picker Modal */}
      {showTemplatePicker && (
        <div
          onClick={() => setShowTemplatePicker(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-3xl horizon-glass-strong p-5 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold">
                  {isEditing ? 'Switch Script Template' : 'New Script Template'}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {isEditing
                    ? 'Replaces the current blocks with this structure (tip: save a Snapshot first!).'
                    : 'Choose a structured creator blueprint or start blank.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowTemplatePicker(false)}
                className="p-1.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10"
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
                  className="text-left rounded-2xl horizon-glass-inset p-4 space-y-1 hover:border-[#0492c2]/60 transition-all"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xl">{tmpl.emoji}</span>
                    <span className="text-[10px] font-bold text-[#0492c2] dark:text-[#38bdf8]">
                      {tmpl.badge}
                    </span>
                  </div>
                  <p className="text-sm font-extrabold">{tmpl.name}</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{tmpl.description}</p>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Markdown Import Modal (Notion / Obsidian migration!) */}
      {showImportModal && (
        <div
          onClick={() => setShowImportModal(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-sm p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-3xl horizon-glass-strong p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-extrabold">Import Markdown Script</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Paste directly from Notion, Obsidian, or Google Docs (`# Heading`, `- [ ] To-Do`, `&gt; [!HOOK]`).
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="p-1.5 rounded-full hover:bg-slate-200/70 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={9}
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder={'## 0-3s Hook\n> [!HOOK] Stop spending hours editing captions.\n\nHere is the 3-step shortcut I use every week.\n- [ ] Film pickup B-roll'}
              className="w-full rounded-2xl horizon-glass-inset p-3.5 text-xs font-mono leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0492c2]/40"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowImportModal(false)}
                className="px-4 py-2 rounded-full horizon-glass-btn text-xs font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!importText.trim()}
                onClick={() => void handleImportMd()}
                className="px-5 py-2 rounded-full horizon-glass-cta text-white text-xs font-extrabold disabled:opacity-45"
              >
                Import into Studio
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Fullscreen Camera-Ready Teleprompter */}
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
        <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold shadow-xl">
          {toast}
        </div>
      )}
    </div>
  );
};
