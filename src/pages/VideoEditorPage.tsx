import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ASPECT_RATIOS, AspectRatioType, PhotoAdjustments, ShapeKind, ShapeLayer, TextLayer } from '../types/scrl';
import {
  AudioClipItem,
  SEC_US,
  TextAnimId,
  TimeUs,
  TransitionId,
  VideoFps,
  VideoProjectState,
} from '../types/video';
import { createEmptyVideoProject, VideoCommand } from '../engine/commands';
import {
  clearHistoryCoalesce,
  createVideoHistory,
  dispatchVideoHistory,
  redoVideoHistory,
  replaceVideoHistoryRoot,
  undoVideoHistory,
} from '../engine/history';
import {
  findActiveSegmentAt,
  formatTimeUs,
  getAudioTimelineDurationUs,
  getSegmentTimelineDurationUs,
  usToSec,
} from '../engine/time';
import {
  DrawableMediaSource,
  HorizonWebGlFrameGrader,
  drawTimedOverlays,
  drawTransitionFrame,
  getVideoPreviewCssFilter,
  needsWebGlShader,
} from '../engine/videoCompositor';
import {
  loadSavedVideoProjectById,
  saveVideoCrashCheckpointSync,
  saveVideoProject,
} from '../utils/videoStorage';
import { setPendingDirectPhoto } from '../platform/media';
import { webVideoEngine } from '../platform/video.web';
import { HorizonLogo } from '../components/Branding/HorizonLogo';
import {
  TRACK_ORIGIN_OFFSET_PX,
  ThreeTrackTimeline,
  TimelineSelection,
} from '../components/Video/ThreeTrackTimeline';
import { VideoExportModal } from '../components/Video/VideoExportModal';
import { SocialPreviewModal } from '../components/Modals/SocialPreviewModal';
import { VideoToolPanels, VideoToolTab } from '../components/Video/VideoToolPanels';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Download,
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  Smartphone,
  Film,
  Sparkles,
  Sliders,
  Type,
  Shapes,
  Music,
  Layers,
  Camera,
  X,
  Upload,
} from 'lucide-react';

interface VideoEditorPageProps {
  initialRatio?: AspectRatioType;
  projectId?: string | null;
}

const TOOL_TABS: { id: VideoToolTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'media', label: 'Add', icon: Film },
  { id: 'filters', label: 'Filters', icon: Sparkles },
  { id: 'adjust', label: 'Color', icon: Sliders },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'shapes', label: 'Shapes', icon: Shapes },
  { id: 'transitions', label: 'FX', icon: Layers },
  { id: 'audio', label: 'Audio', icon: Music },
];

