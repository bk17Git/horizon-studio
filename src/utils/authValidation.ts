const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const OTP_RE = /^\d{6,8}$/;
const SITE_KEY_RE = /^[a-zA-Z0-9_-]{8,128}$/;

/**
 * Validate a Supabase project URL strictly (https:// in prod, localhost/127.0.0.1 in local dev).
 */
export function sanitizeSupabaseUrl(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim().replace(/\/+$/, '');
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    const isHttps = parsed.protocol === 'https:';
    const isLocalHttp =
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
    if (!isHttps && !isLocalHttp) return null;
    if (parsed.username || parsed.password) return null;
    return parsed.origin;
  } catch {
    return null;
  }
}

/**
 * Validate a Supabase publishable key (never accepts a service_role/secret key!).
 */
export function sanitizeSupabasePublishableKey(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (trimmed.length < 16 || /\s/.test(trimmed)) return null;
  // Defense-in-depth: refuse accidentally pasted Supabase secret keys
  if (trimmed.startsWith('sb_secret_')) return null;
  return trimmed;
}

/**
 * Validate a Cloudflare Turnstile sitekey.
 */
export function sanitizeTurnstileSiteKey(raw: string | undefined | null): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!SITE_KEY_RE.test(trimmed)) return null;
  return trimmed;
}

/**
 * Guard against open redirects after OAuth callback.
 * Accepts ONLY relative same-origin paths starting with a single '/'.
 */
export function sanitizeRedirectPath(raw: string | undefined | null, fallback: string = '/'): string {
  if (!raw || typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.includes('\\')) {
    return fallback;
  }
  if (/[\r\n\0]/.test(trimmed)) return fallback;
  return trimmed.slice(0, 240);
}

export function isValidEmail(raw: string | undefined | null): boolean {
  if (!raw || typeof raw !== 'string') return false;
  const trimmed = raw.trim();
  if (trimmed.length > 254) return false;
  return EMAIL_RE.test(trimmed);
}

export function normalizeOtpCode(raw: string | undefined | null): string {
  if (!raw || typeof raw !== 'string') return '';
  return raw.replace(/\D+/g, '').slice(0, 8);
}

export function isValidOtpCode(raw: string | undefined | null): boolean {
  return OTP_RE.test(normalizeOtpCode(raw));
}

/**
 * Client-side honeypot field check (bots often autofill hidden inputs).
 */
export function isHoneypotTriggered(value: string | undefined | null): boolean {
  return Boolean(value && value.trim().length > 0);
}
