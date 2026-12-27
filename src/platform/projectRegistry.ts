import { AspectRatioType } from '../types/scrl';
import { getSupabaseClient } from './auth';
import { getPref, setPref } from './storage';

const DEVICE_ID_KEY = 'horizon_device_id_v1';
const DEVICE_NAME_KEY = 'horizon_device_name_v1';
const ALLOWED_RATIOS = new Set<AspectRatioType>(['4:5', '1:1', '9:16', '3:4', '16:9']);

export type RegistryProjectKind = 'photo' | 'carousel' | 'video';
export type RegistryProjectStatus = 'active' | 'deleted';

export interface ProjectRegistryEntry {
  id: string;
  deviceId: string;
  deviceName: string;
  projectId: string;
  kind: RegistryProjectKind;
  title: string;
  aspectRatio: AspectRatioType;
  slideCount: number;
  status: RegistryProjectStatus;
  createdAt: string;
  updatedAt: string;
  deletedAt: string | null;
}

export interface ProjectRegistryMetaInput {
  projectId: string;
  kind: RegistryProjectKind;
  title: string;
  aspectRatio: AspectRatioType;
  slideCount: number;
}

export interface DeviceProjectGroup {
  deviceId: string;
  deviceName: string;
  isCurrentDevice: boolean;
  deviceKind: 'mobile' | 'desktop';
  activeCount: number;
  totalCreatedCount: number;
  lastUpdatedAt: string;
  projects: ProjectRegistryEntry[];
}

export interface ProjectRegistrySummary {
  totalCreated: number;
  activeEditing: number;
  photosCreated: number;
  carouselsCreated: number;
  videosCreated: number;
  photosActive: number;
  carouselsActive: number;
  videosActive: number;
  byDevice: DeviceProjectGroup[];
}

const lastSyncedSigByProject = new Map<string, string>();
let cachedUserId: string | null = null;
let cachedUserAt = 0;

