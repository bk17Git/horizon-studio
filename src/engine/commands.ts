import { AspectRatioType, DEFAULT_ADJUSTMENTS, Layer, PhotoAdjustments } from '../types/scrl';
import {
  AudioClipItem,
  DEFAULT_IMAGE_DURATION_US,
  MIN_CLIP_DURATION_US,
  MediaAssetRef,
  TimedOverlayItem,
  TimeUs,
  TransitionSpec,
  VideoFps,
  VideoProjectState,
  VideoSegment,
} from '../types/video';
import {
  clampTimeUs,
  getAudioTimelineDurationUs,
  getSegmentTimelineDurationUs,
  recomputeMainTrackRipple,
} from './time';

export type VideoCommand =
  | { type: 'SET_TITLE'; title: string }
  | { type: 'SET_ASPECT_RATIO'; aspectRatio: AspectRatioType }
  | { type: 'SET_BACKGROUND'; backgroundColor: string }
  | { type: 'SET_FPS'; fps: VideoFps }
  | { type: 'SET_MASTER_GAIN'; gain: number }
  | { type: 'REGISTER_ASSET'; asset: MediaAssetRef }
  | { type: 'ADD_MAIN_CLIP'; asset: MediaAssetRef; clipId: string; insertIndex?: number }
  | { type: 'REMOVE_MAIN_CLIP'; clipId: string }
  | { type: 'DUPLICATE_MAIN_CLIP'; clipId: string; newClipId: string }
  | { type: 'REORDER_MAIN_CLIP'; clipId: string; toIndex: number }
  | { type: 'TRIM_MAIN_CLIP'; clipId: string; sourceInUs: TimeUs; sourceOutUs: TimeUs }
  | { type: 'SPLIT_MAIN_CLIP'; atUs: TimeUs; newClipId: string; clipId?: string }
  | { type: 'SET_CLIP_SPEED'; clipId: string; speed: number }
  | { type: 'SET_CLIP_VOLUME'; clipId: string; volume?: number; muted?: boolean }
  | { type: 'SET_CLIP_FIT'; clipId: string; fit: 'cover' | 'contain' }
  | { type: 'SET_CLIP_FLIP_H'; clipId: string; flipH: boolean }
  | { type: 'SET_CLIP_ADJUSTMENTS'; clipId: string; patch: Partial<PhotoAdjustments> }
  | { type: 'RESET_CLIP_ADJUSTMENTS'; clipId: string }
  | { type: 'APPLY_ADJUSTMENTS_TO_ALL'; adjustments: PhotoAdjustments }
  | { type: 'SET_CLIP_TRANSITION'; clipId: string; transition?: TransitionSpec }
  | { type: 'ADD_OVERLAY'; item: TimedOverlayItem }
  | { type: 'UPDATE_OVERLAY'; overlayId: string; patch: Partial<Omit<TimedOverlayItem, 'id' | 'layer'>>; layerPatch?: Partial<Layer> }
  | { type: 'REMOVE_OVERLAY'; overlayId: string }
  | { type: 'ADD_AUDIO_CLIP'; asset: MediaAssetRef; clipId: string; role: AudioClipItem['role']; timelineStartUs?: TimeUs }
  | { type: 'UPDATE_AUDIO_CLIP'; clipId: string; patch: Partial<Omit<AudioClipItem, 'id' | 'assetId'>> }
  | { type: 'REMOVE_AUDIO_CLIP'; clipId: string };

export function createEmptyVideoProject(
  id: string,
  options?: {
    title?: string;
    aspectRatio?: AspectRatioType;
    backgroundColor?: string;
    fps?: VideoFps;
  }
): VideoProjectState {
  const now = Date.now();
  return {
    schemaVersion: 2,
    id,
    title: options?.title || 'Untitled Reel',
    aspectRatio: options?.aspectRatio || '9:16',
    backgroundColor: options?.backgroundColor || '#090d16',
    assets: {},
    timeline: {
      fps: options?.fps || 30,
      durationUs: 0,
      main: [],
      overlays: [],
      audio: [],
      masterGain: 1,
    },
    createdAt: now,
    updatedAt: now,
  };
}

