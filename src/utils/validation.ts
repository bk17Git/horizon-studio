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
 * Clamp slide count strictly within [1..10], falling back on NaN/non-finite input.
 */
export function sanitizeSlideCount(
  raw: string | number | null | undefined,
  fallback: number = 1
): number {
  const parsed = typeof raw === 'number' ? raw : Number(raw);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return Math.min(10, Math.max(1, fallback));
  }
  return Math.min(10, Math.max(1, Math.round(parsed)));
}

/**
 * Allow only safe CSS hex colors, rgb()/rgba(), or constrained linear-gradient() values.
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
 * Validate untrusted localStorage ProjectState snapshots before hydrating the Editor.
 */
export function isSafeProjectState(candidate: unknown): candidate is ProjectState {
  if (!candidate || typeof candidate !== 'object') return false;
  const p = candidate as Partial<ProjectState>;
  if (typeof p.id !== 'string' || !p.id) return false;
  if (!p.aspectRatio || !Object.prototype.hasOwnProperty.call(ASPECT_RATIOS, p.aspectRatio)) {
    return false;
  }
  if (typeof p.slideCount !== 'number' || !Number.isFinite(p.slideCount) || p.slideCount < 1 || p.slideCount > 10) {
    return false;
  }
  if (!Array.isArray(p.layers)) return false;
  return true;
}
