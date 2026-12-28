import {
  ContentChecklist,
  ContentFormat,
  ContentPillar,
  ContentPlanItem,
  CreatorNiche,
  HookFormulaType,
  PLATFORM_META,
  SocialPlatformId,
} from '../types/workflow';

export interface NicheCatalogEntry {
  id: CreatorNiche;
  label: string;
  description: string;
  hashtags: string[];
  topicsByPillar: Record<ContentPillar, string[]>;
  ctas: string[];
}

export const HOOK_FORMULAS: Record<
  HookFormulaType,
  { id: HookFormulaType; label: string; build: (topic: string, nicheLabel: string) => string }
> = {
  contrarian: {
    id: 'contrarian',
    label: 'Contrarian',
    build: (topic) => `Stop doing this wrong with ${topic.toLowerCase()} — try this instead.`,
  },
  curiosity: {
    id: 'curiosity',
    label: 'Curiosity Gap',
    build: (topic) => `I changed one thing about ${topic.toLowerCase()} and didn't expect this result.`,
  },
  result: {
    id: 'result',
    label: 'Specific Result',
    build: (topic) => `3 simple fixes for ${topic.toLowerCase()} you can apply in under 5 minutes.`,
  },
  callout: {
    id: 'callout',
    label: 'Call-Out',
    build: (topic, nicheLabel) =>
      `If you're into ${nicheLabel.toLowerCase()} and still guessing ${topic.toLowerCase()}, save this.`,
  },
  'before-after': {
    id: 'before-after',
    label: 'Before / After',
    build: (topic) => `Before vs. after upgrading my ${topic.toLowerCase()} workflow.`,
  },
};

