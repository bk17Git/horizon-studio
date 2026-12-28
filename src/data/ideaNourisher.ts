import {
  ContentFormat,
  ContentPillar,
  ContentPlanItem,
  CreatorNiche,
  HookFormulaType,
  PLATFORM_META,
  SocialPlatformId,
} from '../types/workflow';
import { DEFAULT_NICHE_MAP, NICHE_CATALOG, createBlankContentItem } from './creatorIdeas';

export type ScriptTone = 'punchy' | 'story' | 'educational' | 'shorter';

export interface ScriptBeat {
  label: string;
  spoken: string;
  visualCue: string;
}

export interface NourishedIdeaResult {
  plan: ContentPlanItem;
  hookOptions: { formula: HookFormulaType; label: string; text: string }[];
  scriptBeats: ScriptBeat[];
  wordCount: number;
  estimatedSeconds: number;
  spokenScriptText: string;
  tone: ScriptTone;
  suggestedTip: string;
}

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'of', 'for', 'to', 'in', 'on', 'at', 'by', 'with',
  'about', 'my', 'your', 'our', 'their', 'this', 'that', 'these', 'those', 'is', 'are',
  'was', 'were', 'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did',
  'make', 'making', 'create', 'creating', 'video', 'reel', 'short', 'post', 'photo',
  'carousel', 'want', 'wanna', 'idea', 'show', 'showing', 'talk', 'talking', 'some',
  'just', 'like', 'how', 'what', 'why', 'when', 'where', 'i', 'me', 'we', 'you',
]);

function inferNicheFromText(text: string, fallback: CreatorNiche): CreatorNiche {
  const lower = text.toLowerCase();
  const rules: { niche: CreatorNiche; terms: string[] }[] = [
    { niche: 'fitness', terms: ['gym', 'workout', 'protein', 'run', 'running', 'stretch', 'mobility', 'yoga', 'fitness', 'health', 'diet', 'meal prep'] },
    { niche: 'food', terms: ['coffee', 'matcha', 'recipe', 'cook', 'pasta', 'cafe', 'food', 'breakfast', 'dinner', 'bake', 'snack', 'tea'] },
    { niche: 'travel', terms: ['trip', 'travel', 'flight', 'airport', 'hotel', 'beach', 'mountain', 'itinerary', 'city', 'pack', 'vacation', 'japan', 'bali', 'paris'] },
    { niche: 'fashion-beauty', terms: ['outfit', 'ootd', 'style', 'fashion', 'skincare', 'makeup', 'glow', 'wardrobe', 'jacket', 'dress', 'grwm'] },
    { niche: 'finance', terms: ['money', 'budget', 'invest', 'finance', 'freelance', 'income', 'tax', 'save', 'salary', 'business', 'pricing'] },
    { niche: 'couples', terms: ['couple', 'gf', 'bf', 'girlfriend', 'boyfriend', 'date', 'anniversary', 'love', 'partner', 'together', 'bouquet'] },
    { niche: 'photography-film', terms: ['camera', 'lens', 'lut', 'color grad', 'lighting', 'golden hour', 'exposure', 'photo', '35mm', 'cinematic', 'shoot', 'frame', 'filmmak'] },
    { niche: 'tech-ai', terms: ['ai', 'app', 'mac', 'iphone', 'laptop', 'tech', 'setup', 'desk', 'shortcut', 'prompt', 'coding', 'software', 'gadget'] },
    { niche: 'lifestyle', terms: ['morning', 'night', 'routine', 'reset', 'cozy', 'journal', 'habit', 'aesthetic', 'room', 'weekend', 'sunday'] },
    { niche: 'creator-growth', terms: ['hook', 'viral', 'reach', 'follower', 'views', 'algorithm', 'carousel', 'creator', 'edit', 'capcut', 'script'] },
  ];

  let bestNiche = fallback;
  let bestScore = 0;
  for (const rule of rules) {
    let score = 0;
    for (const term of rule.terms) {
      if (lower.includes(term)) score += term.includes(' ') ? 2 : 1;
    }
    if (score > bestScore) {
      bestScore = score;
      bestNiche = rule.niche;
    }
  }
  return bestNiche;
}

