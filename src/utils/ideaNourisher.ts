import {
  ContentFormat,
  ContentPillar,
  ContentPlanItem,
  CreatorNiche,
  PLATFORM_META,
  SocialPlatformId,
} from '../types/workflow';
import { DEFAULT_NICHE_MAP, NICHE_CATALOG } from '../data/creatorIdeas';
import { getTodayLocalIso } from './workflowStorage';

export type ScriptToneId = 'punchy' | 'educational' | 'storytelling' | 'aesthetic' | 'hot-take';

export interface ScriptBeat {
  timing: string;
  label: string;
  spokenOrSlide: string;
  visualCue: string;
}

export interface NourishedIdeaResult {
  engine: 'local-smart' | 'remote-ai';
  rawIdea: string;
  title: string;
  niche: CreatorNiche;
  pillar: ContentPillar;
  format: ContentFormat;
  platform: SocialPlatformId;
  tone: ScriptToneId;
  hooks: { label: string; text: string }[];
  beats: ScriptBeat[];
  editingTip: string;
  caption: string;
  hashtags: string[];
  cta: string;
  suggestedDate: string;
  suggestedTime: string;
  planItem: ContentPlanItem;
}

export const SCRIPT_TONE_OPTIONS: { id: ScriptToneId; label: string; desc: string }[] = [
  { id: 'punchy', label: 'Viral / Punchy', desc: 'Fast cuts & bold hook' },
  { id: 'educational', label: 'Educational', desc: 'Clear step-by-step value' },
  { id: 'storytelling', label: 'Storytelling', desc: 'Relatable arc & payoff' },
  { id: 'aesthetic', label: 'Aesthetic', desc: 'Minimal, visual & calm' },
  { id: 'hot-take', label: 'Hot Take', desc: 'Contrarian POV for comments' },
];

export const SAMPLE_ROUGH_IDEAS: string[] = [
  'morning coffee routine before starting my editing work on my desk',
  '3 simple mistakes beginners make when color grading vertical reels on their phone',
  'how I planned an entire month of instagram carousels in one Sunday afternoon',
  'honest before and after of shooting golden hour photos with just phone exposure locked',
  'quick 15 minute healthy dinner after a long editing day',
  'weekend road trip photo dump and tiny memories I almost deleted',
];

const NICHE_KEYWORDS: { niche: CreatorNiche; words: string[] }[] = [
  { niche: 'food', words: ['coffee', 'matcha', 'recipe', 'dinner', 'lunch', 'breakfast', 'cafe', 'food', 'cook', 'meal', 'bake', 'tea'] },
  { niche: 'fitness', words: ['gym', 'workout', 'fitness', 'run', 'protein', 'muscle', 'stretch', 'mobility', 'walk', 'health', 'training'] },
  { niche: 'travel', words: ['trip', 'travel', 'flight', 'beach', 'city', 'cafe hopping', 'hotel', 'road trip', 'mountain', 'pack', 'itinerary', 'vacation'] },
  { niche: 'photography-film', words: ['photo', 'camera', 'color', 'lut', 'grade', 'grading', 'lens', 'light', 'lighting', 'golden hour', 'exposure', '35mm', 'shoot', 'frame'] },
  { niche: 'tech-ai', words: ['ai', 'app', 'iphone', 'macbook', 'laptop', 'setup', 'desk', 'code', 'software', 'shortcut', 'tech', 'gadget', 'productivity'] },
  { niche: 'fashion-beauty', words: ['outfit', 'ootd', 'style', 'jacket', 'skincare', 'makeup', 'beauty', 'wardrobe', 'closet', 'wear', 'fashion', 'glow'] },
  { niche: 'finance', words: ['money', 'budget', 'save', 'income', 'brand deal', 'client', 'price', 'freelance', 'tax', 'invest', 'business', 'revenue'] },
  { niche: 'couples', words: ['date', 'couple', 'boyfriend', 'girlfriend', 'gf', 'bf', 'anniversary', 'partner', 'love', 'wedding', 'memory', 'memories'] },
  { niche: 'creator-growth', words: ['reel', 'carousel', 'hook', 'algorithm', 'followers', 'views', 'caption', 'edit', 'editing', 'post', 'posting', 'content', 'creator', 'youtube', 'tiktok', 'instagram'] },
];

