import {
  MediaAssetRef,
  TimeUs,
  VideoExportOptions,
  VideoExportProgress,
  VideoExportResult,
  VideoProjectState,
} from '../types/video';
import { LoadedImageAsset } from './media';

export interface VideoEngineCapabilities {
  webCodecsVideo: boolean;
  webCodecsAudio: boolean;
  mediaRecorder: boolean;
  webGl2: boolean;
}

/**
 * Cross-platform video engine boundary.
 * Web implements WebCodecs + WebGL2 + mp4-muxer (MediaRecorder fallback).
 * Future Capacitor iOS/Android shells swap in Swift AVFoundation/Metal and Kotlin Media3/GLES 3.0.
 */
export interface VideoEngineAdapter {
  getCapabilities(): Promise<VideoEngineCapabilities>;
  importMediaFile(file: File): Promise<{ asset: MediaAssetRef; objectUrl: string } | null>;
  createTitleCardAsset(options: {
    label: string;
    bgColor: string;
    textColor: string;
    width: number;
    height: number;
  }): Promise<{ asset: MediaAssetRef; objectUrl: string } | null>;
  resolveAssetUrl(asset: MediaAssetRef): Promise<string | null>;
  extractThumbnails(
    url: string,
    count: number,
    heightPx?: number,
    shouldPause?: () => boolean
  ): Promise<string[]>;
  extractWaveformPeaks(url: string, bucketCount?: number): Promise<number[]>;
  extractStillFrame(
    project: VideoProjectState,
    atUs: TimeUs,
    objectUrls: Record<string, string>,
    maxDim?: number
  ): Promise<LoadedImageAsset | null>;
  exportProject(
    project: VideoProjectState,
    objectUrls: Record<string, string>,
    options: VideoExportOptions,
    onProgress: (progress: VideoExportProgress) => void,
    signal: AbortSignal
  ): Promise<VideoExportResult>;
}
