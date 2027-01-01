import { ContentFormat, CreatorNiche, HookFormulaType, SocialPlatformId } from '../types/workflow';
import { ScriptTone } from '../data/ideaNourisher';
import { getSupabaseClient } from './auth';

export const DEFAULT_AI_PROXY_URL = 'https://horizon-ai-proxy.bastav-bk17.workers.dev';

export type AiTextTask = 'nourish_idea' | 'polish_script' | 'hook_variations';
export type AiScriptLength = 'short' | 'medium' | 'long';

export interface AiHookItem {
  formula: HookFormulaType;
  label: string;
  text: string;
}

export interface AiBeatItem {
  label: string;
  spoken: string;
  visualCue: string;
}

export interface AiTextOutput {
  title: string;
  hooks: AiHookItem[];
  beats: AiBeatItem[];
  caption: string;
  hashtags: string[];
  cta: string;
}

export interface AiTextRequest {
  task: AiTextTask;
  prompt: string;
  format: ContentFormat;
  platform: SocialPlatformId;
  tone: ScriptTone;
  targetLength?: AiScriptLength;
  niche?: CreatorNiche;
  currentScript?: string;
}

export type AiTextResult =
  | {
      ok: true;
      provider: 'cloudflare' | 'groq';
      model: string;
      remaining?: number;
      data: AiTextOutput;
    }
  | {
      ok: false;
      reason: 'unauthenticated' | 'rate_limited' | 'quota_exhausted' | 'unavailable';
      message: string;
    };

/**
 * Accepts only HTTPS URLs (or localhost in dev) to prevent arbitrary origin SSRF/redirect misuse.
 */
export function sanitizeAiProxyUrl(raw: string | undefined): string {
  const candidate = (raw || '').trim().replace(/\/+$/, '');
  if (!candidate) return DEFAULT_AI_PROXY_URL;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:') return parsed.origin;
    if (
      parsed.protocol === 'http:' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return parsed.origin;
    }
    return DEFAULT_AI_PROXY_URL;
  } catch {
    return DEFAULT_AI_PROXY_URL;
  }
}

export function getAiProxyUrl(): string {
  const env =
    (typeof import.meta !== 'undefined' && import.meta.env) || ({} as Record<string, string | undefined>);
  return sanitizeAiProxyUrl(env.VITE_AI_PROXY_URL);
}

/**
 * Stateless text-only AI call routed through Horizon's Cloudflare Worker proxy:
 * - Zero API keys exist in the browser bundle.
 * - Requires a signed-in Supabase session token.
 * - Never sends photos, videos, audio, or stored local drafts unless the user clicks Generate/Polish.
 */
export async function requestAiText(payload: AiTextRequest): Promise<AiTextResult> {
  const client = getSupabaseClient();
  let accessToken = '';
  try {
    const { data } = (await client?.auth.getSession()) ?? { data: { session: null } };
    accessToken = data?.session?.access_token || '';
  } catch {
    accessToken = '';
  }

  if (!accessToken) {
    return {
      ok: false,
      reason: 'unauthenticated',
      message: 'Sign in first to use free AI assistance — showing instant on-device draft instead.',
    };
  }

  const endpoint = `${getAiProxyUrl()}/v1/text`;
  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 22000);

  try {
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        task: payload.task,
        prompt: payload.prompt.trim().slice(0, 800),
        format: payload.format,
        platform: payload.platform,
        tone: payload.tone,
        targetLength: payload.targetLength,
        niche: payload.niche,
        currentScript: payload.currentScript?.slice(0, 2200),
      }),
      signal: controller.signal,
    });

    if (res.status === 401) {
      return {
        ok: false,
        reason: 'unauthenticated',
        message: 'Session expired — showing instant on-device draft instead.',
      };
    }

    if (res.status === 429) {
      return {
        ok: false,
        reason: 'rate_limited',
        message: 'Daily free AI limit reached — showing instant on-device draft (resets at 00:00 UTC).',
      };
    }

    if (res.status === 503) {
      return {
        ok: false,
        reason: 'quota_exhausted',
        message: 'Free AI quota is temporarily busy — using instant on-device draft instead.',
      };
    }

    if (!res.ok) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'AI helper is deploying or offline — showing instant on-device draft instead.',
      };
    }

    const json = (await res.json()) as {
      ok?: boolean;
      provider?: 'cloudflare' | 'groq';
      model?: string;
      remaining?: number;
      data?: AiTextOutput;
    };

    const minClientBeats = payload.format === 'photo' ? 2 : 3;
    if (
      !json.ok ||
      !json.data ||
      !Array.isArray(json.data.hooks) ||
      !Array.isArray(json.data.beats) ||
      json.data.beats.length < minClientBeats
    ) {
      return {
        ok: false,
        reason: 'unavailable',
        message: 'AI returned an incomplete script — showing instant full on-device draft instead.',
      };
    }

    return {
      ok: true,
      provider: json.provider === 'groq' ? 'groq' : 'cloudflare',
      model: typeof json.model === 'string' ? json.model : 'free-tier',
      remaining: typeof json.remaining === 'number' ? json.remaining : undefined,
      data: json.data,
    };
  } catch {
    return {
      ok: false,
      reason: 'unavailable',
      message: 'Free AI proxy not reachable yet — showing instant on-device draft instead.',
    };
  } finally {
    window.clearTimeout(timeout);
  }
}
