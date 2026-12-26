import { AspectRatioType, Layer, PhotoAdjustments } from './scrl';

/**
 * Integer microsecond timebase (1 second = 1_000_000 us).
 * Avoids IEEE-754 drift across trims, splits, speed ramps, and A/V sync.
 */
export type TimeUs = number;
export const SEC_US = 1_000_000;
export const MIN_CLIP_DURATION_US = 200_000; // 0.2s minimum clip/overlay duration
export const DEFAULT_IMAGE_DURATION_US = 3_000_000; // 3.0s default photo clip

export type VideoFps = 24 | 30 | 60;
export type TransitionId =
  | 'cut'
  | 'dissolve'
  | 'slide-left'
  | 'slide-right'
  | 'zoom-fade'
  | 'dip-black';

export type TextAnimId = 'none' | 'fade' | 'slide-up' | 'pop-scale';
export type AudioRole = 'music' | 'voiceover' | 'sfx';

export interface MediaAssetRef {
  id: string;
  kind: 'video' | 'audio' | 'image';
  storage: 'opfs' | 'idb-blob' | 'blob-ephemeral' | 'remote';
  locator: string; // OPFS path, IDB key, blob URL (ephemeral), or https URL
  name: string;
  mimeType: string;
  byteSize: number;
  durationUs: TimeUs;
  width?: number;
  height?: number;
  fps?: number;
  hasAudio?: boolean;
  missing?: boolean;
}

export interface TransitionSpec {
  presetId: TransitionId;
  durationUs: TimeUs; // clamped <= min(prev.dur, next.dur) / 2
}

export interface VideoSegment {
  id: string;
  kind: 'video' | 'image-still';
  assetId: string;
  name: string;
  timelineStartUs: TimeUs; // maintained by main-track magnetic ripple
  sourceInUs: TimeUs;
  sourceOutUs: TimeUs;
  speed: number; // 0.25..4.0
  muted: boolean;
  volume: number; // 0..2 linear gain
  fit: 'cover' | 'contain';
  flipH: boolean;
  adjustments: PhotoAdjustments;
  transitionOut?: TransitionSpec;
}

export interface TimedOverlayItem {
  id: string;
  startUs: TimeUs;
  endUs: TimeUs;
  layer: Layer; // Reuses Horizon's TextLayer / ShapeLayer / ImageLayer directly
  enterAnim: TextAnimId;
  exitAnim: TextAnimId;
}

export interface AudioClipItem {
  id: string;
  assetId: string;
  name: string;
  role: AudioRole;
  timelineStartUs: TimeUs;
  sourceInUs: TimeUs;
  sourceOutUs: TimeUs;
  volume: number; // 0..2
  fadeInUs: TimeUs;
  fadeOutUs: TimeUs;
  duckUnderVoice: boolean;
}

export interface VideoTimeline {
  fps: VideoFps;
  durationUs: TimeUs;
  main: VideoSegment[];
  overlays: TimedOverlayItem[];
  audio: AudioClipItem[];
  masterGain: number; // 0..2
}

export interface VideoProjectState {
  schemaVersion: 2;
  id: string;
  title: string;
  aspectRatio: AspectRatioType;
  backgroundColor: string;
  assets: Record<string, MediaAssetRef>;
  timeline: VideoTimeline;
  createdAt: number;
  updatedAt: number;
}

export interface SavedVideoProjectMeta {
  id: string;
  title: string;
  aspectRatio: AspectRatioType;
  backgroundColor: string;
  clipCount: number;
  durationUs: TimeUs;
  updatedAt: number;
  state: VideoProjectState;
}

export interface VideoExportOptions {
  resolution: '720p' | '1080p';
  fps: VideoFps;
  quality: 'standard' | 'high';
  includeAudio: boolean;
}

export interface VideoExportProgress {
  phase: 'prepare' | 'audio-mix' | 'decode-render' | 'mux' | 'finalize';
  progress: number; // 0..100
  framesDone: number;
  totalFrames: number;
  message: string;
}

export interface VideoExportResult {
  blob: Blob;
  mimeType: string;
  extension: 'mp4' | 'webm';
  encoder: 'webcodecs-mp4' | 'mediarecorder';
  width: number;
  height: number;
  fps: VideoFps;
  durationUs: TimeUs;
  byteSize: number;
}

export interface ExportGraphNode {
  id: string;
  kind: 'probe' | 'video-render' | 'overlay-raster' | 'audio-mix' | 'encode-mux';
  dependsOn: string[];
  label: string;
}

export interface ExportGraphPlan {
  width: number;
  height: number;
  fps: VideoFps;
  durationUs: TimeUs;
  totalFrames: number;
  videoBitrateBps: number;
  audioBitrateBps: number;
  hasAudio: boolean;
  nodes: ExportGraphNode[];
}
