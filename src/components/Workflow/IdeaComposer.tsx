import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Sparkles,
  Plus,
  Mic,
  MicOff,
  ChevronDown,
  Image as ImageIcon,
  Film,
  Layers,
  Copy,
  Check,
  CalendarPlus,
  ArrowRight,
  SlidersHorizontal,
  Loader2,
  X,
} from 'lucide-react';
import { ContentFormat, ContentPlanItem, PLATFORM_META, SocialPlatformId } from '../../types/workflow';
import {
  NourishedIdeaResult,
  SAMPLE_ROUGH_IDEAS,
  SCRIPT_TONE_OPTIONS,
  ScriptToneId,
  nourishRoughIdea,
} from '../../utils/ideaNourisher';
import { saveContentPlan } from '../../utils/workflowStorage';
import { ContentItemDrawer } from './ContentItemDrawer';

interface IdeaComposerProps {
  onPlanSaved?: (item: ContentPlanItem) => void;
  onQuickCreatePhoto?: () => void;
  onQuickCreateVideo?: () => void;
  inputRef?: React.RefObject<HTMLTextAreaElement | null>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
}

/**
 * Signature Obsidian Studio rough-idea composer:
 * - Segmented pill switcher (Photo / Carousel vs Video / Reel)
 * - Soft neutral tray cradling the clean white script/idea textarea
 * - Quick "+" sample prompt, real browser Voice Mic dictation, and Tone selector pill
 * - Luminous plum-rimmed obsidian pill CTA that nourishes a rough thought into a full script,
 *   hooks, editing guide, caption, hashtags, and schedulable calendar entry.
 */
