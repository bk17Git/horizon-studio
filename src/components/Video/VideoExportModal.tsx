import React, { useEffect, useRef, useState } from 'react';
import {
  VideoExportOptions,
  VideoExportProgress,
  VideoExportResult,
  VideoFps,
  VideoProjectState,
} from '../../types/video';
import { computeVideoExportDimensions } from '../../engine/exportGraph';
import { formatTimeUs } from '../../engine/time';
import { saveBlobToDevice, shareFilesOnDevice } from '../../platform/media';
import { webVideoEngine } from '../../platform/video.web';
import { X, Download, Share2, CheckCircle2, AlertCircle, Film } from 'lucide-react';

interface VideoExportModalProps {
  project: VideoProjectState;
  objectUrls: Record<string, string>;
  onClose: () => void;
}

export const VideoExportModal: React.FC<VideoExportModalProps> = ({
  project,
  objectUrls,
  onClose,
}) => {
  const [resolution, setResolution] = useState<'720p' | '1080p'>('1080p');
  const [fps, setFps] = useState<VideoFps>(project.timeline.fps || 30);
  const [quality, setQuality] = useState<'standard' | 'high'>('high');
  const [includeAudio, setIncludeAudio] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState<VideoExportProgress | null>(null);
  const [result, setResult] = useState<VideoExportResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const dims = computeVideoExportDimensions(project.aspectRatio, resolution);
  const filenameBase = (project.title || 'horizon-reel')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'horizon-reel';

  const handleStartExport = async () => {
    setErrorMsg(null);
    setShareNote(null);
    setResult(null);
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setExporting(true);
    const opts: VideoExportOptions = { resolution, fps, quality, includeAudio };

    try {
      const res = await webVideoEngine.exportProject(
        project,
        objectUrls,
        opts,
        (p) => setProgress(p),
        controller.signal
      );
      setResult(res);
      setPreviewUrl(URL.createObjectURL(res.blob));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Export failed';
      if (msg !== 'Export cancelled') {
        setErrorMsg(msg);
      }
    } finally {
      setExporting(false);
      abortRef.current = null;
    }
  };

  const handleDownload = () => {
    if (!result) return;
    saveBlobToDevice(result.blob, `${filenameBase}.${result.extension}`);
  };

  const handleShare = async () => {
    if (!result) return;
    const file = new File([result.blob], `${filenameBase}.${result.extension}`, {
      type: result.mimeType,
    });
    const status = await shareFilesOnDevice([file], project.title);
    if (status === 'unsupported') {
      setShareNote('Direct Share Sheet is unavailable on this browser — downloaded file instead.');
      handleDownload();
    } else if (status === 'shared') {
      setShareNote('Shared cleanly!');
    }
  };

  return (
    <div
      onClick={() => !exporting && onClose()}
      className="horizon-modal-backdrop fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
    >
      <div
        data-modal="video-export"
        onClick={(e) => e.stopPropagation()}
        className="horizon-modal-card w-full max-w-md rounded-[2rem] border shadow-morfy p-6 max-h-[90vh] overflow-y-auto bg-white dark:bg-[#171324] border-[#ece8f1] dark:border-[#2a233d] text-[#1f1e24] dark:text-[#f6f3fa]"
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Film className="w-5 h-5 text-[#f47ca4]" />
            <h2 className="text-lg font-extrabold">Export Video</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            aria-label="Close export modal"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] text-[#777382] dark:text-[#a69fb8]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-[#777382] dark:text-[#a69fb8] mb-5">
          {project.aspectRatio} · {dims.width} × {dims.height} px · {formatTimeUs(project.timeline.durationUs)} · No watermark
        </p>

        {!result && !exporting && (
          <div className="space-y-4">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#777382] dark:text-[#a69fb8] block mb-2">
                Resolution
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['720p', '1080p'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setResolution(r)}
                    className={`py-2.5 rounded-full border text-xs font-bold transition-colors ${
                      resolution === r
                        ? 'bg-[#fdeaf1] dark:bg-[#341a2b] border-[#f47ca4] text-[#e05688] dark:text-[#f9a6c3]'
                        : 'border-[#ece8f1] dark:border-[#2a233d] text-[#5c5868] dark:text-[#c9c3d8] hover:border-[#f47ca4]/50'
                    }`}
                  >
                    {r === '1080p' ? '1080p Full HD' : '720p Fast HD'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#777382] dark:text-[#a69fb8] block mb-2">
                Frame Rate
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([24, 30, 60] as VideoFps[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFps(f)}
                    className={`py-2 rounded-full border text-xs font-bold transition-colors ${
                      fps === f
                        ? 'bg-[#fdeaf1] dark:bg-[#341a2b] border-[#f47ca4] text-[#e05688] dark:text-[#f9a6c3]'
                        : 'border-[#ece8f1] dark:border-[#2a233d] text-[#5c5868] dark:text-[#c9c3d8] hover:border-[#f47ca4]/50'
                    }`}
                  >
                    {f} fps
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-[#777382] dark:text-[#a69fb8] block mb-2">
                Bitrate Quality
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['standard', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuality(q)}
                    className={`py-2 rounded-full border text-xs font-bold capitalize transition-colors ${
                      quality === q
                        ? 'bg-[#fdeaf1] dark:bg-[#341a2b] border-[#f47ca4] text-[#e05688] dark:text-[#f9a6c3]'
                        : 'border-[#ece8f1] dark:border-[#2a233d] text-[#5c5868] dark:text-[#c9c3d8] hover:border-[#f47ca4]/50'
                    }`}
                  >
                    {q === 'high' ? 'High (IG Reels)' : 'Standard (Smaller)'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-2xl border border-[#ece8f1] dark:border-[#2a233d] cursor-pointer">
              <span className="text-xs font-bold text-[#1f1e24] dark:text-[#f6f3fa]">Include Audio Mix &amp; Ducking</span>
              <input
                type="checkbox"
                checked={includeAudio}
                onChange={(e) => setIncludeAudio(e.target.checked)}
                className="w-4 h-4 accent-[#f47ca4]"
              />
            </label>

            {errorMsg && (
              <div className="flex items-start gap-2 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-600 dark:text-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              data-action="start-video-export"
              onClick={handleStartExport}
              className="w-full py-3.5 rounded-full text-white font-extrabold text-sm shadow-morfy-rose transition-all hover:opacity-95 bg-gradient-to-r from-[#f47ca4] via-[#b8a6f8] to-[#8bc6f8]"
            >
              Export {resolution} Video
            </button>
          </div>
        )}

        {exporting && (
          <div className="space-y-4 py-4">
            <div className="flex items-center justify-between text-xs font-bold">
              <span>{progress?.message || 'Rendering...'}</span>
              <span>{progress?.progress ?? 0}%</span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-[#f5f2f8] dark:bg-[#1f1930] overflow-hidden">
              <div
                className="h-full transition-all duration-200 bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8]"
                style={{ width: `${Math.min(100, Math.max(4, progress?.progress ?? 4))}%` }}
              />
            </div>
            <p className="text-[11px] text-[#777382] dark:text-[#a69fb8]">
              Keep this tab active while frames are encoded locally on your device.
            </p>
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="w-full py-2.5 rounded-full border border-[#ece8f1] dark:border-[#2a233d] text-xs font-bold text-[#5c5868] dark:text-[#c9c3d8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930]"
            >
              Cancel Export
            </button>
          </div>
        )}

        {result && previewUrl && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 dark:text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Ready · {(result.byteSize / (1024 * 1024)).toFixed(2)} MB · {result.extension.toUpperCase()} ({result.encoder === 'webcodecs-mp4' ? 'WebCodecs H.264' : 'MediaRecorder'})
              </span>
            </div>

            <video
              src={previewUrl}
              controls
              playsInline
              className="w-full max-h-[260px] rounded-2xl bg-black border border-[#ece8f1] dark:border-[#2a233d]"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-action="download-exported-video"
                onClick={handleDownload}
                className="flex items-center justify-center gap-2 py-3 rounded-full text-white font-bold text-xs shadow-morfy-rose bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8]"
              >
                <Download className="w-4 h-4" />
                Save .{result.extension}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex items-center justify-center gap-2 py-3 rounded-full border border-[#ece8f1] dark:border-[#2a233d] text-[#1f1e24] dark:text-[#f6f3fa] font-bold text-xs hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930]"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
            </div>
            {shareNote && <p className="text-[11px] text-[#777382] dark:text-[#a69fb8] text-center">{shareNote}</p>}
          </div>
        )}
      </div>
    </div>
  );
};