function inferPillarFromText(text: string, tone: ScriptTone): ContentPillar {
  const lower = text.toLowerCase();
  if (tone === 'educational') return 'educate';
  if (/(mistake|stop|unpopular|truth|never|opinion|myth|why i|hot take)/.test(lower)) return 'convert';
  if (/(result|before|after|days|transformation|review|tested|breakdown|compare)/.test(lower)) return 'prove';
  if (/(pov|funny|relatable|day in|dump|vibe|moment|chaos|night|story|walk|cafe)/.test(lower)) return 'entertain';
  return 'educate';
}

function cleanTopicPhrase(raw: string): string {
  const collapsed = raw.trim().replace(/\s+/g, ' ').replace(/[.!?]+$/, '');
  if (!collapsed) return 'your next creative project';
  return collapsed.length > 72 ? collapsed.slice(0, 72).trim() : collapsed;
}

function extractCoreKeywords(text: string): string[] {
  const words = text
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));
  return Array.from(new Set(words)).slice(0, 4);
}

function toHeadline(text: string): string {
  const base = cleanTopicPhrase(text);
  const words = base.split(' ').slice(0, 8).join(' ');
  return words.charAt(0).toUpperCase() + words.slice(1);
}

/**
 * Smart on-device Idea Nourisher:
 * Takes any rough idea, voice-dictated thought, or topic fragment and shapes it into
 * 3 A/B hooks, structured shot/slide beats, pacing/read-time estimate, caption, CTA,
 * and niche-matched hashtags—zero external API keys required.
 */
