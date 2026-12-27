import React, { useRef } from 'react';
import {
  AudioClipItem,
  MIN_CLIP_DURATION_US,
  SEC_US,
  TimedOverlayItem,
  TimeUs,
  VideoProjectState,
  VideoSegment,
} from '../../types/video';
import {
  formatTimeUs,
  getAudioTimelineDurationUs,
  getSegmentTimelineDurationUs,
} from '../../engine/time';
import {
  Plus,
  Scissors,
  Copy,
  Trash2,
  ArrowLeft,
  ArrowRight,
  ZoomIn,
  ZoomOut,
  Film,
  Type,
  Shapes,
  Music,
  Mic,
  Maximize2,
  Minimize2,
  Sparkles,
  Volume2,
  VolumeX,
  Gauge,
} from 'lucide-react';

export type TimelineSelection =
  | { track: 'main'; id: string }
  | { track: 'overlay'; id: string }
  | { track: 'audio'; id: string }
  | null;

interface ThreeTrackTimelineProps {
  project: VideoProjectState;
  playheadUs: TimeUs;
  playheadRef?: React.RefObject<HTMLDivElement | null>;
  timelineMetaRef?: React.RefObject<HTMLSpanElement | null>;
  zoomPxPerSec: number;
  selection: TimelineSelection;
  thumbnails: Record<string, string[]>;
  waveforms: Record<string, number[]>;
  onSeek: (tUs: TimeUs) => void;
  onSelect: (sel: TimelineSelection) => void;
  onZoomChange: (next: number) => void;
  onQuickAdd: () => void;
  onQuickSpeed: () => void;
  onSplit: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onMoveMain: (dir: -1 | 1) => void;
  onToggleFit: () => void;
  onToggleMuteMain: () => void;
  onOpenTransition: (clipId: string) => void;
  onTrimMain: (clipId: string, nextInUs: TimeUs, nextOutUs: TimeUs, coalesceKey: string) => void;
  onUpdateOverlayRange: (overlayId: string, startUs: TimeUs, endUs: TimeUs, coalesceKey: string) => void;
  onUpdateAudioRange: (
    clipId: string,
    patch: Partial<Pick<AudioClipItem, 'timelineStartUs' | 'sourceInUs' | 'sourceOutUs'>>,
    coalesceKey: string
  ) => void;
  onGestureEnd: () => void;
}

export const TRACK_ORIGIN_OFFSET_PX = 20;

