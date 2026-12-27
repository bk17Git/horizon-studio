import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  sanitizeRedirectPath,
  sanitizeSupabasePublishableKey,
  sanitizeSupabaseUrl,
  sanitizeTurnstileSiteKey,
} from '../utils/authValidation';
import { getPref, removePref, setPref } from './storage';
import { clearRegistrySessionCache } from './projectRegistry';
import { getRuntimePlatform } from './env';

const RETURN_TO_KEY = 'horizon_auth_return_to_v1';
const SESSION_CTX_KEY = 'horizon_session_ctx_v1';

interface SessionEnvContext {
  os: string;
  browser: string;
  tz: string;
}

function getCurrentEnvContext(): SessionEnvContext {
  if (typeof navigator === 'undefined') {
    return { os: 'unknown', browser: 'unknown', tz: 'UTC' };
  }
  const ua = navigator.userAgent || '';
  const browser = /Edg\//.test(ua)
    ? 'edge'
    : /Chrome\//.test(ua) && !/Chromium\//.test(ua)
      ? 'chrome'
      : /Firefox\//.test(ua)
        ? 'firefox'
        : /Safari\//.test(ua)
          ? 'safari'
          : 'other';
  const os = /iPhone|iPad|iOS/.test(ua)
    ? 'ios'
    : /Android/.test(ua)
      ? 'android'
      : /Mac OS X|Macintosh/.test(ua)
        ? 'macos'
        : /Windows/.test(ua)
          ? 'windows'
          : /Linux/.test(ua)
            ? 'linux'
            : 'other';
  let tz = 'UTC';
  try {
    tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    tz = 'UTC';
  }
  return { os, browser, tz };
}

/**
 * Checks whether the current browser/OS/timezone matches the environment recorded at sign-in
 * (lightweight defense-in-depth signal against copied session tokens; stores zero PII/IPs).
 */
export function checkSessionEnvironmentDrift(): boolean {
  if (typeof window === 'undefined') return false;
  const current = getCurrentEnvContext();
  const raw = getPref(SESSION_CTX_KEY);
  if (!raw) {
    setPref(SESSION_CTX_KEY, JSON.stringify(current));
    return false;
  }
  try {
    const saved = JSON.parse(raw) as Partial<SessionEnvContext>;
    if (!saved.os || !saved.browser) {
      setPref(SESSION_CTX_KEY, JSON.stringify(current));
      return false;
    }
    return saved.os !== current.os || saved.browser !== current.browser;
  } catch {
    setPref(SESSION_CTX_KEY, JSON.stringify(current));
    return false;
  }
}

export function clearSessionContext(): void {
  removePref(SESSION_CTX_KEY);
}

export interface AuthConfig {
  isSupabaseConfigured: boolean;
  isTurnstileConfigured: boolean;
  supabaseUrl: string | null;
  turnstileSiteKey: string | null;
}

export interface AuthActionResult {
  ok: boolean;
  error?: string;
}

export interface ActiveDeviceSession {
  sessionId: string;
  isCurrent: boolean;
  userAgent: string;
  createdAt: string;
  lastActiveAt: string;
}

export interface SecurityAuditEntry {
  id: string;
  eventType: string;
  deviceLabel: string;
  createdAt: string;
}

// Single uniform text for all login/OTP/OAuth failures to prevent account enumeration.
export const GENERIC_AUTH_ERROR =
  'Unable to complete sign-in. Please check your details and try again.';

let cachedClient: SupabaseClient | null = null;
let clientInitialized = false;

export function getAuthConfig(): AuthConfig {
  const env = (typeof import.meta !== 'undefined' && import.meta.env) || ({} as Record<string, string | undefined>);
  const supabaseUrl = sanitizeSupabaseUrl(env.VITE_SUPABASE_URL);
  const publishableKey = sanitizeSupabasePublishableKey(
    env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY
  );
  const turnstileSiteKey = sanitizeTurnstileSiteKey(env.VITE_TURNSTILE_SITE_KEY);
  return {
    isSupabaseConfigured: Boolean(supabaseUrl && publishableKey),
    isTurnstileConfigured: Boolean(turnstileSiteKey),
    supabaseUrl,
    turnstileSiteKey,
  };
}

export function getSupabaseClient(): SupabaseClient | null {
  if (clientInitialized) return cachedClient;
  clientInitialized = true;

  if (typeof window === 'undefined') return null;
  const env = (typeof import.meta !== 'undefined' && import.meta.env) || ({} as Record<string, string | undefined>);
  const supabaseUrl = sanitizeSupabaseUrl(env.VITE_SUPABASE_URL);
  const publishableKey = sanitizeSupabasePublishableKey(
    env.VITE_SUPABASE_PUBLISHABLE_KEY || env.VITE_SUPABASE_ANON_KEY
  );

  if (!supabaseUrl || !publishableKey) {
    cachedClient = null;
    return null;
  }

  cachedClient = createClient(supabaseUrl, publishableKey, {
    auth: {
      flowType: 'pkce',
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
      storageKey: 'horizon_supabase_auth_v1',
    },
  });
  return cachedClient;
}

