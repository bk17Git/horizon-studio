/**
 * Master toggle to activate or hide the Avengers: Doomsday Premiere Theme.
 * Flip to `true` when ready to launch the event theme across Homepage & Editor.
 */
export const DOOMSDAY_EVENT_ENABLED = true;

export interface DoomsdayPosterAsset {
  id: string;
  title: string;
  subtitle: string;
  file: string;
  width: number;
  height: number;
}

export interface DoomsdayPaletteSwatch {
  name: string;
  hex: string;
  role: string;
  canvasBg: string;
}

/**
 * Researched Avengers: Doomsday aesthetic palette:
 * Shadow Obsidian Black, Doom Cloak Forest Green, Luminous Emerald Aura,
 * Weathered Iron Steel, and Latverian Bronze Torchlight.
 */
export const DOOMSDAY_PALETTE: DoomsdayPaletteSwatch[] = [
  {
    name: 'Shadow Obsidian',
    hex: '#050606',
    role: 'Poster & void backdrop',
    canvasBg: '#050606',
  },
  {
    name: 'Cloak Forest',
    hex: '#152416',
    role: 'Doom cloak shadow green',
    canvasBg: '#152416',
  },
  {
    name: 'Luminous Emerald',
    hex: '#1D761C',
    role: 'Backlit emerald energy',
    canvasBg: 'linear-gradient(135deg, #050606 0%, #152416 55%, #1D761C 100%)',
  },
  {
    name: 'Weathered Steel',
    hex: '#DBD8CC',
    role: 'Iron armor & steel grain',
    canvasBg: 'linear-gradient(135deg, #1b1e1b 0%, #585855 55%, #DBD8CC 100%)',
  },
  {
    name: 'Latverian Bronze',
    hex: '#B07D37',
    role: 'Castle torchlight accent',
    canvasBg: 'linear-gradient(135deg, #050606 0%, #78461B 60%, #B07D37 100%)',
  },
];

export const DOOMSDAY_POSTERS: DoomsdayPosterAsset[] = [
  {
    id: 'doom-sentinel',
    title: 'Iron Mask Silhouette',
    subtitle: 'Emerald halo with brushed steel facets',
    file: '/assets/doomsday/doomsday-sentinel.svg',
    width: 1080,
    height: 1350,
  },
  {
    id: 'doom-rift',
    title: 'Emerald Multiverse Rift',
    subtitle: 'Fractured obsidian portal & sparks',
    file: '/assets/doomsday/doomsday-rift.svg',
    width: 1080,
    height: 1350,
  },
  {
    id: 'doom-citadel',
    title: 'Latverian Citadel Horizon',
    subtitle: 'Gothic iron battlements & green mist',
    file: '/assets/doomsday/doomsday-citadel.svg',
    width: 1080,
    height: 1350,
  },
];

export const DOOMSDAY_CANVAS_BACKGROUNDS: string[] = [
  '#050606',
  '#152416',
  '#1D761C',
  'linear-gradient(135deg, #050606 0%, #152416 55%, #1D761C 100%)',
  'linear-gradient(135deg, #0b0d0c 0%, #585855 52%, #1D761C 100%)',
  'linear-gradient(135deg, #050606 0%, #78461B 58%, #B07D37 100%)',
];