function makeId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export const VideoEditorPage: React.FC<VideoEditorPageProps> = ({
  initialRatio = '9:16',
  projectId,
}) => {
  const navigate = useNavigate();

  const [history, setHistory] = useState(() =>
    createVideoHistory(
      createEmptyVideoProject(projectId || makeId('reel'), {
        title: 'Untitled Reel',
        aspectRatio: initialRatio,
        backgroundColor: '#090d16',
      })
    )
  );
  const project = history.present;
  const [hydrated, setHydrated] = useState(!projectId);

  const [objectUrls, setObjectUrls] = useState<Record<string, string>>({});
  const [thumbnails, setThumbnails] = useState<Record<string, string[]>>({});
  const [waveforms, setWaveforms] = useState<Record<string, number[]>>({});
  const [playheadUs, setPlayheadUs] = useState<TimeUs>(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [zoomPxPerSec, setZoomPxPerSec] = useState(72);
  const [activeTab, setActiveTab] = useState<VideoToolTab>('media');
  const [mobileSheetOpen, setMobileSheetOpen] = useState(false);
  const [selection, setSelection] = useState<TimelineSelection>(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [showSocialPreview, setShowSocialPreview] = useState(false);
  const [safeZoneVisible, setSafeZoneVisible] = useState(false);
  const [saveLabel, setSaveLabel] = useState<string>('Ready');
  const [toast, setToast] = useState<string | null>(null);

  // Refs for ZERO-re-render 60fps playback
  const nativeVideoRef = useRef<HTMLVideoElement>(null);
  const shaderCanvasRef = useRef<HTMLCanvasElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const playheadDomRef = useRef<HTMLDivElement>(null);
  const timecodeDomRef = useRef<HTMLSpanElement>(null);
  const quickMediaInputRef = useRef<HTMLInputElement>(null);

  const graderARef = useRef<HorizonWebGlFrameGrader | null>(null);
  const graderBRef = useRef<HorizonWebGlFrameGrader | null>(null);
  const mediaElCacheRef = useRef<Map<string, DrawableMediaSource>>(new Map());
  const audioElCacheRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const activeVideoAssetIdRef = useRef<string | null>(null);
  const lastNativeRenderKeyRef = useRef<string>('');
  const clockBaseWallRef = useRef(0);
  const clockBaseUsRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const zoomRef = useRef(zoomPxPerSec);
  zoomRef.current = zoomPxPerSec;
  const projectRef = useRef<VideoProjectState>(project);
  projectRef.current = project;
  const playheadRef = useRef<TimeUs>(playheadUs);
  playheadRef.current = playheadUs;

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2200);
  }, []);

  const dispatch = useCallback(
    (cmd: VideoCommand, opts?: { coalesceKey?: string; record?: boolean }) => {
      setHistory((prev) => dispatchVideoHistory(prev, cmd, opts));
    },
    []
  );

  // Push playhead position directly to DOM without triggering React reconciliation
  const updatePlayheadVisuals = useCallback((tUs: TimeUs) => {
    playheadRef.current = tUs;
    if (playheadDomRef.current) {
      const px = TRACK_ORIGIN_OFFSET_PX + (tUs / SEC_US) * zoomRef.current;
      playheadDomRef.current.style.transform = `translate3d(${px}px, 0, 0)`;
    }
    if (timecodeDomRef.current) {
      timecodeDomRef.current.textContent = formatTimeUs(tUs);
    }
  }, []);

  // Hydrate saved project by ID
  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    (async () => {
      const loaded = await loadSavedVideoProjectById(projectId);
      if (!alive) return;
      if (loaded) {
        setHistory(replaceVideoHistoryRoot(loaded));
        const urls: Record<string, string> = {};
        for (const asset of Object.values(loaded.assets)) {
          const url = await webVideoEngine.resolveAssetUrl(asset);
          if (url) urls[asset.id] = url;
        }
        if (alive) {
          setObjectUrls((prev) => ({ ...prev, ...urls }));
          if (loaded.timeline.main.length > 0) {
            setSelection({ track: 'main', id: loaded.timeline.main[0].id });
          }
          for (const asset of Object.values(loaded.assets)) {
            const url = urls[asset.id];
            if (!url) continue;
            if (asset.kind === 'video') {
              void webVideoEngine
                .extractThumbnails(url, 4, 48, () => isPlayingRef.current)
                .then((t) => {
                  if (alive && t.length > 0) setThumbnails((p) => ({ ...p, [asset.id]: t }));
                });
            } else if (asset.kind === 'image') {
              setThumbnails((p) => ({ ...p, [asset.id]: [url] }));
            } else if (asset.kind === 'audio') {
              void webVideoEngine.extractWaveformPeaks(url, 80).then((w) => {
                if (alive && w.length > 0) setWaveforms((p) => ({ ...p, [asset.id]: w }));
              });
            }
          }
        }
      }
      setHydrated(true);
    })();
    return () => {
      alive = false;
    };
  }, [projectId]);

  // Debounced IndexedDB autosave (metadata only)
  useEffect(() => {
    if (!hydrated) return;
    const hasContent =
      project.timeline.main.length > 0 ||
      project.timeline.overlays.length > 0 ||
      project.timeline.audio.length > 0;
    if (!hasContent) return;

    setSaveLabel('Saving...');
    const timer = window.setTimeout(async () => {
      await saveVideoProject(project);
      setSaveLabel('Saved');
    }, 600);
    return () => window.clearTimeout(timer);
  }, [project, hydrated]);

  // Pause & sync crash checkpoint on background/tab-hide/unload
  useEffect(() => {
    const pauseAndCheckpoint = () => {
      setIsPlaying(false);
      nativeVideoRef.current?.pause();
      for (const el of mediaElCacheRef.current.values()) {
        if (typeof HTMLVideoElement !== 'undefined' && el instanceof HTMLVideoElement) {
          el.pause();
        }
      }
      for (const el of audioElCacheRef.current.values()) {
        el.pause();
      }
      saveVideoCrashCheckpointSync(projectRef.current);
    };
    const onVis = () => {
      if (document.visibilityState === 'hidden') pauseAndCheckpoint();
    };
    window.addEventListener('pagehide', pauseAndCheckpoint);
    window.addEventListener('beforeunload', pauseAndCheckpoint);
    document.addEventListener('visibilitychange', onVis);
    return () => {
      window.removeEventListener('pagehide', pauseAndCheckpoint);
      window.removeEventListener('beforeunload', pauseAndCheckpoint);
      document.removeEventListener('visibilitychange', onVis);
    };
  }, []);

  // WebGL2 grader lifecycle
  useEffect(() => {
    const isNarrow = typeof window !== 'undefined' && window.innerWidth < 768;
    const short = isNarrow ? 360 : 540;
    graderARef.current = new HorizonWebGlFrameGrader(short, Math.round((short * 16) / 9));
    graderBRef.current = new HorizonWebGlFrameGrader(short, Math.round((short * 16) / 9));
    return () => {
      graderARef.current?.dispose();
      graderBRef.current?.dispose();
      for (const el of mediaElCacheRef.current.values()) {
        if (typeof HTMLVideoElement !== 'undefined' && el instanceof HTMLVideoElement) {
          el.pause();
          el.src = '';
        }
      }
      mediaElCacheRef.current.clear();
      for (const el of audioElCacheRef.current.values()) {
        el.pause();
        el.src = '';
      }
      audioElCacheRef.current.clear();
    };
  }, []);

  // Keep secondary media cache populated for transitions & image clips
  useEffect(() => {
    for (const [assetId, url] of Object.entries(objectUrls)) {
      const asset = project.assets[assetId];
      if (!asset) continue;
      if (asset.kind === 'video' && !mediaElCacheRef.current.has(assetId)) {
        const v = document.createElement('video');
        v.playsInline = true;
        v.muted = true; // secondary/transition cache never plays audio
        v.preload = 'metadata';
        v.src = url;
        mediaElCacheRef.current.set(assetId, v);
      } else if (asset.kind === 'image' && !mediaElCacheRef.current.has(assetId)) {
        const img = new Image();
        img.src = url;
        mediaElCacheRef.current.set(assetId, img);
      } else if (asset.kind === 'audio' && !audioElCacheRef.current.has(assetId)) {
        const a = new Audio(url);
        a.preload = 'auto';
        audioElCacheRef.current.set(assetId, a);
      }
    }
  }, [objectUrls, project.assets]);

  // Adaptive preview buffer dimensions (lightweight on mobile GPUs, crisp on desktop)
  const previewDims = useMemo(() => {
    const base = ASPECT_RATIOS[project.aspectRatio] || ASPECT_RATIOS['9:16'];
    const shortTarget = typeof window !== 'undefined' && window.innerWidth < 768 ? 420 : 540;
    const scale = shortTarget / Math.min(base.width, base.height);
    return {
      width: Math.max(2, Math.round((base.width * scale) / 2) * 2),
      height: Math.max(2, Math.round((base.height * scale) / 2) * 2),
    };
  }, [project.aspectRatio]);

  // Sync external audio tracks without triggering React state updates
  const syncAudioAt = useCallback((tUs: TimeUs, playingNow: boolean) => {
    const p = projectRef.current;
    const activeAudioIds = new Set<string>();
    const hasVoiceActive = p.timeline.audio.some(
      (c) =>
        c.role === 'voiceover' &&
        tUs >= c.timelineStartUs &&
        tUs <= c.timelineStartUs + getAudioTimelineDurationUs(c)
    );
    for (const clip of p.timeline.audio) {
      const el = audioElCacheRef.current.get(clip.assetId);
      if (!el) continue;
      const dur = getAudioTimelineDurationUs(clip);
      const inRange = tUs >= clip.timelineStartUs && tUs < clip.timelineStartUs + dur;
      if (playingNow && inRange) {
        activeAudioIds.add(clip.assetId);
        const duckFactor = clip.duckUnderVoice && clip.role === 'music' && hasVoiceActive ? 0.32 : 1;
        el.muted = isMutedRef.current;
        el.volume = Math.min(1, Math.max(0, clip.volume * duckFactor * (p.timeline.masterGain ?? 1)));
        const targetSec = usToSec(clip.sourceInUs + (tUs - clip.timelineStartUs));
        if (Math.abs(el.currentTime - targetSec) > 0.25) {
          try {
            el.currentTime = targetSec;
          } catch {
            // Ignore transient seek
          }
        }
        if (el.paused) void el.play().catch(() => undefined);
      }
    }
    for (const [id, el] of audioElCacheRef.current.entries()) {
      if (!activeAudioIds.has(id) && !el.paused) el.pause();
    }
  }, []);

  /**
   * High-performance hybrid frame renderer:
   * - Native <video> hardware plane runs with ZERO texImage2D / readback lag when playing a standard clip
   *   (supports Brightness/Exposure/Contrast/Saturation/Hue/Sepia/Grayscale via GPU CSS filter!).
   * - WebGL2 uber-shader engages automatically only for LUTs, Chroma Key, Warmth, Shadows/Highlights,
   *   Vibrance, Grain, Vignette, or Transitions, skipping duplicate uploads on identical timestamps.
   */
  const renderStageAt = useCallback(
    (tUs: TimeUs, playingNow: boolean, forceUpload: boolean = false) => {
      const p = projectRef.current;
      const w = previewDims.width;
      const h = previewDims.height;
      const shaderCanvas = shaderCanvasRef.current;
      const overlayCanvas = overlayCanvasRef.current;
      const nativeVid = nativeVideoRef.current;
      if (!shaderCanvas || !overlayCanvas || !nativeVid) return;

      if (shaderCanvas.width !== w || shaderCanvas.height !== h) {
        shaderCanvas.width = w;
        shaderCanvas.height = h;
      }
      if (overlayCanvas.width !== w || overlayCanvas.height !== h) {
        overlayCanvas.width = w;
        overlayCanvas.height = h;
      }

      const ovCtx = overlayCanvas.getContext('2d');
      if (ovCtx) {
        ovCtx.clearRect(0, 0, w, h);
        drawTimedOverlays(ovCtx, w, h, p.timeline.overlays, tUs);
      }

      const active = findActiveSegmentAt(p.timeline.main, tUs);
      if (!active) {
        nativeVid.style.opacity = '0';
        nativeVid.pause();
        shaderCanvas.style.opacity = '0';
        return;
      }

      const seg = active.segment;
      const useShader = Boolean(active.transition) || needsWebGlShader(seg.adjustments);
      const isNativeVideoClip = seg.kind === 'video' && !useShader;

      if (isNativeVideoClip) {
        const url = objectUrls[seg.assetId];
        if (url && activeVideoAssetIdRef.current !== seg.assetId) {
          activeVideoAssetIdRef.current = seg.assetId;
          nativeVid.src = url;
        }
        nativeVid.style.objectFit = seg.fit === 'contain' ? 'contain' : 'cover';
        nativeVid.style.transform = seg.flipH ? 'scaleX(-1)' : 'none';
        nativeVid.style.filter = getVideoPreviewCssFilter(seg.adjustments);
        nativeVid.style.opacity = '1';
        shaderCanvas.style.opacity = '0';

        nativeVid.muted = isMutedRef.current || seg.muted || seg.volume <= 0;
        nativeVid.volume = Math.min(1, Math.max(0, seg.volume * (p.timeline.masterGain ?? 1)));
        nativeVid.playbackRate = Math.min(4, Math.max(0.25, seg.speed || 1));

        const targetSec = usToSec(active.sourceTimeUs);
        if (!playingNow) {
          if (!nativeVid.paused) nativeVid.pause();
          if (nativeVid.readyState >= 1 && Math.abs(nativeVid.currentTime - targetSec) > 0.03) {
            try {
              nativeVid.currentTime = Math.min(Math.max(0, (nativeVid.duration || targetSec) - 0.01), targetSec);
            } catch {
              // Ignore seek before ready
            }
          }
        } else {
          // Only jump on clip boundary / large drift — NEVER fight hardware decode mid-clip!
          if (nativeVid.readyState >= 1 && Math.abs(nativeVid.currentTime - targetSec) > 0.35) {
            try {
              nativeVid.currentTime = Math.min(Math.max(0, (nativeVid.duration || targetSec) - 0.01), targetSec);
            } catch {
              // Ignore
            }
          }
          if (nativeVid.paused) {
            void nativeVid.play().catch(() => undefined);
          }
        }
        return;
      }

      // Shader / Image / Transition path
      nativeVid.style.opacity = '0';
      shaderCanvas.style.opacity = '1';
      if (seg.kind === 'video') {
        const url = objectUrls[seg.assetId];
        if (url && activeVideoAssetIdRef.current !== seg.assetId) {
          activeVideoAssetIdRef.current = seg.assetId;
          nativeVid.src = url;
        }
        nativeVid.muted = isMutedRef.current || seg.muted || seg.volume <= 0;
        nativeVid.volume = Math.min(1, Math.max(0, seg.volume * (p.timeline.masterGain ?? 1)));
        nativeVid.playbackRate = Math.min(4, Math.max(0.25, seg.speed || 1));
        if (playingNow && nativeVid.paused) {
          void nativeVid.play().catch(() => undefined);
        } else if (!playingNow && !nativeVid.paused) {
          nativeVid.pause();
        }
        if (!playingNow && nativeVid.readyState >= 1) {
          const targetSec = usToSec(active.sourceTimeUs);
          if (Math.abs(nativeVid.currentTime - targetSec) > 0.03) {
            try {
              nativeVid.currentTime = Math.min(Math.max(0, (nativeVid.duration || targetSec) - 0.01), targetSec);
            } catch {
              // Ignore
            }
          }
        }
      } else {
        if (!nativeVid.paused) nativeVid.pause();
      }

      const srcA: DrawableMediaSource | undefined =
        seg.kind === 'video' ? nativeVid : mediaElCacheRef.current.get(seg.assetId);
      if (!srcA || !graderARef.current || !graderBRef.current) return;

      // Avoid uploading identical decoded video frame repeatedly
      const renderKey =
        seg.kind === 'video'
          ? `${seg.id}:${nativeVid.currentTime.toFixed(3)}:${active.transition?.progress.toFixed(3) ?? ''}`
          : `${seg.id}:${active.transition?.progress.toFixed(3) ?? 's'}`;
      if (playingNow && !forceUpload && renderKey === lastNativeRenderKeyRef.current) {
        return;
      }
      lastNativeRenderKeyRef.current = renderKey;

      const sCtx = shaderCanvas.getContext('2d');
      if (!sCtx) return;
      sCtx.fillStyle = p.backgroundColor || '#090d16';
      sCtx.fillRect(0, 0, w, h);

      const frameA = graderARef.current.render(srcA, w, h, seg.adjustments, {
        fit: seg.fit,
        flipH: seg.flipH,
        bgColor: p.backgroundColor,
        frameIndex: Math.round((tUs * 30) / SEC_US),
      });

      if (active.transition) {
        const nextSeg = active.transition.nextSegment;
        const srcB = mediaElCacheRef.current.get(nextSeg.assetId);
        if (srcB) {
          if (typeof HTMLVideoElement !== 'undefined' && srcB instanceof HTMLVideoElement) {
            const targetB = usToSec(active.transition.nextSourceTimeUs);
            if (Math.abs(srcB.currentTime - targetB) > 0.14) {
              try {
                srcB.currentTime = targetB;
              } catch {
                // Ignore
              }
            }
          }
          const frameB = graderBRef.current.render(srcB, w, h, nextSeg.adjustments, {
            fit: nextSeg.fit,
            flipH: nextSeg.flipH,
            bgColor: p.backgroundColor,
            frameIndex: Math.round((tUs * 30) / SEC_US),
          });
          drawTransitionFrame(
            sCtx,
            w,
            h,
            frameA,
            frameB,
            active.transition.presetId,
            active.transition.progress
          );
        } else {
          sCtx.drawImage(frameA, 0, 0, w, h);
        }
      } else {
        sCtx.drawImage(frameA, 0, 0, w, h);
      }
    },
    [objectUrls, previewDims]
  );

  // Zero-React-re-render 60fps playback loop
  useEffect(() => {
    if (!isPlaying) {
      nativeVideoRef.current?.pause();
      syncAudioAt(playheadRef.current, false);
      renderStageAt(playheadRef.current, false, true);
      updatePlayheadVisuals(playheadRef.current);
      return;
    }

    let raf = 0;
    const tick = () => {
      const p = projectRef.current;
      const maxDur = p.timeline.durationUs;
      let nextUs = clockBaseUsRef.current + Math.round((performance.now() - clockBaseWallRef.current) * 1000);

      // Let hardware <video> element lead the clock on single active video clips!
      const curActive = findActiveSegmentAt(p.timeline.main, Math.min(nextUs, Math.max(0, maxDur - 1)));
      const nativeVid = nativeVideoRef.current;
      if (
        curActive &&
        curActive.segment.kind === 'video' &&
        !curActive.transition &&
        nativeVid &&
        activeVideoAssetIdRef.current === curActive.segment.assetId &&
        !nativeVid.paused &&
        nativeVid.readyState >= 2
      ) {
        const speed = Math.min(4, Math.max(0.25, curActive.segment.speed || 1));
        const clipEndUs = curActive.segment.timelineStartUs + getSegmentTimelineDurationUs(curActive.segment);
        const videoLocalSec = nativeVid.currentTime - usToSec(curActive.segment.sourceInUs);
        const derivedUs = curActive.segment.timelineStartUs + Math.round(Math.max(0, videoLocalSec) * (SEC_US / speed));
        if (derivedUs < clipEndUs - 40_000) {
          nextUs = derivedUs;
          clockBaseUsRef.current = nextUs;
          clockBaseWallRef.current = performance.now();
        }
      }

      if (nextUs >= maxDur) {
        updatePlayheadVisuals(0);
        setPlayheadUs(0);
        setIsPlaying(false);
        return;
      }

      updatePlayheadVisuals(nextUs);
      syncAudioAt(nextUs, true);
      renderStageAt(nextUs, true);
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isPlaying, renderStageAt, syncAudioAt, updatePlayheadVisuals]);

  // Re-render paused frame whenever project edits / playhead seeks / LUT finishes loading
  useEffect(() => {
    if (!isPlaying) {
      const active = findActiveSegmentAt(project.timeline.main, playheadUs);
      if (active?.segment.adjustments.activeLutId) {
        graderARef.current?.ensureLutLoaded(active.segment.adjustments.activeLutId, () => {
          renderStageAt(playheadRef.current, false, true);
        });
      }
      renderStageAt(playheadUs, false, true);
      updatePlayheadVisuals(playheadUs);
    }
  }, [project, playheadUs, isPlaying, renderStageAt, updatePlayheadVisuals]);

  const handleTogglePlay = useCallback(() => {
    if (projectRef.current.timeline.durationUs <= 0) return;
    setIsPlaying((prev) => {
      if (!prev) {
        const startAt =
          playheadRef.current >= projectRef.current.timeline.durationUs ? 0 : playheadRef.current;
        clockBaseUsRef.current = startAt;
        clockBaseWallRef.current = performance.now();
        playheadRef.current = startAt;
        return true;
      }
      setPlayheadUs(playheadRef.current);
      return false;
    });
  }, []);

  const handleSplit = useCallback(() => {
    const newId = makeId('clip');
    const targetClipId = selection?.track === 'main' ? selection.id : undefined;
    dispatch({ type: 'SPLIT_MAIN_CLIP', atUs: playheadRef.current, newClipId: newId, clipId: targetClipId });
    setSelection({ track: 'main', id: newId });
    showToast('Split clip');
  }, [dispatch, selection, showToast]);

  const handleDelete = useCallback(() => {
    if (!selection) return;
    if (selection.track === 'main') dispatch({ type: 'REMOVE_MAIN_CLIP', clipId: selection.id });
    else if (selection.track === 'overlay') dispatch({ type: 'REMOVE_OVERLAY', overlayId: selection.id });
    else dispatch({ type: 'REMOVE_AUDIO_CLIP', clipId: selection.id });
    setSelection(null);
  }, [dispatch, selection]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        setHistory((h) => (e.shiftKey ? redoVideoHistory(h) : undoVideoHistory(h)));
      } else if (e.key.toLowerCase() === 's' && !e.metaKey && !e.ctrlKey) {
        handleSplit();
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selection) {
          e.preventDefault();
          handleDelete();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [handleTogglePlay, handleSplit, handleDelete, selection]);

  const handleImportMediaFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    let firstAddedId: string | null = null;
    for (const file of Array.from(files)) {
      const imported = await webVideoEngine.importMediaFile(file);
      if (!imported) continue;
      setObjectUrls((prev) => ({ ...prev, [imported.asset.id]: imported.objectUrl }));
      if (imported.asset.kind === 'audio') {
        const clipId = makeId('audclip');
        dispatch({ type: 'ADD_AUDIO_CLIP', asset: imported.asset, clipId, role: 'music', timelineStartUs: playheadRef.current });
        void webVideoEngine.extractWaveformPeaks(imported.objectUrl, 80).then((peaks) => {
          if (peaks.length > 0) setWaveforms((p) => ({ ...p, [imported.asset.id]: peaks }));
        });
      } else {
        const clipId = makeId('clip');
        if (!firstAddedId) firstAddedId = clipId;
        dispatch({ type: 'ADD_MAIN_CLIP', asset: imported.asset, clipId });
        if (imported.asset.kind === 'video') {
          void webVideoEngine
            .extractThumbnails(imported.objectUrl, 4, 48, () => isPlayingRef.current)
            .then((t) => {
              if (t.length > 0) setThumbnails((p) => ({ ...p, [imported.asset.id]: t }));
            });
        } else {
          setThumbnails((p) => ({ ...p, [imported.asset.id]: [imported.objectUrl] }));
        }
      }
    }
    if (firstAddedId) {
      setSelection({ track: 'main', id: firstAddedId });
      setMobileSheetOpen(false);
      showToast('Added clip');
    }
  };

  const handleImportAudioFile = async (file: File | null, role: AudioClipItem['role']) => {
    if (!file) return;
    const imported = await webVideoEngine.importMediaFile(file);
    if (!imported || imported.asset.kind !== 'audio') return;
    setObjectUrls((prev) => ({ ...prev, [imported.asset.id]: imported.objectUrl }));
    const clipId = makeId('audclip');
    dispatch({ type: 'ADD_AUDIO_CLIP', asset: imported.asset, clipId, role, timelineStartUs: playheadRef.current });
    setSelection({ track: 'audio', id: clipId });
    void webVideoEngine.extractWaveformPeaks(imported.objectUrl, 80).then((peaks) => {
      if (peaks.length > 0) setWaveforms((p) => ({ ...p, [imported.asset.id]: peaks }));
    });
    showToast(`Added ${role}`);
  };

  const handleAddTitleCard = async (label: string, bgColor: string, textColor: string) => {
    const base = ASPECT_RATIOS[project.aspectRatio] || ASPECT_RATIOS['9:16'];
    const created = await webVideoEngine.createTitleCardAsset({
      label,
      bgColor,
      textColor,
      width: Math.round(base.width * 0.75),
      height: Math.round(base.height * 0.75),
    });
    if (!created) return;
    setObjectUrls((prev) => ({ ...prev, [created.asset.id]: created.objectUrl }));
    setThumbnails((prev) => ({ ...prev, [created.asset.id]: [created.objectUrl] }));
    const clipId = makeId('clip');
    dispatch({ type: 'ADD_MAIN_CLIP', asset: created.asset, clipId });
    setSelection({ track: 'main', id: clipId });
    showToast('Added 3s Title Card');
  };

  const handleGrabFrameToPhoto = async () => {
    if (project.timeline.main.length === 0) return;
    const still = await webVideoEngine.extractStillFrame(project, playheadRef.current, objectUrls, 1600);
    if (!still) {
      showToast('Could not capture frame');
      return;
    }
    setPendingDirectPhoto(still);
    navigate(`/editor?slides=0&bg=${encodeURIComponent(project.backgroundColor)}`);
  };

  const selectedMain =
    selection?.track === 'main'
      ? project.timeline.main.find((s) => s.id === selection.id) || null
      : null;
  const selectedOverlay =
    selection?.track === 'overlay'
      ? project.timeline.overlays.find((o) => o.id === selection.id) || null
      : null;
  const selectedAudio =
    selection?.track === 'audio'
      ? project.timeline.audio.find((a) => a.id === selection.id) || null
      : null;

  const handleStageOverlayDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!selectedOverlay || !overlayCanvasRef.current) return;
    e.stopPropagation();
    const rect = overlayCanvasRef.current.getBoundingClientRect();
    const startX = e.clientX;
    const startY = e.clientY;
    const origX = selectedOverlay.layer.x;
    const origY = selectedOverlay.layer.y;

    const onMove = (mv: PointerEvent) => {
      const nx = Math.min(0.95, Math.max(0.05, origX + (mv.clientX - startX) / Math.max(1, rect.width)));
      const ny = Math.min(0.95, Math.max(0.05, origY + (mv.clientY - startY) / Math.max(1, rect.height)));
      dispatch(
        { type: 'UPDATE_OVERLAY', overlayId: selectedOverlay.id, patch: {}, layerPatch: { x: nx, y: ny } },
        { coalesceKey: `drag-ov:${selectedOverlay.id}` }
      );
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      setHistory((h) => clearHistoryCoalesce(h));
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  };

  const toolPanelsProps = {
    activeTab,
    project,
    selectedMain,
    selectedOverlay,
    selectedAudio,
    onImportMediaFiles: handleImportMediaFiles,
    onImportAudioFile: handleImportAudioFile,
    onAddTitleCard: handleAddTitleCard,
    onAdjustChange: (patch: Partial<PhotoAdjustments>, coalesceKey?: string) => {
      if (!selectedMain) return;
      dispatch({ type: 'SET_CLIP_ADJUSTMENTS', clipId: selectedMain.id, patch }, { coalesceKey });
    },
    onResetAdjust: () => {
      if (!selectedMain) return;
      dispatch({ type: 'RESET_CLIP_ADJUSTMENTS', clipId: selectedMain.id });
    },
    onApplyAdjustAll: () => {
      if (!selectedMain) return;
      dispatch({ type: 'APPLY_ADJUSTMENTS_TO_ALL', adjustments: selectedMain.adjustments });
      showToast('Applied look to all clips');
    },
    onSpeedChange: (speed: number) => {
      if (!selectedMain) return;
      dispatch({ type: 'SET_CLIP_SPEED', clipId: selectedMain.id, speed });
    },
    onFlipH: () => {
      if (!selectedMain) return;
      dispatch({ type: 'SET_CLIP_FLIP_H', clipId: selectedMain.id, flipH: !selectedMain.flipH });
    },
    onClipVolumeChange: (volume: number) => {
      if (!selectedMain) return;
      dispatch({ type: 'SET_CLIP_VOLUME', clipId: selectedMain.id, volume }, { coalesceKey: `vol:${selectedMain.id}` });
    },
    onSetTransition: (presetId: TransitionId, durationMs: number) => {
      if (!selectedMain) return;
      dispatch({
        type: 'SET_CLIP_TRANSITION',
        clipId: selectedMain.id,
        transition: presetId === 'cut' ? undefined : { presetId, durationUs: durationMs * 1000 },
      });
    },
    onAddTextOverlay: (text: string, fontFamily: string, color: string, bg: string) => {
      const ovId = makeId('ov');
      const dur = Math.max(2_500_000, Math.min(4_000_000, project.timeline.durationUs || 3_000_000));
      const textLayer: TextLayer = {
        id: makeId('txt'),
        type: 'text',
        name: text.slice(0, 18),
        x: 0.5,
        y: 0.5,
        width: 0.78,
        height: 0.2,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        zIndex: project.timeline.overlays.length + 1,
        text,
        fontFamily,
        fontSize: 54,
        fontWeight: '800',
        fontStyle: 'normal',
        textDecoration: 'none',
        color,
        textAlign: 'center',
        letterSpacing: 0,
        lineHeight: 1.15,
        backgroundColor: bg,
        backgroundPadding: 18,
        borderRadius: 16,
        shadowBlur: 10,
        shadowColor: 'rgba(0,0,0,0.45)',
      };
      dispatch({
        type: 'ADD_OVERLAY',
        item: {
          id: ovId,
          startUs: playheadRef.current,
          endUs: playheadRef.current + dur,
          layer: textLayer,
          enterAnim: 'pop-scale',
          exitAnim: 'fade',
        },
      });
      setSelection({ track: 'overlay', id: ovId });
      showToast('Added text');
    },
    onUpdateOverlayLayer: (patch: Partial<TextLayer | ShapeLayer>, coalesceKey?: string) => {
      if (!selectedOverlay) return;
      dispatch({ type: 'UPDATE_OVERLAY', overlayId: selectedOverlay.id, patch: {}, layerPatch: patch }, { coalesceKey });
    },
    onUpdateOverlayAnim: (enterAnim: TextAnimId, exitAnim: TextAnimId) => {
      if (!selectedOverlay) return;
      dispatch({ type: 'UPDATE_OVERLAY', overlayId: selectedOverlay.id, patch: { enterAnim, exitAnim } });
    },
    onAddShapeOverlay: (kind: ShapeKind, preset?: Partial<ShapeLayer>) => {
      const ovId = makeId('ov');
      const dur = Math.max(2_500_000, Math.min(4_000_000, project.timeline.durationUs || 3_000_000));
      const shapeLayer: ShapeLayer = {
        id: makeId('shp'),
        type: 'shape',
        name: kind.charAt(0).toUpperCase() + kind.slice(1),
        x: 0.5,
        y: 0.5,
        width: 0.24,
        height: 0.24,
        rotation: 0,
        opacity: 1,
        locked: false,
        visible: true,
        zIndex: project.timeline.overlays.length + 1,
        shapeKind: kind,
        fill: preset?.fill || '#f47ca4',
        stroke: preset?.stroke || 'transparent',
        strokeWidth: preset?.strokeWidth || 0,
        strokeStyle: preset?.strokeStyle || 'solid',
        borderRadius: preset?.borderRadius || 16,
      };
      dispatch({
        type: 'ADD_OVERLAY',
        item: {
          id: ovId,
          startUs: playheadRef.current,
          endUs: playheadRef.current + dur,
          layer: shapeLayer,
          enterAnim: 'pop-scale',
          exitAnim: 'fade',
        },
      });
      setSelection({ track: 'overlay', id: ovId });
      showToast(`Added ${kind}`);
    },
    onUpdateAudioClip: (patch: Partial<AudioClipItem>, coalesceKey?: string) => {
      if (!selectedAudio) return;
      dispatch({ type: 'UPDATE_AUDIO_CLIP', clipId: selectedAudio.id, patch }, { coalesceKey });
    },
    onMasterGainChange: (gain: number) => {
      dispatch({ type: 'SET_MASTER_GAIN', gain }, { coalesceKey: 'master-gain' });
    },
    onGrabFrame: handleGrabFrameToPhoto,
    onGestureEnd: () => setHistory((h) => clearHistoryCoalesce(h)),
  };

  const accentBg = 'bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8] hover:opacity-95 shadow-morfy-rose';
  const accentText = 'text-[#f47ca4]';
  const overlayVisibleNow =
    selectedOverlay && playheadUs >= selectedOverlay.startUs && playheadUs <= selectedOverlay.endUs;

  return (
    <div className="h-app-dvh w-screen overflow-hidden flex flex-col font-sans bg-[#faf8fb] dark:bg-[#0e0b16] text-[#1f1e24] dark:text-[#f6f3fa]">
      {/* Hidden quick picker for empty stage & toolbar Add */}
      <input
        ref={quickMediaInputRef}
        type="file"
        multiple
        accept="video/*,image/*"
        className="hidden"
        onChange={(e) => {
          void handleImportMediaFiles(e.target.files);
          e.target.value = '';
        }}
      />

      {/* Top Studio Header */}
      <header className="h-11 sm:h-14 px-2 sm:px-4 border-b flex items-center justify-between gap-1.5 sm:gap-2 shrink-0 bg-white/90 dark:bg-[#171324]/95 backdrop-blur-xl border-[#ece8f1] dark:border-[#2a233d]">
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Back to Home"
            className="p-2 rounded-full hover:bg-[#fdeaf1] dark:hover:bg-[#341a2b] text-[#5c5868] dark:text-[#c9c3d8] shrink-0 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <HorizonLogo size="sm" className="hidden sm:block shrink-0" />
          <input
            type="text"
            aria-label="Project title"
            value={project.title}
            onChange={(e) => dispatch({ type: 'SET_TITLE', title: e.target.value }, { coalesceKey: 'title' })}
            onBlur={() => setHistory((h) => clearHistoryCoalesce(h))}
            className="bg-transparent text-xs sm:text-sm font-extrabold text-[#1f1e24] dark:text-white border border-transparent hover:border-[#ece8f1] dark:hover:border-[#2a233d] focus:border-[#f47ca4] rounded-xl px-1.5 py-1 focus:outline-none min-w-0 w-20 sm:w-44 truncate"
          />
          <span className="hidden lg:inline text-[10px] font-medium text-[#9895a3] dark:text-[#7f7792] whitespace-nowrap">
            {saveLabel}
          </span>
        </div>

        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setHistory((h) => undoVideoHistory(h))}
            disabled={history.past.length === 0}
            aria-label="Undo"
            title="Undo (Cmd/Ctrl+Z)"
            className="p-2 rounded-full hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] text-[#5c5868] dark:text-[#c9c3d8] disabled:opacity-30"
          >
            <Undo2 className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setHistory((h) => redoVideoHistory(h))}
            disabled={history.future.length === 0}
            aria-label="Redo"
            title="Redo (Cmd/Ctrl+Shift+Z)"
            className="p-2 rounded-full hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] text-[#5c5868] dark:text-[#c9c3d8] disabled:opacity-30"
          >
            <Redo2 className="w-4 h-4" />
          </button>

          <select
            aria-label="Aspect Ratio"
            value={project.aspectRatio}
            onChange={(e) => dispatch({ type: 'SET_ASPECT_RATIO', aspectRatio: e.target.value as AspectRatioType })}
            className="px-2 sm:px-2.5 py-1.5 rounded-full bg-[#f5f2f8] dark:bg-[#1f1930] border border-[#ece8f1] dark:border-[#2a233d] text-[11px] font-bold text-[#1f1e24] dark:text-[#f6f3fa]"
          >
            {(Object.keys(ASPECT_RATIOS) as AspectRatioType[]).map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <select
            aria-label="Frames per second"
            value={project.timeline.fps}
            onChange={(e) => dispatch({ type: 'SET_FPS', fps: Number(e.target.value) as VideoFps })}
            className="hidden sm:block px-2.5 py-1.5 rounded-full bg-[#f5f2f8] dark:bg-[#1f1930] border border-[#ece8f1] dark:border-[#2a233d] text-[11px] font-bold text-[#1f1e24] dark:text-[#f6f3fa]"
          >
            <option value={24}>24 fps</option>
            <option value={30}>30 fps</option>
            <option value={60}>60 fps</option>
          </select>

          <button
            type="button"
            onClick={handleGrabFrameToPhoto}
            disabled={project.timeline.main.length === 0}
            title="Grab current frame into Photo Editor"
            className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#1f1930] hover:border-[#f47ca4]/50 text-xs font-bold text-[#5c5868] dark:text-[#c9c3d8] disabled:opacity-35"
          >
            <Camera className="w-3.5 h-3.5 text-[#b8a6f8]" />
            <span>Frame</span>
          </button>

          <button
            type="button"
            data-action="open-video-social-preview"
            disabled={project.timeline.main.length === 0}
            onClick={() => {
              setIsPlaying(false);
              setShowSocialPreview(true);
            }}
            title="Preview on Instagram Reels, TikTok, YouTube & X"
            aria-label="Social Media Preview"
            className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full border border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#1f1930] hover:border-[#f47ca4]/50 text-xs font-bold text-[#5c5868] dark:text-[#c9c3d8] disabled:opacity-35 shrink-0"
          >
            <Smartphone className="w-3.5 h-3.5 text-[#f47ca4]" />
            <span className="hidden sm:inline">Preview</span>
          </button>

          <button
            type="button"
            data-action="open-video-export"
            disabled={project.timeline.main.length === 0}
            onClick={() => {
              setIsPlaying(false);
              setShowExportModal(true);
            }}
            className={`inline-flex items-center gap-1.5 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full text-white font-bold text-xs shadow-lg disabled:opacity-40 transition-all ${accentBg}`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Main Studio Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden relative">
        {/* Desktop Icon Rail */}
        <nav
          aria-label="Video editing tools"
          className="hidden md:flex w-[74px] shrink-0 border-r flex-col items-center py-3 gap-1.5 bg-white dark:bg-[#141020] border-[#ece8f1] dark:border-[#2a233d]"
        >
          {TOOL_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                data-video-tab={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`w-14 py-2 rounded-2xl flex flex-col items-center gap-1 text-[10px] font-bold transition-colors ${
                  active
                    ? 'bg-[#fdeaf1] dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3]'
                    : 'text-[#777382] dark:text-[#a69fb8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] hover:text-[#1f1e24] dark:hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Desktop Side Panel */}
        <aside className="hidden md:block w-[296px] shrink-0 border-r overflow-y-auto bg-white/80 dark:bg-[#171324] border-[#ece8f1] dark:border-[#2a233d]">
          <VideoToolPanels {...toolPanelsProps} />
        </aside>

        {/* Live Hybrid Preview Stage */}
        <main className="flex-1 flex flex-col items-center justify-center px-1 pt-1 pb-0.5 sm:p-5 min-w-0 min-h-0 relative bg-[radial-gradient(ellipse_at_center,rgba(244,124,164,0.12),rgba(250,248,251,1))] dark:bg-[radial-gradient(ellipse_at_center,rgba(184,166,248,0.10),rgba(14,11,22,1))]">
          <div className="flex-1 w-full flex items-center justify-center min-h-[160px] relative">
            <div
              className="relative max-h-full max-w-full shadow-morfy rounded-2xl sm:rounded-3xl overflow-hidden border border-[#ece8f1] dark:border-[#2a233d]"
              style={{
                aspectRatio: `${previewDims.width} / ${previewDims.height}`,
                height: '100%',
                maxHeight: '100%',
                width: 'auto',
                background: project.backgroundColor,
              }}
            >
              {/* Layer 1: Zero-copy native hardware <video> display plane */}
              <video
                ref={nativeVideoRef}
                playsInline
                preload="auto"
                className="w-full h-full block absolute inset-0 bg-black"
                style={{ opacity: 0 }}
              />

              {/* Layer 2: WebGL2 LUT/Chroma/Transition canvas (shown only when needed) */}
              <canvas
                ref={shaderCanvasRef}
                data-video-stage
                width={previewDims.width}
                height={previewDims.height}
                className="w-full h-full block absolute inset-0 pointer-events-none"
                style={{ opacity: 0 }}
              />

              {/* Layer 3: Crisp transparent overlay canvas (Text + 14 Shapes) */}
              <canvas
                ref={overlayCanvasRef}
                width={previewDims.width}
                height={previewDims.height}
                className="w-full h-full block absolute inset-0 pointer-events-none"
              />

              {/* Friendly Non-Intimidating Empty Launcher */}
              {project.timeline.main.length === 0 && (
                <div className="absolute inset-0 flex flex-col items-center justify-center p-4 text-center gap-3 bg-gradient-to-br from-[#fdeaf1]/95 via-[#efeafe]/95 to-[#e8f3ff]/95 dark:from-[#1f1328]/95 dark:via-[#171324]/95 dark:to-[#132033]/95 backdrop-blur-sm">
                  <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-white/80 dark:bg-white/10 shadow-sm">
                    <Film className={`w-6 h-6 ${accentText}`} />
                  </div>
                  <div>
                    <p className="text-sm font-extrabold text-[#1f1e24] dark:text-white">Easy Video Editing</p>
                    <p className="text-[11px] text-[#5c5868] dark:text-[#c9c3d8] mt-0.5 max-w-[210px]">
                      Pick a clip from your phone or computer — edit simply, no experience needed.
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 w-full max-w-[200px]">
                    <button
                      type="button"
                      onClick={() => quickMediaInputRef.current?.click()}
                      className={`w-full py-2.5 rounded-full text-xs font-bold text-white shadow flex items-center justify-center gap-1.5 ${accentBg}`}
                    >
                      <Upload className="w-3.5 h-3.5" />
                      Add Video or Photo
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAddTitleCard('HORIZON REEL', '#f47ca4', '#ffffff')}
                      className="w-full py-2 rounded-full text-[11px] font-bold text-[#1f1e24] dark:text-[#f6f3fa] bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 border border-[#ece8f1] dark:border-white/15"
                    >
                      Try with a Title Card
                    </button>
                  </div>
                  <p className="text-[9px] text-[#777382] dark:text-[#a69fb8]">No watermark · Undo anytime · Local only</p>
                </div>
              )}

              {/* Reel Safe Zone Overlay */}
              {safeZoneVisible && (
                <div className="absolute inset-x-[12%] top-[10%] bottom-[22%] border border-dashed border-white/60 rounded-lg pointer-events-none">
                  <span className="text-[9px] font-mono text-white/90 px-1.5 py-0.5 bg-black/50 rounded-br">
                    Reels Safe Zone
                  </span>
                </div>
              )}

              {/* Interactive Drag Handle for Selected Visible Overlay */}
              {overlayVisibleNow && selectedOverlay && (
                <div
                  onPointerDown={handleStageOverlayDrag}
                  title="Drag to reposition overlay"
                  style={{
                    left: `${selectedOverlay.layer.x * 100}%`,
                    top: `${selectedOverlay.layer.y * 100}%`,
                  }}
                  className="absolute -translate-x-1/2 -translate-y-1/2 w-24 h-12 rounded-xl border-2 border-dashed cursor-move touch-none border-[#b8a6f8] bg-white/10"
                />
              )}
            </div>
          </div>

          {/* Transport Bar */}
          <div className="w-full max-w-lg flex items-center justify-between gap-2 py-1.5 sm:pt-3 sm:pb-0 px-1.5 sm:px-1 shrink-0">
            <div className="flex items-center gap-1 text-[11px] font-mono text-[#777382] dark:text-[#a69fb8] min-w-[92px]">
              <span ref={timecodeDomRef} className="font-bold text-[#e05688] dark:text-[#f9a6c3]">{formatTimeUs(playheadUs)}</span>
              <span className="opacity-50">/</span>
              <span>{formatTimeUs(project.timeline.durationUs)}</span>
            </div>

            <div className="flex items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setPlayheadUs(0);
                  updatePlayheadVisuals(0);
                }}
                aria-label="Jump to start"
                className="p-1.5 sm:p-2 rounded-full hover:bg-[#fdeaf1] dark:hover:bg-[#341a2b] text-[#5c5868] dark:text-[#c9c3d8]"
              >
                <SkipBack className="w-4 h-4" />
              </button>
              <button
                type="button"
                data-action="video-play-toggle"
                onClick={handleTogglePlay}
                disabled={project.timeline.durationUs <= 0}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className={`w-9 h-9 sm:w-11 sm:h-11 rounded-full text-white flex items-center justify-center shadow-lg disabled:opacity-40 transition-transform active:scale-95 ${accentBg}`}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsPlaying(false);
                  setPlayheadUs(project.timeline.durationUs);
                  updatePlayheadVisuals(project.timeline.durationUs);
                }}
                aria-label="Jump to end"
                className="p-1.5 sm:p-2 rounded-full hover:bg-[#fdeaf1] dark:hover:bg-[#341a2b] text-[#5c5868] dark:text-[#c9c3d8]"
              >
                <SkipForward className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center gap-1 min-w-[70px] justify-end">
              <button
                type="button"
                onClick={() => setSafeZoneVisible((v) => !v)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold border transition-colors ${
                  safeZoneVisible
                    ? 'border-[#f47ca4] bg-[#fdeaf1] dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3]'
                    : 'border-[#ece8f1] dark:border-[#2a233d] text-[#777382] dark:text-[#a69fb8]'
                }`}
              >
                Safe
              </button>
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
                className="p-1.5 rounded-full hover:bg-[#fdeaf1] dark:hover:bg-[#341a2b] text-[#5c5868] dark:text-[#c9c3d8]"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-[#e05688]" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Mobile Drawer Sheet */}
          {mobileSheetOpen && (
            <div className="md:hidden absolute inset-x-0 bottom-0 z-30 max-h-[52dvh] overflow-y-auto rounded-t-[1.75rem] border-t border-[#ece8f1] dark:border-[#2a233d] bg-white/95 dark:bg-[#171324]/95 backdrop-blur-xl shadow-morfy">
              <div className="sticky top-0 z-10 flex items-center justify-between px-4 py-2.5 border-b border-[#ece8f1] dark:border-[#2a233d] bg-white dark:bg-[#171324]">
                <span className="text-xs font-extrabold uppercase tracking-wider text-[#1f1e24] dark:text-[#f6f3fa]">
                  {TOOL_TABS.find((t) => t.id === activeTab)?.label || activeTab}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSheetOpen(false)}
                  aria-label="Close panel"
                  className="p-1.5 rounded-full hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] text-[#777382] dark:text-[#a69fb8]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <VideoToolPanels {...toolPanelsProps} />
            </div>
          )}

          {/* Subtle non-blocking Toast (above transport bar, never covering top of video!) */}
          {toast && (
            <div className="absolute bottom-14 left-1/2 -translate-x-1/2 px-3.5 py-1.5 rounded-full bg-[#1f1e24]/90 dark:bg-white/90 text-white dark:text-[#1f1e24] text-[11px] font-bold shadow-xl pointer-events-none z-40">
              {toast}
            </div>
          )}
        </main>
      </div>

      {/* 3-Track Magnetic Timeline */}
      <ThreeTrackTimeline
        project={project}
        playheadUs={playheadUs}
        playheadRef={playheadDomRef}
        zoomPxPerSec={zoomPxPerSec}
        selection={selection}
        thumbnails={thumbnails}
        waveforms={waveforms}
        onSeek={(t) => {
          setIsPlaying(false);
          setPlayheadUs(t);
          updatePlayheadVisuals(t);
        }}
        onSelect={setSelection}
        onZoomChange={setZoomPxPerSec}
        onQuickAdd={() => {
          setActiveTab('media');
          if (typeof window !== 'undefined' && window.innerWidth < 768) {
            setMobileSheetOpen(true);
          } else {
            quickMediaInputRef.current?.click();
          }
        }}
        onQuickSpeed={() => {
          setActiveTab('media');
          if (typeof window !== 'undefined' && window.innerWidth < 768) {
            setMobileSheetOpen(true);
          }
        }}
        onSplit={handleSplit}
        onDuplicate={() => {
          if (selection?.track !== 'main') return;
          const newId = makeId('clip');
          dispatch({ type: 'DUPLICATE_MAIN_CLIP', clipId: selection.id, newClipId: newId });
          setSelection({ track: 'main', id: newId });
        }}
        onDelete={handleDelete}
        onMoveMain={(dir) => {
          if (selection?.track !== 'main') return;
          const idx = project.timeline.main.findIndex((s) => s.id === selection.id);
          if (idx === -1) return;
          dispatch({ type: 'REORDER_MAIN_CLIP', clipId: selection.id, toIndex: idx + dir });
        }}
        onToggleFit={() => {
          if (selection?.track !== 'main' || !selectedMain) return;
          dispatch({
            type: 'SET_CLIP_FIT',
            clipId: selectedMain.id,
            fit: selectedMain.fit === 'cover' ? 'contain' : 'cover',
          });
        }}
        onToggleMuteMain={() => {
          if (selection?.track !== 'main' || !selectedMain) return;
          dispatch({
            type: 'SET_CLIP_VOLUME',
            clipId: selectedMain.id,
            muted: !selectedMain.muted,
          });
        }}
        onOpenTransition={(clipId) => {
          setSelection({ track: 'main', id: clipId });
          setActiveTab('transitions');
          if (typeof window !== 'undefined' && window.innerWidth < 768) setMobileSheetOpen(true);
        }}
        onTrimMain={(clipId, nextIn, nextOut, key) => {
          dispatch({ type: 'TRIM_MAIN_CLIP', clipId, sourceInUs: nextIn, sourceOutUs: nextOut }, { coalesceKey: key });
        }}
        onUpdateOverlayRange={(overlayId, startUs, endUs, key) => {
          dispatch({ type: 'UPDATE_OVERLAY', overlayId, patch: { startUs, endUs } }, { coalesceKey: key });
        }}
        onUpdateAudioRange={(clipId, patch, key) => {
          dispatch({ type: 'UPDATE_AUDIO_CLIP', clipId, patch }, { coalesceKey: key });
        }}
        onGestureEnd={() => setHistory((h) => clearHistoryCoalesce(h))}
      />

      {/* Mobile Bottom Tool Bar (safe-area aware) */}
      <nav
        aria-label="Mobile video tools"
        className="md:hidden flex items-center justify-around border-t py-1.5 px-1 pb-[max(0.35rem,env(safe-area-inset-bottom))] shrink-0 overflow-x-auto scrollbar-none bg-white/95 dark:bg-[#141020]/95 backdrop-blur-xl border-[#ece8f1] dark:border-[#2a233d]"
      >
        {TOOL_TABS.map((tab) => {
          const Icon = tab.icon;
          const active = mobileSheetOpen && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                if (activeTab === tab.id && mobileSheetOpen) {
                  setMobileSheetOpen(false);
                } else {
                  setActiveTab(tab.id);
                  setMobileSheetOpen(true);
                }
              }}
              className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl text-[10px] font-bold shrink-0 min-w-[44px] transition-colors ${
                active ? 'text-[#f47ca4]' : 'text-[#9895a3] dark:text-[#7f7792]'
              }`}
            >
              <Icon className="w-4 h-4" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Export Modal */}
      {showExportModal && (
        <VideoExportModal
          project={project}
          objectUrls={objectUrls}
          onClose={() => setShowExportModal(false)}
        />
      )}

      {/* Social Media Preview Modal */}
      {showSocialPreview && (
        <SocialPreviewModal
          kind="video"
          project={project}
          objectUrls={objectUrls}
          onClose={() => setShowSocialPreview(false)}
        />
      )}
    </div>
  );
};
