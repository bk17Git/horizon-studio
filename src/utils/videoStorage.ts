import { ASPECT_RATIOS } from '../types/scrl';
import {
  MediaAssetRef,
  SavedVideoProjectMeta,
  VideoProjectState,
} from '../types/video';
import {
  VIDEO_PROJECTS_STORE,
  deleteFromDb,
  deleteMediaBlobFromDb,
  getPref,
  isIndexedDbAvailable,
  putInDb,
  putMediaBlobInDb,
  readAllFromDb,
  readMediaBlobFromDb,
  readOneFromDb,
  removePref,
  setPref,
} from '../platform/storage';
import {
  markProjectMetadataDeleted,
  upsertProjectMetadata,
} from '../platform/projectRegistry';
import { sanitizeBackground } from './validation';

const VIDEO_CRASH_KEY = 'horizon_video_crash_v1';
const VIDEO_FALLBACK_KEY = 'horizon_video_projects_v1';
const MAX_VIDEO_PROJECTS = 12;
const OPFS_MEDIA_DIR = 'horizon_video_media';

function isSafeVideoProject(candidate: unknown): candidate is VideoProjectState {
  if (!candidate || typeof candidate !== 'object') return false;
  const p = candidate as Partial<VideoProjectState>;
  if (typeof p.id !== 'string' || !p.id) return false;
  if (!p.aspectRatio || !Object.prototype.hasOwnProperty.call(ASPECT_RATIOS, p.aspectRatio)) {
    return false;
  }
  if (!p.timeline || !Array.isArray(p.timeline.main) || !Array.isArray(p.timeline.overlays) || !Array.isArray(p.timeline.audio)) {
    return false;
  }
  if (!p.assets || typeof p.assets !== 'object') return false;
  return true;
}

function normalizeVideoMeta(raw: unknown): SavedVideoProjectMeta | null {
  if (!raw || typeof raw !== 'object') return null;
  const entry = raw as Partial<SavedVideoProjectMeta>;
  if (!isSafeVideoProject(entry.state)) return null;
  const safeBg = sanitizeBackground(entry.backgroundColor || entry.state.backgroundColor, '#090d16');
  return {
    id: String(entry.id || entry.state.id),
    title: typeof entry.title === 'string' && entry.title ? entry.title : entry.state.title || 'Untitled Reel',
    aspectRatio: entry.state.aspectRatio,
    backgroundColor: safeBg,
    clipCount: entry.state.timeline.main.length,
    durationUs: Math.max(0, Number(entry.state.timeline.durationUs || 0)),
    updatedAt: typeof entry.updatedAt === 'number' && Number.isFinite(entry.updatedAt) ? entry.updatedAt : Date.now(),
    state: {
      ...entry.state,
      backgroundColor: safeBg,
    },
  };
}

function buildMeta(project: VideoProjectState): SavedVideoProjectMeta {
  const safeBg = sanitizeBackground(project.backgroundColor, '#090d16');
  return {
    id: project.id,
    title: project.title || 'Untitled Reel',
    aspectRatio: project.aspectRatio,
    backgroundColor: safeBg,
    clipCount: project.timeline.main.length,
    durationUs: Math.max(0, project.timeline.durationUs || 0),
    updatedAt: Date.now(),
    state: {
      ...project,
      backgroundColor: safeBg,
    },
  };
}

function sanitizeOpfsFilename(assetId: string): string {
  return assetId.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
}

async function getOpfsMediaDir(): Promise<FileSystemDirectoryHandle | null> {
  try {
    if (typeof navigator === 'undefined' || !navigator.storage?.getDirectory) return null;
    const root = await navigator.storage.getDirectory();
    return await root.getDirectoryHandle(OPFS_MEDIA_DIR, { create: true });
  } catch {
    return null;
  }
}

/**
 * Persist binary video/audio/image media outside localStorage/JSON state.
 * Prefers Web OPFS (zero base64 overhead, low RAM); falls back cleanly to IndexedDB Blob store.
 */
