import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  Play,
  Pause,
  Volume2,
  VolumeX,
  Heart,
  MessageCircle,
  Send,
  Bookmark,
  MoreHorizontal,
  MoreVertical,
  Music2,
  Repeat2,
  ThumbsUp,
  ThumbsDown,
  Share2,
  Search,
  Camera,
  Eye,
  EyeOff,
  Sun,
  Moon,
  Grid3X3,
  BadgeCheck,
  BarChart2,
  Home,
  Users,
  Plus,
  Inbox,
  User,
  SlidersHorizontal,
  Smartphone,
} from 'lucide-react';
import { ASPECT_RATIOS, ProjectState, getCanvasMetrics } from '../../types/scrl';
import { VideoProjectState } from '../../types/video';
import { renderFullPanoramaCanvas } from '../../utils/exporter';
import {
  findActiveSegmentAt,
  formatTimeUs,
  usToSec,
} from '../../engine/time';
import {
  drawTimedOverlays,
  getVideoPreviewCssFilter,
} from '../../engine/videoCompositor';
import { useAuth } from '../../context/AuthContext';
import { HorizonLogo } from '../Branding/HorizonLogo';

export type SocialPlatform = 'instagram' | 'tiktok' | 'youtube' | 'x';
type IgPhotoFormat = 'post' | 'story';

export type SocialPreviewProps =
  | {
      kind: 'photo';
      project: ProjectState;
      onClose: () => void;
    }
  | {
      kind: 'video';
      project: VideoProjectState;
      objectUrls: Record<string, string>;
      onClose: () => void;
    };

const PLATFORM_TABS: { id: SocialPlatform; label: string }[] = [
  { id: 'instagram', label: 'Instagram' },
  { id: 'tiktok', label: 'TikTok' },
  { id: 'youtube', label: 'YouTube' },
  { id: 'x', label: 'X' },
];

function computeStageDims(aspectRatio: string): { width: number; height: number } {
  const cfg = ASPECT_RATIOS[aspectRatio as keyof typeof ASPECT_RATIOS];
  const r = cfg?.ratio || 9 / 16;
  if (r >= 1) {
    return { width: 640, height: Math.round(640 / r / 2) * 2 };
  }
  return { width: Math.round((640 * r) / 2) * 2, height: 640 };
}

function drawCoverOrContain(
  ctx: CanvasRenderingContext2D,
  src: HTMLVideoElement | HTMLImageElement,
  srcW: number,
  srcH: number,
  dstW: number,
  dstH: number,
  fit: 'cover' | 'contain',
  flipH: boolean
) {
  if (srcW <= 0 || srcH <= 0) return;
  const srcRatio = srcW / srcH;
  const dstRatio = dstW / dstH;
  let drawW = dstW;
  let drawH = dstH;
  if (fit === 'cover') {
    if (srcRatio > dstRatio) {
      drawH = dstH;
      drawW = dstH * srcRatio;
    } else {
      drawW = dstW;
      drawH = dstW / srcRatio;
    }
  } else {
    if (srcRatio > dstRatio) {
      drawW = dstW;
      drawH = dstW / srcRatio;
    } else {
      drawH = dstH;
      drawW = dstH * srcRatio;
    }
  }
  ctx.save();
  ctx.translate(dstW / 2, dstH / 2);
  if (flipH) ctx.scale(-1, 1);
  ctx.drawImage(src, -drawW / 2, -drawH / 2, drawW, drawH);
  ctx.restore();
}

/**
 * Unified Social Media Preview modal for BOTH Photo/Carousel (0–10 slides) and Video projects.
 * Previews Instagram (Post / Story / Reels), TikTok, YouTube (Shorts / Watch), and X.
 */