export function detectNicheFromIdea(rawIdea: string, fallback: CreatorNiche = 'creator-growth'): CreatorNiche {
  const lower = rawIdea.toLowerCase();
  let bestNiche: CreatorNiche = fallback;
  let bestScore = 0;
  for (const row of NICHE_KEYWORDS) {
    let score = 0;
    for (const w of row.words) {
      if (lower.includes(w)) score += w.includes(' ') ? 2 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestNiche = row.niche;
    }
  }
  return bestNiche;
}

function cleanTopicPhrase(rawIdea: string): string {
  const cleaned = rawIdea
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/^(i want to (make|post|film|create)|maybe|idea:|post about|video about|reel about|carousel about)\s+/i, '')
    .replace(/[.!?]+$/, '');
  if (!cleaned) return 'your next creator post';
  return cleaned.length > 78 ? `${cleaned.slice(0, 75).trim()}…` : cleaned;
}

function toTitleCase(phrase: string): string {
  const trimmed = phrase.trim();
  if (!trimmed) return 'Untitled Post Idea';
  const base = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
  return base.length > 68 ? `${base.slice(0, 65).trim()}…` : base;
}

function extractKeyTerms(rawIdea: string): string[] {
  const stop = new Set([
    'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'about', 'just', 'like',
    'your', 'when', 'what', 'how', 'make', 'want', 'post', 'video', 'reel', 'photo', 'very',
    'really', 'some', 'have', 'been', 'will', 'they', 'them', 'before', 'after', 'over', 'more',
    'little', 'thing', 'things', 'stuff', 'going', 'can', 'our', 'all', 'out', 'one', 'my', 'on', 'in', 'to', 'of', 'a', 'an', 'is', 'it',
  ]);
  const words = rawIdea
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, '')
    .split(/\s+/)
    .filter((w) => w.length >= 4 && !stop.has(w));
  return Array.from(new Set(words)).slice(0, 4);
}

function pickPillar(tone: ScriptToneId): ContentPillar {
  if (tone === 'educational') return 'educate';
  if (tone === 'hot-take') return 'convert';
  if (tone === 'storytelling') return 'prove';
  return 'entertain';
}

function buildTailoredHooks(topic: string, tone: ScriptToneId, nicheLabel: string): { label: string; text: string }[] {
  const short = topic.charAt(0).toLowerCase() + topic.slice(1);
  if (tone === 'hot-take') {
    return [
      { label: 'Contrarian', text: `Unpopular opinion: most people overcomplicate ${short}.` },
      { label: 'Direct Fix', text: `Stop guessing ${short} — here is the simpler rule that actually works.` },
      { label: 'Call-Out', text: `If you're in ${nicheLabel.toLowerCase()} and still doing this the hard way, read this.` },
    ];
  }
  if (tone === 'educational') {
    return [
      { label: 'Save-Worthy', text: `How to nail ${short} in 3 simple steps (save this).` },
      { label: 'Mistake Flip', text: `The one mistake ruining ${short} — and the 10-second fix.` },
      { label: 'Curiosity', text: `Once I understood ${short}, everything got 2× faster.` },
    ];
  }
  if (tone === 'aesthetic') {
    return [
      { label: 'Minimal Line', text: `${toTitleCase(topic)} — quiet details that matter.` },
      { label: 'POV Open', text: `POV: ${short}, slowly and intentionally.` },
      { label: 'Soft Hook', text: `A calm little look at ${short}.` },
    ];
  }
  if (tone === 'storytelling') {
    return [
      { label: 'Story Opener', text: `I almost didn't share ${short}, until this happened.` },
      { label: 'Before / After', text: `What ${short} used to look like vs. how I do it now.` },
      { label: 'Honest Take', text: `Nobody really talks about the messy part of ${short}.` },
    ];
  }
  return [
    { label: 'Scroll Stopper', text: `Don't scroll past ${short} until you see this shift.` },
    { label: 'Curiosity Gap', text: `I tried ${short} the opposite way for 7 days. Here's what happened.` },
    { label: 'Specific Result', text: `The simple trick behind ${short} you can copy today.` },
  ];
}

