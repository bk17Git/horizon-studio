import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Sparkles,
  Copy,
  Check,
  Calendar,
  ExternalLink,
  Image as ImageIcon,
  Layers,
  Film,
  Trash2,
  Download,
  Share2,
  Plus,
  Link2,
  CheckCircle2,
  Send,
  Wand2,
  FileText,
} from 'lucide-react';
import {
  ContentFormat,
  ContentPillar,
  ContentPlanItem,
  CreatorNiche,
  PILLAR_META,
  PLATFORM_META,
  SocialPlatformId,
  WORKFLOW_STAGES,
  WorkflowStage,
} from '../../types/workflow';
import {
  DEFAULT_NICHE_MAP,
  NICHE_CATALOG,
  generateHookVariations,
} from '../../data/creatorIdeas';
import {
  buildPublishPacket,
  downloadTextFile,
  exportMonthCalendarToIcs,
  getTodayLocalIso,
} from '../../utils/workflowStorage';
import { loadSavedProjects, SavedProjectMeta } from '../../utils/storage';
import { loadSavedVideoProjects } from '../../utils/videoStorage';
import { SavedVideoProjectMeta } from '../../types/video';

interface ContentItemDrawerProps {
  item: ContentPlanItem;
  isNew?: boolean;
  onSave: (item: ContentPlanItem) => Promise<void> | void;
  onDelete?: (id: string) => Promise<void> | void;
  onClose: () => void;
}

