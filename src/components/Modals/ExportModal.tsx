import React, { useState, useEffect } from 'react';
import { ProjectState, ASPECT_RATIOS } from '../../types/scrl';
import {
  exportSlicedCarouselZip,
  exportPanoramaBanner,
  exportIndividualSlides,
  SlicedSlideOutput,
} from '../../utils/exporter';
import { X, Download, Archive, Image as ImageIcon, CheckCircle, Share2, Images } from 'lucide-react';
import { trackEvent } from '../../utils/analytics';

interface ExportModalProps {
  project: ProjectState;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ project, onClose }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [isPreparingPreview, setIsPreparingPreview] = useState(true);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [success, setSuccess] = useState(false);
  const [individualSlides, setIndividualSlides] = useState<SlicedSlideOutput[]>([]);

  const cfg = ASPECT_RATIOS[project.aspectRatio];

  // Auto-render all N slide previews on modal open so user immediately sees all slides of the carousel
  useEffect(() => {
    let active = true;
    setIsPreparingPreview(true);
    exportIndividualSlides(project, (pct, msg) => {
      if (!active) return;
      setProgress(pct);
      setStatusText(msg);
    })
      .then((slides) => {
        if (!active) return;
        setIndividualSlides(slides);
        setIsPreparingPreview(false);
      })
      .catch((err) => {
        console.error('Slide preparation failed:', err);
        if (active) setIsPreparingPreview(false);
      });

    return () => {
      active = false;
    };
  }, [project]);

  const triggerDownload = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const getSlides = async (): Promise<SlicedSlideOutput[]> => {
    if (individualSlides.length === project.slideCount) {
      return individualSlides;
    }
    return exportIndividualSlides(project, (pct, msg) => {
      setProgress(pct);
      setStatusText(msg);
    });
  };

  const recordCarouselExport = (method: 'share_all' | 'slides_download' | 'zip' | 'panorama') => {
    trackEvent('export_carousel', {
      method,
      aspect_ratio: project.aspectRatio,
      slide_count: project.slideCount,
    });
  };

  // Primary Action: Export ALL N slides of the carousel (uses native Share Sheet on iOS Camera Roll, direct multi-JPEG download on Android/Desktop)
  const handleSaveAllSlides = async () => {
    try {
      setIsExporting(true);
      setSuccess(false);

      const slides = await getSlides();
      const files = slides.map(
        (s) => new File([s.blob], s.filename, { type: 'image/jpeg' })
      );

      // On iPhone/iPad, iOS Share Sheet ("Save N Images") is the native way to save all N slides to Camera Roll in 1 tap
      const isIOS =
        /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
        (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

      if (isIOS && navigator.canShare && navigator.canShare({ files })) {
        const shareStart = Date.now();
        try {
          await navigator.share({
            files,
            title: `${project.title || 'Horizon'} (${slides.length} Slides)`,
          });
          recordCarouselExport('share_all');
          setSuccess(true);
          setStatusText(`Shared all ${slides.length} carousel slides!`);
          return;
        } catch (shareErr: unknown) {
          const elapsed = Date.now() - shareStart;
          if (shareErr instanceof Error && shareErr.name === 'AbortError' && elapsed > 200) {
            return;
          }
        }
      }

      // Direct multi-file download fallback for Android, Desktop, and browsers without Share Sheet
      for (let i = 0; i < slides.length; i++) {
        setProgress(Math.round(((i + 1) / slides.length) * 100));
        setStatusText(`Saving Slide ${i + 1} of ${slides.length}...`);
        triggerDownload(slides[i].blob, slides[i].filename);
        if (i < slides.length - 1) {
          await new Promise((r) => setTimeout(r, 380));
        }
      }

      recordCarouselExport('slides_download');
      setSuccess(true);
      setStatusText(`All ${slides.length} slides saved! Upload them in sequence to Instagram.`);
    } catch (err) {
      console.error(err);
      setStatusText('Failed to save slides.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleShareAllSlides = async () => {
    try {
      setIsExporting(true);
      setSuccess(false);
      const slides = await getSlides();
      const files = slides.map((s) => new File([s.blob], s.filename, { type: 'image/jpeg' }));
      if (navigator.canShare && navigator.canShare({ files })) {
        await navigator.share({
          files,
          title: `${project.title || 'Horizon'} (${slides.length} Slides)`,
        });
        recordCarouselExport('share_all');
        setSuccess(true);
        setStatusText(`Shared all ${slides.length} carousel slides!`);
      }
    } catch (err: unknown) {
      if (!(err instanceof Error && err.name === 'AbortError')) {
        console.error(err);
        setStatusText('Share not available in this browser — use Save All instead.');
      }
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveSingleSlide = async (slide: SlicedSlideOutput) => {
    const file = new File([slide.blob], slide.filename, { type: 'image/jpeg' });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({
          files: [file],
          title: `Slide ${slide.index} of ${project.slideCount}`,
        });
        trackEvent('export_slide', {
          aspect_ratio: project.aspectRatio,
          slide_index: slide.index,
        });
        return;
      } catch {
        // Fallback to download
      }
    }
    triggerDownload(slide.blob, slide.filename);
    trackEvent('export_slide', {
      aspect_ratio: project.aspectRatio,
      slide_index: slide.index,
    });
  };

  const handleExportZip = async () => {
    try {
      setIsExporting(true);
      setSuccess(false);
      setProgress(5);
      setStatusText('Preparing ZIP package...');

      const zipBlob = await exportSlicedCarouselZip(project, (pct, msg) => {
        setProgress(pct);
        setStatusText(msg);
      });

      triggerDownload(
        zipBlob,
        `Horizon_Carousel_${project.aspectRatio.replace(':', '_')}_${project.slideCount}Slides_${Date.now()}.zip`
      );

      recordCarouselExport('zip');
      setSuccess(true);
      setStatusText(`ZIP with all ${project.slideCount} slides downloaded!`);
    } catch (err) {
      console.error(err);
      setStatusText('Export failed. Please check console.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportPanorama = async () => {
    try {
      setIsExporting(true);
      setSuccess(false);
      setProgress(15);
      setStatusText('Rendering continuous panorama...');

      const bannerBlob = await exportPanoramaBanner(project, (pct, msg) => {
        setProgress(pct);
        setStatusText(msg);
      });

      triggerDownload(bannerBlob, `Horizon_Full_Panorama_${Date.now()}.jpg`);

      recordCarouselExport('panorama');
      setSuccess(true);
      setStatusText('Continuous panorama banner (1 wide image) saved!');
    } catch (err) {
      console.error(err);
      setStatusText('Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="relative max-w-md w-full max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-5 sm:p-6 border border-slate-100 dark:border-slate-800 flex flex-col transition-colors">
        {/* Modal Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-scrl-light dark:bg-scrl-dark/40 flex items-center justify-center text-scrl-primary dark:text-scrl-accent">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800 dark:text-white">Export Your Carousel</h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {project.slideCount} slides · {cfg.label} ({cfg.width} × {cfg.height})
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Carousel Slides Strip Preview */}
        <div className="mb-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
              Carousel Slides Ready ({project.slideCount} {project.slideCount === 1 ? 'Photo' : 'Photos'})
            </span>
            <span className="text-[10px] text-slate-400">Tap any slide to save individually</span>
          </div>
          {isPreparingPreview ? (
            <div className="flex items-center justify-center py-6 gap-2 text-xs text-slate-500">
              <div className="w-4 h-4 border-2 border-scrl-primary border-t-transparent rounded-full animate-spin" />
              <span>Rendering {project.slideCount} HD slides...</span>
            </div>
          ) : (
            <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
              {individualSlides.map((s) => (
                <button
                  key={s.index}
                  onClick={() => handleSaveSingleSlide(s)}
                  className="group relative w-20 shrink-0 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 hover:border-scrl-primary transition-all bg-slate-100 dark:bg-slate-800"
                  title={`Save Slide ${s.index}`}
                >
                  <img src={s.dataUrl} alt={`Slide ${s.index}`} className="w-full aspect-[4/5] object-cover" />
                  <div className="absolute inset-x-0 bottom-0 bg-black/75 text-white text-[9px] font-bold py-0.5 flex items-center justify-center gap-1">
                    <Share2 className="w-2.5 h-2.5" />
                    <span>Slide {s.index}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Export Options */}
        <div className="space-y-2.5">
          {/* Option 1: Save / Share All Slides Directly (SCRL Mobile & Desktop Native Workflow) */}
          <button
            onClick={handleSaveAllSlides}
            disabled={isExporting || isPreparingPreview}
            className="w-full group text-left p-3.5 sm:p-4 rounded-2xl border-2 border-scrl-primary/40 hover:border-scrl-primary bg-scrl-light/30 dark:bg-scrl-dark/20 hover:bg-scrl-light dark:hover:bg-scrl-dark/30 transition-all duration-200 flex items-start gap-3.5 disabled:opacity-50"
          >
            <div className="w-10 h-10 rounded-xl bg-scrl-primary text-white flex items-center justify-center shrink-0 shadow-sm group-hover:scale-105 transition-transform">
              <Images className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-bold text-slate-900 dark:text-white text-sm">
                  Save All {project.slideCount} Carousel Slides
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-scrl-primary text-white">
                  Recommended
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Saves all {project.slideCount} sliced {cfg.width}×{cfg.height} photos directly to Photos / Downloads.
              </p>
            </div>
          </button>

          {typeof navigator !== 'undefined' && typeof navigator.share === 'function' && (
            <button
              onClick={handleShareAllSlides}
              disabled={isExporting || isPreparingPreview}
              className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-800 hover:border-scrl-primary/50 text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <Share2 className="w-3.5 h-3.5 text-scrl-primary" />
              <span>Share All {project.slideCount} Slides via Phone Share Sheet</span>
            </button>
          )}

          {/* Option 2: Sliced ZIP */}
          <button
            onClick={handleExportZip}
            disabled={isExporting}
            className="w-full group text-left p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-scrl-primary/50 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all duration-200 flex items-start gap-3.5 disabled:opacity-50"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-scrl-primary dark:text-scrl-accent flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Archive className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                Download Sliced Slides (ZIP)
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                All {project.slideCount} seamless {cfg.width}×{cfg.height} JPEGs bundled in one ZIP file.
              </p>
            </div>
          </button>

          {/* Option 3: Full Panorama Banner */}
          <button
            onClick={handleExportPanorama}
            disabled={isExporting}
            className="w-full group text-left p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-all duration-200 flex items-start gap-3.5 disabled:opacity-50"
          >
            <div className="w-10 h-10 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <ImageIcon className="w-5 h-5" />
            </div>
            <div className="flex-1">
              <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                Full Continuous Panorama (1 Wide Image)
              </span>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Single ultra-wide stitched photo ({cfg.width * project.slideCount} × {cfg.height} px) for banners.
              </p>
            </div>
          </button>
        </div>

        {/* Progress or Success Indicator */}
        {isExporting && (
          <div className="mt-4 p-3 bg-slate-50 dark:bg-slate-800/60 rounded-xl border border-slate-100 dark:border-slate-700">
            <div className="flex justify-between text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              <span>{statusText}</span>
              <span className="text-scrl-primary dark:text-scrl-accent">{progress}%</span>
            </div>
            <div className="w-full h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
              <div
                className="h-full bg-scrl-primary transition-all duration-300 rounded-full"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        )}

        {success && !isExporting && (
          <div className="mt-4 p-3 bg-emerald-50 dark:bg-emerald-950/40 rounded-xl border border-emerald-200 dark:border-emerald-800 flex items-center gap-2 text-emerald-800 dark:text-emerald-300 text-xs font-medium animate-in fade-in">
            <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>{statusText}</span>
          </div>
        )}
      </div>
    </div>
  );
};
