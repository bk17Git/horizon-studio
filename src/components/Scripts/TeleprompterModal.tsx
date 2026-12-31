import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Play,
  Pause,
  RotateCcw,
  FlipHorizontal2,
  Minus,
  Plus,
  Video,
  Camera,
  Mic,
  MicOff,
  Gauge,
  RefreshCw,
  Zap,
  ZapOff,
  Grid3X3,
  Timer,
  SlidersHorizontal,
  Download,
  ChevronUp,
  ChevronDown,
  Sun,
  Circle,
  Square,
  Monitor,
  ArrowLeft,
  Film,
  Sparkles,
} from 'lucide-react';
import { ScriptBlock } from '../../types/workflow';
import {
  DEFAULT_SCRIPT_WPM,
  buildTeleprompterLines,
  formatSecondsCompact,
} from '../../data/scriptTemplates';
import { AspectRatioType } from '../../types/scrl';
import { applyVideoCommand, createEmptyVideoProject } from '../../engine/commands';
import { saveVideoProject } from '../../utils/videoStorage';
import { webVideoEngine } from '../../platform/video.web';
import { readImageFileAsset, setPendingDirectPhoto } from '../../platform/media';

interface TeleprompterModalProps {
  title: string;
  blocks: ScriptBlock[];
  initialWpm?: number;
  onWpmChange?: (wpm: number) => void;
  onClose: () => void;
}

type PrompterMode = 'chooser' | 'classic' | 'camera';
type CaptureMode = 'video' | 'photo';
type FrameRatio = 'full' | '9:16' | '4:5' | '1:1' | '16:9';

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

// Extended capability typing for zoom / torch / exposureCompensation where supported by device browsers
interface ExtendedCapabilities extends MediaTrackCapabilities {
  zoom?: { min: number; max: number; step?: number };
  torch?: boolean;
  exposureCompensation?: { min: number; max: number; step?: number };
}

interface ExtendedConstraintSet extends MediaTrackConstraintSet {
  zoom?: number;
  torch?: boolean;
  exposureCompensation?: number;
}

function pickBestVideoMimeType(): string {
  if (typeof MediaRecorder === 'undefined') return '';
  const candidates = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  for (const type of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(type)) return type;
    } catch {
      // Ignore
    }
  }
  return '';
}

const FRAME_RATIO_CSS: Record<FrameRatio, string | undefined> = {
  full: undefined,
  '9:16': '9 / 16',
  '4:5': '4 / 5',
  '1:1': '1 / 1',
  '16:9': '16 / 9',
};

/**
 * Dual-Mode Teleprompter:
 * 1) Classic Teleprompter — fullscreen dark reading studio with lens focus band
 * 2) Camera Teleprompter — fullscreen device camera with full native-style controls
 *    and a minimal non-disturbing frosted reading strip pinned right beneath the top lens.
 *
 * 100% local-only: camera, mic, and recorded takes stay strictly on the user's device.
 */
