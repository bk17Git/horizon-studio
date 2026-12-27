import React, { useState, useEffect } from 'react';
import {
  X,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Move,
  Sparkles,
  Download,
  HelpCircle,
  CheckCircle2,
} from 'lucide-react';

interface TutorialModalProps {
  isFirstTime?: boolean;
  onClose: () => void;
}

interface TutorialStep {
  badge: string;
  title: string;
  subtitle: string;
  icon: React.FC<{ className?: string }>;
  accentClass: string;
  tips: { heading: string; detail: string }[];
}

const TUTORIAL_STEPS: TutorialStep[] = [
  {
    badge: 'Step 1 of 4 · Canvas & Photos',
    title: 'Single Photo or Multi-Slide Carousel',
    subtitle: 'Start with 1 frame or expand up to 10 connected Instagram carousel slides.',
    icon: ImagePlus,
    accentClass: 'bg-[#fdeaf1] dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3]',
    tips: [
      {
        heading: 'Add Your Photos',
        detail: 'Tap "+ Add Photos" or open the Photos tab to upload images from your gallery or pick sample shots.',
      },
      {
        heading: 'Add or Delete Slides Anytime',
        detail: 'Use "+ Add Slide" above your canvas to turn one frame into a carousel, or "Delete Slide" to remove extra slides.',
      },
      {
        heading: 'Quick Canvas Settings',
        detail: 'Change aspect ratio (4:5 Portrait, 1:1 Square, 9:16 Stories, 16:9 Wide) or background color from the top bar.',
      },
    ],
  },
  {
    badge: 'Step 2 of 4 · Touch & Mouse Editing',
    title: 'Move, Resize, Crop & Rotate Freely',
    subtitle: 'Full direct-touch control built for phones, tablets, and desktop screens.',
    icon: Move,
    accentClass: 'bg-indigo-500/15 text-indigo-600 dark:text-indigo-400',
    tips: [
      {
        heading: 'Drag Anywhere, Including Across Slides',
        detail: 'Drag any photo with 1 finger or mouse. Dragging near the left or right screen edge scrolls between slides automatically.',
      },
      {
        heading: 'Resize & Two-Finger Pinch',
        detail: 'Pull any blue corner or side handle to resize, or pinch and twist with two fingers on touch devices.',
      },
      {
        heading: 'Crop, Rotate & Delete',
        detail: 'Tap a photo for the top Crop & Replace bar, or use the blue Rotate and red Delete buttons directly above the selection box.',
      },
    ],
  },
  {
    badge: 'Step 3 of 4 · Filters & Adjustments',
    title: 'Collage Grids, 3D LUTs & Photo Controls',
    subtitle: 'All photo, filter, and layout tools work free with zero watermarks.',
    icon: Sparkles,
    accentClass: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    tips: [
      {
        heading: 'Interactive Collage Grids',
        detail: 'Open Grids to place multi-photo layouts onto a slide, then tap any slot and press "Replace" to insert your photo.',
      },
      {
        heading: '20 Film Filters & Fine Adjustments',
        detail: 'Apply 3D LUT color grades in Filters, and adjust Exposure, Highlights, Shadows, Warmth, Grain, Vignette, or Chroma Key in Adjust.',
      },
      {
        heading: 'Slide Down Mobile Tool Sheet',
        detail: 'Swipe down on the top grab bar of any mobile tool sheet (or tap ×) to tuck panels out of your way.',
      },
    ],
  },
  {
    badge: 'Step 4 of 4 · Preview & Export',
    title: 'Preview Swipe Flow & Save All Slides',
    subtitle: 'Check slide alignment before posting and save high-resolution images.',
    icon: Download,
    accentClass: 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400',
    tips: [
      {
        heading: 'Instagram Swipe Simulator',
        detail: 'Tap "Preview" in the top bar to test swiping through your finished slides in a realistic phone frame.',
      },
      {
        heading: 'Save All Carousel Slides',
        detail: 'Tap "Export" -> "Save All Carousel Slides" to save every sliced HD photo in order (or download a bundled ZIP / wide Panorama).',
      },
      {
        heading: 'Reopen Guide Anytime',
        detail: 'Need a refresher later? Tap the Help (?) button in the top navigation bar at any time.',
      },
    ],
  },
];

