import React, { useState, useEffect, useRef } from 'react';
import { ProjectState, getCanvasMetrics } from '../../types/scrl';
import { renderFullPanoramaCanvas } from '../../utils/exporter';
import { HorizonLogo } from '../Branding/HorizonLogo';
import { X, ChevronLeft, ChevronRight, Play, Pause, Smartphone } from 'lucide-react';

interface SwipePreviewModalProps {
  project: ProjectState;
  onClose: () => void;
}

export const SwipePreviewModal: React.FC<SwipePreviewModalProps> = ({ project, onClose }) => {
  const [currentSlide, setCurrentSlide] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [panoramaUrl, setPanoramaUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const timerRef = useRef<number | null>(null);
  const touchStartXRef = useRef<number | null>(null);

  const metrics = getCanvasMetrics(project);
  const totalSlides = metrics.effectiveSlides;

  // Render high-res panorama for preview
  useEffect(() => {
    let active = true;
    renderFullPanoramaCanvas(project).then((canvas) => {
      if (!active) return;
      setPanoramaUrl(canvas.toDataURL('image/jpeg', 0.9));
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [project]);

  // Auto-play swipe simulation
  useEffect(() => {
    if (isPlaying) {
      timerRef.current = window.setInterval(() => {
        setCurrentSlide((prev) => (prev + 1) % totalSlides);
      }, 2400);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isPlaying, totalSlides]);

  const handlePrev = () => {
    setCurrentSlide((prev) => (prev > 0 ? prev - 1 : totalSlides - 1));
  };

  const handleNext = () => {
    setCurrentSlide((prev) => (prev + 1) % totalSlides);
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handlePrev();
      if (e.key === 'ArrowRight') handleNext();
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [totalSlides]);

  return (
    <div className="horizon-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/80 backdrop-blur-md p-3 sm:p-4 animate-in fade-in duration-200">
      <div className="horizon-modal-card relative flex flex-col items-center max-w-lg w-full max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-4 sm:p-6 border border-slate-100 dark:border-slate-800 transition-colors">
        {/* Header */}
        <div className="flex items-center justify-between w-full mb-3 sm:mb-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-5 h-5 text-scrl-primary" />
            <h2 className="text-sm sm:text-base font-bold text-slate-800 dark:text-white">Instagram Carousel Simulator</h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Realistic Phone Frame */}
        <div className="relative w-[260px] sm:w-[320px] h-[380px] sm:h-[460px] bg-slate-950 rounded-[36px] sm:rounded-[40px] p-2.5 sm:p-3 shadow-2xl border-4 border-slate-800 flex flex-col overflow-hidden shrink-0">
          {/* Top Notch / Speaker bar */}
          <div className="w-24 h-4 bg-slate-800 rounded-full mx-auto mb-2 flex items-center justify-center">
            <div className="w-2 h-2 rounded-full bg-slate-700 mr-2" />
            <div className="w-8 h-1 bg-slate-700 rounded-full" />
          </div>

          {/* Simulated Instagram Post Card */}
          <div className="flex-1 bg-white rounded-2xl overflow-hidden flex flex-col">
            {/* Instagram Profile Header */}
            <div className="flex items-center justify-between px-3 py-2 border-b border-slate-100">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-full bg-gradient-to-tr from-amber-400 via-rose-500 to-purple-600 p-[1.5px]">
                  <HorizonLogo size="sm" variant="circle" className="w-full h-full" />
                </div>
                <div>
                  <p className="text-xs font-bold text-slate-900 leading-none">horizon.creator</p>
                  <p className="text-[9px] text-slate-400">Carousel Preview</p>
                </div>
              </div>
              <span className="text-slate-400 text-sm font-bold">•••</span>
            </div>

            {/* Carousel Viewport Window */}
            <div className="relative flex-1 bg-slate-100 overflow-hidden flex items-center justify-center">
              {loading ? (
                <div className="flex flex-col items-center gap-2">
                  <div className="w-6 h-6 border-2 border-scrl-primary border-t-transparent rounded-full animate-spin" />
                  <span className="text-[10px] text-slate-500 font-medium">Generating preview...</span>
                </div>
              ) : panoramaUrl ? (
                <div
                  className="w-full h-full relative overflow-hidden touch-pan-y"
                  onTouchStart={(e) => {
                    touchStartXRef.current = e.touches[0].clientX;
                  }}
                  onTouchEnd={(e) => {
                    if (touchStartXRef.current === null) return;
                    const dx = e.changedTouches[0].clientX - touchStartXRef.current;
                    if (dx < -35) handleNext();
                    else if (dx > 35) handlePrev();
                    touchStartXRef.current = null;
                  }}
                >
                  {/* Sliding filmstrip */}
                  <div
                    className="h-full flex transition-transform duration-500 ease-out"
                    style={{
                      width: `${totalSlides * 100}%`,
                      transform: `translateX(-${(currentSlide / totalSlides) * 100}%)`,
                    }}
                  >
                    <img
                      src={panoramaUrl}
                      alt="Seamless Panorama"
                      className="h-full max-w-none object-cover"
                      style={{
                        width: `${totalSlides * 100}%`,
                      }}
                    />
                  </div>

                  {/* Navigation arrows */}
                  <button
                    onClick={handlePrev}
                    className="absolute left-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 shadow-md flex items-center justify-center text-slate-700 hover:scale-110 transition-transform"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleNext}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full bg-white/90 shadow-md flex items-center justify-center text-slate-700 hover:scale-110 transition-transform"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              ) : null}
            </div>

            {/* Instagram Actions & Carousel Dot Indicators */}
            <div className="px-3 py-2 border-t border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <span className="text-sm">❤️</span>
                <span className="text-sm">💬</span>
                <span className="text-sm">✈️</span>
              </div>

              {/* Seamless Carousel Dots */}
              <div className="flex items-center gap-1.5">
                {Array.from({ length: totalSlides }).map((_, i) => (
                  <div
                    key={i}
                    onClick={() => setCurrentSlide(i)}
                    className={`h-1.5 rounded-full cursor-pointer transition-all ${
                      i === currentSlide ? 'w-4 bg-scrl-primary' : 'w-1.5 bg-slate-300'
                    }`}
                  />
                ))}
              </div>

              <span className="text-sm">🔖</span>
            </div>
          </div>
        </div>

        {/* Playback Controls & Slide Info */}
        <div className="flex items-center justify-between w-full mt-4 px-2">
          <p className="text-xs font-semibold text-slate-600 dark:text-slate-400">
            Slide <span className="text-scrl-primary dark:text-scrl-accent font-bold">{currentSlide + 1}</span> of{' '}
            <span className="font-bold">{totalSlides}</span>
          </p>

          <button
            onClick={() => setIsPlaying((p) => !p)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-scrl-light dark:bg-scrl-dark/40 text-scrl-primary dark:text-scrl-accent hover:bg-scrl-primary hover:text-white transition-all text-xs font-bold"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5" /> Pause
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5" /> Auto-Swipe
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
