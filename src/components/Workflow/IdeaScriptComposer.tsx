import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Image as ImageIcon,
  Film,
  Plus,
  Mic,
  MicOff,
  ChevronDown,
  Sparkles,
  Volume2,
  Square,
  Copy,
  Check,
  CalendarPlus,
  Bookmark,
  ArrowRight,
  Clock,
  X,
  FileText,
  Shuffle,
  PenLine,
} from 'lucide-react';
import {
  ContentFormat,
  ContentPlanItem,
  CreatorNiche,
  PLATFORM_META,
  SocialPlatformId,
} from '../../types/workflow';
import { NICHE_CATALOG } from '../../data/creatorIdeas';
import {
  NourishedIdeaResult,
  STARTER_PROMPTS,
  ScriptTone,
  nourishRoughIdea,
} from '../../data/ideaNourisher';
import { getTodayLocalIso, saveContentPlan } from '../../utils/workflowStorage';
import { createScriptBlock, DEFAULT_SCRIPT_WPM } from '../../data/scriptTemplates';
import { AiScriptLength, requestAiText } from '../../platform/aiClient';
import { createBlankContentItem, generateIdeaDeck } from '../../data/creatorIdeas';

interface IdeaScriptComposerProps {
  defaultNiche?: CreatorNiche;
  followedNiches?: CreatorNiche[];
  defaultPlatform?: SocialPlatformId;
  /** Compact mobile hero presentation vs full Ideas page presentation */
  variant?: 'mobile-hero' | 'studio';
  onSaved?: (item: ContentPlanItem) => void;
}

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

const TONE_OPTIONS: { id: ScriptTone; label: string }[] = [
  { id: 'punchy', label: 'Punchy' },
  { id: 'story', label: 'Story' },
  { id: 'educational', label: 'Step-by-step' },
  { id: 'shorter', label: 'Shorter' },
];