export const TeleprompterModal: React.FC<TeleprompterModalProps> = ({
  title,
  blocks,
  initialWpm = DEFAULT_SCRIPT_WPM,
  onWpmChange,
  onClose,
}) => {
  const navigate = useNavigate();
  const [mode, setMode] = useState<PrompterMode>('chooser');

  // Shared prompter reading state
  const [wpm, setWpm] = useState(Math.min(240, Math.max(90, initialWpm)));
  const [fontSize, setFontSize] = useState(32);
  const [mirroredText, setMirroredText] = useState(false);
  const [showBroll, setShowBroll] = useState(true);
  const [wide, setWide] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [countdownAction, setCountdownAction] = useState<'scroll' | 'record' | 'photo'>('scroll');
  const [progress, setProgress] = useState(0);
  const [voiceFollow, setVoiceFollow] = useState(false);
  const [voiceActive, setVoiceActive] = useState(false);
  const [voiceUnsupported, setVoiceUnsupported] = useState(false);

  // Camera state
  const [captureMode, setCaptureMode] = useState<CaptureMode>('video');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [mirrorPreview, setMirrorPreview] = useState(true);
  const [showGrid, setShowGrid] = useState(false);
  const [frameRatio, setFrameRatio] = useState<FrameRatio>('full');
  const [timerSec, setTimerSec] = useState<0 | 3 | 10>(0);
  const [flashOn, setFlashOn] = useState(false);
  const [micMuted, setMicMuted] = useState(false);
  const [zoomValue, setZoomValue] = useState(1);
  const [zoomRange, setZoomRange] = useState<{ min: number; max: number; hardware: boolean }>({
    min: 1,
    max: 3,
    hardware: false,
  });
  const [exposure, setExposure] = useState(0);
  const [exposureRange, setExposureRange] = useState<{ min: number; max: number; hardware: boolean }>({
    min: -1,
    max: 1,
    hardware: false,
  });
  const [hasHardwareTorch, setHasHardwareTorch] = useState(false);
  const [resolutionLabel, setResolutionLabel] = useState('');
  const [camError, setCamError] = useState<string | null>(null);
  const [camStarting, setCamStarting] = useState(false);
  const [showCamControls, setShowCamControls] = useState(true);
  const [showMoreDrawer, setShowMoreDrawer] = useState(false);
  const [prompterCollapsed, setPrompterCollapsed] = useState(false);
  const [overlayOpacity, setOverlayOpacity] = useState(0.46);
  const [cameraFontSize, setCameraFontSize] = useState(18);
  const [shutterFlash, setShutterFlash] = useState(false);

  // Recording / review state
  const [recording, setRecording] = useState(false);
  const [pausedRec, setPausedRec] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const [capturedKind, setCapturedKind] = useState<'video' | 'photo' | null>(null);
  const [capturedExt, setCapturedExt] = useState<'mp4' | 'webm' | 'jpg'>('webm');
  const [openingEditor, setOpeningEditor] = useState(false);
  const [handoffError, setHandoffError] = useState<string | null>(null);

  const scrollRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const micDotRef = useRef<HTMLSpanElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoTrackRef = useRef<MediaStreamTrack | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const capturedBlobRef = useRef<Blob | null>(null);
  const recStartWallRef = useRef(0);
  const recPausedAccumMsRef = useRef(0);
  const recPausedAtRef = useRef<number | null>(null);
  const recDurationUsRef = useRef(0);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const micRafRef = useRef<number | null>(null);
  const recTimerRef = useRef<number | null>(null);
  const lastVoiceTsRef = useRef(0);
  const recSpeechRef = useRef<{ stop: () => void } | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastFrameRef = useRef<number | null>(null);

  const lines = useMemo(() => buildTeleprompterLines(blocks, mode === 'classic'), [blocks, mode]);
  const spokenWordCount = useMemo(
    () =>
      lines
        .filter((l) => !l.isHeading)
        .reduce((acc, l) => acc + l.text.split(/\s+/).filter(Boolean).length, 0),
    [lines]
  );
  const totalSeconds =
    spokenWordCount > 0 ? Math.max(1, Math.round((spokenWordCount / wpm) * 60)) : 0;

  const stopCameraResources = useCallback(() => {
    if (recTimerRef.current !== null) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    if (micRafRef.current !== null) {
      cancelAnimationFrame(micRafRef.current);
      micRafRef.current = null;
    }
    if (audioCtxRef.current) {
      void audioCtxRef.current.close().catch(() => undefined);
      audioCtxRef.current = null;
    }
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      try {
        recorderRef.current.stop();
      } catch {
        // Ignore
      }
    }
    recorderRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    videoTrackRef.current = null;
    if (micDotRef.current) micDotRef.current.style.opacity = '0';
    setRecording(false);
    setPausedRec(false);
  }, []);

  const clearCapture = useCallback(() => {
    if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    capturedBlobRef.current = null;
    recDurationUsRef.current = 0;
    setCapturedUrl(null);
    setCapturedKind(null);
    setHandoffError(null);
    setRecSeconds(0);
  }, [capturedUrl]);

  const startCamera = useCallback(
    async (nextFacing: 'user' | 'environment' = facingMode) => {
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCamError('Camera is unavailable in this browser. Try HTTPS or Safari/Chrome on your phone.');
        return;
      }
      stopCameraResources();
      setCamError(null);
      setCamStarting(true);
      setFlashOn(false);
      setZoomValue(1);
      setExposure(0);

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: nextFacing },
            width: { ideal: 1920 },
            height: { ideal: 1080 },
          },
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
          },
        });
        streamRef.current = stream;

        const vTrack = stream.getVideoTracks()[0] || null;
        videoTrackRef.current = vTrack;
        if (vTrack) {
          const settings = vTrack.getSettings?.() || {};
          if (settings.height) {
            setResolutionLabel(settings.height >= 1000 ? '1080p' : settings.height >= 680 ? '720p' : `${settings.height}p`);
          }
          const caps = (vTrack.getCapabilities?.() || {}) as ExtendedCapabilities;
          if (caps.zoom && caps.zoom.max > caps.zoom.min) {
            setZoomRange({ min: caps.zoom.min, max: Math.min(5, caps.zoom.max), hardware: true });
          } else {
            setZoomRange({ min: 1, max: 3, hardware: false });
          }
          if (
            caps.exposureCompensation &&
            caps.exposureCompensation.max > caps.exposureCompensation.min
          ) {
            setExposureRange({
              min: caps.exposureCompensation.min,
              max: caps.exposureCompensation.max,
              hardware: true,
            });
          } else {
            setExposureRange({ min: -1, max: 1, hardware: false });
          }
          setHasHardwareTorch(Boolean(caps.torch));
        }

        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => undefined);
        }

        // Subtle live microphone level bar
        const aTrack = stream.getAudioTracks()[0];
        if (aTrack) {
          aTrack.enabled = !micMuted;
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (AudioCtx) {
            try {
              const ctx = new AudioCtx();
              audioCtxRef.current = ctx;
              const src = ctx.createMediaStreamSource(stream);
              const analyser = ctx.createAnalyser();
              analyser.fftSize = 256;
              src.connect(analyser);
              const data = new Uint8Array(analyser.frequencyBinCount);
              const sample = () => {
                analyser.getByteFrequencyData(data);
                let sum = 0;
                for (let i = 0; i < data.length; i += 1) sum += data[i];
                const level = Math.min(1, sum / Math.max(1, data.length) / 60);
                // Update DOM directly — zero React re-renders per frame while camera is live
                if (micDotRef.current) {
                  micDotRef.current.style.opacity = level > 0.15 ? String(Math.min(1, level + 0.2)) : '0';
                }
                micRafRef.current = requestAnimationFrame(sample);
              };
              micRafRef.current = requestAnimationFrame(sample);
            } catch {
              // Audio meter optional
            }
          }
        }
      } catch (err) {
        const name = err instanceof Error ? err.name : '';
        if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
          setCamError('Camera or microphone permission was denied. Allow access in your browser settings and retry.');
        } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
          setCamError('No camera detected on this device.');
        } else {
          setCamError('Could not start the camera right now. Try Classic Teleprompter or retry.');
        }
      } finally {
        setCamStarting(false);
      }
    },
    [facingMode, micMuted, stopCameraResources]
  );

  // Start / stop camera cleanly when switching modes
  useEffect(() => {
    if (mode === 'camera' && !capturedUrl) {
      void startCamera(facingMode);
    } else if (mode !== 'camera') {
      stopCameraResources();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode]);

  // Apply mute state without restarting stream
  useEffect(() => {
    streamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !micMuted;
    });
  }, [micMuted]);

  // Apply hardware zoom when supported
  const handleZoomChange = (val: number) => {
    const clamped = Math.min(zoomRange.max, Math.max(zoomRange.min, Number(val.toFixed(2))));
    setZoomValue(clamped);
    if (zoomRange.hardware && videoTrackRef.current) {
      const constraint: ExtendedConstraintSet = { zoom: clamped };
      void videoTrackRef.current.applyConstraints({ advanced: [constraint] }).catch(() => undefined);
    }
  };

  // Apply hardware exposure when supported
  const handleExposureChange = (val: number) => {
    setExposure(val);
    if (exposureRange.hardware && videoTrackRef.current) {
      const constraint: ExtendedConstraintSet = { exposureCompensation: val };
      void videoTrackRef.current.applyConstraints({ advanced: [constraint] }).catch(() => undefined);
    }
  };

  // Toggle hardware rear torch or front screen ring-light fill
  const handleToggleFlash = () => {
    const next = !flashOn;
    setFlashOn(next);
    if (hasHardwareTorch && facingMode === 'environment' && videoTrackRef.current) {
      const constraint: ExtendedConstraintSet = { torch: next };
      void videoTrackRef.current.applyConstraints({ advanced: [constraint] }).catch(() => undefined);
    }
  };

  const handleFlipCamera = () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    setMirrorPreview(nextFacing === 'user');
    void startCamera(nextFacing);
  };

  // Smooth teleprompter auto-scroll loop (works in BOTH Classic and Camera modes!)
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

  const actuallyBeginRecording = useCallback(() => {
    const stream = streamRef.current;
    if (!stream || typeof MediaRecorder === 'undefined') {
      setCamError('Recording is not supported in this browser.');
      return;
    }
    chunksRef.current = [];
    const mimeType = pickBestVideoMimeType();
    try {
      const rec = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      rec.ondataavailable = (ev) => {
        if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
      };
      rec.onstop = () => {
        const actualType = rec.mimeType || mimeType || 'video/webm';
        const isMp4 = actualType.includes('mp4');
        const blob = new Blob(chunksRef.current, { type: actualType });
        capturedBlobRef.current = blob;
        const pausedTailMs = recPausedAtRef.current ? performance.now() - recPausedAtRef.current : 0;
        const elapsedMs = Math.max(
          500,
          performance.now() - recStartWallRef.current - recPausedAccumMsRef.current - pausedTailMs
        );
        recDurationUsRef.current = Math.round(elapsedMs * 1000);
        const url = URL.createObjectURL(blob);
        setCapturedExt(isMp4 ? 'mp4' : 'webm');
        setCapturedKind('video');
        setCapturedUrl(url);
        setHandoffError(null);
        setPlaying(false);
      };
      recStartWallRef.current = performance.now();
      recPausedAccumMsRef.current = 0;
      recPausedAtRef.current = null;
      rec.start(500);
      recorderRef.current = rec;
      setRecording(true);
      setPausedRec(false);
      setRecSeconds(0);
      setPlaying(true); // auto-start top prompter smoothly with recording!
      if (recTimerRef.current !== null) window.clearInterval(recTimerRef.current);
      recTimerRef.current = window.setInterval(() => {
        setRecSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setCamError('Could not start video recording on this device.');
    }
  }, []);

  const actuallySnapPhoto = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 180);

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    if (mirrorPreview && facingMode === 'user') {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        capturedBlobRef.current = blob;
        const url = URL.createObjectURL(blob);
        setCapturedExt('jpg');
        setCapturedKind('photo');
        setCapturedUrl(url);
        setHandoffError(null);
      },
      'image/jpeg',
      0.95
    );
  }, [facingMode, mirrorPreview]);

  // Countdown tick handler
  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      if (countdownAction === 'record') actuallyBeginRecording();
      else if (countdownAction === 'photo') actuallySnapPhoto();
      else setPlaying(true);
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => (c === null ? null : c - 1)), 850);
    return () => window.clearTimeout(timer);
  }, [countdown, countdownAction, actuallyBeginRecording, actuallySnapPhoto]);

  const handleStopRecording = () => {
    if (recTimerRef.current !== null) {
      window.clearInterval(recTimerRef.current);
      recTimerRef.current = null;
    }
    setRecording(false);
    setPausedRec(false);
    setPlaying(false);
    if (recorderRef.current && recorderRef.current.state !== 'inactive') {
      recorderRef.current.stop();
    }
  };

  const handlePauseResumeRecording = () => {
    const rec = recorderRef.current;
    if (!rec) return;
    try {
      if (pausedRec && rec.state === 'paused') {
        if (recPausedAtRef.current !== null) {
          recPausedAccumMsRef.current += performance.now() - recPausedAtRef.current;
          recPausedAtRef.current = null;
        }
        rec.resume();
        setPausedRec(false);
        setPlaying(true);
        recTimerRef.current = window.setInterval(() => setRecSeconds((s) => s + 1), 1000);
      } else if (!pausedRec && rec.state === 'recording') {
        recPausedAtRef.current = performance.now();
        rec.pause();
        setPausedRec(true);
        setPlaying(false);
        if (recTimerRef.current !== null) {
          window.clearInterval(recTimerRef.current);
          recTimerRef.current = null;
        }
      }
    } catch {
      // Browser doesn't support pause/resume
    }
  };

  const handleShutterPress = () => {
    if (recording) {
      handleStopRecording();
      return;
    }
    if (captureMode === 'photo') {
      if (timerSec > 0) {
        setCountdownAction('photo');
        setCountdown(timerSec);
      } else {
        actuallySnapPhoto();
      }
      return;
    }
    if (timerSec > 0) {
      setCountdownAction('record');
      setCountdown(timerSec);
    } else {
      actuallyBeginRecording();
    }
  };

  // Optional voice-follow detection
  useEffect(() => {
    if (!voiceFollow) {
      recSpeechRef.current?.stop();
      recSpeechRef.current = null;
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
      rec.onend = () => setVoiceActive(false);
      recSpeechRef.current = rec;
      rec.start();
    } catch {
      setVoiceUnsupported(true);
      setVoiceFollow(false);
    }
    return () => {
      recSpeechRef.current?.stop();
      recSpeechRef.current = null;
    };
  }, [voiceFollow]);

  // Cleanup everything on unmount
  useEffect(() => {
    return () => {
      stopCameraResources();
      if (capturedUrl) URL.revokeObjectURL(capturedUrl);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopCameraResources();
        onClose();
      } else if (
        mode !== 'chooser' &&
        e.key === ' ' &&
        (e.target as HTMLElement)?.tagName !== 'INPUT'
      ) {
        e.preventDefault();
        setPlaying((p) => !p);
      } else if (
        mode !== 'chooser' &&
        e.key.toLowerCase() === 'r' &&
        (e.target as HTMLElement)?.tagName !== 'INPUT'
      ) {
        e.preventDefault();
        handleRestart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, onClose, stopCameraResources]);

  const handleRestart = () => {
    setPlaying(false);
    setCountdown(null);
    setProgress(0);
    if (scrollRef.current) scrollRef.current.scrollTop = 0;
  };

  const handleWpmDelta = (next: number) => {
    const clamped = Math.min(240, Math.max(90, next));
    setWpm(clamped);
    onWpmChange?.(clamped);
  };

  const handleDownloadTake = () => {
    if (!capturedUrl) return;
    const slug = (title || 'horizon-take').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);
    const a = document.createElement('a');
    a.href = capturedUrl;
    a.download = `${slug}.${capturedExt}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  /**
   * Seamless local-only handoff: writes the captured take directly into OPFS/IndexedDB
   * and opens it straight on the Video timeline or Photo canvas with zero download/re-upload.
   */
  const handleEditTakeDirectly = async () => {
    const blob = capturedBlobRef.current;
    if (!blob || !capturedKind || openingEditor) return;
    setOpeningEditor(true);
    setHandoffError(null);
    const slug = (title || 'horizon-take').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 40);

    try {
      if (capturedKind === 'photo') {
        const photoFile = new File([blob], `${slug}.jpg`, { type: blob.type || 'image/jpeg' });
        const loaded = await readImageFileAsset(photoFile);
        if (!loaded) {
          setHandoffError('Could not load that photo into the editor. Try Save Photo instead.');
          setOpeningEditor(false);
          return;
        }
        setPendingDirectPhoto(loaded);
        stopCameraResources();
        onClose();
        navigate('/editor?slides=0');
        return;
      }

      const mime = blob.type || (capturedExt === 'mp4' ? 'video/mp4' : 'video/webm');
      const videoFile = new File([blob], `${slug}.${capturedExt}`, { type: mime });
      const imported = await webVideoEngine.importMediaFile(videoFile);
      if (!imported) {
        setHandoffError('Could not load that video into the editor. Try Save Video instead.');
        setOpeningEditor(false);
        return;
      }

      // Chrome MediaRecorder WebM blobs often omit duration metadata (video.duration === Infinity),
      // causing probeVideoFile to fall back to 3s. Preserve our exact measured recording length.
      const measuredUs = recDurationUsRef.current;
      const asset =
        measuredUs > 500_000 &&
        (Math.abs(imported.asset.durationUs - 3_000_000) < 50_000 ||
          measuredUs > imported.asset.durationUs * 1.15)
          ? { ...imported.asset, durationUs: measuredUs }
          : imported.asset;

      const w = asset.width || 1080;
      const h = asset.height || 1920;
      const aspectRatio: AspectRatioType =
        frameRatio !== 'full'
          ? frameRatio
          : h > w
            ? '9:16'
            : w === h
              ? '1:1'
              : '16:9';

      const projectId = `reel-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      const clipId = `clip-${Date.now().toString(36)}`;
      const project = applyVideoCommand(
        createEmptyVideoProject(projectId, {
          title: (title || 'Teleprompter Take').slice(0, 80),
          aspectRatio,
          backgroundColor: '#090d16',
        }),
        { type: 'ADD_MAIN_CLIP', asset, clipId }
      );
      await saveVideoProject(project);
      stopCameraResources();
      onClose();
      navigate(`/video?projectId=${encodeURIComponent(projectId)}`);
    } catch {
      setHandoffError('Could not open the editor right now. You can still tap Save to keep this take.');
      setOpeningEditor(false);
    }
  };

  const remainingSeconds = Math.max(0, Math.round(totalSeconds * (1 - progress / 100)));

  // ================= STEP 1: CLEAN 2-OPTION CHOOSER =================
  if (mode === 'chooser') {
    return (
      <div
        data-modal="teleprompter"
        data-teleprompter-chooser
        onClick={onClose}
        className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-md p-0 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full max-w-md rounded-t-3xl sm:rounded-3xl horizon-glass-strong text-slate-900 dark:text-white p-6 sm:p-7 space-y-5"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold tracking-tight">Read your script</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {spokenWordCount} words · ~{formatSecondsCompact(totalSeconds)} read time
              </p>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close teleprompter"
              className="w-8 h-8 rounded-full horizon-glass-btn flex items-center justify-center text-slate-500"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-3">
            <button
              type="button"
              data-teleprompter-mode="classic"
              onClick={() => setMode('classic')}
              className="w-full text-left p-4 rounded-2xl horizon-glass-inset hover:bg-white/90 dark:hover:bg-white/10 transition-all flex items-center gap-4"
            >
              <span className="w-11 h-11 rounded-2xl bg-[#0492c2]/12 text-[#0492c2] dark:text-[#38bdf8] flex items-center justify-center shrink-0">
                <Monitor className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold">Classic Teleprompter</p>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  Clean fullscreen dark text — ideal for reading beside a separate camera
                </p>
              </div>
            </button>

            <button
              type="button"
              data-teleprompter-mode="camera"
              onClick={() => setMode('camera')}
              className="w-full text-left p-4 rounded-2xl horizon-glass-cta text-white transition-all active:scale-[0.985] flex items-center gap-4"
            >
              <span className="w-11 h-11 rounded-2xl bg-white/20 flex items-center justify-center shrink-0">
                <Camera className="w-5 h-5" />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-bold">Teleprompter with Camera</p>
                <p className="text-xs text-white/85 mt-0.5">
                  Full phone camera with a quiet reading strip pinned right under the lens
                </p>
              </div>
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ================= STEP 2A: CAMERA TELEPROMPTER (FULLSCREEN CAMERA + TOP READING STRIP) =================
  if (mode === 'camera') {
    const previewFilter =
      !exposureRange.hardware && exposure !== 0
        ? `brightness(${Math.max(0.55, Math.min(1.5, 1 + exposure * 0.45))})`
        : undefined;
    const digitalScale = !zoomRange.hardware && zoomValue > 1 ? zoomValue : 1;

    return (
      <div
        data-modal="teleprompter"
        data-teleprompter-active="camera"
        className="fixed inset-0 z-[70] bg-black text-white overflow-hidden select-none flex flex-col"
      >
        {/* Front-camera soft screen ring light fill */}
        {flashOn && facingMode === 'user' && !capturedUrl && (
          <div
            aria-hidden
            className="pointer-events-none fixed inset-0 z-10 ring-[22px] ring-inset ring-amber-50/90 shadow-[inset_0_0_90px_rgba(255,250,235,0.55)]"
          />
        )}

        {/* Shutter blink */}
        {shutterFlash && <div className="pointer-events-none fixed inset-0 z-50 bg-white/85" />}

        {/* Fullscreen Live Camera Preview (or Review Take) */}
        <div
          className="relative flex-1 bg-black flex items-center justify-center overflow-hidden"
          onClick={() => {
            if (!capturedUrl && !showMoreDrawer) {
              setShowCamControls((v) => !v);
            }
          }}
        >
          {capturedUrl ? (
            capturedKind === 'photo' ? (
              <img
                src={capturedUrl}
                alt="Captured take"
                className="w-full h-full object-contain bg-black"
              />
            ) : (
              <video
                src={capturedUrl}
                controls
                autoPlay
                playsInline
                className="w-full h-full object-contain bg-black"
              />
            )
          ) : camError ? (
            <div className="max-w-sm px-6 text-center space-y-4">
              <div className="w-14 h-14 rounded-full bg-white/10 mx-auto flex items-center justify-center">
                <Camera className="w-6 h-6 text-slate-300" />
              </div>
              <p className="text-sm font-semibold text-white/90 leading-relaxed">{camError}</p>
              <div className="flex items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={() => void startCamera(facingMode)}
                  className="px-4 py-2 rounded-full bg-white text-slate-900 text-xs font-bold"
                >
                  Retry Camera
                </button>
                <button
                  type="button"
                  onClick={() => setMode('classic')}
                  className="px-4 py-2 rounded-full bg-white/15 text-white text-xs font-bold"
                >
                  Use Classic
                </button>
              </div>
            </div>
          ) : (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-full object-cover transition-transform duration-150"
              style={{
                filter: previewFilter,
                transform: `${mirrorPreview && facingMode === 'user' ? 'scaleX(-1) ' : ''}scale(${digitalScale})`,
              }}
            />
          )}

          {/* Optional Framing Aspect Guide */}
          {!capturedUrl && !camError && FRAME_RATIO_CSS[frameRatio] && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-4">
              <div
                className="max-w-full max-h-full border border-white/55 shadow-[0_0_0_200vmax_rgba(0,0,0,0.45)] rounded-xl"
                style={{
                  aspectRatio: FRAME_RATIO_CSS[frameRatio],
                  height: frameRatio === '16:9' ? undefined : '100%',
                  width: frameRatio === '16:9' ? '100%' : undefined,
                }}
              />
            </div>
          )}

          {/* Optional Rule of Thirds Grid */}
          {!capturedUrl && !camError && showGrid && (
            <div aria-hidden className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              {Array.from({ length: 9 }).map((_, idx) => (
                <div key={idx} className="border border-white/20" />
              ))}
            </div>
          )}

          {/* Starting spinner */}
          {camStarting && !camError && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/50">
              <p className="text-xs font-semibold text-white/80">Opening camera…</p>
            </div>
          )}

          {/* Countdown overlay */}
          {countdown !== null && (
            <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-black/35">
              <span className="text-8xl font-black text-white tabular-nums drop-shadow-2xl">
                {countdown}
              </span>
            </div>
          )}

          {/* ================= TOP-EDGE NON-DISTURBING TELEPROMPTER READING BAND ================= */}
          {!capturedUrl && !camError && (
            <div
              data-camera-teleprompter-band
              onClick={(e) => e.stopPropagation()}
              className="absolute top-[max(0.5rem,env(safe-area-inset-top))] inset-x-3 z-30 mx-auto max-w-md transition-all"
            >
              {prompterCollapsed ? (
                <button
                  type="button"
                  onClick={() => setPrompterCollapsed(false)}
                  className="mx-auto flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-black/65 text-[11px] font-semibold text-white/90 border border-white/15"
                >
                  <Sparkles className="w-3 h-3 text-[#38bdf8]" />
                  Show script
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              ) : (
                <div
                  className="rounded-2xl backdrop-blur-sm px-3.5 py-2.5 border border-white/12 transition-colors"
                  style={{ backgroundColor: `rgba(8, 12, 22, ${overlayOpacity})` }}
                >
                  {/* Tiny quiet top strip header */}
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setPlaying((p) => !p)}
                        aria-label={playing ? 'Pause script' : 'Play script'}
                        className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center"
                      >
                        {playing ? (
                          <Pause className="w-3 h-3 fill-current" />
                        ) : (
                          <Play className="w-3 h-3 fill-current ml-0.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleRestart}
                        aria-label="Restart script"
                        className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-white/75"
                      >
                        <RotateCcw className="w-3 h-3" />
                      </button>
                      <span className="text-[10px] font-mono text-white/70">
                        {formatSecondsCompact(remainingSeconds)}
                      </span>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setVoiceFollow((v) => !v)}
                        title={voiceUnsupported ? 'Voice scroll unavailable' : 'Voice-paced scroll'}
                        className={`px-2 py-0.5 rounded-full text-[9px] font-bold transition-colors ${
                          voiceFollow
                            ? voiceActive
                              ? 'bg-emerald-500/40 text-emerald-100'
                              : 'bg-[#38bdf8]/35 text-sky-100'
                            : 'text-white/65 hover:text-white'
                        }`}
                      >
                        {voiceFollow ? (voiceActive ? 'Listening…' : 'Voice on') : 'Voice'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setPrompterCollapsed(true)}
                        aria-label="Hide script band"
                        className="w-6 h-6 rounded-full hover:bg-white/15 flex items-center justify-center text-white/70"
                      >
                        <ChevronUp className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Compact 2–3 line eye-contact scrolling band pinned directly beside the lens */}
                  <div
                    ref={scrollRef}
                    onClick={() => setPlaying((p) => !p)}
                    className="h-[68px] sm:h-[78px] overflow-y-auto scrollbar-none pr-1 cursor-pointer"
                    style={{
                      transform: mirroredText ? 'scaleX(-1)' : undefined,
                      maskImage:
                        'linear-gradient(to bottom, transparent 0%, black 18%, black 80%, transparent 100%)',
                      WebkitMaskImage:
                        'linear-gradient(to bottom, transparent 0%, black 18%, black 80%, transparent 100%)',
                    }}
                  >
                    <div className="pt-2 pb-12 space-y-2.5 text-center">
                      {lines.length === 0 ? (
                        <p className="text-xs text-white/70">Add lines to your script to read here.</p>
                      ) : (
                        lines.map((line) => (
                          <p
                            key={line.id}
                            style={{ fontSize: `${cameraFontSize}px`, lineHeight: 1.32 }}
                            className={`font-semibold tracking-tight drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                              line.isHook ? 'text-[#7dd3fc]' : 'text-white'
                            }`}
                          >
                            {line.text}
                          </p>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Top-Left / Top-Right minimal floating camera badges (when controls visible) */}
          {!capturedUrl && showCamControls && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute top-[max(0.75rem,env(safe-area-inset-top))] left-3 right-3 z-20 flex items-center justify-between pointer-events-none"
            >
              <button
                type="button"
                onClick={() => {
                  stopCameraResources();
                  setMode('chooser');
                }}
                aria-label="Back to mode picker"
                className="pointer-events-auto w-9 h-9 rounded-full bg-black/60 flex items-center justify-center border border-white/15"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  stopCameraResources();
                  onClose();
                }}
                aria-label="Close camera teleprompter"
                className="pointer-events-auto w-9 h-9 rounded-full bg-black/60 flex items-center justify-center border border-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Compact REC indicator pill */}
          {recording && (
            <div className="pointer-events-none absolute bottom-44 left-1/2 -translate-x-1/2 z-20 px-3 py-1 rounded-full bg-black/65 inline-flex items-center gap-2 text-xs font-mono font-bold">
              <span className={`w-2 h-2 rounded-full bg-rose-500 ${pausedRec ? 'opacity-50' : 'animate-pulse'}`} />
              <span>{formatSecondsCompact(recSeconds)}</span>
              {pausedRec && <span className="text-[10px] text-white/70 font-sans">Paused</span>}
            </div>
          )}

          {/* Camera Zoom Pills (floating quietly above shutter) */}
          {!capturedUrl && !camError && showCamControls && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-36 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5 bg-black/55 px-2 py-1 rounded-full border border-white/10"
            >
              {[1, 1.5, 2].map((z) => {
                const active = Math.abs(zoomValue - z) < 0.2;
                return (
                  <button
                    key={z}
                    type="button"
                    onClick={() => handleZoomChange(z)}
                    className={`w-8 h-7 rounded-full text-[11px] font-bold transition-colors ${
                      active ? 'bg-white text-slate-900' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    {z}×
                  </button>
                );
              })}
              {resolutionLabel && (
                <span className="text-[10px] font-mono text-white/60 pl-1.5 pr-1">
                  {resolutionLabel}
                </span>
              )}
            </div>
          )}

          {/* Collapsible Camera & Script Fine-Tuning Sheet (Grid, Exposure, Ratio, Opacity, Font, Speed) */}
          {showMoreDrawer && !capturedUrl && (
            <div
              onClick={(e) => e.stopPropagation()}
              className="absolute bottom-32 inset-x-3 z-40 mx-auto max-w-md rounded-3xl bg-slate-950/88 backdrop-blur-xl border border-white/15 p-4 space-y-3.5 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-bold text-white">Camera &amp; Script Settings</span>
                <button
                  type="button"
                  onClick={() => setShowMoreDrawer(false)}
                  className="text-white/60 hover:text-white text-[11px] font-semibold"
                >
                  Done
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] text-white/65 flex justify-between">
                    <span>Speed</span>
                    <span className="font-mono">{wpm}</span>
                  </span>
                  <input
                    type="range"
                    min={90}
                    max={240}
                    step={5}
                    value={wpm}
                    onChange={(e) => handleWpmDelta(Number(e.target.value))}
                    className="w-full accent-[#38bdf8]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-white/65 flex justify-between">
                    <span>Text size</span>
                    <span className="font-mono">{cameraFontSize}px</span>
                  </span>
                  <input
                    type="range"
                    min={14}
                    max={26}
                    value={cameraFontSize}
                    onChange={(e) => setCameraFontSize(Number(e.target.value))}
                    className="w-full accent-[#38bdf8]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-white/65 flex justify-between">
                    <span>Strip dim</span>
                    <span className="font-mono">{Math.round(overlayOpacity * 100)}%</span>
                  </span>
                  <input
                    type="range"
                    min={0.18}
                    max={0.85}
                    step={0.04}
                    value={overlayOpacity}
                    onChange={(e) => setOverlayOpacity(Number(e.target.value))}
                    className="w-full accent-[#38bdf8]"
                  />
                </label>

                <label className="space-y-1">
                  <span className="text-[11px] text-white/65 flex items-center gap-1">
                    <Sun className="w-3 h-3" /> Brightness
                  </span>
                  <input
                    type="range"
                    min={exposureRange.min}
                    max={exposureRange.max}
                    step={0.1}
                    value={exposure}
                    onChange={(e) => handleExposureChange(Number(e.target.value))}
                    className="w-full accent-[#38bdf8]"
                  />
                </label>
              </div>

              <div className="space-y-1.5">
                <span className="text-[11px] text-white/65 block">Frame guide</span>
                <div className="flex gap-1.5 flex-wrap">
                  {(['full', '9:16', '4:5', '1:1', '16:9'] as FrameRatio[]).map((r) => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setFrameRatio(r)}
                      className={`px-2.5 py-1 rounded-full text-[11px] font-bold ${
                        frameRatio === r ? 'bg-white text-slate-900' : 'bg-white/10 text-white/80'
                      }`}
                    >
                      {r === 'full' ? 'Full' : r}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center gap-2 flex-wrap">
                <button
                  type="button"
                  onClick={() => setShowGrid((v) => !v)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 ${
                    showGrid ? 'bg-white text-slate-900' : 'bg-white/10 text-white/85'
                  }`}
                >
                  <Grid3X3 className="w-3.5 h-3.5" /> Grid
                </button>
                <button
                  type="button"
                  onClick={() => setMirrorPreview((v) => !v)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 ${
                    mirrorPreview ? 'bg-white text-slate-900' : 'bg-white/10 text-white/85'
                  }`}
                >
                  <FlipHorizontal2 className="w-3.5 h-3.5" /> Mirror view
                </button>
                <button
                  type="button"
                  onClick={() => setMirroredText((v) => !v)}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold ${
                    mirroredText ? 'bg-[#38bdf8] text-slate-900' : 'bg-white/10 text-white/85'
                  }`}
                >
                  Mirror script
                </button>
                <button
                  type="button"
                  onClick={() => setTimerSec((t) => (t === 0 ? 3 : t === 3 ? 10 : 0))}
                  className={`px-3 py-1.5 rounded-full text-[11px] font-bold inline-flex items-center gap-1.5 ${
                    timerSec > 0 ? 'bg-white text-slate-900' : 'bg-white/10 text-white/85'
                  }`}
                >
                  <Timer className="w-3.5 h-3.5" /> {timerSec === 0 ? 'Timer off' : `${timerSec}s`}
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Camera Action Bar (or Post-Take Save/Retake Bar) */}
        <footer className="bg-black/95 px-5 pt-3 pb-[max(1.1rem,env(safe-area-inset-bottom))] shrink-0">
          {capturedUrl ? (
            <div className="max-w-md mx-auto space-y-2">
              {handoffError && (
                <p className="text-[11px] font-medium text-amber-300 text-center">
                  {handoffError}
                </p>
              )}
              <div className="flex items-center justify-between gap-2.5">
                <button
                  type="button"
                  disabled={openingEditor}
                  onClick={() => {
                    clearCapture();
                    void startCamera(facingMode);
                  }}
                  className="flex-1 py-3 rounded-full bg-white/12 hover:bg-white/20 text-xs font-bold disabled:opacity-50"
                >
                  Retake
                </button>
                <button
                  type="button"
                  disabled={openingEditor}
                  onClick={handleDownloadTake}
                  className="flex-1 py-3 rounded-full horizon-glass-cta text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  Save {capturedKind === 'photo' ? 'Photo' : 'Video'}
                </button>
                <button
                  type="button"
                  data-action="camera-edit-direct"
                  disabled={openingEditor}
                  onClick={() => void handleEditTakeDirectly()}
                  className="px-4 py-3 rounded-full bg-white text-slate-900 text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-65"
                >
                  <Film className="w-3.5 h-3.5" />
                  {openingEditor ? 'Opening…' : 'Edit'}
                </button>
              </div>
            </div>
          ) : (
            <div className="max-w-md mx-auto space-y-3">
              {/* Video / Photo selector */}
              {showCamControls && (
                <div className="flex items-center justify-center gap-6 text-xs font-bold">
                  <button
                    type="button"
                    disabled={recording}
                    onClick={() => setCaptureMode('photo')}
                    className={`transition-colors ${
                      captureMode === 'photo' ? 'text-[#38bdf8]' : 'text-white/50'
                    }`}
                  >
                    Photo
                  </button>
                  <button
                    type="button"
                    disabled={recording}
                    onClick={() => setCaptureMode('video')}
                    className={`transition-colors ${
                      captureMode === 'video' ? 'text-[#38bdf8]' : 'text-white/50'
                    }`}
                  >
                    Video
                  </button>
                </div>
              )}

              {/* Shutter + Essential Camera Controls Row */}
              <div className="flex items-center justify-between gap-3">
                {/* Left: Flash & Mic */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleFlash}
                    aria-label="Toggle flash or ring light"
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                      flashOn ? 'bg-amber-300 text-slate-900' : 'bg-white/12 text-white'
                    }`}
                  >
                    {flashOn ? <Zap className="w-4 h-4" /> : <ZapOff className="w-4 h-4" />}
                  </button>

                  <button
                    type="button"
                    onClick={() => setMicMuted((m) => !m)}
                    aria-label={micMuted ? 'Unmute microphone' : 'Mute microphone'}
                    className={`relative w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                      micMuted ? 'bg-rose-500/85 text-white' : 'bg-white/12 text-white'
                    }`}
                  >
                    {micMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
                    <span
                      ref={micDotRef}
                      aria-hidden
                      className="pointer-events-none absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-emerald-400 transition-opacity duration-75"
                      style={{ opacity: 0, display: micMuted ? 'none' : undefined }}
                    />
                  </button>
                </div>

                {/* Center: Main Apple-Style Shutter */}
                <div className="flex items-center gap-3">
                  {recording && (
                    <button
                      type="button"
                      onClick={handlePauseResumeRecording}
                      aria-label={pausedRec ? 'Resume recording' : 'Pause recording'}
                      className="w-10 h-10 rounded-full bg-white/15 flex items-center justify-center"
                    >
                      {pausedRec ? <Play className="w-4 h-4 fill-current" /> : <Pause className="w-4 h-4 fill-current" />}
                    </button>
                  )}

                  <button
                    type="button"
                    data-action="camera-shutter"
                    disabled={Boolean(camError) || camStarting}
                    onClick={handleShutterPress}
                    aria-label={
                      recording ? 'Stop recording' : captureMode === 'photo' ? 'Take photo' : 'Start recording'
                    }
                    className="w-[70px] h-[70px] rounded-full border-[3.5px] border-white flex items-center justify-center transition-transform active:scale-95 disabled:opacity-40"
                  >
                    {captureMode === 'photo' ? (
                      <span className="w-14 h-14 rounded-full bg-white block" />
                    ) : recording ? (
                      <Square className="w-7 h-7 fill-rose-500 text-rose-500 rounded-sm" />
                    ) : (
                      <Circle className="w-14 h-14 fill-rose-500 text-rose-500" />
                    )}
                  </button>
                </div>

                {/* Right: Camera Flip & Controls Sheet */}
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowMoreDrawer((v) => !v)}
                    aria-label="More camera and script controls"
                    className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                      showMoreDrawer ? 'bg-white text-slate-900' : 'bg-white/12 text-white'
                    }`}
                  >
                    <SlidersHorizontal className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    disabled={recording}
                    onClick={handleFlipCamera}
                    aria-label="Flip front or rear camera"
                    className="w-10 h-10 rounded-full bg-white/12 hover:bg-white/20 flex items-center justify-center disabled:opacity-40"
                  >
                    <RefreshCw className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}
        </footer>
      </div>
    );
  }

  // ================= STEP 2B: CLASSIC FULLSCREEN TELEPROMPTER =================
  return (
    <div
      data-modal="teleprompter"
      data-teleprompter-active="classic"
      className="fixed inset-0 z-[70] flex flex-col bg-[#05080f] text-slate-100 select-none"
    >
      <header className="px-4 sm:px-6 py-3 border-b border-white/10 bg-[#080d1a]/85 backdrop-blur-xl flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0 flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMode('chooser')}
            aria-label="Switch teleprompter mode"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <p className="text-xs font-bold truncate">{title || 'Teleprompter'}</p>
            <p className="text-[11px] text-slate-400 font-mono">
              {formatSecondsCompact(remainingSeconds)} left · {wpm} wpm
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMode('camera')}
            className="px-3 py-1.5 rounded-full bg-[#38bdf8]/15 text-[#7dd3fc] text-xs font-bold inline-flex items-center gap-1.5"
          >
            <Camera className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Camera</span>
          </button>

          <button
            type="button"
            onClick={() => setShowBroll((v) => !v)}
            className={`px-2.5 py-1.5 rounded-full text-xs font-semibold transition-colors inline-flex items-center gap-1 ${
              showBroll ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Video className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Cues</span>
          </button>

          <button
            type="button"
            onClick={() => setMirroredText((v) => !v)}
            aria-label="Mirror text horizontally"
            className={`p-2 rounded-full transition-colors ${
              mirroredText ? 'bg-[#38bdf8]/20 text-[#7dd3fc]' : 'text-slate-400 hover:text-white'
            }`}
          >
            <FlipHorizontal2 className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => setWide((v) => !v)}
            className="hidden sm:inline-flex px-2.5 py-1.5 rounded-full text-xs font-semibold text-slate-300 hover:text-white"
          >
            {wide ? 'Narrow' : 'Wide'}
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Exit teleprompter"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      <div className="h-0.5 bg-white/10 w-full shrink-0">
        <div
          className="h-full bg-[#38bdf8] transition-[width] duration-150"
          style={{ width: `${progress}%` }}
        />
      </div>

      <div className="relative flex-1 overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-[24%] h-24 sm:h-28 border-y border-[#38bdf8]/25 bg-[#38bdf8]/[0.04] z-10 flex items-center justify-between px-3"
        >
          <span className="w-2 h-2 rounded-r-full bg-[#38bdf8]/70" />
          <span className="w-2 h-2 rounded-l-full bg-[#38bdf8]/70" />
        </div>

        {countdown !== null && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#05080f]/75 backdrop-blur-sm">
            <span className="text-8xl sm:text-9xl font-black text-[#38bdf8] tabular-nums">
              {countdown}
            </span>
          </div>
        )}

        <div
          ref={scrollRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            const max = Math.max(0, el.scrollHeight - el.clientHeight);
            setProgress(max > 0 ? Math.round((el.scrollTop / max) * 100) : 0);
          }}
          onClick={() => setPlaying((p) => !p)}
          className="h-full overflow-y-auto px-5 sm:px-10 pt-[26vh] pb-[62vh] cursor-pointer"
        >
          <div
            className={`mx-auto space-y-8 sm:space-y-10 ${wide ? 'max-w-4xl' : 'max-w-2xl'}`}
            style={{ transform: mirroredText ? 'scaleX(-1)' : undefined }}
          >
            {lines.length === 0 ? (
              <p className="text-center text-slate-400 text-xl font-semibold">
                Add lines to your script to read here.
              </p>
            ) : (
              lines.map((line) =>
                line.isHeading ? (
                  <p
                    key={line.id}
                    className="text-xs font-bold tracking-wide text-[#38bdf8]/70 pt-4 border-t border-white/10"
                  >
                    {line.text}
                  </p>
                ) : (
                  <div key={line.id} className="space-y-2">
                    <p
                      style={{ fontSize: `${fontSize}px`, lineHeight: 1.4 }}
                      className={`font-semibold tracking-tight ${
                        line.isHook ? 'text-[#7dd3fc]' : 'text-white'
                      }`}
                    >
                      {line.text}
                    </p>
                    {showBroll && line.broll && (
                      <p className="text-xs font-medium text-amber-200/80 inline-flex items-center gap-1.5">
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

      <footer className="px-4 sm:px-6 py-3.5 border-t border-white/10 bg-[#080d1a]/90 backdrop-blur-xl shrink-0">
        <div className="max-w-4xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="button"
              data-action="teleprompter-play"
              onClick={() => {
                if (playing) {
                  setPlaying(false);
                } else if (scrollRef.current && scrollRef.current.scrollTop === 0) {
                  setCountdownAction('scroll');
                  setCountdown(3);
                } else {
                  setPlaying(true);
                }
              }}
              className="h-10 px-5 rounded-full horizon-glass-cta text-white text-xs sm:text-sm font-bold inline-flex items-center gap-2"
            >
              {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
              <span>{playing ? 'Pause' : 'Start'}</span>
            </button>

            <button
              type="button"
              onClick={handleRestart}
              aria-label="Restart from top"
              className="w-10 h-10 rounded-full bg-white/10 hover:bg-white/15 flex items-center justify-center"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setVoiceFollow((v) => !v)}
              className={`h-10 px-3 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 transition-colors ${
                voiceFollow
                  ? voiceActive
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'bg-[#38bdf8]/20 text-[#7dd3fc]'
                  : 'bg-white/10 text-slate-300'
              }`}
            >
              {voiceFollow ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">{voiceFollow ? (voiceActive ? 'Listening' : 'Voice on') : 'Voice'}</span>
            </button>
          </div>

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
            <span className="font-mono text-slate-200 w-14 text-right">{wpm} wpm</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Decrease font size"
              onClick={() => setFontSize((s) => Math.max(20, s - 3))}
              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"
            >
              <Minus className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-xs text-slate-300 w-8 text-center">{fontSize}</span>
            <button
              type="button"
              aria-label="Increase font size"
              onClick={() => setFontSize((s) => Math.min(64, s + 3))}
              className="w-8 h-8 rounded-full bg-white/10 flex items-center justify-center"
            >
              <Plus className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
