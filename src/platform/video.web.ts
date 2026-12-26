import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import {
  MediaAssetRef,
  SEC_US,
  TimeUs,
  VideoExportOptions,
  VideoExportProgress,
  VideoExportResult,
  VideoProjectState,
} from '../types/video';
import { buildExportGraphPlan, isValidExportDag } from '../engine/exportGraph';
import { findActiveSegmentAt, getAudioTimelineDurationUs, getSegmentTimelineDurationUs, usToSec } from '../engine/time';
import {
  DrawableMediaSource,
  HorizonWebGlFrameGrader,
  drawTimedOverlays,
  drawTransitionFrame,
} from '../engine/videoCompositor';
import { loadMediaBlob, persistMediaBlob } from '../utils/videoStorage';
import { LoadedImageAsset } from './media';
import { VideoEngineAdapter, VideoEngineCapabilities } from './video';

function uid(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

async function probeVideoFile(url: string): Promise<{ durationUs: TimeUs; width: number; height: number; hasAudio: boolean }> {
  return new Promise((resolve) => {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    const done = (res: { durationUs: TimeUs; width: number; height: number; hasAudio: boolean }) => {
      video.onloadedmetadata = null;
      video.onerror = null;
      video.src = '';
      resolve(res);
    };
    const timer = window.setTimeout(() => done({ durationUs: 3_000_000, width: 1080, height: 1920, hasAudio: true }), 4500);
    video.onloadedmetadata = () => {
      window.clearTimeout(timer);
      const dur = Number.isFinite(video.duration) && video.duration > 0 ? Math.round(video.duration * SEC_US) : 3_000_000;
      const anyVideo = video as HTMLVideoElement & { mozHasAudio?: boolean; webkitAudioDecodedByteCount?: number };
      const hasAudio =
        typeof anyVideo.mozHasAudio === 'boolean'
          ? anyVideo.mozHasAudio
          : typeof anyVideo.webkitAudioDecodedByteCount === 'number'
            ? anyVideo.webkitAudioDecodedByteCount > 0 || true
            : true;
      done({
        durationUs: dur,
        width: video.videoWidth || 1080,
        height: video.videoHeight || 1920,
        hasAudio,
      });
    };
    video.onerror = () => {
      window.clearTimeout(timer);
      done({ durationUs: 3_000_000, width: 1080, height: 1920, hasAudio: false });
    };
    video.src = url;
  });
}

async function probeAudioFile(blob: Blob): Promise<TimeUs> {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return 5_000_000;
    const ctx = new AudioCtx();
    try {
      const buf = await blob.arrayBuffer();
      const decoded = await ctx.decodeAudioData(buf);
      return Math.max(200_000, Math.round(decoded.duration * SEC_US));
    } finally {
      await ctx.close().catch(() => undefined);
    }
  } catch {
    return 5_000_000;
  }
}

async function probeImageFile(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth || 1080, height: img.naturalHeight || 1350 });
    img.onerror = () => resolve({ width: 1080, height: 1350 });
    img.src = url;
  });
}

async function loadImageEl(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!url.startsWith('blob:') && !url.startsWith('data:')) img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = url;
  });
}

async function seekVideoEl(video: HTMLVideoElement, timeSec: number): Promise<void> {
  const safeTime = Math.max(0, Math.min(Math.max(0, (video.duration || 0) - 0.01), timeSec));
  if (Math.abs(video.currentTime - safeTime) < 0.008 && video.readyState >= 2) {
    return;
  }
  await new Promise<void>((resolve) => {
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      video.removeEventListener('seeked', finish);
      video.removeEventListener('error', finish);
      window.clearTimeout(timer);
      resolve();
    };
    const timer = window.setTimeout(finish, 900);
    video.addEventListener('seeked', finish, { once: true });
    video.addEventListener('error', finish, { once: true });
    try {
      video.currentTime = safeTime;
    } catch {
      finish();
    }
  });
}

