import {
  CONTENT_PLANS_STORE,
  deleteFromDb,
  getPref,
  isIndexedDbAvailable,
  putInDb,
  readAllFromDb,
  setPref,
} from '../platform/storage';
import {
  ContentPillar,
  ContentPlanItem,
  CreatorBrandProfile,
  PLATFORM_META,
  SocialPlatformId,
  WorkflowStage,
} from '../types/workflow';

const PLANS_FALLBACK_KEY = 'horizon_content_plans_v1';
const PROFILE_PREF_KEY = 'horizon_creator_profile_v1';

export const DEFAULT_CREATOR_PROFILE: CreatorBrandProfile = {
  followedNiches: ['creator-growth', 'lifestyle', 'photography-film'],
  postsPerWeek: 4,
  defaultPlatform: 'instagram',
  savedHashtagSets: [],
};

export function loadCreatorProfile(): CreatorBrandProfile {
  try {
    const raw = getPref(PROFILE_PREF_KEY);
    if (!raw) return { ...DEFAULT_CREATOR_PROFILE };
    const parsed = JSON.parse(raw) as Partial<CreatorBrandProfile>;
    return {
      followedNiches:
        Array.isArray(parsed.followedNiches) && parsed.followedNiches.length > 0
          ? parsed.followedNiches
          : DEFAULT_CREATOR_PROFILE.followedNiches,
      postsPerWeek:
        parsed.postsPerWeek === 3 ||
        parsed.postsPerWeek === 4 ||
        parsed.postsPerWeek === 5 ||
        parsed.postsPerWeek === 7
          ? parsed.postsPerWeek
          : 4,
      defaultPlatform:
        parsed.defaultPlatform && parsed.defaultPlatform in PLATFORM_META
          ? parsed.defaultPlatform
          : 'instagram',
      savedHashtagSets: Array.isArray(parsed.savedHashtagSets) ? parsed.savedHashtagSets : [],
    };
  } catch {
    return { ...DEFAULT_CREATOR_PROFILE };
  }
}

export function saveCreatorProfile(profile: CreatorBrandProfile): void {
  try {
    setPref(PROFILE_PREF_KEY, JSON.stringify(profile));
  } catch {
    // Ignore storage quota errors
  }
}

function readFallbackPlans(): ContentPlanItem[] {
  try {
    const raw = getPref(PLANS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ContentPlanItem[]) : [];
  } catch {
    return [];
  }
}

function writeFallbackPlans(items: ContentPlanItem[]): void {
  try {
    setPref(PLANS_FALLBACK_KEY, JSON.stringify(items.slice(0, 250)));
  } catch {
    // Ignore quota errors
  }
}

export async function loadContentPlans(): Promise<ContentPlanItem[]> {
  if (isIndexedDbAvailable()) {
    const rows = await readAllFromDb<ContentPlanItem>(CONTENT_PLANS_STORE);
    if (rows !== null) {
      return rows.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
    }
  }
  return readFallbackPlans().sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
}

export async function saveContentPlan(item: ContentPlanItem): Promise<ContentPlanItem> {
  const stamped: ContentPlanItem = {
    ...item,
    title: item.title.trim() || 'Untitled Post Idea',
    updatedAt: Date.now(),
  };
  if (isIndexedDbAvailable()) {
    const ok = await putInDb(CONTENT_PLANS_STORE, stamped);
    if (ok) return stamped;
  }
  const existing = readFallbackPlans().filter((x) => x.id !== stamped.id);
  writeFallbackPlans([stamped, ...existing]);
  return stamped;
}

export async function saveContentPlansBatch(items: ContentPlanItem[]): Promise<void> {
  if (items.length === 0) return;
  if (isIndexedDbAvailable()) {
    await Promise.all(items.map((item) => putInDb(CONTENT_PLANS_STORE, item)));
    return;
  }
  const map = new Map<string, ContentPlanItem>();
  for (const prev of readFallbackPlans()) map.set(prev.id, prev);
  for (const next of items) map.set(next.id, next);
  writeFallbackPlans(Array.from(map.values()));
}

export async function deleteContentPlan(id: string): Promise<void> {
  if (isIndexedDbAvailable()) {
    await deleteFromDb(CONTENT_PLANS_STORE, id);
  }
  const remaining = readFallbackPlans().filter((x) => x.id !== id);
  writeFallbackPlans(remaining);
}

/**
 * Formats a creator-ready copy/paste publish packet tailored to the target platform.
 */
