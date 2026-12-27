import { AspectRatioType, ProjectState } from '../types/scrl';
import {
  isSafeProjectState,
  sanitizeAspectRatio,
  sanitizeBackground,
  sanitizeSlideCount,
} from './validation';
import {
  PROJECTS_STORE,
  deleteFromDb,
  getPref,
  isIndexedDbAvailable,
  putInDb,
  readAllFromDb,
  readOneFromDb,
  removePref,
  setPref,
} from '../platform/storage';
import {
  markProjectMetadataDeleted,
  upsertProjectMetadata,
} from '../platform/projectRegistry';

const LEGACY_STORAGE_KEY = 'horizon_recent_projects_v1';
const CRASH_CHECKPOINT_KEY = 'horizon_crash_checkpoint_v1';
const NEW_PROJECT_PREFS_KEY = 'horizon_new_project_prefs_v1';
const TUTORIAL_SEEN_KEY = 'horizon_tutorial_seen_v1';
const MAX_SAVED_PROJECTS = 12;
const MAX_SYNC_CHECKPOINT_CHARS = 3_000_000;
let persistedStorageRequested = false;

export interface NewProjectDraftPrefs {
  aspectRatio: AspectRatioType;
  slideCount: number;
  backgroundColor: string;
}

export function readNewProjectDraftPrefs(): NewProjectDraftPrefs {
  const fallback: NewProjectDraftPrefs = {
    aspectRatio: '4:5',
    slideCount: 1,
    backgroundColor: '#ffffff',
  };
  try {
    const raw = getPref(NEW_PROJECT_PREFS_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<NewProjectDraftPrefs>;
    return {
      aspectRatio: sanitizeAspectRatio(parsed.aspectRatio, '4:5'),
      slideCount: sanitizeSlideCount(parsed.slideCount, 1),
      backgroundColor: sanitizeBackground(parsed.backgroundColor, '#ffffff'),
    };
  } catch {
    return fallback;
  }
}

export function saveNewProjectDraftPrefs(prefs: NewProjectDraftPrefs): void {
  try {
    const safe: NewProjectDraftPrefs = {
      aspectRatio: sanitizeAspectRatio(prefs.aspectRatio, '4:5'),
      slideCount: sanitizeSlideCount(prefs.slideCount, 1),
      backgroundColor: sanitizeBackground(prefs.backgroundColor, '#ffffff'),
    };
    setPref(NEW_PROJECT_PREFS_KEY, JSON.stringify(safe));
  } catch {
    // Ignore storage quota errors
  }
}

function buildSavedMetaEntry(project: ProjectState): SavedProjectMeta {
  const safeBg = sanitizeBackground(project.backgroundColor);
  return {
    id: project.id,
    title: project.title || (project.slideCount === 0 ? 'Direct Photo Edit' : 'Untitled Carousel'),
    aspectRatio: project.aspectRatio,
    slideCount: project.slideCount,
    backgroundColor: safeBg,
    layerCount: project.layers.length,
    updatedAt: Date.now(),
    state: {
      ...project,
      backgroundColor: safeBg,
    },
  };
}

/**
 * Request persistent IndexedDB retention once on supported browsers/PWAs
 * so 3-day-old drafts are protected from Low Power Mode / storage eviction.
 */
function requestPersistentStorageOnce(): void {
  if (persistedStorageRequested) return;
  persistedStorageRequested = true;
  try {
    if (typeof navigator !== 'undefined' && navigator.storage?.persist) {
      void navigator.storage.persist().catch(() => undefined);
    }
  } catch {
    // Ignore unsupported storage manager environments
  }
}

export function readCrashCheckpoint(): SavedProjectMeta | null {
  try {
    const raw = getPref(CRASH_CHECKPOINT_KEY);
    if (!raw) return null;
    return normalizeSavedProject(JSON.parse(raw));
  } catch {
    return null;
  }
}

/**
 * Write an immediate synchronous checkpoint during pagehide / visibilitychange / beforeunload
 * so sub-600ms edits survive iOS background kills or sudden battery loss before async IDB commits.
 */
export function saveCrashCheckpointSync(project: ProjectState): boolean {
  if (project.layers.length === 0) return false;
  try {
    const entry = buildSavedMetaEntry(project);
    const serialized = JSON.stringify(entry);
    if (serialized.length > MAX_SYNC_CHECKPOINT_CHARS) {
      return false;
    }
    return setPref(CRASH_CHECKPOINT_KEY, serialized);
  } catch {
    return false;
  }
}

export function clearCrashCheckpointIfMatches(id: string): void {
  const current = readCrashCheckpoint();
  if (current && current.id === id) {
    removePref(CRASH_CHECKPOINT_KEY);
  }
}

export function clearCrashCheckpoint(): void {
  removePref(CRASH_CHECKPOINT_KEY);
}

export function hasSeenTutorial(): boolean {
  const val = getPref(TUTORIAL_SEEN_KEY);
  return val === '1';
}

export function markTutorialSeen(): void {
  setPref(TUTORIAL_SEEN_KEY, '1');
}

export interface SavedProjectMeta {
  id: string;
  title: string;
  aspectRatio: ProjectState['aspectRatio'];
  slideCount: number;
  backgroundColor: string;
  layerCount: number;
  updatedAt: number;
  state: ProjectState;
}

/**
 * Normalize & validate an untrusted stored project entry before returning it to UI/Editor.
 */
export function normalizeSavedProject(item: unknown): SavedProjectMeta | null {
  if (!item || typeof item !== 'object') return null;
  const candidate = item as Partial<SavedProjectMeta>;
  if (!isSafeProjectState(candidate.state)) return null;

  const safeBg = sanitizeBackground(candidate.backgroundColor || candidate.state.backgroundColor);
  const safeStateBg = sanitizeBackground(candidate.state.backgroundColor);

  return {
    id: String(candidate.id || candidate.state.id),
    title: typeof candidate.title === 'string' && candidate.title ? candidate.title : 'Untitled Carousel',
    aspectRatio: candidate.state.aspectRatio,
    slideCount: candidate.state.slideCount,
    backgroundColor: safeBg,
    layerCount: candidate.state.layers.length,
    updatedAt: typeof candidate.updatedAt === 'number' && Number.isFinite(candidate.updatedAt) ? candidate.updatedAt : 0,
    state: {
      ...candidate.state,
      backgroundColor: safeStateBg,
    },
  };
}

function readLegacyLocalProjects(): SavedProjectMeta[] {
  try {
    const raw = getPref(LEGACY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map(normalizeSavedProject)
      .filter((p): p is SavedProjectMeta => p !== null);
  } catch {
    return [];
  }
}

export function getSavedProjectsSync(): SavedProjectMeta[] {
  const list = readLegacyLocalProjects();
  const checkpoint = readCrashCheckpoint();
  if (checkpoint) {
    const idx = list.findIndex((p) => p.id === checkpoint.id);
    if (idx === -1) list.push(checkpoint);
    else if (checkpoint.updatedAt > list[idx].updatedAt) list[idx] = checkpoint;
  }
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function getSavedProjectByIdSync(id: string): ProjectState | null {
  return getSavedProjectsSync().find((p) => p.id === id)?.state || null;
}

/**
 * Load all saved projects from IndexedDB (high capacity for uploaded photo assets),
 * seamlessly migrating any legacy localStorage projects & newer crash checkpoints on read.
 */
export async function loadSavedProjects(): Promise<SavedProjectMeta[]> {
  const legacy = readLegacyLocalProjects();
  const checkpoint = readCrashCheckpoint();

  if (!isIndexedDbAvailable()) {
    return getSavedProjectsSync();
  }

  const dbRecords = await readAllFromDb<unknown>(PROJECTS_STORE);
  if (dbRecords === null) {
    return getSavedProjectsSync();
  }

  const byId = new Map<string, SavedProjectMeta>();
  for (const raw of dbRecords) {
    const clean = normalizeSavedProject(raw);
    if (clean) byId.set(clean.id, clean);
  }

  if (checkpoint) {
    const existing = byId.get(checkpoint.id);
    if (!existing || checkpoint.updatedAt > existing.updatedAt) {
      byId.set(checkpoint.id, checkpoint);
      await putInDb(PROJECTS_STORE, checkpoint);
    }
  }

  // Migrate any legacy localStorage items missing from IndexedDB
  if (legacy.length > 0) {
    let migrated = false;
    for (const old of legacy) {
      const existing = byId.get(old.id);
      if (!existing || old.updatedAt > existing.updatedAt) {
        byId.set(old.id, old);
        await putInDb(PROJECTS_STORE, old);
        migrated = true;
      }
    }
    if (migrated || dbRecords.length > 0) {
      // Free tight ~5MB localStorage quota once migrated safely into IndexedDB
      removePref(LEGACY_STORAGE_KEY);
    }
  }

  const sorted = Array.from(byId.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  if (sorted.length > MAX_SAVED_PROJECTS) {
    const stale = sorted.slice(MAX_SAVED_PROJECTS);
    await Promise.all(stale.map((item) => deleteFromDb(PROJECTS_STORE, item.id)));
  }

  return sorted.slice(0, MAX_SAVED_PROJECTS);
}

export async function loadSavedProjectById(id: string): Promise<ProjectState | null> {
  const checkpoint = readCrashCheckpoint();
  const matchingCheckpoint = checkpoint && checkpoint.id === id ? checkpoint : null;

  if (isIndexedDbAvailable()) {
    const raw = await readOneFromDb<unknown>(PROJECTS_STORE, id);
    const clean = normalizeSavedProject(raw);
    if (clean && matchingCheckpoint) {
      if (matchingCheckpoint.updatedAt > clean.updatedAt) {
        await putInDb(PROJECTS_STORE, matchingCheckpoint);
        return matchingCheckpoint.state;
      }
      return clean.state;
    }
    if (clean) return clean.state;
    if (matchingCheckpoint) {
      await putInDb(PROJECTS_STORE, matchingCheckpoint);
      return matchingCheckpoint.state;
    }
  }
  return getSavedProjectByIdSync(id);
}

export async function saveProjectToStorage(project: ProjectState): Promise<void> {
  if (project.layers.length === 0) return;

  requestPersistentStorageOnce();
  const entry = buildSavedMetaEntry(project);
  void upsertProjectMetadata({
    projectId: entry.id,
    kind: entry.slideCount === 0 ? 'photo' : 'carousel',
    title: entry.title,
    aspectRatio: entry.aspectRatio,
    slideCount: entry.slideCount,
  });

  if (isIndexedDbAvailable()) {
    const ok = await putInDb(PROJECTS_STORE, entry);
    if (ok) {
      clearCrashCheckpointIfMatches(project.id);
      // Trim excess older entries silently
      const all = await readAllFromDb<unknown>(PROJECTS_STORE);
      if (all && all.length > MAX_SAVED_PROJECTS) {
        const sorted = all
          .map(normalizeSavedProject)
          .filter((p): p is SavedProjectMeta => p !== null)
          .sort((a, b) => b.updatedAt - a.updatedAt);
        await Promise.all(sorted.slice(MAX_SAVED_PROJECTS).map((s) => deleteFromDb(PROJECTS_STORE, s.id)));
      }
      return;
    }
  }

  // Fallback for environments without IndexedDB (e.g. Node unit audit or private storage)
  try {
    const existing = getSavedProjectsSync().filter((p) => p.id !== project.id);
    const next = [entry, ...existing].slice(0, 6);
    setPref(LEGACY_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export async function deleteSavedProject(id: string): Promise<SavedProjectMeta[]> {
  clearCrashCheckpointIfMatches(id);
  void markProjectMetadataDeleted(id);
  if (isIndexedDbAvailable()) {
    await deleteFromDb(PROJECTS_STORE, id);
  }
  const legacyFiltered = getSavedProjectsSync().filter((p) => p.id !== id);
  if (legacyFiltered.length > 0) {
    setPref(LEGACY_STORAGE_KEY, JSON.stringify(legacyFiltered));
  } else {
    removePref(LEGACY_STORAGE_KEY);
  }
  return loadSavedProjects();
}