export const NICHE_CATALOG: NicheCatalogEntry[] = [
  {
    id: 'creator-growth',
    label: 'Creator Growth',
    description: 'Hooks, editing rhythm, posting consistency & monetization',
    hashtags: ['#contentcreator', '#creatorlife', '#socialmediatips', '#reelsstrategy', '#carouseldesign', '#buildinpublic'],
    topicsByPillar: {
      educate: ['3-second hook formula', 'seamless carousel pacing', 'batch-editing workflow', 'caption spacing for saves'],
      entertain: ['my camera roll vs final post', 'things creators say at 2 AM', 'when the edit takes 4 hours', 'editing on 2% battery'],
      prove: ['how 1 week of batching changed my reach', 'my real editing stack Breakdown', 'before & after color grading', '30-day posting streak review'],
      convert: ['unpopular opinion on posting daily', 'why chasing trends kills trust', 'stop waiting for perfect gear', 'pick 1 pillar before filming'],
    },
    ctas: ['Save this for your next batch day.', 'Comment "PLAN" and I will share my weekly rhythm.', 'Send this to a creator friend who needs it.'],
  },
  {
    id: 'lifestyle',
    label: 'Lifestyle & Aesthetic',
    description: 'Daily routines, cozy dumps, reset rituals & intentional living',
    hashtags: ['#dailyreset', '#aestheticlife', '#sundayreset', '#photodump', '#slowliving', '#minimalaesthetic'],
    topicsByPillar: {
      educate: ['10-minute evening reset', 'phone desk declutter', 'morning sunlight checklist', 'curating a cozy photo dump'],
      entertain: ['POV: romanticizing a boring Tuesday', 'little moments that saved my week', 'weekend plans vs reality', 'my unfiltered camera roll'],
      prove: ['30 days without morning scrolling', 'how planning Sundays saved 5 hours', 'habits that actually stuck', 'monthly favorites recap'],
      convert: ['you do not need a new aesthetic', 'quiet consistency beats hustle culture', 'romanticize what you already own', 'why I stopped over-scheduling'],
    },
    ctas: ['Save this checklist for Sunday.', 'Which slide feels most like your week?', 'Follow along for slow, practical resets.'],
  },
  {
    id: 'tech-ai',
    label: 'Tech & AI',
    description: 'Apps, shortcuts, AI workflows, desk setups & gadget reviews',
    hashtags: ['#techtools', '#aiworkflow', '#productivityapps', '#macsetup', '#digitallife', '#shortcuts'],
    topicsByPillar: {
      educate: ['hidden phone shortcuts', 'automating repetitive tasks', 'clean file backup routine', 'faster mobile editing tricks'],
      entertain: ['my browser tab count confession', 'explaining my setup to family', 'apps I downloaded & forgot', 'expectation vs real AI output'],
      prove: ['tools I actually use daily', 'my minimalist creator desk tour', 'one workflow saving 3 hours weekly', 'speed test: native vs web edits'],
      convert: ['most productivity apps are distractions', 'local-first beats cloud subscriptions', 'you only need 3 core tools', 'stop switching notes apps every week'],
    },
    ctas: ['Bookmark this so you can try it tonight.', 'Drop the one app you cannot live without.', 'Share with someone drowning in tabs.'],
  },
  {
    id: 'photography-film',
    label: 'Photo & Film',
    description: 'Color grading, LUTs, framing, lighting & mobile cinematography',
    hashtags: ['#colorgrading', '#mobilephotography', '#filmlook', '#cinematicreels', '#35mmvibes', '#compositiontips'],
    topicsByPillar: {
      educate: ['golden hour exposure trick', '3 framing rules for vertical video', 'how to use film LUTs subtly', 'matching skin tones in editing'],
      entertain: ['Raw photo vs graded reveal', 'trust the process behind the lens', 'when lighting hits unexpectedly', 'shooting with one hand on a walk'],
      prove: ['same clip, 3 film grades', 'phone shot looking like cinema', 'my go-to portrait settings', 'breaking down a viral frame'],
      convert: ['gear matters less than light', 'stop cranking saturation to 100', 'grain should feel felt, not seen', 'shoot for the edit first'],
    },
    ctas: ['Which grade is your favorite: 1, 2, or 3?', 'Save this lighting cheat sheet.', 'Follow for weekly framing & grade breakdowns.'],
  },
  {
    id: 'fitness',
    label: 'Fitness & Wellness',
    description: 'Workouts, mobility, nutrition habits & sustainable consistency',
    hashtags: ['#fitnessroutine', '#gymtips', '#mobilityflow', '#healthyhabits', '#consistencyiskey', '#wellnesstips'],
    topicsByPillar: {
      educate: ['10-minute desk mobility flow', 'simple high-protein breakfast', 'progressive overload explained', 'proper warm-up checklist'],
      entertain: ['me on day 1 vs day 90', 'leg day stairs reality', 'gym playlist energy shift', 'rest day guilt vs recovery'],
      prove: ['what changed after 6 months walking', 'realistic weekly workout split', 'my meal prep in 40 minutes', 'tracking strength without obsession'],
      convert: ['stop doing endless ab circuits', 'consistency beats perfect programs', 'sleep is your biggest supplement', 'skip the crash diet this month'],
    },
    ctas: ['Save this for your next workout.', 'Tag your training partner.', 'Tell me your goal for the next 30 days.'],
  },
  {
    id: 'travel',
    label: 'Travel & Places',
    description: 'Itineraries, hidden gems, packing lists & travel storytelling',
    hashtags: ['#traveldiary', '#hiddenplaces', '#itineraryideas', '#packingtips', '#solotravel', '#weekendgetaway'],
    topicsByPillar: {
      educate: ['carry-on packing matrix', 'how I plan a 3-day city trip', 'capturing travel clips fast', 'avoiding tourist traps'],
      entertain: ['airport coffee at 5 AM POV', 'travel photos my friends missed', 'what I planned vs what happened', 'post-trip camera roll dump'],
      prove: ['48 hours guide under budget', 'my favorite quiet sunrise spot', 'trip reel breakdown shot-by-shot', 'best cafes I actually revisited'],
      convert: ['stop rushing 5 countries in 7 days', 'slow travel makes better memories', 'leave one day completely unbooked', 'pack half of what you laid out'],
    },
    ctas: ['Save this for your next getaway.', 'Where are you heading next?', 'Send this to your travel buddy.'],
  },
  {
    id: 'fashion-beauty',
    label: 'Fashion & Beauty',
    description: 'Outfits, capsule wardrobes, styling formulas & skincare routines',
    hashtags: ['#ootdinspo', '#capsulewardrobe', '#styletips', '#skincareroutine', '#grwm', '#minimalstyle'],
    topicsByPillar: {
      educate: ['3-color outfit formula', 'styling one jacket 4 ways', 'simple AM/PM skincare order', 'flatlay photo styling tips'],
      entertain: ['getting ready in 5 minutes', 'closet I wear 80% of the time', 'outfit transitions in real life', 'texture shots that feel like silk'],
      prove: ['cost-per-wear wardrobe audit', 'before/after layering tweak', 'essentials worth repeating', 'my everyday glow routine'],
      convert: ['you do not need micro-trends', 'fit beats price tag every time', 'shop your own closet first', 'keep skincare boring and consistent'],
    },
    ctas: ['Save outfit #2 for the weekend.', 'Which look would you wear?', 'Comment your staple piece.'],
  },
  {
    id: 'food',
    label: 'Food & Coffee',
    description: 'Quick recipes, cafe reviews, iced matcha & moody food shots',
    hashtags: ['#foodreels', '#quickrecipe', '#matchamoment', '#cafehopping', '#homecooking', '#aestheticfood'],
    topicsByPillar: {
      educate: ['15-minute weeknight bowl', 'iced coffee ratio cheat sheet', 'overhead food lighting trick', 'grocery prep for busy creators'],
      entertain: ['making coffee before talking', 'ASMR pour & crunch cut', 'rating local spots honestly', 'midnight snack cinematic edit'],
      prove: ['3 ingredients that taste gourmet', 'my most-remade lunch carousel', 'home cafe setup under budget', 'taste test vs takeout'],
      convert: ['stop skipping seasoning in layers', 'good salt fixes half the recipe', 'simple plating beats fancy tools', 'cook once, remix twice'],
    },
    ctas: ['Save this recipe before dinner.', 'Tag someone who owes you coffee.', 'Rate this combo 1–10.'],
  },
  {
    id: 'finance',
    label: 'Finance & Business',
    description: 'Money systems, creator income, budgeting & smart career moves',
    hashtags: ['#personalfinance', '#moneyhabits', '#solopreneur', '#freelancetips', '#budgeting', '#smallbusiness'],
    topicsByPillar: {
      educate: ['simple 50/30/20 reset', 'invoice checklist for freelancers', 'tracking creator expenses', 'negotiating your first brand deal'],
      entertain: ['checking my subscriptions live', 'freelance client email translations', 'me pretending to love spreadsheets', 'treat-yourself math'],
      prove: ['how I priced my work cleanly', 'monthly money review template', 'expenses I cut without pain', 'building a 3-month runway'],
      convert: ['revenue is vanity, margin pays rent', 'stop discounting before asked', 'automate savings on payday', 'boring systems build freedom'],
    },
    ctas: ['Save this framework for payday.', 'Bookmark before your next pitch.', 'Follow for practical, jargon-free money systems.'],
  },
  {
    id: 'couples',
    label: 'Couples & Memories',
    description: 'Date nights, candid photo dumps, anniversary reels & gift ideas',
    hashtags: ['#couplegoals', '#datenightideas', '#corememories', '#ourstory', '#photodump', '#together'],
    topicsByPillar: {
      educate: ['low-budget date night checklist', 'candid couple photo poses', 'making an anniversary carousel', 'turning old clips into a reel'],
      entertain: ['POV: camera roll full of us', 'texts that live rent-free', 'guessing each other’s order', 'golden hour walk bloopers'],
      prove: ['365 days in 10 slides', 'our favorite comfort cafe date', 'simple gift that meant the most', 'how we plan monthly dates'],
      convert: ['presence beats fancy reservations', 'take more unposed photos together', 'write the note before the gift', 'ordinary days are the real highlights'],
    },
    ctas: ['Save this for your next date night.', 'Send this to your favorite person.', 'Which slide is your favorite memory?'],
  },
];

