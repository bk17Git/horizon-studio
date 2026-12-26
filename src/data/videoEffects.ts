import { TextAnimId, TransitionId } from '../types/video';

export interface TransitionPresetMeta {
  id: TransitionId;
  label: string;
  desc: string;
  defaultDurationUs: number;
}

export const TRANSITION_PRESETS: TransitionPresetMeta[] = [
  { id: 'cut', label: 'None (Cut)', desc: 'Instant hard cut between clips', defaultDurationUs: 0 },
  { id: 'dissolve', label: 'Cross Dissolve', desc: 'Smooth blend fade across clips', defaultDurationUs: 500_000 },
  { id: 'slide-left', label: 'Slide Left', desc: 'Next clip pushes in from right', defaultDurationUs: 450_000 },
  { id: 'slide-right', label: 'Slide Right', desc: 'Next clip pushes in from left', defaultDurationUs: 450_000 },
  { id: 'zoom-fade', label: 'Zoom Fade', desc: 'Subtle cinematic scale dissolve', defaultDurationUs: 550_000 },
  { id: 'dip-black', label: 'Dip to Black', desc: 'Editorial fade out and in via black', defaultDurationUs: 600_000 },
];

export const TEXT_ANIM_PRESETS: { id: TextAnimId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'fade', label: 'Fade' },
  { id: 'slide-up', label: 'Slide Up' },
  { id: 'pop-scale', label: 'Pop' },
];

export const SPEED_PRESETS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4];

export const VIDEO_FONTS = [
  { name: 'Inter', family: 'Inter' },
  { name: 'Bebas Neue', family: 'Bebas Neue' },
  { name: 'Instrument Serif', family: 'Instrument Serif' },
  { name: 'Cormorant Garamond', family: 'Cormorant Garamond' },
  { name: 'Playfair Display', family: 'Playfair Display' },
  { name: 'Space Grotesk', family: 'Space Grotesk' },
  { name: 'Space Mono', family: 'Space Mono' },
  { name: 'Courier Prime', family: 'Courier Prime' },
  { name: 'Caveat', family: 'Caveat' },
  { name: 'Homemade Apple', family: 'Homemade Apple' },
  { name: 'Pinyon Script', family: 'Pinyon Script' },
  { name: 'Digital-7 Mono', family: 'Digital-7 Mono' },
];

export const QUICK_CARD_PALETTES = [
  { id: 'obsidian', label: 'Obsidian', bg: '#0b0f19', text: '#ffffff' },
  { id: 'ocean', label: 'Horizon', bg: '#0492c2', text: '#ffffff' },
  { id: 'cream', label: 'Warm Cream', bg: '#faf6f0', text: '#1e293b' },
  { id: 'emerald', label: 'Latveria', bg: '#0c2311', text: '#4ade80' },
  { id: 'sunset', label: 'Golden Hour', bg: 'linear-gradient(135deg, #f59e0b 0%, #ef4444 100%)', text: '#ffffff' },
];