function buildScriptBeats(
  topic: string,
  format: ContentFormat,
  tone: ScriptToneId,
  keywords: string[]
): ScriptBeat[] {
  const k1 = keywords[0] || 'the first detail';
  const k2 = keywords[1] || 'the setup';
  const k3 = keywords[2] || 'the payoff';

  if (format === 'carousel') {
    return [
      {
        timing: 'Slide 1',
        label: 'Cover Hook',
        spokenOrSlide: `Big clean headline: "${toTitleCase(topic)}"`,
        visualCue: 'High-contrast cover frame, max 7–9 words, plenty of breathing room.',
      },
      {
        timing: 'Slide 2',
        label: 'Context / Why',
        spokenOrSlide: `Quick reality check on ${k1} — show the common friction people hit first.`,
        visualCue: 'Pair a relatable shot or cropped detail with 1 short sentence.',
      },
      {
        timing: 'Slide 3',
        label: 'Core Point 1',
        spokenOrSlide: `Break down ${k2} in one actionable step anyone can do immediately.`,
        visualCue: 'Keep font crisp and consistent; align margins to Slide 2 for smooth swipe.',
      },
      {
        timing: 'Slide 4',
        label: 'Core Point 2',
        spokenOrSlide: `Show the upgrade or example behind ${k3} (before vs. after works best).`,
        visualCue: 'Side-by-side split or numbered card layout from Horizon Grids.',
      },
      {
        timing: 'Slide 5',
        label: 'Takeaway & CTA',
        spokenOrSlide: `One-line summary + "Save this for your next post."`,
        visualCue: 'Clean final slide with clear call-to-action pill inside safe margins.',
      },
    ];
  }

  if (format === 'photo') {
    return [
      {
        timing: 'Frame',
        label: 'Hero Shot',
        spokenOrSlide: `Center the visual around ${k1} with natural light and clean edges.`,
        visualCue: 'Crop 4:5 portrait in Horizon Photo Editor; subtle warmth + gentle contrast.',
      },
      {
        timing: 'Overlay',
        label: 'Headline Line',
        spokenOrSlide: tone === 'aesthetic' ? toTitleCase(topic) : `Keep text to 1 bold line hinting at ${k2}.`,
        visualCue: 'Use crisp display font centered inside the feed safe zone.',
      },
      {
        timing: 'Caption',
        label: 'Story Context',
        spokenOrSlide: `Turn the photo into a mini-story touching ${k2} and ${k3}, ending with one question.`,
        visualCue: 'Double-check Feed & Story framing inside Social Media Preview.',
      },
    ];
  }

  return [
    {
      timing: '0:00 – 0:03',
      label: 'Pattern-Break Hook',
      spokenOrSlide: `Open mid-motion on ${k1}. Say your hook right away — zero "hey guys" intro.`,
      visualCue: 'Bold pop-in caption pill near the upper-middle safe zone.',
    },
    {
      timing: '0:03 – 0:09',
      label: 'Setup / Stakes',
      spokenOrSlide: `Explain why ${topic} matters and flash the "before" or raw moment around ${k2}.`,
      visualCue: 'Quick B-roll cuts every 1.5–2.2 seconds to keep retention high.',
    },
    {
      timing: '0:09 – 0:20',
      label: 'Main Value / Story',
      spokenOrSlide: `Deliver 2–3 crisp points covering ${k2} and ${k3} with natural energy.`,
      visualCue: 'Use subtle cross-fade or clean hard cuts + trim every dead pause.',
    },
    {
      timing: '0:20 – 0:26',
      label: 'Payoff / Reveal',
      spokenOrSlide: `Show the finished result clearly and hold 1 full second so viewers absorb it.`,
      visualCue: 'Optional subtle 3D LUT grade; duck background music under voiceover.',
    },
    {
      timing: '0:26 – 0:30',
      label: 'Loop & CTA',
      spokenOrSlide: `End on a single clear prompt ("Save this" or question) that loops back to frame 1.`,
      visualCue: 'Check Reels/TikTok/Shorts Safe Zone before exporting 1080p.',
    },
  ];
}

