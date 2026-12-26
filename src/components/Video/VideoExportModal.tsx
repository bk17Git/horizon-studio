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
  isDoomsday: boolean;
  onClose: () => void;
}

export const VideoExportModal: React.FC<VideoExportModalProps> = ({
  project,
  objectUrls,
  isDoomsday,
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
        className={`horizon-modal-card w-full max-w-md rounded-3xl border shadow-2xl p-6 max-h-[90vh] overflow-y-auto ${
          isDoomsday
            ? 'bg-[#090d0a] border-[#585855]/55 text-[#DBD8CC]'
            : 'bg-slate-900 border-slate-700 text-slate-100'
        }`}
      >
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Film className={`w-5 h-5 ${isDoomsday ? 'text-[#4ade80]' : 'text-[#0492c2]'}`} />
            <h2 className="text-lg font-extrabold">Export Video</h2>
          </div>
          <button
            type="button"
            onClick={() => {
              abortRef.current?.abort();
              onClose();
            }}
            aria-label="Close export modal"
            className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10 text-slate-400"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <p className="text-xs text-slate-400 mb-5">
          {project.aspectRatio} · {dims.width} × {dims.height} px · {formatTimeUs(project.timeline.durationUs)} · No watermark
        </p>

        {!result && !exporting && (
          <div className="space-y-4">
            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Resolution
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['720p', '1080p'] as const).map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setResolution(r)}
                    className={`py-2.5 rounded-xl border text-xs font-bold transition-colors ${
                      resolution === r
                        ? isDoomsday
                          ? 'bg-[#152416] border-[#4ade80] text-[#4ade80]'
                          : 'bg-[#0492c2]/20 border-[#0492c2] text-sky-300'
                        : 'border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {r === '1080p' ? '1080p Full HD' : '720p Fast HD'}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Frame Rate
              </label>
              <div className="grid grid-cols-3 gap-2">
                {([24, 30, 60] as VideoFps[]).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setFps(f)}
                    className={`py-2 rounded-xl border text-xs font-bold transition-colors ${
                      fps === f
                        ? isDoomsday
                          ? 'bg-[#152416] border-[#4ade80] text-[#4ade80]'
                          : 'bg-[#0492c2]/20 border-[#0492c2] text-sky-300'
                        : 'border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {f} fps
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-2">
                Bitrate Quality
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(['standard', 'high'] as const).map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => setQuality(q)}
                    className={`py-2 rounded-xl border text-xs font-bold capitalize transition-colors ${
                      quality === q
                        ? isDoomsday
                          ? 'bg-[#152416] border-[#4ade80] text-[#4ade80]'
                          : 'bg-[#0492c2]/20 border-[#0492c2] text-sky-300'
                        : 'border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {q === 'high' ? 'High (IG Reels)' : 'Standard (Smaller)'}
                  </button>
                ))}
              </div>
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-700/80 cursor-pointer">
              <span className="text-xs font-bold text-slate-200">Include Audio Mix &amp; Ducking</span>
              <input
                type="checkbox"
                checked={includeAudio}
                onChange={(e) => setIncludeAudio(e.target.checked)}
                className="w-4 h-4 accent-[#0492c2]"
              />
            </label>

            {errorMsg && (
              <div className="flex items-start gap-2 p-3 rounded-xl bg-rose-950/60 border border-rose-500/40 text-xs text-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="button"
              data-action="start-video-export"
              onClick={handleStartExport}
              className={`w-full py-3.5 rounded-2xl text-white font-extrabold text-sm shadow-lg transition-all hover:opacity-95 ${
                isDoomsday ? 'bg-[#1D761C]' : 'bg-[#0492c2]'
              }`}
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
            <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-200 ${isDoomsday ? 'bg-[#4ade80]' : 'bg-[#0492c2]'}`}
                style={{ width: `${Math.min(100, Math.max(4, progress?.progress ?? 4))}%` }}
              />
            </div>
            <p className="text-[11px] text-slate-400">
              Keep this tab active while frames are encoded locally on your device.
            </p>
            <button
              type="button"
              onClick={() => abortRef.current?.abort()}
              className="w-full py-2.5 rounded-xl border border-slate-600 text-xs font-bold text-slate-300 hover:bg-slate-800"
            >
              Cancel Export
            </button>
          </div>
        )}

        {result && previewUrl && (
          <div className="space-y-4">
            <div className="flex items-center gap-2 p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>
                Ready · {(result.byteSize / (1024 * 1024)).toFixed(2)} MB · {result.extension.toUpperCase()} ({result.encoder === 'webcodecs-mp4' ? 'WebCodecs H.264' : 'MediaRecorder'})
              </span>
            </div>

            <video
              src={previewUrl}
              controls
              playsInline
              className="w-full max-h-[260px] rounded-2xl bg-black border border-slate-700"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                data-action="download-exported-video"
                onClick={handleDownload}
                className={`flex items-center justify-center gap-2 py-3 rounded-xl text-white font-bold text-xs ${
                  isDoomsday ? 'bg-[#1D761C]' : 'bg-[#0492c2]'
                }`}
              >
                <Download className="w-4 h-4" />
                Save .{result.extension}
              </button>
              <button
                type="button"
                onClick={handleShare}
                className="flex items-center justify-center gap-2 py-3 rounded-xl border border-slate-600 text-slate-100 font-bold text-xs hover:bg-slate-800"
              >
                <Share2 className="w-4 h-4" />
                Share
              </button>
            </div>
            {shareNote && <p className="text-[11px] text-slate-400 text-center">{shareNote}</p>}
          </div>
        )}
      </div>
    </div>
  );
};