async function mixTimelineAudio(
  project: VideoProjectState,
  objectUrls: Record<string, string>,
  durationSec: number,
  sampleRate: number = 48_000
): Promise<AudioBuffer | null> {
  if (durationSec <= 0.05) return null;
  const totalSamples = Math.max(1, Math.ceil(durationSec * sampleRate));
  const OfflineCtx =
    window.OfflineAudioContext ||
    (window as unknown as { webkitOfflineAudioContext: typeof OfflineAudioContext }).webkitOfflineAudioContext;
  if (!OfflineCtx) return null;

  const ctx = new OfflineCtx(2, totalSamples, sampleRate);
  const decodedCache = new Map<string, AudioBuffer | null>();

  async function decodeAsset(assetId: string): Promise<AudioBuffer | null> {
    if (decodedCache.has(assetId)) return decodedCache.get(assetId)!;
    const url = objectUrls[assetId];
    if (!url) {
      decodedCache.set(assetId, null);
      return null;
    }
    try {
      const resp = await fetch(url);
      const ab = await resp.arrayBuffer();
      const buf = await ctx.decodeAudioData(ab);
      decodedCache.set(assetId, buf);
      return buf;
    } catch {
      decodedCache.set(assetId, null);
      return null;
    }
  }

  let scheduledAny = false;
  const masterGain = ctx.createGain();
  masterGain.gain.value = Math.min(2, Math.max(0, project.timeline.masterGain ?? 1));
  masterGain.connect(ctx.destination);

  // Collect voiceover windows for automatic music ducking
  const voiceWindows: { start: number; end: number }[] = project.timeline.audio
    .filter((c) => c.role === 'voiceover')
    .map((c) => ({
      start: usToSec(c.timelineStartUs),
      end: usToSec(c.timelineStartUs + getAudioTimelineDurationUs(c)),
    }));

  // 1. Main-track video clip audio
  for (const seg of project.timeline.main) {
    if (seg.kind !== 'video' || seg.muted || seg.volume <= 0) continue;
    const buf = await decodeAsset(seg.assetId);
    if (!buf) continue;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = Math.min(4, Math.max(0.25, seg.speed || 1));
    const gain = ctx.createGain();
    gain.gain.value = Math.min(2, Math.max(0, seg.volume));
    src.connect(gain);
    gain.connect(masterGain);

    const startAt = usToSec(seg.timelineStartUs);
    const offset = Math.min(Math.max(0, usToSec(seg.sourceInUs)), Math.max(0, buf.duration - 0.01));
    const srcDur = Math.max(0.01, Math.min(buf.duration - offset, usToSec(seg.sourceOutUs - seg.sourceInUs)));
    try {
      src.start(startAt, offset, srcDur);
      scheduledAny = true;
    } catch {
      // Ignore out-of-range scheduling
    }
  }

  // 2. Audio track clips (music / voiceover / sfx)
  for (const clip of project.timeline.audio) {
    if (clip.volume <= 0) continue;
    const buf = await decodeAsset(clip.assetId);
    if (!buf) continue;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const gain = ctx.createGain();
    const startAt = usToSec(clip.timelineStartUs);
    const offset = Math.min(Math.max(0, usToSec(clip.sourceInUs)), Math.max(0, buf.duration - 0.01));
    const dur = Math.max(0.01, Math.min(buf.duration - offset, usToSec(getAudioTimelineDurationUs(clip))));
    const baseVol = Math.min(2, Math.max(0, clip.volume));
    const fadeIn = Math.min(dur / 2, usToSec(clip.fadeInUs));
    const fadeOut = Math.min(dur / 2, usToSec(clip.fadeOutUs));

    if (fadeIn > 0.01) {
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.linearRampToValueAtTime(baseVol, startAt + fadeIn);
    } else {
      gain.gain.setValueAtTime(baseVol, startAt);
    }

    if (clip.duckUnderVoice && clip.role === 'music' && voiceWindows.length > 0) {
      const duckVol = baseVol * 0.32;
      for (const vw of voiceWindows) {
        if (vw.end <= startAt || vw.start >= startAt + dur) continue;
        const dStart = Math.max(startAt, vw.start);
        const dEnd = Math.min(startAt + dur, vw.end);
        gain.gain.setValueAtTime(baseVol, Math.max(startAt, dStart - 0.15));
        gain.gain.linearRampToValueAtTime(duckVol, dStart);
        gain.gain.setValueAtTime(duckVol, dEnd);
        gain.gain.linearRampToValueAtTime(baseVol, Math.min(startAt + dur, dEnd + 0.25));
      }
    }

    if (fadeOut > 0.01) {
      gain.gain.setValueAtTime(baseVol, Math.max(startAt + fadeIn, startAt + dur - fadeOut));
      gain.gain.linearRampToValueAtTime(0.0001, startAt + dur);
    }

    src.connect(gain);
    gain.connect(masterGain);
    try {
      src.start(startAt, offset, dur);
      scheduledAny = true;
    } catch {
      // Ignore
    }
  }

  if (!scheduledAny) return null;
  try {
    return await ctx.startRendering();
  } catch {
    return null;
  }
}

