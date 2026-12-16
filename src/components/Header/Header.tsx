import React, { useState, useEffect } from 'react';
import { ProjectState, ASPECT_RATIOS, AspectRatioType, getCanvasMetrics } from '../../types/scrl';
import { ThemeToggle } from '../ThemeToggle/ThemeToggle';
import { LookSwitcher } from '../ThemeToggle/LookSwitcher';
import { useTheme } from '../../context/ThemeContext';
import { DOOMSDAY_CANVAS_BACKGROUNDS } from '../../data/doomsdayAssets';
import { HorizonLogo } from '../Branding/HorizonLogo';
import {
  Download,
  Smartphone,
  Undo2,
  Redo2,
  Plus,
  Minus,
  Maximize,
  Minimize,
  ArrowLeft,
  SlidersHorizontal,
  X,
  ChevronDown,
  ImagePlus,
  HelpCircle,
} from 'lucide-react';

interface HeaderProps {
  project: ProjectState;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onUpdateAspectRatio: (ratio: AspectRatioType) => void;
  onUpdateSlideCount: (count: number) => void;
  onUpdateBackgroundColor: (color: string) => void;
  onOpenPreview: () => void;
  onOpenExport: () => void;
  onOpenHelp?: () => void;
  onBack?: () => void;
  onOpenPhotos?: () => void;
}

const PRESET_BG_COLORS = [
  '#ffffff',
  '#f8fafc',
  '#fafaf9',
  '#0f172a',
  '#0492c2',
  'linear-gradient(135deg, #f6d365 0%, #fda085 100%)',
  'linear-gradient(135deg, #0492c2 0%, #6366f1 100%)',
  'linear-gradient(135deg, #0f172a 0%, #334155 100%)',
  'linear-gradient(135deg, #fbc2eb 0%, #a6c1ee 100%)',
];

