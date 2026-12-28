export type ContentPillar = 'educate' | 'entertain' | 'prove' | 'convert';

export type ContentFormat = 'photo' | 'carousel' | 'video';

export type SocialPlatformId = 'instagram' | 'tiktok' | 'youtube' | 'x';

export type WorkflowStage =
  | 'idea'
  | 'scripting'
  | 'editing'
  | 'ready'
  | 'scheduled'
  | 'published';

export type HookFormulaType =
  | 'contrarian'
  | 'curiosity'
  | 'result'
  | 'callout'
  | 'before-after';

export type CreatorNiche =
  | 'lifestyle'
  | 'tech-ai'
  | 'fitness'
  | 'finance'
  | 'travel'
  | 'fashion-beauty'
  | 'food'
  | 'photography-film'
  | 'creator-growth'
  | 'couples';

export interface ContentChecklist {
  hookReady: boolean;
  mediaEdited: boolean;
  safeZoneChecked: boolean;
  captionCopied: boolean;
}

export interface ContentPlanItem {
  id: string;
  title: string;
  niche: CreatorNiche;
  pillar: ContentPillar;
  format: ContentFormat;
  platform: SocialPlatformId;
  stage: WorkflowStage;
  hook: string;
  hookFormula?: HookFormulaType;
  outline: string[];
  caption: string;
  hashtags: string[];
  cta: string;
  /** YYYY-MM-DD local date when scheduled or published */
  scheduledDate: string | null;
  /** HH:MM 24h local time */
  scheduledTime: string | null;
  linkedProjectId?: string;
  linkedProjectKind?: ContentFormat;
  linkedProjectTitle?: string;
  checklist: ContentChecklist;
  createdAt: number;
  updatedAt: number;
  publishedAt?: number;
}

export interface HashtagSet {
  id: string;
  name: string;
  niche: CreatorNiche;
  tags: string[];
}

export interface CreatorBrandProfile {
  followedNiches: CreatorNiche[];
  postsPerWeek: 3 | 4 | 5 | 7;
  defaultPlatform: SocialPlatformId;
  savedHashtagSets: HashtagSet[];
}

export const WORKFLOW_STAGES: {
  id: WorkflowStage;
  label: string;
  shortLabel: string;
  badgeClass: string;
  dotClass: string;
}[] = [
  {
    id: 'idea',
    label: 'Idea',
    shortLabel: 'Idea',
    badgeClass: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700',
    dotClass: 'bg-slate-400',
  },
  {
    id: 'scripting',
    label: 'Scripting',
    shortLabel: 'Script',
    badgeClass: 'bg-violet-500/10 text-violet-600 dark:text-violet-300 border-violet-500/25',
    dotClass: 'bg-violet-500',
  },
  {
    id: 'editing',
    label: 'Editing',
    shortLabel: 'Edit',
    badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/25',
    dotClass: 'bg-amber-500',
  },
  {
    id: 'ready',
    label: 'Ready to Post',
    shortLabel: 'Ready',
    badgeClass: 'bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] border-[#0492c2]/25',
    dotClass: 'bg-[#0492c2]',
  },
  {
    id: 'scheduled',
    label: 'Scheduled',
    shortLabel: 'Sched',
    badgeClass: 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-300 border-indigo-500/25',
    dotClass: 'bg-indigo-500',
  },
  {
    id: 'published',
    label: 'Published',
    shortLabel: 'Live',
    badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/25',
    dotClass: 'bg-emerald-500',
  },
];

export const PLATFORM_META: Record<
  SocialPlatformId,
  {
    id: SocialPlatformId;
    label: string;
    shortLabel: string;
    charLimit: number;
    recommendedTime: string;
    openUrl: string;
    openLabel: string;
    pillClass: string;
  }
> = {
  instagram: {
    id: 'instagram',
    label: 'Instagram',
    shortLabel: 'IG',
    charLimit: 2200,
    recommendedTime: '18:30',
    openUrl: 'https://www.instagram.com/',
    openLabel: 'Open Instagram',
    pillClass: 'bg-pink-500/10 text-pink-600 dark:text-pink-300 border-pink-500/25',
  },
  tiktok: {
    id: 'tiktok',
    label: 'TikTok',
    shortLabel: 'TT',
    charLimit: 4000,
    recommendedTime: '19:30',
    openUrl: 'https://www.tiktok.com/upload',
    openLabel: 'Open TikTok Upload',
    pillClass: 'bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border-cyan-500/25',
  },
  youtube: {
    id: 'youtube',
    label: 'YouTube',
    shortLabel: 'YT',
    charLimit: 5000,
    recommendedTime: '17:00',
    openUrl: 'https://studio.youtube.com/',
    openLabel: 'Open YouTube Studio',
    pillClass: 'bg-rose-500/10 text-rose-600 dark:text-rose-300 border-rose-500/25',
  },
  x: {
    id: 'x',
    label: 'X',
    shortLabel: 'X',
    charLimit: 280,
    recommendedTime: '12:00',
    openUrl: 'https://x.com/compose/post',
    openLabel: 'Open X Composer',
    pillClass: 'bg-slate-500/10 text-slate-700 dark:text-slate-200 border-slate-400/30',
  },
};

export const PILLAR_META: Record<
  ContentPillar,
  {
    id: ContentPillar;
    label: string;
    goal: string;
    barClass: string;
    badgeClass: string;
  }
> = {
  educate: {
    id: 'educate',
    label: 'Educate',
    goal: 'Teach & save time',
    barClass: 'bg-[#0492c2]',
    badgeClass: 'bg-[#0492c2]/10 text-[#0492c2] dark:text-[#38bdf8] border-[#0492c2]/25',
  },
  entertain: {
    id: 'entertain',
    label: 'Entertain',
    goal: 'Reach & relate',
    barClass: 'bg-violet-500',
    badgeClass: 'bg-violet-500/10 text-violet-600 dark:text-violet-300 border-violet-500/25',
  },
  prove: {
    id: 'prove',
    label: 'Prove',
    goal: 'Build trust & results',
    barClass: 'bg-emerald-500',
    badgeClass: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-300 border-emerald-500/25',
  },
  convert: {
    id: 'convert',
    label: 'Convert',
    goal: 'Share POV & CTA',
    barClass: 'bg-amber-500',
    badgeClass: 'bg-amber-500/10 text-amber-600 dark:text-amber-300 border-amber-500/25',
  },
};