export const DEFAULT_NICHE_MAP = new Map<CreatorNiche, NicheCatalogEntry>(
  NICHE_CATALOG.map((entry) => [entry.id, entry])
);

const DEFAULT_CHECKLIST: ContentChecklist = {
  hookReady: false,
  mediaEdited: false,
  safeZoneChecked: false,
  captionCopied: false,
};

const HOOK_ORDER: HookFormulaType[] = ['result', 'curiosity', 'contrarian', 'callout', 'before-after'];
const PILLAR_ORDER: ContentPillar[] = ['educate', 'prove', 'entertain', 'convert'];
const FORMAT_BY_PILLAR: Record<ContentPillar, ContentFormat> = {
  educate: 'carousel',
  prove: 'carousel',
  entertain: 'video',
  convert: 'video',
};

function makeWorkflowId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
}

function buildOutline(topic: string, format: ContentFormat, pillar: ContentPillar): string[] {
  if (format === 'carousel') {
    return [
      `Slide 1 (Cover): Bold hook on "${topic}" — clean visual, max 8 words.`,
      pillar === 'educate'
        ? `Slides 2–4: Break down 3 actionable steps with one short tip per slide.`
        : `Slides 2–4: Show real examples, screenshots, or before/after contrast.`,
      `Slide 5 (Close): One crisp takeaway + CTA encouraging saves or shares.`,
    ];
  }
  if (format === 'video') {
    return [
      `0–3s (Hook): Open mid-motion with bold on-screen text about "${topic}".`,
      pillar === 'entertain'
        ? `3–15s (Body): Quick jump cuts keeping every shot under 2.5 seconds.`
        : `3–20s (Body): Walk through 2–3 tight points; cut pauses & filler.`,
      `Last 3s (Loop / CTA): Tie back to the opening frame or drop a single CTA.`,
    ];
  }
  return [
    `Hero visual: Clean focal shot capturing "${topic}" with natural contrast.`,
    `Subtle text note: 1 short headline line placed inside the center safe zone.`,
    `Caption story: Expand the context in 2–3 punchy sentences + 1 question.`,
  ];
}