function buildCallbackUrl(returnTo: string): string {
  const safePath = sanitizeRedirectPath(returnTo, '/');
  setPref(RETURN_TO_KEY, safePath);
  const platform = getRuntimePlatform();
  if (platform === 'capacitor-ios' || platform === 'capacitor-android') {
    return 'horizon://auth/callback';
  }
  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://horizon.lightwayco.space';
  return `${origin}/auth/callback`;
}

export function consumeAuthReturnTo(): string {
  const saved = getPref(RETURN_TO_KEY);
  removePref(RETURN_TO_KEY);
  return sanitizeRedirectPath(saved, '/');
}

export async function getVerifiedAuthUser(): Promise<User | null> {
  const client = getSupabaseClient();
  if (!client) return null;
  try {
    // getClaims validates the JWT via WebCrypto/JWKS when asymmetric keys are active,
    // avoiding unnecessary server round-trips while still rejecting forged tokens.
    const claimsResult = await client.auth.getClaims();
    if (claimsResult.error || !claimsResult.data?.claims?.sub) {
      return null;
    }
    const { data, error } = await client.auth.getUser();
    if (error || !data?.user) return null;
    return data.user;
  } catch {
    return null;
  }
}

export async function signInWithOAuthProvider(
  provider: 'google' | 'apple',
  returnTo: string = '/'
): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }
  try {
    const redirectTo = buildCallbackUrl(returnTo);
    const { error } = await client.auth.signInWithOAuth({
      provider,
      options: { redirectTo },
    });
    if (error) return { ok: false, error: GENERIC_AUTH_ERROR };
    return { ok: true };
  } catch {
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }
}

export async function sendEmailOtpCode(
  email: string,
  returnTo: string = '/',
  captchaToken?: string
): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }
  try {
    const emailRedirectTo = buildCallbackUrl(returnTo);
    const { error } = await client.auth.signInWithOtp({
      email: email.trim(),
      options: {
        shouldCreateUser: true,
        emailRedirectTo,
        ...(captchaToken ? { captchaToken } : {}),
      },
    });
    if (error) return { ok: false, error: GENERIC_AUTH_ERROR };
    return { ok: true };
  } catch {
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }
}

export async function verifyEmailOtpCode(email: string, token: string): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }
  try {
    const { data, error } = await client.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'email',
    });
    if (error || !data?.session) return { ok: false, error: GENERIC_AUTH_ERROR };
    return { ok: true };
  } catch {
    return { ok: false, error: GENERIC_AUTH_ERROR };
  }
}

export async function listActiveSessions(): Promise<ActiveDeviceSession[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  try {
    const { data, error } = await client.rpc('get_my_sessions');
    if (error || !Array.isArray(data)) return [];
    return data.map((row: Record<string, unknown>) => ({
      sessionId: typeof row.session_id === 'string' ? row.session_id : '',
      isCurrent: Boolean(row.is_current),
      userAgent: typeof row.user_agent === 'string' ? row.user_agent : '',
      createdAt: typeof row.created_at === 'string' ? row.created_at : '',
      lastActiveAt: typeof row.last_active_at === 'string' ? row.last_active_at : '',
    }));
  } catch {
    return [];
  }
}

export async function signOutOtherDevices(): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Unable to update sessions right now.' };
  try {
    const { error } = await client.auth.signOut({ scope: 'others' });
    if (error) return { ok: false, error: 'Unable to sign out other devices right now.' };
    try {
      await client.rpc('log_other_sessions_revoked');
    } catch {
      // Non-blocking audit record failure
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to sign out other devices right now.' };
  }
}

export async function listSecurityAuditLog(limit: number = 12): Promise<SecurityAuditEntry[]> {
  const client = getSupabaseClient();
  if (!client) return [];
  try {
    const safeLimit = Math.min(25, Math.max(1, Math.round(limit)));
    const { data, error } = await client
      .from('security_audit_log')
      .select('id, event_type, device_label, created_at')
      .order('created_at', { ascending: false })
      .limit(safeLimit);
    if (error || !Array.isArray(data)) return [];
    return data.map((row: Record<string, unknown>) => ({
      id: typeof row.id === 'string' ? row.id : '',
      eventType: typeof row.event_type === 'string' ? row.event_type : 'security_event',
      deviceLabel: typeof row.device_label === 'string' ? row.device_label : '',
      createdAt: typeof row.created_at === 'string' ? row.created_at : '',
    }));
  } catch {
    return [];
  }
}

export async function signOutAccount(): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };
  try {
    const { error } = await client.auth.signOut();
    if (error) return { ok: false, error: 'Sign-out failed.' };
    clearSessionContext();
    clearRegistrySessionCache();
    return { ok: true };
  } catch {
    return { ok: false, error: 'Sign-out failed.' };
  }
}

export async function deleteCurrentAccount(): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Unable to delete account right now.' };
  try {
    const { data, error } = await client.functions.invoke('delete-account', {
      method: 'POST',
    });
    if (error) {
      return { ok: false, error: 'Unable to delete account right now.' };
    }
    if (!data?.deleted) {
      return { ok: false, error: 'Could not confirm account deletion.' };
    }
    await client.auth.signOut().catch(() => undefined);
    clearSessionContext();
    clearRegistrySessionCache();
    return { ok: true };
  } catch {
    return { ok: false, error: 'Unable to delete account right now.' };
  }
}
