import React, { useState, useEffect } from 'react';
import { ProjectState, ASPECT_RATIOS, getCanvasMetrics } from '../../types/scrl';
import {
  exportSlicedCarouselZip,
  exportPanoramaBanner,
  exportIndividualSlides,
  exportDirectPhoto,
  computeInstagramShareDimensions,
  SlicedSlideOutput,
} from '../../utils/exporter';
import { X, Download, Archive, Image as ImageIcon, CheckCircle, Share2, Images, Scissors, Sparkles } from 'lucide-react';
import { trackEvent } from '../../utils/analytics';
import { canNativeShareFiles, isIOSDevice } from '../../platform/env';
import { saveBlobToDevice, shareFilesOnDevice } from '../../platform/media';

interface ExportModalProps {
  project: ProjectState;
  onClose: () => void;
}

export const ExportModal: React.FC<ExportModalProps> = ({ project, onClose }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [isPreparingPreview, setIsPreparingPreview] = useState(true);
  const [previewError, setPreviewError] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [progress, setProgress] = useState(0);
  const [statusText, setStatusText] = useState('');
  const [success, setSuccess] = useState(false);
  const [individualSlides, setIndividualSlides] = useState<SlicedSlideOutput[]>([]);
  const [instagramHdShare, setInstagramHdShare] = useState(true);

  const cfg = ASPECT_RATIOS[project.aspectRatio];
  const metrics = getCanvasMetrics(project);
  const igTargetSize = computeInstagramShareDimensions(metrics.slideWidth, metrics.slideHeight);
  const hasChromaKey = project.layers.some(
    (l) => l.type === 'image' && l.visible !== false && l.adjustments?.chromaKeyEnabled
  );

  // Auto-render preview slides / direct photo on modal open (with retry & visibility recovery)
  useEffect(() => {
    let active = true;
    setIsPreparingPreview(true);
    setPreviewError(false);
    exportIndividualSlides(project, (pct, msg) => {
      if (!active) return;
      setProgress(pct);
      setStatusText(msg);
    })
      .then((slides) => {
        if (!active) return;
        setIndividualSlides(slides);
        setPreviewError(false);
        setIsPreparingPreview(false);
      })
      .catch((err) => {
        console.error('Slide preparation failed:', err);
        if (active) {
          setPreviewError(true);
          setIsPreparingPreview(false);
        }
      });

    return () => {
      active = false;
    };
  }, [project, retryCount]);

  useEffect(() => {
    const onResume = () => {
      if (document.visibilityState === 'visible' && previewError) {
        setRetryCount((n) => n + 1);
      }
    };
    document.addEventListener('visibilitychange', onResume);
    return () => document.removeEventListener('visibilitychange', onResume);
  }, [previewError]);

  const getSlides = async (optimizeForInstagram: boolean = false): Promise<SlicedSlideOutput[]> => {
    if (!optimizeForInstagram && individualSlides.length === metrics.effectiveSlides) {
      return individualSlides;
    }
    return exportIndividualSlides(
      project,
      (pct, msg) => {
        setProgress(pct);
        setStatusText(msg);
      },
      { optimizeForInstagram }
    );
  };

  const handleSaveDirectPng = async () => {
    try {
      setIsExporting(true);
      setSuccess(false);
      setProgress(20);
      setStatusText('Rendering PNG...');

      const output = await exportDirectPhoto(project, 'png', (pct, msg) => {
        setProgress(pct);
        setStatusText(msg);
      });

      saveBlobToDevice(output.blob, output.filename);
      trackEvent('export_slide', { aspect_ratio: 'direct_png', slide_index: 1 });
      setSuccess(true);
      setStatusText(hasChromaKey ? 'Transparent PNG saved.' : 'Full-resolution PNG saved.');
    } catch (err) {
      console.error(err);
      setStatusText('PNG export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  const recordCarouselExport = (method: 'share_all' | 'slides_download' | 'zip' | 'panorama') => {
    trackEvent('export_carousel', {
      method,
      aspect_ratio: project.aspectRatio,
      slide_count: project.slideCount,
    });
  };

  const buildShareFiles = async (optimizeForInstagram: boolean): Promise<{ slides: SlicedSlideOutput[]; files: File[] }> => {
    const slides = await getSlides(optimizeForInstagram);
    const files = slides.map((s) => new File([s.blob], s.filename, { type: 'image/jpeg' }));
    return { slides, files };
  };

  // Primary Action: Export ALL N slides / photo (iOS routes through Share Sheet to Photos/Instagram; Android/Desktop downloads crisp full-res)
  const handleSaveAllSlides = async () => {
    try {
      setIsExporting(true);
      setSuccess(false);

      if (isIOSDevice()) {
        const { slides, files } = await buildShareFiles(instagramHdShare);
        const shareStatus = await shareFilesOnDevice(
          files,
          `${project.title || 'Horizon'} (${slides.length} ${slides.length === 1 ? 'Photo' : 'Slides'})`
        );
        if (shareStatus === 'shared') {
          recordCarouselExport('share_all');
          setSuccess(true);
          setStatusText(
            instagramHdShare
              ? `Shared ${slides.length === 1 ? 'photo' : `${slides.length} slides`} at ${igTargetSize.width}×${igTargetSize.height} for Instagram.`
              : `Shared all ${slides.length} carousel slides.`
          );
          return;
        }
        if (shareStatus === 'aborted') {
          return;
        }
      }

      const slides = await getSlides(false);
      // Direct multi-file save fallback for Android, Desktop, and browsers without Share Sheet
      for (let i = 0; i < slides.length; i++) {
        setProgress(Math.round(((i + 1) / slides.length) * 100));
        setStatusText(metrics.isDirectPhoto ? 'Saving full-resolution photo...' : `Saving Slide ${i + 1} of ${slides.length}...`);
        saveBlobToDevice(slides[i].blob, slides[i].filename);
        if (i < slides.length - 1) {
          await new Promise((r) => setTimeout(r, 380));
        }
      }

      recordCarouselExport('slides_download');
      setSuccess(true);
      setStatusText(
        metrics.isDirectPhoto
          ? 'Full-resolution photo saved. Upload from Photos or Gallery for sharpest Instagram quality.'
          : `Saved ${slides.length} slides. Upload them in order to Instagram.`
      );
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
      const { slides, files } = await buildShareFiles(instagramHdShare);
      const shareStatus = await shareFilesOnDevice(
        files,
        `${project.title || 'Horizon'} (${slides.length} ${slides.length === 1 ? 'Photo' : 'Slides'})`
      );
      if (shareStatus === 'shared') {
        recordCarouselExport('share_all');
        setSuccess(true);
        setStatusText(
          instagramHdShare
            ? `Shared at Instagram HD (${igTargetSize.width}×${igTargetSize.height}px).`
            : `Shared ${slides.length === 1 ? 'photo' : `all ${slides.length} slides`}.`
        );
      } else if (shareStatus === 'unsupported') {
        setStatusText('Share is unavailable in this browser. Use Save Edited Photo instead.');
      }
    } catch (err) {
      console.error(err);
      setStatusText('Share is unavailable in this browser. Use Save Edited Photo instead.');
    } finally {
      setIsExporting(false);
    }
  };

  const handleSaveSingleSlide = async (slide: SlicedSlideOutput) => {
    let targetSlide = slide;
    if (instagramHdShare) {
      const optimized = await getSlides(true);
      targetSlide = optimized[slide.index - 1] || slide;
    }
    const file = new File([targetSlide.blob], targetSlide.filename, { type: 'image/jpeg' });
    const shareStatus = await shareFilesOnDevice([file], `Slide ${targetSlide.index} of ${project.slideCount}`);
    if (shareStatus !== 'shared') {
      saveBlobToDevice(targetSlide.blob, targetSlide.filename);
    }
    trackEvent('export_slide', {
      aspect_ratio: project.aspectRatio,
      slide_index: targetSlide.index,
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

      saveBlobToDevice(
        zipBlob,
        `Horizon_Carousel_${project.aspectRatio.replace(':', '_')}_${project.slideCount}Slides_${Date.now()}.zip`
      );

      recordCarouselExport('zip');
      setSuccess(true);
      setStatusText(`Downloaded ZIP with ${project.slideCount} slides.`);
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

      saveBlobToDevice(bannerBlob, `Horizon_Full_Panorama_${Date.now()}.jpg`);

      recordCarouselExport('panorama');
      setSuccess(true);
      setStatusText('Saved continuous panorama image.');
    } catch (err) {
      console.error(err);
      setStatusText('Export failed.');
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="horizon-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-sm p-3 sm:p-4 animate-in fade-in duration-150">
      <div className="horizon-modal-card relative max-w-md w-full max-h-[92vh] overflow-y-auto bg-white dark:bg-slate-900 rounded-3xl shadow-2xl p-5 sm:p-6 border border-slate-100 dark:border-slate-800 flex flex-col transition-colors">
        {/* Modal Header */}
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-scrl-light dark:bg-scrl-dark/40 flex items-center justify-center text-scrl-primary dark:text-scrl-accent">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-800 dark:text-white">
                {metrics.isDirectPhoto ? 'Export Your Photo' : 'Export Your Carousel'}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {metrics.isDirectPhoto
                  ? `Direct Photo · ${metrics.slideWidth} × ${metrics.slideHeight} px`
                  : `${project.slideCount} slides · ${cfg.label} (${cfg.width} × ${cfg.height})`}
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

        {/* Live Photo / Carousel Slides Preview */}
        <div className="mb-3 p-2.5 rounded-2xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/70 dark:border-slate-700/60">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-700 dark:text-slate-300">
              {metrics.isDirectPhoto
                ? 'Photo Preview Ready'
                : `Carousel Slides Ready (${project.slideCount} ${project.slideCount === 1 ? 'Photo' : 'Photos'})`}
            </span>
            {!metrics.isDirectPhoto && (
              <span className="text-[10px] text-slate-400">Tap any slide to save individually</span>
            )}
          </div>
          {isPreparingPreview ? (
            <div className="flex items-center justify-center py-6 gap-2 text-xs text-slate-500">
              <div className="w-4 h-4 border-2 border-scrl-primary border-t-transparent rounded-full animate-spin" />
              <span>
                {metrics.isDirectPhoto
                  ? 'Rendering full-resolution photo...'
                  : `Rendering ${project.slideCount} HD slides...`}
              </span>
            </div>
          ) : previewError ? (
            <div className="flex flex-col items-center justify-center py-5 gap-2 text-center">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Rendering was interrupted while backgrounded.
              </p>
              <button
                type="button"
                onClick={() => setRetryCount((n) => n + 1)}
                className="px-3 py-1.5 rounded-lg bg-scrl-primary text-white text-xs font-bold hover:opacity-90 cursor-pointer"
              >
                Retry Render
              </button>
            </div>
          ) : metrics.isDirectPhoto && individualSlides[0] ? (
            <div className="flex justify-center py-1">
              <img
                src={individualSlides[0].dataUrl}
                alt="Edited Photo Preview"
                className="max-h-52 w-auto rounded-xl border border-slate-200 dark:border-slate-700 object-contain shadow-sm"
              />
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
          {/* Option 1: Save Direct Photo OR All Carousel Slides */}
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
                  {metrics.isDirectPhoto
                    ? 'Save Edited Photo'
                    : `Save All ${project.slideCount} Carousel Slides`}
                </span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-scrl-primary text-white">
                  Recommended
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {metrics.isDirectPhoto
                  ? `Saves your ${metrics.slideWidth}×${metrics.slideHeight} photo directly to Photos / Downloads.`
                  : `Saves all ${project.slideCount} sliced ${cfg.width}×${cfg.height} photos directly to Photos / Downloads.`}
              </p>
            </div>
          </button>

          {metrics.isDirectPhoto && (
            <button
              onClick={handleSaveDirectPng}
              disabled={isExporting}
              className="w-full group text-left p-3.5 rounded-2xl border border-slate-200 dark:border-slate-800 hover:border-emerald-500/60 hover:bg-emerald-50/40 dark:hover:bg-emerald-950/20 transition-all duration-200 flex items-start gap-3.5 disabled:opacity-50"
            >
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                {hasChromaKey ? <Scissors className="w-5 h-5" /> : <ImageIcon className="w-5 h-5" />}
              </div>
              <div className="flex-1">
                <span className="font-bold text-slate-800 dark:text-slate-200 text-sm">
                  {hasChromaKey ? 'Save Cutout as Transparent PNG' : 'Save Lossless PNG'}
                </span>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {hasChromaKey
                    ? 'Keeps keyed-out background transparent cleanly.'
                    : `Lossless full-resolution ${metrics.slideWidth}×${metrics.slideHeight} PNG.`}
                </p>
              </div>
            </button>
          )}

          {canNativeShareFiles() && (
            <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <Sparkles className="w-3.5 h-3.5 text-scrl-primary shrink-0" />
                  <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                    Instagram HD Share ({igTargetSize.width}×{igTargetSize.height})
                  </span>
                </div>
                <button
                  type="button"
                  data-toggle="instagram-hd"
                  role="switch"
                  aria-checked={instagramHdShare}
                  onClick={() => setInstagramHdShare((v) => !v)}
                  className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                    instagramHdShare ? 'bg-scrl-primary' : 'bg-slate-300 dark:bg-slate-600'
                  }`}
                  title="Pre-size to 1080px crisp JPEG so iOS/Android Instagram Share Sheet does not blur or double-compress"
                >
                  <span
                    className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
                      instagramHdShare ? 'translate-x-4' : 'translate-x-1'
                    }`}
                  />
                </button>
              </div>
              <button
                onClick={handleShareAllSlides}
                disabled={isExporting || isPreparingPreview}
                className="w-full py-2 px-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:border-scrl-primary/60 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5 transition-colors disabled:opacity-50 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-scrl-primary" />
                <span>
                  {metrics.isDirectPhoto
                    ? 'Share Photo via Phone Share Sheet'
                    : `Share All ${project.slideCount} Slides via Phone Share Sheet`}
                </span>
              </button>
              <p className="text-[10px] leading-snug text-slate-500 dark:text-slate-400">
                iOS & Android tip: OS Share Sheet → Instagram adds extra extension compression. For max clarity, pick <strong>Save Image / Photos</strong> first and turn on Instagram’s <em>Upload at highest quality</em>.
              </p>
            </div>
          )}

          {!metrics.isDirectPhoto && (
            <>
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
                    All {project.slideCount} {cfg.width}×{cfg.height} slide JPEGs bundled in one ZIP file.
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
            </>
          )}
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
