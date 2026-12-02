// Google Analytics 4 (GA4) utility with strict ID validation, SPA route tracking,
// offline/ad-blocker resilience, and quiet no-op behavior when unconfigured.

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

const GA_MEASUREMENT_ID_RE = /^G-[A-Z0-9]{4,20}$/;
const GA_EVENT_NAME_RE = /^[a-zA-Z0-9_]{1,40}$/;
const PLACEHOLDER_IDS = new Set(['G-XXXXXXXXXX', 'G-0000000000', 'G-YOURIDHERE']);
const SCRIPT_ELEMENT_ID = 'horizon-ga4-script';

let initializedId: string | null = null;
let lastTrackedPath = '';
let lastTrackedAt = 0;

/**
 * Validate and normalize a GA4 Measurement ID (format: G-XXXXXXXXXX).
 * Rejects empty strings, known placeholder values, and malformed/unsafe input.
 */
export function sanitizeGaMeasurementId(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const normalized = raw.trim().toUpperCase();
  if (PLACEHOLDER_IDS.has(normalized)) return null;
  if (!GA_MEASUREMENT_ID_RE.test(normalized)) return null;
  return normalized;
}

/**
 * Safely resolve configured VITE_GA_MEASUREMENT_ID across Vite and Node test runners.
 */
export function getGaMeasurementId(): string | null {
  const env = (import.meta as { env?: Record<string, string | undefined> }).env;
  return sanitizeGaMeasurementId(env?.VITE_GA_MEASUREMENT_ID);
}

const LOCAL_DEV_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]']);

/**
 * Initialize GA4 gtag.js lazily and idempotently.
 * Returns true if analytics is active, false if unconfigured or on localhost dev/preview.
 */
export function initAnalytics(overrideId?: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }

  const explicitId = sanitizeGaMeasurementId(overrideId);
  if (!explicitId && !initializedId && LOCAL_DEV_HOSTS.has(window.location.hostname)) {
    return false;
  }

  const id = explicitId ?? getGaMeasurementId() ?? initializedId;
  if (!id) {
    return false;
  }

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () {
      // gtag.js expects the standard Arguments object pushed onto dataLayer
      window.dataLayer!.push(arguments);
    };
  }

  if (!document.getElementById(SCRIPT_ELEMENT_ID)) {
    const script = document.createElement('script');
    script.id = SCRIPT_ELEMENT_ID;
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
    script.onerror = () => {
      // Fail silently offline or when blocked by privacy extensions
    };
    document.head.appendChild(script);
  }

  if (initializedId !== id) {
    initializedId = id;
    window.gtag('js', new Date());
    // Manual page_view events are dispatched on React Router navigation to avoid duplicates
    window.gtag('config', id, {
      send_page_view: false,
      anonymize_ip: true,
    });
  }

  return true;
}

/**
 * Record an SPA page_view for sanitized route paths (e.g., "/" or "/editor").
 */
export function trackPageView(pathname: string, title?: string): boolean {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return false;
  }
  if (!initAnalytics() || typeof window.gtag !== 'function') {
    return false;
  }

  const stripped = (pathname || '/').split(/[?#]/)[0].trim();
  const safePath = stripped.startsWith('/') ? stripped : `/${stripped}`;
  const now = Date.now();

  // Deduplicate immediate duplicate mounts from React StrictMode while preserving back/forth navigation
  if (safePath === lastTrackedPath && now - lastTrackedAt < 500) {
    return false;
  }
  lastTrackedPath = safePath;
  lastTrackedAt = now;

  window.gtag('event', 'page_view', {
    page_path: safePath,
    page_location: `${window.location.origin}${safePath}`,
    page_title: title || document.title,
  });

  return true;
}

/**
 * Record a sanitized custom GA4 event with primitive metadata parameters only.
 */
export function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): boolean {
  if (typeof window === 'undefined') {
    return false;
  }
  if (!GA_EVENT_NAME_RE.test(eventName)) {
    return false;
  }
  if (!initAnalytics() || typeof window.gtag !== 'function') {
    return false;
  }

  const cleanParams: Record<string, string | number | boolean> = {};
  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (!GA_EVENT_NAME_RE.test(key)) continue;
      if (typeof value === 'string') {
        cleanParams[key] = value.slice(0, 100);
      } else if (typeof value === 'number' && Number.isFinite(value)) {
        cleanParams[key] = value;
      } else if (typeof value === 'boolean') {
        cleanParams[key] = value;
      }
    }
  }

  window.gtag('event', eventName, cleanParams);
  return true;
}