export const ContentItemDrawer: React.FC<ContentItemDrawerProps> = ({
  item,
  isNew = false,
  onSave,
  onDelete,
  onClose,
}) => {
  const navigate = useNavigate();
  const [draft, setDraft] = useState<ContentPlanItem>(() => ({
    ...item,
    outline: [...item.outline],
    hashtags: [...item.hashtags],
    checklist: { ...item.checklist },
  }));
  const [tagInput, setTagInput] = useState('');
  const [copied, setCopied] = useState(false);
  const [showHookLab, setShowHookLab] = useState(false);
  const [saving, setSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<'plan' | 'caption' | 'publish'>(
    item.stage === 'ready' || item.stage === 'scheduled' || item.stage === 'published'
      ? 'publish'
      : 'plan'
  );
  const [localPhotos, setLocalPhotos] = useState<SavedProjectMeta[]>([]);
  const [localVideos, setLocalVideos] = useState<SavedVideoProjectMeta[]>([]);

  useEffect(() => {
    let alive = true;
    Promise.all([loadSavedProjects(), loadSavedVideoProjects()])
      .then(([p, v]) => {
        if (!alive) return;
        setLocalPhotos(p);
        setLocalVideos(v);
      })
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const hookIdeas = useMemo(
    () => generateHookVariations(draft.title || 'your post', draft.niche),
    [draft.title, draft.niche]
  );

  const publishPacket = useMemo(() => buildPublishPacket(draft), [draft]);
  const platformMeta = PLATFORM_META[draft.platform];

  const handleSave = async (override?: Partial<ContentPlanItem>) => {
    setSaving(true);
    const merged: ContentPlanItem = {
      ...draft,
      ...override,
      updatedAt: Date.now(),
    };
    await onSave(merged);
    setSaving(false);
    onClose();
  };

  const handleCopyPacket = async () => {
    try {
      await navigator.clipboard.writeText(publishPacket.text);
      setCopied(true);
      setDraft((prev) => ({
        ...prev,
        checklist: { ...prev.checklist, captionCopied: true },
      }));
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback ignored cleanly
    }
  };

  const handleShareText = async () => {
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: draft.title || 'Horizon Studio Post',
          text: publishPacket.text,
        });
        return;
      } catch {
        // User cancelled or unsupported
      }
    }
    await handleCopyPacket();
  };

  const handleQuickDate = (offsetDays: number | 'next-mon' | 'clear') => {
    if (offsetDays === 'clear') {
      setDraft((prev) => ({
        ...prev,
        scheduledDate: null,
        scheduledTime: null,
        stage: prev.stage === 'scheduled' ? 'ready' : prev.stage,
      }));
      return;
    }
    const base = new Date();
    if (offsetDays === 'next-mon') {
      const diff = (8 - base.getDay()) % 7 || 7;
      base.setDate(base.getDate() + diff);
    } else {
      base.setDate(base.getDate() + offsetDays);
    }
    const iso = getTodayLocalIso(base);
    setDraft((prev) => ({
      ...prev,
      scheduledDate: iso,
      scheduledTime: prev.scheduledTime || PLATFORM_META[prev.platform].recommendedTime,
      stage: prev.stage === 'idea' || prev.stage === 'scripting' ? 'scheduled' : prev.stage,
    }));
  };

  const handleLaunchEditor = async (target: ContentFormat) => {
    const updated: ContentPlanItem = {
      ...draft,
      format: target,
      stage: draft.stage === 'idea' || draft.stage === 'scripting' ? 'editing' : draft.stage,
      updatedAt: Date.now(),
    };
    await onSave(updated);

    if (
      draft.linkedProjectId &&
      ((target === 'video' && draft.linkedProjectKind === 'video') ||
        (target !== 'video' && draft.linkedProjectKind !== 'video'))
    ) {
      navigate(
        target === 'video'
          ? `/video?projectId=${encodeURIComponent(draft.linkedProjectId)}`
          : `/editor?projectId=${encodeURIComponent(draft.linkedProjectId)}`
      );
      return;
    }

    if (target === 'video') {
      navigate('/video?ratio=9:16');
    } else if (target === 'photo') {
      navigate('/editor?slides=0&ratio=4:5');
    } else {
      navigate('/editor?slides=5&ratio=4:5');
    }
  };

  const addHashtag = () => {
    const cleaned = tagInput
      .trim()
      .split(/\s+/)
      .map((t) => t.replace(/[^a-zA-Z0-9_#]/g, ''))
      .filter(Boolean)
      .map((t) => (t.startsWith('#') ? t : `#${t}`));
    if (cleaned.length === 0) return;
    setDraft((prev) => ({
      ...prev,
      hashtags: Array.from(new Set([...prev.hashtags, ...cleaned])).slice(0, 20),
    }));
    setTagInput('');
  };

  const applyNicheHashtags = () => {
    const entry = DEFAULT_NICHE_MAP.get(draft.niche);
    if (!entry) return;
    setDraft((prev) => ({
      ...prev,
      hashtags: Array.from(new Set([...prev.hashtags, ...entry.hashtags])).slice(0, 20),
    }));
  };

  const handleDownloadSingleIcs = () => {
    const withDate = draft.scheduledDate
      ? draft
      : { ...draft, scheduledDate: getTodayLocalIso(), scheduledTime: platformMeta.recommendedTime };
    const ics = exportMonthCalendarToIcs([withDate], `Horizon: ${withDate.title}`);
    const slug = (withDate.title || 'post').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    downloadTextFile(ics, `horizon-${slug}.ics`, 'text/calendar;charset=utf-8');
  };

  const handleMarkPublished = () => {
    void handleSave({
      stage: 'published',
      publishedAt: Date.now(),
      scheduledDate: draft.scheduledDate || getTodayLocalIso(),
    });
  };

  const linkOptions = [
    ...localPhotos.map((p) => ({
      id: p.id,
      kind: (p.slideCount === 0 ? 'photo' : 'carousel') as ContentFormat,
      label: `${p.slideCount === 0 ? 'Photo' : `Carousel (${p.slideCount})`} · ${p.title}`,
      title: p.title,
    })),
    ...localVideos.map((v) => ({
      id: v.id,
      kind: 'video' as ContentFormat,
      label: `Video · ${v.title}`,
      title: v.title,
    })),
  ];

  return (
    <div
      data-modal="content-item-drawer"
      onClick={onClose}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/60 backdrop-blur-sm"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl h-full flex flex-col bg-white dark:bg-[#0b0f19] text-slate-900 dark:text-slate-100 border-l border-slate-200 dark:border-slate-800 shadow-2xl overflow-hidden"
      >
        {/* Drawer Header */}
        <div className="px-5 py-4 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#0492c2] dark:text-[#38bdf8]">
              {isNew ? 'New Content Plan' : 'Content Workspace'}
            </span>
            <h2 className="text-base font-extrabold truncate">
              {draft.title.trim() || 'Untitled Post Idea'}
            </h2>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              data-action="drawer-open-script-studio"
              onClick={async () => {
                await onSave({ ...draft, updatedAt: Date.now() });
                onClose();
                navigate(`/scripts?id=${encodeURIComponent(draft.id)}`);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full border border-[#0492c2]/30 bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] text-[11px] font-bold hover:bg-[#0492c2]/20"
            >
              <FileText className="w-3 h-3" />
              <span className="hidden sm:inline">Script Studio</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close content drawer"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="px-5 pt-3 pb-2 border-b border-slate-100 dark:border-slate-800 shrink-0">
          <div className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/70 dark:border-slate-800 text-xs font-bold">
            {[
              { id: 'plan', label: '1. Idea & Edit' },
              { id: 'caption', label: '2. Caption' },
              { id: 'publish', label: '3. Schedule & Post' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id as 'plan' | 'caption' | 'publish')}
                className={`py-1.5 rounded-lg transition-all ${
                  activeTab === t.id
                    ? 'bg-white dark:bg-slate-800 text-[#0492c2] dark:text-[#38bdf8] shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {activeTab === 'plan' && (
            <>
              <label className="block space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Post Title / Topic
                </span>
                <input
                  type="text"
                  data-input="workflow-title"
                  value={draft.title}
                  maxLength={120}
                  onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                  placeholder="e.g. 3 lighting tricks for golden hour reels"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-[#0492c2]/40"
                />
              </label>

              {/* Stage Selector */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Pipeline Stage
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {WORKFLOW_STAGES.map((st) => {
                    const active = draft.stage === st.id;
                    return (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            stage: st.id as WorkflowStage,
                            publishedAt: st.id === 'published' ? prev.publishedAt || Date.now() : prev.publishedAt,
                          }))
                        }
                        className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all ${
                          active
                            ? 'bg-[#0492c2] text-white border-[#0492c2] shadow-sm'
                            : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#0492c2]/40'
                        }`}
                      >
                        {st.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Format, Platform, Pillar, Niche Grid */}
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Platform</span>
                  <select
                    value={draft.platform}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, platform: e.target.value as SocialPlatformId }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                  >
                    {Object.values(PLATFORM_META).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Format</span>
                  <select
                    value={draft.format}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, format: e.target.value as ContentFormat }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                  >
                    <option value="photo">Single Photo</option>
                    <option value="carousel">Carousel Slides</option>
                    <option value="video">Video / Reel / Short</option>
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Content Pillar</span>
                  <select
                    value={draft.pillar}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, pillar: e.target.value as ContentPillar }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                  >
                    {Object.values(PILLAR_META).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.label} — {p.goal}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">Niche</span>
                  <select
                    value={draft.niche}
                    onChange={(e) =>
                      setDraft((prev) => ({ ...prev, niche: e.target.value as CreatorNiche }))
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-bold"
                  >
                    {NICHE_CATALOG.map((n) => (
                      <option key={n.id} value={n.id}>
                        {n.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              {/* Hook Studio + A/B Hook Variations */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-[#0492c2]" />
                    Scroll-Stopping Hook
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowHookLab((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] text-[10px] font-bold hover:bg-[#0492c2]/20"
                  >
                    <Wand2 className="w-3 h-3" />
                    {showHookLab ? 'Hide Formulas' : 'A/B Hook Ideas'}
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={draft.hook}
                  onChange={(e) => setDraft((prev) => ({ ...prev, hook: e.target.value }))}
                  placeholder="First line spoken or shown on Slide 1..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0b0f19] text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-[#0492c2]/40"
                />
                {showHookLab && (
                  <div className="space-y-1.5 pt-1">
                    {hookIdeas.map((h) => (
                      <button
                        key={h.formula}
                        type="button"
                        onClick={() => {
                          setDraft((prev) => ({ ...prev, hook: h.text, hookFormula: h.formula }));
                          setShowHookLab(false);
                        }}
                        className="w-full text-left p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0492c2]/60 transition-colors"
                      >
                        <span className="text-[10px] font-extrabold uppercase text-[#0492c2] dark:text-[#38bdf8] block">
                          {h.label}
                        </span>
                        <span className="text-xs text-slate-700 dark:text-slate-200">{h.text}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Script / Slide Outline */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    {draft.format === 'carousel' ? 'Slide Outline' : draft.format === 'video' ? 'Shot / Script Outline' : 'Visual Notes'}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setDraft((prev) => ({ ...prev, outline: [...prev.outline, ''] }))
                    }
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#0492c2] dark:text-[#38bdf8] hover:underline"
                  >
                    <Plus className="w-3 h-3" /> Add beat
                  </button>
                </div>
                <div className="space-y-2">
                  {draft.outline.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Add bullet beats for Slide 1, body points, and CTA.
                    </p>
                  ) : (
                    draft.outline.map((line, idx) => (
                      <div key={idx} className="flex items-center gap-2">
                        <span className="w-5 h-5 rounded-full bg-slate-200 dark:bg-slate-800 text-[10px] font-bold flex items-center justify-center shrink-0">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={line}
                          onChange={(e) => {
                            const next = [...draft.outline];
                            next[idx] = e.target.value;
                            setDraft((prev) => ({ ...prev, outline: next }));
                          }}
                          className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs focus:outline-none focus:ring-2 focus:ring-[#0492c2]/40"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              outline: prev.outline.filter((_, i) => i !== idx),
                            }))
                          }
                          aria-label="Remove outline step"
                          className="p-1 text-slate-400 hover:text-rose-500"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>

              {/* Bridge directly into Horizon Photo / Video Editors */}
              <div className="rounded-2xl border border-[#0492c2]/25 bg-[#0492c2]/5 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold">Create or Edit Asset</span>
                  {draft.linkedProjectTitle && (
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 truncate max-w-[180px]">
                      Linked: {draft.linkedProjectTitle}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleLaunchEditor('photo')}
                    className="py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0492c2] text-[11px] font-bold flex flex-col items-center gap-1 transition-colors"
                  >
                    <ImageIcon className="w-4 h-4 text-[#0492c2]" />
                    Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLaunchEditor('carousel')}
                    className="py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0492c2] text-[11px] font-bold flex flex-col items-center gap-1 transition-colors"
                  >
                    <Layers className="w-4 h-4 text-[#0492c2]" />
                    Carousel
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleLaunchEditor('video')}
                    className="py-2.5 px-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0492c2] text-[11px] font-bold flex flex-col items-center gap-1 transition-colors"
                  >
                    <Film className="w-4 h-4 text-[#0492c2]" />
                    Video
                  </button>
                </div>

                {linkOptions.length > 0 && (
                  <label className="flex items-center gap-2 text-[11px]">
                    <Link2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                    <select
                      value={draft.linkedProjectId || ''}
                      onChange={(e) => {
                        const found = linkOptions.find((o) => o.id === e.target.value);
                        setDraft((prev) => ({
                          ...prev,
                          linkedProjectId: found?.id,
                          linkedProjectKind: found?.kind,
                          linkedProjectTitle: found?.title,
                          checklist: found
                            ? { ...prev.checklist, mediaEdited: true }
                            : prev.checklist,
                        }));
                      }}
                      className="flex-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold"
                    >
                      <option value="">Link an existing local project...</option>
                      {linkOptions.map((o) => (
                        <option key={o.id} value={o.id}>
                          {o.label}
                        </option>
                      ))}
                    </select>
                  </label>
                )}
              </div>
            </>
          )}

          {activeTab === 'caption' && (
            <>
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Caption ({platformMeta.label})
                  </span>
                  <span
                    className={`font-mono font-bold ${
                      publishPacket.overLimit ? 'text-rose-500' : 'text-slate-400'
                    }`}
                  >
                    {publishPacket.charCount} / {publishPacket.charLimit}
                  </span>
                </div>
                <textarea
                  rows={8}
                  value={draft.caption}
                  onChange={(e) => setDraft((prev) => ({ ...prev, caption: e.target.value }))}
                  placeholder="Write your caption here..."
                  className="w-full px-3.5 py-2.5 rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs sm:text-sm leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#0492c2]/40"
                />
                {publishPacket.overLimit && (
                  <p className="text-[11px] text-rose-500 font-semibold">
                    Trim to fit {platformMeta.label}&apos;s {publishPacket.charLimit}-character limit (including hashtags).
                  </p>
                )}
              </div>

              <label className="block space-y-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Call to Action (CTA)
                </span>
                <input
                  type="text"
                  value={draft.cta}
                  onChange={(e) => setDraft((prev) => ({ ...prev, cta: e.target.value }))}
                  placeholder="e.g. Save this for your next editing session."
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs font-semibold"
                />
              </label>

              {/* Hashtag Pack */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                    Hashtags ({draft.hashtags.length})
                  </span>
                  <button
                    type="button"
                    onClick={applyNicheHashtags}
                    className="text-[11px] font-bold text-[#0492c2] dark:text-[#38bdf8] hover:underline"
                  >
                    + Add niche tags
                  </button>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={tagInput}
                    onChange={(e) => setTagInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addHashtag();
                      }
                    }}
                    placeholder="Add #hashtag and hit Enter"
                    className="flex-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-xs"
                  />
                  <button
                    type="button"
                    onClick={addHashtag}
                    className="px-3 py-1.5 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
                  >
                    Add
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {draft.hashtags.map((tag) => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] border border-[#0492c2]/20"
                    >
                      {tag}
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => ({
                            ...prev,
                            hashtags: prev.hashtags.filter((t) => t !== tag),
                          }))
                        }
                        aria-label={`Remove ${tag}`}
                        className="hover:text-rose-500"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleCopyPacket()}
                className="w-full py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center justify-center gap-2"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                {copied ? 'Copied Caption + Hashtags!' : 'Copy Full Caption + Hashtags'}
              </button>
            </>
          )}

          {activeTab === 'publish' && (
            <>
              {/* Schedule Date & Time */}
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-extrabold flex items-center gap-1.5">
                    <Calendar className="w-4 h-4 text-[#0492c2]" />
                    Schedule Slot
                  </span>
                  <span className="text-[10px] text-slate-400">
                    Best default for {platformMeta.label}: {platformMeta.recommendedTime}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <input
                    type="date"
                    data-input="workflow-date"
                    value={draft.scheduledDate || ''}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        scheduledDate: e.target.value || null,
                        stage:
                          e.target.value && (prev.stage === 'idea' || prev.stage === 'scripting')
                            ? 'scheduled'
                            : prev.stage,
                      }))
                    }
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0b0f19] text-xs font-bold"
                  />
                  <input
                    type="time"
                    value={draft.scheduledTime || platformMeta.recommendedTime}
                    onChange={(e) => setDraft((prev) => ({ ...prev, scheduledTime: e.target.value }))}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0b0f19] text-xs font-bold"
                  />
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {[
                    { label: 'Today', val: 0 as const },
                    { label: 'Tomorrow', val: 1 as const },
                    { label: '+3 days', val: 3 as const },
                    { label: 'Next Mon', val: 'next-mon' as const },
                    { label: 'Clear', val: 'clear' as const },
                  ].map((q) => (
                    <button
                      key={q.label}
                      type="button"
                      onClick={() => handleQuickDate(q.val)}
                      className="px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-[#0492c2] text-[10px] font-bold"
                    >
                      {q.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Pre-Post Checklist */}
              <div className="space-y-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 block">
                  Pre-Publish Checklist
                </span>
                {[
                  { key: 'hookReady', label: 'Hook stops the scroll in the first 3 seconds / Slide 1' },
                  { key: 'mediaEdited', label: 'Photo, carousel, or video exported from Horizon locally' },
                  { key: 'safeZoneChecked', label: 'Safe zones checked in Social Media Preview' },
                  { key: 'captionCopied', label: 'Caption, CTA, and hashtags copied' },
                ].map((c) => {
                  const k = c.key as keyof typeof draft.checklist;
                  return (
                    <label
                      key={c.key}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl border border-slate-200/80 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-900/40 cursor-pointer text-xs"
                    >
                      <input
                        type="checkbox"
                        checked={draft.checklist[k]}
                        onChange={(e) =>
                          setDraft((prev) => ({
                            ...prev,
                            checklist: { ...prev.checklist, [k]: e.target.checked },
                          }))
                        }
                        className="w-4 h-4 accent-[#0492c2] rounded"
                      />
                      <span className={draft.checklist[k] ? 'line-through text-slate-400' : 'font-medium'}>
                        {c.label}
                      </span>
                    </label>
                  );
                })}
              </div>

              {/* Publish Handoff Actions */}
              <div className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyPacket()}
                    className="py-2.5 px-3 rounded-xl bg-[#0492c2] hover:bg-[#037ea8] text-white text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    {copied ? 'Copied!' : 'Copy Caption'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleShareText()}
                    className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Share Sheet
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <a
                    href={platformMeta.openUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0492c2] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5 text-[#0492c2]" />
                    {platformMeta.openLabel}
                  </a>
                  <button
                    type="button"
                    onClick={handleDownloadSingleIcs}
                    className="py-2.5 px-3 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-[#0492c2] text-xs font-bold inline-flex items-center justify-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-[#0492c2]" />
                    Add to Calendar (.ics)
                  </button>
                </div>

                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Direct auto-posting requires platform OAuth API review—for now, Horizon hands you a ready-to-paste caption, local reminder (`.ics`), and direct composer link so you publish with full native quality.
                </p>

                {draft.stage !== 'published' ? (
                  <button
                    type="button"
                    data-action="mark-published"
                    onClick={handleMarkPublished}
                    className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm"
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    Mark as Published
                  </button>
                ) : (
                  <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 text-emerald-600 dark:text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5">
                    <Send className="w-3.5 h-3.5" />
                    Published
                    {draft.publishedAt
                      ? ` · ${new Date(draft.publishedAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`
                      : ''}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800 bg-white dark:bg-[#0b0f19] flex items-center justify-between gap-2 shrink-0">
          {!isNew && onDelete ? (
            <button
              type="button"
              onClick={async () => {
                await onDelete(draft.id);
                onClose();
              }}
              className="px-3 py-2 rounded-xl text-xs font-bold text-rose-500 hover:bg-rose-500/10 inline-flex items-center gap-1.5"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          ) : (
            <span />
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="button"
              data-action="workflow-save"
              disabled={saving}
              onClick={() => void handleSave()}
              className="px-5 py-2 rounded-xl bg-[#0492c2] hover:bg-[#037ea8] text-white text-xs font-extrabold shadow-sm disabled:opacity-50"
            >
              {saving ? 'Saving...' : isNew ? 'Save Plan' : 'Save Changes'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
