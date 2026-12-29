import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  FlipHorizontal2,
  Minus,
  Plus,
  Video,
  Mic,
  MicOff,
  Gauge,
} from 'lucide-react';
import { ScriptBlock } from '../../types/workflow';
import {
  DEFAULT_SCRIPT_WPM,
  buildTeleprompterLines,
  formatSecondsCompact,
} from '../../data/scriptTemplates';

interface TeleprompterModalProps {
  title: string;
  blocks: ScriptBlock[];
  initialWpm?: number;
  onWpmChange?: (wpm: number) => void;
  onClose: () => void;
}

type SpeechRecCtor = new () => {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

/**
 * Fullscreen camera-ready Teleprompter:
 * - Eye-line reading band near the top edge (keeps gaze near camera lens)
 * - Smooth WPM-calibrated auto-scroll (90–240 WPM)
 * - Optional voice-gated mode (scrolls only while speaking, falls back cleanly)
 * - Mirror X flip for physical glass beam-splitter teleprompters
 */
export const TeleprompterModal: React.FC<TeleprompterModalProps> = ({
  title,
  blocks,
  initialWpm = DEFAULT_SCRIPT_WPM,
  onWpmChange,
  onClose,
}) => {
  const [wpm, setWpm] = useState(Math.min(240, Math.max(90, initialWpm)));
  const [fontSize, setFontSize] = useState(34);
  const [mirrored, setMirrored] = useState(false);
  const [showBroll, setShowBroll] = useState(true);
  const [wide, setWide] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [progress, setProgress] = useState(0);
  const [voiceFollow, setVoiceFollow] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceUnsupported, setVoiceUnsupported] = useState(false);

  const scrollRef = useRef<HTMLDivElement>(null);
  const lastVoiceTsRef = useRef(0);
  const recRef = useRef<{ stop: () => void } | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const lines = useMemo(() => buildTeleprompterLines(blocks, true), [blocks]);
  const spokenWordCount = useMemo(
    () =>
      lines
        .filter((l) => !l.isHeading)
        .reduce((acc, l) => acc + l.text.split(/\s+/).filter(Boolean).length, 0),
    [lines]
  );
  const totalSeconds = spokenWordCount > 0 ? Math.max(1, Math.round((spokenWordCount / wpm) * 60)) : 0;

  // Estimate pixel scroll rate so the entire script finishes around `totalSeconds`
  useEffect(() => {
    if (!playing) {
      lastFrameRef.current = null;
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
      return;
    }

    const tick = (now: number) => {
      const container = scrollRef.current;
      if (!container) return;
      if (lastFrameRef.current === null) lastFrameRef.current = now;
      const dtSec = Math.min(0.1, (now - lastFrameRef.current) / 1000);
      lastFrameRef.current = now;

      const maxScroll = Math.max(0, container.scrollHeight - container.clientHeight);
      const voiceGateOpen = !voiceFollow || now - lastVoiceTsRef.current < 1100;

      if (maxScroll > 0 && voiceGateOpen) {
        // Slightly adaptive px/s tied directly to total spoken time so WPM feels honest
        const pxPerSec = maxScroll / Math.max(6, totalSeconds || 30);
        container.scrollTop = Math.min(maxScroll, container.scrollTop + pxPerSec * dtSec);
        const pct = maxScroll > 0 ? Math.round((container.scrollTop / maxScroll) * 100) : 0;
        setProgress(pct);
        if (container.scrollTop >= maxScroll - 1) {
          setPlaying(false);
          return;
        }
      }
      rafRef.current = requestAnimationFrame(tick);
    };

    rafRef.current = requestAnimationFrame(tick);
    return () => {
      if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    };
  }, [playing, totalSeconds, voiceFollow]);

  // Countdown before starting playback
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      setPlaying(true);
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 750);
    return () => window.clearTimeout(timer);
  }, [countdown]);

  // Optional Voice-Follow detection via Web Speech API
  useEffect(() => {
    if (!voiceFollow) {
      recRef.current?.stop();
      recRef.current = null;
      setVoiceActive(false);
      return;
    }
    const w = window as unknown as {
      SpeechRecognition?: SpeechRecCtor;
      webkitSpeechRecognition?: SpeechRecCtor;
    };
    const Rec = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!Rec) {
      setVoiceUnsupported(true);
      setVoiceFollow(false);
      return;
    }
    try {
      const rec = new Rec();
      rec.lang = 'en-US';
      rec.continuous = true;
      rec.interimResults = true;
      rec.onresult = () => {
        lastVoiceTsRef.current = performance.now();
        setVoiceActive(true);
        window.setTimeout(() => {
          if (performance.now() - lastVoiceTsRef.current >= 950) setVoiceActive(false);
        }, 1050);
      };
      rec.onerror = () => {
        setVoiceFollow(false);
        setVoiceActive(false);
      };
      rec.onend = () => {
        setVoiceActive(false);
      };
      recRef.current = rec;
      rec.start();
    } catch {
      setVoiceUnsupported(true);
      setVoiceFollow(false);
    }
    return () => {
      recRef.current?.stop();
      recRef.current = null;
    };
  }, [voiceFollow]);

  // Keyboard shortcuts: Space (play/pause), R (restart), Escape (close)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === ' ' && (e.target as HTMLElement)?.tagName !== 'INPUT') {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (e.key.toLowerCase() === 'r' && (e.target as HTMLElement)?.tagName !== 'INPUT') {
        e.preventDefault();
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const handleRestart = () => {
    setPlaying(false);
    setCountdown(null);
    setProgress(0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  const handlePlayPress = () => {
    if (playing) {
      setPlaying(false);
      return;
    }
    if (scrollRef.current && scrollRef.current.scrollTop === 0) {
      setCountdown(3);
    } else {
      setPlaying(true);
    }
  };

  const handleWpmDelta = (next: number) => {
    const clamped = Math.min(240, Math.max(90, next));
    setWpm(clamped);
    onWpmChange?.(clamped);
  };

  const remainingSeconds = Math.max(0, Math.round(totalSeconds * (1 - progress / 100)));

  return (
    <div
      data-modal="teleprompter"
      className="fixed inset-0 z-[70] flex flex-col bg-[#04070e] text-slate-100 select-none"
    >
      {/* Top Control Bar */}
      <header className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#080d1a]/85 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex items-center gap-2.5">
          <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8] shrink-0 animate-pulse" />
          <div className="min-w-0">
            <p className="text-xs font-extrabold truncate">{title || 'Teleprompter'}</p>
            <p className="text-[10px] text-slate-400 font-mono">
              {spokenWordCount} words · {formatSecondsCompact(remainingSeconds)} left · {wpm} WPM
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setShowBroll((v) => !v)}
            title="Toggle B-roll cue reminders"
            className={`px-2.5 py-1.5 rounded-full text-[11px] font-bold border transition-colors inline-flex items-center gap-1 ${
              showBroll
                ? 'border-[#38bdf8]/40 bg-[#38bdf8]/15 text-[#7dd3fc]'
                : 'border-white/10 text-slate-400 hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cues</span>
          </button>

          <button
            type="button"
            onClick={() => setMirrored((v) => !v)}
            title="Mirror horizontally for glass teleprompter rigs"
            className={`p-2 rounded-full border transition-colors ${
              mirrored
                ? 'border-[#38bdf8]/40 bg-[#38bdf8]/15 text-[#7dd3fc]'
                : 'border-white/10 text-slate-400 hover:text-white'
            }`}
            aria-label="Mirror text horizontally"
          >
            <FlipHorizontal2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setWide((v) => !v)}
            className="hidden sm:inline-flex px-2.5 py-1.5 rounded-full border border-white/10 text-[11px] font-bold text-slate-300 hover:text-white"
          >
            {wide ? 'Narrow' : 'Wide'}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit teleprompter"
            className="p-2 rounded-full border border-white/15 bg-white/5 hover:bg-white/15 text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Thin Progress Line */}
      <div className="h-1 bg-white/10 w-full shrink-0">
        <div
          className="h-full bg-gradient-to-r from-[#0492c2] to-[#38bdf8] transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      {/* Camera Lens Eye-line Focus Band */}
      <div className="relative flex-1 overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-[24%] h-24 sm:h-28 border-y border-[#38bdf8]/25 bg-[#38bdf8]/[0.04] z-10 flex items-center justify-between px-3"
        >
          <span className="w-2.5 h-2.5 rounded-r-full bg-[#38bdf8]/70" />
          <span className="w-2.5 h-2.5 rounded-l-full bg-[#38bdf8]/70" />
        </div>

        {/* Countdown Overlay */}
        {countdown !== null && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#04070e]/70 backdrop-blur-sm">
            <span className="text-8xl sm:text-9xl font-black text-[#38bdf8] tabular-nums drop-shadow-[0_0_40px_rgba(56,189,248,0.45)]">
              {countdown}
            </span>
          </div>
        )}

        {/* Scrolling Script Canvas */}
        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const max = Math.max(0, el.scrollHeight - el.clientHeight);
            setProgress(max > 0 ? Math.round((el.scrollTop / max) * 100) : 0);
          }}
          onClick={() => setPlaying((p) => !p)}
          className="h-full overflow-y-auto px-5 sm:px-10 pt-[26vh] pb-[62vh] scroll-auto cursor-pointer"
        >
          <div
            className={`mx-auto space-y-8 sm:space-y-10 transition-transform ${
              wide ? 'max-w-4xl' : 'max-w-2xl'
            }`}
            style={{
              transform: mirrored ? 'scaleX(-1)' : undefined,
            }}
          >
            {lines.length === 0 ? (
              <p className="text-center text-slate-400 text-xl font-semibold">
                Add Spoken Lines or a Hook block to read here.
              </p>
            ) : (
              lines.map((line) =>
                line.isHeading ? (
                  <p
                    key={line.id}
                    className="text-xs sm:text-sm font-extrabold uppercase tracking-[0.2em] text-[#38bdf8]/75 pt-4 border-t border-white/10"
                  >
                    {line.text}
                  </p>
                ) : (
                  <div key={line.id} className="space-y-2.5">
                    <p
                      style={{ fontSize: `${fontSize}px`, lineHeight: 1.38 }}
                      className={`font-bold tracking-tight ${
                        line.isHook ? 'text-[#7dd3fc]' : 'text-white'
                      }`}
                    >
                      {line.text}
                    </p>
                    {showBroll && line.broll && (
                      <p className="text-xs sm:text-sm font-semibold text-amber-300/80 bg-amber-500/10 border border-amber-400/20 inline-flex items-center gap-1.5 px-3 py-1 rounded-full">
                        <Video className="w-3.5 h-3.5 shrink-0" />
                        <span>{line.broll}</span>
                      </p>
                    )}
                  </div>
                )
              )
            )}
          </div>
        </div>
      </div>

      {/* Bottom Floating Prompter Controls */}
      <footer className="px-4 sm:px-6 py-3.5 border-t border-white/10 bg-[#080d1a]/90 backdrop-blur-xl shrink-0">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          {/* Play / Restart / Voice Follow */}
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="teleprompter-play"
              onClick={handlePlayPress}
              className="h-10 px-5 rounded-full horizon-glass-cta text-white text-xs sm:text-sm font-extrabold inline-flex items-center gap-2"
            >
              {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
              <span>{playing ? 'Pause' : 'Start'}</span>
            </button>

            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart from top"
              className="w-10 h-10 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setVoiceFollow((v) => !v)}
              title={
                voiceUnsupported
                  ? 'Voice-gated scroll unavailable on this browser'
                  : 'Pause automatically when you stop speaking'
              }
              className={`h-10 px-3 rounded-full border text-[11px] font-bold inline-flex items-center gap-1.5 transition-colors ${
                voiceFollow
                  ? voiceActive
                    ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-300'
                    : 'border-[#38bdf8]/50 bg-[#38bdf8]/15 text-[#7dd3fc]'
                  : 'border-white/15 text-slate-300 hover:text-white'
              }`}
            >
              {voiceFollow ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{voiceFollow ? (voiceActive ? 'Speaking' : 'Listening') : 'Voice Gate'}</span>
            </button>
          </div>

          {/* Speed WPM */}
          <div className="flex items-center gap-2 text-xs">
            <Gauge className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
            <input
              type="range"
              aria-label="Reading speed WPM"
              min={90}
              max={240}
              step={5}
              value={wpm}
              onChange={(e) => handleWpmDelta(Number(e.target.value))}
              className="w-24 sm:w-32 accent-[#38bdf8]"
            />
            <span className="font-mono font-bold text-slate-200 w-14 text-right">{wpm} wpm</span>
          </div>

          {/* Font Size */}
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Decrease font size"
              onClick={() => setFontSize((s) => Math.max(20, s - 3))}
              className="w-8 h-8 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 flex items-center justify-center"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] text-slate-300 w-9 text-center">{fontSize}</span>
            <button
              type="button"
              aria-label="Increase font size"
              onClick={() => setFontSize((s) => Math.min(64, s + 3))}
              className="w-8 h-8 rounded-full border border-white/15 bg-white/5 hover:bg-white/10 flex items-center justify-center"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
