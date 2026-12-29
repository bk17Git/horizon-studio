import {
  ContentFormat,
  ContentPlanItem,
  PLATFORM_META,
  ScriptBlock,
  ScriptBlockType,
  ScriptCalloutTone,
} from '../types/workflow';

export const SCRIPT_EMOJI_PICKS = ['🎬', '🎙️', '⚡', '✨', '📸', '📝', '🔥', '💡', '🎯', '🚀', '☕', '💼'];

export const DEFAULT_SCRIPT_WPM = 150;

export const DURATION_PRESETS: { label: string; seconds: number }[] = [
  { label: '30s', seconds: 30 },
  { label: '45s', seconds: 45 },
  { label: '60s', seconds: 60 },
  { label: '90s', seconds: 90 },
  { label: '3m', seconds: 180 },
  { label: '8m', seconds: 480 },
  { label: '10m', seconds: 600 },
];

export interface SlashCommandDef {
  id: string;
  type: ScriptBlockType;
  tone?: ScriptCalloutTone;
  label: string;
  description: string;
  keywords: string[];
  badge: string;
}

export const SLASH_COMMANDS: SlashCommandDef[] = [
  {
    id: 'spoken',
    type: 'spoken',
    label: 'Spoken Line (A-Roll)',
    description: 'Dialogue counted in speaking-time & teleprompter',
    keywords: ['spoken', 'text', 'paragraph', 'voiceover', 'aroll', 'dialogue', 'line'],
    badge: 'A',
  },
  {
    id: 'heading',
    type: 'heading',
    label: 'Section Heading',
    description: 'Beat or chapter marker (Hook, Body, CTA)',
    keywords: ['heading', 'h1', 'h2', 'section', 'title', 'chapter', 'beat'],
    badge: 'H',
  },
  {
    id: 'hook-callout',
    type: 'callout',
    tone: 'hook',
    label: 'Hook Callout',
    description: 'Highlight the opening 3-second scroll-stopper',
    keywords: ['hook', 'callout', 'intro', 'opening', 'scroll'],
    badge: '⚡',
  },
  {
    id: 'info-callout',
    type: 'callout',
    tone: 'info',
    label: 'Director Note',
    description: 'Pacing, tone, music, or retention cue box',
    keywords: ['note', 'callout', 'info', 'director', 'music', 'sfx', 'tip'],
    badge: '💡',
  },
  {
    id: 'sponsor-callout',
    type: 'callout',
    tone: 'sponsor',
    label: 'Sponsor Read',
    description: 'Track brand-deal talking points & disclosure',
    keywords: ['sponsor', 'brand', 'ad', 'deal', 'promo', 'callout'],
    badge: '💼',
  },
  {
    id: 'warning-callout',
    type: 'callout',
    tone: 'warning',
    label: 'Retention Warning',
    description: 'Flag drop-off risk or must-include visual proof',
    keywords: ['warning', 'alert', 'retention', 'important', 'callout'],
    badge: '⚠️',
  },
  {
    id: 'toggle',
    type: 'toggle',
    label: 'Toggle Block',
    description: 'Collapse research, alt hooks, or draft cuts',
    keywords: ['toggle', 'collapse', 'research', 'dropdown', 'hide', 'alt', 'notes'],
    badge: '▸',
  },
  {
    id: 'todo',
    type: 'todo',
    label: 'Shot / Prep To-Do',
    description: 'Checkable filming or editing task',
    keywords: ['todo', 'task', 'check', 'checkbox', 'shot', 'list', 'prep'],
    badge: '☐',
  },
  {
    id: 'divider',
    type: 'divider',
    label: 'Scene Divider',
    description: 'Visual separator between script segments',
    keywords: ['divider', 'line', 'break', 'scene', 'hr'],
    badge: '—',
  },
];

let blockSeq = 0;

