import { ASPECT_RATIOS, AspectRatioType, ProjectState } from '../types/scrl';

const HEX_COLOR_RE = /^#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;
const RGB_COLOR_RE = /^rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\)$/;
const SAFE_GRADIENT_RE =
  /^linear-gradient\(\s*(?:\d{1,3}deg|to\s+(?:top|bottom|left|right)(?:\s+(?:top|bottom|left|right))?)\s*(?:,\s*(?:#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})|rgba?\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}(?:\s*,\s*(?:0|1|0?\.\d+))?\s*\))(?:\s+\d{1,3}%)?)+\s*\)$/;

/**
 * Guarantee an aspect ratio parameter maps strictly to a supported ASPECT_RATIOS key.
 */
export function sanitizeAspectRatio(
  raw: string | null | undefined,
  fallback: AspectRatioType = '4:5'
): AspectRatioType {
  if (raw && Object.prototype.hasOwnProperty.call(ASPECT_RATIOS, raw)) {
    return raw as AspectRatioType;
  }
  return fallback;
}

/**
 * Clamp slide count within [0..10] (where 0 = Direct Photo Mode), falling back on negative/NaN input.
 */
export function sanitizeSlideCount(
  raw: string | number | null | undefined,
  fallback: number = 1
): number {
  if (raw === null || raw === undefined || raw === '') {
    return Math.min(10, Math.max(0, fallback));
  }
  const parsed = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(parsed) || parsed < 0) {
    return Math.min(10, Math.max(0, fallback));
  }
  return Math.min(10, Math.max(0, Math.round(parsed)));
}

/**
 * Allow only safe CSS hex colors, rgb()/rgba(), 'transparent', or constrained linear-gradient() values.
 * Blocks url(...), expression(...), semicolons, braces, and HTML characters from query params.
 */
export function sanitizeBackground(
  raw: string | null | undefined,
  fallback: string = '#ffffff'
): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (trimmed.length > 180) return fallback;
  const lower = trimmed.toLowerCase();
  if (lower === 'transparent') return 'transparent';
  if (
    lower.includes('url(') ||
    lower.includes('expression(') ||
    /[;{}<>]/.test(trimmed)
  ) {
    return fallback;
  }
  if (HEX_COLOR_RE.test(trimmed) || RGB_COLOR_RE.test(trimmed) || SAFE_GRADIENT_RE.test(trimmed)) {
    return trimmed;
  }
  return fallback;
}

/**
 * Validate untrusted localStorage / IndexedDB ProjectState snapshots before hydrating the Editor.
 */
export function isSafeProjectState(candidate: unknown): candidate is ProjectState {
  if (!candidate || typeof candidate !== 'object') return false;
  const p = candidate as Partial<ProjectState>;
  if (typeof p.id !== 'string' || !p.id) return false;
  if (!p.aspectRatio || !Object.prototype.hasOwnProperty.call(ASPECT_RATIOS, p.aspectRatio)) {
    return false;
  }
  if (typeof p.slideCount !== 'number' || !Number.isFinite(p.slideCount) || p.slideCount < 0 || p.slideCount > 10) {
    return false;
  }
  if (p.canvasWidth !== undefined && (typeof p.canvasWidth !== 'number' || !Number.isFinite(p.canvasWidth) || p.canvasWidth < 1 || p.canvasWidth > 8192)) {
    return false;
  }
  if (p.canvasHeight !== undefined && (typeof p.canvasHeight !== 'number' || !Number.isFinite(p.canvasHeight) || p.canvasHeight < 1 || p.canvasHeight > 8192)) {
    return false;
  }
  if (!Array.isArray(p.layers)) return false;
  return true;
}

const PRIVATE_HOST_RE =
  /^(?:localhost|127\.\d{1,3}\.\d{1,3}\.\d{1,3}|0\.0\.0\.0|10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|169\.254\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[0-1])\.\d{1,3}\.\d{1,3}|\[?::1\]?|.*\.local|.*\.internal)$/i;

/**
 * Defense-in-depth URL guard for media/image/video sources (blocks unsafe schemes & local/metadata hosts).
 * Permits relative paths ('/...'), blob:, data:image/, and public https:// URLs only.
 */
export function sanitizeSafeMediaUrl(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || /[\r\n\0]/.test(trimmed)) return null;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//') && !trimmed.includes('\\')) {
    return trimmed;
  }
  const lower = trimmed.toLowerCase();
  if (lower.startsWith('blob:') || lower.startsWith('data:image/')) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (parsed.username || parsed.password) return null;
    if (PRIVATE_HOST_RE.test(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}
