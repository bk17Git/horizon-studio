import React, { useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  X,
  Image as ImageIcon,
  Film,
  ImagePlus,
  Monitor,
  ArrowRight,
  HardDrive,
} from 'lucide-react';
import { AspectRatioType, ASPECT_RATIOS } from '../../types/scrl';
import { DOOMSDAY_CANVAS_BACKGROUNDS } from '../../data/doomsdayAssets';
import { readImageFileAsset, setPendingDirectPhoto } from '../../platform/media';
import { trackEvent } from '../../utils/analytics';

export type CreateProjectTab = 'photo' | 'video';

interface NewProjectModalProps {
  initialTab?: CreateProjectTab;
  selectedRatio: AspectRatioType;
  setSelectedRatio: (r: AspectRatioType) => void;
  slideCount: number;
  setSlideCount: (n: number) => void;
  bgColor: string;
  setBgColor: (c: string) => void;
  isDoomsday: boolean;
  onClose: () => void;
}

const VIDEO_PRESETS: { ratio: AspectRatioType; title: string; subtitle: string; dims: string }[] = [
  { ratio: '9:16', title: 'Reel / Short', subtitle: 'Instagram Reels, TikTok, Shorts', dims: '1080 × 1920' },
  { ratio: '4:5', title: 'Social Feed', subtitle: 'Portrait Feed Video', dims: '1080 × 1350' },
  { ratio: '1:1', title: 'Square', subtitle: 'Classic 1:1 Video', dims: '1080 × 1080' },
  { ratio: '16:9', title: 'Landscape', subtitle: 'YouTube & Widescreen', dims: '1920 × 1080' },
];

/**
 * Unified Create New Project chooser giving Photo/Carousel and Video equal prominence.
 */
