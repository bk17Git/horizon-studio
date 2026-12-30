import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Image as ImageIcon,
  Film,
  ImagePlus,
  Monitor,
  ArrowRight,
  ArrowLeft,
  HardDrive,
  Sparkles,
  Calendar,
} from 'lucide-react';
import { AspectRatioType, ASPECT_RATIOS } from '../../types/scrl';
import { readImageFileAsset, setPendingDirectPhoto } from '../../platform/media';
import { trackEvent } from '../../utils/analytics';

export type CreateProjectTab = 'chooser' | 'photo' | 'video';

interface NewProjectModalProps {
  initialTab?: CreateProjectTab;
  selectedRatio: AspectRatioType;
  setSelectedRatio: (r: AspectRatioType) => void;
  slideCount: number;
  setSlideCount: (n: number) => void;
  bgColor: string;
  setBgColor: (c: string) => void;
  onClose: () => void;
}

const VIDEO_PRESETS: { ratio: AspectRatioType; title: string; subtitle: string; dims: string }[] = [
  { ratio: '9:16', title: 'Reel / Short', subtitle: 'Instagram Reels, TikTok, Shorts', dims: '1080 × 1920' },
  { ratio: '4:5', title: 'Social Feed', subtitle: 'Portrait Feed Video', dims: '1080 × 1350' },
  { ratio: '1:1', title: 'Square', subtitle: 'Classic 1:1 Video', dims: '1080 × 1080' },
  { ratio: '16:9', title: 'Landscape', subtitle: 'YouTube & Widescreen', dims: '1920 × 1080' },
];

const MODAL_BG_SWATCHES = [
  '#ffffff',
  '#f8fafc',
  '#0f172a',
  '#0492c2',
  'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
  'linear-gradient(135deg, #0492c2 0%, #6366f1 100%)',
  'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)',
];

/**
 * Unified Create New Project chooser giving Photo/Carousel and Video equal prominence.
 */