export function createScriptBlock(
  type: ScriptBlockType,
  overrides: Partial<Omit<ScriptBlock, 'id' | 'type'>> = {}
): ScriptBlock {
  blockSeq = (blockSeq + 1) % 100000;
  return {
    id: `blk-${Date.now().toString(36)}-${blockSeq.toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
    type,
    text: overrides.text ?? '',
    broll: overrides.broll,
    details: overrides.details,
    tone: overrides.tone ?? (type === 'callout' ? 'info' : undefined),
    checked: overrides.checked ?? (type === 'todo' ? false : undefined),
    open: overrides.open ?? (type === 'toggle' ? true : undefined),
  };
}

export interface ScriptTemplateDef {
  id: string;
  name: string;
  badge: string;
  emoji: string;
  description: string;
  recommendedFormat: ContentFormat;
  targetSeconds: number;
  buildBlocks: () => ScriptBlock[];
}

export const SCRIPT_TEMPLATES: ScriptTemplateDef[] = [
  {
    id: 'viral-reel',
    name: 'Viral Reel / Short',
    badge: '45s Short-Form',
    emoji: '⚡',
    description: 'Hook → Tension → 3 fast value beats → seamless Loop CTA.',
    recommendedFormat: 'video',
    targetSeconds: 45,
    buildBlocks: () => [
      createScriptBlock('heading', { text: '0–3s · The Hook' }),
      createScriptBlock('callout', {
        tone: 'hook',
        text: 'Stop doing [common mistake]—here is the 3-step shortcut that actually works.',
        broll: 'Mid-motion close-up. Bold 5-word headline in safe center zone.',
      }),
      createScriptBlock('toggle', {
        open: false,
        text: 'Alternate Hooks (A/B Test)',
        details: '• Contrarian: Everyone tells you to [X], do this instead.\n• Proof: I tested this for 7 days and here is what happened.',
      }),
      createScriptBlock('heading', { text: '3–12s · Open Loop & Context' }),
      createScriptBlock('spoken', {
        text: 'I wasted hours tweaking the wrong things until I noticed one simple pattern.',
        broll: 'Quick cutaway of messy before draft or screen recording (1.5s cuts).',
      }),
      createScriptBlock('heading', { text: '12–36s · The 3 Beats' }),
      createScriptBlock('spoken', {
        text: 'First, nail the framing and light before adding any effects or transitions.',
        broll: 'Split-screen: raw clip vs clean graded clip.',
      }),
      createScriptBlock('spoken', {
        text: 'Second, cut every pause and filler word so the pacing never drags.',
        broll: 'Timeline zoom showing tightened cuts + subtle whoosh SFX.',
      }),
      createScriptBlock('spoken', {
        text: 'Third, show the visual proof right as you say the payoff.',
        broll: 'Hero result frame held 2 seconds with callout arrow.',
      }),
      createScriptBlock('heading', { text: '36–45s · Loop CTA' }),
      createScriptBlock('spoken', {
        text: 'Save this for your next edit and tell me which step helped most.',
        broll: 'Clean end frame matching opening shot for seamless replay.',
      }),
      createScriptBlock('divider'),
      createScriptBlock('todo', { text: 'Check 9:16 safe zones before exporting', checked: false }),
      createScriptBlock('todo', { text: 'Film 3 B-roll pickup clips on phone', checked: false }),
    ],
  },
  {
    id: 'youtube-essay',
    name: 'YouTube Deep Dive',
    badge: '8–10m Long-Form',
    emoji: '🎬',
    description: 'Cold open, promise, sponsor callout, 3 chapters & outro.',
    recommendedFormat: 'video',
    targetSeconds: 480,
    buildBlocks: () => [
      createScriptBlock('heading', { text: 'Cold Open (0:00–0:30)' }),
      createScriptBlock('callout', {
        tone: 'hook',
        text: 'By the end of this video, you will know exactly how to [big promise]—without [main frustration].',
        broll: 'Fast 3-shot teaser montage of the final result.',
      }),
      createScriptBlock('spoken', {
        text: 'Most tutorials skip the messy middle. Today we are going through the real setup step by step.',
        broll: 'A-roll talking head, slow punch-in (100% → 108%).',
      }),
      createScriptBlock('toggle', {
        open: false,
        text: 'Research & Reference Links',
        details: '• Key stat or quote source\n• Competitor video angle to beat\n• Thumbnail title ideas (3 variants)',
      }),
      createScriptBlock('divider'),
      createScriptBlock('heading', { text: 'Chapter 1 · The Real Problem' }),
      createScriptBlock('spoken', {
        text: 'Here is why most approaches stall right after the first week.',
        broll: 'Minimal animated diagram or whiteboard note overlay.',
      }),
      createScriptBlock('callout', {
        tone: 'sponsor',
        text: 'Sponsor integration: organic transition → problem → quick demo → pinned link & code.',
        broll: 'Screen capture or product beauty shots; add disclosure tag.',
      }),
      createScriptBlock('heading', { text: 'Chapter 2 · The Framework' }),
      createScriptBlock('spoken', {
        text: 'Break the process into three repeatable blocks: capture, structure, and polish.',
        broll: 'On-screen chapter card + clean lower third.',
      }),
      createScriptBlock('heading', { text: 'Chapter 3 · Live Walkthrough & Outro' }),
      createScriptBlock('spoken', {
        text: 'If this saved you time, watch this next breakdown where we apply it from scratch.',
        broll: 'End screen card pointing to next video.',
      }),
      createScriptBlock('todo', { text: 'Draft 3 clickable title + thumbnail pairings', checked: false }),
      createScriptBlock('todo', { text: 'Record dedicated A-roll audio check (10s)', checked: false }),
    ],
  },
  {
    id: 'story-vlog',
    name: 'Storytime / Mini-Vlog',
    badge: '60s Narrative',
    emoji: '☕',
    description: 'In-the-moment hook, friction, turning point & takeaway.',
    recommendedFormat: 'video',
    targetSeconds: 60,
    buildBlocks: () => [
      createScriptBlock('heading', { text: 'Opening Scene' }),
      createScriptBlock('callout', {
        tone: 'hook',
        text: 'I did not expect [simple plan] to turn into the best reset of my week.',
        broll: 'Ambient handheld shot with natural morning audio (3s).',
      }),
      createScriptBlock('spoken', {
        text: 'Normally I rush straight into my desk and chase notifications all morning.',
        broll: 'Over-the-shoulder shot closing laptop or stepping outside.',
      }),
      createScriptBlock('heading', { text: 'The Turning Point' }),
      createScriptBlock('spoken', {
        text: 'So I left the phone in airplane mode, grabbed a coffee, and wrote one messy page instead.',
        broll: 'Close-up steam, notebook page, walking feet, golden light.',
      }),
      createScriptBlock('callout', {
        tone: 'info',
        text: 'Sound cue: dip music volume slightly right before the takeaway line for intimacy.',
        broll: 'Warm film LUT (+15% warmth) + subtle ambient café room tone.',
      }),
      createScriptBlock('heading', { text: 'Closing Lesson' }),
      createScriptBlock('spoken', {
        text: 'Sometimes the fastest way to make better work is slowing down the first 20 minutes.',
        broll: 'Wide hero shot fading softly to end card.',
      }),
    ],
  },
  {
    id: 'tutorial-breakdown',
    name: 'Tutorial / Breakdown',
    badge: '90s How-To',
    emoji: '🎯',
    description: 'Result first, tools needed, numbered steps & pitfall callout.',
    recommendedFormat: 'video',
    targetSeconds: 90,
    buildBlocks: () => [
      createScriptBlock('heading', { text: 'Show The Final Result First' }),
      createScriptBlock('callout', {
        tone: 'hook',
        text: 'Here is how to get [exact result] in under 2 minutes—even if you are starting from zero.',
        broll: 'Before/After slider or finished export full screen.',
      }),
      createScriptBlock('spoken', {
        text: 'You only need two things ready before we start.',
        broll: 'Numbered checklist graphic in top-center safe area.',
      }),
      createScriptBlock('heading', { text: 'Step-by-Step' }),
      createScriptBlock('spoken', {
        text: 'Step one: import your base clip and lock your aspect ratio first.',
        broll: 'Screen recording zoomed 130% onto button click.',
      }),
      createScriptBlock('spoken', {
        text: 'Step two: apply one subtle grade and balance exposure before touching saturation.',
        broll: 'Slider drag showing gentle shift.',
      }),
      createScriptBlock('callout', {
        tone: 'warning',
        text: 'Common mistake: do not crank sharpness or contrast past 20%—it looks harsh on mobile feeds.',
        broll: 'Red X on over-edited clip vs green check on clean clip.',
      }),
      createScriptBlock('spoken', {
        text: 'Save this guide so you have the exact numbers next time you edit.',
        broll: 'Recap card showing all settings for 2.5s.',
      }),
    ],
  },
  {
    id: 'brand-deal',
    name: 'Brand Deal / Sponsor Script',
    badge: 'Integrated Ad',
    emoji: '💼',
    description: 'Natural segue, pain point, authentic demo & trackable CTA.',
    recommendedFormat: 'video',
    targetSeconds: 60,
    buildBlocks: () => [
      createScriptBlock('heading', { text: 'Organic Bridge' }),
      createScriptBlock('callout', {
        tone: 'sponsor',
        text: 'Deliverable notes: include disclosure, exact product name, and trackable URL in caption.',
        broll: 'Confirm brand guidelines & pronunciation before filming.',
      }),
      createScriptBlock('spoken', {
        text: 'Which brings me straight to the tool I have actually been using to solve this all month.',
        broll: 'Seamless match-cut from main video straight to product.',
      }),
      createScriptBlock('spoken', {
        text: 'Normally [pain point] takes way too many tabs—here I handle it in one clean step.',
        broll: 'Clean real-world usage shot (avoid overly staged stock look).',
      }),
      createScriptBlock('spoken', {
        text: 'Tap the link in my description and use code [CODE] if you want to test it out.',
        broll: 'On-screen code badge + subtle lower-third URL.',
      }),
      createScriptBlock('todo', { text: 'Send draft script to brand contact for approval', checked: false }),
      createScriptBlock('todo', { text: 'Double-check #ad / paid partnership toggle', checked: false }),
    ],
  },
  {
    id: 'blank',
    name: 'Blank Script Canvas',
    badge: 'Freeform',
    emoji: '📝',
    description: 'Start clean with two-column A/B layout & "/" slash commands.',
    recommendedFormat: 'video',
    targetSeconds: 60,
    buildBlocks: () => [
      createScriptBlock('callout', {
        tone: 'hook',
        text: '',
        broll: '',
      }),
      createScriptBlock('spoken', {
        text: '',
        broll: '',
      }),
    ],
  },
];

export interface ScriptMetrics {
  spokenWords: number;
  totalWords: number;
  estimatedSeconds: number;
  formattedDuration: string;
  brollCueCount: number;
  blockCount: number;
  todoDone: number;
  todoTotal: number;
  pacingStatus: 'under' | 'sweet' | 'over';
  progressPct: number;
}

export function formatSecondsCompact(totalSeconds: number): string {
  const safe = Math.max(0, Math.round(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

function countWords(text: string | undefined): number {
  if (!text) return 0;
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).filter(Boolean).length;
}

/**
 * Computes speaking-time metrics accurately by counting only spoken A-roll lines
 * (and `hook` callouts), excluding B-roll cues, headings, toggles, and checklists.
 */
export function computeScriptMetrics(
  blocks: ScriptBlock[],
  wpm: number = DEFAULT_SCRIPT_WPM,
  targetSeconds?: number
): ScriptMetrics {
  const clampedWpm = Math.min(240, Math.max(90, Number.isFinite(wpm) ? wpm : DEFAULT_SCRIPT_WPM));
  let spokenWords = 0;
  let totalWords = 0;
  let brollCueCount = 0;
  let todoDone = 0;
  let todoTotal = 0;

  for (const b of blocks) {
    const primaryCount = countWords(b.text);
    const detailCount = countWords(b.details);
    const brollCount = countWords(b.broll);
    totalWords += primaryCount + detailCount + brollCount;

    if (b.type === 'spoken' || (b.type === 'callout' && b.tone === 'hook')) {
      spokenWords += primaryCount;
    }
    if (brollCount > 0) brollCueCount += 1;
    if (b.type === 'todo') {
      todoTotal += 1;
      if (b.checked) todoDone += 1;
    }
  }

  const estimatedSeconds = spokenWords === 0 ? 0 : Math.max(1, Math.round((spokenWords / clampedWpm) * 60));
  const target = targetSeconds && targetSeconds > 0 ? targetSeconds : 0;

  let pacingStatus: 'under' | 'sweet' | 'over' = 'sweet';
  let progressPct = 0;
  if (target > 0) {
    progressPct = Math.min(100, Math.round((estimatedSeconds / target) * 100));
    if (estimatedSeconds > target) pacingStatus = 'over';
    else if (estimatedSeconds < target * 0.55 && spokenWords > 0) pacingStatus = 'under';
    else pacingStatus = 'sweet';
  }

  return {
    spokenWords,
    totalWords,
    estimatedSeconds,
    formattedDuration: formatSecondsCompact(estimatedSeconds),
    brollCueCount,
    blockCount: blocks.length,
    todoDone,
    todoTotal,
    pacingStatus,
    progressPct,
  };
}

/**
 * Upgrades any ContentPlanItem (including older items created from IdeasPage / Composer)
 * into Notion-style ScriptBlock[] without losing hook or outline beats.
 */
export function ensureScriptBlocks(item: ContentPlanItem): ScriptBlock[] {
  if (Array.isArray(item.scriptBlocks) && item.scriptBlocks.length > 0) {
    return item.scriptBlocks;
  }

  const blocks: ScriptBlock[] = [];
  if (item.hook && item.hook.trim()) {
    blocks.push(createScriptBlock('heading', { text: '0–3s · Opening Hook' }));
    blocks.push(
      createScriptBlock('callout', {
        tone: 'hook',
        text: item.hook.trim(),
        broll: 'Mid-action opening frame + bold readable text overlay.',
      })
    );
  }

  if (Array.isArray(item.outline) && item.outline.length > 0) {
    blocks.push(createScriptBlock('heading', { text: 'Script Beats' }));
    for (const line of item.outline) {
      const cleaned = line.trim();
      if (!cleaned) continue;
      const colonIdx = cleaned.indexOf(':');
      if (colonIdx > 0 && colonIdx <= 34) {
        const beatLabel = cleaned.slice(0, colonIdx).trim();
        const body = cleaned.slice(colonIdx + 1).trim();
        blocks.push(createScriptBlock('spoken', { text: body || beatLabel, broll: beatLabel }));
      } else {
        blocks.push(createScriptBlock('spoken', { text: cleaned, broll: '' }));
      }
    }
  }

  if (item.cta && item.cta.trim() && !item.outline.some((o) => o.includes(item.cta.trim()))) {
    blocks.push(createScriptBlock('heading', { text: 'Close & CTA' }));
    blocks.push(createScriptBlock('spoken', { text: item.cta.trim(), broll: 'Hold clean final frame.' }));
  }

  if (blocks.length === 0) {
    return [
      createScriptBlock('callout', { tone: 'hook', text: '', broll: '' }),
      createScriptBlock('spoken', { text: '', broll: '' }),
    ];
  }
  return blocks;
}

/**
 * Keeps legacy `hook` and `outline` properties synchronized with the block script
 * so Calendar, Drawer, and .ics exports always display up-to-date content.
 */
export function syncBlocksToPlanFields(
  blocks: ScriptBlock[],
  existing: ContentPlanItem
): Pick<ContentPlanItem, 'hook' | 'outline' | 'scriptBlocks'> {
  const hookBlock = blocks.find((b) => b.type === 'callout' && b.tone === 'hook' && b.text.trim());
  const firstSpoken = blocks.find((b) => b.type === 'spoken' && b.text.trim());
  const derivedHook = hookBlock?.text.trim() || firstSpoken?.text.trim() || existing.hook;

  const outline = blocks
    .filter((b) => (b.type === 'spoken' || (b.type === 'callout' && b.tone === 'hook')) && b.text.trim())
    .slice(0, 12)
    .map((b) => (b.broll?.trim() ? `${b.broll.trim()}: ${b.text.trim()}` : b.text.trim()));

  return {
    scriptBlocks: blocks,
    hook: derivedHook,
    outline: outline.length > 0 ? outline : existing.outline,
  };
}

export interface TeleprompterLine {
  id: string;
  text: string;
  broll?: string;
  isHook: boolean;
  isHeading: boolean;
}

export function buildTeleprompterLines(
  blocks: ScriptBlock[],
  includeHeadings: boolean = true
): TeleprompterLine[] {
  const lines: TeleprompterLine[] = [];
  for (const b of blocks) {
    const trimmed = b.text.trim();
    if (!trimmed) continue;
    if (b.type === 'spoken') {
      lines.push({ id: b.id, text: trimmed, broll: b.broll?.trim() || undefined, isHook: false, isHeading: false });
    } else if (b.type === 'callout' && b.tone === 'hook') {
      lines.push({ id: b.id, text: trimmed, broll: b.broll?.trim() || undefined, isHook: true, isHeading: false });
    } else if (b.type === 'heading' && includeHeadings) {
      lines.push({ id: b.id, text: trimmed, isHook: false, isHeading: true });
    }
  }
  return lines;
}

/**
 * Obsidian-style [[wikilink]] detector so creators can interconnect scripts & ideas locally.
 */
export function extractWikilinkTitles(blocks: ScriptBlock[], researchNotes: string = ''): string[] {
  const combined = [
    researchNotes,
    ...blocks.map((b) => `${b.text}\n${b.details || ''}\n${b.broll || ''}`),
  ].join('\n');
  const found = new Set<string>();
  const regex = /\[\[([^[\]]{1,80})\]\]/g;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(combined)) !== null) {
    const name = match[1].trim();
    if (name) found.add(name);
  }
  return Array.from(found);
}

/**
 * Exports a script as clean Obsidian/Notion-compatible Markdown with YAML frontmatter
 * and a 2-column A-Roll / B-Roll table.
 */
export function exportScriptToMarkdown(
  item: ContentPlanItem,
  blocks: ScriptBlock[],
  metrics: ScriptMetrics
): string {
  const lines: string[] = [
    '---',
    `title: "${item.title.replace(/"/g, '\\"')}"`,
    `platform: ${PLATFORM_META[item.platform].label}`,
    `format: ${item.format}`,
    `stage: ${item.stage}`,
    `niche: ${item.niche}`,
    `spoken_words: ${metrics.spokenWords}`,
    `est_duration: "${metrics.formattedDuration}"`,
  ];
  if (item.sponsor?.trim()) lines.push(`sponsor: "${item.sponsor.replace(/"/g, '\\"')}"`);
  if (item.scheduledDate) lines.push(`scheduled: ${item.scheduledDate}`);
  lines.push('---', '', `# ${item.iconEmoji ? `${item.iconEmoji} ` : ''}${item.title}`, '');

  for (const b of blocks) {
    if (b.type === 'heading') {
      lines.push(`## ${b.text || 'Untitled Section'}`, '');
    } else if (b.type === 'divider') {
      lines.push('---', '');
    } else if (b.type === 'todo') {
      lines.push(`- [${b.checked ? 'x' : ' '}] ${b.text}`);
    } else if (b.type === 'toggle') {
      lines.push(`<details><summary>${b.text || 'Notes'}</summary>`, '', b.details || '', '', '</details>', '');
    } else if (b.type === 'callout') {
      const tag = (b.tone || 'info').toUpperCase();
      lines.push(`> [!${tag}] ${b.text}`);
      if (b.broll?.trim()) lines.push(`> _Visual / B-Roll:_ ${b.broll.trim()}`);
      lines.push('');
    } else if (b.type === 'spoken') {
      lines.push(b.text);
      if (b.broll?.trim()) lines.push(`> _[B-Roll] ${b.broll.trim()}_`);
      lines.push('');
    }
  }

  if (item.researchNotes?.trim()) {
    lines.push('## Research & References', '', item.researchNotes.trim(), '');
  }

  if (item.caption?.trim()) {
    lines.push('## Caption', '', item.caption.trim(), '');
  }
  if (item.hashtags.length > 0) {
    lines.push(item.hashtags.join(' '), '');
  }

  return lines.join('\n').trim() + '\n';
}