export async function persistMediaBlob(
  assetId: string,
  blob: Blob
): Promise<{ storage: MediaAssetRef['storage']; locator: string }> {
  const safeName = sanitizeOpfsFilename(assetId);
  const opfsDir = await getOpfsMediaDir();
  if (opfsDir) {
    try {
      const fileHandle = await opfsDir.getFileHandle(safeName, { create: true });
      if (typeof fileHandle.createWritable === 'function') {
        const writable = await fileHandle.createWritable();
        await writable.write(blob);
        await writable.close();
        return { storage: 'opfs', locator: safeName };
      }
    } catch {
      // Fall through to IndexedDB Blob store (e.g., older Safari OPFS quirks)
    }
  }

  const ok = await putMediaBlobInDb(safeName, blob, blob.type || 'application/octet-stream');
  if (ok) {
    return { storage: 'idb-blob', locator: safeName };
  }

  return { storage: 'blob-ephemeral', locator: URL.createObjectURL(blob) };
}

export async function loadMediaBlob(ref: MediaAssetRef): Promise<Blob | null> {
  if (ref.storage === 'opfs') {
    const dir = await getOpfsMediaDir();
    if (!dir) return null;
    try {
      const handle = await dir.getFileHandle(sanitizeOpfsFilename(ref.locator));
      return await handle.getFile();
    } catch {
      return null;
    }
  }
  if (ref.storage === 'idb-blob') {
    return readMediaBlobFromDb(sanitizeOpfsFilename(ref.locator));
  }
  if (ref.storage === 'blob-ephemeral' || ref.storage === 'remote') {
    try {
      const resp = await fetch(ref.locator);
      if (!resp.ok) return null;
      return await resp.blob();
    } catch {
      return null;
    }
  }
  return null;
}

export async function removeMediaBlob(ref: MediaAssetRef): Promise<void> {
  const safeName = sanitizeOpfsFilename(ref.locator);
  if (ref.storage === 'opfs') {
    const dir = await getOpfsMediaDir();
    if (dir) {
      try {
        await dir.removeEntry(safeName);
      } catch {
        // Already removed
      }
    }
  } else if (ref.storage === 'idb-blob') {
    await deleteMediaBlobFromDb(safeName);
  } else if (ref.storage === 'blob-ephemeral' && ref.locator.startsWith('blob:')) {
    try {
      URL.revokeObjectURL(ref.locator);
    } catch {
      // Ignore
    }
  }
}

/**
 * Metadata-only synchronous emergency checkpoint (< 50 KB, never contains raw video/audio bytes).
 */
export function saveVideoCrashCheckpointSync(project: VideoProjectState): boolean {
  if (project.timeline.main.length === 0 && project.timeline.overlays.length === 0 && project.timeline.audio.length === 0) {
    return false;
  }
  try {
    const meta = buildMeta(project);
    const json = JSON.stringify(meta);
    if (json.length > 500_000) return false;
    return setPref(VIDEO_CRASH_KEY, json);
  } catch {
    return false;
  }
}

