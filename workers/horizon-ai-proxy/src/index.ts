/**
 * Horizon Studio — Stateless Free Text AI Proxy (Cloudflare Workers AI + Groq ZDR Fallback)
 *
 * Security & privacy design:
 * - Requires a valid Supabase Auth JWT (verified against SUPABASE_URL/auth/v1/user).
 * - Strict CORS origin allowlist (no wildcard "*").
 * - Request body capped at 8 KB and strictly validated (task, prompt length, enums).
 * - Zero prompt/output logging and zero storage (no KV/R2/D1 writes).
 * - Lightweight per-isolate rate limit keyed by SHA-256 hash of user ID (no raw IDs retained).
 * - Waterfall:
 *     1) Cloudflare Workers AI (primary, 10k Neurons/day free, ZDR, no training)
 *     2) Groq Free Tier (secondary backup using encrypted Worker secret GROQ_API_KEY, Global ZDR)
 *     3) Returns HTTP 503 { fallback: true } so the client smoothly falls back to the local Idea Nourisher.
 */

export interface AiRunResult {
  response?: string;
  choices?: Array<{ message?: { content?: string | null } }>;
}

export interface WorkersAiBinding {
  run(model: string, input: Record<string, unknown>): Promise<AiRunResult | string>;
}

export interface WorkerEnv {
  AI?: WorkersAiBinding;
  GROQ_API_KEY?: string;
  SUPABASE_URL?: string;
  SUPABASE_PUBLISHABLE_KEY?: string;
  ALLOWED_ORIGINS?: string;
  DAILY_LIMIT_PER_USER?: string;
  COOLDOWN_SECONDS?: string;
}

type AiTask = 'nourish_idea' | 'polish_script' | 'hook_variations';
type ContentFormat = 'video' | 'carousel' | 'photo';
type PlatformId = 'instagram' | 'tiktok' | 'youtube' | 'x';
type ToneId = 'punchy' | 'story' | 'educational' | 'shorter';

interface AiRequestBody {
  task: AiTask;
  prompt: string;
  format: ContentFormat;
  platform: PlatformId;
  tone: ToneId;
  niche?: string;
  currentScript?: string;
}

interface AiHookOption {
  formula: 'contrarian' | 'curiosity' | 'result' | 'callout' | 'before-after';
  label: string;
  text: string;
}

interface AiScriptBeat {
  label: string;
  spoken: string;
  visualCue: string;
}

export interface AiStructuredOutput {
  title: string;
  hooks: AiHookOption[];
  beats: AiScriptBeat[];
  caption: string;
  hashtags: string[];
  cta: string;
}

const MAX_BODY_BYTES = 8192;
const DEFAULT_ALLOWED_ORIGINS = [
  'https://horizon.lightwayco.space',
  'http://localhost:5173',
  'http://127.0.0.1:5173',
];

const CF_MODELS = [
  '@cf/qwen/qwen3-30b-a3b-fp8',
  '@cf/meta/llama-3.1-8b-instruct-fp8-fast',
];

const GROQ_MODELS = [
  'qwen/qwen3.8-27b',
  'openai/gpt-oss-20b',
];

const ALLOWED_TASKS = new Set<AiTask>(['nourish_idea', 'polish_script', 'hook_variations']);
const ALLOWED_FORMATS = new Set<ContentFormat>(['video', 'carousel', 'photo']);
const ALLOWED_PLATFORMS = new Set<PlatformId>(['instagram', 'tiktok', 'youtube', 'x']);
const ALLOWED_TONES = new Set<ToneId>(['punchy', 'story', 'educational', 'shorter']);
const ALLOWED_FORMULAS = new Set<AiHookOption['formula']>([
  'contrarian',
  'curiosity',
  'result',
  'callout',
  'before-after',
]);

// Bounded per-isolate limiter (zero PII stored: SHA-256 user hash only).
// Note: Durable cross-region caps aren't needed to guarantee $0 cost because both
// Workers AI (10k Neurons/day hard cap) and Groq Free (100 RPD hard cap) stop automatically.
interface RateBucket {
  day: string;
  count: number;
  lastMs: number;
}
const MAX_RATE_BUCKETS = 2000;
const rateMap = new Map<string, RateBucket>();