export const ThreeTrackTimeline: React.FC<ThreeTrackTimelineProps> = ({
  project,
  playheadUs,
  playheadRef,
  timelineMetaRef,
  zoomPxPerSec,
  selection,
  thumbnails,
  waveforms,
  onSeek,
  onSelect,
  onZoomChange,
  onQuickAdd,
  onQuickSpeed,
  onSplit,
  onDuplicate,
  onDelete,
  onMoveMain,
  onToggleFit,
  onToggleMuteMain,
  onOpenTransition,
  onTrimMain,
  onUpdateOverlayRange,
  onUpdateAudioRange,
  onGestureEnd,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const maxVisualUs = Math.max(project.timeline.durationUs, 8 * SEC_US);
  const totalWidthPx = Math.max(560, Math.round((maxVisualUs / SEC_US) * zoomPxPerSec) + 140);

  const selectedMain: VideoSegment | null =
    selection?.track === 'main'
      ? project.timeline.main.find((s) => s.id === selection.id) || null
      : null;

  const selectedMainIdx = selectedMain
    ? project.timeline.main.findIndex((s) => s.id === selectedMain.id)
    : -1;

  const usToPx = (us: TimeUs) => (us / SEC_US) * zoomPxPerSec;
  const pxToUs = (px: number) => Math.max(0, Math.round((px / zoomPxPerSec) * SEC_US));

  const accentBorder = 'border-[#f47ca4]';
  const accentText = 'text-[#f47ca4]';
  const accentBg = 'bg-[#f47ca4]';

  const startScrub = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = e.currentTarget;
    try {
      el.setPointerCapture?.(e.pointerId);
    } catch {
      // Synthetic or inactive pointer events still scrub cleanly via window listeners
    }
    const updateFromEvent = (clientX: number) => {
      const rect = el.getBoundingClientRect();
      const x = clientX - rect.left - TRACK_ORIGIN_OFFSET_PX;
      onSeek(Math.min(project.timeline.durationUs, pxToUs(x)));
    };
    updateFromEvent(e.clientX);

    const onMove = (mv: PointerEvent) => updateFromEvent(mv.clientX);
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const attachDrag = (
    e: React.PointerEvent,
    onDelta: (deltaPx: number) => void
  ) => {
    e.stopPropagation();
    const startX = e.clientX;
    const onMove = (mv: PointerEvent) => {
      onDelta(mv.clientX - startX);
    };
    const onUp = () => {
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('pointercancel', onUp);
      onGestureEnd();
    };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', onUp);
  };

  const tickStepSec = zoomPxPerSec >= 110 ? 1 : zoomPxPerSec >= 55 ? 2 : 5;
  const tickCount = Math.ceil(maxVisualUs / SEC_US / tickStepSec) + 1;

  return (
    <div className="border-t flex flex-col select-none shrink-0 bg-white dark:bg-[#141020] border-[#ece8f1] dark:border-[#2a233d]">
      {/* Simple-First Action Toolbar */}
      <div className="flex items-center justify-between gap-2 px-2 sm:px-4 py-1 sm:py-1.5 border-b border-[#ece8f1] dark:border-[#2a233d] overflow-x-auto scrollbar-none touch-pan-x">
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onQuickAdd}
            title="Add video, photo, or title card"
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[11px] font-bold text-white transition-all min-h-[32px] bg-gradient-to-r from-[#f47ca4] to-[#b8a6f8] hover:opacity-95 shadow-sm"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add</span>
          </button>

          <button
            type="button"
            data-action="video-split"
            onClick={onSplit}
            disabled={project.timeline.main.length === 0}
            title="Split clip at playhead (S)"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold text-[#1f1e24] dark:text-[#f6f3fa] bg-[#f5f2f8] dark:bg-[#1f1930] hover:bg-[#fdeaf1] dark:hover:bg-[#341a2b] disabled:opacity-35 transition-colors min-h-[32px]"
          >
            <Scissors className="w-3.5 h-3.5" />
            <span>Split</span>
          </button>

          {selectedMain && (
            <button
              type="button"
              onClick={onQuickSpeed}
              title="Change clip speed"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold text-[#5c5868] dark:text-[#c9c3d8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] transition-colors min-h-[32px]"
            >
              <Gauge className="w-3.5 h-3.5" />
              <span>{selectedMain.speed}×</span>
            </button>
          )}

          <button
            type="button"
            data-action="video-duplicate"
            onClick={onDuplicate}
            disabled={!selectedMain}
            title="Duplicate selected clip"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold text-[#5c5868] dark:text-[#c9c3d8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] disabled:opacity-35 transition-colors min-h-[32px]"
          >
            <Copy className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Duplicate</span>
          </button>

          <button
            type="button"
            data-action="video-delete"
            onClick={onDelete}
            disabled={!selection}
            title="Delete selected item (Del)"
            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-full text-[11px] font-bold text-rose-500 hover:bg-rose-500/10 disabled:opacity-35 transition-colors min-h-[32px]"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Delete</span>
          </button>

          {selectedMain && (
            <>
              <div className="w-px h-4 bg-[#ece8f1] dark:bg-[#2a233d] mx-0.5" />
              <button
                type="button"
                onClick={() => onMoveMain(-1)}
                disabled={selectedMainIdx <= 0}
                title="Move clip earlier"
                aria-label="Move clip earlier"
                className="p-1.5 rounded-full text-[#5c5868] dark:text-[#c9c3d8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] disabled:opacity-30 min-w-[32px] min-h-[32px] flex items-center justify-center"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMoveMain(1)}
                disabled={selectedMainIdx === -1 || selectedMainIdx >= project.timeline.main.length - 1}
                title="Move clip later"
                aria-label="Move clip later"
                className="p-1.5 rounded-full text-[#5c5868] dark:text-[#c9c3d8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] disabled:opacity-30 min-w-[32px] min-h-[32px] flex items-center justify-center"
              >
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={onToggleFit}
                title={selectedMain.fit === 'cover' ? 'Switch to Fit (Contain)' : 'Switch to Fill (Cover)'}
                className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full text-[11px] font-bold text-[#5c5868] dark:text-[#c9c3d8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] min-h-[32px]"
              >
                {selectedMain.fit === 'cover' ? (
                  <Minimize2 className="w-3.5 h-3.5" />
                ) : (
                  <Maximize2 className="w-3.5 h-3.5" />
                )}
                <span className="hidden sm:inline">{selectedMain.fit === 'cover' ? 'Fill' : 'Fit'}</span>
              </button>
              {selectedMain.kind === 'video' && (
                <button
                  type="button"
                  onClick={onToggleMuteMain}
                  title={selectedMain.muted ? 'Unmute clip audio' : 'Mute clip audio'}
                  aria-label={selectedMain.muted ? 'Unmute clip audio' : 'Mute clip audio'}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-full text-[11px] font-bold text-[#5c5868] dark:text-[#c9c3d8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] min-h-[32px]"
                >
                  {selectedMain.muted ? (
                    <VolumeX className="w-3.5 h-3.5 text-[#e05688]" />
                  ) : (
                    <Volume2 className="w-3.5 h-3.5" />
                  )}
                </button>
              )}
            </>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <span ref={timelineMetaRef} className="hidden sm:inline text-[10px] font-mono text-[#9895a3] dark:text-[#7f7792] mr-1">
            {project.timeline.main.length} clip{project.timeline.main.length === 1 ? '' : 's'} · {formatTimeUs(project.timeline.durationUs)}
          </span>
          <button
            type="button"
            onClick={() => onZoomChange(Math.max(24, zoomPxPerSec - 20))}
            aria-label="Zoom out timeline"
            className="p-1.5 rounded-full text-[#5c5868] dark:text-[#c9c3d8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] min-w-[30px] min-h-[30px] flex items-center justify-center"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onZoomChange(Math.min(200, zoomPxPerSec + 20))}
            aria-label="Zoom in timeline"
            className="p-1.5 rounded-full text-[#5c5868] dark:text-[#c9c3d8] hover:bg-[#f5f2f8] dark:hover:bg-[#1f1930] min-w-[30px] min-h-[30px] flex items-center justify-center"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Scrollable Tracks */}
      <div className="flex max-h-[210px]">
        {/* Fixed Left Track Headers */}
        <div className="w-10 sm:w-20 shrink-0 border-r border-[#ece8f1] dark:border-[#2a233d] flex flex-col bg-[#faf8fb] dark:bg-[#0e0b16]">
          <div className="h-5 sm:h-6 border-b border-[#ece8f1] dark:border-[#2a233d]" />
          <div className="h-[62px] sm:h-[60px] flex flex-col items-center justify-center gap-0.5 text-[9px] font-bold uppercase tracking-wider text-[#777382] dark:text-[#a69fb8] border-b border-[#ece8f1]/80 dark:border-[#2a233d]/60">
            <Film className={`w-3.5 h-3.5 ${accentText}`} />
            <span className="hidden sm:inline">Main</span>
          </div>
          <div
            className={`${
              project.timeline.overlays.length > 0 ? 'h-[36px]' : 'h-[28px]'
            } sm:h-[40px] flex flex-col items-center justify-center gap-0.5 text-[9px] font-bold uppercase tracking-wider text-[#777382] dark:text-[#a69fb8] border-b border-[#ece8f1]/80 dark:border-[#2a233d]/60`}
          >
            <Type className="w-3.5 h-3.5 text-[#b8a6f8]" />
            <span className="hidden sm:inline">Text</span>
          </div>
          <div
            className={`${
              project.timeline.audio.length > 0 ? 'h-[38px]' : 'h-[28px]'
            } sm:h-[44px] flex flex-col items-center justify-center gap-0.5 text-[9px] font-bold uppercase tracking-wider text-[#777382] dark:text-[#a69fb8]`}
          >
            <Music className="w-3.5 h-3.5 text-[#8bc6f8]" />
            <span className="hidden sm:inline">Audio</span>
          </div>
        </div>

        {/* Scrollable Track Lanes */}
        <div
          ref={scrollRef}
          style={{ WebkitOverflowScrolling: 'touch' }}
          className="flex-1 overflow-x-auto overflow-y-hidden relative touch-pan-x scrollbar-none"
        >
          <div className="relative h-full" style={{ width: `${totalWidthPx}px` }}>
            {/* Timecode Ruler */}
            <div
              data-timeline-ruler
              onPointerDown={startScrub}
              className="h-5 sm:h-6 border-b border-[#ece8f1] dark:border-[#2a233d] relative cursor-ew-resize bg-[#f5f2f8]/70 dark:bg-[#171324]/70 touch-none"
            >
              {Array.from({ length: tickCount }).map((_, idx) => {
                const sec = idx * tickStepSec;
                const x = TRACK_ORIGIN_OFFSET_PX + sec * zoomPxPerSec;
                return (
                  <div
                    key={sec}
                    className="absolute top-0 bottom-0 flex flex-col justify-between"
                    style={{ left: `${x}px` }}
                  >
                    <span className="text-[9px] font-mono text-[#9895a3] dark:text-[#7f7792] pl-2 leading-tight whitespace-nowrap">
                      {formatTimeUs(sec * SEC_US, false)}
                    </span>
                    <div className="w-px h-2 bg-[#d9d2e4] dark:bg-[#3a3152]" />
                  </div>
                );
              })}
            </div>

            {/* Track 1: Main Video/Photo Track */}
            <div
              className="h-[62px] sm:h-[60px] relative border-b border-[#ece8f1]/80 dark:border-[#2a233d]/60 flex items-center"
              onClick={() => onSelect(null)}
            >
              {project.timeline.main.length === 0 ? (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onQuickAdd();
                  }}
                  className="ml-5 px-3.5 py-1.5 rounded-full border border-dashed border-[#f47ca4]/60 hover:border-[#f47ca4] bg-[#fdeaf1]/60 dark:bg-[#341a2b]/40 text-[11px] font-semibold text-[#e05688] dark:text-[#f9a6c3] transition-colors"
                >
                  + Tap to add your first video or photo
                </button>
              ) : (
                project.timeline.main.map((seg, idx) => {
                  const left = TRACK_ORIGIN_OFFSET_PX + usToPx(seg.timelineStartUs);
                  const durUs = getSegmentTimelineDurationUs(seg);
                  const width = Math.max(48, usToPx(durUs));
                  const isSel = selection?.track === 'main' && selection.id === seg.id;
                  const asset = project.assets[seg.assetId];
                  const thumbs = thumbnails[seg.assetId] || [];
                  const isLast = idx === project.timeline.main.length - 1;
                  const hasTrans = Boolean(seg.transitionOut && seg.transitionOut.presetId !== 'cut');

                  return (
                    <React.Fragment key={seg.id}>
                      <div
                        data-main-clip-id={seg.id}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect({ track: 'main', id: seg.id });
                        }}
                        style={{ left: `${left}px`, width: `${width}px` }}
                        className={`absolute top-1.5 bottom-1.5 rounded-xl overflow-hidden cursor-pointer border-2 transition-shadow ${
                          isSel ? `${accentBorder} shadow-md shadow-[#f47ca4]/25 z-10` : 'border-[#e6dfe9] dark:border-[#342c4a] hover:border-[#f47ca4]/60'
                        } bg-[#fdeaf1] dark:bg-[#221b33]`}
                      >
                        {/* Thumbnail strip */}
                        <div className="absolute inset-0 flex overflow-hidden opacity-90">
                          {thumbs.length > 0 ? (
                            thumbs.map((src, tIdx) => (
                              <img
                                key={tIdx}
                                src={src}
                                alt=""
                                draggable={false}
                                className="h-full flex-1 object-cover min-w-0"
                              />
                            ))
                          ) : (
                            <div
                              className="w-full h-full flex items-center justify-center text-[10px] font-bold text-white/90"
                              style={{
                                background:
                                  seg.kind === 'image-still'
                                    ? 'linear-gradient(135deg, #f47ca4 0%, #b8a6f8 100%)'
                                    : 'linear-gradient(135deg, #b8a6f8 0%, #8bc6f8 100%)',
                              }}
                            >
                              {seg.kind === 'image-still' ? 'IMG' : 'VID'}
                            </div>
                          )}
                        </div>

                        {/* Top label & duration badge (pad inward when trim handles are visible) */}
                        <div className={`relative z-[2] h-full flex flex-col justify-between py-1 pointer-events-none ${isSel ? 'px-6 sm:px-4' : 'px-1.5'}`}>
                          <span className="self-start max-w-full text-[9px] font-bold text-white truncate bg-black/55 backdrop-blur-[2px] px-1.5 py-0.5 rounded">
                            {asset?.name || seg.name}
                          </span>
                          <div className="flex items-center justify-between gap-1">
                            <span className="text-[8px] font-mono text-white/95 bg-black/65 px-1.5 py-0.5 rounded">
                              {formatTimeUs(durUs)}
                            </span>
                            {seg.speed !== 1 && (
                              <span className={`text-[8px] font-bold text-white px-1 rounded ${accentBg}`}>
                                {seg.speed}x
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Thumb-friendly Trim Handles (wider on mobile) */}
                        {isSel && (
                          <>
                            <div
                              onPointerDown={(e) => {
                                const origIn = seg.sourceInUs;
                                const origOut = seg.sourceOutUs;
                                const speed = seg.speed || 1;
                                attachDrag(e, (dx) => {
                                  const deltaSrc = Math.round(pxToUs(Math.abs(dx)) * speed) * (dx < 0 ? -1 : 1);
                                  onTrimMain(
                                    seg.id,
                                    Math.max(0, Math.min(origOut - MIN_CLIP_DURATION_US, origIn + deltaSrc)),
                                    origOut,
                                    `trim-in:${seg.id}`
                                  );
                                });
                              }}
                              title="Drag to trim start"
                              className={`absolute left-0 top-0 bottom-0 w-5 sm:w-3.5 ${accentBg} flex items-center justify-center cursor-col-resize z-20 touch-none`}
                            >
                              <div className="w-0.5 h-5 rounded-full bg-white/90" />
                            </div>
                            <div
                              onPointerDown={(e) => {
                                const origIn = seg.sourceInUs;
                                const origOut = seg.sourceOutUs;
                                const speed = seg.speed || 1;
                                attachDrag(e, (dx) => {
                                  const deltaSrc = Math.round(pxToUs(Math.abs(dx)) * speed) * (dx < 0 ? -1 : 1);
                                  onTrimMain(
                                    seg.id,
                                    origIn,
                                    Math.max(origIn + MIN_CLIP_DURATION_US, origOut + deltaSrc),
                                    `trim-out:${seg.id}`
                                  );
                                });
                              }}
                              title="Drag to trim end"
                              className={`absolute right-0 top-0 bottom-0 w-5 sm:w-3.5 ${accentBg} flex items-center justify-center cursor-col-resize z-20 touch-none`}
                            >
                              <div className="w-0.5 h-5 rounded-full bg-white/90" />
                            </div>
                          </>
                        )}
                      </div>

                      {/* Transition Pill between clips */}
                      {!isLast && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelect({ track: 'main', id: seg.id });
                            onOpenTransition(seg.id);
                          }}
                          style={{ left: `${left + width - 12}px` }}
                          title={hasTrans ? `Transition: ${seg.transitionOut!.presetId}` : 'Add transition'}
                          aria-label={hasTrans ? `Edit transition ${seg.transitionOut!.presetId}` : 'Add transition'}
                          className={`absolute top-1/2 -translate-y-1/2 w-6 h-6 rounded-full z-30 flex items-center justify-center border shadow transition-transform hover:scale-110 ${
                            hasTrans
                              ? 'bg-[#f47ca4] border-white text-white'
                              : 'bg-white dark:bg-[#171324] border-[#ece8f1] dark:border-[#3a3152] text-[#777382] dark:text-[#c9c3d8] hover:border-[#f47ca4]'
                          }`}
                        >
                          <Sparkles className="w-3 h-3" />
                        </button>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </div>

            {/* Track 2: Timed Overlays (Text & Shapes) */}
            <div
              className={`${
                project.timeline.overlays.length > 0 ? 'h-[36px]' : 'h-[28px]'
              } sm:h-[40px] relative border-b border-[#ece8f1]/80 dark:border-[#2a233d]/60`}
              onClick={() => onSelect(null)}
            >
              {project.timeline.overlays.map((ov: TimedOverlayItem) => {
                const left = TRACK_ORIGIN_OFFSET_PX + usToPx(ov.startUs);
                const width = Math.max(40, usToPx(ov.endUs - ov.startUs));
                const isSel = selection?.track === 'overlay' && selection.id === ov.id;
                const label = ov.layer.type === 'text' ? ov.layer.text : ov.layer.name;
                return (
                  <div
                    key={ov.id}
                    data-overlay-clip-id={ov.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({ track: 'overlay', id: ov.id });
                    }}
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).dataset.trimHandle) return;
                      const origStart = ov.startUs;
                      const dur = ov.endUs - ov.startUs;
                      attachDrag(e, (dx) => {
                        const deltaUs = Math.round(pxToUs(Math.abs(dx))) * (dx < 0 ? -1 : 1);
                        const nextStart = Math.max(0, origStart + deltaUs);
                        onUpdateOverlayRange(ov.id, nextStart, nextStart + dur, `move-ov:${ov.id}`);
                      });
                    }}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    className={`absolute top-1 bottom-1 rounded-xl px-2.5 flex items-center gap-1 cursor-grab active:cursor-grabbing border overflow-hidden touch-none ${
                      isSel
                        ? 'bg-[#b8a6f8] border-[#7c61e8] text-white z-10 shadow'
                        : 'bg-[#efeafe] dark:bg-[#241e3c] border-[#d3c8fc] dark:border-[#4b3e7a] text-[#533bb5] dark:text-[#d0c4fb] hover:border-[#b8a6f8]'
                    }`}
                  >
                    {ov.layer.type === 'text' ? (
                      <Type className="w-3 h-3 shrink-0" />
                    ) : (
                      <Shapes className="w-3 h-3 shrink-0" />
                    )}
                    <span className="text-[10px] font-bold truncate pointer-events-none">{label}</span>
                    {isSel && (
                      <>
                        <div
                          data-trim-handle="left"
                          onPointerDown={(e) => {
                            const origStart = ov.startUs;
                            const origEnd = ov.endUs;
                            attachDrag(e, (dx) => {
                              const deltaUs = Math.round(pxToUs(Math.abs(dx))) * (dx < 0 ? -1 : 1);
                              onUpdateOverlayRange(
                                ov.id,
                                Math.max(0, Math.min(origEnd - MIN_CLIP_DURATION_US, origStart + deltaUs)),
                                origEnd,
                                `ov-in:${ov.id}`
                              );
                            });
                          }}
                          className="absolute left-0 top-0 bottom-0 w-4 sm:w-2.5 bg-white/80 cursor-col-resize touch-none"
                        />
                        <div
                          data-trim-handle="right"
                          onPointerDown={(e) => {
                            const origStart = ov.startUs;
                            const origEnd = ov.endUs;
                            attachDrag(e, (dx) => {
                              const deltaUs = Math.round(pxToUs(Math.abs(dx))) * (dx < 0 ? -1 : 1);
                              onUpdateOverlayRange(
                                ov.id,
                                origStart,
                                Math.max(origStart + MIN_CLIP_DURATION_US, origEnd + deltaUs),
                                `ov-out:${ov.id}`
                              );
                            });
                          }}
                          className="absolute right-0 top-0 bottom-0 w-4 sm:w-2.5 bg-white/80 cursor-col-resize touch-none"
                        />
                      </>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Track 3: Audio (Music / Voiceover / SFX) */}
            <div
              className={`${
                project.timeline.audio.length > 0 ? 'h-[38px]' : 'h-[28px]'
              } sm:h-[44px] relative`}
              onClick={() => onSelect(null)}
            >
              {project.timeline.audio.map((clip) => {
                const durUs = getAudioTimelineDurationUs(clip);
                const left = TRACK_ORIGIN_OFFSET_PX + usToPx(clip.timelineStartUs);
                const width = Math.max(42, usToPx(durUs));
                const isSel = selection?.track === 'audio' && selection.id === clip.id;
                const peaks = waveforms[clip.assetId] || [];
                const isVoice = clip.role === 'voiceover';
                return (
                  <div
                    key={clip.id}
                    data-audio-clip-id={clip.id}
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelect({ track: 'audio', id: clip.id });
                    }}
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).dataset.trimHandle) return;
                      const origStart = clip.timelineStartUs;
                      attachDrag(e, (dx) => {
                        const deltaUs = Math.round(pxToUs(Math.abs(dx))) * (dx < 0 ? -1 : 1);
                        onUpdateAudioRange(
                          clip.id,
                          { timelineStartUs: Math.max(0, origStart + deltaUs) },
                          `move-aud:${clip.id}`
                        );
                      });
                    }}
                    style={{ left: `${left}px`, width: `${width}px` }}
                    className={`absolute top-1.5 bottom-1.5 rounded-xl overflow-hidden cursor-grab active:cursor-grabbing border touch-none ${
                      isSel
                        ? isVoice
                          ? 'bg-[#f47ca4] border-[#e05688] text-white z-10'
                          : 'bg-[#8bc6f8] border-[#4c98e6] text-white z-10'
                        : isVoice
                          ? 'bg-[#fdeaf1] dark:bg-[#341a2b] border-[#f6bdd1] dark:border-[#6e3250] text-[#b33866] dark:text-[#f9a6c3]'
                          : 'bg-[#e8f3ff] dark:bg-[#172638] border-[#bcdbfa] dark:border-[#2e4d70] text-[#2868ab] dark:text-[#a7d5fb]'
                    }`}
                  >
                    <div className="absolute inset-0 flex items-center gap-[1px] px-1 opacity-60 pointer-events-none">
                      {(peaks.length > 0 ? peaks.slice(0, 60) : Array.from({ length: 24 }, (_, i) => 0.25 + 0.5 * Math.abs(Math.sin(i * 0.7)))).map(
                        (p, i) => (
                          <div
                            key={i}
                            className={`flex-1 rounded-full ${isSel ? 'bg-white' : isVoice ? 'bg-[#f47ca4]' : 'bg-[#8bc6f8]'}`}
                            style={{ height: `${Math.max(14, Math.round(p * 86))}%` }}
                          />
                        )
                      )}
                    </div>
                    <div className="relative z-[2] h-full px-2 flex items-center gap-1 pointer-events-none">
                      {isVoice ? (
                        <Mic className="w-3 h-3 shrink-0" />
                      ) : (
                        <Music className="w-3 h-3 shrink-0" />
                      )}
                      <span className="text-[9px] font-bold truncate">
                        {clip.name}
                      </span>
                    </div>
                    {isSel && (
                      <div
                        data-trim-handle="right"
                        onPointerDown={(e) => {
                          const origOut = clip.sourceOutUs;
                          const origIn = clip.sourceInUs;
                          attachDrag(e, (dx) => {
                            const deltaUs = Math.round(pxToUs(Math.abs(dx))) * (dx < 0 ? -1 : 1);
                            onUpdateAudioRange(
                              clip.id,
                              { sourceOutUs: Math.max(origIn + MIN_CLIP_DURATION_US, origOut + deltaUs) },
                              `aud-out:${clip.id}`
                            );
                          });
                        }}
                        className="absolute right-0 top-0 bottom-0 w-4 sm:w-2.5 bg-white/80 cursor-col-resize touch-none"
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {/* Playhead Indicator — moved directly via GPU transform in rAF (zero React re-renders) */}
            <div
              ref={playheadRef}
              style={{
                left: 0,
                transform: `translate3d(${TRACK_ORIGIN_OFFSET_PX + usToPx(playheadUs)}px, 0, 0)`,
              }}
              className="absolute top-0 bottom-0 w-[2px] bg-[#f47ca4] shadow-[0_0_8px_rgba(244,124,164,0.85)] pointer-events-none z-40 will-change-transform"
            >
              <div className={`w-3.5 h-3 -ml-[6px] rounded-full ${accentBg} border-2 border-white shadow`} />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
