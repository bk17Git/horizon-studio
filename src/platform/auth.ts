import { createClient, SupabaseClient, User } from '@supabase/supabase-js';
import {
  sanitizeRedirectPath,
  sanitizeSupabasePublishableKey,
  sanitizeSupabaseUrl,
  sanitizeTurnstileSiteKey,
} from '../utils/authValidation';
import { getPref, removePref, setPref } from './storage';
import { getRuntimePlatform } from './env';
import { loadSavedProjects } from '../utils/storage';
import { loadSavedVideoProjects } from '../utils/videoStorage';

const RETURN_TO_KEY = 'horizon_auth_return_to_v1';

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

export interface SyncResult {
  ok: boolean;
  syncedCount: number;
  error?: string;
}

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
    return { ok: false, error: 'Supabase Auth is not configured yet.' };
  }
  try {
    const redirectTo = buildCallbackUrl(returnTo);
    const { error } = await client.auth.signInWithOAuth({
      provider,
      options: { redirectTo },
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Unable to start sign-in.' };
  }
}

export async function sendEmailOtpCode(
  email: string,
  returnTo: string = '/',
  captchaToken?: string
): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Supabase Auth is not configured yet.' };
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
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Could not send login code.' };
  }
}

export async function verifyEmailOtpCode(email: string, token: string): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) {
    return { ok: false, error: 'Supabase Auth is not configured yet.' };
  }
  try {
    const { data, error } = await client.auth.verifyOtp({
      email: email.trim(),
      token: token.trim(),
      type: 'email',
    });
    if (error) return { ok: false, error: error.message };
    if (!data?.session) return { ok: false, error: 'Verification succeeded but no session returned.' };
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Invalid or expired code.' };
  }
}

export async function signOutAccount(): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: true };
  try {
    const { error } = await client.auth.signOut();
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Sign-out failed.' };
  }
}

export async function deleteCurrentAccount(): Promise<AuthActionResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, error: 'Supabase Auth is not configured.' };
  try {
    const { data, error } = await client.functions.invoke('delete-account', {
      method: 'POST',
    });
    if (error) {
      return { ok: false, error: error.message || 'Account deletion failed.' };
    }
    if (!data?.deleted) {
      return { ok: false, error: 'Could not confirm account deletion.' };
    }
    await client.auth.signOut().catch(() => undefined);
    return { ok: true };
  } catch (err: unknown) {
    return { ok: false, error: err instanceof Error ? err.message : 'Account deletion failed.' };
  }
}

/**
 * Push local IndexedDB photo/carousel & video timeline metadata into Supabase public.projects.
 * Never uploads raw video/audio blobs silently; only JSON metadata.
 */
export async function syncLocalDraftsToCloud(userId: string): Promise<SyncResult> {
  const client = getSupabaseClient();
  if (!client) return { ok: false, syncedCount: 0, error: 'Supabase Auth is not configured.' };
  if (!userId) return { ok: false, syncedCount: 0, error: 'Sign in required to sync drafts.' };

  try {
    const [photoDrafts, videoDrafts] = await Promise.all([
      loadSavedProjects(),
      loadSavedVideoProjects(),
    ]);

    const rows = [
      ...photoDrafts.map((p) => ({
        id: p.id,
        user_id: userId,
        kind: p.slideCount === 0 ? 'photo' : 'carousel',
        title: p.title,
        aspect_ratio: p.aspectRatio,
        data: p.state,
        updated_at: new Date(p.updatedAt || Date.now()).toISOString(),
      })),
      ...videoDrafts.map((v) => ({
        id: v.id,
        user_id: userId,
        kind: 'video',
        title: v.title,
        aspect_ratio: v.aspectRatio,
        data: v.state,
        updated_at: new Date(v.updatedAt || Date.now()).toISOString(),
      })),
    ];

    if (rows.length === 0) {
      return { ok: true, syncedCount: 0 };
    }

    const { error } = await client.from('projects').upsert(rows, {
      onConflict: 'user_id,id',
    });
    if (error) return { ok: false, syncedCount: 0, error: error.message };
    return { ok: true, syncedCount: rows.length };
  } catch (err: unknown) {
    return { ok: false, syncedCount: 0, error: err instanceof Error ? err.message : 'Sync failed.' };
  }
}

export async function fetchCloudProjectCount(userId: string): Promise<number> {
  const client = getSupabaseClient();
  if (!client || !userId) return 0;
  try {
    const { count, error } = await client
      .from('projects')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', userId)
      .is('deleted_at', null);
    if (error) return 0;
    return count ?? 0;
  } catch {
    return 0;
  }
}
