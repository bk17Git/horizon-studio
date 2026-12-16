import {
  ASPECT_RATIOS,
  AspectRatioConfig,
  AspectRatioType,
  DEFAULT_ADJUSTMENTS,
  ImageLayer,
  Layer,
  PhotoAdjustments,
  ProjectState,
  ShapeKind,
  ShapeLayer,
  TextLayer,
} from '../types/scrl';

export type TemplateCategory =
  | 'Couples'
  | 'Coquette'
  | 'Photo Dump'
  | 'Editorial'
  | 'Digicam'
  | 'Lifestyle'
  | 'Travel'
  | 'Minimal';

export interface TemplateCatalogItem {
  id: string;
  name: string;
  mode: 'carousel' | 'single';
  category: TemplateCategory;
  slides: number; // 0 = Single Photo Mode (Direct Photo), 3..5 = Multi-Slide Carousel
  ratio: AspectRatioType;
  bg: string;
  accentColor: string;
  preview: string;
  description: string;
  tags: string[];
}

const PHOTOS = {
  // Local bespoke & CC0 editorial assets (instant load, zero CORS limits, offline PWA safe)
  coupleBouquetWalk: '/assets/templates/couple-bouquet-walk.jpg',
  coupleBeachTwilight: '/assets/templates/couple-beach-twilight.jpg',
  coupleSilhouetteHill: '/assets/templates/couple-silhouette-hill.jpg',
  roseBouquetHands: '/assets/templates/rose-bouquet-hands.jpg',
  dinnerWinePasta: '/assets/templates/dinner-wine-pasta.jpg',
  beachWalkSunshine: '/assets/templates/beach-walk-sunshine.jpg',
  coffeeFlowersBook: '/assets/templates/coffee-flowers-book.jpg',
  icedMatcha: '/assets/templates/iced-matcha.jpg',
  icedCoffeeCup: '/assets/templates/iced-coffee-cup.jpg',
  skincareBottles: '/assets/templates/skincare-bottles.jpg',
  museumHall: '/assets/templates/museum-hall-sunbeams.jpg',
  vinylPlayer: '/assets/templates/vinyl-player.jpg',
  roadtripHighway: '/assets/templates/roadtrip-highway.jpg',
  pinkCamellia: '/assets/templates/pink-camellia.jpg',

  // Curated Unsplash scenes
  wardrobeCouture: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?w=1400&auto=format&fit=crop&q=85',
  botanicalSoft: 'https://images.unsplash.com/photo-1516205651411-aef33a44f7c2?w=1200&auto=format&fit=crop&q=85',
  coffeeOverhead: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?w=1200&auto=format&fit=crop&q=85',
  vintageCamera: 'https://images.unsplash.com/photo-1526170375885-4d8ecf77b99f?w=1200&auto=format&fit=crop&q=85',
  amalfiSunset: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?w=1200&auto=format&fit=crop&q=85',
  oceanWave: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1400&auto=format&fit=crop&q=85',
  goldenLeaves: 'https://images.unsplash.com/photo-1518495973542-4542c06a5843?w=1400&auto=format&fit=crop&q=85',
  warmInterior: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?w=1400&auto=format&fit=crop&q=85',
  desertDunes: 'https://images.unsplash.com/photo-1509316975850-ff9c5deb0cd9?w=1400&auto=format&fit=crop&q=85',
  nightNeon: 'https://images.unsplash.com/photo-1503899036084-c55cdd92da26?w=1400&auto=format&fit=crop&q=85',
  alleyLights: 'https://images.unsplash.com/photo-1542051841857-5f90071e7989?w=1200&auto=format&fit=crop&q=85',
  cityNoir: 'https://images.unsplash.com/photo-1514565131-fce0801e5785?w=1400&auto=format&fit=crop&q=85',
  cinemaFrame: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?w=1600&auto=format&fit=crop&q=85',
};

function imgLayer(
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  src: string,
  opts: Partial<Omit<ImageLayer, 'id' | 'type' | 'name' | 'x' | 'y' | 'width' | 'height' | 'src' | 'adjustments'>> & {
    adjustments?: Partial<PhotoAdjustments>;
  } = {}
): ImageLayer {
  const { adjustments: adjOverrides, ...rest } = opts;
  return {
    id,
    type: 'image',
    name,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    zIndex: 1,
    src,
    originalWidth: 1200,
    originalHeight: 1400,
    borderRadius: 0,
    borderWidth: 0,
    borderColor: '#ffffff',
    borderStyle: 'solid',
    isPolaroid: false,
    shadowBlur: 0,
    shadowColor: 'transparent',
    shadowOffsetX: 0,
    shadowOffsetY: 0,
    flipH: false,
    flipV: false,
    ...rest,
    adjustments: {
      ...DEFAULT_ADJUSTMENTS,
      ...(adjOverrides || {}),
    },
  };
}

function textLayer(
  id: string,
  name: string,
  x: number,
  y: number,
  width: number,
  height: number,
  text: string,
  opts: Partial<Omit<TextLayer, 'id' | 'type' | 'name' | 'x' | 'y' | 'width' | 'height' | 'text'>> = {}
): TextLayer {
  return {
    id,
    type: 'text',
    name,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    zIndex: 5,
    text,
    fontFamily: 'Inter',
    fontSize: 40,
    fontWeight: '600',
    fontStyle: 'normal',
    textDecoration: 'none',
    color: '#1e293b',
    textAlign: 'left',
    letterSpacing: 0,
    lineHeight: 1.2,
    shadowBlur: 0,
    shadowColor: 'transparent',
    ...opts,
  };
}

function shapeLayer(
  id: string,
  name: string,
  shapeKind: ShapeKind,
  x: number,
  y: number,
  width: number,
  height: number,
  opts: Partial<Omit<ShapeLayer, 'id' | 'type' | 'name' | 'shapeKind' | 'x' | 'y' | 'width' | 'height'>> = {}
): ShapeLayer {
  return {
    id,
    type: 'shape',
    name,
    shapeKind,
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
    rotation: 0,
    opacity: 1,
    locked: false,
    visible: true,
    zIndex: 4,
    fill: '#f43f5e',
    stroke: 'transparent',
    strokeWidth: 0,
    strokeStyle: 'solid',
    borderRadius: 0,
    ...opts,
  };
}

export const TEMPLATES_CATALOG: TemplateCatalogItem[] = [
  // ============ COUPLES & PARTNER CAROUSELS ============
  {
    id: 'ft-her-soft-launch',
    name: 'ft. her · Texts & Mixtape',
    mode: 'carousel',
    category: 'Couples',
    slides: 4,
    ratio: '4:5',
    bg: '#faf6f0',
    accentColor: '#9f1239',
    preview: PHOTOS.coupleBouquetWalk,
    description: 'Locket oval opener, iMessage text-bubble thread, vinyl music player card, and sunset beach finale.',
    tags: ['Couples', 'GF Day', 'Mixtape', 'Chat UI'],
  },
  {
    id: 'date-night-pov',
    name: 'Cinema Pass & Bistro Date',
    mode: 'carousel',
    category: 'Couples',
    slides: 4,
    ratio: '4:5',
    bg: '#120f0d',
    accentColor: '#eab308',
    preview: PHOTOS.dinnerWinePasta,
    description: 'Admit-Two screening ticket stub, candlelit wine dinner, espresso contact pair, and 2.39:1 letterbox film frame.',
    tags: ['Date Night', 'Ticket Stub', 'Letterbox', 'Couples'],
  },
  {
    id: 'anniversary-core-memories',
    name: '365 Days · Postcard & Stack',
    mode: 'carousel',
    category: 'Couples',
    slides: 5,
    ratio: '4:5',
    bg: '#f4f0e8',
    accentColor: '#be185d',
    preview: PHOTOS.coupleBeachTwilight,
    description: 'Fanned 3-photo card deck, air-mail postcard with postage stamp, bento love list, and golden ocean closing.',
    tags: ['Anniversary', 'Postcard', '3-Stack', 'Couples'],
  },

  // ============ CREATOR & LIFESTYLE CAROUSELS ============
  {
    id: 'coquette-ribbon-diary',
    name: 'Bow Locket & Camellia Diary',
    mode: 'carousel',
    category: 'Coquette',
    slides: 4,
    ratio: '4:5',
    bg: '#fdf2f6',
    accentColor: '#be185d',
    preview: PHOTOS.pinkCamellia,
    description: 'Constructed ribbon bow crest, oval cameo floral portrait, reading flatlay arch, and apothecary vanity spread.',
    tags: ['Coquette', 'Locket', 'Ribbon Bow', 'Blush'],
  },
  {
    id: 'month-photo-dump',
    name: 'Monthly Bento & 35mm Strip',
    mode: 'carousel',
    category: 'Photo Dump',
    slides: 5,
    ratio: '4:5',
    bg: '#faf6f0',
    accentColor: '#92400e',
    preview: PHOTOS.coffeeFlowersBook,
    description: 'Asymmetric 1+2 bento grid, giant seam-crossing month numeral, sticky notes, and 3-frame contact strip.',
    tags: ['Bento Grid', 'Photo Dump', 'Contact Strip', 'Lately'],
  },
  {
    id: 'y2k-digicam-flash',
    name: 'Digicam Viewfinder HUD',
    mode: 'carousel',
    category: 'Digicam',
    slides: 4,
    ratio: '4:5',
    bg: '#09090b',
    accentColor: '#ff8c24',
    preview: PHOTOS.nightNeon,
    description: 'Authentic camera LCD viewfinder: focus brackets, battery badge, shutter telemetry, and orange LED stamps.',
    tags: ['Y2K', 'Viewfinder', 'LCD HUD', 'Digicam'],
  },
  {
    id: 'paris-editorial',
    name: 'Broadsheet Fashion Times',
    mode: 'carousel',
    category: 'Editorial',
    slides: 4,
    ratio: '4:5',
    bg: '#f6f2ea',
    accentColor: '#1c1917',
    preview: PHOTOS.museumHall,
    description: 'Newspaper front-page masthead, twin editorial columns, 50/50 split pull-quote, and monochrome colophon.',
    tags: ['Newspaper', 'Magazine', 'Editorial', 'Serif'],
  },
  {
    id: 'grwm-outfit-check',
    name: 'OOTD Spec Sheet & 5-Star',
    mode: 'carousel',
    category: 'Lifestyle',
    slides: 3,
    ratio: '4:5',
    bg: '#fefce8',
    accentColor: '#713f12',
    preview: PHOTOS.wardrobeCouture,
    description: 'Lookbook callout pills, beauty fragrance breakdown table, and 5-star illustrated rating strip.',
    tags: ['GRWM', 'Spec Sheet', '5-Star', 'OOTD'],
  },
  {
    id: 'golden-matcha-morning',
    name: 'Matcha Cafe Split & Books',
    mode: 'carousel',
    category: 'Lifestyle',
    slides: 3,
    ratio: '1:1',
    bg: '#eef2ea',
    accentColor: '#3f4f3c',
    preview: PHOTOS.icedMatcha,
    description: 'Split moss-green sidebar opener, open novel & tulips mat frame, and circular leaf window.',
    tags: ['Matcha', 'Morning', '1:1 Square', 'Clean Girl'],
  },
  {
    id: 'girl-trip-postcard',
    name: 'Riviera Postmark & Surf',
    mode: 'carousel',
    category: 'Travel',
    slides: 3,
    ratio: '4:5',
    bg: '#f0f7fc',
    accentColor: '#0369a1',
    preview: PHOTOS.beachWalkSunshine,
    description: 'Ink postmark seal over sunlit beach panorama, dual stacked Riviera frames, and coastal coordinates.',
    tags: ['Postmark', 'Summer Trip', 'Travel', 'Coast'],
  },
  {
    id: 'after-hours-mono',
    name: 'Noir Exhibition 01 · 03',
    mode: 'carousel',
    category: 'Minimal',
    slides: 3,
    ratio: '4:5',
    bg: '#09090b',
    accentColor: '#e4e4e7',
    preview: PHOTOS.cityNoir,
    description: 'Dark gallery triptych mixing silver high-contrast skyline silhouettes, travertine shadows, and cinema stills.',
    tags: ['Monochrome', 'Exhibition', 'Noir', 'Minimal'],
  },
  {
    id: 'cherry-espresso-bar',
    name: 'Espresso Club & Vinyl Bar',
    mode: 'carousel',
    category: 'Lifestyle',
    slides: 4,
    ratio: '4:5',
    bg: '#1c1411',
    accentColor: '#be123c',
    preview: PHOTOS.icedCoffeeCup,
    description: 'Iced espresso opener, candlelit table Polaroid, itemised cafe tab receipt, and white vinyl closing.',
    tags: ['Cherry Red', 'Espresso', 'Vinyl', 'Moody'],
  },
  {
    id: 'photobooth-strip-diary',
    name: 'Dual 4-Cut Photobooth Strips',
    mode: 'carousel',
    category: 'Photo Dump',
    slides: 4,
    ratio: '4:5',
    bg: '#eff6ff',
    accentColor: '#1e3a8a',
    preview: PHOTOS.roseBouquetHands,
    description: 'Four-frame navy booth strip with tilted white companion strip, camellia details, and studio archive code.',
    tags: ['4-Cut', 'Photobooth', 'Korean Strip', 'Blue'],
  },
  {
    id: 'skincare-vanity-flatlay',
    name: 'Apothecary Ritual & Steps',
    mode: 'carousel',
    category: 'Lifestyle',
    slides: 4,
    ratio: '4:5',
    bg: '#faf5ee',
    accentColor: '#9a3412',
    preview: PHOTOS.skincareBottles,
    description: 'Crystal bottle flatlay, numbered step timeline dots, botanical dew closeup, and save-for-tonight chat box.',
    tags: ['Skincare', 'Apothecary', 'Timeline', 'Beauty'],
  },
  {
    id: 'sunday-art-gallery',
    name: 'Museum Plinth & Acoustic',
    mode: 'carousel',
    category: 'Editorial',
    slides: 4,
    ratio: '4:5',
    bg: '#f3efe6',
    accentColor: '#14532d',
    preview: PHOTOS.museumHall,
    description: 'Sunbeam marble hall exhibition mat, novel & tulips plate, vinyl still study, and archival placard.',
    tags: ['Museum', 'Archival', 'Reading', 'Forest'],
  },
  {
    id: 'y2k-lavender-angel',
    name: 'Cyber Pop Desktop OS',
    mode: 'carousel',
    category: 'Digicam',
    slides: 3,
    ratio: '4:5',
    bg: '#f3e8ff',
    accentColor: '#a21caf',
    preview: PHOTOS.pinkCamellia,
    description: 'Retro lilac dialog chrome window, side-by-side vinyl & matcha widgets, and cyber neon dashed finale.',
    tags: ['Y2K', 'OS Window', 'Lilac', 'Pop'],
  },
  {
    id: 'sunset-roadtrip-film',
    name: '35mm Perforated Kodak Strip',
    mode: 'carousel',
    category: 'Travel',
    slides: 5,
    ratio: '1:1',
    bg: '#121110',
    accentColor: '#f59e0b',
    preview: PHOTOS.roadtripHighway,
    description: 'Five distinct coastal & highway shots housed inside real sprocket-perforated 35mm darkroom borders.',
    tags: ['Sprocket Film', 'Roadtrip', '1:1 Square', 'Kodak'],
  },

  // ============ SINGLE-PHOTO DIRECT TEMPLATES (0 SLIDES) ============
  {
    id: 'single-gf-appreciation',
    name: 'Muse Issue · For Her',
    mode: 'single',
    category: 'Couples',
    slides: 0,
    ratio: '4:5',
    bg: '#fbf7f2',
    accentColor: '#9f1239',
    preview: PHOTOS.roseBouquetHands,
    description: 'Full-bleed luxury magazine cover dedicated to her: oversized serif header, vertical spine stamp, and rose note.',
    tags: ['Single Photo', 'Couples', 'Magazine', 'For Her'],
  },
  {
    id: 'single-couple-story',
    name: 'Our Song · Vinyl Player Story',
    mode: 'single',
    category: 'Couples',
    slides: 0,
    ratio: '9:16',
    bg: '#121010',
    accentColor: '#fb7185',
    preview: PHOTOS.coupleSilhouetteHill,
    description: '9:16 twilight couple story paired with a frosted Now Playing vinyl card, album sleeve thumbnail, and playbar.',
    tags: ['Single Photo', 'Couples', 'Now Playing', '9:16'],
  },
  {
    id: 'single-couple-boarding-pass',
    name: 'Day One · Forever Pass',
    mode: 'single',
    category: 'Couples',
    slides: 0,
    ratio: '4:5',
    bg: '#f4ede4',
    accentColor: '#1e3a8a',
    preview: PHOTOS.beachWalkSunshine,
    description: 'Keepsake airline boarding pass layout ("DAY 01 -> FOREVER") with photo window, seat stamp, and barcode lines.',
    tags: ['Single Photo', 'Couples', 'Boarding Pass', 'Ticket'],
  },
  {
    id: 'single-coquette-polaroid',
    name: 'Coquette Cameo & Bow',
    mode: 'single',
    category: 'Coquette',
    slides: 0,
    ratio: '4:5',
    bg: '#fce7f3',
    accentColor: '#db2777',
    preview: PHOTOS.skincareBottles,
    description: 'Oval pearl locket centerpiece crowned with a crafted pastel pink bow sticker and blush script border.',
    tags: ['Single Photo', 'Coquette', 'Locket', 'Bow'],
  },
  {
    id: 'single-digicam-story',
    name: 'Digicam Story Viewfinder',
    mode: 'single',
    category: 'Digicam',
    slides: 0,
    ratio: '9:16',
    bg: '#09090b',
    accentColor: '#fb923c',
    preview: PHOTOS.nightNeon,
    description: '9:16 Story viewfinder overlay featuring green focus brackets, battery HUD, and amber digital timestamp.',
    tags: ['Single Photo', 'IG Story', 'HUD', '9:16'],
  },
  {
    id: 'single-magazine-cover',
    name: 'Archival Journal Cover',
    mode: 'single',
    category: 'Editorial',
    slides: 0,
    ratio: '4:5',
    bg: '#fafaf9',
    accentColor: '#18181b',
    preview: PHOTOS.museumHall,
    description: 'Full-bleed classical architectural cover with hairline rules, tall serif masthead, and winter edition pill.',
    tags: ['Single Photo', 'Magazine', 'Minimal', 'Editorial'],
  },
  {
    id: 'single-clean-girl-quote',
    name: 'Sunday Pages Frosted Note',
    mode: 'single',
    category: 'Minimal',
    slides: 0,
    ratio: '4:5',
    bg: '#f5f0ea',
    accentColor: '#57534e',
    preview: PHOTOS.coffeeFlowersBook,
    description: 'Reading & white tulips flatlay framed behind a translucent linen quote card and serif typography.',
    tags: ['Single Photo', 'Clean Girl', 'Reading', 'Minimal'],
  },
];