export const IdeaScriptComposer: React.FC<IdeaScriptComposerProps> = ({
  defaultNiche = 'creator-growth',
  followedNiches,
  defaultPlatform = 'instagram',
  variant = 'mobile-hero',
  onSaved,
}) => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'image' | 'video'>('video');
  const [prompt, setPrompt] = useState('');
  const [platform, setPlatform] = useState<SocialPlatformId>(defaultPlatform);
  const [niche, setNiche] = useState<CreatorNiche>(defaultNiche);
  const [tone, setTone] = useState<ScriptTone>('punchy');
  const [scriptLength, setScriptLength] = useState<AiScriptLength>(
    defaultPlatform === 'youtube' ? 'long' : 'short'
  );
  const [showPickerMenu, setShowPickerMenu] = useState(false);
  const [showStarters, setShowStarters] = useState(false);
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [result, setResult] = useState<NourishedIdeaResult | null>(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiProviderLabel, setAiProviderLabel] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [randomSeed, setRandomSeed] = useState(() => Math.floor(Math.random() * 100));
  const [copiedScript, setCopiedScript] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [inputHint, setInputHint] = useState<string | null>(null);

  const recognitionRef = useRef<{ stop: () => void } | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    return () => {
      recognitionRef.current?.stop();
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const formatForMode: ContentFormat = mode === 'video' ? 'video' : 'carousel';

  const runNourish = (nextTone: ScriptTone = tone, overrideText?: string, overrideFormat?: ContentFormat) => {
    const source = (overrideText ?? prompt).trim();
    if (!source) {
      setInputHint('Type or speak even a tiny rough idea first (e.g. "morning coffee walk reel").');
      textareaRef.current?.focus();
      return;
    }
    setInputHint(null);
    const enriched = nourishRoughIdea(source, {
      format: overrideFormat ?? formatForMode,
      platform,
      niche,
      tone: nextTone,
    });
    setTone(nextTone);
    setResult(enriched);
    setAiProviderLabel(null);
    setAiNote(null);
    setSavedNotice(null);
    setShowStarters(false);
  };

  const runCloudAi = async (nextTone: ScriptTone = tone) => {
    const source = prompt.trim();
    if (!source) {
      setInputHint('Type or speak even a tiny rough idea first (e.g. "morning coffee walk reel").');
      textareaRef.current?.focus();
      return;
    }
    setInputHint(null);
    setAiLoading(true);
    setAiNote(null);
    setSavedNotice(null);
    setShowStarters(false);

    const res = await requestAiText({
      task: 'nourish_idea',
      prompt: source,
      format: formatForMode,
      platform,
      niche,
      tone: nextTone,
      targetLength: mode === 'video' ? scriptLength : 'short',
    });
    setAiLoading(false);

    if (!res.ok) {
      // Smooth $0 fallback to instant on-device Idea Nourisher
      const localFallback = nourishRoughIdea(source, {
        format: formatForMode,
        platform,
        niche,
        tone: nextTone,
      });
      setTone(nextTone);
      setResult(localFallback);
      setAiProviderLabel('On-Device Fallback');
      setAiNote(res.message);
      return;
    }

    const spokenScriptText = res.data.beats.map((b) => b.spoken).join(' ');
    const wordCount = spokenScriptText.split(/\s+/).filter(Boolean).length;
    const estimatedSeconds = Math.max(8, Math.round(wordCount / 2.5));
    const plan = createBlankContentItem({
      title: res.data.title,
      niche,
      pillar: nextTone === 'educational' ? 'educate' : 'entertain',
      format: formatForMode,
      platform,
      stage: 'scripting',
      hook: res.data.hooks[0]?.text || source,
      hookFormula: res.data.hooks[0]?.formula,
      outline: res.data.beats.map((b) => `${b.label}: ${b.spoken}`),
      caption: res.data.caption,
      hashtags: res.data.hashtags,
      cta: res.data.cta,
      scheduledDate: null,
      scheduledTime: PLATFORM_META[platform].recommendedTime,
    });

    setTone(nextTone);
    setResult({
      plan,
      hookOptions: res.data.hooks,
      scriptBeats: res.data.beats,
      wordCount,
      estimatedSeconds,
      spokenScriptText,
      tone: nextTone,
      suggestedTip: `Reads in ~${estimatedSeconds}s (${wordCount} words).`,
    });
    setAiProviderLabel(
      res.provider === 'groq' ? 'Groq Free · ZDR' : 'Cloudflare AI · ZDR'
    );
    setAiNote(
      typeof res.remaining === 'number' ? `${res.remaining} free AI runs left in this session window.` : null
    );
  };

  const handleGenerateRandomIdea = () => {
    const poolNiches = followedNiches && followedNiches.length > 0 ? followedNiches : [niche];
    const nextSeed = randomSeed + 1;
    setRandomSeed(nextSeed);

    const picks = generateIdeaDeck(poolNiches, {
      count: 1,
      seed: nextSeed,
      formatFilter: formatForMode,
      platform,
    });
    const picked = picks[0];
    const ideaText = picked ? `${picked.title}: ${picked.hook}` : STARTER_PROMPTS[nextSeed % STARTER_PROMPTS.length].text;
    setPrompt(picked ? picked.title : ideaText);
    if (picked) setNiche(picked.niche);
    runNourish(tone, picked ? picked.title : ideaText, formatForMode);
    setAiProviderLabel('Random Idea Generator');
    setAiNote(picked ? `Rolled a fresh ${NICHE_CATALOG.find((n) => n.id === picked.niche)?.label || 'creator'} idea — tap again for another!` : null);
  };

  const handleToggleMic = () => {
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setInputHint('Voice dictation is not supported in this browser—type your rough idea instead.');
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      rec.onresult = (ev) => {
        const transcript = ev.results?.[0]?.[0]?.transcript || '';
        if (transcript) {
          setPrompt((prev) => (prev ? `${prev.trim()} ${transcript}` : transcript));
          setInputHint(null);
        }
      };
      rec.onerror = () => {
        setListening(false);
        setInputHint('Could not hear audio—check microphone permission or type your idea.');
      };
      rec.onend = () => setListening(false);
      recognitionRef.current = rec;
      setListening(true);
      rec.start();
    } catch {
      setListening(false);
      setInputHint('Microphone could not start on this device.');
    }
  };

  const handleToggleSpeak = () => {
    if (!result || typeof window === 'undefined' || !('speechSynthesis' in window)) {
      setInputHint('Audio script preview is unavailable in this browser.');
      return;
    }
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
      return;
    }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(result.spokenScriptText);
    utter.rate = 1.02;
    utter.onend = () => setSpeaking(false);
    utter.onerror = () => setSpeaking(false);
    setSpeaking(true);
    window.speechSynthesis.speak(utter);
  };

  const handleSelectHook = (hookText: string, hookFormula: NourishedIdeaResult['hookOptions'][number]['formula']) => {
    if (!result) return;
    const updatedBeats = result.scriptBeats.map((b, i) => (i === 0 ? { ...b, spoken: hookText } : b));
    const spokenScriptText = updatedBeats.map((b) => b.spoken).join(' ');
    const wordCount = spokenScriptText.split(/\s+/).filter(Boolean).length;
    setResult({
      ...result,
      scriptBeats: updatedBeats,
      spokenScriptText,
      wordCount,
      estimatedSeconds: Math.max(8, Math.round(wordCount / 2.5)),
      plan: {
        ...result.plan,
        hook: hookText,
        hookFormula,
        outline: updatedBeats.map((b) => `${b.label}: ${b.spoken}`),
      },
    });
  };

  const handleCopyScript = async () => {
    if (!result) return;
    const text = result.scriptBeats.map((b) => `[${b.label}]\n${b.spoken}`).join('\n\n');
    try {
      await navigator.clipboard.writeText(text);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 1800);
    } catch {
      // Ignore clipboard restriction
    }
  };

  const handleSave = async (scheduleToday: boolean) => {
    if (!result) return;
    const toSave: ContentPlanItem = {
      ...result.plan,
      scheduledDate: scheduleToday ? getTodayLocalIso() : null,
      scheduledTime: scheduleToday ? PLATFORM_META[result.plan.platform].recommendedTime : null,
      stage: scheduleToday ? 'scheduled' : 'scripting',
    };
    const saved = await saveContentPlan(toSave);
    setSavedNotice(scheduleToday ? 'Scheduled for today!' : 'Saved to Idea Bank!');
    onSaved?.(saved);
  };

  const handleOpenEditor = async () => {
    if (!result) return;
    const toSave: ContentPlanItem = {
      ...result.plan,
      stage: 'editing',
    };
    await saveContentPlan(toSave);
    onSaved?.(toSave);
    if (mode === 'video') {
      navigate('/video?ratio=9:16');
    } else {
      navigate('/editor?slides=5&ratio=4:5');
    }
  };

  const handleOpenScriptStudio = async () => {
    if (!result) return;
    const firstBeat = result.scriptBeats[0];
    const bodyBeats = result.scriptBeats.slice(1);
    const blocks = [
      createScriptBlock('heading', { text: firstBeat?.label || '0–3s · Opening Hook' }),
      ...(firstBeat
        ? [createScriptBlock('callout', { tone: 'hook', text: firstBeat.spoken, broll: firstBeat.visualCue })]
        : []),
      ...(bodyBeats.length > 0 ? [createScriptBlock('heading', { text: 'Full Script' })] : []),
      ...bodyBeats.map((b) =>
        createScriptBlock('spoken', { text: b.spoken, broll: `${b.label} — ${b.visualCue}` })
      ),
      createScriptBlock('todo', { text: 'Review B-roll cues & safe zones', checked: false }),
    ];
    const toSave: ContentPlanItem = {
      ...result.plan,
      stage: 'scripting',
      scriptBlocks: blocks,
      scriptLayout: 'two-column',
      scriptWpm: DEFAULT_SCRIPT_WPM,
      targetSeconds: Math.max(30, result.estimatedSeconds),
      iconEmoji: mode === 'video' ? '🎬' : '📸',
    };
    const saved = await saveContentPlan(toSave);
    onSaved?.(saved);
    navigate(`/scripts?id=${encodeURIComponent(saved.id)}`);
  };

  const handleWriteOwnScript = async () => {
    const rawTitle = prompt.trim();
    const blankBlocks = [
      createScriptBlock('heading', { text: 'Opening hook' }),
      createScriptBlock('callout', {
        tone: 'hook',
        text: rawTitle ? rawTitle : '',
        broll: '',
      }),
      createScriptBlock('heading', { text: 'Full script' }),
      createScriptBlock('spoken', { text: '', broll: '' }),
    ];
    const base = createBlankContentItem({
      title: rawTitle ? rawTitle.slice(0, 72) : 'Untitled script',
      niche,
      platform,
      format: formatForMode,
      stage: 'scripting',
      scriptBlocks: blankBlocks,
      scriptLayout: 'document',
      scriptWpm: DEFAULT_SCRIPT_WPM,
      targetSeconds: mode === 'video' ? (scriptLength === 'long' ? 480 : scriptLength === 'medium' ? 120 : 60) : 45,
      iconEmoji: mode === 'video' ? '🎬' : '📸',
    });
    const saved = await saveContentPlan(base);
    onSaved?.(saved);
    navigate(`/scripts?id=${encodeURIComponent(saved.id)}`);
  };

  const nicheShort = NICHE_CATALOG.find((n) => n.id === niche)?.label.split(' ')[0] || 'Creator';
  const platformShort = PLATFORM_META[platform].shortLabel;

  return (
    <div data-component="idea-script-composer" className="space-y-3.5">
      {/* Two-Pill Mode Switcher (Photo/Carousel vs Video/Reel) */}
      <div className="grid grid-cols-2 gap-2.5">
        <button
          type="button"
          data-composer-mode="image"
          onClick={() => setMode('image')}
          className={`h-11 rounded-full text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
            mode === 'image'
              ? 'horizon-glass-cta text-white'
              : 'horizon-glass-btn text-slate-700 dark:text-slate-200'
          }`}
        >
          <ImageIcon className="w-4 h-4 relative z-10" />
          <span className="relative z-10">Photo / Carousel</span>
        </button>

        <button
          type="button"
          data-composer-mode="video"
          onClick={() => setMode('video')}
          className={`h-11 rounded-full text-xs sm:text-sm font-bold flex items-center justify-center gap-2 transition-all active:scale-[0.98] ${
            mode === 'video'
              ? 'horizon-glass-cta text-white'
              : 'horizon-glass-btn text-slate-700 dark:text-slate-200'
          }`}
        >
          <Film className="w-4 h-4 relative z-10" />
          <span className="relative z-10">Make a Video</span>
        </button>
      </div>

      {/* Liquid Glass Composer Frame + Inset Prompt Well */}
      <div className="rounded-[1.75rem] p-2.5 horizon-glass space-y-2.5 relative">
        <div className="rounded-[1.3rem] horizon-glass-inset p-3.5">
          <textarea
            ref={textareaRef}
            data-input="rough-idea-prompt"
            rows={variant === 'mobile-hero' ? 4 : 3}
            value={prompt}
            onChange={(e) => {
              setPrompt(e.target.value);
              if (inputHint) setInputHint(null);
            }}
            onKeyDown={(e) => {
              if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                e.preventDefault();
                runNourish();
              }
            }}
            placeholder={
              mode === 'video'
                ? 'Type your rough video idea or speak it—I will shape the hook, script, audio timing & caption...'
                : 'Type your rough carousel or photo idea—I will build Slide 1 hook, slide plan & caption...'
            }
            className="w-full resize-none bg-transparent text-sm leading-relaxed text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        {/* Bottom Controls Inside Prompt Frame */}
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="composer-starters"
              onClick={() => {
                setShowStarters((v) => !v);
                setShowPickerMenu(false);
              }}
              aria-label="Insert starter idea"
              title="Pick a starter idea"
              className="w-9 h-9 rounded-full horizon-glass-btn flex items-center justify-center text-slate-700 dark:text-slate-100"
            >
              <Plus className="w-4 h-4" />
            </button>

            <button
              type="button"
              data-action="composer-mic"
              onClick={handleToggleMic}
              aria-label={listening ? 'Stop voice dictation' : 'Speak rough idea'}
              title={listening ? 'Listening... tap to stop' : 'Speak your rough idea'}
              className={`w-9 h-9 rounded-full flex items-center justify-center transition-all ${
                listening
                  ? 'bg-rose-500 border border-rose-400 text-white animate-pulse shadow-md'
                  : 'horizon-glass-btn text-slate-700 dark:text-slate-100'
              }`}
            >
              {listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>
          </div>

          <button
            type="button"
            data-action="composer-context-picker"
            onClick={() => {
              setShowPickerMenu((v) => !v);
              setShowStarters(false);
            }}
            className="h-9 px-3.5 rounded-full horizon-glass-btn text-xs font-bold text-slate-700 dark:text-slate-100 inline-flex items-center gap-1.5"
          >
            <span>{platformShort} · {nicheShort}</span>
            <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
          </button>
        </div>

        {/* Quick Starter Idea Chips Popover */}
        {showStarters && (
          <div className="rounded-2xl horizon-glass-strong p-2.5 space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Try a rough starter
              </span>
              <button
                type="button"
                onClick={() => setShowStarters(false)}
                className="text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {STARTER_PROMPTS.map((sp) => (
                <button
                  key={sp.label}
                  type="button"
                  onClick={() => {
                    setPrompt(sp.text);
                    setMode(sp.format === 'video' ? 'video' : 'image');
                    runNourish(tone, sp.text, sp.format);
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-[#0492c2]/15 text-[11px] font-semibold text-slate-700 dark:text-slate-200 transition-colors"
                >
                  {sp.label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Niche / Platform Selector Popover */}
        {showPickerMenu && (
          <div className="rounded-2xl horizon-glass-strong p-3 space-y-3">
            <div className="space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                Target Platform
              </span>
              <div className="grid grid-cols-4 gap-1.5">
                {Object.values(PLATFORM_META).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      setPlatform(p.id);
                      if (p.id === 'youtube') setScriptLength('long');
                      else if (scriptLength === 'long') setScriptLength('short');
                    }}
                    className={`py-1.5 rounded-lg text-[11px] font-bold border ${
                      platform === p.id
                        ? 'bg-[#0492c2] text-white border-[#0492c2]'
                        : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    {p.shortLabel}
                  </button>
                ))}
              </div>
            </div>
            <label className="block space-y-1">
              <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                Creator Niche
              </span>
              <select
                value={niche}
                onChange={(e) => setNiche(e.target.value as CreatorNiche)}
                className="w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-bold"
              >
                {NICHE_CATALOG.map((n) => (
                  <option key={n.id} value={n.id}>
                    {n.label}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="button"
              onClick={() => setShowPickerMenu(false)}
              className="w-full py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold"
            >
              Done
            </button>
          </div>
        )}
      </div>

      {inputHint && (
        <p className="text-[11px] font-semibold text-amber-600 dark:text-amber-300 px-1">
          {inputHint}
        </p>
      )}

      {/* Script length picker (lets creators choose Reel/Short vs full YouTube script) */}
      {mode === 'video' && (
        <div className="flex items-center gap-1.5 px-1 flex-wrap" data-composer-length>
          <span className="text-xs font-medium text-slate-500 dark:text-slate-400 mr-1">
            Length:
          </span>
          {(
            [
              { id: 'short', label: 'Short (45–60s)' },
              { id: 'medium', label: 'Detailed (2m)' },
              { id: 'long', label: 'Full YouTube (5m+)' },
            ] as { id: AiScriptLength; label: string }[]
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              data-script-length={opt.id}
              onClick={() => setScriptLength(opt.id)}
              className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${
                scriptLength === opt.id
                  ? 'bg-[#0492c2]/15 text-[#0492c2] dark:text-[#38bdf8]'
                  : 'horizon-glass-inset text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-100'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      )}

      {/* Liquid Glass Primary CTA Pills: Free Cloud AI + Instant Local */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <button
          type="button"
          data-action="composer-build-script-ai"
          disabled={aiLoading}
          onClick={() => void runCloudAi()}
          className="w-full h-12 rounded-full font-extrabold text-sm text-white flex items-center justify-center gap-2 transition-all hover:scale-[1.01] active:scale-[0.985] horizon-glass-cta disabled:opacity-65"
        >
          <Sparkles className={`w-4 h-4 text-sky-100 relative z-10 ${aiLoading ? 'animate-spin' : ''}`} />
          <span className="relative z-10">
            {aiLoading
              ? 'Writing with Free AI…'
              : mode === 'video'
                ? 'Write with Free AI'
                : 'Build Slides with AI'}
          </span>
        </button>

        <button
          type="button"
          data-action="composer-build-script"
          onClick={handleGenerateRandomIdea}
          className="w-full h-12 rounded-full font-bold text-xs sm:text-sm text-slate-700 dark:text-slate-100 flex items-center justify-center gap-2 transition-all active:scale-[0.985] horizon-glass-btn"
        >
          <Shuffle className="w-4 h-4 text-[#0492c2]" />
          <span>Generate Random Ideas</span>
        </button>
      </div>

      {/* Manual script creation right beneath Generate Random Ideas */}
      <button
        type="button"
        data-action="composer-write-own-script"
        onClick={() => void handleWriteOwnScript()}
        className="w-full h-11 rounded-full font-semibold text-xs sm:text-sm text-slate-700 dark:text-slate-200 flex items-center justify-center gap-2 transition-all active:scale-[0.985] horizon-glass-inset hover:bg-white/80 dark:hover:bg-white/10"
      >
        <PenLine className="w-4 h-4 text-[#0492c2]" />
        <span>Write My Own Script</span>
      </button>

      {aiNote && (
        <p className="text-[11px] font-semibold text-[#0492c2] dark:text-[#38bdf8] px-1">
          {aiNote}
        </p>
      )}

      {/* Nourished Output Studio Card — open editorial sheet, hairline dividers */}
      {result && (
        <section
          data-section="nourished-script-result"
          className="rounded-3xl horizon-glass p-5 sm:p-6 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 space-y-1">
              <p className="text-xs font-medium text-[#0492c2] dark:text-[#38bdf8]">
                {aiProviderLabel ? `${aiProviderLabel} · ` : 'Draft ready · '}
                {PLATFORM_META[result.plan.platform].label} · ~{result.estimatedSeconds}s
              </p>
              <h3 className="text-lg font-bold tracking-tight leading-snug">{result.plan.title}</h3>
            </div>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
                  window.speechSynthesis.cancel();
                }
                setSpeaking(false);
                setResult(null);
              }}
              aria-label="Clear script"
              className="p-1.5 rounded-full hover:bg-slate-900/5 dark:hover:bg-white/10 text-slate-400 shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Tone Refine Pills + Audio Script Preview */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-1 overflow-x-auto scrollbar-none">
              {TONE_OPTIONS.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => runNourish(t.id)}
                  className={`px-3 py-1 rounded-full text-xs font-medium shrink-0 transition-colors ${
                    result.tone === t.id
                      ? 'bg-[#0492c2] text-white'
                      : 'horizon-glass-inset text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              data-action="script-read-aloud"
              onClick={handleToggleSpeak}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] text-xs font-semibold shrink-0 hover:bg-[#0492c2]/15 transition-colors"
            >
              {speaking ? <Square className="w-3 h-3 fill-current" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{speaking ? 'Stop' : `Listen · ~${result.estimatedSeconds}s`}</span>
            </button>
          </div>

          {/* 3 Pickable Hook Options (hairline list, no nested boxes) */}
          <div className="space-y-2 pt-4 border-t border-slate-200/55 dark:border-white/[0.08]">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Choose an opening line
            </p>
            <div className="divide-y divide-slate-200/45 dark:divide-white/[0.06]">
              {result.hookOptions.map((h) => {
                const selected = result.plan.hook === h.text;
                return (
                  <button
                    key={h.formula}
                    type="button"
                    onClick={() => handleSelectHook(h.text, h.formula)}
                    className={`w-full text-left py-2.5 px-3 -mx-1 rounded-xl text-sm leading-relaxed transition-colors ${
                      selected
                        ? 'bg-[#0492c2]/10 text-slate-900 dark:text-white font-medium'
                        : 'hover:bg-slate-900/[0.03] dark:hover:bg-white/[0.04] text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0492c2] dark:text-[#38bdf8] mr-2">
                      {selected && <Check className="w-3 h-3" />}
                      {h.label}
                    </span>
                    {h.text}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Structured Script / Slide Beats (left-rail editorial rhythm) */}
          <div className="space-y-3 pt-4 border-t border-slate-200/55 dark:border-white/[0.08]">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                {mode === 'video' ? 'Your script' : 'Slide-by-slide outline'}
              </p>
              <span className="inline-flex items-center gap-1 text-xs text-slate-400 tabular-nums">
                <Clock className="w-3 h-3" /> {result.wordCount} words
              </span>
            </div>
            <div className="space-y-3.5 pl-3.5 border-l-2 border-[#0492c2]/25 dark:border-[#38bdf8]/25">
              {result.scriptBeats.map((beat, idx) => (
                <div key={idx} className="space-y-1">
                  <span className="text-xs font-semibold text-[#0492c2] dark:text-[#38bdf8] block">
                    {beat.label}
                  </span>
                  <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                    {beat.spoken}
                  </p>
                  <p className="text-xs text-slate-400">On screen: {beat.visualCue}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Caption + Tags Snapshot */}
          <div className="pt-4 border-t border-slate-200/55 dark:border-white/[0.08] space-y-1.5">
            <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Caption draft
            </p>
            <p className="text-sm text-slate-600 dark:text-slate-300 whitespace-pre-line line-clamp-4 leading-relaxed">
              {result.plan.caption}
            </p>
            <p className="text-xs font-medium text-[#0492c2] dark:text-[#38bdf8] break-words">
              {result.plan.hashtags.join(' ')}
            </p>
          </div>

          {/* Next-Step Journey Buttons */}
          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              data-action="composer-open-script-studio"
              onClick={() => void handleOpenScriptStudio()}
              className="w-full py-2.5 px-4 rounded-full horizon-glass-btn text-[#0492c2] dark:text-[#38bdf8] text-xs font-semibold inline-flex items-center justify-center gap-1.5"
            >
              <FileText className="w-3.5 h-3.5" />
              Open in Script Studio
            </button>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => void handleOpenEditor()}
                className="col-span-2 sm:col-span-1 py-2.5 px-3 rounded-full horizon-glass-cta text-white text-xs font-semibold inline-flex items-center justify-center gap-1"
              >
                <span className="relative z-10">{mode === 'video' ? 'Edit Video' : 'Edit Slides'}</span>
                <ArrowRight className="w-3.5 h-3.5 relative z-10" />
              </button>
              <button
                type="button"
                onClick={() => void handleSave(true)}
                className="py-2.5 px-3 rounded-full horizon-glass-btn text-xs font-medium inline-flex items-center justify-center gap-1"
              >
                <CalendarPlus className="w-3.5 h-3.5 text-[#0492c2]" />
                Schedule
              </button>
              <button
                type="button"
                onClick={() => void handleSave(false)}
                className="py-2.5 px-3 rounded-full horizon-glass-btn text-xs font-medium inline-flex items-center justify-center gap-1"
              >
                <Bookmark className="w-3.5 h-3.5 text-[#0492c2]" />
                Save Idea
              </button>
              <button
                type="button"
                onClick={() => void handleCopyScript()}
                className="py-2.5 px-3 rounded-full horizon-glass-btn text-xs font-medium inline-flex items-center justify-center gap-1"
              >
                {copiedScript ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedScript ? 'Copied' : 'Copy'}
              </button>
            </div>
          </div>

          {savedNotice && (
            <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-300 text-center">
              {savedNotice}
            </p>
          )}
        </section>
      )}
    </div>
  );
};