export const IdeaComposer: React.FC<IdeaComposerProps> = ({
  onPlanSaved,
  inputRef,
}) => {
  const navigate = useNavigate();
  const localRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = inputRef ?? localRef;

  const [mode, setMode] = useState<'image' | 'video'>('video');
  const [imageSubtype, setImageSubtype] = useState<'carousel' | 'photo'>('carousel');
  const [platform, setPlatform] = useState<SocialPlatformId>('instagram');
  const [tone, setTone] = useState<ScriptToneId>('punchy');
  const [showToneMenu, setShowToneMenu] = useState(false);
  const [rawIdea, setRawIdea] = useState('');
  const [sampleIdx, setSampleIdx] = useState(0);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<NourishedIdeaResult | null>(null);
  const [selectedHookIdx, setSelectedHookIdx] = useState(0);
  const [copied, setCopied] = useState(false);
  const [savedFlag, setSavedFlag] = useState(false);
  const [drawerItem, setDrawerItem] = useState<ContentPlanItem | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const recogRef = useRef<SpeechRecognitionLike | null>(null);

  const flash = (msg: string) => {
    setNote(msg);
    window.setTimeout(() => setNote((prev) => (prev === msg ? null : prev)), 2500);
  };

  const activeFormat: ContentFormat = mode === 'video' ? 'video' : imageSubtype;

  const handleInsertSample = () => {
    const sample = SAMPLE_ROUGH_IDEAS[sampleIdx % SAMPLE_ROUGH_IDEAS.length];
    setSampleIdx((i) => i + 1);
    setRawIdea(sample);
    textareaRef.current?.focus();
  };

  const handleToggleMic = () => {
    if (listening && recogRef.current) {
      recogRef.current.stop();
      setListening(false);
      return;
    }
    const win = window as unknown as {
      SpeechRecognition?: new () => SpeechRecognitionLike;
      webkitSpeechRecognition?: new () => SpeechRecognitionLike;
    };
    const SpeechRec = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SpeechRec) {
      flash('Voice dictation is unavailable in this browser — type your rough idea instead.');
      return;
    }
    try {
      const recog = new SpeechRec();
      recog.lang = 'en-US';
      recog.interimResults = false;
      recog.maxAlternatives = 1;
      recog.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setRawIdea((prev) => (prev.trim() ? `${prev.trim()} ${transcript}` : transcript));
        }
      };
      recog.onerror = () => {
        setListening(false);
        flash('Could not capture audio — check mic permissions or type instead.');
      };
      recog.onend = () => setListening(false);
      recogRef.current = recog;
      setListening(true);
      recog.start();
    } catch {
      setListening(false);
      flash('Voice dictation could not start on this device.');
    }
  };

  const handleNourish = async () => {
    const promptText = rawIdea.trim();
    if (!promptText) {
      flash('Drop even a messy 3-word idea first — or tap + for an example.');
      textareaRef.current?.focus();
      return;
    }
    setLoading(true);
    setSavedFlag(false);
    setSelectedHookIdx(0);
    const out = await nourishRoughIdea(promptText, {
      format: activeFormat,
      platform,
      tone,
    });
    setResult(out);
    setLoading(false);
  };

  const buildCurrentPlanItem = (): ContentPlanItem | null => {
    if (!result) return null;
    const chosenHook = result.hooks[selectedHookIdx]?.text || result.planItem.hook;
    const updatedCaption = result.caption.replace(result.planItem.hook, chosenHook);
    return {
      ...result.planItem,
      hook: chosenHook,
      caption: updatedCaption,
      updatedAt: Date.now(),
    };
  };

  const handleSaveToCalendar = async () => {
    const item = buildCurrentPlanItem();
    if (!item) return;
    const saved = await saveContentPlan(item);
    setSavedFlag(true);
    onPlanSaved?.(saved);
    flash('Saved to your Calendar & Idea Bank!');
  };

  const handleCopyScript = async () => {
    if (!result) return;
    const chosenHook = result.hooks[selectedHookIdx]?.text || result.planItem.hook;
    const text = [
      `${result.title}`,
      `Hook: ${chosenHook}`,
      '',
      ...result.beats.map((b) => `${b.timing} (${b.label}): ${b.spokenOrSlide}`),
      '',
      `Caption:\n${result.caption.replace(result.planItem.hook, chosenHook)}`,
      '',
      result.hashtags.join(' '),
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      flash('Could not copy automatically — select text to copy.');
    }
  };

  const handleOpenEditorFromBlueprint = async () => {
    const item = buildCurrentPlanItem();
    if (item) {
      const saved = await saveContentPlan({ ...item, stage: 'editing' });
      onPlanSaved?.(saved);
    }
    if (activeFormat === 'video') {
      navigate('/video?ratio=9:16');
    } else if (activeFormat === 'photo') {
      navigate('/editor?slides=0&ratio=4:5');
    } else {
      navigate('/editor?slides=5&ratio=4:5');
    }
  };

  const toneLabel = SCRIPT_TONE_OPTIONS.find((t) => t.id === tone)?.label || 'Viral / Punchy';

  return (
    <div className="space-y-4">
      {/* Dual Segmented Pill Mode Switcher */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          data-composer-mode="image"
          onClick={() => setMode('image')}
          className={`h-12 sm:h-13 rounded-full px-4 flex items-center justify-center gap-2 text-sm font-semibold border transition-all active:scale-[0.98] ${
            mode === 'image'
              ? 'obsidian-pill-active text-white border-transparent'
              : 'bg-white dark:bg-[#141419] text-[#111115] dark:text-[#e5e5ec] border-[#e2e2e8] dark:border-white/10 hover:border-[#c8c8d4] dark:hover:border-white/20 shadow-sm'
          }`}
        >
          <ImageIcon className="w-4 h-4 shrink-0" />
          <span>Photo / Carousel</span>
        </button>

        <button
          type="button"
          data-composer-mode="video"
          onClick={() => setMode('video')}
          className={`h-12 sm:h-13 rounded-full px-4 flex items-center justify-center gap-2 text-sm font-semibold border transition-all active:scale-[0.98] ${
            mode === 'video'
              ? 'obsidian-pill-active text-white border-transparent'
              : 'bg-white dark:bg-[#141419] text-[#111115] dark:text-[#e5e5ec] border-[#e2e2e8] dark:border-white/10 hover:border-[#c8c8d4] dark:hover:border-white/20 shadow-sm'
          }`}
        >
          <Film className="w-4 h-4 shrink-0" />
          <span>Make a Video</span>
        </button>
      </div>

      {/* Signature Neutral Tray + Pure White Script Box */}
      <div className="rounded-[1.75rem] p-2.5 sm:p-3 bg-[#e6e6eb] dark:bg-[#1b1b22] border border-[#dcdce3] dark:border-white/[0.06] space-y-2.5 transition-colors">
        <div className="relative">
          <textarea
            ref={textareaRef}
            data-input="rough-idea"
            rows={4}
            value={rawIdea}
            onChange={(e) => setRawIdea(e.target.value)}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                void handleNourish();
              }
            }}
            placeholder={
              mode === 'video'
                ? 'Drop a rough idea or messy script here…'
                : 'Describe your photo or carousel idea here…'
            }
            className="w-full resize-none rounded-[1.35rem] bg-white dark:bg-[#0f0f14] px-4 py-3.5 text-sm sm:text-[15px] text-[#0e0e11] dark:text-[#f5f5f8] placeholder:text-[#9898a3] dark:placeholder:text-[#6f6f7b] border border-transparent focus:border-[#8f5cff]/50 focus:outline-none leading-relaxed shadow-sm"
          />
          {rawIdea && (
            <button
              type="button"
              onClick={() => setRawIdea('')}
              aria-label="Clear idea"
              className="absolute top-3 right-3 p-1 rounded-full text-[#9898a3] hover:text-[#0e0e11] dark:hover:text-white hover:bg-[#f1f1f4] dark:hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Bottom Tray Controls */}
        <div className="flex items-center justify-between gap-2 px-0.5 flex-wrap">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="composer-sample-idea"
              onClick={handleInsertSample}
              title="Insert sample rough idea"
              aria-label="Insert sample rough idea"
              className="w-9 h-9 rounded-full bg-white dark:bg-[#0f0f14] text-[#0e0e11] dark:text-white border border-black/5 dark:border-white/10 flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shadow-sm"
            >
              <Plus className="w-4 h-4" />
            </button>
            <button
              type="button"
              data-action="composer-voice-input"
              onClick={handleToggleMic}
              title={listening ? 'Stop listening' : 'Speak your rough idea'}
              aria-label={listening ? 'Stop voice input' : 'Speak your rough idea'}
              className={`w-9 h-9 rounded-full border flex items-center justify-center hover:scale-105 active:scale-95 transition-all shadow-sm ${
                listening
                  ? 'bg-[#8f5cff] text-white border-[#8f5cff] animate-pulse'
                  : 'bg-white dark:bg-[#0f0f14] text-[#0e0e11] dark:text-white border-black/5 dark:border-white/10'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {mode === 'image' && (
              <div className="inline-flex p-0.5 rounded-full bg-white/80 dark:bg-[#0f0f14] border border-black/5 dark:border-white/10 text-[10px] font-bold">
                <button
                  type="button"
                  onClick={() => setImageSubtype('carousel')}
                  className={`px-2.5 py-1 rounded-full transition-colors ${
                    imageSubtype === 'carousel'
                      ? 'bg-[#0b0b0f] dark:bg-white text-white dark:text-[#0b0b0f]'
                      : 'text-[#6e6e78] dark:text-[#9898a6]'
                  }`}
                >
                  Carousel
                </button>
                <button
                  type="button"
                  onClick={() => setImageSubtype('photo')}
                  className={`px-2.5 py-1 rounded-full transition-colors ${
                    imageSubtype === 'photo'
                      ? 'bg-[#0b0b0f] dark:bg-white text-white dark:text-[#0b0b0f]'
                      : 'text-[#6e6e78] dark:text-[#9898a6]'
                  }`}
                >
                  Photo
                </button>
              </div>
            )}
          </div>

          <div className="relative flex items-center gap-1.5">
            <select
              aria-label="Target platform"
              value={platform}
              onChange={(e) => setPlatform(e.target.value as SocialPlatformId)}
              className="h-9 pl-3 pr-2 rounded-full bg-white dark:bg-[#0f0f14] border border-black/5 dark:border-white/10 text-[11px] font-semibold text-[#0e0e11] dark:text-white shadow-sm focus:outline-none"
            >
              {Object.values(PLATFORM_META).map((p) => (
                <option key={p.id} value={p.id}>
                  {p.shortLabel}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowToneMenu((v) => !v)}
              className="h-9 px-3.5 rounded-full bg-white dark:bg-[#0f0f14] border border-black/5 dark:border-white/10 text-[11px] sm:text-xs font-semibold text-[#0e0e11] dark:text-white inline-flex items-center gap-1.5 shadow-sm hover:border-[#8f5cff]/40"
            >
              <span>{toneLabel}</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#6e6e78]" />
            </button>

            {showToneMenu && (
              <div
                onMouseLeave={() => setShowToneMenu(false)}
                className="absolute right-0 bottom-11 z-30 w-52 rounded-2xl bg-white dark:bg-[#14141a] border border-[#e2e2e8] dark:border-white/10 shadow-xl p-1.5 space-y-0.5"
              >
                {SCRIPT_TONE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setTone(opt.id);
                      setShowToneMenu(false);
                    }}
                    className={`w-full text-left px-3 py-2 rounded-xl text-xs transition-colors ${
                      tone === opt.id
                        ? 'bg-[#0b0b0f] text-white dark:bg-white dark:text-[#0b0b0f]'
                        : 'hover:bg-[#f4f4f7] dark:hover:bg-white/5 text-[#0e0e11] dark:text-[#e5e5ec]'
                    }`}
                  >
                    <span className="font-bold block">{opt.label}</span>
                    <span className={`text-[10px] ${tone === opt.id ? 'opacity-75' : 'text-[#6e6e78] dark:text-[#9898a6]'}`}>
                      {opt.desc}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Signature Luminous Obsidian CTA */}
      <button
        type="button"
        data-action="nourish-idea-btn"
        disabled={loading}
        onClick={() => void handleNourish()}
        className="obsidian-cta w-full h-13 sm:h-14 py-3.5 rounded-full text-white font-semibold text-sm sm:text-[15px] inline-flex items-center justify-center gap-2 transition-transform active:scale-[0.985] disabled:opacity-70"
      >
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin text-[#d0baff]" />
            <span>Nourishing your idea &amp; script…</span>
          </>
        ) : (
          <>
            <Sparkles className="w-4 h-4 text-[#d0baff]" />
            <span>
              {rawIdea.trim()
                ? mode === 'video'
                  ? 'Nourish Idea & Write Script'
                  : 'Nourish Idea & Build Outline'
                : mode === 'video'
                  ? 'Create Video Script'
                  : 'Create Photo / Carousel Plan'}
            </span>
          </>
        )}
      </button>

      {note && (
        <p className="text-center text-xs font-medium text-[#6e6e78] dark:text-[#b4b4c2]">
          {note}
        </p>
      )}

      {/* Nourished Journey Blueprint Card */}
      {result && (
        <section
          data-nourished-blueprint
          className="rounded-[1.75rem] border border-[#e3e3ea] dark:border-white/10 bg-white dark:bg-[#131318] p-5 sm:p-6 space-y-5 shadow-lg"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#0b0b0f] text-white dark:bg-[#8f5cff]/25 dark:text-[#d5c3ff]">
                  <Sparkles className="w-2.5 h-2.5" />
                  Smart Studio Draft
                </span>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#f2f2f6] dark:bg-white/10 text-[#52525e] dark:text-[#c7c7d4] capitalize">
                  {result.format} · {PLATFORM_META[result.platform].label}
                </span>
              </div>
              <h3 className="text-base sm:text-lg font-extrabold tracking-tight text-[#0e0e11] dark:text-white leading-snug">
                {result.title}
              </h3>
            </div>
            <button
              type="button"
              onClick={() => setResult(null)}
              aria-label="Dismiss blueprint"
              className="p-1.5 rounded-full hover:bg-[#f2f2f6] dark:hover:bg-white/10 text-[#6e6e78]"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* 3 Hook Picks */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e6e78] dark:text-[#9898a6]">
              Pick Your Opening Hook
            </p>
            <div className="grid grid-cols-1 gap-2">
              {result.hooks.map((h, i) => {
                const active = selectedHookIdx === i;
                return (
                  <button
                    key={h.label}
                    type="button"
                    onClick={() => setSelectedHookIdx(i)}
                    className={`text-left p-3 rounded-2xl border transition-all ${
                      active
                        ? 'border-[#8f5cff] bg-[#f4f0ff] dark:bg-[#8f5cff]/15'
                        : 'border-[#e7e7ec] dark:border-white/10 hover:border-[#c8c8d4] dark:hover:border-white/20'
                    }`}
                  >
                    <span className={`text-[10px] font-bold uppercase tracking-wider block ${active ? 'text-[#6d4aff] dark:text-[#c9b3ff]' : 'text-[#8b8b96]'}`}>
                      {h.label}
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-[#0e0e11] dark:text-[#f3f3f7]">
                      &ldquo;{h.text}&rdquo;
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Beat-by-Beat Script / Slide Outline */}
          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#6e6e78] dark:text-[#9898a6]">
              {result.format === 'video' ? 'Timed Script & Visual Direction' : result.format === 'carousel' ? 'Slide-by-Slide Outline' : 'Shot & Copy Blueprint'}
            </p>
            <ol className="space-y-2">
              {result.beats.map((b) => (
                <li
                  key={`${b.timing}-${b.label}`}
                  className="p-3 rounded-2xl bg-[#f6f6f8] dark:bg-white/[0.04] border border-[#ebebef] dark:border-white/[0.06] space-y-1"
                >
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-[#0b0b0f] text-white dark:bg-white dark:text-[#0b0b0f]">
                      {b.timing}
                    </span>
                    <span className="text-xs font-bold text-[#0e0e11] dark:text-white">
                      {b.label}
                    </span>
                  </div>
                  <p className="text-xs text-[#2b2b33] dark:text-[#dedee6] leading-relaxed">
                    {b.spokenOrSlide}
                  </p>
                  <p className="text-[11px] text-[#6e6e78] dark:text-[#9898a6]">
                    Cue: {b.visualCue}
                  </p>
                </li>
              ))}
            </ol>
          </div>

          {/* Editing Tip */}
          <div className="p-3 rounded-2xl bg-[#f4f0ff] dark:bg-[#8f5cff]/10 border border-[#dfd5ff] dark:border-[#8f5cff]/25 text-xs text-[#3b2978] dark:text-[#ddd0ff] leading-relaxed">
            <strong>Editing Guide:</strong> {result.editingTip}
          </div>

          {/* Journey Action Row */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            <button
              type="button"
              onClick={() => void handleOpenEditorFromBlueprint()}
              className="obsidian-cta py-2.5 px-3 rounded-full text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 col-span-2 sm:col-span-1"
            >
              {result.format === 'video' ? <Film className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
              Open Studio
            </button>
            <button
              type="button"
              onClick={() => void handleSaveToCalendar()}
              className="py-2.5 px-3 rounded-full border border-[#dcdce4] dark:border-white/15 bg-white dark:bg-white/[0.04] hover:border-[#8f5cff]/60 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              {savedFlag ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <CalendarPlus className="w-3.5 h-3.5" />}
              {savedFlag ? 'Scheduled!' : 'Save to Calendar'}
            </button>
            <button
              type="button"
              onClick={() => void handleCopyScript()}
              className="py-2.5 px-3 rounded-full border border-[#dcdce4] dark:border-white/15 bg-white dark:bg-white/[0.04] hover:border-[#8f5cff]/60 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied!' : 'Copy Script'}
            </button>
            <button
              type="button"
              onClick={() => {
                const item = buildCurrentPlanItem();
                if (item) setDrawerItem(item);
              }}
              className="py-2.5 px-3 rounded-full border border-[#dcdce4] dark:border-white/15 bg-white dark:bg-white/[0.04] hover:border-[#8f5cff]/60 text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              Refine
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </section>
      )}

      {drawerItem && (
        <ContentItemDrawer
          item={drawerItem}
          isNew={!savedFlag}
          onSave={async (saved) => {
            const out = await saveContentPlan(saved);
            setSavedFlag(true);
            onPlanSaved?.(out);
            flash('Plan saved to your local studio!');
          }}
          onClose={() => setDrawerItem(null)}
        />
      )}
    </div>
  );
};