function buildCaption(hook: string, topic: string, cta: string, platform: SocialPlatformId): string {
  if (platform === 'x') {
    const compact = `${hook}\n\nKeep it simple: focus on ${topic.toLowerCase()}. ${cta}`;
    return compact.slice(0, 265);
  }
  return `${hook}\n\nHere's why ${topic.toLowerCase()} works so well when you keep it simple:\n• Start with one clear focus\n• Cut everything that distracts\n• Ship it consistently\n\n${cta}`;
}

export function generateHookVariations(
  title: string,
  niche: CreatorNiche
): { formula: HookFormulaType; label: string; text: string }[] {
  const entry = DEFAULT_NICHE_MAP.get(niche) || NICHE_CATALOG[0];
  const topic = title.trim() || 'your next post';
  return HOOK_ORDER.map((formula) => ({
    formula,
    label: HOOK_FORMULAS[formula].label,
    text: HOOK_FORMULAS[formula].build(topic, entry.label),
  }));
}

export function createBlankContentItem(overrides: Partial<ContentPlanItem> = {}): ContentPlanItem {
  const now = Date.now();
  const niche = overrides.niche || 'creator-growth';
  const entry = DEFAULT_NICHE_MAP.get(niche) || NICHE_CATALOG[0];
  const platform = overrides.platform || 'instagram';
  return {
    id: overrides.id || makeWorkflowId('idea'),
    title: overrides.title || '',
    niche,
    pillar: overrides.pillar || 'educate',
    format: overrides.format || 'carousel',
    platform,
    stage: overrides.stage || (overrides.scheduledDate ? 'scheduled' : 'idea'),
    hook: overrides.hook || '',
    hookFormula: overrides.hookFormula,
    outline: overrides.outline || [],
    caption: overrides.caption || '',
    hashtags: overrides.hashtags || entry.hashtags.slice(0, 5),
    cta: overrides.cta || entry.ctas[0],
    scheduledDate: overrides.scheduledDate ?? null,
    scheduledTime: overrides.scheduledTime ?? (overrides.scheduledDate ? PLATFORM_META[platform].recommendedTime : null),
    linkedProjectId: overrides.linkedProjectId,
    linkedProjectKind: overrides.linkedProjectKind,
    linkedProjectTitle: overrides.linkedProjectTitle,
    checklist: overrides.checklist || { ...DEFAULT_CHECKLIST },
    createdAt: overrides.createdAt || now,
    updatedAt: overrides.updatedAt || now,
    publishedAt: overrides.publishedAt,
  };
}

/**
 * Generates fresh niche-tailored creator idea cards without needing any external AI API key.
 */
export function generateIdeaDeck(
  niches: CreatorNiche[],
  options: {
    count?: number;
    seed?: number;
    pillarFilter?: ContentPillar | 'all';
    formatFilter?: ContentFormat | 'all';
    platform?: SocialPlatformId;
  } = {}
): ContentPlanItem[] {
  const activeNiches = niches.length > 0 ? niches : (['creator-growth', 'lifestyle'] as CreatorNiche[]);
  const count = Math.max(1, Math.min(12, options.count ?? 6));
  const seed = options.seed ?? 0;
  const platform = options.platform || 'instagram';
  const results: ContentPlanItem[] = [];
  const usedTitles = new Set<string>();
  const now = Date.now();

  let cursor = seed;
  let attempts = 0;
  while (results.length < count && attempts < count * 8) {
    attempts += 1;
    const nicheId = activeNiches[(cursor + attempts - 1) % activeNiches.length];
    const entry = DEFAULT_NICHE_MAP.get(nicheId) || NICHE_CATALOG[0];
    const pillar =
      options.pillarFilter && options.pillarFilter !== 'all'
        ? options.pillarFilter
        : PILLAR_ORDER[(cursor + attempts) % PILLAR_ORDER.length];
    const topics = entry.topicsByPillar[pillar];
    const topic = topics[(cursor + Math.floor(attempts / activeNiches.length)) % topics.length];
    const key = `${nicheId}:${topic}`;
    if (usedTitles.has(key)) {
      cursor += 1;
      continue;
    }
    usedTitles.add(key);

    const format =
      options.formatFilter && options.formatFilter !== 'all'
        ? options.formatFilter
        : FORMAT_BY_PILLAR[pillar];
    const formula = HOOK_ORDER[(cursor + results.length) % HOOK_ORDER.length];
    const hook = HOOK_FORMULAS[formula].build(topic, entry.label);
    const cta = entry.ctas[(cursor + results.length) % entry.ctas.length];
    const title = topic.charAt(0).toUpperCase() + topic.slice(1);

    results.push({
      id: `gen-${nicheId}-${pillar}-${now.toString(36)}-${results.length}`,
      title,
      niche: entry.id,
      pillar,
      format,
      platform,
      stage: 'idea',
      hook,
      hookFormula: formula,
      outline: buildOutline(title, format, pillar),
      caption: buildCaption(hook, title, cta, platform),
      hashtags: entry.hashtags.slice(0, 5),
      cta,
      scheduledDate: null,
      scheduledTime: null,
      checklist: { ...DEFAULT_CHECKLIST },
      createdAt: now,
      updatedAt: now,
    });
    cursor += 1;
  }

  return results;
}