export const NewProjectModal: React.FC<NewProjectModalProps> = ({
  initialTab = 'photo',
  selectedRatio,
  setSelectedRatio,
  slideCount,
  setSlideCount,
  bgColor,
  setBgColor,
  isDoomsday,
  onClose,
}) => {
  const navigate = useNavigate();
  const [tab, setTab] = useState<CreateProjectTab>(initialTab);
  const [videoRatio, setVideoRatio] = useState<AspectRatioType>('9:16');
  const [isLoadingDirectPhoto, setIsLoadingDirectPhoto] = useState(false);
  const directPhotoInputRef = useRef<HTMLInputElement>(null);

  const modalBgSwatches = isDoomsday
    ? [...DOOMSDAY_CANVAS_BACKGROUNDS, '#ffffff']
    : [
        '#ffffff',
        '#f8fafc',
        '#0f172a',
        '#0492c2',
        'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
        'linear-gradient(135deg, #0492c2 0%, #6366f1 100%)',
        'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)',
      ];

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

  const activeRing = isDoomsday
    ? 'border-[#4ade80] bg-[#152416]'
    : 'border-[#0492c2] bg-[#0492c2]/5 dark:bg-[#0492c2]/15';

  return (
    <div
      onClick={onClose}
      className="horizon-modal-backdrop fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/65 backdrop-blur-sm sm:p-4"
    >
      <div
        data-modal="new-project"
        onClick={(e) => e.stopPropagation()}
        className={`horizon-modal-card relative w-full max-w-lg rounded-t-3xl sm:rounded-3xl shadow-2xl p-6 sm:p-7 border max-h-[92dvh] overflow-y-auto ${
          isDoomsday
            ? 'bg-[#090d0a] border-[#585855]/50 text-[#DBD8CC]'
            : 'bg-white dark:bg-slate-900 border-slate-100 dark:border-slate-800 text-slate-900 dark:text-slate-100'
        }`}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close new project dialog"
          className="absolute top-4 right-4 w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="mb-4">
          <h2 className="text-xl font-extrabold tracking-tight">Create New Project</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Choose Photo / Carousel or Video—both stay stored locally on your device.
          </p>
        </div>

        {/* Equal Photo / Carousel vs Video Switcher */}
        <div
          className={`grid grid-cols-2 gap-1.5 p-1 rounded-2xl border mb-5 ${
            isDoomsday
              ? 'bg-[#050606] border-[#585855]/45'
              : 'bg-slate-100 dark:bg-slate-800/80 border-slate-200 dark:border-slate-700'
          }`}
        >
          <button
            type="button"
            data-create-tab="photo"
            onClick={() => setTab('photo')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              tab === 'photo'
                ? isDoomsday
                  ? 'bg-[#1D761C] text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-[#0492c2] dark:text-[#38bdf8] shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            Photo &amp; Carousel
          </button>
          <button
            type="button"
            data-create-tab="video"
            onClick={() => setTab('video')}
            className={`flex items-center justify-center gap-2 py-2.5 rounded-xl text-xs sm:text-sm font-bold transition-all ${
              tab === 'video'
                ? isDoomsday
                  ? 'bg-[#1D761C] text-white shadow-sm'
                  : 'bg-white dark:bg-slate-900 text-[#0492c2] dark:text-[#38bdf8] shadow-sm'
                : 'text-slate-500 dark:text-slate-400'
            }`}
          >
            <Film className="w-4 h-4" />
            Video Project
          </button>
        </div>

        {tab === 'photo' ? (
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
                className={`w-full p-3.5 rounded-2xl border-2 flex items-center gap-3 text-left transition-all active:scale-[0.99] disabled:opacity-60 ${
                  isDoomsday
                    ? 'border-[#1D761C]/60 hover:border-[#4ade80] bg-[#152416]/60'
                    : 'border-[#0492c2]/35 hover:border-[#0492c2] bg-[#0492c2]/5 dark:bg-[#0492c2]/15'
                }`}
              >
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 ${
                    isDoomsday ? 'bg-[#1D761C]' : 'bg-[#0492c2]'
                  }`}
                >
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
                  <span className={`text-[10px] font-semibold ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`}>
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
                        isActive
                          ? activeRing
                          : isDoomsday
                            ? 'border-[#585855]/45'
                            : 'border-slate-200 dark:border-slate-700'
                      }`}
                    >
                      <div
                        className={`mx-auto border-2 rounded-sm mb-1.5 ${
                          isActive
                            ? isDoomsday ? 'border-[#4ade80]' : 'border-[#0492c2]'
                            : 'border-slate-300 dark:border-slate-600'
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
                  className={`flex-1 h-2 rounded-lg cursor-pointer ${
                    isDoomsday ? 'accent-[#4ade80] bg-[#152416]' : 'accent-[#0492c2] bg-slate-200 dark:bg-slate-700'
                  }`}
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
                {modalBgSwatches.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setBgColor(c)}
                    className={`w-7 h-7 rounded-full border-2 transition-all ${
                      bgColor === c
                        ? isDoomsday ? 'border-[#4ade80] scale-110' : 'border-[#0492c2] scale-110'
                        : 'border-slate-200 dark:border-slate-700'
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
              className={`horizon-cta-shine w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-white font-bold text-sm shadow-lg transition-all active:scale-[0.98] ${
                isDoomsday
                  ? 'bg-[#1D761C] hover:bg-[#155e14] border border-[#4ade80]/30'
                  : 'bg-[#0492c2] hover:bg-[#037ea8]'
              }`}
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
                        : isDoomsday
                          ? 'border-[#585855]/45 hover:border-[#4ade80]/50'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <div
                        className={`border-2 rounded-sm ${
                          isActive
                            ? isDoomsday ? 'border-[#4ade80]' : 'border-[#0492c2]'
                            : 'border-slate-300 dark:border-slate-600'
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

            <div
              className={`flex items-start gap-2.5 p-3 rounded-2xl border text-[11px] ${
                isDoomsday
                  ? 'bg-[#050606] border-[#585855]/40 text-[#a3aba2]'
                  : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400'
              }`}
            >
              <HardDrive className="w-4 h-4 shrink-0 text-[#0492c2] mt-0.5" />
              <span>
                Videos stay strictly on your device—trim, grade with 3D LUTs, add text &amp; audio, and export MP4 right in your browser.
              </span>
            </div>

            <button
              type="button"
              data-action="start-video-studio"
              onClick={handleStartVideoProject}
              className={`horizon-cta-shine w-full flex items-center justify-center gap-2 px-6 py-3.5 rounded-2xl text-white font-bold text-sm shadow-lg transition-all active:scale-[0.98] ${
                isDoomsday
                  ? 'bg-[#1D761C] hover:bg-[#155e14] border border-[#4ade80]/30'
                  : 'bg-[#0492c2] hover:bg-[#037ea8]'
              }`}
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