function finalizeMain(project: VideoProjectState, mainSegments: VideoSegment[]): VideoProjectState {
  const rippled = recomputeMainTrackRipple(mainSegments);
  const maxOverlayEnd = project.timeline.overlays.reduce((acc, o) => Math.max(acc, o.endUs), 0);
  const maxAudioEnd = project.timeline.audio.reduce(
    (acc, a) => Math.max(acc, a.timelineStartUs + getAudioTimelineDurationUs(a)),
    0
  );
  const durationUs =
    rippled.main.length > 0
      ? Math.max(rippled.durationUs, maxOverlayEnd > rippled.durationUs ? rippled.durationUs : 0)
      : Math.max(maxOverlayEnd, maxAudioEnd);

  return {
    ...project,
    timeline: {
      ...project.timeline,
      main: rippled.main,
      durationUs: rippled.main.length > 0 ? rippled.durationUs : durationUs,
    },
    updatedAt: Date.now(),
  };
}

/**
 * Pure, immutable state reducer for all video timeline operations.
 * Guaranteed DOM-free so every editing invariant is unit-testable in Node via tsx.
 */
export function applyVideoCommand(project: VideoProjectState, cmd: VideoCommand): VideoProjectState {
  switch (cmd.type) {
    case 'SET_TITLE':
      return { ...project, title: cmd.title.slice(0, 80) || 'Untitled Reel', updatedAt: Date.now() };

    case 'SET_ASPECT_RATIO':
      return { ...project, aspectRatio: cmd.aspectRatio, updatedAt: Date.now() };

    case 'SET_BACKGROUND':
      return { ...project, backgroundColor: cmd.backgroundColor, updatedAt: Date.now() };

    case 'SET_FPS':
      return {
        ...project,
        timeline: { ...project.timeline, fps: cmd.fps },
        updatedAt: Date.now(),
      };

    case 'SET_MASTER_GAIN':
      return {
        ...project,
        timeline: {
          ...project.timeline,
          masterGain: Math.min(2, Math.max(0, cmd.gain)),
        },
        updatedAt: Date.now(),
      };

    case 'REGISTER_ASSET':
      return {
        ...project,
        assets: { ...project.assets, [cmd.asset.id]: cmd.asset },
        updatedAt: Date.now(),
      };

    case 'ADD_MAIN_CLIP': {
      const asset = cmd.asset;
      const isImage = asset.kind === 'image';
      const defaultDur = isImage
        ? DEFAULT_IMAGE_DURATION_US
        : Math.max(MIN_CLIP_DURATION_US, asset.durationUs || DEFAULT_IMAGE_DURATION_US);
      const seg: VideoSegment = {
        id: cmd.clipId,
        kind: isImage ? 'image-still' : 'video',
        assetId: asset.id,
        name: asset.name,
        timelineStartUs: 0,
        sourceInUs: 0,
        sourceOutUs: defaultDur,
        speed: 1,
        muted: false,
        volume: 1,
        fit: 'cover',
        flipH: false,
        adjustments: { ...DEFAULT_ADJUSTMENTS },
      };
      const nextMain = [...project.timeline.main];
      const idx =
        cmd.insertIndex !== undefined
          ? Math.max(0, Math.min(nextMain.length, cmd.insertIndex))
          : nextMain.length;
      nextMain.splice(idx, 0, seg);
      const withAsset: VideoProjectState = {
        ...project,
        assets: { ...project.assets, [asset.id]: asset },
      };
      return finalizeMain(withAsset, nextMain);
    }

    case 'REMOVE_MAIN_CLIP': {
      const nextMain = project.timeline.main.filter((s) => s.id !== cmd.clipId);
      return finalizeMain(project, nextMain);
    }

    case 'DUPLICATE_MAIN_CLIP': {
      const idx = project.timeline.main.findIndex((s) => s.id === cmd.clipId);
      if (idx === -1) return project;
      const orig = project.timeline.main[idx];
      const copy: VideoSegment = {
        ...orig,
        id: cmd.newClipId,
        adjustments: { ...orig.adjustments },
        transitionOut: undefined,
      };
      const nextMain = [...project.timeline.main];
      nextMain.splice(idx + 1, 0, copy);
      return finalizeMain(project, nextMain);
    }

    case 'REORDER_MAIN_CLIP': {
      const fromIdx = project.timeline.main.findIndex((s) => s.id === cmd.clipId);
      if (fromIdx === -1) return project;
      const targetIdx = Math.max(0, Math.min(project.timeline.main.length - 1, cmd.toIndex));
      if (fromIdx === targetIdx) return project;
      const nextMain = [...project.timeline.main];
      const [moved] = nextMain.splice(fromIdx, 1);
      nextMain.splice(targetIdx, 0, moved);
      return finalizeMain(project, nextMain);
    }

    case 'TRIM_MAIN_CLIP': {
      const nextMain = project.timeline.main.map((seg) => {
        if (seg.id !== cmd.clipId) return seg;
        const asset = project.assets[seg.assetId];
        const maxSourceUs =
          seg.kind === 'image-still'
            ? 30_000_000 // up to 30s still hold
            : Math.max(MIN_CLIP_DURATION_US, asset?.durationUs || seg.sourceOutUs);
        const speed = Math.min(4, Math.max(0.25, seg.speed || 1));
        const minSrcSpan = Math.max(MIN_CLIP_DURATION_US, Math.round(MIN_CLIP_DURATION_US * speed));
        const safeIn = clampTimeUs(cmd.sourceInUs, 0, Math.max(0, maxSourceUs - minSrcSpan));
        const safeOut = clampTimeUs(cmd.sourceOutUs, safeIn + minSrcSpan, maxSourceUs);
        return { ...seg, sourceInUs: safeIn, sourceOutUs: safeOut };
      });
      return finalizeMain(project, nextMain);
    }

    case 'SPLIT_MAIN_CLIP': {
      const main = project.timeline.main;
      const idx = cmd.clipId
        ? main.findIndex((s) => s.id === cmd.clipId)
        : main.findIndex((s) => {
            const dur = getSegmentTimelineDurationUs(s);
            return cmd.atUs > s.timelineStartUs && cmd.atUs < s.timelineStartUs + dur;
          });
      if (idx === -1) return project;

      const seg = main[idx];
      const dur = getSegmentTimelineDurationUs(seg);
      const localSplit = cmd.atUs - seg.timelineStartUs;
      if (localSplit < MIN_CLIP_DURATION_US || dur - localSplit < MIN_CLIP_DURATION_US) {
        return project;
      }

      const speed = Math.min(4, Math.max(0.25, seg.speed || 1));
      const splitSourceUs = clampTimeUs(
        seg.sourceInUs + Math.round(localSplit * speed),
        seg.sourceInUs + MIN_CLIP_DURATION_US,
        seg.sourceOutUs - MIN_CLIP_DURATION_US
      );

      const left: VideoSegment = {
        ...seg,
        sourceOutUs: splitSourceUs,
        transitionOut: undefined,
      };
      const right: VideoSegment = {
        ...seg,
        id: cmd.newClipId,
        sourceInUs: splitSourceUs,
        adjustments: { ...seg.adjustments },
        transitionOut: seg.transitionOut ? { ...seg.transitionOut } : undefined,
      };
      const nextMain = [...main];
      nextMain.splice(idx, 1, left, right);
      return finalizeMain(project, nextMain);
    }

    case 'SET_CLIP_SPEED': {
      const speed = Math.min(4, Math.max(0.25, Number.isFinite(cmd.speed) ? cmd.speed : 1));
      const nextMain = project.timeline.main.map((s) =>
        s.id === cmd.clipId ? { ...s, speed } : s
      );
      return finalizeMain(project, nextMain);
    }

    case 'SET_CLIP_VOLUME': {
      const nextMain = project.timeline.main.map((s) =>
        s.id === cmd.clipId
          ? {
              ...s,
              volume: cmd.volume !== undefined ? Math.min(2, Math.max(0, cmd.volume)) : s.volume,
              muted: cmd.muted !== undefined ? cmd.muted : s.muted,
            }
          : s
      );
      return {
        ...project,
        timeline: { ...project.timeline, main: nextMain },
        updatedAt: Date.now(),
      };
    }

    case 'SET_CLIP_FIT': {
      const nextMain = project.timeline.main.map((s) =>
        s.id === cmd.clipId ? { ...s, fit: cmd.fit } : s
      );
      return {
        ...project,
        timeline: { ...project.timeline, main: nextMain },
        updatedAt: Date.now(),
      };
    }

    case 'SET_CLIP_FLIP_H': {
      const nextMain = project.timeline.main.map((s) =>
        s.id === cmd.clipId ? { ...s, flipH: cmd.flipH } : s
      );
      return {
        ...project,
        timeline: { ...project.timeline, main: nextMain },
        updatedAt: Date.now(),
      };
    }

    case 'SET_CLIP_ADJUSTMENTS': {
      const nextMain = project.timeline.main.map((s) =>
        s.id === cmd.clipId
          ? { ...s, adjustments: { ...s.adjustments, ...cmd.patch } }
          : s
      );
      return {
        ...project,
        timeline: { ...project.timeline, main: nextMain },
        updatedAt: Date.now(),
      };
    }

    case 'RESET_CLIP_ADJUSTMENTS': {
      const nextMain = project.timeline.main.map((s) =>
        s.id === cmd.clipId ? { ...s, adjustments: { ...DEFAULT_ADJUSTMENTS } } : s
      );
      return {
        ...project,
        timeline: { ...project.timeline, main: nextMain },
        updatedAt: Date.now(),
      };
    }

    case 'APPLY_ADJUSTMENTS_TO_ALL': {
      const nextMain = project.timeline.main.map((s) => ({
        ...s,
        adjustments: { ...cmd.adjustments },
      }));
      return {
        ...project,
        timeline: { ...project.timeline, main: nextMain },
        updatedAt: Date.now(),
      };
    }

    case 'SET_CLIP_TRANSITION': {
      const nextMain = project.timeline.main.map((s) =>
        s.id === cmd.clipId
          ? { ...s, transitionOut: cmd.transition && cmd.transition.presetId !== 'cut' ? { ...cmd.transition } : undefined }
          : s
      );
      return finalizeMain(project, nextMain);
    }

    case 'ADD_OVERLAY': {
      const startUs = Math.max(0, Math.round(cmd.item.startUs));
      const endUs = Math.max(startUs + MIN_CLIP_DURATION_US, Math.round(cmd.item.endUs));
      const nextOverlays = [...project.timeline.overlays, { ...cmd.item, startUs, endUs }];
      return {
        ...project,
        timeline: { ...project.timeline, overlays: nextOverlays },
        updatedAt: Date.now(),
      };
    }

    case 'UPDATE_OVERLAY': {
      const nextOverlays = project.timeline.overlays.map((o) => {
        if (o.id !== cmd.overlayId) return o;
        const startUs = cmd.patch.startUs !== undefined ? Math.max(0, Math.round(cmd.patch.startUs)) : o.startUs;
        const endUsRaw = cmd.patch.endUs !== undefined ? Math.round(cmd.patch.endUs) : o.endUs;
        const endUs = Math.max(startUs + MIN_CLIP_DURATION_US, endUsRaw);
        return {
          ...o,
          ...cmd.patch,
          startUs,
          endUs,
          layer: cmd.layerPatch ? ({ ...o.layer, ...cmd.layerPatch } as Layer) : o.layer,
        };
      });
      return {
        ...project,
        timeline: { ...project.timeline, overlays: nextOverlays },
        updatedAt: Date.now(),
      };
    }

    case 'REMOVE_OVERLAY': {
      return {
        ...project,
        timeline: {
          ...project.timeline,
          overlays: project.timeline.overlays.filter((o) => o.id !== cmd.overlayId),
        },
        updatedAt: Date.now(),
      };
    }

    case 'ADD_AUDIO_CLIP': {
      const asset = cmd.asset;
      const dur = Math.max(MIN_CLIP_DURATION_US, asset.durationUs || 5_000_000);
      const clip: AudioClipItem = {
        id: cmd.clipId,
        assetId: asset.id,
        name: asset.name,
        role: cmd.role,
        timelineStartUs: Math.max(0, Math.round(cmd.timelineStartUs || 0)),
        sourceInUs: 0,
        sourceOutUs: dur,
        volume: cmd.role === 'music' ? 0.75 : 1.0,
        fadeInUs: 200_000,
        fadeOutUs: 400_000,
        duckUnderVoice: cmd.role === 'music',
      };
      return {
        ...project,
        assets: { ...project.assets, [asset.id]: asset },
        timeline: {
          ...project.timeline,
          audio: [...project.timeline.audio, clip],
        },
        updatedAt: Date.now(),
      };
    }

    case 'UPDATE_AUDIO_CLIP': {
      const nextAudio = project.timeline.audio.map((c) => {
        if (c.id !== cmd.clipId) return c;
        const asset = project.assets[c.assetId];
        const maxSourceUs = Math.max(MIN_CLIP_DURATION_US, asset?.durationUs || c.sourceOutUs);
        const sourceInUs =
          cmd.patch.sourceInUs !== undefined
            ? clampTimeUs(cmd.patch.sourceInUs, 0, Math.max(0, maxSourceUs - MIN_CLIP_DURATION_US))
            : c.sourceInUs;
        const sourceOutUs =
          cmd.patch.sourceOutUs !== undefined
            ? clampTimeUs(cmd.patch.sourceOutUs, sourceInUs + MIN_CLIP_DURATION_US, maxSourceUs)
            : Math.max(sourceInUs + MIN_CLIP_DURATION_US, c.sourceOutUs);
        const timelineStartUs =
          cmd.patch.timelineStartUs !== undefined
            ? Math.max(0, Math.round(cmd.patch.timelineStartUs))
            : c.timelineStartUs;
        const dur = sourceOutUs - sourceInUs;
        return {
          ...c,
          ...cmd.patch,
          sourceInUs,
          sourceOutUs,
          timelineStartUs,
          volume: cmd.patch.volume !== undefined ? Math.min(2, Math.max(0, cmd.patch.volume)) : c.volume,
          fadeInUs: cmd.patch.fadeInUs !== undefined ? clampTimeUs(cmd.patch.fadeInUs, 0, dur) : Math.min(c.fadeInUs, dur),
          fadeOutUs: cmd.patch.fadeOutUs !== undefined ? clampTimeUs(cmd.patch.fadeOutUs, 0, dur) : Math.min(c.fadeOutUs, dur),
        };
      });
      return {
        ...project,
        timeline: { ...project.timeline, audio: nextAudio },
        updatedAt: Date.now(),
      };
    }

    case 'REMOVE_AUDIO_CLIP': {
      return {
        ...project,
        timeline: {
          ...project.timeline,
          audio: project.timeline.audio.filter((c) => c.id !== cmd.clipId),
        },
        updatedAt: Date.now(),
      };
    }

    default:
      return project;
  }
}