export const TEMPLATE_BUILDERS: Record<string, (cfg: AspectRatioConfig) => Layer[]> = {
  // 1. ft. her · Texts & Mixtape (4 Slides, 4:5, Couples)
  'ft-her-soft-launch': (cfg) => [
    // Slide 1: Overlapping rose-locket + bouquet walk bleed + bold serif
    imgLayer('img-fth-1', 'Couple Bouquet Walk', cfg.width * 0.18, cfg.height * 0.2, cfg.width * 0.88, cfg.height * 0.64, PHOTOS.coupleBouquetWalk, {
      zIndex: 1,
      borderRadius: 28,
      shadowBlur: 26,
      shadowColor: 'rgba(159, 18, 57, 0.16)',
      shadowOffsetY: 12,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 80 },
    }),
    imgLayer('img-fth-locket', 'Oval Rose Locket', cfg.width * 0.06, cfg.height * 0.56, 280, 340, PHOTOS.roseBouquetHands, {
      zIndex: 3,
      borderRadius: 999,
      borderWidth: 8,
      borderColor: '#faf6f0',
      shadowBlur: 24,
      shadowColor: 'rgba(0,0,0,0.2)',
      shadowOffsetY: 10,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    textLayer('txt-fth-head', 'Soft Launch Serif', cfg.width * 0.08, cfg.height * 0.05, cfg.width * 0.72, 130, 'ft. her.', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 108,
      fontStyle: 'italic',
      color: '#292524',
    }),
    shapeLayer('shp-fth-wax', 'Crimson Heart Seal', 'heart', cfg.width * 0.82, cfg.height * 0.07, 74, 74, {
      zIndex: 6,
      fill: '#9f1239',
    }),
    textLayer('txt-fth-sub1', 'Edition Stamp', cfg.width * 0.36, cfg.height * 0.88, cfg.width * 0.56, 52, 'VOL. 04 · MY FAVORITE HUMAN', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#881337',
      textAlign: 'right',
      letterSpacing: 2,
    }),

    // Slide 2: Authentic iMessage Chat Thread UI + morning flatlay accent
    textLayer('txt-fth-chathead', 'Chat Contact Pill', cfg.width * 1.32, cfg.height * 0.07, 360, 56, '♡   MY FAVORITE PERSON', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#ffffff',
      backgroundColor: '#1c1917',
      backgroundPadding: 14,
      borderRadius: 999,
      textAlign: 'center',
    }),
    shapeLayer('shp-fth-bbl1', 'Her Message Bubble', 'rectangle', cfg.width * 1.14, cfg.height * 0.165, cfg.width * 0.66, 130, {
      zIndex: 3,
      fill: '#e7e5e4',
      stroke: '#d6d3d1',
      strokeWidth: 2,
      borderRadius: 28,
    }),
    textLayer('txt-fth-msg1', 'Incoming Message', cfg.width * 1.18, cfg.height * 0.19, cfg.width * 0.58, 90, 'did you really take photos\nthe entire walk home?', {
      zIndex: 6,
      fontFamily: 'Inter',
      fontSize: 27,
      fontWeight: '500',
      color: '#1c1917',
    }),
    shapeLayer('shp-fth-bbl2', 'Reply Message Bubble', 'rectangle', cfg.width * 1.24, cfg.height * 0.305, cfg.width * 0.66, 130, {
      zIndex: 4,
      fill: '#9f1239',
      borderRadius: 28,
    }),
    textLayer('txt-fth-msg2', 'Reply Message Text', cfg.width * 1.28, cfg.height * 0.33, cfg.width * 0.58, 90, 'you looked too pretty\nnot to save the moment.', {
      zIndex: 6,
      fontFamily: 'Inter',
      fontSize: 27,
      fontWeight: '600',
      color: '#fff1f2',
    }),
    imgLayer('img-fth-s2photo', 'Morning Flatlay Inset', cfg.width * 1.18, cfg.height * 0.49, cfg.width * 0.64, cfg.height * 0.36, PHOTOS.coffeeFlowersBook, {
      zIndex: 2,
      rotation: -2,
      borderRadius: 22,
      borderWidth: 8,
      borderColor: '#ffffff',
      shadowBlur: 24,
      shadowColor: 'rgba(0,0,0,0.14)',
      shadowOffsetY: 10,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 80 },
    }),

    // Slide 3: Dark Espresso Spotify / Vinyl Music Player Card
    shapeLayer('shp-fth-card3', 'Dark Player Container', 'rectangle', cfg.width * 2.1, cfg.height * 0.1, cfg.width * 0.8, cfg.height * 0.78, {
      zIndex: 1,
      fill: '#1c1917',
      borderRadius: 34,
    }),
    imgLayer('img-fth-album3', 'Album Art Sleeve', cfg.width * 2.18, cfg.height * 0.16, cfg.width * 0.64, cfg.height * 0.44, PHOTOS.vinylPlayer, {
      zIndex: 3,
      borderRadius: 22,
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 85 },
    }),
    textLayer('txt-fth-track', 'Track Title', cfg.width * 2.18, cfg.height * 0.64, cfg.width * 0.52, 95, 'our song · track 04\non repeat every drive', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 44,
      fontStyle: 'italic',
      color: '#fef3c7',
      lineHeight: 1.12,
    }),
    shapeLayer('shp-fth-heart3', 'Liked Heart', 'heart', cfg.width * 2.74, cfg.height * 0.66, 56, 56, {
      zIndex: 6,
      fill: '#fb7185',
    }),
    shapeLayer('shp-fth-barbg', 'Progress Track', 'line', cfg.width * 2.18, cfg.height * 0.78, cfg.width * 0.64, 14, {
      zIndex: 4,
      fill: '#44403c',
      strokeWidth: 4,
    }),
    shapeLayer('shp-fth-dot', 'Playhead Knob', 'circle', cfg.width * 2.54, cfg.height * 0.77, 24, 24, {
      zIndex: 6,
      fill: '#fb7185',
    }),
    textLayer('txt-fth-time', 'Track Time', cfg.width * 2.18, cfg.height * 0.81, cfg.width * 0.64, 42, '01:48                              03:24', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 20,
      color: '#a8a29e',
    }),

    // Slide 4: Full twilight couple walk framed in archival border
    imgLayer('img-fth-4', 'Twilight Beach Finale', cfg.width * 3.12, cfg.height * 0.12, cfg.width * 0.76, cfg.height * 0.66, PHOTOS.coupleBeachTwilight, {
      zIndex: 2,
      borderRadius: 24,
      borderWidth: 10,
      borderColor: '#ffffff',
      shadowBlur: 28,
      shadowColor: 'rgba(0,0,0,0.18)',
      shadowOffsetY: 12,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 85 },
    }),
    textLayer('txt-fth-end', 'Finale Cursive Note', cfg.width * 3.1, cfg.height * 0.81, cfg.width * 0.8, 90, 'always my favorite view.', {
      zIndex: 6,
      fontFamily: 'Pinyon Script',
      fontSize: 66,
      color: '#9f1239',
      textAlign: 'center',
    }),
  ],

  // 2. Cinema Pass & Bistro Date (4 Slides, 4:5, Couples)
  'date-night-pov': (cfg) => [
    // Slide 1: Admit-Two Vintage Ticket Stub + Candlelit Dinner Bleed
    shapeLayer('shp-dtn-stub', 'Ticket Stub Card', 'rectangle', cfg.width * 0.08, cfg.height * 0.07, cfg.width * 0.84, 230, {
      zIndex: 2,
      fill: '#1e1915',
      stroke: '#eab308',
      strokeWidth: 3,
      strokeStyle: 'dashed',
      borderRadius: 20,
    }),
    textLayer('txt-dtn-tkt1', 'Admit Two Header', cfg.width * 0.12, cfg.height * 0.095, cfg.width * 0.76, 66, 'ADMIT TWO   ★   DATE NIGHT PASS', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 26,
      color: '#facc15',
      letterSpacing: 3,
      textAlign: 'center',
    }),
    textLayer('txt-dtn-tkt2', 'Ticket Subtitle', cfg.width * 0.12, cfg.height * 0.15, cfg.width * 0.76, 86, 'come with us on a friday night', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 48,
      fontStyle: 'italic',
      color: '#fef3c7',
      textAlign: 'center',
    }),
    imgLayer('img-dtn-1', 'Candlelit Bistro Table', cfg.width * 0.12, cfg.height * 0.28, cfg.width * 0.98, cfg.height * 0.6, PHOTOS.dinnerWinePasta, {
      zIndex: 1,
      borderRadius: 24,
      borderWidth: 3,
      borderColor: 'rgba(234, 179, 8, 0.35)',
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 85 },
    }),

    // Slide 2: Stacked 2-frame nocturnal contact sheet
    imgLayer('img-dtn-2a', 'Midnight Espresso', cfg.width * 1.18, cfg.height * 0.1, cfg.width * 0.72, cfg.height * 0.36, PHOTOS.icedCoffeeCup, {
      zIndex: 2,
      borderRadius: 16,
      borderWidth: 2,
      borderColor: '#44403c',
      adjustments: { activeLutId: '/assets/luts/vin102.png', lutIntensity: 90 },
    }),
    imgLayer('img-dtn-2b', 'Late Night Lights', cfg.width * 1.18, cfg.height * 0.5, cfg.width * 0.72, cfg.height * 0.34, PHOTOS.alleyLights, {
      zIndex: 2,
      borderRadius: 16,
      borderWidth: 2,
      borderColor: '#44403c',
      adjustments: { activeLutId: '/assets/luts/cin82.png', lutIntensity: 90 },
    }),
    textLayer('txt-dtn-s2cap', 'Contact Sheet Note', cfg.width * 1.18, cfg.height * 0.87, cfg.width * 0.72, 54, '20:30 DINNER  ->  23:10 LAST SHOWING', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#fde047',
      textAlign: 'center',
      letterSpacing: 2,
    }),

    // Slide 3 -> 4: True 2.39:1 Widescreen Cinema Letterbox spanning the seam
    shapeLayer('shp-dtn-barTop', 'Top Cinema Letterbox Bar', 'rectangle', cfg.width * 2.04, cfg.height * 0.14, cfg.width * 1.88, 120, {
      zIndex: 4,
      fill: '#000000',
    }),
    imgLayer('img-dtn-cinema34', 'Widescreen Hill Silhouette', cfg.width * 2.04, cfg.height * 0.22, cfg.width * 1.88, cfg.height * 0.54, PHOTOS.coupleSilhouetteHill, {
      zIndex: 1,
      adjustments: { activeLutId: '/assets/luts/cin52.png', lutIntensity: 90 },
    }),
    shapeLayer('shp-dtn-barBot', 'Bottom Cinema Letterbox Bar', 'rectangle', cfg.width * 2.04, cfg.height * 0.75, cfg.width * 1.88, 130, {
      zIndex: 4,
      fill: '#000000',
    }),
    textLayer('txt-dtn-sub3', 'Movie Subtitle Left', cfg.width * 2.12, cfg.height * 0.78, cfg.width * 0.78, 70, '"the kind of evening you replay all week."', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 40,
      fontStyle: 'italic',
      color: '#fde047',
      textAlign: 'center',
    }),
    textLayer('txt-dtn-sub4', 'Director Credit Finale', cfg.width * 3.12, cfg.height * 0.78, cfg.width * 0.76, 68, 'DIRECTED BY LOVE // NO CUTS', {
      zIndex: 6,
      fontFamily: 'Bebas Neue',
      fontSize: 52,
      color: '#fef3c7',
      textAlign: 'center',
      letterSpacing: 4,
    }),
  ],

  // 3. 365 Days · Postcard & Stack (5 Slides, 4:5, Couples)
  'anniversary-core-memories': (cfg) => [
    // Slide 1: Fanned Triple Photo Card Stack
    imgLayer('img-ann-st1', 'Stack Back Left', cfg.width * 0.12, cfg.height * 0.24, cfg.width * 0.58, cfg.height * 0.46, PHOTOS.goldenLeaves, {
      zIndex: 1,
      rotation: -8,
      borderRadius: 18,
      borderWidth: 8,
      borderColor: '#ffffff',
      shadowBlur: 20,
      shadowColor: 'rgba(0,0,0,0.16)',
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 85 },
    }),
    imgLayer('img-ann-st2', 'Stack Back Right', cfg.width * 0.34, cfg.height * 0.24, cfg.width * 0.56, cfg.height * 0.46, PHOTOS.beachWalkSunshine, {
      zIndex: 2,
      rotation: 7,
      borderRadius: 18,
      borderWidth: 8,
      borderColor: '#ffffff',
      shadowBlur: 20,
      shadowColor: 'rgba(0,0,0,0.16)',
      adjustments: { activeLutId: '/assets/luts/travel142.png', lutIntensity: 85 },
    }),
    imgLayer('img-ann-st3', 'Stack Front Center', cfg.width * 0.22, cfg.height * 0.28, cfg.width * 0.58, cfg.height * 0.48, PHOTOS.coupleBeachTwilight, {
      zIndex: 3,
      rotation: -1.5,
      isPolaroid: true,
      polaroidCaption: '365 days of us',
      shadowBlur: 28,
      shadowColor: 'rgba(190, 24, 93, 0.2)',
      shadowOffsetY: 12,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 85 },
    }),
    textLayer('txt-ann-365', 'Big Anniversary Number', cfg.width * 0.08, cfg.height * 0.04, 340, 120, '365.', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 112,
      fontStyle: 'italic',
      color: '#1c1917',
    }),
    textLayer('txt-ann-s1end', 'Chapter Label', cfg.width * 0.38, cfg.height * 0.07, cfg.width * 0.52, 60, 'YEAR ONE · ANNIVERSARY', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#be185d',
      textAlign: 'right',
      letterSpacing: 2,
    }),

    // Slide 2 -> 3: Vintage Air-Mail Postcard spanning the seam
    shapeLayer('shp-ann-postcard', 'Postcard Cream Stock', 'rectangle', cfg.width * 1.08, cfg.height * 0.12, cfg.width * 1.84, cfg.height * 0.74, {
      zIndex: 1,
      fill: '#fffdf9',
      stroke: '#be185d',
      strokeWidth: 4,
      borderRadius: 16,
    }),
    shapeLayer('shp-ann-stamp', 'Air Mail Stamp Box', 'rectangle', cfg.width * 1.72, cfg.height * 0.16, 170, 200, {
      zIndex: 3,
      fill: '#fdf2f4',
      stroke: '#9f1239',
      strokeWidth: 3,
      strokeStyle: 'dashed',
      borderRadius: 6,
    }),
    textLayer('txt-ann-stamptxt', 'Postage Stamp Copy', cfg.width * 1.73, cfg.height * 0.21, 150, 95, 'AIR MAIL\nFOREVER\n❤', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#9f1239',
      textAlign: 'center',
      lineHeight: 1.3,
    }),
    textLayer('txt-ann-pcnote', 'Postcard Love Letter', cfg.width * 1.14, cfg.height * 0.22, cfg.width * 0.54, 480, 'Dear favorite person,\n\nLooking back at every\nrandom Tuesday coffee run\nand late sunset walk —\nwould still choose you\nevery single time.', {
      zIndex: 6,
      fontFamily: 'Courier Prime',
      fontSize: 30,
      color: '#292524',
      lineHeight: 1.45,
    }),
    imgLayer('img-ann-pcphoto', 'Postcard Photo Window', cfg.width * 2.08, cfg.height * 0.17, cfg.width * 0.78, cfg.height * 0.64, PHOTOS.coupleBouquetWalk, {
      zIndex: 3,
      borderRadius: 14,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),

    // Slide 4: 1+2 Bento Collage + Note Block
    imgLayer('img-ann-b1', 'Bento Tall Left', cfg.width * 3.08, cfg.height * 0.1, cfg.width * 0.42, cfg.height * 0.78, PHOTOS.coffeeFlowersBook, {
      zIndex: 2,
      borderRadius: 20,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 85 },
    }),
    imgLayer('img-ann-b2', 'Bento Top Right', cfg.width * 3.54, cfg.height * 0.1, cfg.width * 0.38, cfg.height * 0.36, PHOTOS.roseBouquetHands, {
      zIndex: 2,
      borderRadius: 20,
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 85 },
    }),
    shapeLayer('shp-ann-bcard', 'Bento Dark Love Card', 'rectangle', cfg.width * 3.54, cfg.height * 0.49, cfg.width * 0.38, cfg.height * 0.39, {
      zIndex: 2,
      fill: '#1c1917',
      borderRadius: 22,
    }),
    textLayer('txt-ann-blist', 'Bento Reasons Copy', cfg.width * 3.57, cfg.height * 0.54, cfg.width * 0.32, 340, 'REASONS YOU ARE HOME:\n• your laugh\n• your playlists\n• patience & kindness\n• saving the last bite', {
      zIndex: 6,
      fontFamily: 'Courier Prime',
      fontSize: 25,
      color: '#fef3c7',
      lineHeight: 1.48,
    }),

    // Slide 5: Coastal Sunset Finale
    imgLayer('img-ann-5', 'Horizon Sunset Finale', cfg.width * 4.12, cfg.height * 0.12, cfg.width * 0.76, cfg.height * 0.62, PHOTOS.amalfiSunset, {
      zIndex: 2,
      borderRadius: 28,
      borderWidth: 10,
      borderColor: '#ffffff',
      shadowBlur: 24,
      shadowColor: 'rgba(0,0,0,0.16)',
      shadowOffsetY: 10,
      adjustments: { activeLutId: '/assets/luts/cin52.png', lutIntensity: 80 },
    }),
    textLayer('txt-ann-end', 'Year Two Cursive', cfg.width * 4.1, cfg.height * 0.79, cfg.width * 0.8, 90, "here's to every chapter ahead.", {
      zIndex: 6,
      fontFamily: 'Pinyon Script',
      fontSize: 64,
      color: '#be185d',
      textAlign: 'center',
    }),
  ],

  // 4. Bow Locket & Camellia Diary (4 Slides, 4:5, Coquette)
  'coquette-ribbon-diary': (cfg) => [
    // Slide 1: Constructed Pastel Bow + Oval Cameo + Dress Rack
    imgLayer('img-coq-1', 'Linen Wardrobe Base', cfg.width * 0.12, cfg.height * 0.22, cfg.width * 0.98, cfg.height * 0.6, PHOTOS.wardrobeCouture, {
      zIndex: 1,
      borderRadius: 28,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 85, warmth: 8 },
    }),
    imgLayer('img-coq-cameo', 'Camellia Cameo Locket', cfg.width * 0.06, cfg.height * 0.56, 260, 330, PHOTOS.pinkCamellia, {
      zIndex: 3,
      borderRadius: 999,
      borderWidth: 8,
      borderColor: '#fdf2f6',
      shadowBlur: 20,
      shadowColor: 'rgba(190, 24, 93, 0.2)',
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    shapeLayer('shp-coq-bowL', 'Ribbon Bow Left Wing', 'triangle', cfg.width * 0.72, cfg.height * 0.055, 68, 68, {
      zIndex: 5,
      rotation: 90,
      fill: '#f472b6',
    }),
    shapeLayer('shp-coq-bowR', 'Ribbon Bow Right Wing', 'triangle', cfg.width * 0.785, cfg.height * 0.055, 68, 68, {
      zIndex: 5,
      rotation: -90,
      fill: '#f472b6',
    }),
    shapeLayer('shp-coq-knot', 'Ribbon Center Knot', 'circle', cfg.width * 0.766, cfg.height * 0.064, 38, 38, {
      zIndex: 6,
      fill: '#db2777',
    }),
    textLayer('txt-coq-title', 'Coquette Heading', cfg.width * 0.08, cfg.height * 0.05, cfg.width * 0.62, 120, 'soft mornings', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 94,
      fontStyle: 'italic',
      color: '#831843',
    }),
    textLayer('txt-coq-sub1', 'Diary Sub', cfg.width * 0.34, cfg.height * 0.87, cfg.width * 0.58, 56, 'chapter four · pressed blooms', {
      zIndex: 6,
      fontFamily: 'Homemade Apple',
      fontSize: 28,
      color: '#be185d',
      textAlign: 'right',
    }),

    // Slide 2: Books + Flowers Polaroid + Scallop Quote
    imgLayer('img-coq-2', 'Reading Morning Polaroid', cfg.width * 1.24, cfg.height * 0.14, cfg.width * 0.66, cfg.height * 0.54, PHOTOS.coffeeFlowersBook, {
      zIndex: 2,
      rotation: -2.5,
      isPolaroid: true,
      polaroidCaption: 'tulips & chapters',
      shadowBlur: 24,
      shadowColor: 'rgba(131, 24, 67, 0.16)',
      shadowOffsetY: 12,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 85 },
    }),
    textLayer('txt-coq-s2', 'Journal Lines', cfg.width * 1.22, cfg.height * 0.77, cfg.width * 0.72, 95, 'fresh flowers on the table &\nquiet playlists before noon', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 36,
      fontStyle: 'italic',
      color: '#831843',
      textAlign: 'center',
    }),

    // Slide 3: Vanity Bottles Arch + Speech Bubble
    shapeLayer('shp-coq-speech', 'Note Bubble', 'speech', cfg.width * 2.12, cfg.height * 0.06, 360, 120, {
      zIndex: 5,
      fill: '#ffffff',
      stroke: '#f472b6',
      strokeWidth: 4,
    }),
    textLayer('txt-coq-s3', 'Bubble Copy', cfg.width * 2.15, cfg.height * 0.08, 300, 70, 'little daily luxuries', {
      zIndex: 6,
      fontFamily: 'Caveat',
      fontSize: 36,
      fontWeight: '700',
      color: '#be185d',
      textAlign: 'center',
    }),
    imgLayer('img-coq-3', 'Apothecary Vanity Tray', cfg.width * 2.14, cfg.height * 0.19, cfg.width * 1.06, cfg.height * 0.58, PHOTOS.skincareBottles, {
      zIndex: 1,
      borderRadius: 28,
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 82 },
    }),

    // Slide 4: Roses Bouquets + Signoff
    imgLayer('img-coq-4', 'Roses Close-Up', cfg.width * 3.32, cfg.height * 0.18, cfg.width * 0.56, cfg.height * 0.52, PHOTOS.roseBouquetHands, {
      zIndex: 2,
      rotation: 3.5,
      isPolaroid: true,
      polaroidCaption: 'keep what is tender',
      shadowBlur: 24,
      shadowColor: 'rgba(131, 24, 67, 0.18)',
      shadowOffsetY: 10,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    shapeLayer('shp-coq-star4', 'Sparkle Star', 'star', cfg.width * 3.14, cfg.height * 0.8, 66, 66, {
      zIndex: 6,
      fill: '#f472b6',
    }),
    textLayer('txt-coq-s4', 'Signoff', cfg.width * 3.22, cfg.height * 0.81, cfg.width * 0.68, 80, 'save this mood for later', {
      zIndex: 6,
      fontFamily: 'Homemade Apple',
      fontSize: 30,
      color: '#831843',
    }),
  ],

  // 5. Monthly Bento & 35mm Strip (5 Slides, 4:5, Photo Dump)
  'month-photo-dump': (cfg) => [
    // Slide 1: 1+2 Asymmetric Bento Grid
    textLayer('txt-dmp-title', 'Lately Title', cfg.width * 0.08, cfg.height * 0.04, cfg.width * 0.62, 110, 'lately.', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 102,
      fontStyle: 'italic',
      color: '#292524',
    }),
    textLayer('txt-dmp-tag', 'Month Pill', cfg.width * 0.64, cfg.height * 0.06, 290, 50, 'DEC ARCHIVE', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#faf6f0',
      backgroundColor: '#92400e',
      backgroundPadding: 12,
      borderRadius: 999,
      textAlign: 'center',
    }),
    imgLayer('img-dmp-b1', 'Bento Tall Left', cfg.width * 0.08, cfg.height * 0.16, cfg.width * 0.44, cfg.height * 0.72, PHOTOS.coffeeFlowersBook, {
      zIndex: 1,
      borderRadius: 20,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 85 },
    }),
    imgLayer('img-dmp-b2', 'Bento Top Right', cfg.width * 0.55, cfg.height * 0.16, cfg.width * 0.37, cfg.height * 0.34, PHOTOS.icedMatcha, {
      zIndex: 1,
      borderRadius: 20,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    imgLayer('img-dmp-b3', 'Bento Bottom Right', cfg.width * 0.55, cfg.height * 0.53, cfg.width * 0.37, cfg.height * 0.35, PHOTOS.pinkCamellia, {
      zIndex: 1,
      borderRadius: 20,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 85 },
    }),

    // Slide 2 -> 3: Giant Seam-Bridge Numeral "12." + Sunlight Walk + Vinyl
    imgLayer('img-dmp-2', 'Beach Walk Panorama', cfg.width * 1.1, cfg.height * 0.14, cfg.width * 0.8, cfg.height * 0.6, PHOTOS.beachWalkSunshine, {
      zIndex: 1,
      borderRadius: 22,
      adjustments: { activeLutId: '/assets/luts/travel142.png', lutIntensity: 85 },
    }),
    textLayer('txt-dmp-num', 'Giant Seam Numeral', cfg.width * 1.86, cfg.height * 0.36, 360, 260, '12.', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 220,
      fontStyle: 'italic',
      color: '#92400e',
    }),
    imgLayer('img-dmp-3', 'Spinning Records', cfg.width * 2.18, cfg.height * 0.22, cfg.width * 0.72, cfg.height * 0.56, PHOTOS.vinylPlayer, {
      zIndex: 2,
      borderRadius: 22,
      borderWidth: 8,
      borderColor: '#ffffff',
      shadowBlur: 24,
      shadowColor: 'rgba(0,0,0,0.14)',
      shadowOffsetY: 10,
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 85 },
    }),
    textLayer('txt-dmp-3sub', 'Vinyl Note', cfg.width * 2.18, cfg.height * 0.82, cfg.width * 0.72, 68, 'soundtracks on heavy rotation', {
      zIndex: 6,
      fontFamily: 'Homemade Apple',
      fontSize: 32,
      color: '#44403c',
      textAlign: 'center',
    }),

    // Slide 4 -> 5: Horizontal 35mm 3-Frame Film Strip
    shapeLayer('shp-dmp-strip', 'Film Strip Backdrop', 'rectangle', cfg.width * 3.08, cfg.height * 0.14, cfg.width * 1.84, cfg.height * 0.52, {
      zIndex: 1,
      fill: '#1c1917',
      borderRadius: 16,
    }),
    imgLayer('img-dmp-s4a', 'Strip Slot 1', cfg.width * 3.12, cfg.height * 0.18, cfg.width * 0.54, cfg.height * 0.44, PHOTOS.icedCoffeeCup, {
      zIndex: 2,
      borderRadius: 8,
      adjustments: { activeLutId: '/assets/luts/vin102.png', lutIntensity: 85 },
    }),
    imgLayer('img-dmp-s4b', 'Strip Slot 2', cfg.width * 3.7, cfg.height * 0.18, cfg.width * 0.56, cfg.height * 0.44, PHOTOS.amalfiSunset, {
      zIndex: 2,
      borderRadius: 8,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    imgLayer('img-dmp-s4c', 'Strip Slot 3', cfg.width * 4.3, cfg.height * 0.18, cfg.width * 0.58, cfg.height * 0.44, PHOTOS.vintageCamera, {
      zIndex: 2,
      borderRadius: 8,
      adjustments: { activeLutId: '/assets/luts/retro4.png', lutIntensity: 85 },
    }),
    textLayer('txt-dmp-list4', 'Month Summary Notes', cfg.width * 3.12, cfg.height * 0.74, cfg.width * 0.74, 140, '01. slow mornings\n02. too many iced matchas\n03. late sunset drives', {
      zIndex: 6,
      fontFamily: 'Courier Prime',
      fontSize: 30,
      color: '#292524',
      lineHeight: 1.38,
    }),
    textLayer('txt-dmp-5', 'Ending Signoff', cfg.width * 4.1, cfg.height * 0.76, cfg.width * 0.8, 90, 'until next month', {
      zIndex: 6,
      fontFamily: 'Pinyon Script',
      fontSize: 68,
      color: '#92400e',
      textAlign: 'center',
    }),
  ],

  // 6. Digicam Viewfinder HUD (4 Slides, 4:5, Digicam)
  'y2k-digicam-flash': (cfg) => [
    imgLayer('img-digi-1', 'Flash Neon Opener', cfg.width * 0.08, cfg.height * 0.14, cfg.width * 0.84, cfg.height * 0.68, PHOTOS.nightNeon, {
      zIndex: 1,
      borderRadius: 8,
      borderWidth: 3,
      borderColor: '#d4d4d8',
      adjustments: { activeLutId: '/assets/luts/vin102.png', lutIntensity: 95, contrast: 22, grain: 28 },
    }),
    shapeLayer('shp-digi-recDot', 'REC Red Indicator', 'circle', cfg.width * 0.09, cfg.height * 0.055, 28, 28, {
      zIndex: 6,
      fill: '#ef4444',
    }),
    textLayer('txt-digi-rec', 'REC Telemetry', cfg.width * 0.14, cfg.height * 0.045, 580, 56, 'REC  [ F2.8  1/60s  ISO 800 ]', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#e4e4e7',
      letterSpacing: 2,
    }),
    shapeLayer('shp-digi-vf1', 'Focus Lock Bracket', 'rectangle', cfg.width * 0.34, cfg.height * 0.36, cfg.width * 0.32, cfg.height * 0.24, {
      zIndex: 4,
      fill: 'transparent',
      stroke: '#4ade80',
      strokeWidth: 3,
      strokeStyle: 'dashed',
    }),
    textLayer('txt-digi-stamp1', 'LCD Date Stamp', cfg.width * 0.42, cfg.height * 0.74, cfg.width * 0.46, 60, "12 09 '26", {
      zIndex: 6,
      fontFamily: 'Digital-7 Mono',
      fontSize: 44,
      color: '#ff8c24',
      textAlign: 'right',
      letterSpacing: 4,
      shadowBlur: 12,
      shadowColor: 'rgba(255, 140, 36, 0.65)',
    }),

    imgLayer('img-digi-2', 'Night Walk Span', cfg.width * 1.15, cfg.height * 0.16, cfg.width * 1.55, cfg.height * 0.66, PHOTOS.alleyLights, {
      zIndex: 1,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: 'rgba(255,255,255,0.28)',
      adjustments: { activeLutId: '/assets/luts/cin82.png', lutIntensity: 95, vibrance: 18, grain: 22 },
    }),
    textLayer('txt-digi-title2', 'Big Digicam Title', cfg.width * 1.12, cfg.height * 0.05, cfg.width * 0.9, 90, 'AFTER MIDNIGHT FILM', {
      zIndex: 6,
      fontFamily: 'Bebas Neue',
      fontSize: 78,
      color: '#fafafa',
      letterSpacing: 4,
    }),
    textLayer('txt-digi-stamp2', 'Frame Counter', cfg.width * 2.15, cfg.height * 0.86, cfg.width * 0.75, 56, 'IMG_0492.JPG  [ 35MM ]', {
      zIndex: 6,
      fontFamily: 'Digital-7 Mono',
      fontSize: 34,
      color: '#ff8c24',
      letterSpacing: 3,
    }),

    imgLayer('img-digi-4', 'Camera Object', cfg.width * 3.12, cfg.height * 0.16, cfg.width * 0.76, cfg.height * 0.62, PHOTOS.vintageCamera, {
      zIndex: 2,
      rotation: -2,
      borderRadius: 14,
      borderWidth: 4,
      borderColor: '#e4e4e7',
      adjustments: { activeLutId: '/assets/luts/edgy22.png', lutIntensity: 90, grain: 26 },
    }),
    textLayer('txt-digi-end', 'Finale Stamp', cfg.width * 3.12, cfg.height * 0.83, cfg.width * 0.76, 68, 'NO RETAKES · JUST FLASH', {
      zIndex: 6,
      fontFamily: 'Bebas Neue',
      fontSize: 56,
      color: '#ff8c24',
      textAlign: 'center',
      letterSpacing: 4,
    }),
  ],

  // 7. Broadsheet Fashion Times (4 Slides, 4:5, Editorial)
  'paris-editorial': (cfg) => [
    // Slide 1: Newspaper Front Page
    shapeLayer('shp-news-rule1', 'Masthead Top Rule', 'line', cfg.width * 0.06, cfg.height * 0.05, cfg.width * 0.88, 12, {
      zIndex: 4,
      fill: '#1c1917',
      strokeWidth: 4,
    }),
    textLayer('txt-news-mast', 'Broadsheet Masthead', cfg.width * 0.06, cfg.height * 0.07, cfg.width * 0.88, 110, 'THE SUNDAY ARCHIVE', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 82,
      color: '#1c1917',
      textAlign: 'center',
    }),
    shapeLayer('shp-news-rule2', 'Masthead Bottom Rule', 'line', cfg.width * 0.06, cfg.height * 0.16, cfg.width * 0.88, 10, {
      zIndex: 4,
      fill: '#1c1917',
      strokeWidth: 2,
    }),
    textLayer('txt-news-meta', 'Edition Strip', cfg.width * 0.06, cfg.height * 0.175, cfg.width * 0.88, 42, 'NO. 08   ·   WINTER TAILORING & FORM   ·   PARIS', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 20,
      color: '#57534e',
      textAlign: 'center',
      letterSpacing: 2,
    }),
    imgLayer('img-ed-1', 'Column Left Photo', cfg.width * 0.06, cfg.height * 0.23, cfg.width * 0.54, cfg.height * 0.67, PHOTOS.museumHall, {
      zIndex: 1,
      adjustments: { activeLutId: '/assets/luts/bwlut.png', lutIntensity: 92 },
    }),
    textLayer('txt-ed-colhead', 'Column Headline', cfg.width * 0.63, cfg.height * 0.24, cfg.width * 0.31, 210, 'QUIET\nLUXURY\nIN STONE', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 54,
      fontStyle: 'italic',
      color: '#1c1917',
      lineHeight: 1.0,
    }),
    textLayer('txt-ed-colbody', 'Column Article Body', cfg.width * 0.63, cfg.height * 0.45, cfg.width * 0.31, 460, 'Clean silhouettes,\nlimestone halls,\nand linen tailored\nto catch late light.\n\nTurn the page for\nseasonal looks.', {
      zIndex: 6,
      fontFamily: 'Courier Prime',
      fontSize: 24,
      color: '#44403c',
      lineHeight: 1.4,
    }),

    // Slide 2 -> 3: 50/50 High Contrast Split Spread
    shapeLayer('shp-ed-darkHalf', 'Noir Left Typography Block', 'rectangle', cfg.width * 1.04, cfg.height * 0.08, cfg.width * 0.92, cfg.height * 0.84, {
      zIndex: 1,
      fill: '#1c1917',
    }),
    textLayer('txt-ed-pull', 'Giant Pull Quote', cfg.width * 1.12, cfg.height * 0.28, cfg.width * 0.76, 420, '"Dress for\nthe mood\nyou want\nto keep."', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 78,
      fontStyle: 'italic',
      color: '#fafaf9',
      lineHeight: 1.05,
    }),
    imgLayer('img-ed-3', 'Editorial Right Look', cfg.width * 2.04, cfg.height * 0.08, cfg.width * 0.88, cfg.height * 0.84, PHOTOS.wardrobeCouture, {
      zIndex: 2,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),

    // Slide 4: Closing Street Silhouette + Page Stamp
    imgLayer('img-ed-4', 'Finale Skyline', cfg.width * 3.12, cfg.height * 0.14, cfg.width * 0.76, cfg.height * 0.66, PHOTOS.cityNoir, {
      zIndex: 2,
      adjustments: { activeLutId: '/assets/luts/BW34.png', lutIntensity: 92, grain: 14 },
    }),
    textLayer('txt-ed-pg4', 'Colophon Footer', cfg.width * 3.12, cfg.height * 0.84, cfg.width * 0.76, 56, 'EDITION 04   ·   FIN.', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#1c1917',
      textAlign: 'center',
      letterSpacing: 3,
    }),
  ],

  // 8. OOTD Spec Sheet & 5-Star (3 Slides, 4:5, Lifestyle)
  'grwm-outfit-check': (cfg) => [
    imgLayer('img-grwm-1', 'Boutique Rack Bleed', cfg.width * 0.08, cfg.height * 0.18, cfg.width * 1.02, cfg.height * 0.66, PHOTOS.wardrobeCouture, {
      zIndex: 1,
      borderRadius: 26,
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 85 },
    }),
    imgLayer('img-grwm-mini', 'Accessory Crop', cfg.width * 0.64, cfg.height * 0.62, 290, 290, PHOTOS.pinkCamellia, {
      zIndex: 3,
      borderRadius: 999,
      borderWidth: 8,
      borderColor: '#fefce8',
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 85 },
    }),
    textLayer('txt-grwm-pill', 'Tag Badge', cfg.width * 0.08, cfg.height * 0.05, 290, 64, "TODAY'S FIT", {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 26,
      color: '#fefce8',
      backgroundColor: '#713f12',
      backgroundPadding: 14,
      borderRadius: 999,
      textAlign: 'center',
    }),
    textLayer('txt-grwm-sub', 'Handwritten Sub', cfg.width * 0.08, cfg.height * 0.88, cfg.width * 0.68, 68, 'grwm for coffee & errands', {
      zIndex: 6,
      fontFamily: 'Caveat',
      fontSize: 44,
      fontWeight: '700',
      color: '#713f12',
    }),

    imgLayer('img-grwm-2', 'Scent & Vanity Detail', cfg.width * 1.18, cfg.height * 0.1, cfg.width * 0.72, cfg.height * 0.5, PHOTOS.skincareBottles, {
      zIndex: 2,
      borderRadius: 22,
      borderWidth: 8,
      borderColor: '#ffffff',
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 80 },
    }),
    shapeLayer('shp-grwm-card', 'OOTD Spec Card', 'rectangle', cfg.width * 1.16, cfg.height * 0.64, cfg.width * 0.74, 340, {
      zIndex: 2,
      fill: '#ffffff',
      stroke: '#fde047',
      strokeWidth: 3,
      borderRadius: 22,
    }),
    textLayer('txt-grwm-notes', 'Fit Spec List', cfg.width * 1.2, cfg.height * 0.68, cfg.width * 0.66, 260, 'FIT BREAKDOWN\n• LAYER: cream oversized linen\n• SCENT: warm vanilla & white tea\n• NOTE: soft film grain', {
      zIndex: 6,
      fontFamily: 'Courier Prime',
      fontSize: 28,
      color: '#451a03',
      lineHeight: 1.42,
    }),

    imgLayer('img-grwm-3', 'Cozy Final Matcha Shot', cfg.width * 2.12, cfg.height * 0.14, cfg.width * 0.76, cfg.height * 0.56, PHOTOS.icedMatcha, {
      zIndex: 2,
      borderRadius: 26,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    shapeLayer('shp-grwm-s1', 'Rating Star 1', 'star', cfg.width * 2.24, cfg.height * 0.74, 58, 58, { zIndex: 6, fill: '#eab308' }),
    shapeLayer('shp-grwm-s2', 'Rating Star 2', 'star', cfg.width * 2.34, cfg.height * 0.74, 58, 58, { zIndex: 6, fill: '#eab308' }),
    shapeLayer('shp-grwm-s3', 'Rating Star 3', 'star', cfg.width * 2.44, cfg.height * 0.74, 58, 58, { zIndex: 6, fill: '#eab308' }),
    shapeLayer('shp-grwm-s4', 'Rating Star 4', 'star', cfg.width * 2.54, cfg.height * 0.74, 58, 58, { zIndex: 6, fill: '#eab308' }),
    shapeLayer('shp-grwm-s5', 'Rating Star 5', 'star', cfg.width * 2.64, cfg.height * 0.74, 58, 58, { zIndex: 6, fill: '#eab308' }),
    textLayer('txt-grwm-rate', 'Final Rating', cfg.width * 2.12, cfg.height * 0.82, cfg.width * 0.76, 70, 'comfort level: 10 / 10', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 58,
      fontStyle: 'italic',
      color: '#713f12',
      textAlign: 'center',
    }),
  ],

  // 9. Matcha Cafe Split & Books (3 Slides, 1:1, Lifestyle)
  'golden-matcha-morning': (cfg) => [
    // Slide 1: Split moss sidebar + matcha & hojicha photography
    shapeLayer('shp-mat-side', 'Sage Moss Sidebar', 'rectangle', 0, 0, cfg.width * 0.34, cfg.height, {
      zIndex: 1,
      fill: '#3f4f3c',
    }),
    textLayer('txt-mat-time', 'Morning Stamp', cfg.width * 0.04, cfg.height * 0.08, cfg.width * 0.26, 80, '07:30\nAM', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 34,
      color: '#eef2ea',
      lineHeight: 1.15,
    }),
    textLayer('txt-mat-vert', 'Morning Editorial', cfg.width * 0.04, cfg.height * 0.62, cfg.width * 0.28, 220, 'morning\npages &\nmatcha.', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 64,
      fontStyle: 'italic',
      color: '#dce5d5',
      lineHeight: 0.96,
    }),
    imgLayer('img-mat-1', 'Matcha Table Hero', cfg.width * 0.34, 0, cfg.width * 0.78, cfg.height, PHOTOS.icedMatcha, {
      zIndex: 2,
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 80 },
    }),

    imgLayer('img-mat-2', 'Novel & Tulips Frame', cfg.width * 1.18, cfg.height * 0.14, cfg.width * 0.68, cfg.height * 0.62, PHOTOS.coffeeFlowersBook, {
      zIndex: 2,
      borderRadius: 20,
      borderWidth: 10,
      borderColor: '#ffffff',
      shadowBlur: 24,
      shadowColor: 'rgba(63, 79, 60, 0.16)',
      shadowOffsetY: 10,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 85 },
    }),
    textLayer('txt-mat-2', 'Chapter Caption', cfg.width * 1.18, cfg.height * 0.82, cfg.width * 0.68, 68, 'chapter four: offline mornings', {
      zIndex: 6,
      fontFamily: 'Homemade Apple',
      fontSize: 30,
      color: '#3f4f3c',
      textAlign: 'center',
    }),

    imgLayer('img-mat-3', 'Leaf Circular Portal', cfg.width * 2.18, cfg.height * 0.12, cfg.width * 0.64, cfg.height * 0.64, PHOTOS.goldenLeaves, {
      zIndex: 2,
      borderRadius: 999,
      borderWidth: 8,
      borderColor: '#3f4f3c',
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 90 },
    }),
    textLayer('txt-mat-3', 'Calm Closing Line', cfg.width * 2.1, cfg.height * 0.82, cfg.width * 0.8, 70, 'before notifications begin.', {
      zIndex: 6,
      fontFamily: 'Courier Prime',
      fontSize: 30,
      color: '#3f4f3c',
      textAlign: 'center',
    }),
  ],

  // 10. Riviera Postmark & Surf (3 Slides, 4:5, Travel)
  'girl-trip-postcard': (cfg) => [
    imgLayer('img-trv-1', 'Surf Coastline Span', cfg.width * 0.1, cfg.height * 0.18, cfg.width * 1.24, cfg.height * 0.64, PHOTOS.beachWalkSunshine, {
      zIndex: 1,
      borderRadius: 24,
      adjustments: { activeLutId: '/assets/luts/cin52.png', lutIntensity: 86, warmth: 8 },
    }),
    shapeLayer('shp-trv-seal', 'Postmark Ink Ring', 'circle', cfg.width * 0.72, cfg.height * 0.06, 175, 175, {
      zIndex: 5,
      fill: 'rgba(240, 247, 252, 0.88)',
      stroke: '#0369a1',
      strokeWidth: 4,
      strokeStyle: 'dashed',
    }),
    textLayer('txt-trv-seal', 'Postmark Copy', cfg.width * 0.73, cfg.height * 0.105, 155, 80, 'POSITANO\nAUG · 26', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#0369a1',
      textAlign: 'center',
    }),
    textLayer('txt-trv-title', 'Coast Headline', cfg.width * 0.08, cfg.height * 0.06, cfg.width * 0.62, 100, 'SUMMER BY SEA', {
      zIndex: 6,
      fontFamily: 'Bebas Neue',
      fontSize: 82,
      color: '#0c4a6e',
      letterSpacing: 6,
    }),
    textLayer('txt-trv-sub', 'Postcard Coord', cfg.width * 0.08, cfg.height * 0.86, cfg.width * 0.82, 64, '40.63° N // COASTAL DIARY', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 26,
      color: '#0369a1',
      letterSpacing: 3,
    }),

    imgLayer('img-trv-2', 'Cliffside Polaroid', cfg.width * 1.54, cfg.height * 0.2, cfg.width * 0.74, cfg.height * 0.58, PHOTOS.amalfiSunset, {
      zIndex: 3,
      rotation: -4,
      isPolaroid: true,
      polaroidCaption: 'salt air & late ferries',
      shadowBlur: 28,
      shadowColor: 'rgba(0,0,0,0.2)',
      shadowOffsetY: 14,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 90 },
    }),
    imgLayer('img-trv-3', 'Ocean Horizon Final', cfg.width * 2.16, cfg.height * 0.14, cfg.width * 0.72, cfg.height * 0.64, PHOTOS.oceanWave, {
      zIndex: 1,
      borderRadius: 24,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    shapeLayer('shp-trv-dia', 'Compass Diamond', 'diamond', cfg.width * 2.48, cfg.height * 0.83, 64, 64, {
      zIndex: 6,
      fill: '#0284c7',
    }),
  ],

  // 11. Noir Exhibition 01 · 03 (3 Slides, 4:5, Minimal)
  'after-hours-mono': (cfg) => [
    imgLayer('img-mon-1', 'Mono Skyline Span', cfg.width * 0.12, cfg.height * 0.2, cfg.width * 1.48, cfg.height * 0.62, PHOTOS.cityNoir, {
      zIndex: 1,
      borderRadius: 8,
      borderWidth: 1,
      borderColor: '#52525b',
      adjustments: { activeLutId: '/assets/luts/BW34.png', lutIntensity: 100, contrast: 28, grain: 22 },
    }),
    textLayer('txt-mon-01', 'Index 01', cfg.width * 0.08, cfg.height * 0.06, 220, 90, '01', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 84,
      fontStyle: 'italic',
      color: '#f4f4f5',
    }),
    textLayer('txt-mon-title', 'Title Noir', cfg.width * 0.08, cfg.height * 0.86, cfg.width * 0.84, 64, 'NIGHTFALL ARCHIVE · HIGH SPEED 400', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#a1a1aa',
      letterSpacing: 3,
    }),

    imgLayer('img-mon-2', 'Cinema Frame', cfg.width * 1.85, cfg.height * 0.24, cfg.width * 0.75, cfg.height * 0.54, PHOTOS.cinemaFrame, {
      zIndex: 2,
      borderRadius: 10,
      borderWidth: 2,
      borderColor: '#d4d4d8',
      adjustments: { activeLutId: '/assets/luts/bwlut.png', lutIntensity: 100, contrast: 20 },
    }),
    textLayer('txt-mon-02', 'Index 02', cfg.width * 1.1, cfg.height * 0.06, 220, 90, '02', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 84,
      fontStyle: 'italic',
      color: '#f4f4f5',
    }),

    imgLayer('img-mon-3', 'Stone Light Finale', cfg.width * 2.12, cfg.height * 0.16, cfg.width * 0.76, cfg.height * 0.64, PHOTOS.museumHall, {
      zIndex: 2,
      borderRadius: 10,
      adjustments: { activeLutId: '/assets/luts/BW34.png', lutIntensity: 100, contrast: 24 },
    }),
    textLayer('txt-mon-03', 'Index 03', cfg.width * 2.1, cfg.height * 0.06, 220, 90, '03', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 84,
      fontStyle: 'italic',
      color: '#f4f4f5',
    }),
  ],

  // 12. Espresso Club & Vinyl Bar (4 Slides, 4:5, Lifestyle)
  'cherry-espresso-bar': (cfg) => [
    imgLayer('img-chr-1', 'Iced Espresso Opener', cfg.width * 0.1, cfg.height * 0.19, cfg.width * 1.04, cfg.height * 0.62, PHOTOS.icedCoffeeCup, {
      zIndex: 1,
      borderRadius: 28,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 88, warmth: 8 },
    }),
    textLayer('txt-chr-title', 'Espresso Title', cfg.width * 0.08, cfg.height * 0.04, cfg.width * 0.76, 175, 'cherry\nespresso', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 86,
      fontStyle: 'italic',
      color: '#fef3c7',
      lineHeight: 0.96,
    }),
    shapeLayer('shp-chr-heart', 'Cherry Heart', 'heart', cfg.width * 0.8, cfg.height * 0.07, 72, 72, {
      zIndex: 6,
      fill: '#be123c',
    }),
    textLayer('txt-chr-pill', 'Cafe Club Pill', cfg.width * 0.08, cfg.height * 0.86, 320, 58, 'PM COFFEE CLUB', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#fff1f2',
      backgroundColor: '#be123c',
      backgroundPadding: 14,
      borderRadius: 999,
      textAlign: 'center',
    }),

    imgLayer('img-chr-2', 'Candle Dinner Polaroid', cfg.width * 1.24, cfg.height * 0.14, cfg.width * 0.64, cfg.height * 0.52, PHOTOS.dinnerWinePasta, {
      zIndex: 2,
      rotation: -3,
      isPolaroid: true,
      polaroidCaption: 'corner booth · 7 pm',
      shadowBlur: 28,
      shadowColor: 'rgba(0,0,0,0.45)',
      shadowOffsetY: 12,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 85 },
    }),
    textLayer('txt-chr-receipt', 'Cafe Receipt', cfg.width * 1.2, cfg.height * 0.74, cfg.width * 0.74, 150, '01x iced oat americano\n01x artisanal truffle pasta\n20:10 · by candlelight', {
      zIndex: 6,
      fontFamily: 'Courier Prime',
      fontSize: 28,
      color: '#fde68a',
      lineHeight: 1.38,
    }),

    imgLayer('img-chr-3', 'Coffee Overhead Spread', cfg.width * 2.1, cfg.height * 0.22, cfg.width * 1.06, cfg.height * 0.54, PHOTOS.coffeeOverhead, {
      zIndex: 1,
      borderRadius: 24,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    shapeLayer('shp-chr-star', 'Cherry Star', 'star', cfg.width * 2.12, cfg.height * 0.09, 68, 68, {
      zIndex: 6,
      fill: '#be123c',
    }),
    textLayer('txt-chr-note3', 'Ambient Note', cfg.width * 2.22, cfg.height * 0.1, cfg.width * 0.7, 74, 'warm lighting & vinyl records', {
      zIndex: 6,
      fontFamily: 'Homemade Apple',
      fontSize: 32,
      color: '#fef3c7',
    }),

    imgLayer('img-chr-4', 'Vinyl Finale', cfg.width * 3.24, cfg.height * 0.16, cfg.width * 0.62, cfg.height * 0.54, PHOTOS.vinylPlayer, {
      zIndex: 2,
      borderRadius: 26,
      borderWidth: 3,
      borderColor: '#be123c',
      adjustments: { activeLutId: '/assets/luts/cin52.png', lutIntensity: 85 },
    }),
    textLayer('txt-chr-end', 'Espresso Signoff', cfg.width * 3.12, cfg.height * 0.78, cfg.width * 0.78, 86, 'sweetness in small doses.', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 46,
      fontStyle: 'italic',
      color: '#fef3c7',
      textAlign: 'center',
    }),
  ],

  // 13. Dual 4-Cut Photobooth Strips (4 Slides, 4:5, Photo Dump)
  'photobooth-strip-diary': (cfg) => [
    shapeLayer('shp-pb-strip', 'Photobooth Navy Strip', 'rectangle', cfg.width * 0.08, cfg.height * 0.06, cfg.width * 0.44, cfg.height * 0.88, {
      zIndex: 1,
      fill: '#0f172a',
      borderRadius: 18,
    }),
    imgLayer('img-pb-1a', '4-Cut Frame 1', cfg.width * 0.11, cfg.height * 0.09, cfg.width * 0.38, cfg.height * 0.17, PHOTOS.icedMatcha, {
      zIndex: 2,
      borderRadius: 6,
      adjustments: { activeLutId: '/assets/luts/vin102.png', lutIntensity: 80 },
    }),
    imgLayer('img-pb-1b', '4-Cut Frame 2', cfg.width * 0.11, cfg.height * 0.28, cfg.width * 0.38, cfg.height * 0.17, PHOTOS.pinkCamellia, {
      zIndex: 2,
      borderRadius: 6,
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 82 },
    }),
    imgLayer('img-pb-1c', '4-Cut Frame 3', cfg.width * 0.11, cfg.height * 0.47, cfg.width * 0.38, cfg.height * 0.17, PHOTOS.coupleBouquetWalk, {
      zIndex: 2,
      borderRadius: 6,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 82 },
    }),
    imgLayer('img-pb-1d', '4-Cut Frame 4', cfg.width * 0.11, cfg.height * 0.66, cfg.width * 0.38, cfg.height * 0.17, PHOTOS.beachWalkSunshine, {
      zIndex: 2,
      borderRadius: 6,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 80 },
    }),
    textLayer('txt-pb-stripfoot', 'Strip Label', cfg.width * 0.11, cfg.height * 0.86, cfg.width * 0.38, 46, 'LIFE4CUTS // 04', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#93c5fd',
      textAlign: 'center',
    }),
    textLayer('txt-pb-head', 'Photobooth Header', cfg.width * 0.56, cfg.height * 0.14, cfg.width * 0.4, 170, 'sunday\nbooth', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 82,
      fontStyle: 'italic',
      color: '#1e3a8a',
      lineHeight: 0.96,
    }),
    textLayer('txt-pb-note', 'Strip Handwritten', cfg.width * 0.56, cfg.height * 0.44, cfg.width * 0.38, 120, 'four quick flashes\nin the corner booth', {
      zIndex: 6,
      fontFamily: 'Homemade Apple',
      fontSize: 32,
      color: '#1d4ed8',
      lineHeight: 1.35,
    }),
    shapeLayer('shp-pb-burst', 'Sky Starburst', 'burst', cfg.width * 0.68, cfg.height * 0.72, 120, 120, {
      zIndex: 6,
      fill: '#60a5fa',
    }),

    imgLayer('img-pb-2', 'Book & Tulips Panorama', cfg.width * 1.1, cfg.height * 0.18, cfg.width * 1.18, cfg.height * 0.58, PHOTOS.coffeeFlowersBook, {
      zIndex: 1,
      borderRadius: 24,
      adjustments: { activeLutId: '/assets/luts/travel142.png', lutIntensity: 85 },
    }),
    textLayer('txt-pb-s2', 'Camera Roll Note', cfg.width * 1.12, cfg.height * 0.08, cfg.width * 0.78, 74, 'saved on the studio roll', {
      zIndex: 6,
      fontFamily: 'Caveat',
      fontSize: 44,
      fontWeight: '700',
      color: '#1e3a8a',
    }),
    imgLayer('img-pb-3', 'Flash Camera Polaroid', cfg.width * 2.36, cfg.height * 0.24, cfg.width * 0.56, cfg.height * 0.5, PHOTOS.vintageCamera, {
      zIndex: 2,
      rotation: 4,
      isPolaroid: true,
      polaroidCaption: 'flash test 02',
      shadowBlur: 24,
      shadowColor: 'rgba(0,0,0,0.16)',
      shadowOffsetY: 10,
      adjustments: { activeLutId: '/assets/luts/retro4.png', lutIntensity: 88 },
    }),

    imgLayer('img-pb-4', 'Bouquet Roses Final', cfg.width * 3.14, cfg.height * 0.14, cfg.width * 0.72, cfg.height * 0.6, PHOTOS.roseBouquetHands, {
      zIndex: 1,
      borderRadius: 24,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    textLayer('txt-pb-4', 'Archive Code', cfg.width * 3.12, cfg.height * 0.81, cfg.width * 0.76, 64, 'FRAME ARCHIVE № 04 · KEEP', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#1e3a8a',
      textAlign: 'center',
    }),
  ],

  // 14. Apothecary Ritual & Steps (4 Slides, 4:5, Lifestyle)
  'skincare-vanity-flatlay': (cfg) => [
    imgLayer('img-skn-1', 'Crystal Vanity Bottles', cfg.width * 0.08, cfg.height * 0.24, cfg.width * 1.02, cfg.height * 0.6, PHOTOS.skincareBottles, {
      zIndex: 1,
      borderRadius: 28,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    textLayer('txt-skn-pill', 'AM Badge', cfg.width * 0.08, cfg.height * 0.05, 250, 54, 'AM RITUAL', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#fff7ed',
      backgroundColor: '#9a3412',
      backgroundPadding: 12,
      borderRadius: 999,
      textAlign: 'center',
    }),
    textLayer('txt-skn-head', 'Routine Masthead', cfg.width * 0.08, cfg.height * 0.11, cfg.width * 0.84, 110, 'the morning glow ritual', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 74,
      fontStyle: 'italic',
      color: '#292524',
    }),

    imgLayer('img-skn-2', 'Step 1 Floral Dew', cfg.width * 1.24, cfg.height * 0.16, cfg.width * 0.64, cfg.height * 0.54, PHOTOS.pinkCamellia, {
      zIndex: 2,
      rotation: -2,
      borderRadius: 24,
      borderWidth: 8,
      borderColor: '#ffffff',
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 85 },
    }),
    textLayer('txt-skn-s2tag', 'Step 1 Badge', cfg.width * 1.14, cfg.height * 0.06, 320, 52, 'STEP 01 · HYDRATE', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#9a3412',
      backgroundColor: '#ffedd5',
      backgroundPadding: 10,
      borderRadius: 999,
      textAlign: 'center',
    }),
    textLayer('txt-skn-s2note', 'Step 1 Tip', cfg.width * 1.18, cfg.height * 0.77, cfg.width * 0.74, 115, 'rosewater mist + peptide serum\non damp skin before SPF', {
      zIndex: 6,
      fontFamily: 'Caveat',
      fontSize: 38,
      fontWeight: '700',
      color: '#44403c',
      lineHeight: 1.25,
    }),

    imgLayer('img-skn-3', 'Step 2 Golden Sun', cfg.width * 2.12, cfg.height * 0.16, cfg.width * 0.76, cfg.height * 0.56, PHOTOS.goldenLeaves, {
      zIndex: 1,
      borderRadius: 24,
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 88 },
    }),
    textLayer('txt-skn-s3tag', 'Step 2 Badge', cfg.width * 2.12, cfg.height * 0.06, 340, 52, 'STEP 02 · SEAL & SPF', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#9a3412',
      backgroundColor: '#ffedd5',
      backgroundPadding: 10,
      borderRadius: 999,
      textAlign: 'center',
    }),
    shapeLayer('shp-skn-star', 'Glow Sparkle', 'star', cfg.width * 2.14, cfg.height * 0.77, 68, 68, {
      zIndex: 6,
      fill: '#d97706',
    }),
    textLayer('txt-skn-s3note', 'SPF Note', cfg.width * 2.23, cfg.height * 0.78, cfg.width * 0.68, 70, 'dewy finish · zero white cast', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 40,
      fontStyle: 'italic',
      color: '#292524',
    }),

    imgLayer('img-skn-4', 'Books & Calm Ritual', cfg.width * 3.12, cfg.height * 0.12, cfg.width * 0.76, cfg.height * 0.5, PHOTOS.coffeeFlowersBook, {
      zIndex: 1,
      borderRadius: 24,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 85 },
    }),
    shapeLayer('shp-skn-box', 'Prompt Speech Box', 'speech', cfg.width * 3.12, cfg.height * 0.66, cfg.width * 0.76, 210, {
      zIndex: 4,
      fill: '#ffffff',
      stroke: '#fdba74',
      strokeWidth: 4,
    }),
    textLayer('txt-skn-cta', 'Routine Prompt', cfg.width * 3.16, cfg.height * 0.7, cfg.width * 0.68, 120, 'saving this routine for tonight?\ncomment GLOW for product notes', {
      zIndex: 6,
      fontFamily: 'Courier Prime',
      fontSize: 28,
      color: '#292524',
      textAlign: 'center',
      lineHeight: 1.35,
    }),
  ],

  // 15. Museum Plinth & Acoustic (4 Slides, 4:5, Editorial)
  'sunday-art-gallery': (cfg) => [
    imgLayer('img-gal-1', 'Marble Museum Hall', cfg.width * 0.12, cfg.height * 0.23, cfg.width * 1.02, cfg.height * 0.61, PHOTOS.museumHall, {
      zIndex: 1,
      borderWidth: 14,
      borderColor: '#fffdf9',
      adjustments: { activeLutId: '/assets/luts/cin62.png', lutIntensity: 85 },
    }),
    textLayer('txt-gal-kicker', 'Room Kicker', cfg.width * 0.1, cfg.height * 0.05, 460, 48, 'ROOM IV // QUIET HOURS', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#14532d',
      letterSpacing: 3,
    }),
    textLayer('txt-gal-head', 'Gallery Headline', cfg.width * 0.1, cfg.height * 0.1, cfg.width * 0.82, 130, 'sunday afternoon\nat the gallery', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 70,
      fontStyle: 'italic',
      color: '#1c1917',
      lineHeight: 0.98,
    }),

    imgLayer('img-gal-2', 'Book & Flowers Plate', cfg.width * 1.24, cfg.height * 0.12, cfg.width * 0.68, cfg.height * 0.62, PHOTOS.coffeeFlowersBook, {
      zIndex: 2,
      borderWidth: 12,
      borderColor: '#fffdf9',
      adjustments: { activeLutId: '/assets/luts/travel143.png', lutIntensity: 85 },
    }),
    textLayer('txt-gal-cap2', 'Exhibition Caption', cfg.width * 1.24, cfg.height * 0.78, cfg.width * 0.68, 56, 'FIG. 02 — NATURAL LIGHT STUDY', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#44403c',
      textAlign: 'center',
    }),

    imgLayer('img-gal-3', 'Vinyl Plate Mono', cfg.width * 2.1, cfg.height * 0.2, cfg.width * 0.78, cfg.height * 0.52, PHOTOS.vinylPlayer, {
      zIndex: 1,
      borderWidth: 12,
      borderColor: '#fffdf9',
      adjustments: { activeLutId: '/assets/luts/bwlut.png', lutIntensity: 95 },
    }),
    textLayer('txt-gal-note3', 'Reading Margin Note', cfg.width * 2.1, cfg.height * 0.76, cfg.width * 0.78, 72, 'chap. vii — stay offline a little longer', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 36,
      fontStyle: 'italic',
      color: '#14532d',
      textAlign: 'center',
    }),

    imgLayer('img-gal-4', 'Cinema Noir Finale', cfg.width * 3.14, cfg.height * 0.14, cfg.width * 0.72, cfg.height * 0.58, PHOTOS.cinemaFrame, {
      zIndex: 2,
      borderWidth: 14,
      borderColor: '#fffdf9',
      adjustments: { activeLutId: '/assets/luts/BW34.png', lutIntensity: 90, grain: 14 },
    }),
    shapeLayer('shp-gal-dia', 'Exhibition Diamond', 'diamond', cfg.width * 3.47, cfg.height * 0.77, 54, 54, {
      zIndex: 6,
      fill: '#14532d',
    }),
    textLayer('txt-gal-placard', 'Collection Stamp', cfg.width * 3.14, cfg.height * 0.84, cfg.width * 0.72, 56, 'ARCHIVAL EDITION · 2026', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#1c1917',
      textAlign: 'center',
    }),
  ],

  // 16. Cyber Pop Desktop OS (3 Slides, 4:5, Digicam)
  'y2k-lavender-angel': (cfg) => [
    imgLayer('img-y2l-1', 'Camellia Lilac Frame', cfg.width * 0.09, cfg.height * 0.18, cfg.width * 1.02, cfg.height * 0.64, PHOTOS.pinkCamellia, {
      zIndex: 1,
      borderRadius: 28,
      borderWidth: 5,
      borderColor: '#e879f9',
      adjustments: { activeLutId: '/assets/luts/edgy62.png', lutIntensity: 85 },
    }),
    textLayer('txt-y2l-title', 'Dreamgirl Title', cfg.width * 0.08, cfg.height * 0.05, cfg.width * 0.84, 110, 'angel energy.', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 92,
      fontStyle: 'italic',
      color: '#701a75',
    }),
    shapeLayer('shp-y2l-star', 'Cyber Sparkle', 'star', cfg.width * 0.82, cfg.height * 0.07, 80, 80, {
      zIndex: 6,
      fill: '#d946ef',
    }),
    textLayer('txt-y2l-pill', 'Online Mode Pill', cfg.width * 0.08, cfg.height * 0.86, 460, 56, 'ONLINE ★ DREAMGIRL MODE', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#fdf4ff',
      backgroundColor: '#a21caf',
      backgroundPadding: 14,
      borderRadius: 999,
      textAlign: 'center',
    }),

    shapeLayer('shp-y2l-win', 'Retro Window Card', 'rectangle', cfg.width * 1.19, cfg.height * 0.12, cfg.width * 0.72, cfg.height * 0.7, {
      zIndex: 1,
      fill: '#ffffff',
      stroke: '#a21caf',
      strokeWidth: 4,
      borderRadius: 22,
    }),
    shapeLayer('shp-y2l-bar', 'Window Titlebar', 'rectangle', cfg.width * 1.19, cfg.height * 0.12, cfg.width * 0.72, 68, {
      zIndex: 2,
      fill: '#f0abfc',
      borderRadius: 18,
    }),
    textLayer('txt-y2l-bartxt', 'Window Filename', cfg.width * 1.23, cfg.height * 0.135, cfg.width * 0.56, 48, 'CAM_ROLL_04.EXE', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#701a75',
    }),
    imgLayer('img-y2l-2', 'Vinyl Spin Inside OS', cfg.width * 1.24, cfg.height * 0.21, cfg.width * 0.62, cfg.height * 0.46, PHOTOS.vinylPlayer, {
      zIndex: 3,
      borderRadius: 14,
      adjustments: { activeLutId: '/assets/luts/vintage22.png', lutIntensity: 85 },
    }),
    textLayer('txt-y2l-wincap', 'Window Footer Text', cfg.width * 1.22, cfg.height * 0.72, cfg.width * 0.66, 60, '99.9% GOOD VIBES ONLY', {
      zIndex: 6,
      fontFamily: 'Bebas Neue',
      fontSize: 44,
      color: '#86198f',
      textAlign: 'center',
    }),

    imgLayer('img-y2l-3', 'Neon Night Finale', cfg.width * 2.12, cfg.height * 0.14, cfg.width * 0.76, cfg.height * 0.62, PHOTOS.nightNeon, {
      zIndex: 1,
      borderRadius: 28,
      borderWidth: 4,
      borderColor: '#f0abfc',
      borderStyle: 'dashed',
      adjustments: { activeLutId: '/assets/luts/cin82.png', lutIntensity: 90 },
    }),
    textLayer('txt-y2l-end', 'Finale Bold', cfg.width * 2.12, cfg.height * 0.81, cfg.width * 0.76, 72, 'MAIN CHARACTER ERA', {
      zIndex: 6,
      fontFamily: 'Bebas Neue',
      fontSize: 62,
      color: '#701a75',
      textAlign: 'center',
      letterSpacing: 4,
    }),
  ],

  // 17. 35mm Perforated Kodak Strip (5 Slides, 1:1, Travel)
  'sunset-roadtrip-film': (cfg) => [
    // Real sprocket holes along top and bottom film borders across all 5 square frames
    shapeLayer('shp-rd-p1t', 'Sprocket 1T', 'rectangle', cfg.width * 0.12, cfg.height * 0.03, 56, 34, { zIndex: 4, fill: '#27272a', borderRadius: 6 }),
    shapeLayer('shp-rd-p2t', 'Sprocket 2T', 'rectangle', cfg.width * 1.12, cfg.height * 0.03, 56, 34, { zIndex: 4, fill: '#27272a', borderRadius: 6 }),
    shapeLayer('shp-rd-p3t', 'Sprocket 3T', 'rectangle', cfg.width * 2.12, cfg.height * 0.03, 56, 34, { zIndex: 4, fill: '#27272a', borderRadius: 6 }),
    shapeLayer('shp-rd-p4t', 'Sprocket 4T', 'rectangle', cfg.width * 3.12, cfg.height * 0.03, 56, 34, { zIndex: 4, fill: '#27272a', borderRadius: 6 }),
    shapeLayer('shp-rd-p5t', 'Sprocket 5T', 'rectangle', cfg.width * 4.12, cfg.height * 0.03, 56, 34, { zIndex: 4, fill: '#27272a', borderRadius: 6 }),

    imgLayer('img-rd-1', 'Side Mirror Highway', cfg.width * 0.08, cfg.height * 0.15, cfg.width * 1.04, cfg.height * 0.68, PHOTOS.roadtripHighway, {
      zIndex: 1,
      borderRadius: 12,
      borderWidth: 2,
      borderColor: '#f59e0b',
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 88, warmth: 10 },
    }),
    textLayer('txt-rd-1', 'Film Code 1', cfg.width * 0.22, cfg.height * 0.04, 460, 48, '▸ 32A  KODAK GOLD 400', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#f59e0b',
      letterSpacing: 3,
    }),
    textLayer('txt-rd-title', 'Roadtrip Headline', cfg.width * 0.08, cfg.height * 0.87, cfg.width * 0.84, 72, 'GOLDEN HOUR HIGHWAY', {
      zIndex: 6,
      fontFamily: 'Bebas Neue',
      fontSize: 58,
      color: '#fef3c7',
      letterSpacing: 4,
    }),

    imgLayer('img-rd-2', 'Pacific Surf', cfg.width * 1.2, cfg.height * 0.14, cfg.width * 0.94, cfg.height * 0.66, PHOTOS.oceanWave, {
      zIndex: 1,
      borderRadius: 14,
      adjustments: { activeLutId: '/assets/luts/cin52.png', lutIntensity: 86 },
    }),
    shapeLayer('shp-rd-arr', 'Amber Arrow', 'arrow-right', cfg.width * 1.72, cfg.height * 0.84, 150, 52, {
      zIndex: 6,
      fill: '#f59e0b',
    }),

    imgLayer('img-rd-3', 'Surf Coastline Polaroid', cfg.width * 2.24, cfg.height * 0.17, cfg.width * 0.64, cfg.height * 0.62, PHOTOS.beachWalkSunshine, {
      zIndex: 2,
      rotation: -3,
      isPolaroid: true,
      polaroidCaption: 'windows down · mile 248',
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 85 },
    }),

    imgLayer('img-rd-4', 'Sunlit Trees Span', cfg.width * 3.12, cfg.height * 0.14, cfg.width * 1.06, cfg.height * 0.64, PHOTOS.goldenLeaves, {
      zIndex: 1,
      borderRadius: 18,
      adjustments: { activeLutId: '/assets/luts/travel144.png', lutIntensity: 88 },
    }),
    textLayer('txt-rd-4', 'Itinerary Script', cfg.width * 3.12, cfg.height * 0.83, cfg.width * 0.82, 70, 'west coast -> nowhere in particular', {
      zIndex: 6,
      fontFamily: 'Homemade Apple',
      fontSize: 32,
      color: '#fde68a',
    }),

    imgLayer('img-rd-5', 'Positano Evening', cfg.width * 4.28, cfg.height * 0.14, cfg.width * 0.62, cfg.height * 0.62, PHOTOS.amalfiSunset, {
      zIndex: 2,
      borderRadius: 18,
      borderWidth: 2,
      borderColor: '#f59e0b',
      adjustments: { activeLutId: '/assets/luts/retro4.png', lutIntensity: 88 },
    }),
    textLayer('txt-rd-end', 'End of Roll', cfg.width * 4.14, cfg.height * 0.83, cfg.width * 0.76, 56, 'END OF ROLL // 36A', {
      zIndex: 6,
      fontFamily: 'Digital-7 Mono',
      fontSize: 40,
      color: '#f59e0b',
      textAlign: 'center',
      letterSpacing: 4,
    }),
  ],

  // ============ SINGLE-PHOTO DIRECT TEMPLATES (0 SLIDES) ============
  // 18. Muse Issue · For Her (4:5, Couples)
  'single-gf-appreciation': (cfg) => [
    imgLayer('img-smf-bg', 'Full-Bleed Partner Shot', 0, 0, cfg.width, cfg.height, PHOTOS.roseBouquetHands, {
      zIndex: 1,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 80 },
    }),
    shapeLayer('shp-smf-rule', 'Editorial Masthead Rule', 'line', cfg.width * 0.06, cfg.height * 0.2, cfg.width * 0.88, 10, {
      zIndex: 4,
      fill: 'rgba(255,255,255,0.88)',
      strokeWidth: 3,
    }),
    textLayer('txt-smf-mast', 'Muse Header', cfg.width * 0.06, cfg.height * 0.03, cfg.width * 0.88, 180, 'THE MUSE', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 132,
      color: '#ffffff',
      textAlign: 'center',
      letterSpacing: 6,
      shadowBlur: 20,
      shadowColor: 'rgba(0,0,0,0.45)',
    }),
    textLayer('txt-smf-pill', 'Dedicated Pill', cfg.width * 0.06, cfg.height * 0.23, 380, 54, 'SPECIAL EDITION · FT. HER', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#fff1f2',
      backgroundColor: '#9f1239',
      backgroundPadding: 12,
      borderRadius: 999,
      textAlign: 'center',
    }),
    textLayer('txt-smf-foot', 'Dedication Note', cfg.width * 0.08, cfg.height * 0.86, cfg.width * 0.84, 80, "so lucky it's you.", {
      zIndex: 6,
      fontFamily: 'Pinyon Script',
      fontSize: 78,
      color: '#ffffff',
      textAlign: 'center',
      shadowBlur: 18,
      shadowColor: 'rgba(0,0,0,0.65)',
    }),
  ],

  // 19. Our Song · Vinyl Player Story (9:16, Couples)
  'single-couple-story': (cfg) => [
    imgLayer('img-scs-bg', 'Soft Blurred Hill Sunset', 0, 0, cfg.width, cfg.height, PHOTOS.coupleSilhouetteHill, {
      zIndex: 0,
      opacity: 0.5,
      adjustments: { blur: 12, activeLutId: '/assets/luts/vin102.png', lutIntensity: 85 },
    }),
    imgLayer('img-scs-main', 'Featured Twilight Shot', cfg.width * 0.1, cfg.height * 0.12, cfg.width * 0.8, cfg.height * 0.44, PHOTOS.coupleBeachTwilight, {
      zIndex: 2,
      borderRadius: 24,
      borderWidth: 4,
      borderColor: '#ffffff',
      shadowBlur: 32,
      shadowColor: 'rgba(0,0,0,0.5)',
      shadowOffsetY: 14,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 85 },
    }),
    shapeLayer('shp-scs-card', 'Now Playing Frosted Card', 'rectangle', cfg.width * 0.1, cfg.height * 0.6, cfg.width * 0.8, cfg.height * 0.28, {
      zIndex: 3,
      fill: 'rgba(24, 24, 27, 0.92)',
      stroke: 'rgba(255,255,255,0.22)',
      strokeWidth: 2,
      borderRadius: 28,
    }),
    imgLayer('img-scs-sleeve', 'Vinyl Sleeve Thumbnail', cfg.width * 0.15, cfg.height * 0.64, 150, 150, PHOTOS.vinylPlayer, {
      zIndex: 4,
      borderRadius: 16,
      adjustments: { activeLutId: '/assets/luts/gold5.png', lutIntensity: 85 },
    }),
    textLayer('txt-scs-song', 'Track Info', cfg.width * 0.34, cfg.height * 0.65, cfg.width * 0.42, 95, 'you & me\nour song · track 01', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 42,
      fontStyle: 'italic',
      color: '#ffffff',
      lineHeight: 1.1,
    }),
    shapeLayer('shp-scs-hrt', 'Heart Button', 'heart', cfg.width * 0.78, cfg.height * 0.665, 52, 52, {
      zIndex: 6,
      fill: '#fb7185',
    }),
    shapeLayer('shp-scs-line', 'Playbar Line', 'line', cfg.width * 0.15, cfg.height * 0.79, cfg.width * 0.7, 10, {
      zIndex: 4,
      fill: '#52525b',
      strokeWidth: 3,
    }),
    shapeLayer('shp-scs-knob', 'Playhead Knob', 'circle', cfg.width * 0.56, cfg.height * 0.782, 24, 24, {
      zIndex: 6,
      fill: '#fb7185',
    }),
    textLayer('txt-scs-stamp', 'Story Date Stamp', cfg.width * 0.15, cfg.height * 0.82, cfg.width * 0.7, 42, '02:14       //       CORE MEMORY', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 22,
      color: '#d4d4d8',
      textAlign: 'center',
    }),
  ],

  // 20. Day One · Forever Pass (4:5, Couples)
  'single-couple-boarding-pass': (cfg) => [
    shapeLayer('shp-sbp-pass', 'Boarding Pass Ticket', 'rectangle', cfg.width * 0.08, cfg.height * 0.08, cfg.width * 0.84, cfg.height * 0.84, {
      zIndex: 1,
      fill: '#fffdf9',
      stroke: '#1e3a8a',
      strokeWidth: 4,
      borderRadius: 28,
    }),
    shapeLayer('shp-sbp-header', 'Ticket Blue Header', 'rectangle', cfg.width * 0.08, cfg.height * 0.08, cfg.width * 0.84, 120, {
      zIndex: 2,
      fill: '#1e3a8a',
      borderRadius: 22,
    }),
    textLayer('txt-sbp-top', 'Pass Header Text', cfg.width * 0.12, cfg.height * 0.105, cfg.width * 0.76, 60, 'BOARDING PASS   //   CORE MEMORIES', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#ffffff',
      textAlign: 'center',
      letterSpacing: 3,
    }),
    textLayer('txt-sbp-route', 'Route Title', cfg.width * 0.12, cfg.height * 0.2, cfg.width * 0.76, 95, 'DAY 01   ->   FOREVER', {
      zIndex: 6,
      fontFamily: 'Bebas Neue',
      fontSize: 72,
      color: '#1e3a8a',
      textAlign: 'center',
      letterSpacing: 6,
    }),
    imgLayer('img-sbp-photo', 'Ticket Photo Window', cfg.width * 0.14, cfg.height * 0.3, cfg.width * 0.72, cfg.height * 0.42, PHOTOS.beachWalkSunshine, {
      zIndex: 3,
      borderRadius: 18,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 85 },
    }),
    shapeLayer('shp-sbp-tear', 'Perforation Tear Line', 'line', cfg.width * 0.12, cfg.height * 0.76, cfg.width * 0.76, 8, {
      zIndex: 4,
      fill: '#93c5fd',
      strokeWidth: 3,
      strokeStyle: 'dashed',
    }),
    textLayer('txt-sbp-meta', 'Passenger Metadata', cfg.width * 0.14, cfg.height * 0.79, cfg.width * 0.72, 100, 'SEAT: ALWAYS NEXT TO YOU   ·   GATE: US\nSTATUS: NON-STOP TOGETHER', {
      zIndex: 6,
      fontFamily: 'Courier Prime',
      fontSize: 26,
      color: '#1e3a8a',
      textAlign: 'center',
      lineHeight: 1.4,
    }),
  ],

  // 21. Coquette Cameo & Bow (4:5, Coquette)
  'single-coquette-polaroid': (cfg) => [
    shapeLayer('shp-scq-card', 'Linen Backing', 'rectangle', cfg.width * 0.08, cfg.height * 0.08, cfg.width * 0.84, cfg.height * 0.84, {
      zIndex: 0,
      fill: '#fff5f7',
      stroke: '#f9a8d4',
      strokeWidth: 3,
      borderRadius: 36,
    }),
    shapeLayer('shp-scq-bowL', 'Bow Left Loop', 'triangle', cfg.width * 0.41, cfg.height * 0.115, 92, 92, {
      zIndex: 5,
      rotation: 90,
      fill: '#f472b6',
    }),
    shapeLayer('shp-scq-bowR', 'Bow Right Loop', 'triangle', cfg.width * 0.505, cfg.height * 0.115, 92, 92, {
      zIndex: 5,
      rotation: -90,
      fill: '#f472b6',
    }),
    shapeLayer('shp-scq-knot', 'Bow Pearl Knot', 'circle', cfg.width * 0.478, cfg.height * 0.128, 48, 48, {
      zIndex: 6,
      fill: '#db2777',
    }),
    imgLayer('img-scq-pol', 'Oval Cameo Photo', cfg.width * 0.18, cfg.height * 0.22, cfg.width * 0.64, cfg.height * 0.55, PHOTOS.skincareBottles, {
      zIndex: 2,
      borderRadius: 999,
      borderWidth: 10,
      borderColor: '#ffffff',
      shadowBlur: 32,
      shadowColor: 'rgba(190, 24, 93, 0.2)',
      shadowOffsetY: 14,
      adjustments: { activeLutId: '/assets/luts/film13.png', lutIntensity: 85, warmth: 8 },
    }),
    textLayer('txt-scq-head', 'Script Masthead', cfg.width * 0.1, cfg.height * 0.04, cfg.width * 0.8, 76, 'sweetest day', {
      zIndex: 6,
      fontFamily: 'Pinyon Script',
      fontSize: 72,
      color: '#9d174d',
      textAlign: 'center',
    }),
    textLayer('txt-scq-note', 'Footer Journal Note', cfg.width * 0.14, cfg.height * 0.81, cfg.width * 0.72, 64, 'romanticize your small everyday moments', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 34,
      fontStyle: 'italic',
      color: '#831843',
      textAlign: 'center',
    }),
  ],

  // 22. Digicam Story Viewfinder (9:16, Digicam)
  'single-digicam-story': (cfg) => [
    imgLayer('img-sdy-bg', 'Moody Neon Backdrop', 0, 0, cfg.width, cfg.height, PHOTOS.nightNeon, {
      zIndex: 0,
      opacity: 0.42,
      adjustments: { blur: 14, activeLutId: '/assets/luts/vin102.png', lutIntensity: 95 },
    }),
    imgLayer('img-sdy-main', 'Center Digicam Shot', cfg.width * 0.1, cfg.height * 0.2, cfg.width * 0.8, cfg.height * 0.56, PHOTOS.alleyLights, {
      zIndex: 2,
      borderRadius: 16,
      borderWidth: 4,
      borderColor: '#e4e4e7',
      adjustments: { activeLutId: '/assets/luts/retro4.png', lutIntensity: 95, contrast: 18, grain: 26 },
    }),
    shapeLayer('shp-sdy-frame', 'Green Focus Rect', 'rectangle', cfg.width * 0.28, cfg.height * 0.36, cfg.width * 0.44, cfg.height * 0.24, {
      zIndex: 4,
      fill: 'transparent',
      stroke: '#4ade80',
      strokeWidth: 3,
      strokeStyle: 'dashed',
    }),
    textLayer('txt-sdy-cam', 'Camera Indicator', cfg.width * 0.1, cfg.height * 0.12, cfg.width * 0.8, 60, '● REC   REEL // CAM 04', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 28,
      color: '#fafafa',
      letterSpacing: 3,
    }),
    textLayer('txt-sdy-date', 'LCD Orange Date', cfg.width * 0.36, cfg.height * 0.78, cfg.width * 0.54, 68, "12 09 '26", {
      zIndex: 6,
      fontFamily: 'Digital-7 Mono',
      fontSize: 54,
      color: '#ff8c24',
      textAlign: 'right',
      letterSpacing: 4,
      shadowBlur: 14,
      shadowColor: 'rgba(255, 140, 36, 0.7)',
    }),
    shapeLayer('shp-sdy-star', 'Corner Sparkle', 'star', cfg.width * 0.8, cfg.height * 0.11, 72, 72, {
      zIndex: 6,
      fill: '#fb923c',
    }),
  ],

  // 23. Archival Journal Cover (4:5, Editorial)
  'single-magazine-cover': (cfg) => [
    imgLayer('img-smg-full', 'Full-Bleed Museum Hall', 0, 0, cfg.width, cfg.height, PHOTOS.museumHall, {
      zIndex: 1,
      adjustments: { activeLutId: '/assets/luts/gold4.png', lutIntensity: 80, contrast: 12, grain: 10 },
    }),
    shapeLayer('shp-smg-rule1', 'Top Hairline Rule', 'line', cfg.width * 0.06, cfg.height * 0.19, cfg.width * 0.88, 12, {
      zIndex: 5,
      fill: 'rgba(255,255,255,0.85)',
      strokeWidth: 3,
    }),
    textLayer('txt-smg-mast', 'Magazine Masthead', cfg.width * 0.06, cfg.height * 0.03, cfg.width * 0.88, 180, 'JOURNAL', {
      zIndex: 6,
      fontFamily: 'Instrument Serif',
      fontSize: 138,
      color: '#ffffff',
      textAlign: 'center',
      letterSpacing: 8,
      shadowBlur: 18,
      shadowColor: 'rgba(0,0,0,0.45)',
    }),
    textLayer('txt-smg-issue', 'Issue Tag Pill', cfg.width * 0.07, cfg.height * 0.22, 430, 56, 'NO. 12 · WINTER EDITION', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#18181b',
      backgroundColor: 'rgba(255,255,255,0.9)',
      backgroundPadding: 12,
      borderRadius: 999,
      textAlign: 'center',
    }),
    textLayer('txt-smg-quote', 'Bottom Cover Line', cfg.width * 0.08, cfg.height * 0.87, cfg.width * 0.84, 72, 'keep what makes you glow.', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 48,
      fontStyle: 'italic',
      color: '#ffffff',
      textAlign: 'center',
      shadowBlur: 16,
      shadowColor: 'rgba(0,0,0,0.55)',
    }),
  ],

  // 24. Sunday Pages Frosted Note (4:5, Minimal)
  'single-clean-girl-quote': (cfg) => [
    imgLayer('img-scg-main', 'Reading & Tulips Photo', cfg.width * 0.1, cfg.height * 0.11, cfg.width * 0.8, cfg.height * 0.68, PHOTOS.coffeeFlowersBook, {
      zIndex: 1,
      borderRadius: 36,
      shadowBlur: 28,
      shadowColor: 'rgba(87, 83, 78, 0.15)',
      shadowOffsetY: 12,
      adjustments: { activeLutId: '/assets/luts/travel142.png', lutIntensity: 85, warmth: 12 },
    }),
    textLayer('txt-scg-tag', 'Minimal Top Tag', cfg.width * 0.3, cfg.height * 0.04, cfg.width * 0.4, 54, 'MORNING NOTES', {
      zIndex: 6,
      fontFamily: 'Space Mono',
      fontSize: 24,
      color: '#57534e',
      letterSpacing: 4,
      textAlign: 'center',
    }),
    textLayer('txt-scg-quote', 'Frosted Quote Card', cfg.width * 0.14, cfg.height * 0.72, cfg.width * 0.72, 170, 'Slow progress is still\nmoving forward.', {
      zIndex: 6,
      fontFamily: 'Cormorant Garamond',
      fontSize: 48,
      fontStyle: 'italic',
      color: '#292524',
      backgroundColor: 'rgba(255, 252, 248, 0.94)',
      backgroundPadding: 24,
      borderRadius: 24,
      textAlign: 'center',
      lineHeight: 1.22,
    }),
    shapeLayer('shp-scg-dia', 'Minimal Diamond Mark', 'diamond', cfg.width * 0.47, cfg.height * 0.91, 48, 48, {
      zIndex: 6,
      fill: '#78716c',
    }),
  ],
};