export function nourishRoughIdea(
  rawIdea: string,
  options: {
    format?: ContentFormat;
    platform?: SocialPlatformId;
    niche?: CreatorNiche;
    tone?: ScriptTone;
  } = {}
): NourishedIdeaResult {
  const cleanRaw = cleanTopicPhrase(rawIdea);
  const tone: ScriptTone = options.tone || 'punchy';
  const format: ContentFormat = options.format || 'video';
  const platform: SocialPlatformId = options.platform || 'instagram';
  const fallbackNiche: CreatorNiche = options.niche || 'creator-growth';
  const detectedNiche = inferNicheFromText(cleanRaw, fallbackNiche);
  const nicheEntry = DEFAULT_NICHE_MAP.get(detectedNiche) || NICHE_CATALOG[0];
  const pillar = inferPillarFromText(cleanRaw, tone);
  const keywords = extractCoreKeywords(cleanRaw);
  const focusLabel = keywords.length >= 2 ? keywords.slice(0, 3).join(' ') : cleanRaw;
  const title = toHeadline(cleanRaw);
  const numberMatch = cleanRaw.match(/\b([2-9]|10)\b/);
  const countNum = numberMatch ? Number(numberMatch[1]) : 3;

  const hookOptions: { formula: HookFormulaType; label: string; text: string }[] = [
    tone === 'story'
      ? {
          formula: 'curiosity',
          label: 'Story Open',
          text: `I didn't plan to learn this about ${focusLabel}—until everything clicked in one afternoon.`,
        }
      : {
          formula: 'result',
          label: 'Direct Hook',
          text: `${countNum} simple moves for ${focusLabel} that actually make a difference.`,
        },
    {
      formula: 'contrarian',
      label: 'Contrarian',
      text: `Most people overcomplicate ${focusLabel}. Here's the stripped-down version that works.`,
    },
    {
      formula: 'before-after',
      label: 'Before / After',
      text: `Here is how ${focusLabel} looked before vs. after changing one small habit.`,
    },
  ];

  const primaryHook = hookOptions[0].text;
  let scriptBeats: ScriptBeat[];

  if (format === 'carousel') {
    scriptBeats =
      tone === 'shorter'
        ? [
            { label: 'Slide 1 · Cover', spoken: primaryHook, visualCue: 'Bold 6-word headline over high-contrast hero photo.' },
            { label: 'Slide 2 · Core Shift', spoken: `Keep ${focusLabel} tight: drop clutter, highlight the one detail people notice first.`, visualCue: 'Clean split or Polaroid frame with short label.' },
            { label: 'Slide 3 · Saveable CTA', spoken: nicheEntry.ctas[0], visualCue: 'Minimal summary card with swipe arrow or handle.' },
          ]
        : [
            { label: 'Slide 1 · Cover Hook', spoken: primaryHook, visualCue: 'Large bold headline in safe center zone; 1 focal photo.' },
            { label: 'Slide 2 · Why It Matters', spoken: `Most creators miss ${focusLabel} because they start with details instead of contrast and clarity.`, visualCue: 'Before/after visual or quick comparison grid.' },
            { label: 'Slide 3 · Step 1', spoken: `Start simple: pick your strongest frame or takeaway around "${title}" first.`, visualCue: 'Number badge "01" with clean breathing room.' },
            { label: 'Slide 4 · Step 2', spoken: `Trim anything extra—one focused message beats five cramped lines on a phone screen.`, visualCue: 'Close-up crop or subtle Hald LUT grade for cohesion.' },
            { label: 'Slide 5 · Takeaway & CTA', spoken: `${nicheEntry.ctas[0]} Share which tip you'll test first.`, visualCue: 'Calm closing card matching Slide 1 palette.' },
          ];
  } else if (format === 'photo') {
    scriptBeats = [
      { label: 'Hero Frame', spoken: `Capture "${title}" with clean natural light and one unmistakable focal point.`, visualCue: '4:5 vertical frame, eye-level or 3/4 angle.' },
      { label: 'On-Image Headline', spoken: primaryHook, visualCue: 'Short pill or serif line kept clear of edges.' },
      { label: 'Caption Story', spoken: `Share the 2-sentence backstory behind ${focusLabel} so viewers feel invited into the moment.`, visualCue: 'Subtle film warmth (+10) & gentle vignette.' },
    ];
  } else {
    // Video / Reel / Short beats
    if (tone === 'shorter') {
      scriptBeats = [
        { label: '0–3s · Hook', spoken: primaryHook, visualCue: 'Start mid-action with bold centered caption.' },
        { label: '3–12s · Core Value', spoken: `Focus on ${focusLabel} first, keep each clip under 2 seconds, and show the real result right away.`, visualCue: '3 quick jump cuts matching the beat.' },
        { label: '12–15s · Loop CTA', spoken: `${nicheEntry.ctas[0]}`, visualCue: 'End frame visually loops back to opening clip.' },
      ];
    } else if (tone === 'story') {
      scriptBeats = [
        { label: '0–3s · Opening Moment', spoken: primaryHook, visualCue: 'Handheld establishing shot with ambient sound.' },
        { label: '3–10s · The Friction', spoken: `When I first tried ${focusLabel}, I kept chasing complicated setups that took hours and felt off.`, visualCue: 'Quick cutaway showing the messy first draft or setup.' },
        { label: '10–20s · The Shift', spoken: `So I stripped it back to just what mattered for "${title}"—cleaner pacing, better light, and one clear story.`, visualCue: 'Smooth transition into crisp graded footage.' },
        { label: '20–26s · Close & Loop', spoken: `Try it on your next upload. ${nicheEntry.ctas[0]}`, visualCue: 'Hold 1.5s on final hero shot with subtle text CTA.' },
      ];
    } else if (tone === 'educational') {
      scriptBeats = [
        { label: '0–3s · Problem Hook', spoken: primaryHook, visualCue: 'Direct-to-camera or B-roll with crisp title overlay.' },
        { label: '3–10s · Point 1', spoken: `First, nail the foundation of ${focusLabel} before touching extra effects or filters.`, visualCue: 'Highlight detail on screen with arrow or text callout.' },
        { label: '10–18s · Point 2', spoken: `Second, cut every pause and filler line so viewers stay locked into "${title}".`, visualCue: 'Split-screen or quick paced jump cuts.' },
        { label: '18–25s · Point 3', spoken: `Third, pair your visual with one clear takeaway they can actually try today.`, visualCue: 'On-screen checklist summarizing all 3 points.' },
        { label: '25–29s · CTA', spoken: `${nicheEntry.ctas[0]}`, visualCue: 'Clean final frame with handle inside safe zone.' },
      ];
    } else {
      // Punchy default
      scriptBeats = [
        { label: '0–3s · Scroll Stopper', spoken: primaryHook, visualCue: 'Open mid-motion; big legible headline text.' },
        { label: '3–9s · Cut the Fluff', spoken: `Here's the fast breakdown of "${title}" without wasting your time.`, visualCue: 'Zoom punch-in or fast B-roll montage.' },
        { label: '9–18s · Real Proof', spoken: `Focus on ${focusLabel} directly—watch how much cleaner the result looks immediately.`, visualCue: 'Before/after reveal synced to audio beat.' },
        { label: '18–22s · Single CTA', spoken: `${nicheEntry.ctas[0]}`, visualCue: 'Hold crisp final frame; avoid bottom UI zone.' },
      ];
    }
  }

  const spokenScriptText = scriptBeats.map((b) => b.spoken).join(' ');
  const wordCount = spokenScriptText.split(/\s+/).filter(Boolean).length;
  // Conversational short-form pacing ~150 words/min (~2.5 words/sec)
  const estimatedSeconds = Math.max(8, Math.round(wordCount / 2.5));

  const customTags = keywords
    .map((k) => `#${k.replace(/[^a-z0-9]/g, '')}`)
    .filter((t) => t.length >= 4);
  const hashtags = Array.from(new Set([...customTags, ...nicheEntry.hashtags])).slice(0, 6);
  const cta = nicheEntry.ctas[0];

  const caption =
    platform === 'x'
      ? `${primaryHook}\n\nKeep "${title.toLowerCase()}" simple—focus on one clear takeaway. ${cta}`.slice(0, 265)
      : `${primaryHook}\n\nBreaking down ${title.toLowerCase()} into something simple you can actually use:\n${scriptBeats
          .slice(1, -1)
          .map((b) => `• ${b.spoken}`)
          .join('\n')}\n\n${cta}`;

  const plan = createBlankContentItem({
    title,
    niche: detectedNiche,
    pillar,
    format,
    platform,
    stage: 'scripting',
    hook: primaryHook,
    hookFormula: hookOptions[0].formula,
    outline: scriptBeats.map((b) => `${b.label}: ${b.spoken}`),
    caption,
    hashtags,
    cta,
    scheduledDate: null,
    scheduledTime: PLATFORM_META[platform].recommendedTime,
  });

  return {
    plan,
    hookOptions,
    scriptBeats,
    wordCount,
    estimatedSeconds,
    spokenScriptText,
    tone,
    suggestedTip:
      format === 'video'
        ? `Reads in ~${estimatedSeconds}s (${wordCount} words). Trim the opening pause for stronger retention.`
        : format === 'carousel'
          ? `${scriptBeats.length}-slide flow ready. Put your punchiest 6–8 words on Slide 1.`
          : `Single-frame visual ready. Use Horizon's 4:5 crop and subtle film grade.`,
  };
}

export const STARTER_PROMPTS: { label: string; text: string; format: ContentFormat }[] = [
  {
    label: 'Golden hour photo tips',
    text: '3 quick golden hour lighting tips using just my phone camera',
    format: 'carousel',
  },
  {
    label: 'Day in my life reel',
    text: 'cozy morning coffee walk and editing desk reset reel',
    format: 'video',
  },
  {
    label: 'Before & after grade',
    text: 'showing how one subtle film LUT transforms a flat clip',
    format: 'video',
  },
  {
    label: 'My editing workflow',
    text: 'how I plan and batch edit a whole week of posts in 2 hours',
    format: 'carousel',
  },
];
