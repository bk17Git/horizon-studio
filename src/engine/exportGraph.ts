import { ASPECT_RATIOS } from '../types/scrl';
import {
  ExportGraphNode,
  ExportGraphPlan,
  SEC_US,
  VideoExportOptions,
  VideoProjectState,
} from '../types/video';

function toEven(n: number): number {
  const rounded = Math.max(2, Math.round(n));
  return rounded % 2 === 0 ? rounded : rounded - 1;
}

/**
 * Compute crisp, H.264 macroblock-safe (even pixel dimensions) export resolution.
 */
export function computeVideoExportDimensions(
  aspectRatio: VideoProjectState['aspectRatio'],
  resolution: VideoExportOptions['resolution']
): { width: number; height: number } {
  const base = ASPECT_RATIOS[aspectRatio] || ASPECT_RATIOS['9:16'];
  const shortEdge = resolution === '1080p' ? 1080 : 720;
  const currentShort = Math.min(base.width, base.height);
  const scale = shortEdge / currentShort;
  return {
    width: toEven(base.width * scale),
    height: toEven(base.height * scale),
  };
}

/**
 * Compile a VideoProjectState into a deterministic, validated DAG export plan.
 */
export function buildExportGraphPlan(
  project: VideoProjectState,
  options: VideoExportOptions
): ExportGraphPlan {
  const { width, height } = computeVideoExportDimensions(project.aspectRatio, options.resolution);
  const fps = options.fps;
  const durationUs = Math.max(0, Math.round(project.timeline.durationUs));
  const totalFrames = durationUs > 0 ? Math.max(1, Math.round((durationUs * fps) / SEC_US)) : 0;

  const is1080 = options.resolution === '1080p';
  const fpsFactor = fps === 60 ? 1.45 : fps === 24 ? 0.88 : 1.0;
  const baseBps = is1080
    ? options.quality === 'high'
      ? 10_000_000
      : 6_500_000
    : options.quality === 'high'
      ? 5_000_000
      : 3_200_000;
  const videoBitrateBps = Math.round(baseBps * fpsFactor);
  const audioBitrateBps = options.quality === 'high' ? 192_000 : 128_000;

  const hasAudio =
    options.includeAudio &&
    (project.timeline.audio.length > 0 ||
      project.timeline.main.some(
        (s) => s.kind === 'video' && !s.muted && s.volume > 0 && project.assets[s.assetId]?.hasAudio !== false
      ));

  const nodes: ExportGraphNode[] = [
    { id: 'probe', kind: 'probe', dependsOn: [], label: 'Verify timeline assets' },
  ];

  const muxDeps: string[] = [];

  if (hasAudio) {
    nodes.push({
      id: 'audio-mix',
      kind: 'audio-mix',
      dependsOn: ['probe'],
      label: 'Mix audio, fades & voice ducking (48 kHz)',
    });
    muxDeps.push('audio-mix');
  }

  nodes.push({
    id: 'video-render',
    kind: 'video-render',
    dependsOn: ['probe'],
    label: `Decode, grade LUT/Chroma & composite (${width}×${height})`,
  });

  if (project.timeline.overlays.length > 0) {
    nodes.push({
      id: 'overlay-raster',
      kind: 'overlay-raster',
      dependsOn: ['video-render'],
      label: `Composite ${project.timeline.overlays.length} timed overlay(s)`,
    });
    muxDeps.push('overlay-raster');
  } else {
    muxDeps.push('video-render');
  }

  nodes.push({
    id: 'encode-mux',
    kind: 'encode-mux',
    dependsOn: muxDeps,
    label: 'Hardware encode & fast-start MP4 mux',
  });

  return {
    width,
    height,
    fps,
    durationUs,
    totalFrames,
    videoBitrateBps,
    audioBitrateBps,
    hasAudio,
    nodes,
  };
}

/**
 * Validate topological acyclicity of an ExportGraphPlan (Kahn's algorithm).
 */
export function isValidExportDag(plan: ExportGraphPlan): boolean {
  const inDegree = new Map<string, number>();
  const children = new Map<string, string[]>();
  for (const node of plan.nodes) {
    inDegree.set(node.id, 0);
    children.set(node.id, []);
  }
  for (const node of plan.nodes) {
    for (const dep of node.dependsOn) {
      if (!inDegree.has(dep)) return false;
      inDegree.set(node.id, (inDegree.get(node.id) || 0) + 1);
      children.get(dep)!.push(node.id);
    }
  }
  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  let visited = 0;
  while (queue.length > 0) {
    const id = queue.shift()!;
    visited++;
    for (const next of children.get(id) || []) {
      const d = (inDegree.get(next) || 0) - 1;
      inDegree.set(next, d);
      if (d === 0) queue.push(next);
    }
  }
  return visited === plan.nodes.length;
}