function getAllowedOrigins(env: WorkerEnv): string[] {
  const raw = env.ALLOWED_ORIGINS?.trim();
  if (!raw) return DEFAULT_ALLOWED_ORIGINS;
  return raw
    .split(',')
    .map((o) => o.trim().replace(/\/+$/, ''))
    .filter(Boolean);
}

function buildCorsHeaders(request: Request, env: WorkerEnv): Headers {
  const headers = new Headers({
    Vary: 'Origin',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  const origin = request.headers.get('Origin')?.replace(/\/+$/, '') || '';
  const allowList = getAllowedOrigins(env);
  if (origin && allowList.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
    headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
    headers.set('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    headers.set('Access-Control-Max-Age', '86400');
  }
  return headers;
}

function jsonResponse(
  body: Record<string, unknown>,
  status: number,
  corsHeaders: Headers
): Response {
  const headers = new Headers(corsHeaders);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify(body), { status, headers });
}

async function sha256Hex(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function checkRateLimit(
  userHash: string,
  dailyLimit: number,
  cooldownMs: number
): { allowed: boolean; retryAfterSec?: number; remaining: number } {
  const today = new Date().toISOString().slice(0, 10);
  const now = Date.now();
  const prev = rateMap.get(userHash);

  if (prev && prev.day === today) {
    if (now - prev.lastMs < cooldownMs) {
      return {
        allowed: false,
        retryAfterSec: Math.max(1, Math.ceil((cooldownMs - (now - prev.lastMs)) / 1000)),
        remaining: Math.max(0, dailyLimit - prev.count),
      };
    }
    if (prev.count >= dailyLimit) {
      return { allowed: false, retryAfterSec: 3600, remaining: 0 };
    }
    prev.count += 1;
    prev.lastMs = now;
    return { allowed: true, remaining: Math.max(0, dailyLimit - prev.count) };
  }

  if (rateMap.size >= MAX_RATE_BUCKETS) {
    const oldestKey = rateMap.keys().next().value;
    if (oldestKey) rateMap.delete(oldestKey);
  }
  rateMap.set(userHash, { day: today, count: 1, lastMs: now });
  return { allowed: true, remaining: Math.max(0, dailyLimit - 1) };
}

async function verifySupabaseJwt(
  authHeader: string,
  env: WorkerEnv
): Promise<{ ok: boolean; userId?: string }> {
  if (!authHeader.startsWith('Bearer ')) return { ok: false };
  const token = authHeader.slice(7).trim();
  if (!token || token.length < 20 || token.length > 4096) return { ok: false };

  const baseUrl = (env.SUPABASE_URL || 'https://zrlrfhtkpicognyuanqa.supabase.co').replace(/\/+$/, '');
  const headers: Record<string, string> = {
    Authorization: `Bearer ${token}`,
    Accept: 'application/json',
  };
  if (env.SUPABASE_PUBLISHABLE_KEY?.trim()) {
    headers.apikey = env.SUPABASE_PUBLISHABLE_KEY.trim();
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5000);
  try {
    const res = await fetch(`${baseUrl}/auth/v1/user`, {
      method: 'GET',
      headers,
      signal: controller.signal,
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json()) as { id?: unknown };
    if (typeof data.id === 'string' && data.id.length >= 16) {
      return { ok: true, userId: data.id };
    }
    return { ok: false };
  } catch {
    return { ok: false };
  } finally {
    clearTimeout(timer);
  }
}

function buildMessages(payload: AiRequestBody): Array<{ role: 'system' | 'user'; content: string }> {
  const formatHint =
    payload.format === 'carousel'
      ? '5 carousel slides (Slide 1 cover hook -> value slides -> CTA)'
      : payload.format === 'photo'
        ? '3 concise photo beats (Hero Frame, On-Image Headline, Caption Story)'
        : payload.tone === 'shorter'
          ? '3 tight short-form beats totaling ~15 seconds'
          : '4–5 short-form video beats with timed labels (e.g. "0-3s Hook", "3-10s Context", ...)';

  const systemPrompt = [
    'You are Horizon Studio\'s sharp short-form content writer.',
    'Return ONLY a single valid JSON object with NO markdown fences and NO explanation.',
    'Required exact JSON shape:',
    '{"title":"string (max 8 words)","hooks":[{"formula":"result|contrarian|curiosity|callout|before-after","label":"string","text":"string"}],"beats":[{"label":"string","spoken":"string","visualCue":"string"}],"caption":"string","hashtags":["#tag"],"cta":"string"}',
    'Rules:',
    '- Provide exactly 3 distinct, natural, scroll-stopping hooks (no cringe AI clichés like "dive in", "unlock", "game-changer").',
    '- Keep spoken dialogue crisp, human, and ready to read out loud on camera.',
    '- Give concrete, filmable B-roll / framing cues in visualCue.',
    '- Provide 4 to 6 relevant lowercase hashtags.',
    payload.platform === 'x' ? '- Keep caption under 240 characters.' : '- Keep caption natural with short readable lines.',
    `- Target tone: ${payload.tone}.`,
  ].join('\n');

  const userLines = [
    `Task: ${payload.task}`,
    `Platform: ${payload.platform}`,
    `Format: ${payload.format} (${formatHint})`,
    payload.niche ? `Niche: ${payload.niche.slice(0, 40)}` : '',
    `Creator prompt: ${payload.prompt}`,
    payload.currentScript ? `Current script to polish:\n${payload.currentScript.slice(0, 2200)}` : '',
  ].filter(Boolean);

  return [
    { role: 'system', content: systemPrompt },
    { role: 'user', content: userLines.join('\n') },
  ];
}

function extractTextContent(raw: unknown): string {
  if (typeof raw === 'string') return raw;
  if (raw && typeof raw === 'object') {
    const obj = raw as AiRunResult;
    if (typeof obj.response === 'string') return obj.response;
    const choiceText = obj.choices?.[0]?.message?.content;
    if (typeof choiceText === 'string') return choiceText;
  }
  return '';
}

function parseStructuredOutput(rawText: string, fallbackTitle: string): AiStructuredOutput | null {
  // Strip reasoning blocks (Qwen3 <think>...</think>) and markdown fences
  const stripped = rawText
    .replace(/<think>[\s\S]*?<\/think>/gi, '')
    .replace(/```(?:json)?/gi, '')
    .replace(/```/g, '')
    .trim();

  const firstBrace = stripped.indexOf('{');
  const lastBrace = stripped.lastIndexOf('}');
  if (firstBrace < 0 || lastBrace <= firstBrace) return null;

  let parsed: Record<string, unknown>;
  try {
    parsed = JSON.parse(stripped.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
  } catch {
    return null;
  }

  const rawHooks = Array.isArray(parsed.hooks) ? parsed.hooks : [];
  const hooks: AiHookOption[] = rawHooks
    .map((h) => {
      if (!h || typeof h !== 'object') return null;
      const item = h as Record<string, unknown>;
      const text = typeof item.text === 'string' ? item.text.trim() : '';
      if (!text) return null;
      const rawFormula = typeof item.formula === 'string' ? item.formula.toLowerCase() : 'result';
      const formula: AiHookOption['formula'] = ALLOWED_FORMULAS.has(
        rawFormula as AiHookOption['formula']
      )
        ? (rawFormula as AiHookOption['formula'])
        : 'result';
      const label =
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim().slice(0, 28)
          : formula.charAt(0).toUpperCase() + formula.slice(1);
      return { formula, label, text: text.slice(0, 320) };
    })
    .filter((x): x is AiHookOption => Boolean(x))
    .slice(0, 3);

  const rawBeats = Array.isArray(parsed.beats) ? parsed.beats : [];
  const beats: AiScriptBeat[] = rawBeats
    .map((b, idx) => {
      if (!b || typeof b !== 'object') return null;
      const item = b as Record<string, unknown>;
      const spoken = typeof item.spoken === 'string' ? item.spoken.trim() : '';
      if (!spoken) return null;
      const label =
        typeof item.label === 'string' && item.label.trim()
          ? item.label.trim().slice(0, 48)
          : `Beat ${idx + 1}`;
      const visualCue =
        typeof item.visualCue === 'string' && item.visualCue.trim()
          ? item.visualCue.trim().slice(0, 220)
          : 'Clean focal framing matching the spoken line.';
      return { label, spoken: spoken.slice(0, 600), visualCue };
    })
    .filter((x): x is AiScriptBeat => Boolean(x))
    .slice(0, 8);

  if (hooks.length === 0 || beats.length === 0) return null;

  const title =
    typeof parsed.title === 'string' && parsed.title.trim()
      ? parsed.title.trim().slice(0, 90)
      : fallbackTitle.slice(0, 72);

  const rawTags = Array.isArray(parsed.hashtags) ? parsed.hashtags : [];
  const hashtags = Array.from(
    new Set(
      rawTags
        .filter((t): t is string => typeof t === 'string')
        .map((t) => t.trim().replace(/[^a-zA-Z0-9_#]/g, '').toLowerCase())
        .filter(Boolean)
        .map((t) => (t.startsWith('#') ? t : `#${t}`))
        .slice(0, 8)
    )
  );

  const caption =
    typeof parsed.caption === 'string' && parsed.caption.trim()
      ? parsed.caption.trim().slice(0, 1800)
      : `${hooks[0].text}\n\n${beats.map((b) => `• ${b.spoken}`).join('\n')}`;

  const cta =
    typeof parsed.cta === 'string' && parsed.cta.trim()
      ? parsed.cta.trim().slice(0, 180)
      : 'Save this for your next edit.';

  return { title, hooks, beats, caption, hashtags, cta };
}

async function runCloudflareAi(
  env: WorkerEnv,
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  fallbackTitle: string
): Promise<{ output: AiStructuredOutput; model: string } | null> {
  if (!env.AI) return null;
  for (const model of CF_MODELS) {
    try {
      const res = await env.AI.run(model, {
        messages,
        max_tokens: 720,
        temperature: 0.65,
      });
      const text = extractTextContent(res);
      const parsed = parseStructuredOutput(text, fallbackTitle);
      if (parsed) return { output: parsed, model };
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'cf_ai_attempt_failed',
          model,
          error: err instanceof Error ? err.message.slice(0, 160) : 'unknown',
        })
      );
    }
  }
  return null;
}

async function runGroqFallback(
  env: WorkerEnv,
  messages: Array<{ role: 'system' | 'user'; content: string }>,
  fallbackTitle: string
): Promise<{ output: AiStructuredOutput; model: string } | null> {
  const apiKey = env.GROQ_API_KEY?.trim();
  if (!apiKey) return null;

  for (const model of GROQ_MODELS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          model,
          messages,
          max_tokens: 720,
          temperature: 0.65,
        }),
        signal: controller.signal,
      });
      if (!res.ok) {
        console.error(JSON.stringify({ event: 'groq_http_error', model, status: res.status }));
        continue;
      }
      const data = await res.json();
      const text = extractTextContent(data);
      const parsed = parseStructuredOutput(text, fallbackTitle);
      if (parsed) return { output: parsed, model };
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'groq_attempt_failed',
          model,
          error: err instanceof Error ? err.message.slice(0, 160) : 'unknown',
        })
      );
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}