export const Header: React.FC<HeaderProps> = ({
  project,
  canUndo,
  canRedo,
  onUndo,
  onRedo,
  onUpdateAspectRatio,
  onUpdateSlideCount,
  onUpdateBackgroundColor,
  onOpenPreview,
  onOpenExport,
  onOpenHelp,
  onBack,
  onOpenPhotos,
}) => {
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showMobileSettings, setShowMobileSettings] = useState(false);
  const { isDoomsday } = useTheme();
  const metrics = getCanvasMetrics(project);
  const bgSwatches = isDoomsday
    ? [...DOOMSDAY_CANVAS_BACKGROUNDS, '#ffffff']
    : PRESET_BG_COLORS;

  useEffect(() => {
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', handleFsChange);
    return () => document.removeEventListener('fullscreenchange', handleFsChange);
  }, []);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  return (
    <>
      <header
        data-doomsday-surface="panel"
        className={`h-14 sm:h-16 border-b px-2 sm:px-4 md:px-6 flex items-center justify-between z-30 select-none shadow-sm gap-1.5 sm:gap-2 transition-colors duration-200 ${
          isDoomsday
            ? 'bg-[#070b08] border-[#585855]/40'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
        }`}
      >
        {/* Left Section: Back + Brand + Undo/Redo */}
        <div className="flex items-center gap-1 sm:gap-2 md:gap-3 shrink-0">
          {onBack && (
            <button
              onClick={onBack}
              title="Back to Home"
              aria-label="Back to Home"
              className="p-1 sm:px-2 sm:py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:text-scrl-primary hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors flex items-center gap-1 text-xs font-bold shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Home</span>
            </button>
          )}

          <div className="hidden sm:flex items-center gap-1.5 sm:gap-2 shrink-0">
            <HorizonLogo size="sm" className="sm:w-8 sm:h-8" />
            <div className="hidden min-[400px]:block">
              <div className="flex items-center gap-1">
                <span className="text-xs sm:text-sm font-extrabold tracking-tight text-slate-900 dark:text-white leading-none">
                  Horizon
                </span>
                <span className="hidden md:inline text-[9px] uppercase font-bold tracking-widest px-1 py-0.2 rounded-full bg-scrl-light dark:bg-scrl-dark/40 text-scrl-primary border border-scrl-primary/20">
                  Studio
                </span>
              </div>
              <a
                href="https://lightwayco.space"
                target="_blank"
                rel="noopener noreferrer"
                className="hidden lg:inline-block text-[11px] font-medium text-slate-500 dark:text-slate-400 hover:text-scrl-primary dark:hover:text-scrl-accent transition-colors leading-none mt-0.5"
              >
                from LightWayCo
              </a>
            </div>
          </div>

          <div className="hidden sm:block h-4 sm:h-5 w-px bg-slate-200 dark:bg-slate-800 mx-0.5 sm:mx-1" />

          {/* Undo / Redo */}
          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={onUndo}
              disabled={!canUndo}
              title="Undo (Ctrl+Z)"
              aria-label="Undo"
              className="p-1 sm:p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
            >
              <Undo2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
            <button
              onClick={onRedo}
              disabled={!canRedo}
              title="Redo (Ctrl+Y)"
              aria-label="Redo"
              className="p-1 sm:p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-30 transition-colors"
            >
              <Redo2 className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </button>
          </div>
        </div>

        {/* Center Section: Mobile Pill vs Desktop Controls */}
        {/* Mobile Quick Config Pill (< md) */}
        <div className="flex md:hidden items-center justify-center min-w-0">
          <button
            onClick={() => setShowMobileSettings(true)}
            title="Quick Settings: Canvas Ratio & Slides"
            aria-label="Quick Settings"
            className="flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition-colors"
          >
            {metrics.isDirectPhoto ? (
              <>
                <span className="text-scrl-primary">Photo</span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span className="truncate max-w-[78px]">{metrics.slideWidth}×{metrics.slideHeight}</span>
              </>
            ) : (
              <>
                <span className="text-scrl-primary">{project.aspectRatio}</span>
                <span className="text-slate-300 dark:text-slate-600">•</span>
                <span>{project.slideCount}s</span>
              </>
            )}
            <ChevronDown className="w-3 h-3 text-slate-400" />
          </button>
        </div>

        {/* Desktop Controls (>= md) */}
        <div className="hidden md:flex items-center gap-2 lg:gap-3 overflow-x-auto py-1 scrollbar-none">
          {metrics.isDirectPhoto ? (
            <div className="flex items-center gap-2 bg-slate-100 dark:bg-slate-800 px-3 py-1 rounded-xl shrink-0 text-xs">
              <span className="font-bold text-scrl-primary">Direct Photo Mode</span>
              <span className="text-slate-400 font-mono text-[11px]">
                {metrics.slideWidth} × {metrics.slideHeight} px
              </span>
              <button
                onClick={() => onUpdateSlideCount(1)}
                title="Switch to slide-based carousel canvas"
                className="ml-1 px-2 py-0.5 rounded-lg bg-white dark:bg-slate-700 text-slate-700 dark:text-slate-200 font-bold text-[11px] hover:text-scrl-primary shadow-xs transition-colors"
              >
                Use Slides
              </button>
            </div>
          ) : (
            <>
              {/* Aspect Ratio Selector */}
              <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-xl shrink-0">
                {(Object.keys(ASPECT_RATIOS) as AspectRatioType[]).map((r) => {
                  const isSelected = project.aspectRatio === r;
                  return (
                    <button
                      key={r}
                      onClick={() => onUpdateAspectRatio(r)}
                      className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                        isSelected
                          ? 'bg-white dark:bg-slate-700 text-scrl-primary shadow-sm'
                          : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                      }`}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>

              <div className="hidden lg:block h-5 w-px bg-slate-200 dark:bg-slate-800" />

              {/* Slide Count Stepper */}
              <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-xl text-xs font-bold text-slate-700 dark:text-slate-300 shrink-0">
                <span className="text-[11px] text-slate-400 font-medium">Slides:</span>
                <button
                  onClick={() => onUpdateSlideCount(Math.max(0, project.slideCount - 1))}
                  disabled={project.slideCount <= 0}
                  title={project.slideCount === 1 ? 'Switch to 0 Slides (Direct Photo)' : 'Remove Slide'}
                  className="w-5 h-5 flex items-center justify-center rounded-md hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="w-4 text-center font-extrabold text-scrl-primary">
                  {project.slideCount}
                </span>
                <button
                  onClick={() => onUpdateSlideCount(Math.min(10, project.slideCount + 1))}
                  disabled={project.slideCount >= 10}
                  title="Add Slide"
                  className="w-5 h-5 flex items-center justify-center rounded-md hover:bg-white dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 disabled:opacity-30"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </>
          )}

          <div className="hidden xl:block h-5 w-px bg-slate-200 dark:bg-slate-800" />

          {/* Canvas Background Color */}
          <div className="hidden xl:flex items-center gap-1.5 shrink-0">
            {bgSwatches.map((color) => (
              <button
                key={color}
                onClick={() => onUpdateBackgroundColor(color)}
                className={`w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 transition-transform ${
                  project.backgroundColor === color ? 'scale-125 ring-2 ring-scrl-primary ring-offset-1' : ''
                }`}
                style={{ background: color }}
              />
            ))}
            <input
              type="color"
              value={project.backgroundColor.startsWith('#') ? project.backgroundColor : '#0492c2'}
              onChange={(e) => onUpdateBackgroundColor(e.target.value)}
              className="w-5 h-5 rounded-full border border-slate-300 dark:border-slate-600 cursor-pointer overflow-hidden p-0"
              title="Custom background color"
            />
          </div>
        </div>

        {/* Right Actions: Look Switcher, Help, Theme Toggle, Preview, Export */}
        <div className="flex items-center gap-1 sm:gap-2 shrink-0">
          <div className="hidden lg:block">
            <LookSwitcher compact />
          </div>

          {onOpenHelp && (
            <button
              onClick={onOpenHelp}
              data-action="open-help"
              title="Help & Quick Tutorial"
              aria-label="Help & Tutorial"
              className="flex items-center gap-1 p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl text-slate-600 dark:text-slate-300 hover:text-scrl-primary dark:hover:text-scrl-accent hover:bg-slate-100 dark:hover:bg-slate-800 font-semibold text-xs transition-colors shrink-0"
            >
              <HelpCircle className="w-4 h-4" />
              <span className="hidden sm:inline">Help</span>
            </button>
          )}

          <ThemeToggle />

          {/* Desktop Fullscreen Toggle */}
          <button
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit Fullscreen' : 'Enter Desktop Fullscreen'}
            className="hidden md:flex p-2 rounded-xl text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </button>

          {/* Instagram Swipe Preview Button (carousel mode only) */}
          {!metrics.isDirectPhoto && (
            <button
              onClick={onOpenPreview}
              title="Preview Carousel"
              className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-bold text-xs transition-colors shrink-0"
            >
              <Smartphone className="w-3.5 h-3.5 text-scrl-primary" />
              <span className="hidden sm:inline">Preview</span>
            </button>
          )}

          {/* Export Button */}
          <button
            onClick={onOpenExport}
            className="flex items-center gap-1 sm:gap-1.5 px-3 sm:px-4 py-1.5 rounded-xl bg-scrl-primary hover:bg-scrl-hover text-white font-bold text-xs shadow-md shadow-scrl-primary/25 transition-all hover:scale-105 active:scale-95 shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span className="hidden min-[360px]:inline">Export</span>
          </button>
        </div>
      </header>

      {/* Mobile Project Settings Bottom Sheet */}
      {showMobileSettings && (
        <div className="md:hidden fixed inset-0 z-50 flex flex-col justify-end bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className="absolute inset-0"
            onClick={() => setShowMobileSettings(false)}
          />
          <div className="relative bg-white dark:bg-slate-900 rounded-t-3xl border-t border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-2xl animate-in slide-in-from-bottom duration-200 max-h-[85vh] overflow-y-auto">
            {/* Sheet Handle */}
            <div className="w-12 h-1.5 bg-slate-200 dark:bg-slate-700 rounded-full mx-auto" />

            <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-slate-800">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-4 h-4 text-scrl-primary" />
                <h3 className="text-sm font-bold text-slate-900 dark:text-white">Canvas Settings</h3>
              </div>
              <button
                onClick={() => setShowMobileSettings(false)}
                aria-label="Close settings"
                className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Mode / Aspect Ratio Options */}
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400 block mb-2">
                Editing Mode &amp; Aspect Ratio
              </label>
              <button
                onClick={() => onUpdateSlideCount(0)}
                className={`w-full mb-2.5 p-2.5 rounded-xl border text-left transition-all flex items-center justify-between ${
                  metrics.isDirectPhoto
                    ? 'border-scrl-primary bg-scrl-light/40 dark:bg-scrl-dark/20 text-scrl-primary font-bold'
                    : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <span className="text-xs font-bold">Direct Photo Mode (0 Slides)</span>
                <span className="text-[10px] opacity-80">{metrics.slideWidth}×{metrics.slideHeight}</span>
              </button>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(ASPECT_RATIOS) as AspectRatioType[]).map((r) => {
                  const isSelected = !metrics.isDirectPhoto && project.aspectRatio === r;
                  const cfg = ASPECT_RATIOS[r];
                  return (
                    <button
                      key={r}
                      onClick={() => {
                        if (metrics.isDirectPhoto) onUpdateSlideCount(1);
                        onUpdateAspectRatio(r);
                      }}
                      className={`p-2.5 rounded-xl border text-center transition-all ${
                        isSelected
                          ? 'border-scrl-primary bg-scrl-light/40 dark:bg-scrl-dark/20 text-scrl-primary font-bold'
                          : 'border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <span className="text-xs font-bold block">{r}</span>
                      <span className="text-[10px] text-slate-400 block truncate">{cfg.label.split(' ')[1] || ''}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Slide Count */}
            {!metrics.isDirectPhoto && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <label className="text-xs font-bold text-slate-600 dark:text-slate-400">
                    Carousel Slides ({project.slideCount})
                  </label>
                </div>
                <div className="flex items-center justify-between bg-slate-100 dark:bg-slate-800 p-2 rounded-2xl">
                  <button
                    onClick={() => onUpdateSlideCount(Math.max(0, project.slideCount - 1))}
                    disabled={project.slideCount <= 0}
                    className="w-9 h-9 rounded-xl bg-white dark:bg-slate-700 flex items-center justify-center shadow-sm disabled:opacity-30"
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <span className="text-base font-extrabold text-scrl-primary">
                    {project.slideCount} Slides
                  </span>
                  <button
                    onClick={() => onUpdateSlideCount(Math.min(10, project.slideCount + 1))}
                    disabled={project.slideCount >= 10}
                    className="w-9 h-9 rounded-xl bg-white dark:bg-slate-700 flex items-center justify-center shadow-sm disabled:opacity-30"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </div>
            )}

            {/* Theme Look Switcher on Mobile */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-bold text-slate-600 dark:text-slate-400">
                App Look
              </span>
              <LookSwitcher compact />
            </div>

            {/* Canvas Background Color */}
            <div>
              <label className="text-xs font-bold text-slate-600 dark:text-slate-400 block mb-2">
                Canvas Background Color
              </label>
              <div className="flex items-center gap-2 flex-wrap">
                {bgSwatches.map((color) => (
                  <button
                    key={color}
                    onClick={() => onUpdateBackgroundColor(color)}
                    className={`w-7 h-7 rounded-full border border-slate-300 dark:border-slate-600 transition-transform ${
                      project.backgroundColor === color ? 'scale-110 ring-2 ring-scrl-primary ring-offset-1' : ''
                    }`}
                    style={{ background: color }}
                  />
                ))}
                <input
                  type="color"
                  value={project.backgroundColor.startsWith('#') ? project.backgroundColor : '#0492c2'}
                  onChange={(e) => onUpdateBackgroundColor(e.target.value)}
                  className="w-7 h-7 rounded-full border border-slate-300 dark:border-slate-600 cursor-pointer p-0"
                />
              </div>
            </div>

            <button
              onClick={() => setShowMobileSettings(false)}
              className="w-full py-3 rounded-2xl bg-scrl-primary text-white font-bold text-xs shadow-md mt-2"
            >
              Apply Settings
            </button>
          </div>
        </div>
      )}
    </>
  );
};