export const TutorialModal: React.FC<TutorialModalProps> = ({ isFirstTime = false, onClose }) => {
  const [stepIndex, setStepIndex] = useState(0);
  const current = TUTORIAL_STEPS[stepIndex];
  const Icon = current.icon;
  const isFirst = stepIndex === 0;
  const isLast = stepIndex === TUTORIAL_STEPS.length - 1;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' && !isLast) setStepIndex((i) => i + 1);
      if (e.key === 'ArrowLeft' && !isFirst) setStepIndex((i) => i - 1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, isFirst, isLast]);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Horizon Quick Start Tutorial"
      data-modal="tutorial"
      className="horizon-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/75 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="horizon-modal-card relative w-full max-w-lg max-h-[90dvh] overflow-y-auto bg-white dark:bg-[#171324] rounded-[2rem] shadow-morfy border border-[#ece8f1] dark:border-[#2a233d] p-5 sm:p-7 flex flex-col"
      >
        {/* Top Header */}
        <div key={stepIndex} className="horizon-panel-enter">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2.5">
            <div className={`w-10 h-10 rounded-2xl flex items-center justify-center shrink-0 ${current.accentClass}`}>
              <Icon className="w-5 h-5" />
            </div>
            <div>
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-[#e05688] dark:text-[#f9a6c3]">
                <HelpCircle className="w-3 h-3" />
                {isFirstTime ? 'Welcome to Horizon · ' : ''}
                {current.badge}
              </span>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white leading-snug">
                {current.title}
              </h2>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close tutorial"
            className="w-8 h-8 rounded-full flex items-center justify-center bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500 dark:text-slate-300 shrink-0 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Subtitle */}
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 leading-relaxed mb-4">
          {current.subtitle}
        </p>

        {/* Actionable Tips Cards */}
        <div className="space-y-2.5 mb-5">
          {current.tips.map((tip, i) => (
            <div
              key={i}
              className="p-3 sm:p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/70 flex items-start gap-2.5"
            >
              <div className="w-5 h-5 rounded-full bg-[#fdeaf1] dark:bg-[#341a2b] text-[#e05688] dark:text-[#f9a6c3] text-[11px] font-extrabold flex items-center justify-center shrink-0 mt-0.5">
                {i + 1}
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-slate-800 dark:text-slate-100">
                  {tip.heading}
                </h3>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 mt-0.5 leading-relaxed">
                  {tip.detail}
                </p>
              </div>
            </div>
          ))}
        </div>
        </div>

        {/* Progress Dots */}
        <div className="flex items-center justify-center gap-2 mb-4">
          {TUTORIAL_STEPS.map((s, idx) => (
            <button
              key={s.badge}
              onClick={() => setStepIndex(idx)}
              aria-label={`Go to tutorial step ${idx + 1}`}
              className={`h-2 rounded-full transition-all ${
                idx === stepIndex
                  ? 'w-7 bg-[#f47ca4]'
                  : 'w-2 bg-[#ece8f1] dark:bg-[#2a233d] hover:bg-[#e0d8ea]'
              }`}
            />
          ))}
        </div>

        {/* Footer Navigation Controls */}
        <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100 dark:border-slate-800">
          {isFirst ? (
            <button
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl text-xs font-semibold text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              Skip Tour
            </button>
          ) : (
            <button
              onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
              className="flex items-center gap-1 px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          )}

          {!isLast ? (
            <button
              onClick={() => setStepIndex((i) => Math.min(TUTORIAL_STEPS.length - 1, i + 1))}
              data-action="tutorial-next"
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8] hover:opacity-95 text-white text-xs sm:text-sm font-bold shadow-morfy-rose transition-all active:scale-95"
            >
              <span>Next</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              onClick={onClose}
              data-action="tutorial-finish"
              className="flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-bold shadow-md shadow-emerald-600/25 transition-all active:scale-95"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>Start Creating</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