function parseAndValidateBody(raw: unknown): AiRequestBody | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;

  const task = typeof obj.task === 'string' ? (obj.task as AiTask) : 'nourish_idea';
  const format = typeof obj.format === 'string' ? (obj.format as ContentFormat) : 'video';
  const platform = typeof obj.platform === 'string' ? (obj.platform as PlatformId) : 'instagram';
  const tone = typeof obj.tone === 'string' ? (obj.tone as ToneId) : 'punchy';
  const prompt = typeof obj.prompt === 'string' ? obj.prompt.trim() : '';

  if (
    !ALLOWED_TASKS.has(task) ||
    !ALLOWED_FORMATS.has(format) ||
    !ALLOWED_PLATFORMS.has(platform) ||
    !ALLOWED_TONES.has(tone) ||
    prompt.length < 3 ||
    prompt.length > 800
  ) {
    return null;
  }

  return {
    task,
    prompt,
    format,
    platform,
    tone,
    niche: typeof obj.niche === 'string' ? obj.niche.slice(0, 40) : undefined,
    currentScript:
      typeof obj.currentScript === 'string' ? obj.currentScript.slice(0, 2200) : undefined,
  };
}

async function readBodyBounded(request: Request, maxBytes: number): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let result = '';
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (value) {
        totalBytes += value.byteLength;
        if (totalBytes > maxBytes) {
          await reader.cancel();
          return null;
        }
        result += decoder.decode(value, { stream: true });
      }
    }
    result += decoder.decode();
    return result;
  } finally {
    reader.releaseLock();
  }
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    const startedMs = Date.now();
    const corsHeaders = buildCorsHeaders(request, env);
    const url = new URL(request.url);

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (url.pathname === '/health' && request.method === 'GET') {
      return jsonResponse(
        {
          ok: true,
          service: 'horizon-ai-proxy',
          workersAiBound: Boolean(env.AI),
          groqConfigured: Boolean(env.GROQ_API_KEY?.trim()),
        },
        200,
        corsHeaders
      );
    }

    if (url.pathname !== '/v1/text') {
      return jsonResponse({ error: 'not_found' }, 404, corsHeaders);
    }

    if (request.method !== 'POST') {
      return jsonResponse({ error: 'method_not_allowed' }, 405, corsHeaders);
    }

    const origin = request.headers.get('Origin')?.replace(/\/+$/, '') || '';
    if (origin && !getAllowedOrigins(env).includes(origin)) {
      return jsonResponse({ error: 'origin_forbidden' }, 403, corsHeaders);
    }

    const contentLength = Number(request.headers.get('Content-Length') || '0');
    if (Number.isFinite(contentLength) && contentLength > MAX_BODY_BYTES) {
      return jsonResponse({ error: 'payload_too_large' }, 413, corsHeaders);
    }

    try {
      const auth = await verifySupabaseJwt(request.headers.get('Authorization') || '', env);
      if (!auth.ok || !auth.userId) {
        return jsonResponse({ error: 'unauthorized' }, 401, corsHeaders);
      }

      const rawText = await readBodyBounded(request, MAX_BODY_BYTES);
      if (rawText === null) {
        return jsonResponse({ error: 'payload_too_large' }, 413, corsHeaders);
      }

      let parsedJson: unknown;
      try {
        parsedJson = JSON.parse(rawText);
      } catch {
        return jsonResponse({ error: 'invalid_json' }, 400, corsHeaders);
      }

      const payload = parseAndValidateBody(parsedJson);
      if (!payload) {
        return jsonResponse({ error: 'invalid_request' }, 400, corsHeaders);
      }

      const dailyLimit = Math.max(1, Math.min(30, Number(env.DAILY_LIMIT_PER_USER) || 8));
      const cooldownMs = Math.max(1, Math.min(60, Number(env.COOLDOWN_SECONDS) || 6)) * 1000;
      const userHash = await sha256Hex(auth.userId);
      const rate = checkRateLimit(userHash, dailyLimit, cooldownMs);
      if (!rate.allowed) {
        const resHeaders = new Headers(corsHeaders);
        if (rate.retryAfterSec) resHeaders.set('Retry-After', String(rate.retryAfterSec));
        return jsonResponse(
          {
            error: 'rate_limited',
            fallback: true,
            remaining: rate.remaining,
            retryAfterSec: rate.retryAfterSec ?? 60,
          },
          429,
          resHeaders
        );
      }

      const messages = buildMessages(payload);
      const fallbackTitle = payload.prompt.split(/\s+/).slice(0, 7).join(' ');

      const cfResult = await runCloudflareAi(env, messages, fallbackTitle);
      if (cfResult) {
        console.log(
          JSON.stringify({
            event: 'ai_text_ok',
            provider: 'cloudflare',
            model: cfResult.model,
            task: payload.task,
            latencyMs: Date.now() - startedMs,
          })
        );
        return jsonResponse(
          {
            ok: true,
            provider: 'cloudflare',
            model: cfResult.model,
            remaining: rate.remaining,
            data: cfResult.output,
          },
          200,
          corsHeaders
        );
      }

      const groqResult = await runGroqFallback(env, messages, fallbackTitle);
      if (groqResult) {
        console.log(
          JSON.stringify({
            event: 'ai_text_ok',
            provider: 'groq',
            model: groqResult.model,
            task: payload.task,
            latencyMs: Date.now() - startedMs,
          })
        );
        return jsonResponse(
          {
            ok: true,
            provider: 'groq',
            model: groqResult.model,
            remaining: rate.remaining,
            data: groqResult.output,
          },
          200,
          corsHeaders
        );
      }

      console.error(
        JSON.stringify({
          event: 'ai_text_exhausted',
          task: payload.task,
          latencyMs: Date.now() - startedMs,
        })
      );
      return jsonResponse(
        { error: 'quota_exhausted', fallback: true, remaining: rate.remaining },
        503,
        corsHeaders
      );
    } catch (err) {
      console.error(
        JSON.stringify({
          event: 'ai_proxy_unhandled',
          error: err instanceof Error ? err.message.slice(0, 160) : 'unknown',
          latencyMs: Date.now() - startedMs,
        })
      );
      return jsonResponse({ error: 'internal_error', fallback: true }, 500, corsHeaders);
    }
  },
};