export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  initialTab = 'chooser',
  selectedRatio,
  setSelectedRatio,
  slideCount,
  setSlideCount,
  bgColor,
  setBgColor,
  onClose,
}) => {
  const navigate = useNavigate();
  const [step, setStep] = useState<CreateProjectTab>(initialTab);
  const [videoRatio, setVideoRatio] = useState<AspectRatioType>('9:16');
  const [isLoadingDirectPhoto, setIsLoadingDirectPhoto] = useState(false);
  const directPhotoInputRef = useRef<HTMLInputElement>(null);

  const handleDirectPhotoPick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setIsLoadingDirectPhoto(true);
    try {
      const asset = await readImageFileAsset(file);
      if (!asset) return;
      setPendingDirectPhoto(asset);
      trackEvent('start_project', { aspect_ratio: 'direct', slide_count: 0 });
      navigate(`/editor?${new URLSearchParams({ slides: '0', bg: bgColor }).toString()}`);
    } finally {
      setIsLoadingDirectPhoto(false);
    }
  };

  const handleStartPhotoProject = () => {
    setPendingDirectPhoto(null);
    trackEvent('start_project', {
      aspect_ratio: slideCount === 0 ? 'direct' : selectedRatio,
      slide_count: slideCount,
    });
    navigate(
      `/editor?${new URLSearchParams({
        ratio: selectedRatio,
        slides: String(slideCount),
        bg: bgColor,
      }).toString()}`
    );
  };

  const handleStartVideoProject = () => {
    trackEvent('start_video_project', { aspect_ratio: videoRatio });
    navigate(`/video?${new URLSearchParams({ ratio: videoRatio }).toString()}`);
  };

  const activeRing = 'border-[#0492c2] bg-[#0492c2]/5 dark:bg-[#0492c2]/15';

  return (
    <div
      onClick={onClose}
      className="horizon-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm sm:p-4"
    >
      <div
        data-modal="new-project"
        onClick={(e) => e.stopPropagation()}
        className="horizon-modal-card relative w-full max-w-lg rounded-t-3xl sm:rounded-3xl p-6 sm:p-7 max-h-[92dvh] overflow-y-auto horizon-glass-strong text-slate-900 dark:text-slate-100"
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close new project dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-5 pr-8">
          {step !== 'chooser' && (
            <button
              type="button"
              data-action="create-modal-back"
              onClick={() => setStep('chooser')}
              className="inline-flex items-center gap-1 text-xs font-bold text-[#0492c2] dark:text-[#38bdf8] hover:underline mb-2"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              All Options
            </button>
          )}
          <h2 className="text-xl font-extrabold tracking-tight">
            {step === 'chooser'
              ? 'Create New Project'
              : step === 'photo'
                ? 'Photo & Carousel Setup'
                : 'Video Project Setup'}
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            {step === 'chooser'
              ? 'Pick where you want to start—everything saves locally on your device.'
              : step === 'photo'
                ? 'Choose a gallery photo, aspect ratio, slides, and background.'
                : 'Pick your video aspect ratio and jump into the timeline studio.'}
          </p>
        </div>

        {step === 'chooser' ? (
          <div data-create-chooser className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-create-option="ideas"
              onClick={() => {
                onClose();
                navigate('/ideas');
              }}
              className="group p-4 rounded-2xl horizon-glass-inset hover:border-[#0492c2]/55 text-left transition-all active:scale-[0.98] flex flex-col gap-3"
            >
              <span className="w-10 h-10 rounded-xl bg-violet-500/15 text-violet-600 dark:text-violet-300 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Sparkles className="w-5 h-5" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-extrabold leading-snug">Start from idea creation</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Hooks, niche prompts &amp; script drafts
                </p>
              </div>
            </button>

            <button
              type="button"
              data-create-option="photos"
              onClick={() => setStep('photo')}
              className="group p-4 rounded-2xl horizon-glass-inset hover:border-[#0492c2]/55 text-left transition-all active:scale-[0.98] flex flex-col gap-3"
            >
              <span className="w-10 h-10 rounded-xl bg-[#0492c2]/15 text-[#0492c2] dark:text-[#38bdf8] flex items-center justify-center group-hover:scale-105 transition-transform">
                <ImageIcon className="w-5 h-5" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-extrabold leading-snug">Edit photos</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Single photo or multi-slide carousel
                </p>
              </div>
            </button>

            <button
              type="button"
              data-create-option="videos"
              onClick={() => setStep('video')}
              className="group p-4 rounded-2xl horizon-glass-inset hover:border-[#0492c2]/55 text-left transition-all active:scale-[0.98] flex flex-col gap-3"
            >
              <span className="w-10 h-10 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-300 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Film className="w-5 h-5" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-extrabold leading-snug">Edit videos</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Reels, Shorts, LUT grading &amp; MP4
                </p>
              </div>
            </button>

            <button
              type="button"
              data-create-option="schedule"
              onClick={() => {
                onClose();
                navigate('/calendar');
              }}
              className="group p-4 rounded-2xl horizon-glass-inset hover:border-[#0492c2]/55 text-left transition-all active:scale-[0.98] flex flex-col gap-3"
            >
              <span className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-300 flex items-center justify-center group-hover:scale-105 transition-transform">
                <Calendar className="w-5 h-5" />
              </span>
              <div className="space-y-0.5">
                <p className="text-sm font-extrabold leading-snug">Schedule your post</p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                  Monthly calendar, .ics &amp; publish queue
                </p>
              </div>
            </button>
          </div>
        ) : step === 'photo' ? (
          <div className="space-y-5">
            {/* Direct Gallery Photo Mode (0 Slides) */}
            <div>
              <input
                ref={directPhotoInputRef}
                type="file"
                accept="image/*"
                data-input="direct-photo-file"
                onChange={handleDirectPhotoPick}
                className="hidden"
              />
              <button
                type="button"
                data-action="direct-photo-open"
                disabled={isLoadingDirectPhoto}
                onClick={() => directPhotoInputRef.current?.click()}
                className="w-full p-3.5 rounded-2xl border-2 flex items-center gap-3 text-left transition-all active:scale-[0.99] disabled:opacity-60 border-[#0492c2]/35 hover:border-[#0492c2] bg-[#0492c2]/5 dark:bg-[#0492c2]/15"
              >
                <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 bg-[#0492c2]">
                  <ImagePlus className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold">Edit a Photo from Gallery</p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Direct 0-slide mode · auto-fits your photo size
                  </p>
                </div>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
              </button>
            </div>

            {/* Aspect Ratio */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Aspect Ratio
                </label>
                {slideCount === 0 && (
                  <span className="text-[10px] font-semibold text-[#0492c2]">
                    Auto-fits photo
                  </span>
                )}
              </div>
              <div className="grid grid-cols-5 gap-2">
                {(Object.keys(ASPECT_RATIOS) as AspectRatioType[]).map((r) => {
                  const cfg = ASPECT_RATIOS[r];
                  const isActive = selectedRatio === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => setSelectedRatio(r)}
                      className={`p-2 rounded-xl border-2 text-center transition-all ${
                        isActive ? activeRing : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div
                        className={`mx-auto border-2 rounded-sm mb-1.5 ${
                          isActive ? 'border-[#0492c2]' : 'border-slate-300 dark:border-slate-600'
                        }`}
                        style={{
                          width: `${Math.min(24, 24 * cfg.ratio)}px`,
                          height: `${Math.min(24, 24 / cfg.ratio)}px`,
                        }}
                      />
                      <span className="text-[11px] font-bold">{r}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Slide Count */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 block">
                Slides ({slideCount === 0 ? 'Direct Photo' : slideCount === 1 ? 'Single Slide' : `${slideCount} Slides`})
              </label>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  data-input="slide-count"
                  min={0}
                  max={10}
                  value={slideCount}
                  onChange={(e) => setSlideCount(Number(e.target.value))}
                  className="flex-1 h-2 rounded-lg cursor-pointer accent-[#0492c2] bg-slate-200 dark:bg-slate-700"
                />
                <div className="w-10 h-9 rounded-xl bg-slate-100 dark:bg-slate-800 flex items-center justify-center font-extrabold text-sm">
                  {slideCount}
                </div>
              </div>
            </div>

            {/* Background */}
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2 block">
                Background
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {MODAL_BG_SWATCHES.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBgColor(c)}
                    className={`w-7 h-7 rounded-full border-2 transition-all ${
                      bgColor === c ? 'border-[#0492c2] scale-110' : 'border-slate-200 dark:border-slate-700'
                    }`}
                    style={{ background: c }}
                  />
                ))}
                <input
                  type="color"
                  aria-label="Custom background color"
                  value={bgColor.startsWith('#') ? bgColor : '#0492c2'}
                  onChange={(e) => setBgColor(e.target.value)}
                  className="w-7 h-7 rounded-full border-2 border-slate-200 dark:border-slate-700 cursor-pointer p-0 overflow-hidden"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={handleStartPhotoProject}
              className="horizon-cta-shine w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-white font-bold text-sm shadow-lg transition-all active:scale-[0.98] bg-[#0492c2] hover:bg-[#037ea8]"
            >
              <Monitor className="w-4 h-4" />
              Open Photo Editor
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        ) : (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-3">
              {VIDEO_PRESETS.map((preset) => {
                const cfg = ASPECT_RATIOS[preset.ratio];
                const isActive = videoRatio === preset.ratio;
                return (
                  <button
                    key={preset.ratio}
                    type="button"
                    data-video-preset={preset.ratio}
                    onClick={() => setVideoRatio(preset.ratio)}
                    className={`p-3.5 rounded-2xl border-2 text-left transition-all flex flex-col gap-2 ${
                      isActive
                        ? activeRing
                        : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`border-2 rounded-sm ${
                          isActive ? 'border-[#0492c2]' : 'border-slate-300 dark:border-slate-600'
                        }`}
                        style={{
                          width: `${Math.min(28, 28 * cfg.ratio)}px`,
                          height: `${Math.min(28, 28 / cfg.ratio)}px`,
                        }}
                      />
                      <span className="text-[10px] font-mono font-bold text-slate-400">{preset.ratio}</span>
                    </div>
                    <div>
                      <p className="text-sm font-bold leading-tight">{preset.title}</p>
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">{preset.dims}</p>
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="flex items-start gap-2.5 p-3 rounded-2xl border text-[11px] bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400">
              <HardDrive className="w-4 h-4 shrink-0 text-[#0492c2] mt-0.5" />
              <span>
                Videos stay strictly on your device—trim, grade with 3D LUTs, add text &amp; audio, and export MP4 right in your browser.
              </span>
            </div>

            <button
              type="button"
              data-action="start-video-studio"
              onClick={handleStartVideoProject}
              className="horizon-cta-shine w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-white font-bold text-sm shadow-lg transition-all active:scale-[0.98] bg-[#0492c2] hover:bg-[#037ea8]"
            >
              <Film className="w-4 h-4" />
              Open Video Studio ({videoRatio})
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