async function detectH264Config(width: number, height: number, fps: number, bitrate: number): Promise<VideoEncoderConfig | null> {
  if (typeof VideoEncoder === 'undefined' || typeof VideoFrame === 'undefined') return null;
  const codecs = ['avc1.640028', 'avc1.4d002a', 'avc1.42001f'];
  for (const codec of codecs) {
    const cfg: VideoEncoderConfig = {
      codec,
      width,
      height,
      bitrate,
      framerate: fps,
      hardwareAcceleration: 'prefer-hardware',
    };
    try {
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (support.supported) return support.config || cfg;
    } catch {
      // Try next profile
    }
  }
  return null;
}

async function detectAacSupport(sampleRate: number, bitrate: number): Promise<boolean> {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return false;
  try {
    const res = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels: 2,
      bitrate,
    });
    return Boolean(res.supported);
  } catch {
    return false;
  }
}

function encodeAudioBufferToChunks(
  audioBuffer: AudioBuffer,
  bitrate: number,
  onChunk: (chunk: EncodedAudioChunk, meta?: EncodedAudioChunkMetadata) => void
): Promise<void> {
  return new Promise((resolve, reject) => {
    const encoder = new AudioEncoder({
      output: onChunk,
      error: (err) => reject(err),
    });
    encoder.configure({
      codec: 'mp4a.40.2',
      numberOfChannels: 2,
      sampleRate: audioBuffer.sampleRate,
      bitrate,
    });

    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
    const chunkSize = 1024;
    const total = audioBuffer.length;

    for (let offset = 0; offset < total; offset += chunkSize) {
      const frames = Math.min(chunkSize, total - offset);
      const planar = new Float32Array(frames * 2);
      planar.set(ch0.subarray(offset, offset + frames), 0);
      planar.set(ch1.subarray(offset, offset + frames), frames);
      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: audioBuffer.sampleRate,
        numberOfFrames: frames,
        numberOfChannels: 2,
        timestamp: Math.round((offset / audioBuffer.sampleRate) * SEC_US),
        data: planar,
      });
      encoder.encode(audioData);
      audioData.close();
    }

    encoder
      .flush()
      .then(() => {
        encoder.close();
        resolve();
      })
      .catch(reject);
  });
}

async function prepareExportMediaMap(
  project: VideoProjectState,
  objectUrls: Record<string, string>
): Promise<Map<string, DrawableMediaSource>> {
  const map = new Map<string, DrawableMediaSource>();
  for (const seg of project.timeline.main) {
    if (map.has(seg.assetId)) continue;
    const url = objectUrls[seg.assetId];
    if (!url) continue;
    try {
      if (seg.kind === 'image-still') {
        map.set(seg.assetId, await loadImageEl(url));
      } else {
        const video = document.createElement('video');
        video.muted = true;
        video.playsInline = true;
        video.preload = 'auto';
        if (!url.startsWith('blob:') && !url.startsWith('data:')) video.crossOrigin = 'anonymous';
        video.src = url;
        await new Promise<void>((resolve) => {
          const done = () => resolve();
          video.addEventListener('loadeddata', done, { once: true });
          video.addEventListener('error', done, { once: true });
          window.setTimeout(done, 4000);
        });
        map.set(seg.assetId, video);
      }
    } catch {
      // Skip missing media cleanly
    }
  }
  return map;
}

function releaseExportMediaMap(map: Map<string, DrawableMediaSource>) {
  for (const el of map.values()) {
    if (typeof HTMLVideoElement !== 'undefined' && el instanceof HTMLVideoElement) {
      el.pause();
      el.src = '';
    }
  }
  map.clear();
}