function buildEditingTip(format: ContentFormat, tone: ScriptToneId): string {
  if (format === 'video') {
    if (tone === 'aesthetic') return 'In Video Studio: try a warm film 3D LUT at 65%, subtle grain (10–14), 24fps mood, and soft cross-dissolve cuts.';
    return 'In Video Studio: keep cuts snappy under 2.5s, turn on Safe Zone for captions, add subtle music auto-ducked under voiceover, and export 1080p.';
  }
  if (format === 'carousel') {
    return 'In Carousel Editor: pick 4:5 Portrait with 5 slides, keep Slide 1 clean with one focal visual, and check swipe seams in Social Preview.';
  }
  return 'In Direct Photo Mode: lock framing in 4:5, balance Shadows/Highlights before Saturation, and preview on Instagram & X before exporting.';
}

/**
 * Pure, instant, zero-API-key Idea Nourisher that transforms any rough thought into
 * a complete script, shot/slide blueprint, caption, hashtags, and schedulable plan item.
 */
export function nourishRoughIdeaLocal(
  rawIdea: string,
  options: {
    format: ContentFormat;
    platform: SocialPlatformId;
    tone: ScriptToneId;
    preferredNiche?: CreatorNiche;
  }
): NourishedIdeaResult {
  const topic = cleanTopicPhrase(rawIdea);
  const title = toTitleCase(topic);
  const niche = detectNicheFromIdea(rawIdea, options.preferredNiche || 'creator-growth');
  const nicheEntry = DEFAULT_NICHE_MAP.get(niche) || NICHE_CATALOG[0];
  const pillar = pickPillar(options.tone);
  const keywords = extractKeyTerms(rawIdea);
  const hooks = buildTailoredHooks(topic, options.tone, nicheEntry.label);
  const primaryHook = hooks[0].text;
  const beats = buildScriptBeats(topic, options.format, options.tone, keywords);
  const cta = nicheEntry.ctas[keywords.length % nicheEntry.ctas.length];
  const extraTags = keywords
    .slice(0, 2)
    .map((w) => `#${w.replace(/[^a-z0-9]/g, '')}`)
    .filter((t) => t.length > 3);
  const hashtags = Array.from(new Set([...nicheEntry.hashtags.slice(0, 4), ...extraTags])).slice(0, 6);

  const caption =
    options.platform === 'x'
      ? `${primaryHook}\n\n${cta}`.slice(0, 260)
      : `${primaryHook}\n\n${
          options.format === 'video'
            ? `Here's the quick breakdown of ${topic.toLowerCase()}:\n${beats
                .slice(1, 4)
                .map((b) => `• ${b.label}: ${b.spokenOrSlide}`)
                .join('\n')}`
            : `Swipe / read through how I approach ${topic.toLowerCase()} without overthinking the details.`
        }\n\n${cta}`;

  const suggestedDate = getTodayLocalIso();
  const suggestedTime = PLATFORM_META[options.platform].recommendedTime;
  const now = Date.now();

  const planItem: ContentPlanItem = {
    id: `ai-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    title,
    niche,
    pillar,
    format: options.format,
    platform: options.platform,
    stage: 'scripting',
    hook: primaryHook,
    outline: beats.map((b) => `${b.timing} · ${b.label}: ${b.spokenOrSlide}`),
    caption,
    hashtags,
    cta,
    scheduledDate: suggestedDate,
    scheduledTime: suggestedTime,
    checklist: {
      hookReady: true,
      mediaEdited: false,
      safeZoneChecked: false,
      captionCopied: false,
    },
    createdAt: now,
    updatedAt: now,
  };

  return {
    engine: 'local-smart',
    rawIdea: rawIdea.trim(),
    title,
    niche,
    pillar,
    format: options.format,
    platform: options.platform,
    tone: options.tone,
    hooks,
    beats,
    editingTip: buildEditingTip(options.format, options.tone),
    caption,
    hashtags,
    cta,
    suggestedDate,
    suggestedTime,
    planItem,
  };
}

/**
 * Unified async entry point: ready to plug into a live LLM Edge Function later
 * when VITE_AI_NOURISH_ENABLED=true is set, falling back cleanly to the instant local engine.
 */
export async function nourishRoughIdea(
  rawIdea: string,
  options: {
    format: ContentFormat;
    platform: SocialPlatformId;
    tone: ScriptToneId;
    preferredNiche?: CreatorNiche;
  }
): Promise<NourishedIdeaResult> {
  // Slight tactile delay so users feel the drafting step without blocking
  await new Promise((r) => window.setTimeout(r, 380));
  return nourishRoughIdeaLocal(rawIdea, options);
}
