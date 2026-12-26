import {
  AudioClipItem,
  MIN_CLIP_DURATION_US,
  SEC_US,
  TextAnimId,
  TimeUs,
  TransitionId,
  VideoFps,
  VideoSegment,
} from '../types/video';

export function secToUs(sec: number): TimeUs {
  if (!Number.isFinite(sec) || sec <= 0) return 0;
  return Math.max(0, Math.round(sec * SEC_US));
}

export function usToSec(us: TimeUs): number {
  if (!Number.isFinite(us) || us <= 0) return 0;
  return us / SEC_US;
}

export function clampTimeUs(us: TimeUs, minUs: TimeUs, maxUs: TimeUs): TimeUs {
  if (!Number.isFinite(us)) return minUs;
  return Math.min(maxUs, Math.max(minUs, Math.round(us)));
}

export function snapToFrameUs(us: TimeUs, fps: VideoFps): TimeUs {
  const frameIndex = Math.max(0, Math.round((us * fps) / SEC_US));
  return Math.round((frameIndex * SEC_US) / fps);
}

/**
 * Format microseconds as MM:SS.t (e.g., "01:04.2").
 */
export function formatTimeUs(us: TimeUs, showTenths: boolean = true): string {
  const safe = Math.max(0, Math.round(us));
  const totalTenths = Math.floor(safe / 100_000);
  const tenths = totalTenths % 10;
  const totalSec = Math.floor(totalTenths / 10);
  const secs = totalSec % 60;
  const mins = Math.floor(totalSec / 60);
  const mm = String(mins).padStart(2, '0');
  const ss = String(secs).padStart(2, '0');
  return showTenths ? `${mm}:${ss}.${tenths}` : `${mm}:${ss}`;
}

export function getSegmentTimelineDurationUs(seg: Pick<VideoSegment, 'sourceInUs' | 'sourceOutUs' | 'speed'>): TimeUs {
  const srcDur = Math.max(MIN_CLIP_DURATION_US, Math.round(seg.sourceOutUs - seg.sourceInUs));
  const speed = Math.min(4, Math.max(0.25, seg.speed || 1));
  return Math.max(MIN_CLIP_DURATION_US, Math.round(srcDur / speed));
}

export function getAudioTimelineDurationUs(clip: Pick<AudioClipItem, 'sourceInUs' | 'sourceOutUs'>): TimeUs {
  return Math.max(MIN_CLIP_DURATION_US, Math.round(clip.sourceOutUs - clip.sourceInUs));
}

/**
 * Maintain a magnetic gapless main track and clamp transitions so they never exceed
 * half of either neighboring clip's duration.
 */
export function recomputeMainTrackRipple(segments: VideoSegment[]): {
  main: VideoSegment[];
  durationUs: TimeUs;
} {
  let cursor = 0;
  const next: VideoSegment[] = segments.map((seg) => {
    const dur = getSegmentTimelineDurationUs(seg);
    const updated: VideoSegment = {
      ...seg,
      timelineStartUs: cursor,
    };
    cursor += dur;
    return updated;
  });

  for (let i = 0; i < next.length; i++) {
    const tr = next[i].transitionOut;
    if (!tr) continue;
    if (i === next.length - 1 || tr.presetId === 'cut') {
      next[i] = { ...next[i], transitionOut: undefined };
      continue;
    }
    const curDur = getSegmentTimelineDurationUs(next[i]);
    const nxtDur = getSegmentTimelineDurationUs(next[i + 1]);
    const maxTrans = Math.max(100_000, Math.floor(Math.min(curDur, nxtDur) / 2));
    next[i] = {
      ...next[i],
      transitionOut: {
        presetId: tr.presetId,
        durationUs: clampTimeUs(tr.durationUs, 100_000, maxTrans),
      },
    };
  }

  return { main: next, durationUs: cursor };
}

export interface ActivePlaybackState {
  segment: VideoSegment;
  segmentIndex: number;
  segmentLocalUs: TimeUs;
  sourceTimeUs: TimeUs;
  transition?: {
    presetId: TransitionId;
    progress: number; // 0..1
    nextSegment: VideoSegment;
    nextSourceTimeUs: TimeUs;
  };
}

/**
 * Resolve which main-track segment (and optional outgoing transition pair) is visible at playhead tUs.
 */
