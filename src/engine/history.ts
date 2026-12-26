import { VideoProjectState } from '../types/video';
import { applyVideoCommand, VideoCommand } from './commands';

export const MAX_VIDEO_HISTORY = 100;

export interface VideoHistoryState {
  past: VideoProjectState[];
  present: VideoProjectState;
  future: VideoProjectState[];
  lastCoalesceKey: string | null;
}

export function createVideoHistory(initial: VideoProjectState): VideoHistoryState {
  return {
    past: [],
    present: initial,
    future: [],
    lastCoalesceKey: null,
  };
}

/**
 * Push a command onto the transactional history stack.
 * Continuous gestures (sliders, trim drags) sharing a coalesceKey merge into one undo step.
 */
export function dispatchVideoHistory(
  history: VideoHistoryState,
  cmd: VideoCommand,
  options?: { coalesceKey?: string; record?: boolean }
): VideoHistoryState {
  const next = applyVideoCommand(history.present, cmd);
  if (next === history.present) return history;

  const record = options?.record !== false;
  if (!record) {
    return {
      ...history,
      present: next,
    };
  }

  const key = options?.coalesceKey ?? null;
  if (key && key === history.lastCoalesceKey && history.past.length > 0) {
    return {
      ...history,
      present: next,
      future: [],
      lastCoalesceKey: key,
    };
  }

  const past = [...history.past, history.present];
  if (past.length > MAX_VIDEO_HISTORY) {
    past.splice(0, past.length - MAX_VIDEO_HISTORY);
  }

  return {
    past,
    present: next,
    future: [],
    lastCoalesceKey: key,
  };
}

export function clearHistoryCoalesce(history: VideoHistoryState): VideoHistoryState {
  if (!history.lastCoalesceKey) return history;
  return { ...history, lastCoalesceKey: null };
}

export function undoVideoHistory(history: VideoHistoryState): VideoHistoryState {
  if (history.past.length === 0) return history;
  const previous = history.past[history.past.length - 1];
  return {
    past: history.past.slice(0, -1),
    present: previous,
    future: [history.present, ...history.future].slice(0, MAX_VIDEO_HISTORY),
    lastCoalesceKey: null,
  };
}

export function redoVideoHistory(history: VideoHistoryState): VideoHistoryState {
  if (history.future.length === 0) return history;
  const next = history.future[0];
  return {
    past: [...history.past, history.present].slice(-MAX_VIDEO_HISTORY),
    present: next,
    future: history.future.slice(1),
    lastCoalesceKey: null,
  };
}

export function replaceVideoHistoryRoot(
  next: VideoProjectState
): VideoHistoryState {
  return createVideoHistory(next);
}