export const SocialPreviewModal: React.FC<SocialPreviewProps> = (props) => {
  const { kind, onClose } = props;
  const { user } = useAuth();

  const defaultName = useMemo(() => {
    const metaName =
      (typeof user?.user_metadata?.full_name === 'string' && user.user_metadata.full_name) ||
      (typeof user?.user_metadata?.name === 'string' && user.user_metadata.name) ||
      '';
    if (metaName.trim()) return metaName.trim();
    if (user?.email) return user.email.split('@')[0];
    return 'Horizon Creator';
  }, [user]);

  const defaultHandle = useMemo(() => {
    const base = defaultName
      .toLowerCase()
      .replace(/[^a-z0-9_.]/g, '')
      .slice(0, 18);
    return base || 'horizon.creator';
  }, [defaultName]);

  const avatarUrl =
    typeof user?.user_metadata?.avatar_url === 'string' &&
    user.user_metadata.avatar_url.startsWith('https://')
      ? user.user_metadata.avatar_url
      : null;

  const isVideo = kind === 'video';
  const photoProject = props.kind === 'photo' ? props.project : null;
  const videoProject = props.kind === 'video' ? props.project : null;
  const objectUrls = props.kind === 'video' ? props.objectUrls : null;

  const photoMetrics = photoProject ? getCanvasMetrics(photoProject) : null;
  const totalSlides = photoMetrics ? photoMetrics.effectiveSlides : 1;
  const isCarousel = !isVideo && totalSlides > 1;
  const isLandscape = isVideo
    ? videoProject!.aspectRatio === '16:9'
    : photoProject!.aspectRatio === '16:9';

  const [platform, setPlatform] = useState<SocialPlatform>('instagram');
  const [igPhotoFormat, setIgPhotoFormat] = useState<IgPhotoFormat>('post');
  const [showOverlay, setShowOverlay] = useState(true);
  const [showSafeZone, setShowSafeZone] = useState(false);
  const [appTheme, setAppTheme] = useState<'dark' | 'light'>('dark');
  const [showCustomize, setShowCustomize] = useState(false);
  const [handle, setHandle] = useState(defaultHandle);
  const [caption, setCaption] = useState(
    isVideo
      ? 'Shot & graded locally in Horizon Studio ✨ #creator #reels'
      : isCarousel
        ? 'Swipe through the seamless frames → created with Horizon Studio ✨'
        : 'Edited directly on my device with Horizon Studio ✨'
  );

  // Photo state
  const [panoramaUrl, setPanoramaUrl] = useState<string | null>(null);
  const [loadingPhoto, setLoadingPhoto] = useState(!isVideo);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [autoSwipe, setAutoSwipe] = useState(false);
  const touchStartXRef = useRef<number | null>(null);

  // Video state
  const [isPlaying, setIsPlaying] = useState(isVideo);
  const [isMuted, setIsMuted] = useState(true);
  const [playheadUs, setPlayheadUs] = useState(0);
  const playheadRef = useRef(0);
  const videoCanvasRef = useRef<HTMLCanvasElement>(null);
  const mediaCacheRef = useRef<Map<string, HTMLVideoElement | HTMLImageElement>>(new Map());
  const durationUs = videoProject?.timeline.durationUs ?? 0;

  // Render high-res panorama for photo/carousel preview
  useEffect(() => {
    if (!photoProject) return;
    let active = true;
    setLoadingPhoto(true);
    renderFullPanoramaCanvas(photoProject)
      .then((canvas) => {
        if (!active) return;
        setPanoramaUrl(canvas.toDataURL('image/jpeg', 0.9));
        setLoadingPhoto(false);
      })
      .catch(() => {
        if (active) setLoadingPhoto(false);
      });
    return () => {
      active = false;
    };
  }, [photoProject]);

  // Carousel auto-swipe
  useEffect(() => {
    if (!isCarousel || !autoSwipe) return;
    const id = window.setInterval(() => {
      setCurrentSlide((prev) => (prev + 1) % totalSlides);
    }, 2400);
    return () => window.clearInterval(id);
  }, [isCarousel, autoSwipe, totalSlides]);

  // Preload video/image elements for live social preview canvas
  useEffect(() => {
    if (!videoProject || !objectUrls) return;
    const cache = mediaCacheRef.current;

    for (const asset of Object.values(videoProject.assets)) {
      if (cache.has(asset.id)) continue;
      const url = objectUrls[asset.id];
      if (!url) continue;
      if (asset.kind === 'video') {
        const v = document.createElement('video');
        v.src = url;
        v.playsInline = true;
        v.preload = 'auto';
        v.muted = isMuted;
        v.crossOrigin = 'anonymous';
        v.load();
        cache.set(asset.id, v);
      } else if (asset.kind === 'image') {
        const img = new Image();
        img.src = url;
        cache.set(asset.id, img);
      }
    }

    return () => {
      for (const el of cache.values()) {
        if (el instanceof HTMLVideoElement) {
          el.pause();
          el.src = '';
        }
      }
      cache.clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [videoProject, objectUrls]);

  // Keep muted state synced on cached <video> elements
  useEffect(() => {
    for (const el of mediaCacheRef.current.values()) {
      if (el instanceof HTMLVideoElement) el.muted = isMuted;
    }
  }, [isMuted]);

  const stageDims = useMemo(
    () => (videoProject ? computeStageDims(videoProject.aspectRatio) : { width: 540, height: 960 }),
    [videoProject]
  );

  // Render a single composited video frame at time tUs
  const renderVideoFrame = useCallback(
    (tUs: number) => {
      const canvas = videoCanvasRef.current;
      if (!canvas || !videoProject) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = videoProject.backgroundColor || '#090d16';
      ctx.fillRect(0, 0, w, h);

      const main = videoProject.timeline.main;
      if (main.length === 0) return;

      const active = findActiveSegmentAt(main, tUs);
      if (!active) return;

      const drawSeg = (seg: typeof active.segment, localUs: number, alpha: number) => {
        const el = mediaCacheRef.current.get(seg.assetId);
        if (!el) return;
        ctx.save();
        ctx.globalAlpha = alpha;
        const cssFilter = getVideoPreviewCssFilter(seg.adjustments);
        ctx.filter = cssFilter;
        if (el instanceof HTMLVideoElement) {
          const targetSec = usToSec(seg.sourceInUs + localUs * (seg.speed || 1));
          if (Math.abs(el.currentTime - targetSec) > 0.25 && el.readyState >= 1) {
            try {
              el.currentTime = targetSec;
            } catch {
              // ignore seek race while buffering
            }
          }
          if (isPlaying && el.paused && el.readyState >= 2) {
            el.playbackRate = seg.speed || 1;
            el.muted = isMuted;
            el.play().catch(() => {});
          } else if (!isPlaying && !el.paused) {
            el.pause();
          }
          if (el.readyState >= 2) {
            drawCoverOrContain(ctx, el, el.videoWidth, el.videoHeight, w, h, seg.fit, seg.flipH);
          }
        } else if (el.complete && el.naturalWidth > 0) {
          drawCoverOrContain(ctx, el, el.naturalWidth, el.naturalHeight, w, h, seg.fit, seg.flipH);
        }
        ctx.restore();
      };

      const activeLocalUs = Math.max(0, tUs - active.segment.timelineStartUs);
      if (active.transition) {
        const p = Math.min(1, Math.max(0, active.transition.progress));
        const nextSeg = active.transition.nextSegment;
        const nextLocalUs =
          Math.max(0, active.transition.nextSourceTimeUs - nextSeg.sourceInUs) /
          (nextSeg.speed || 1);
        drawSeg(active.segment, activeLocalUs, 1 - p);
        drawSeg(nextSeg, nextLocalUs, p);
      } else {
        drawSeg(active.segment, activeLocalUs, 1);
      }

      // Pause any inactive video elements so audio never leaks
      for (const [assetId, el] of mediaCacheRef.current.entries()) {
        if (
          el instanceof HTMLVideoElement &&
          assetId !== active.segment.assetId &&
          assetId !== active.transition?.nextSegment.assetId &&
          !el.paused
        ) {
          el.pause();
        }
      }

      drawTimedOverlays(ctx, w, h, videoProject.timeline.overlays, tUs);
    },
    [videoProject, isPlaying, isMuted]
  );

  // Playback RAF loop for video social preview
  useEffect(() => {
    if (!isVideo || !videoProject) return;
    let rafId = 0;
    let lastTs = performance.now();
    let lastUiUpdateTs = 0;

    const tick = (now: number) => {
      const dtUs = Math.max(0, (now - lastTs) * 1000);
      lastTs = now;
      if (isPlaying && durationUs > 0) {
        let nextUs = playheadRef.current + dtUs;
        if (nextUs >= durationUs) nextUs = 0;
        playheadRef.current = nextUs;
        if (now - lastUiUpdateTs >= 65) {
          lastUiUpdateTs = now;
          setPlayheadUs(nextUs);
        }
      }
      renderVideoFrame(playheadRef.current);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      for (const el of mediaCacheRef.current.values()) {
        if (el instanceof HTMLVideoElement) el.pause();
      }
    };
  }, [isVideo, videoProject, isPlaying, durationUs, renderVideoFrame]);

  // Keyboard shortcuts
  const handlePrev = useCallback(() => {
    setCurrentSlide((prev) => (prev > 0 ? prev - 1 : totalSlides - 1));
  }, [totalSlides]);

  const handleNext = useCallback(() => {
    setCurrentSlide((prev) => (prev + 1) % totalSlides);
  }, [totalSlides]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowLeft' && isCarousel) handlePrev();
      if (e.key === 'ArrowRight' && isCarousel) handleNext();
      if (e.key === ' ' && isVideo) {
        e.preventDefault();
        setIsPlaying((p) => !p);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, isCarousel, isVideo, handlePrev, handleNext]);

  const progressPct = durationUs > 0 ? Math.min(100, (playheadUs / durationUs) * 100) : 0;

  const isFullBleedVertical =
    (platform === 'instagram' && (isVideo || igPhotoFormat === 'story')) ||
    platform === 'tiktok' ||
    (platform === 'youtube' && !isLandscape);

  const supportsFrameTheme =
    (platform === 'instagram' && !isVideo && igPhotoFormat === 'post') ||
    platform === 'x' ||
    (platform === 'youtube' && isLandscape);

  const lightFrame = supportsFrameTheme && appTheme === 'light';

  const AvatarCircle: React.FC<{ size?: string; ring?: boolean }> = ({ size = 'w-8 h-8', ring = false }) => {
    const inner = avatarUrl ? (
      <img src={avatarUrl} alt="" className="w-full h-full object-cover rounded-full" />
    ) : (
      <HorizonLogo size="sm" variant="circle" className="w-full h-full" />
    );
    if (ring) {
      return (
        <div className={`${size} rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 p-[1.5px] shrink-0`}>
          <div className="w-full h-full rounded-full overflow-hidden bg-slate-900">{inner}</div>
        </div>
      );
    }
    return <div className={`${size} rounded-full overflow-hidden shrink-0 bg-slate-800`}>{inner}</div>;
  };

  // Shared media viewport rendering either Photo/Carousel panorama OR live Video canvas
  const renderMediaViewport = (className = '', fitVideo: 'cover' | 'contain' = 'contain') => {
    if (isVideo) {
      return (
        <div className={`relative bg-black overflow-hidden flex items-center justify-center ${className}`}>
          <canvas
            ref={videoCanvasRef}
            width={stageDims.width}
            height={stageDims.height}
            onClick={() => setIsPlaying((p) => !p)}
            className={`cursor-pointer ${
              fitVideo === 'cover' ? 'w-full h-full object-cover' : 'max-w-full max-h-full w-auto h-auto'
            }`}
          />
          {!isPlaying && durationUs > 0 && (
            <button
              type="button"
              onClick={() => setIsPlaying(true)}
              aria-label="Play video preview"
              className="absolute inset-0 m-auto w-12 h-12 rounded-full bg-black/55 backdrop-blur-sm text-white flex items-center justify-center shadow-lg hover:scale-105 transition-transform"
            >
              <Play className="w-5 h-5 ml-0.5" />
            </button>
          )}
        </div>
      );
    }

    return (
      <div
        className={`relative bg-slate-950 overflow-hidden flex items-center justify-center ${className}`}
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (!isCarousel || touchStartXRef.current === null) return;
          const dx = e.changedTouches[0].clientX - touchStartXRef.current;
          if (dx < -32) handleNext();
          else if (dx > 32) handlePrev();
          touchStartXRef.current = null;
        }}
      >
        {loadingPhoto ? (
          <div className="flex flex-col items-center gap-2 text-slate-400">
            <div className="w-6 h-6 border-2 border-[#f47ca4] border-t-transparent rounded-full animate-spin" />
            <span className="text-[10px] font-medium">Rendering preview...</span>
          </div>
        ) : panoramaUrl ? (
          <>
            <div
              className="w-full h-full flex transition-transform duration-400 ease-out"
              style={{
                width: `${totalSlides * 100}%`,
                transform: `translateX(-${(currentSlide / totalSlides) * 100}%)`,
              }}
            >
              <img
                src={panoramaUrl}
                alt="Social preview"
                className="h-full max-w-none object-cover"
                style={{ width: `${totalSlides * 100}%` }}
              />
            </div>

            {isCarousel && (
              <>
                <span
                  className={`absolute px-2 py-0.5 rounded-full bg-black/65 backdrop-blur-sm text-[10px] font-bold text-white z-20 ${
                    isFullBleedVertical && showOverlay
                      ? 'top-12 left-3'
                      : 'top-2.5 right-2.5'
                  }`}
                >
                  {currentSlide + 1}/{totalSlides}
                </span>
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous slide"
                  className={`absolute left-2 w-6 h-6 rounded-full bg-white/85 text-slate-800 shadow flex items-center justify-center hover:scale-110 transition-transform z-20 ${
                    isFullBleedVertical && showOverlay
                      ? 'top-[40%] -translate-y-1/2'
                      : 'top-1/2 -translate-y-1/2'
                  }`}
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next slide"
                  className={`absolute w-6 h-6 rounded-full bg-white/85 text-slate-800 shadow flex items-center justify-center hover:scale-110 transition-transform z-20 ${
                    isFullBleedVertical && showOverlay
                      ? 'right-12 top-[40%] -translate-y-1/2'
                      : 'right-2 top-1/2 -translate-y-1/2'
                  }`}
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </>
        ) : (
          <p className="text-xs text-slate-400">Add a layer or photo to preview</p>
        )}
      </div>
    );
  };

  const photoAspectStyle = useMemo(() => {
    if (!photoMetrics) return '4 / 5';
    return `${photoMetrics.slideWidth} / ${photoMetrics.slideHeight}`;
  }, [photoMetrics]);

  return (
    <div
      onClick={onClose}
      className="horizon-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-2 sm:p-4"
    >
      <div
        data-modal="social-preview"
        onClick={(e) => e.stopPropagation()}
        className="horizon-modal-card relative flex flex-col w-full max-w-xl max-h-[95dvh] rounded-[2rem] border border-[#ece8f1] dark:border-[#2a233d] bg-[#faf8fb] dark:bg-[#171324] text-[#1f1e24] dark:text-[#f6f3fa] shadow-morfy overflow-hidden"
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-[#ece8f1] dark:border-[#2a233d] bg-white/80 dark:bg-[#171324] shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <Smartphone className="w-4 h-4 text-[#f47ca4] shrink-0" />
            <h2 className="text-sm sm:text-base font-extrabold truncate">Social Media Preview</h2>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setShowOverlay((v) => !v)}
              title={showOverlay ? 'Hide app UI overlay' : 'Show app UI overlay'}
              className={`px-2.5 py-1 rounded-full text-[10px] font-bold border inline-flex items-center gap-1 transition-colors ${
                showOverlay
                  ? 'border-[#f47ca4]/60 bg-[#fdeaf1] dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3]'
                  : 'border-[#ece8f1] dark:border-[#2a233d] text-[#777382] dark:text-[#a69fb8]'
              }`}
            >
              {showOverlay ? <Eye className="w-3 h-3" /> : <EyeOff className="w-3 h-3" />}
              <span className="hidden min-[400px]:inline">UI</span>
            </button>

            {isFullBleedVertical && (
              <button
                type="button"
                onClick={() => setShowSafeZone((v) => !v)}
                title="Toggle Safe Zone guide"
                className={`p-1.5 rounded-full border transition-colors ${
                  showSafeZone
                    ? 'border-amber-400 bg-amber-400/15 text-amber-500 dark:text-amber-300'
                    : 'border-[#ece8f1] dark:border-[#2a233d] text-[#777382] dark:text-[#a69fb8] hover:text-[#1f1e24] dark:hover:text-white'
                }`}
              >
                <Grid3X3 className="w-3.5 h-3.5" />
              </button>
            )}

            {supportsFrameTheme && (
              <button
                type="button"
                onClick={() => setAppTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                title="Switch feed app Light/Dark"
                className="p-1.5 rounded-full border border-[#ece8f1] dark:border-[#2a233d] text-[#777382] dark:text-[#a69fb8] hover:text-[#1f1e24] dark:hover:text-white transition-colors"
              >
                {appTheme === 'dark' ? <Sun className="w-3.5 h-3.5 text-amber-400" /> : <Moon className="w-3.5 h-3.5" />}
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowCustomize((v) => !v)}
              title="Customize handle & caption"
              className={`p-1.5 rounded-full border transition-colors ${
                showCustomize
                  ? 'border-[#f47ca4] bg-[#fdeaf1] dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3]'
                  : 'border-[#ece8f1] dark:border-[#2a233d] text-[#777382] dark:text-[#a69fb8] hover:text-[#1f1e24] dark:hover:text-white'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close social preview"
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] text-[#777382] dark:text-[#a69fb8] hover:text-[#1f1e24] dark:hover:text-white ml-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Platform Switcher */}
        <div className="px-3 sm:px-4 pt-2.5 pb-2 flex items-center justify-between gap-2 shrink-0">
          <div className="grid grid-cols-4 gap-1 p-1 rounded-full bg-[#f5f2f8] dark:bg-[#0e0b16] border border-[#ece8f1] dark:border-[#2a233d] flex-1">
            {PLATFORM_TABS.map((tab) => {
              const active = platform === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  data-social-platform={tab.id}
                  onClick={() => setPlatform(tab.id)}
                  className={`py-1.5 px-2 rounded-full text-[11px] font-bold transition-all truncate ${
                    active
                      ? 'bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8] text-white shadow-sm'
                      : 'text-[#777382] dark:text-[#a69fb8] hover:text-[#1f1e24] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          {platform === 'instagram' && !isVideo && (
            <div className="inline-flex p-0.5 rounded-full bg-[#f5f2f8] dark:bg-[#0e0b16] border border-[#ece8f1] dark:border-[#2a233d] shrink-0">
              {(['post', 'story'] as IgPhotoFormat[]).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setIgPhotoFormat(fmt)}
                  className={`px-2.5 py-1 rounded-full text-[10px] font-bold capitalize transition-colors ${
                    igPhotoFormat === fmt ? 'bg-white dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3] shadow-sm' : 'text-[#777382] dark:text-[#a69fb8]'
                  }`}
                >
                  {fmt}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Collapsible Handle / Caption Customizer */}
        {showCustomize && (
          <div className="mx-4 mb-2 p-3 rounded-2xl bg-white dark:bg-[#0e0b16]/80 border border-[#ece8f1] dark:border-[#2a233d] grid grid-cols-1 sm:grid-cols-2 gap-2 shrink-0">
            <label className="text-[10px] font-bold text-[#777382] dark:text-[#a69fb8] flex flex-col gap-1">
              Handle
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value.replace(/^@/, ''))}
                className="px-2.5 py-1.5 rounded-xl bg-[#faf8fb] dark:bg-[#171324] border border-[#ece8f1] dark:border-[#2a233d] text-xs text-[#1f1e24] dark:text-white focus:outline-none focus:border-[#f47ca4]"
              />
            </label>
            <label className="text-[10px] font-bold text-[#777382] dark:text-[#a69fb8] flex flex-col gap-1">
              Caption
              <input
                type="text"
                value={caption}
                onChange={(e) => setCaption(e.target.value)}
                className="px-2.5 py-1.5 rounded-xl bg-[#faf8fb] dark:bg-[#171324] border border-[#ece8f1] dark:border-[#2a233d] text-xs text-[#1f1e24] dark:text-white focus:outline-none focus:border-[#f47ca4]"
              />
            </label>
          </div>
        )}

        {/* Mockup Viewport */}
        <div className="flex-1 overflow-y-auto px-3 sm:px-6 py-2 flex items-center justify-center min-h-0">
          {/* 1. INSTAGRAM REELS (Video) or INSTAGRAM STORY (Photo) */}
          {platform === 'instagram' && (isVideo || igPhotoFormat === 'story') && (
            <div className="relative w-[268px] sm:w-[292px] h-[476px] sm:h-[518px] rounded-[34px] bg-black border-[5px] border-slate-800 shadow-2xl overflow-hidden shrink-0">
              {renderMediaViewport('w-full h-full', isVideo ? 'contain' : 'cover')}

              {showSafeZone && (
                <div className="pointer-events-none absolute inset-x-[10%] top-[11%] bottom-[22%] border border-dashed border-amber-400/80 rounded-lg z-20" />
              )}

              {showOverlay && isVideo && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
                  <div className="flex items-center justify-between px-4 pt-3.5 pb-6 bg-gradient-to-b from-black/55 to-transparent text-white">
                    <span className="text-sm font-extrabold drop-shadow">Reels</span>
                    <Camera className="w-4 h-4 drop-shadow" />
                  </div>
                  <div className="mt-auto bg-gradient-to-t from-black/80 via-black/35 to-transparent pt-10">
                    <div className="flex items-end justify-between px-3 pb-3 gap-2">
                      <div className="min-w-0 flex-1 space-y-1.5 text-white">
                        <div className="flex items-center gap-2">
                          <AvatarCircle size="w-7 h-7" ring />
                          <span className="text-xs font-bold truncate drop-shadow">{handle}</span>
                          <span className="px-2 py-0.5 rounded-md border border-white/75 text-[9px] font-bold">
                            Follow
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug line-clamp-2 drop-shadow">{caption}</p>
                        <p className="text-[10px] text-white/90 flex items-center gap-1 truncate drop-shadow">
                          <Music2 className="w-3 h-3 shrink-0" />
                          <span className="truncate">Original audio · {handle}</span>
                        </p>
                      </div>
                      <div className="flex flex-col items-center gap-3 text-white text-[9px] font-bold shrink-0 pb-0.5 drop-shadow">
                        <div className="flex flex-col items-center gap-0.5"><Heart className="w-5 h-5" /><span>12.4K</span></div>
                        <div className="flex flex-col items-center gap-0.5"><MessageCircle className="w-5 h-5" /><span>318</span></div>
                        <div className="flex flex-col items-center gap-0.5"><Send className="w-5 h-5" /><span>94</span></div>
                        <MoreHorizontal className="w-4 h-4" />
                        <div className="w-6 h-6 rounded-md border border-white/70 overflow-hidden bg-slate-800 flex items-center justify-center">
                          <Music2 className="w-3 h-3" />
                        </div>
                      </div>
                    </div>
                    <div className="h-[2px] w-full bg-white/25">
                      <div className="h-full bg-white" style={{ width: `${progressPct}%` }} />
                    </div>
                  </div>
                </div>
              )}

              {showOverlay && !isVideo && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between bg-gradient-to-b from-black/50 via-transparent to-black/60">
                  <div className="px-3 pt-3 space-y-2">
                    <div className="flex gap-1">
                      {Array.from({ length: totalSlides }).map((_, i) => (
                        <span
                          key={i}
                          className={`h-[2px] flex-1 rounded-full ${i <= currentSlide ? 'bg-white' : 'bg-white/35'}`}
                        />
                      ))}
                    </div>
                    <div className="flex items-center justify-between text-white">
                      <div className="flex items-center gap-2">
                        <AvatarCircle size="w-7 h-7" ring />
                        <span className="text-xs font-bold">{handle}</span>
                        <span className="text-[10px] text-white/75">2m</span>
                      </div>
                      <MoreHorizontal className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="px-3 pb-3.5 flex items-center gap-2.5 text-white">
                    <div className="flex-1 h-8 rounded-full border border-white/55 px-3 flex items-center text-[11px] text-white/80">
                      Send message
                    </div>
                    <Heart className="w-5 h-5" />
                    <Send className="w-5 h-5" />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 2. INSTAGRAM FEED POST / CAROUSEL (Photo) */}
          {platform === 'instagram' && !isVideo && igPhotoFormat === 'post' && (
            <div
              className={`w-[288px] sm:w-[330px] rounded-[28px] border-[4px] overflow-hidden shadow-2xl shrink-0 ${
                lightFrame ? 'bg-white text-slate-900 border-slate-200' : 'bg-black text-white border-slate-800'
              }`}
            >
              {showOverlay && (
                <div className="flex items-center justify-between px-3 py-2.5">
                  <div className="flex items-center gap-2">
                    <AvatarCircle size="w-7 h-7" ring />
                    <div>
                      <p className="text-[11px] font-bold leading-tight">{handle}</p>
                      <p className={`text-[9px] leading-tight ${lightFrame ? 'text-slate-500' : 'text-slate-400'}`}>
                        {isCarousel ? 'Seamless Carousel' : 'Original Post'}
                      </p>
                    </div>
                  </div>
                  <MoreHorizontal className="w-4 h-4 opacity-75" />
                </div>
              )}

              <div className="w-full" style={{ aspectRatio: photoAspectStyle, maxHeight: '350px' }}>
                {renderMediaViewport('w-full h-full')}
              </div>

              {showOverlay && (
                <div className="px-3 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Heart className="w-5 h-5" />
                      <MessageCircle className="w-5 h-5" />
                      <Send className="w-5 h-5" />
                    </div>
                    {isCarousel && (
                      <div className="flex items-center gap-1">
                        {Array.from({ length: totalSlides }).map((_, i) => (
                          <button
                            key={i}
                            type="button"
                            aria-label={`Slide ${i + 1}`}
                            onClick={() => setCurrentSlide(i)}
                            className={`h-1.5 rounded-full transition-all ${
                              i === currentSlide
                                ? 'w-3.5 bg-[#f47ca4]'
                                : lightFrame
                                  ? 'w-1.5 bg-slate-300'
                                  : 'w-1.5 bg-slate-600'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                    <Bookmark className="w-5 h-5" />
                  </div>
                  <p className="text-[11px] font-bold">1,284 likes</p>
                  <p className="text-[11px] leading-snug line-clamp-2">
                    <span className="font-bold mr-1">{handle}</span>
                    {caption}
                  </p>
                </div>
              )}
            </div>
          )}

          {/* 3. TIKTOK */}
          {platform === 'tiktok' && (
            <div className="relative w-[268px] sm:w-[292px] h-[476px] sm:h-[518px] rounded-[34px] bg-black border-[5px] border-slate-800 shadow-2xl overflow-hidden flex flex-col shrink-0">
              <div className="relative flex-1 min-h-0">
                {renderMediaViewport('w-full h-full', isVideo ? 'contain' : 'contain')}

                {showSafeZone && (
                  <div className="pointer-events-none absolute inset-x-[10%] top-[12%] bottom-[24%] border border-dashed border-amber-400/80 rounded-lg z-20" />
                )}

                {showOverlay && (
                  <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
                    <div className="flex items-center justify-between px-4 pt-3.5 pb-6 bg-gradient-to-b from-black/55 to-transparent text-white text-[11px] font-bold">
                      <span className="w-4" />
                      <div className="flex items-center gap-3 drop-shadow">
                        <span className="text-white/65">Following</span>
                        <span className="border-b-2 border-white pb-0.5">For You</span>
                      </div>
                      <Search className="w-4 h-4 drop-shadow" />
                    </div>

                    <div className="mt-auto bg-gradient-to-t from-black/80 via-black/35 to-transparent pt-10">
                      <div className="flex items-end justify-between px-3 pb-2.5 gap-2">
                        <div className="min-w-0 flex-1 space-y-1 text-white">
                          <p className="text-xs font-extrabold drop-shadow">@{handle}</p>
                          <p className="text-[11px] leading-snug line-clamp-2 drop-shadow">{caption}</p>
                          <p className="text-[10px] text-white/90 flex items-center gap-1 truncate drop-shadow">
                            <Music2 className="w-3 h-3 shrink-0" />
                            <span className="truncate">original sound - {handle}</span>
                          </p>
                        </div>
                        <div className="flex flex-col items-center gap-2.5 text-white text-[9px] font-bold shrink-0 drop-shadow">
                          <div className="relative mb-1">
                            <AvatarCircle size="w-9 h-9" />
                            <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 w-4 h-4 rounded-full bg-rose-500 text-white flex items-center justify-center text-[10px] font-black">
                              +
                            </span>
                          </div>
                          <div className="flex flex-col items-center gap-0.5"><Heart className="w-5 h-5" /><span>24.8K</span></div>
                          <div className="flex flex-col items-center gap-0.5"><MessageCircle className="w-5 h-5" /><span>412</span></div>
                          <div className="flex flex-col items-center gap-0.5"><Bookmark className="w-5 h-5" /><span>1.9K</span></div>
                          <div className="flex flex-col items-center gap-0.5"><Share2 className="w-5 h-5" /><span>506</span></div>
                          <div className="w-7 h-7 rounded-full bg-slate-900 border-[4px] border-slate-700 flex items-center justify-center animate-spin" style={{ animationDuration: '6s' }}>
                            <Music2 className="w-2.5 h-2.5 text-white" />
                          </div>
                        </div>
                      </div>

                      {isVideo && (
                        <div className="h-[2px] w-full bg-white/25">
                          <div className="h-full bg-white" style={{ width: `${progressPct}%` }} />
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {showOverlay && (
                <div className="h-11 bg-black border-t border-white/10 flex items-center justify-around px-2 text-white/75 text-[8px] font-semibold shrink-0">
                  <div className="flex flex-col items-center text-white"><Home className="w-4 h-4" />Home</div>
                  <div className="flex flex-col items-center"><Users className="w-4 h-4" />Friends</div>
                  <div className="w-8 h-5 rounded-md bg-white text-black flex items-center justify-center border-l-2 border-cyan-400 border-r-2 border-rose-500">
                    <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  </div>
                  <div className="flex flex-col items-center"><Inbox className="w-4 h-4" />Inbox</div>
                  <div className="flex flex-col items-center"><User className="w-4 h-4" />Profile</div>
                </div>
              )}
            </div>
          )}

          {/* 4. YOUTUBE SHORTS (vertical/square) */}
          {platform === 'youtube' && !isLandscape && (
            <div className="relative w-[268px] sm:w-[292px] h-[476px] sm:h-[518px] rounded-[34px] bg-black border-[5px] border-slate-800 shadow-2xl overflow-hidden shrink-0">
              {renderMediaViewport('w-full h-full')}

              {showSafeZone && (
                <div className="pointer-events-none absolute inset-x-[10%] top-[12%] bottom-[22%] border border-dashed border-amber-400/80 rounded-lg z-20" />
              )}

              {showOverlay && (
                <div className="pointer-events-none absolute inset-0 z-10 flex flex-col justify-between">
                  <div className="flex items-center justify-between px-4 pt-3.5 pb-6 bg-gradient-to-b from-black/55 to-transparent text-white">
                    <span className="text-sm font-extrabold drop-shadow">Shorts</span>
                    <div className="flex items-center gap-3 drop-shadow">
                      <Search className="w-4 h-4" />
                      <MoreVertical className="w-4 h-4" />
                    </div>
                  </div>
                  <div className="mt-auto bg-gradient-to-t from-black/80 via-black/35 to-transparent pt-10">
                    <div className="flex items-end justify-between px-3 pb-3 gap-2">
                      <div className="min-w-0 flex-1 space-y-1.5 text-white">
                        <div className="flex items-center gap-2">
                          <AvatarCircle size="w-7 h-7" />
                          <span className="text-xs font-bold truncate drop-shadow">@{handle}</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-white text-black text-[9px] font-extrabold shrink-0">
                            Subscribe
                          </span>
                        </div>
                        <p className="text-[11px] leading-snug line-clamp-2 drop-shadow">{caption}</p>
                      </div>
                      <div className="flex flex-col items-center gap-3 text-white text-[9px] font-bold shrink-0 drop-shadow">
                        <div className="flex flex-col items-center gap-0.5"><ThumbsUp className="w-5 h-5" /><span>18K</span></div>
                        <div className="flex flex-col items-center gap-0.5"><ThumbsDown className="w-5 h-5" /><span>Dislike</span></div>
                        <div className="flex flex-col items-center gap-0.5"><MessageCircle className="w-5 h-5" /><span>290</span></div>
                        <div className="flex flex-col items-center gap-0.5"><Share2 className="w-5 h-5" /><span>Share</span></div>
                        <div className="w-7 h-7 rounded-md border border-white/70 bg-slate-800 overflow-hidden flex items-center justify-center">
                          <Music2 className="w-3.5 h-3.5" />
                        </div>
                      </div>
                    </div>
                    <div className="h-[2.5px] w-full bg-white/25">
                      <div className="h-full bg-red-600" style={{ width: `${isVideo ? progressPct : 35}%` }} />
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 4b. YOUTUBE WATCH PLAYER (16:9 landscape) */}
          {platform === 'youtube' && isLandscape && (
            <div
              className={`w-full max-w-[440px] rounded-2xl border overflow-hidden shadow-2xl ${
                lightFrame ? 'bg-white text-slate-900 border-slate-200' : 'bg-[#0f0f0f] text-white border-slate-800'
              }`}
            >
              <div className="relative aspect-video w-full bg-black">
                {renderMediaViewport('w-full h-full')}
                {showOverlay && (
                  <div className="absolute bottom-0 inset-x-0 h-[3px] bg-white/25 pointer-events-none">
                    <div className="h-full bg-red-600" style={{ width: `${isVideo ? progressPct : 30}%` }} />
                  </div>
                )}
              </div>
              {showOverlay && (
                <div className="p-3.5 space-y-3">
                  <p className="text-sm font-extrabold leading-snug line-clamp-2">{caption}</p>
                  <p className={`text-[11px] ${lightFrame ? 'text-slate-500' : 'text-slate-400'}`}>
                    14K views · 2 hours ago
                  </p>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <AvatarCircle size="w-8 h-8" />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{defaultName}</p>
                        <p className={`text-[10px] ${lightFrame ? 'text-slate-500' : 'text-slate-400'}`}>
                          12.4K subscribers
                        </p>
                      </div>
                      <span className={`px-3 py-1 rounded-full text-[11px] font-bold shrink-0 ${lightFrame ? 'bg-slate-900 text-white' : 'bg-white text-black'}`}>
                        Subscribe
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className={`px-2.5 py-1 rounded-full text-[11px] font-bold inline-flex items-center gap-1 ${lightFrame ? 'bg-slate-100' : 'bg-white/10'}`}>
                        <ThumbsUp className="w-3 h-3" /> 1.2K
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* 5. X (TWITTER) */}
          {platform === 'x' && (
            <div
              className={`w-full max-w-[380px] rounded-2xl border p-4 shadow-2xl ${
                lightFrame ? 'bg-white text-slate-900 border-slate-200' : 'bg-black text-white border-slate-800'
              }`}
            >
              <div className="flex items-start gap-2.5">
                <AvatarCircle size="w-9 h-9" />
                <div className="min-w-0 flex-1 space-y-2">
                  {showOverlay && (
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex items-center gap-1 flex-wrap text-xs">
                        <span className="font-extrabold truncate">{defaultName}</span>
                        <BadgeCheck className="w-3.5 h-3.5 text-[#1d9bf0] shrink-0" />
                        <span className={`${lightFrame ? 'text-slate-500' : 'text-slate-400'} truncate`}>
                          @{handle} · 2m
                        </span>
                      </div>
                      <MoreHorizontal className="w-4 h-4 opacity-60 shrink-0" />
                    </div>
                  )}

                  {showOverlay && <p className="text-[13px] leading-snug">{caption}</p>}

                  <div
                    className={`rounded-2xl overflow-hidden border w-full ${
                      lightFrame ? 'border-slate-200' : 'border-slate-800'
                    }`}
                    style={{
                      aspectRatio: isVideo
                        ? videoProject!.aspectRatio.replace(':', ' / ')
                        : photoAspectStyle,
                      maxHeight: '340px',
                    }}
                  >
                    {renderMediaViewport('w-full h-full')}
                  </div>

                  {showOverlay && (
                    <div className={`flex items-center justify-between pt-1 text-[11px] ${lightFrame ? 'text-slate-500' : 'text-slate-400'}`}>
                      <span className="inline-flex items-center gap-1"><MessageCircle className="w-3.5 h-3.5" /> 42</span>
                      <span className="inline-flex items-center gap-1"><Repeat2 className="w-3.5 h-3.5" /> 18</span>
                      <span className="inline-flex items-center gap-1"><Heart className="w-3.5 h-3.5" /> 619</span>
                      <span className="inline-flex items-center gap-1"><BarChart2 className="w-3.5 h-3.5" /> 8.4K</span>
                      <div className="flex items-center gap-2">
                        <Bookmark className="w-3.5 h-3.5" />
                        <Share2 className="w-3.5 h-3.5" />
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Playback / Carousel Controls */}
        <div className="px-4 py-2.5 border-t border-[#ece8f1] dark:border-[#2a233d] flex items-center justify-between gap-3 shrink-0 bg-white/85 dark:bg-[#171324]">
          {isVideo ? (
            <>
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                aria-label={isPlaying ? 'Pause' : 'Play'}
                className="w-8 h-8 rounded-full bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8] text-white flex items-center justify-center shrink-0 shadow-sm"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
              </button>
              <input
                type="range"
                aria-label="Scrub preview"
                min={0}
                max={Math.max(1, durationUs)}
                value={Math.min(playheadUs, durationUs)}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  playheadRef.current = val;
                  setPlayheadUs(val);
                  renderVideoFrame(val);
                }}
                className="flex-1 accent-[#f47ca4]"
              />
              <span className="text-[11px] font-mono text-[#777382] dark:text-[#a69fb8] shrink-0 tabular-nums">
                {formatTimeUs(playheadUs)} / {formatTimeUs(durationUs)}
              </span>
              <button
                type="button"
                onClick={() => setIsMuted((m) => !m)}
                aria-label={isMuted ? 'Unmute preview' : 'Mute preview'}
                className="p-1.5 rounded-full hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] text-[#5c5868] dark:text-[#c9c3d8] shrink-0"
              >
                {isMuted ? <VolumeX className="w-4 h-4 text-[#e05688]" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </>
          ) : (
            <>
              <span className="text-xs font-semibold text-[#777382] dark:text-[#a69fb8]">
                {isCarousel ? (
                  <>
                    Slide <span className="text-[#f47ca4] font-bold">{currentSlide + 1}</span> of {totalSlides}
                  </>
                ) : (
                  'Single Photo Preview'
                )}
              </span>
              {isCarousel && (
                <button
                  type="button"
                  onClick={() => setAutoSwipe((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#fdeaf1] dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3] hover:bg-[#f47ca4] hover:text-white text-xs font-bold transition-colors"
                >
                  {autoSwipe ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  {autoSwipe ? 'Pause' : 'Auto-Swipe'}
                </button>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