export function buildPublishPacket(item: ContentPlanItem): {
  text: string;
  charCount: number;
  charLimit: number;
  overLimit: boolean;
} {
  const meta = PLATFORM_META[item.platform];
  const body = (item.caption || item.hook || item.title).trim();
  const cleanTags = item.hashtags
    .map((t) => t.trim())
    .filter(Boolean)
    .map((t) => (t.startsWith('#') ? t : `#${t}`));

  let text = body;
  if (item.platform === 'x') {
    const shortTags = cleanTags.slice(0, 2).join(' ');
    text = shortTags ? `${body}\n\n${shortTags}` : body;
  } else if (item.platform === 'youtube') {
    const outlineBlock =
      item.outline.length > 0 ? `\n\nOutline:\n${item.outline.map((l) => `- ${l}`).join('\n')}` : '';
    text = `${item.title}\n\n${body}${outlineBlock}${cleanTags.length ? `\n\n${cleanTags.join(' ')}` : ''}`;
  } else {
    text = cleanTags.length ? `${body}\n\n.\n.\n${cleanTags.join(' ')}` : body;
  }

  return {
    text,
    charCount: text.length,
    charLimit: meta.charLimit,
    overLimit: text.length > meta.charLimit,
  };
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function formatIcsDateTime(dateIso: string, timeHHMM: string | null): string {
  const [y, m, d] = dateIso.split('-').map((n) => n.padStart(2, '0'));
  const [hh, mm] = (timeHHMM || '18:00').split(':').map((n) => n.padStart(2, '0'));
  return `${y}${m}${d}T${hh}${mm}00`;
}

/**
 * Generates an RFC 5545 .ics calendar file so scheduled posts import directly into
 * Apple Calendar, Google Calendar, or Outlook with a 15-minute publishing reminder.
 */
export function exportMonthCalendarToIcs(
  items: ContentPlanItem[],
  calendarName: string = 'Horizon Studio Content Plan'
): string {
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//LightWayCo//Horizon Studio//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarName)}`,
  ];

  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  for (const item of items) {
    if (!item.scheduledDate || !/^\d{4}-\d{2}-\d{2}$/.test(item.scheduledDate)) continue;
    const start = formatIcsDateTime(item.scheduledDate, item.scheduledTime);
    const [hh, mm] = (item.scheduledTime || '18:00').split(':').map(Number);
    const endHour = String((Number.isFinite(hh) ? hh + 1 : 19) % 24).padStart(2, '0');
    const endMin = String(Number.isFinite(mm) ? mm : 0).padStart(2, '0');
    const endDate =
      Number.isFinite(hh) && hh >= 23
        ? new Date(Date.parse(`${item.scheduledDate}T00:00:00Z`) + 86_400_000)
            .toISOString()
            .slice(0, 10)
        : item.scheduledDate;
    const end = formatIcsDateTime(endDate, `${endHour}:${endMin}`);
    const packet = buildPublishPacket(item);
    const summary = `[${PLATFORM_META[item.platform].shortLabel}] ${item.title}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:${item.id}@horizon.lightwayco.space`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${start}`,
      `DTEND:${end}`,
      `SUMMARY:${escapeIcsText(summary)}`,
      `DESCRIPTION:${escapeIcsText(`Format: ${item.format} | Stage: ${item.stage}\n\n${packet.text}`)}`,
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${escapeIcsText(`Time to post: ${item.title}`)}`,
      'TRIGGER:-PT15M',
      'END:VALARM',
      'END:VEVENT'
    );
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadTextFile(content: string, filename: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export interface WorkflowStats {
  total: number;
  byStage: Record<WorkflowStage, number>;
  byPillar: Record<ContentPillar, number>;
  byPlatform: Record<SocialPlatformId, number>;
  scheduledThisMonth: number;
  publishedThisMonth: number;
  dueTodayOrOverdue: number;
  streakDays: number;
}

export function getTodayLocalIso(date: Date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function computeWorkflowStats(
  items: ContentPlanItem[],
  referenceDate: Date = new Date()
): WorkflowStats {
  const todayIso = getTodayLocalIso(referenceDate);
  const monthPrefix = todayIso.slice(0, 7);

  const byStage: Record<WorkflowStage, number> = {
    idea: 0,
    scripting: 0,
    editing: 0,
    ready: 0,
    scheduled: 0,
    published: 0,
  };
  const byPillar: Record<ContentPillar, number> = {
    educate: 0,
    entertain: 0,
    prove: 0,
    convert: 0,
  };
  const byPlatform: Record<SocialPlatformId, number> = {
    instagram: 0,
    tiktok: 0,
    youtube: 0,
    x: 0,
  };

  let scheduledThisMonth = 0;
  let publishedThisMonth = 0;
  let dueTodayOrOverdue = 0;
  const publishedDates = new Set<string>();

  for (const item of items) {
    byStage[item.stage] = (byStage[item.stage] || 0) + 1;
    byPillar[item.pillar] = (byPillar[item.pillar] || 0) + 1;
    byPlatform[item.platform] = (byPlatform[item.platform] || 0) + 1;

    if (item.scheduledDate && item.scheduledDate.startsWith(monthPrefix)) {
      if (item.stage === 'published') publishedThisMonth += 1;
      else scheduledThisMonth += 1;
    }

    if (item.stage === 'published') {
      const pubIso = item.publishedAt
        ? getTodayLocalIso(new Date(item.publishedAt))
        : item.scheduledDate;
      if (pubIso) publishedDates.add(pubIso);
    } else if (item.scheduledDate && item.scheduledDate <= todayIso) {
      dueTodayOrOverdue += 1;
    }
  }

  // Count consecutive published days ending today (or yesterday if today isn't posted yet)
  let streakDays = 0;
  const cursor = new Date(referenceDate.getFullYear(), referenceDate.getMonth(), referenceDate.getDate());
  if (!publishedDates.has(getTodayLocalIso(cursor))) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (publishedDates.has(getTodayLocalIso(cursor))) {
    streakDays += 1;
    cursor.setDate(cursor.getDate() - 1);
  }

  return {
    total: items.length,
    byStage,
    byPillar,
    byPlatform,
    scheduledThisMonth,
    publishedThisMonth,
    dueTodayOrOverdue,
    streakDays,
  };
}