/**
 * Computes YYYY-MM-DD slots for a given month obeying a balanced weekly rhythm
 * (e.g., 3/4/5/7 posts per week), skipping dates already occupied if passed.
 */
export function generateMonthPlanTemplate(
  niches: CreatorNiche[],
  year: number,
  monthZeroIndexed: number,
  options: {
    postsPerWeek?: 3 | 4 | 5 | 7;
    platforms?: SocialPlatformId[];
    existingDates?: Set<string>;
    startDay?: number;
  } = {}
): ContentPlanItem[] {
  const postsPerWeek = options.postsPerWeek ?? 4;
  const platforms: SocialPlatformId[] =
    options.platforms && options.platforms.length > 0 ? options.platforms : ['instagram'];
  const existingDates = options.existingDates ?? new Set<string>();
  const activeNiches = niches.length > 0 ? niches : (['creator-growth', 'lifestyle'] as CreatorNiche[]);

  // JS getDay(): 0 Sun, 1 Mon ... 6 Sat
  const activeWeekdays =
    postsPerWeek === 7
      ? [0, 1, 2, 3, 4, 5, 6]
      : postsPerWeek === 5
        ? [1, 2, 3, 4, 5]
        : postsPerWeek === 3
          ? [1, 3, 5]
          : [1, 2, 4, 6]; // balanced 4x/week

  const daysInMonth = new Date(year, monthZeroIndexed + 1, 0).getDate();
  const startDay = Math.max(1, Math.min(daysInMonth, options.startDay ?? 1));
  const items: ContentPlanItem[] = [];
  const now = Date.now();
  let slotIdx = 0;

  for (let day = startDay; day <= daysInMonth; day += 1) {
    const dt = new Date(year, monthZeroIndexed, day);
    if (!activeWeekdays.includes(dt.getDay())) continue;
    const dateIso = `${year}-${String(monthZeroIndexed + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    if (existingDates.has(dateIso)) continue;

    const nicheId = activeNiches[slotIdx % activeNiches.length];
    const entry = DEFAULT_NICHE_MAP.get(nicheId) || NICHE_CATALOG[0];
    const pillar = PILLAR_ORDER[slotIdx % PILLAR_ORDER.length];
    const topics = entry.topicsByPillar[pillar];
    const topic = topics[Math.floor(slotIdx / activeNiches.length) % topics.length];
    const platform = platforms[slotIdx % platforms.length];
    const format: ContentFormat =
      platform === 'tiktok' || platform === 'youtube' ? 'video' : FORMAT_BY_PILLAR[pillar];
    const formula = HOOK_ORDER[slotIdx % HOOK_ORDER.length];
    const title = topic.charAt(0).toUpperCase() + topic.slice(1);
    const hook = HOOK_FORMULAS[formula].build(topic, entry.label);
    const cta = entry.ctas[slotIdx % entry.ctas.length];

    items.push({
      id: makeWorkflowId(`plan${slotIdx}`),
      title,
      niche: entry.id,
      pillar,
      format,
      platform,
      stage: 'scheduled',
      hook,
      hookFormula: formula,
      outline: buildOutline(title, format, pillar),
      caption: buildCaption(hook, title, cta, platform),
      hashtags: entry.hashtags.slice(0, 5),
      cta,
      scheduledDate: dateIso,
      scheduledTime: PLATFORM_META[platform].recommendedTime,
      checklist: { ...DEFAULT_CHECKLIST },
      createdAt: now + slotIdx,
      updatedAt: now + slotIdx,
    });
    slotIdx += 1;
  }

  return items;
}