function generateDeviceId(): string {
  try {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `dev-${crypto.randomUUID()}`;
    }
  } catch {
    // Fallback below
  }
  return `dev-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getLocalDeviceId(): string {
  if (typeof window === 'undefined') return 'dev-node-local';
  const existing = getPref(DEVICE_ID_KEY)?.trim();
  if (existing && existing.length >= 6 && existing.length <= 80) {
    return existing;
  }
  const fresh = generateDeviceId().slice(0, 80);
  setPref(DEVICE_ID_KEY, fresh);
  return fresh;
}

export function detectDefaultDeviceName(uaOverride?: string): string {
  const ua = uaOverride ?? (typeof navigator !== 'undefined' ? navigator.userAgent || '' : '');
  const browser = /Edg\//.test(ua)
    ? 'Edge'
    : /Chrome\//.test(ua) && !/Chromium\//.test(ua)
      ? 'Chrome'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Safari\//.test(ua)
          ? 'Safari'
          : 'Browser';
  const os = /iPhone/.test(ua)
    ? 'iPhone'
    : /iPad/.test(ua)
      ? 'iPad'
      : /Android/.test(ua)
        ? 'Android'
        : /Mac OS X|Macintosh/.test(ua)
          ? 'MacBook / Mac'
          : /Windows/.test(ua)
            ? 'Windows PC'
            : /Linux/.test(ua)
              ? 'Linux Device'
              : 'This Device';
  return `${os} · ${browser}`.slice(0, 60);
}

export function detectDeviceKind(label: string): 'mobile' | 'desktop' {
  return /iphone|ipad|ios|android|phone|pixel|galaxy|mobile/i.test(label) ? 'mobile' : 'desktop';
}

export function sanitizeDeviceName(raw: string): string {
  const trimmed = raw.trim().replace(/\s+/g, ' ').slice(0, 60);
  return trimmed || detectDefaultDeviceName();
}

export function getLocalDeviceName(): string {
  if (typeof window === 'undefined') return 'This Device';
  const stored = getPref(DEVICE_NAME_KEY)?.trim();
  if (stored && stored.length >= 1 && stored.length <= 60) {
    return stored;
  }
  return detectDefaultDeviceName();
}

export function saveLocalDeviceName(raw: string): string {
  const clean = sanitizeDeviceName(raw);
  setPref(DEVICE_NAME_KEY, clean);
  return clean;
}

function sanitizeMetaPayload(input: ProjectRegistryMetaInput): ProjectRegistryMetaInput | null {
  const projectId = String(input.projectId || '').trim().slice(0, 120);
  if (!projectId) return null;
  const fallbackTitle =
    input.kind === 'video'
      ? 'Untitled Reel'
      : input.kind === 'photo'
        ? 'Direct Photo Edit'
        : 'Untitled Carousel';
  const title = (String(input.title || '').trim() || fallbackTitle).slice(0, 120);
  const aspectRatio: AspectRatioType = ALLOWED_RATIOS.has(input.aspectRatio) ? input.aspectRatio : '4:5';
  const slideCount = Math.min(20, Math.max(0, Math.round(Number(input.slideCount) || 0)));
  const kind: RegistryProjectKind =
    input.kind === 'video' ? 'video' : input.kind === 'photo' ? 'photo' : 'carousel';
  return { projectId, kind, title, aspectRatio, slideCount };
}

async function getCurrentUserId(): Promise<string | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  const now = Date.now();
  if (cachedUserId && now - cachedUserAt < 60_000) {
    return cachedUserId;
  }
  try {
    const { data, error } = await client.auth.getUser();
    if (error || !data?.user?.id) {
      cachedUserId = null;
      return null;
    }
    cachedUserId = data.user.id;
    cachedUserAt = now;
    return cachedUserId;
  } catch {
    return null;
  }
}

export function clearRegistrySessionCache(): void {
  cachedUserId = null;
  cachedUserAt = 0;
  lastSyncedSigByProject.clear();
}

/**
 * Pure aggregation helper used by ProfilePage and unit tests.
 * Groups all metadata-only registry rows across devices, placing this device first.
 */
export function summarizeProjectRegistry(
  entries: ProjectRegistryEntry[],
  localDeviceId: string
): ProjectRegistrySummary {
  const summary: ProjectRegistrySummary = {
    totalCreated: 0,
    activeEditing: 0,
    photosCreated: 0,
    carouselsCreated: 0,
    videosCreated: 0,
    photosActive: 0,
    carouselsActive: 0,
    videosActive: 0,
    byDevice: [],
  };

  const groups = new Map<string, DeviceProjectGroup>();

  for (const entry of entries) {
    summary.totalCreated += 1;
    const isActive = entry.status === 'active';
    if (isActive) summary.activeEditing += 1;

    if (entry.kind === 'photo') {
      summary.photosCreated += 1;
      if (isActive) summary.photosActive += 1;
    } else if (entry.kind === 'carousel') {
      summary.carouselsCreated += 1;
      if (isActive) summary.carouselsActive += 1;
    } else {
      summary.videosCreated += 1;
      if (isActive) summary.videosActive += 1;
    }

    let group = groups.get(entry.deviceId);
    if (!group) {
      group = {
        deviceId: entry.deviceId,
        deviceName: entry.deviceName || 'Device',
        isCurrentDevice: entry.deviceId === localDeviceId,
        deviceKind: detectDeviceKind(entry.deviceName || ''),
        activeCount: 0,
        totalCreatedCount: 0,
        lastUpdatedAt: entry.updatedAt,
        projects: [],
      };
      groups.set(entry.deviceId, group);
    }

    group.totalCreatedCount += 1;
    if (isActive) group.activeCount += 1;
    if (entry.updatedAt > group.lastUpdatedAt) {
      group.lastUpdatedAt = entry.updatedAt;
      if (entry.deviceName) {
        group.deviceName = entry.deviceName;
        group.deviceKind = detectDeviceKind(entry.deviceName);
      }
    }
    group.projects.push(entry);
  }

  for (const group of groups.values()) {
    group.projects.sort((a, b) => {
      if (a.status !== b.status) return a.status === 'active' ? -1 : 1;
      return b.updatedAt.localeCompare(a.updatedAt);
    });
  }

  summary.byDevice = Array.from(groups.values()).sort((a, b) => {
    if (a.isCurrentDevice !== b.isCurrentDevice) return a.isCurrentDevice ? -1 : 1;
    return b.lastUpdatedAt.localeCompare(a.lastUpdatedAt);
  });

  return summary;
}

/**
 * Fire-and-forget metadata-only upsert (ZERO media bytes, ZERO layer/draft payloads).
 * Deduplicates unchanged signatures so continuous slider edits never spam Supabase.
 */
export async function upsertProjectMetadata(
  input: ProjectRegistryMetaInput,
  options?: { force?: boolean }
): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const clean = sanitizeMetaPayload(input);
  if (!clean) return false;

  const deviceId = getLocalDeviceId();
  const deviceName = getLocalDeviceName();
  const sig = `${deviceName}|${clean.kind}|${clean.title}|${clean.aspectRatio}|${clean.slideCount}|active`;
  if (!options?.force && lastSyncedSigByProject.get(clean.projectId) === sig) {
    return true;
  }

  const client = getSupabaseClient();
  const userId = await getCurrentUserId();
  if (!client || !userId) return false;

  try {
    const { error } = await client.from('project_registry').upsert(
      {
        user_id: userId,
        device_id: deviceId,
        device_name: deviceName,
        project_id: clean.projectId,
        kind: clean.kind,
        title: clean.title,
        aspect_ratio: clean.aspectRatio,
        slide_count: clean.slideCount,
        status: 'active',
        deleted_at: null,
      },
      { onConflict: 'user_id,device_id,project_id' }
    );
    if (error) return false;
    lastSyncedSigByProject.set(clean.projectId, sig);
    return true;
  } catch {
    return false;
  }
}

/**
 * Soft-marks a locally deleted project so lifetime Total Created remains accurate across devices.
 */
export async function markProjectMetadataDeleted(projectId: string): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  const cleanId = String(projectId || '').trim().slice(0, 120);
  if (!cleanId) return false;

  const client = getSupabaseClient();
  const userId = await getCurrentUserId();
  if (!client || !userId) return false;

  const deviceId = getLocalDeviceId();
  try {
    const { error } = await client
      .from('project_registry')
      .update({
        status: 'deleted',
        deleted_at: new Date().toISOString(),
      })
      .eq('user_id', userId)
      .eq('device_id', deviceId)
      .eq('project_id', cleanId);
    if (error) return false;
    lastSyncedSigByProject.delete(cleanId);
    return true;
  } catch {
    return false;
  }
}

/**
 * Updates this device's friendly label across all of its registered projects in the user's account.
 */
export async function renameLocalDeviceInRegistry(rawName: string): Promise<string> {
  const cleanName = saveLocalDeviceName(rawName);
  lastSyncedSigByProject.clear();

  const client = getSupabaseClient();
  const userId = await getCurrentUserId();
  if (!client || !userId) return cleanName;

  const deviceId = getLocalDeviceId();
  try {
    await client
      .from('project_registry')
      .update({ device_name: cleanName })
      .eq('user_id', userId)
      .eq('device_id', deviceId);
  } catch {
    // Local label stays saved; future saves will sync automatically
  }
  return cleanName;
}

/**
 * Registers all currently saved local IndexedDB projects for this device in a single batch.
 * Never uploads media, thumbnails, layers, or draft JSON.
 */
export async function syncLocalProjectsToRegistry(
  items: ProjectRegistryMetaInput[]
): Promise<boolean> {
  if (typeof window === 'undefined' || items.length === 0) return true;
  const client = getSupabaseClient();
  const userId = await getCurrentUserId();
  if (!client || !userId) return false;

  const deviceId = getLocalDeviceId();
  const deviceName = getLocalDeviceName();
  const rows = items
    .map(sanitizeMetaPayload)
    .filter((item): item is ProjectRegistryMetaInput => item !== null)
    .map((clean) => ({
      user_id: userId,
      device_id: deviceId,
      device_name: deviceName,
      project_id: clean.projectId,
      kind: clean.kind,
      title: clean.title,
      aspect_ratio: clean.aspectRatio,
      slide_count: clean.slideCount,
      status: 'active' as const,
      deleted_at: null,
    }));

  if (rows.length === 0) return true;

  try {
    const { error } = await client
      .from('project_registry')
      .upsert(rows, { onConflict: 'user_id,device_id,project_id' });
    if (error) return false;
    for (const r of rows) {
      lastSyncedSigByProject.set(
        r.project_id,
        `${deviceName}|${r.kind}|${r.title}|${r.aspect_ratio}|${r.slide_count}|active`
      );
    }
    return true;
  } catch {
    return false;
  }
}

export async function listAccountProjectRegistry(): Promise<ProjectRegistryEntry[] | null> {
  const client = getSupabaseClient();
  const userId = await getCurrentUserId();
  if (!client || !userId) return null;

  try {
    const { data, error } = await client
      .from('project_registry')
      .select(
        'id, device_id, device_name, project_id, kind, title, aspect_ratio, slide_count, status, created_at, updated_at, deleted_at'
      )
      .order('updated_at', { ascending: false })
      .limit(200);
    if (error || !Array.isArray(data)) return null;
    return data.map((row: Record<string, unknown>) => ({
      id: typeof row.id === 'string' ? row.id : '',
      deviceId: typeof row.device_id === 'string' ? row.device_id : '',
      deviceName: typeof row.device_name === 'string' ? row.device_name : 'Device',
      projectId: typeof row.project_id === 'string' ? row.project_id : '',
      kind:
        row.kind === 'video' ? 'video' : row.kind === 'photo' ? 'photo' : 'carousel',
      title: typeof row.title === 'string' ? row.title : 'Untitled Project',
      aspectRatio: ALLOWED_RATIOS.has(row.aspect_ratio as AspectRatioType)
        ? (row.aspect_ratio as AspectRatioType)
        : '4:5',
      slideCount: typeof row.slide_count === 'number' ? row.slide_count : 0,
      status: row.status === 'deleted' ? 'deleted' : 'active',
      createdAt: typeof row.created_at === 'string' ? row.created_at : '',
      updatedAt: typeof row.updated_at === 'string' ? row.updated_at : '',
      deletedAt: typeof row.deleted_at === 'string' ? row.deleted_at : null,
    }));
  } catch {
    return null;
  }
}