export function readVideoCrashCheckpoint(): SavedVideoProjectMeta | null {
  try {
    const raw = getPref(VIDEO_CRASH_KEY);
    if (!raw) return null;
    return normalizeVideoMeta(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function clearVideoCrashCheckpointIfMatches(id: string): void {
  const cur = readVideoCrashCheckpoint();
  if (cur && cur.id === id) {
    removePref(VIDEO_CRASH_KEY);
  }
}

export async function saveVideoProject(project: VideoProjectState): Promise<void> {
  if (
    project.timeline.main.length === 0 &&
    project.timeline.overlays.length === 0 &&
    project.timeline.audio.length === 0
  ) {
    return;
  }

  const meta = buildMeta(project);
  void upsertProjectMetadata({
    projectId: meta.id,
    kind: 'video',
    title: meta.title,
    aspectRatio: meta.aspectRatio,
    slideCount: 0,
  });
  if (isIndexedDbAvailable()) {
    const ok = await putInDb(VIDEO_PROJECTS_STORE, meta);
    if (ok) {
      clearVideoCrashCheckpointIfMatches(project.id);
      return;
    }
  }

  try {
    const existing = readFallbackList().filter((p) => p.id !== project.id);
    setPref(VIDEO_FALLBACK_KEY, JSON.stringify([meta, ...existing].slice(0, 6)));
  } catch {
    // Ignore quota errors
  }
}

function readFallbackList(): SavedVideoProjectMeta[] {
  try {
    const raw = getPref(VIDEO_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizeVideoMeta).filter((x): x is SavedVideoProjectMeta => x !== null);
  } catch {
    return [];
  }
}

export async function loadSavedVideoProjects(): Promise<SavedVideoProjectMeta[]> {
  const byId = new Map<string, SavedVideoProjectMeta>();
  if (isIndexedDbAvailable()) {
    const rows = await readAllFromDb<unknown>(VIDEO_PROJECTS_STORE);
    if (rows) {
      for (const r of rows) {
        const clean = normalizeVideoMeta(r);
        if (clean) byId.set(clean.id, clean);
      }
    }
  }
  for (const fb of readFallbackList()) {
    const prev = byId.get(fb.id);
    if (!prev || fb.updatedAt > prev.updatedAt) byId.set(fb.id, fb);
  }
  const cp = readVideoCrashCheckpoint();
  if (cp) {
    const prev = byId.get(cp.id);
    if (!prev || cp.updatedAt > prev.updatedAt) byId.set(cp.id, cp);
  }
  const sorted = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  if (isIndexedDbAvailable() && sorted.length > MAX_VIDEO_PROJECTS) {
    const stale = sorted.slice(MAX_VIDEO_PROJECTS);
    await Promise.all(stale.map((item) => deleteSavedVideoProject(item.id)));
  }
  return sorted.slice(0, MAX_VIDEO_PROJECTS);
}

export async function loadSavedVideoProjectById(id: string): Promise<VideoProjectState | null> {
  const cp = readVideoCrashCheckpoint();
  const matchCp = cp && cp.id === id ? cp : null;

  if (isIndexedDbAvailable()) {
    const row = await readOneFromDb<unknown>(VIDEO_PROJECTS_STORE, id);
    const clean = normalizeVideoMeta(row);
    if (clean && matchCp) {
      return matchCp.updatedAt > clean.updatedAt ? matchCp.state : clean.state;
    }
    if (clean) return clean.state;
  }
  if (matchCp) return matchCp.state;
  return readFallbackList().find((p) => p.id === id)?.state || null;
}

export async function deleteSavedVideoProject(id: string): Promise<SavedVideoProjectMeta[]> {
  clearVideoCrashCheckpointIfMatches(id);
  void markProjectMetadataDeleted(id);

  const projectToDelete = await loadSavedVideoProjectById(id);
  if (isIndexedDbAvailable()) {
    await deleteFromDb(VIDEO_PROJECTS_STORE, id);
  }
  const filteredFallback = readFallbackList().filter((p) => p.id !== id);
  if (filteredFallback.length > 0) {
    setPref(VIDEO_FALLBACK_KEY, JSON.stringify(filteredFallback));
  } else {
    removePref(VIDEO_FALLBACK_KEY);
  }

  // Garbage-collect orphaned media blobs not referenced by any remaining video project
  if (projectToDelete) {
    const remaining = await loadSavedVideoProjects();
    const stillUsed = new Set<string>();
    for (const p of remaining) {
      for (const asset of Object.values(p.state.assets)) {
        stillUsed.add(`${asset.storage}:${asset.locator}`);
      }
    }
    for (const asset of Object.values(projectToDelete.assets)) {
      const key = `${asset.storage}:${asset.locator}`;
      if (!stillUsed.has(key)) {
        await removeMediaBlob(asset);
      }
    }
  }

  return loadSavedVideoProjects();
}