/**
 * Instantiate a fresh, isolated ProjectState from a template ID with unique layer IDs.
 * Launches 0-slide Direct Photo Mode cleanly when tmpl.slides === 0.
 */
export function buildTemplateProjectState(templateId: string): ProjectState | null {
  const tmpl = TEMPLATES_CATALOG.find((t) => t.id === templateId);
  const builder = TEMPLATE_BUILDERS[templateId];
  if (!tmpl || !builder) return null;

  const cfg = ASPECT_RATIOS[tmpl.ratio];
  const stamp = Date.now();
  const layers = builder(cfg).map((l, idx) => ({
    ...l,
    id: `${l.id}-${stamp}-${idx}`,
  }));

  const isSingle = tmpl.slides === 0;
  const firstImage = layers.find((l) => l.type === 'image');

  return {
    id: `scrl-${stamp}`,
    title: tmpl.name,
    aspectRatio: tmpl.ratio,
    slideCount: isSingle ? 0 : tmpl.slides,
    canvasWidth: isSingle ? cfg.width : undefined,
    canvasHeight: isSingle ? cfg.height : undefined,
    backgroundColor: tmpl.bg,
    layers,
    selectedLayerId: firstImage?.id || layers[0]?.id || null,
    zoom: 0.45,
    activeTab: 'photos',
  };
}