export const webVideoEngine: VideoEngineAdapter = {
  async getCapabilities(): Promise<VideoEngineCapabilities> {
    const h264 = await detectH264Config(1080, 1920, 30, 6_000_000);
    const aac = await detectAacSupport(48_000, 128_000);
    const testCanvas = document.createElement('canvas');
    const webGl2 = Boolean(testCanvas.getContext('webgl2'));
    return {
      webCodecsVideo: Boolean(h264),
      webCodecsAudio: aac,
      mediaRecorder: typeof MediaRecorder !== 'undefined',
      webGl2,
    };
  },

  async importMediaFile(file: File): Promise<{ asset: MediaAssetRef; objectUrl: string } | null> {
    if (!file) return null;
    const isVideo = file.type.startsWith('video/');
    const isImage = file.type.startsWith('image/');
    const isAudio = file.type.startsWith('audio/');
    if (!isVideo && !isImage && !isAudio) return null;

    const id = uid(isVideo ? 'vid' : isAudio ? 'aud' : 'img');
    const objectUrl = URL.createObjectURL(file);
    let durationUs: TimeUs = 3_000_000;
    let width: number | undefined;
    let height: number | undefined;
    let hasAudio: boolean | undefined;

    if (isVideo) {
      const info = await probeVideoFile(objectUrl);
      durationUs = info.durationUs;
      width = info.width;
      height = info.height;
      hasAudio = info.hasAudio;
    } else if (isImage) {
      const info = await probeImageFile(objectUrl);
      width = info.width;
      height = info.height;
      durationUs = 3_000_000;
      hasAudio = false;
    } else {
      durationUs = await probeAudioFile(file);
      hasAudio = true;
    }

    const stored = await persistMediaBlob(id, file);
    const asset: MediaAssetRef = {
      id,
      kind: isVideo ? 'video' : isAudio ? 'audio' : 'image',
      storage: stored.storage,
      locator: stored.locator,
      name: file.name || (isVideo ? 'Video Clip' : isAudio ? 'Audio Track' : 'Photo'),
      mimeType: file.type || (isVideo ? 'video/mp4' : isAudio ? 'audio/mpeg' : 'image/png'),
      byteSize: file.size || 0,
      durationUs,
      width,
      height,
      hasAudio,
    };
    return { asset, objectUrl };
  },

  async createTitleCardAsset({ label, bgColor, textColor, width, height }) {
    const c = document.createElement('canvas');
    c.width = Math.max(2, width);
    c.height = Math.max(2, height);
    const ctx = c.getContext('2d');
    if (!ctx) return null;

    if (bgColor.startsWith('linear-gradient')) {
      const grad = ctx.createLinearGradient(0, 0, c.width, c.height);
      const colors = bgColor.match(/#[0-9a-fA-F]{3,8}/g) || ['#0492c2', '#0b0f19'];
      grad.addColorStop(0, colors[0]);
      grad.addColorStop(1, colors[1] || colors[0]);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = bgColor;
    }
    ctx.fillRect(0, 0, c.width, c.height);

    // Subtle editorial vignette glow
    const rad = ctx.createRadialGradient(c.width * 0.5, c.height * 0.42, c.width * 0.05, c.width * 0.5, c.height * 0.5, c.width * 0.85);
    rad.addColorStop(0, 'rgba(255,255,255,0.08)');
    rad.addColorStop(1, 'rgba(0,0,0,0.22)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, c.width, c.height);

    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const fontPx = Math.round(Math.min(c.width, c.height) * 0.085);
    ctx.font = `800 ${fontPx}px "Inter", sans-serif`;
    const words = (label || 'HORIZON').split(' ');
    const lines: string[] = [];
    let line = '';
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (ctx.measureText(next).width > c.width * 0.78 && line) {
        lines.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) lines.push(line);
    const lh = fontPx * 1.15;
    lines.forEach((l, i) => {
      ctx.fillText(l, c.width / 2, c.height / 2 + (i - (lines.length - 1) / 2) * lh);
    });

    const blob = await new Promise<Blob | null>((resolve) => c.toBlob(resolve, 'image/png'));
    if (!blob) return null;
    const id = uid('card');
    const objectUrl = URL.createObjectURL(blob);
    const stored = await persistMediaBlob(id, blob);
    return {
      asset: {
        id,
        kind: 'image',
        storage: stored.storage,
        locator: stored.locator,
        name: label || 'Title Card',
        mimeType: 'image/png',
        byteSize: blob.size,
        durationUs: 3_000_000,
        width: c.width,
        height: c.height,
        hasAudio: false,
      },
      objectUrl,
    };
  },

  async resolveAssetUrl(asset: MediaAssetRef): Promise<string | null> {
    if (asset.storage === 'remote') return asset.locator;
    const blob = await loadMediaBlob(asset);
    if (!blob) return null;
    return URL.createObjectURL(blob);
  },

  async extractThumbnails(
    url: string,
    count: number = 4,
    heightPx: number = 48,
    shouldPause?: () => boolean
  ): Promise<string[]> {
    const video = document.createElement('video');
    video.muted = true;
    video.playsInline = true;
    video.preload = 'metadata';
    if (!url.startsWith('blob:') && !url.startsWith('data:')) video.crossOrigin = 'anonymous';
    video.src = url;

    const ready = await new Promise<boolean>((resolve) => {
      const done = (ok: boolean) => resolve(ok);
      video.addEventListener('loadedmetadata', () => done(true), { once: true });
      video.addEventListener('error', () => done(false), { once: true });
      window.setTimeout(() => done(false), 3000);
    });
    if (!ready || !video.videoWidth || !video.videoHeight) {
      video.src = '';
      return [];
    }

    const dur = Number.isFinite(video.duration) && video.duration > 0 ? video.duration : 1;
    const aspect = video.videoWidth / video.videoHeight;
    const cw = Math.max(24, Math.round(heightPx * aspect));
    const c = document.createElement('canvas');
    c.width = cw;
    c.height = heightPx;
    const ctx = c.getContext('2d');
    if (!ctx) {
      video.src = '';
      return [];
    }

    const results: string[] = [];
    for (let i = 0; i < count; i++) {
      // Never compete with the device hardware decoder while live video is playing
      while (shouldPause?.()) {
        await new Promise((r) => window.setTimeout(r, 150));
      }
      const target = Math.min(Math.max(0, dur - 0.05), (dur * (i + 0.5)) / count);
      await seekVideoEl(video, target);
      try {
        ctx.drawImage(video, 0, 0, cw, heightPx);
        results.push(c.toDataURL('image/jpeg', 0.55));
      } catch {
        // Ignore tainted frame
      }
      // Yield back to the main thread so scrolling and playback stay silky
      await new Promise((r) => window.setTimeout(r, 20));
    }
    video.src = '';
    return results;
  },

  async extractWaveformPeaks(url: string, bucketCount: number = 120): Promise<number[]> {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return [];
    const ctx = new AudioCtx();
    try {
      const resp = await fetch(url);
      const ab = await resp.arrayBuffer();
      const buf = await ctx.decodeAudioData(ab);
      const ch = buf.getChannelData(0);
      const step = Math.max(1, Math.floor(ch.length / bucketCount));
      const peaks: number[] = [];
      let maxPeak = 0.001;
      for (let i = 0; i < bucketCount; i++) {
        const start = i * step;
        const end = Math.min(ch.length, start + step);
        let peak = 0;
        for (let j = start; j < end; j += Math.max(1, Math.floor((end - start) / 64))) {
          const v = Math.abs(ch[j]);
          if (v > peak) peak = v;
        }
        peaks.push(peak);
        if (peak > maxPeak) maxPeak = peak;
      }
      return peaks.map((p) => Number((p / maxPeak).toFixed(3)));
    } catch {
      return [];
    } finally {
      await ctx.close().catch(() => undefined);
    }
  },

  async extractStillFrame(
    project: VideoProjectState,
    atUs: TimeUs,
    objectUrls: Record<string, string>,
    maxDim: number = 1440
  ): Promise<LoadedImageAsset | null> {
    const active = findActiveSegmentAt(project.timeline.main, atUs);
    if (!active) return null;
    const plan = buildExportGraphPlan(project, {
      resolution: '1080p',
      fps: project.timeline.fps,
      quality: 'high',
      includeAudio: false,
    });
    const scale = Math.min(1, maxDim / Math.max(plan.width, plan.height));
    const w = Math.max(2, Math.round(plan.width * scale));
    const h = Math.max(2, Math.round(plan.height * scale));

    const url = objectUrls[active.segment.assetId];
    if (!url) return null;

    const grader = new HorizonWebGlFrameGrader(w, h);
    const out = document.createElement('canvas');
    out.width = w;
    out.height = h;
    const ctx = out.getContext('2d');
    if (!ctx) {
      grader.dispose();
      return null;
    }

    try {
      await grader.preloadLutAsync(active.segment.adjustments.activeLutId);
      let source: DrawableMediaSource;
      let videoEl: HTMLVideoElement | null = null;
      if (active.segment.kind === 'image-still') {
        source = await loadImageEl(url);
      } else {
        videoEl = document.createElement('video');
        videoEl.muted = true;
        videoEl.playsInline = true;
        videoEl.src = url;
        await new Promise<void>((r) => {
          videoEl!.addEventListener('loadeddata', () => r(), { once: true });
          window.setTimeout(r, 3000);
        });
        await seekVideoEl(videoEl, usToSec(active.sourceTimeUs));
        source = videoEl;
      }

      const graded = grader.render(source, w, h, active.segment.adjustments, {
        fit: active.segment.fit,
        flipH: active.segment.flipH,
        bgColor: project.backgroundColor,
        frameIndex: Math.round((atUs * 30) / SEC_US),
      });
      ctx.drawImage(graded, 0, 0, w, h);
      drawTimedOverlays(ctx, w, h, project.timeline.overlays, atUs);
      if (videoEl) {
        videoEl.pause();
        videoEl.src = '';
      }
      return { src: out.toDataURL('image/png'), width: w, height: h };
    } catch {
      return null;
    } finally {
      grader.dispose();
    }
  },

  async exportProject(
    project: VideoProjectState,
    objectUrls: Record<string, string>,
    options: VideoExportOptions,
    onProgress: (progress: VideoExportProgress) => void,
    signal: AbortSignal
  ): Promise<VideoExportResult> {
    if (project.timeline.main.length === 0) {
      throw new Error('Add at least one video clip or photo before exporting.');
    }

    const plan = buildExportGraphPlan(project, options);
    if (!isValidExportDag(plan)) {
      throw new Error('Export graph validation failed.');
    }
    if (plan.totalFrames <= 0) {
      throw new Error('Timeline duration must be greater than zero.');
    }

    onProgress({
      phase: 'prepare',
      progress: 3,
      framesDone: 0,
      totalFrames: plan.totalFrames,
      message: `Preparing ${plan.width}×${plan.height} @ ${plan.fps}fps...`,
    });

    const mediaMap = await prepareExportMediaMap(project, objectUrls);
    const graderA = new HorizonWebGlFrameGrader(plan.width, plan.height);
    const graderB = new HorizonWebGlFrameGrader(plan.width, plan.height);
    const compCanvas = document.createElement('canvas');
    compCanvas.width = plan.width;
    compCanvas.height = plan.height;
    const compCtx = compCanvas.getContext('2d');
    if (!compCtx) {
      graderA.dispose();
      graderB.dispose();
      releaseExportMediaMap(mediaMap);
      throw new Error('Unable to initialize export canvas context.');
    }

    // Preload all unique LUTs so frame 0 is graded deterministically
    const uniqueLuts = new Set<string>();
    for (const seg of project.timeline.main) {
      if (seg.adjustments.activeLutId) uniqueLuts.add(seg.adjustments.activeLutId);
    }
    for (const lutId of uniqueLuts) {
      await graderA.preloadLutAsync(lutId);
      await graderB.preloadLutAsync(lutId);
    }

    // Mix audio upfront if present
    let mixedAudio: AudioBuffer | null = null;
    if (plan.hasAudio && !signal.aborted) {
      onProgress({
        phase: 'audio-mix',
        progress: 8,
        framesDone: 0,
        totalFrames: plan.totalFrames,
        message: 'Mixing audio tracks & fades...',
      });
      mixedAudio = await mixTimelineAudio(project, objectUrls, usToSec(plan.durationUs), 48_000);
    }

    const renderSingleFrame = async (frameIdx: number) => {
      const tUs = Math.min(plan.durationUs, Math.round((frameIdx * SEC_US) / plan.fps));
      const active = findActiveSegmentAt(project.timeline.main, tUs);
      compCtx.fillStyle = project.backgroundColor || '#090d16';
      compCtx.fillRect(0, 0, plan.width, plan.height);

      if (active) {
        const srcA = mediaMap.get(active.segment.assetId);
        if (srcA) {
          if (typeof HTMLVideoElement !== 'undefined' && srcA instanceof HTMLVideoElement) {
            await seekVideoEl(srcA, usToSec(active.sourceTimeUs));
          }
          const gradedA = graderA.render(srcA, plan.width, plan.height, active.segment.adjustments, {
            fit: active.segment.fit,
            flipH: active.segment.flipH,
            bgColor: project.backgroundColor,
            frameIndex: frameIdx,
          });

          if (active.transition) {
            const srcB = mediaMap.get(active.transition.nextSegment.assetId);
            if (srcB) {
              if (typeof HTMLVideoElement !== 'undefined' && srcB instanceof HTMLVideoElement) {
                await seekVideoEl(srcB, usToSec(active.transition.nextSourceTimeUs));
              }
              const gradedB = graderB.render(
                srcB,
                plan.width,
                plan.height,
                active.transition.nextSegment.adjustments,
                {
                  fit: active.transition.nextSegment.fit,
                  flipH: active.transition.nextSegment.flipH,
                  bgColor: project.backgroundColor,
                  frameIndex: frameIdx,
                }
              );
              drawTransitionFrame(
                compCtx,
                plan.width,
                plan.height,
                gradedA,
                gradedB,
                active.transition.presetId,
                active.transition.progress
              );
            } else {
              compCtx.drawImage(gradedA, 0, 0, plan.width, plan.height);
            }
          } else {
            compCtx.drawImage(gradedA, 0, 0, plan.width, plan.height);
          }
        }
      }

      drawTimedOverlays(compCtx, plan.width, plan.height, project.timeline.overlays, tUs);
      return tUs;
    };

    try {
      if (signal.aborted) throw new Error('Export cancelled');

      // Primary path: WebCodecs H.264 (+ AAC) + mp4-muxer fastStart
      const h264Config = await detectH264Config(plan.width, plan.height, plan.fps, plan.videoBitrateBps);
      const canMuxAac = Boolean(mixedAudio && (await detectAacSupport(mixedAudio.sampleRate, plan.audioBitrateBps)));

      if (h264Config) {
        const target = new ArrayBufferTarget();
        const muxer = new Muxer({
          target,
          video: { codec: 'avc', width: plan.width, height: plan.height },
          audio: canMuxAac && mixedAudio
            ? { codec: 'aac', numberOfChannels: 2, sampleRate: mixedAudio.sampleRate }
            : undefined,
          fastStart: 'in-memory',
        });

        let encoderError: Error | null = null;
        const videoEncoder = new VideoEncoder({
          output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
          error: (e) => {
            encoderError = e instanceof Error ? e : new Error(String(e));
          },
        });
        videoEncoder.configure(h264Config);

        try {
          for (let i = 0; i < plan.totalFrames; i++) {
            if (signal.aborted) throw new Error('Export cancelled');
            if (encoderError) throw encoderError;

            const tUs = await renderSingleFrame(i);
            const frameDurUs = Math.round(SEC_US / plan.fps);
            const frame = new VideoFrame(compCanvas, {
              timestamp: tUs,
              duration: frameDurUs,
            });
            videoEncoder.encode(frame, { keyFrame: i % (plan.fps * 2) === 0 });
            frame.close();

            // Backpressure guard to keep VRAM bounded on mobile WebViews
            if (videoEncoder.encodeQueueSize > 6) {
              await new Promise<void>((resolve) => {
                const check = () => {
                  if (videoEncoder.encodeQueueSize <= 2 || signal.aborted) resolve();
                  else window.setTimeout(check, 8);
                };
                check();
              });
            }

            if (i % 2 === 0 || i === plan.totalFrames - 1) {
              const pct = 12 + Math.round(((i + 1) / plan.totalFrames) * 76);
              onProgress({
                phase: 'decode-render',
                progress: pct,
                framesDone: i + 1,
                totalFrames: plan.totalFrames,
                message: `Rendering frame ${i + 1} / ${plan.totalFrames}`,
              });
              await new Promise((r) => window.setTimeout(r, 0));
            }
          }

          onProgress({
            phase: 'mux',
            progress: 92,
            framesDone: plan.totalFrames,
            totalFrames: plan.totalFrames,
            message: 'Finalizing MP4 video...',
          });
          await videoEncoder.flush();

          if (canMuxAac && mixedAudio) {
            await encodeAudioBufferToChunks(mixedAudio, plan.audioBitrateBps, (chunk, meta) => {
              muxer.addAudioChunk(chunk, meta);
            });
          }

          muxer.finalize();
          const blob = new Blob([target.buffer], { type: 'video/mp4' });
          onProgress({
            phase: 'finalize',
            progress: 100,
            framesDone: plan.totalFrames,
            totalFrames: plan.totalFrames,
            message: 'Export complete!',
          });
          return {
            blob,
            mimeType: 'video/mp4',
            extension: 'mp4',
            encoder: 'webcodecs-mp4',
            width: plan.width,
            height: plan.height,
            fps: plan.fps,
            durationUs: plan.durationUs,
            byteSize: blob.size,
          };
        } finally {
          if (videoEncoder.state !== 'closed') {
            try {
              videoEncoder.close();
            } catch {
              // Ignore
            }
          }
        }
      }

      // Automatic fallback: MediaRecorder (WebM/MP4) when WebCodecs H.264 unavailable
      if (typeof MediaRecorder === 'undefined' || typeof compCanvas.captureStream !== 'function') {
        throw new Error('This browser does not support WebCodecs or MediaRecorder video export.');
      }

      const preferredTypes = [
        'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const mimeType = preferredTypes.find((t) => MediaRecorder.isTypeSupported(t)) || 'video/webm';
      const isMp4 = mimeType.startsWith('video/mp4');
      const stream = compCanvas.captureStream(plan.fps);
      let audioCtx: AudioContext | null = null;
      if (mixedAudio) {
        try {
          const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          audioCtx = new AudioCtx({ sampleRate: mixedAudio.sampleRate });
          const dest = audioCtx.createMediaStreamDestination();
          const bufSrc = audioCtx.createBufferSource();
          bufSrc.buffer = mixedAudio;
          bufSrc.connect(dest);
          bufSrc.start(0);
          dest.stream.getAudioTracks().forEach((tr) => stream.addTrack(tr));
        } catch {
          // Continue video-only if audio stream mux fails
        }
      }

      const chunks: BlobPart[] = [];
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: plan.videoBitrateBps,
      });
      const donePromise = new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (e) => {
          if (e.data && e.data.size > 0) chunks.push(e.data);
        };
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
        recorder.onerror = (e) => reject(e);
      });

      recorder.start(100);
      const startWall = performance.now();
      for (let i = 0; i < plan.totalFrames; i++) {
        if (signal.aborted) {
          recorder.stop();
          throw new Error('Export cancelled');
        }
        await renderSingleFrame(i);
        const pct = 10 + Math.round(((i + 1) / plan.totalFrames) * 85);
        onProgress({
          phase: 'decode-render',
          progress: pct,
          framesDone: i + 1,
          totalFrames: plan.totalFrames,
          message: `Recording frame ${i + 1} / ${plan.totalFrames}`,
        });
        const targetElapsedMs = ((i + 1) / plan.fps) * 1000;
        const waitMs = Math.max(0, targetElapsedMs - (performance.now() - startWall));
        await new Promise((r) => window.setTimeout(r, waitMs));
      }
      recorder.stop();
      const blob = await donePromise;
      await audioCtx?.close().catch(() => undefined);

      onProgress({
        phase: 'finalize',
        progress: 100,
        framesDone: plan.totalFrames,
        totalFrames: plan.totalFrames,
        message: 'Export complete!',
      });
      return {
        blob,
        mimeType,
        extension: isMp4 ? 'mp4' : 'webm',
        encoder: 'mediarecorder',
        width: plan.width,
        height: plan.height,
        fps: plan.fps,
        durationUs: plan.durationUs,
        byteSize: blob.size,
      };
    } finally {
      graderA.dispose();
      graderB.dispose();
      releaseExportMediaMap(mediaMap);
    }
  },
};

export function createSampleGradientPreview(mainCount: number): number {
  return getSegmentTimelineDurationUs({ sourceInUs: 0, sourceOutUs: mainCount * SEC_US, speed: 1 });
}