export function findActiveSegmentAt(
  main: VideoSegment[],
  tUs: TimeUs
): ActivePlaybackState | null {
  if (main.length === 0) return null;
  const clamped = Math.max(0, tUs);

  for (let i = 0; i < main.length; i++) {
    const seg = main[i];
    const start = seg.timelineStartUs;
    const dur = getSegmentTimelineDurationUs(seg);
    const end = start + dur;
    const isLast = i === main.length - 1;

    if (clamped < end || isLast) {
      const localUs = clampTimeUs(clamped - start, 0, dur);
      const speed = Math.min(4, Math.max(0.25, seg.speed || 1));
      const sourceTimeUs = clampTimeUs(
        seg.sourceInUs + Math.round(localUs * speed),
        seg.sourceInUs,
        seg.sourceOutUs
      );

      let transition: ActivePlaybackState['transition'];
      if (!isLast && seg.transitionOut && seg.transitionOut.presetId !== 'cut') {
        const transDur = seg.transitionOut.durationUs;
        const transStart = end - transDur;
        if (clamped >= transStart && transDur > 0) {
          const nextSeg = main[i + 1];
          const progress = Math.min(1, Math.max(0, (clamped - transStart) / transDur));
          const nextSpeed = Math.min(4, Math.max(0.25, nextSeg.speed || 1));
          const nextLocalUs = clampTimeUs(clamped - transStart, 0, getSegmentTimelineDurationUs(nextSeg));
          const nextSourceTimeUs = clampTimeUs(
            nextSeg.sourceInUs + Math.round(nextLocalUs * nextSpeed),
            nextSeg.sourceInUs,
            nextSeg.sourceOutUs
          );
          transition = {
            presetId: seg.transitionOut.presetId,
            progress,
            nextSegment: nextSeg,
            nextSourceTimeUs,
          };
        }
      }

      return {
        segment: seg,
        segmentIndex: i,
        segmentLocalUs: localUs,
        sourceTimeUs,
        transition,
      };
    }
  }

  return null;
}

export interface AnimTransformSample {
  opacity: number;
  translateYFrac: number; // fraction of canvas height
  scale: number;
}

const ANIM_DURATION_US = 350_000;

function easeOutCubic(t: number): number {
  const inv = 1 - Math.min(1, Math.max(0, t));
  return 1 - inv * inv * inv;
}

/**
 * Evaluate clean enter/exit keyframe animations for timed text/shape overlays.
 */
export function evaluateTextAnimTransform(
  tUs: TimeUs,
  startUs: TimeUs,
  endUs: TimeUs,
  enterAnim: TextAnimId,
  exitAnim: TextAnimId
): AnimTransformSample {
  const dur = Math.max(1, endUs - startUs);
  const animLen = Math.min(ANIM_DURATION_US, Math.floor(dur / 3));
  let opacity = 1;
  let translateYFrac = 0;
  let scale = 1;

  if (enterAnim !== 'none' && animLen > 0) {
    const enterElapsed = tUs - startUs;
    if (enterElapsed < animLen) {
      const p = easeOutCubic(enterElapsed / animLen);
      if (enterAnim === 'fade') {
        opacity *= p;
      } else if (enterAnim === 'slide-up') {
        opacity *= p;
        translateYFrac += (1 - p) * 0.06;
      } else if (enterAnim === 'pop-scale') {
        opacity *= p;
        scale *= 0.65 + 0.35 * (p + Math.sin(p * Math.PI) * 0.14);
      }
    }
  }

  if (exitAnim !== 'none' && animLen > 0) {
    const exitRemaining = endUs - tUs;
    if (exitRemaining < animLen) {
      const p = easeOutCubic(exitRemaining / animLen);
      if (exitAnim === 'fade') {
        opacity *= p;
      } else if (exitAnim === 'slide-up') {
        opacity *= p;
        translateYFrac -= (1 - p) * 0.04;
      } else if (exitAnim === 'pop-scale') {
        opacity *= p;
        scale *= 0.8 + 0.2 * p;
      }
    }
  }

  return {
    opacity: Math.min(1, Math.max(0, opacity)),
    translateYFrac,
    scale: Math.max(0.1, scale),
  };
}