/**
 * Lightweight parser so creators pasting Notion/Obsidian Markdown get structured blocks instantly.
 */
export function importMarkdownToScriptBlocks(markdown: string): ScriptBlock[] {
  const withoutFrontmatter = markdown.replace(/^---\s*\n[\s\S]*?\n---\s*\n?/, '');
  const rawLines = withoutFrontmatter.split(/\r?\n/);
  const blocks: ScriptBlock[] = [];

  for (let i = 0; i < rawLines.length; i += 1) {
    const trimmed = rawLines[i].trim();
    if (!trimmed) continue;

    if (/^#{1,3}\s+/.test(trimmed)) {
      blocks.push(createScriptBlock('heading', { text: trimmed.replace(/^#{1,3}\s+/, '') }));
    } else if (/^---+$/.test(trimmed)) {
      blocks.push(createScriptBlock('divider'));
    } else if (/^[-*]\s+\[([ xX])\]\s+/.test(trimmed)) {
      const match = trimmed.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
      if (match) {
        blocks.push(createScriptBlock('todo', { checked: match[1].toLowerCase() === 'x', text: match[2] }));
      }
    } else if (/^>\s*/.test(trimmed)) {
      const content = trimmed.replace(/^>\s*/, '');
      const brollMatch = content.match(/^_?\[B-Roll\]\s*(.*?)_?$/i);
      if (brollMatch && blocks.length > 0) {
        const last = blocks[blocks.length - 1];
        last.broll = last.broll ? `${last.broll} · ${brollMatch[1].trim()}` : brollMatch[1].trim();
      } else {
        const toneMatch = content.match(/^\[!(HOOK|SPONSOR|WARNING|INFO)\]\s*(.*)$/i);
        if (toneMatch) {
          blocks.push(
            createScriptBlock('callout', {
              tone: toneMatch[1].toLowerCase() as ScriptCalloutTone,
              text: toneMatch[2],
            })
          );
        } else {
          blocks.push(createScriptBlock('callout', { tone: 'info', text: content }));
        }
      }
    } else {
      blocks.push(createScriptBlock('spoken', { text: trimmed.replace(/^[-*]\s+/, '') }));
    }
  }

  return blocks.length > 0
    ? blocks
    : [createScriptBlock('spoken', { text: markdown.trim() })];
}
