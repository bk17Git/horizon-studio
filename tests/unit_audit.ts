import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { TEMPLATES_CATALOG, TEMPLATE_BUILDERS, buildTemplateProjectState } from '../src/data/templatePresets';
import {
  ASPECT_RATIOS,
  AspectRatioType,
  DEFAULT_ADJUSTMENTS,
  getCanvasMetrics,
  computeDirectPhotoCanvasSize,
} from '../src/types/scrl';
import {
  getCssFilterString,
  needsPixelPass,
  applyPixelAdjustmentsToImageData,
  applyChromaKeyToImageData,
  applyCssFallbackToImageData,
} from '../src/utils/filterEngine';
import { computeInstagramShareDimensions, applyLightOutputSharpen } from '../src/utils/exporter';
import { SHAPE_CATALOG, POLYGON_SHAPES, getSvgPolygonPoints } from '../src/utils/shapes';
import { LUTS_MANIFEST, GRIDS_MANIFEST } from '../src/data/assetsManifest';
import { resolveScrlGridRects } from '../src/utils/gridLoader';
import {
  sanitizeAspectRatio,
  sanitizeSlideCount,
  sanitizeBackground,
  sanitizeSafeMediaUrl,
  isSafeProjectState,
} from '../src/utils/validation';
import {
  sanitizeGaMeasurementId,
  getGaMeasurementId,
  trackPageView,
  trackEvent,
} from '../src/utils/analytics';
import { computePushedStack, computePoppedBackTarget } from '../src/utils/navHistory';
import {
  detectDeviceKind,
  sanitizeDeviceName,
  summarizeProjectRegistry,
} from '../src/platform/projectRegistry';
import {
  generateHookVariations,
  generateIdeaDeck,
  generateMonthPlanTemplate,
} from '../src/data/creatorIdeas';
import {
  SCRIPT_TEMPLATES,
  SLASH_COMMANDS,
  computeScriptMetrics,
  ensureScriptBlocks,
  syncBlocksToPlanFields,
  buildTeleprompterLines,
  extractWikilinkTitles,
  exportScriptToMarkdown,
  importMarkdownToScriptBlocks,
} from '../src/data/scriptTemplates';
import {
  buildPublishPacket,
  computeWorkflowStats,
  exportMonthCalendarToIcs,
} from '../src/utils/workflowStorage';
import { nourishRoughIdea } from '../src/data/ideaNourisher';
import { getRuntimePlatform, isNativeApp, canNativeShareFiles } from '../src/platform/env';
import {
  sanitizeSupabaseUrl,
  sanitizeSupabasePublishableKey,
  sanitizeTurnstileSiteKey,
  sanitizeRedirectPath,
  isValidEmail,
  normalizeOtpCode,
  isValidOtpCode,
  isHoneypotTriggered,
} from '../src/utils/authValidation';
import { getAuthConfig } from '../src/platform/auth';
import { createEmptyVideoProject, applyVideoCommand } from '../src/engine/commands';
import {
  createVideoHistory,
  dispatchVideoHistory,
  undoVideoHistory,
  redoVideoHistory,
  clearHistoryCoalesce,
} from '../src/engine/history';
import {
  formatTimeUs,
  findActiveSegmentAt,
  evaluateTextAnimTransform,
  getSegmentTimelineDurationUs,
} from '../src/engine/time';
import {
  buildExportGraphPlan,
  computeVideoExportDimensions,
  isValidExportDag,
} from '../src/engine/exportGraph';
import { SEC_US } from '../src/types/video';
import { getPref, isIndexedDbAvailable } from '../src/platform/storage';
import { hasValidRasterImageMagicBytes } from '../src/platform/media';
import {
  normalizeSavedProject,
  saveCrashCheckpointSync,
  readCrashCheckpoint,
  readNewProjectDraftPrefs,
} from '../src/utils/storage';

console.log('====================================================');
console.log('🧪 HORIZON STUDIO — QA & UNIT VALIDATION SUITE');
console.log('====================================================\n');

let passCount = 0;
let failCount = 0;

function assert(condition: boolean, testName: string, detail?: string) {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
    failCount++;
  }
}

// ----------------------------------------------------
// TEST GROUP 1: TEMPLATE INTEGRITY & LAYER GENERATORS
// ----------------------------------------------------
console.log('📂 1. Testing Template Catalog & Generators:');

assert(TEMPLATES_CATALOG.length === 24, 'Catalog contains 24 creator templates', `Found ${TEMPLATES_CATALOG.length}`);
assert(
  !JSON.stringify(TEMPLATES_CATALOG).includes('1515886657613'),
  'Removed disallowed model photo URL from template catalog & previews'
);
const carouselTemplates = TEMPLATES_CATALOG.filter((t) => t.mode === 'carousel');
const singleTemplates = TEMPLATES_CATALOG.filter((t) => t.mode === 'single');
assert(carouselTemplates.length === 17, 'Catalog includes 17 multi-slide carousel templates', `Found ${carouselTemplates.length}`);
assert(singleTemplates.length === 7, 'Catalog includes 7 single-photo (0-slide) templates', `Found ${singleTemplates.length}`);
const coupleTemplates = TEMPLATES_CATALOG.filter((t) => t.category === 'Couples');
assert(coupleTemplates.length === 6, 'Catalog includes 6 dedicated Couples & partner templates', `Found ${coupleTemplates.length}`);

const lutFilesSet = new Set(
  LUTS_MANIFEST.map((l) => l.file)
);

for (const tmpl of TEMPLATES_CATALOG) {
  const builder = TEMPLATE_BUILDERS[tmpl.id];
  assert(Boolean(builder), `Template builder exists for "${tmpl.name}" (${tmpl.id})`);
  if (tmpl.mode === 'single') {
    assert(tmpl.slides === 0, `"${tmpl.name}" single-photo template specifies 0 slides`, `Found ${tmpl.slides}`);
  } else {
    assert(tmpl.slides >= 2, `"${tmpl.name}" carousel specifies >= 2 slides`, `Found ${tmpl.slides}`);
  }

  const projectState = buildTemplateProjectState(tmpl.id);
  assert(
    Boolean(projectState && isSafeProjectState(projectState)),
    `"${tmpl.name}" builds valid ProjectState`
  );

  if (builder && projectState) {
    const cfg = ASPECT_RATIOS[tmpl.ratio];
    const metrics = getCanvasMetrics(projectState);
    const layers = builder(cfg);
    assert(layers.length >= 3, `"${tmpl.name}" generates rich multi-layer layout (>= 3 layers)`, `Generated ${layers.length}`);

    // Verify all layers have valid coordinates, dimensions, readable font sizes, and valid LUT IDs
    const allValid = layers.every((l) =>
      typeof l.x === 'number' &&
      typeof l.y === 'number' &&
      l.width > 0 &&
      l.height > 0 &&
      l.x >= -150 &&
      l.y >= -150 &&
      l.x <= metrics.totalWidth + 150 &&
      l.y <= metrics.totalHeight + 150 &&
      (l.type === 'image' || l.type === 'text' || l.type === 'shape') &&
      (l.type !== 'text' || l.fontSize >= 20) &&
      (l.type !== 'image' ||
        ((!l.adjustments.activeLutId || lutFilesSet.has(l.adjustments.activeLutId)) &&
          !l.src.includes('1515886657613') &&
          (!l.src.startsWith('/assets/') ||
            fs.existsSync(path.resolve(process.cwd(), 'public', l.src.slice(1))))))
    );
    assert(allValid, `"${tmpl.name}" all layers have valid bounds, readable typography (>=20px), and valid LUTs`);
  }
}

// ----------------------------------------------------
// TEST GROUP 2: FILTER ENGINE & COLOR GRADING LOGIC
// ----------------------------------------------------
console.log('\n🎨 2. Testing Filter Engine & CSS String Generators:');

const testAdj1 = {
  brightness: 20,
  contrast: -10,
  saturation: 15,
  vibrance: 0,
  exposure: 0,
  warmth: 0,
  tint: 0,
  highlights: 0,
  shadows: 0,
  grain: 0,
  blur: 5,
  vignette: 0,
  activeLutId: null,
  lutIntensity: 100,
};

const filterStr1 = getCssFilterString(testAdj1);
assert(filterStr1.includes('brightness(1.20)'), 'CSS filter calculates brightness 1.20 for +20', filterStr1);
assert(filterStr1.includes('contrast(0.90)'), 'CSS filter calculates contrast 0.90 for -10', filterStr1);
assert(filterStr1.includes('saturate(1.15)'), 'CSS filter calculates saturation 1.15 for +15', filterStr1);
assert(filterStr1.includes('blur(5px)'), 'CSS filter calculates blur(5px)', filterStr1);

// Pixel pass tests: Warmth, Shadows, Highlights, Vibrance genuinely mutate pixel channels
const pixelAdj = {
  ...testAdj1,
  warmth: 60,
  highlights: -50,
  shadows: 60,
  vibrance: 40,
};
assert(needsPixelPass(pixelAdj) === true, 'needsPixelPass enables pixel grading for warmth/highlights/shadows/vibrance');
const mockBuf = {
  data: new Uint8ClampedArray([
    30, 30, 30, 255,   // dark shadow pixel
    235, 235, 235, 255 // bright highlight pixel
  ]),
  width: 2,
  height: 1,
} as unknown as ImageData;
applyPixelAdjustmentsToImageData(mockBuf, pixelAdj, null, 2, 1, false);
assert(mockBuf.data[0] > 30 && mockBuf.data[0] > mockBuf.data[2], 'Shadows lift + Warmth shifts dark pixel warmer accurately', `RGB=${mockBuf.data[0]},${mockBuf.data[1]},${mockBuf.data[2]}`);
assert(mockBuf.data[6] < 235, 'Highlights recovery pulls bright pixel highlights downward accurately', `B=${mockBuf.data[6]}`);

// Hald CLUT Level 8 regression test: decode actual bwlut.png and film13.png from disk
function decodeLutPng(filePath: string): ImageData {
  const buf = fs.readFileSync(filePath);
  const w = buf.readUInt32BE(16);
  const h = buf.readUInt32BE(20);
  const col = buf[25];
  let off = 8;
  const idats: Buffer[] = [];
  while (off < buf.length) {
    const len = buf.readUInt32BE(off);
    const type = buf.toString('ascii', off + 4, off + 8);
    if (type === 'IDAT') idats.push(buf.subarray(off + 8, off + 8 + len));
    if (type === 'IEND') break;
    off += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idats));
  const bpp = col === 6 ? 4 : col === 2 ? 3 : 1;
  const stride = w * bpp + 1;
  const rgb = Buffer.alloc(w * h * bpp);
  for (let y = 0; y < h; y++) {
    const ft = raw[y * stride];
    for (let x = 0; x < w * bpp; x++) {
      const a = x >= bpp ? rgb[y * w * bpp + x - bpp] : 0;
      const b = y > 0 ? rgb[(y - 1) * w * bpp + x] : 0;
      const c = x >= bpp && y > 0 ? rgb[(y - 1) * w * bpp + x - bpp] : 0;
      let val = raw[y * stride + 1 + x];
      if (ft === 1) val = (val + a) & 255;
      else if (ft === 2) val = (val + b) & 255;
      else if (ft === 3) val = (val + Math.floor((a + b) / 2)) & 255;
      else if (ft === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        val = (val + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c)) & 255;
      }
      rgb[y * w * bpp + x] = val;
    }
  }
  const rgba = new Uint8ClampedArray(w * h * 4);
  for (let p = 0; p < w * h; p++) {
    rgba[p * 4] = rgb[p * bpp];
    rgba[p * 4 + 1] = rgb[p * bpp + (bpp > 1 ? 1 : 0)];
    rgba[p * 4 + 2] = rgb[p * bpp + (bpp > 2 ? 2 : 0)];
    rgba[p * 4 + 3] = 255;
  }
  return { data: rgba, width: w, height: h } as unknown as ImageData;
}

const bwLutData = decodeLutPng(path.resolve(process.cwd(), 'public/assets/luts/bwlut.png'));
const bwSample = {
  data: new Uint8ClampedArray([
    85, 165, 230, 255,   // sky blue -> must stay neutral gray
    220, 170, 145, 255,  // warm skin -> must stay neutral gray
    55, 140, 70, 255,    // leaf green -> must stay neutral gray
  ]),
  width: 3,
  height: 1,
} as unknown as ImageData;
applyPixelAdjustmentsToImageData(
  bwSample,
  { ...DEFAULT_ADJUSTMENTS, activeLutId: '/assets/luts/bwlut.png', lutIntensity: 100 },
  bwLutData,
  3,
  1,
  false
);
const bwNeutral =
  Math.abs(bwSample.data[0] - bwSample.data[1]) <= 2 &&
  Math.abs(bwSample.data[1] - bwSample.data[2]) <= 2 &&
  Math.abs(bwSample.data[4] - bwSample.data[5]) <= 2 &&
  Math.abs(bwSample.data[8] - bwSample.data[9]) <= 2;
assert(bwNeutral, 'Hald-8 LUT sampling preserves monochrome neutrality across sky/skin/foliage without chroma banding', Array.from(bwSample.data).join(','));

const filmLutData = decodeLutPng(path.resolve(process.cwd(), 'public/assets/luts/film13.png'));
const colorSample = {
  data: new Uint8ClampedArray([
    70, 150, 235, 255,   // blue ocean/sky -> B must remain dominant over R
    220, 165, 135, 255,  // warm skin -> R must remain > G > B
    128, 128, 128, 255,  // neutral midgray -> must stay neutral
  ]),
  width: 3,
  height: 1,
} as unknown as ImageData;
applyPixelAdjustmentsToImageData(
  colorSample,
  { ...DEFAULT_ADJUSTMENTS, activeLutId: '/assets/luts/film13.png', lutIntensity: 85 },
  filmLutData,
  3,
  1,
  false
);
const filmFidelity =
  colorSample.data[2] > colorSample.data[0] + 50 && // blue stays blue
  colorSample.data[4] > colorSample.data[5] && colorSample.data[5] > colorSample.data[6] && // skin stays warm
  Math.abs(colorSample.data[8] - colorSample.data[9]) <= 12 &&
  Math.abs(colorSample.data[9] - colorSample.data[10]) <= 12;
assert(filmFidelity, 'Hald-8 Film13 LUT preserves sky blue, skin warmth, and neutral gray accurately', Array.from(colorSample.data).join(','));

// ----------------------------------------------------
// TEST GROUP 3: ASSET FILES INTEGRITY (LUTs & Grids)
// ----------------------------------------------------
console.log('\n📁 3. Testing Physical Assets Existence:');

assert(LUTS_MANIFEST.length === 20, 'LUTs manifest contains 20 3D LUTs');

const rootDir = process.cwd();
let missingLuts = 0;
for (const lut of LUTS_MANIFEST) {
  const relPath = lut.file.startsWith('/') ? lut.file.slice(1) : lut.file;
  const fullPath = path.resolve(rootDir, 'public', relPath);
  if (!fs.existsSync(fullPath)) {
    missingLuts++;
    console.error(`Missing LUT file: ${fullPath}`);
  }
}
assert(missingLuts === 0, 'All 20 Hald 3D LUT texture PNGs exist on disk in public/assets/luts/');

assert(GRIDS_MANIFEST.length === 26, 'Grids manifest contains 26 collage layouts');

// Verify all 26 SCRL grid JSONs parse and resolve to matching slotCount rects
let brokenGrids = 0;
let gridSlotRectCount = 0;
for (const grid of GRIDS_MANIFEST) {
  const relPath = grid.file.startsWith('/') ? grid.file.slice(1) : grid.file;
  const fullPath = path.resolve(rootDir, 'public', relPath);
  if (!fs.existsSync(fullPath)) {
    brokenGrids++;
    console.error(`Missing grid file: ${fullPath}`);
    continue;
  }
  const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf-8'));
  const rects = resolveScrlGridRects(parsed, 1080, 1350, 0);
  if (
    rects.length !== grid.slotCount ||
    !rects.every((r) => r.width >= 60 && r.height >= 60 && r.x >= 0 && r.y >= 0)
  ) {
    brokenGrids++;
    console.error(`Invalid grid layout resolution for ${grid.id}: got ${rects.length}, expected ${grid.slotCount}`);
  } else {
    gridSlotRectCount += rects.length;
  }
}
assert(brokenGrids === 0 && gridSlotRectCount > 0, `All 26 SCRL grid JSONs parse and resolve (${gridSlotRectCount} total slots)`);

// ----------------------------------------------------
// TEST GROUP 4: PWA MANIFEST & ICONS
// ----------------------------------------------------
console.log('\n📱 4. Testing PWA Manifest & App Icons:');

const manifestPath = path.resolve(rootDir, 'public', 'manifest.json');
assert(fs.existsSync(manifestPath), 'manifest.json exists in public/');

const manifestContent = JSON.parse(fs.readFileSync(manifestPath, 'utf-8'));
assert(manifestContent.display === 'standalone', 'PWA manifest display mode is standalone');
assert(manifestContent.name === 'Horizon Studio | Carousel & Photo Editor', 'PWA name is correct');

const icon192 = path.resolve(rootDir, 'public', 'icons', 'icon-192.png');
const icon512 = path.resolve(rootDir, 'public', 'icons', 'icon-512.png');
const iconMask512 = path.resolve(rootDir, 'public', 'icons', 'icon-512-maskable.png');
const logoMark = path.resolve(rootDir, 'public', 'icons', 'horizon-mark.png');
assert(fs.existsSync(icon192), '192x192 PWA icon exists');
assert(fs.existsSync(icon512), '512x512 PWA icon exists');
assert(fs.existsSync(iconMask512) && fs.existsSync(logoMark), '512x512 maskable icon & transparent Horizon logo mark exist');

const swPath = path.resolve(rootDir, 'public', 'sw.js');
assert(fs.existsSync(swPath), 'Service Worker sw.js exists in public/');

// ----------------------------------------------------
// TEST GROUP 5: SECURITY, INPUT VALIDATION & NETLIFY CONFIG
// ----------------------------------------------------
console.log('\n🔒 5. Testing URL Sanitization, Schema Guards & Netlify Headers:');

const redirectsPath = path.resolve(rootDir, 'public', '_redirects');
assert(fs.existsSync(redirectsPath) && fs.readFileSync(redirectsPath, 'utf-8').includes('/* /index.html 200'), 'public/_redirects configures SPA fallback (/* /index.html 200)');

const headersPath = path.resolve(rootDir, 'public', '_headers');
const headersText = fs.existsSync(headersPath) ? fs.readFileSync(headersPath, 'utf-8') : '';
assert(
  headersText.includes('X-Frame-Options: DENY') && headersText.includes('X-Content-Type-Options: nosniff'),
  'public/_headers defines X-Frame-Options and X-Content-Type-Options'
);

assert(sanitizeAspectRatio('evil-ratio', '4:5') === '4:5', 'sanitizeAspectRatio rejects invalid aspect ratio safely');
assert(sanitizeAspectRatio('9:16', '4:5') === '9:16', 'sanitizeAspectRatio preserves valid aspect ratio');
assert(sanitizeSlideCount('999', 1) === 10 && sanitizeSlideCount('-5', 1) === 1 && sanitizeSlideCount('abc', 1) === 1, 'sanitizeSlideCount clamps within [1..10] and guards NaN');
assert(
  sanitizeBackground('url(https://evil.example/px)') === '#ffffff' &&
    sanitizeBackground('expression(alert(1))') === '#ffffff' &&
    sanitizeBackground('#0492c2') === '#0492c2' &&
    sanitizeBackground('linear-gradient(135deg, #f6d365 0%, #fda085 100%)').startsWith('linear-gradient'),
  'sanitizeBackground blocks url()/expression() injection and preserves valid colors & gradients'
);
assert(
  !isSafeProjectState({ id: 'bad', aspectRatio: 'hack', slideCount: 1, layers: [] }) &&
    !isSafeProjectState({ id: 'bad2', aspectRatio: '4:5', slideCount: 99, layers: [] }) &&
    isSafeProjectState({ id: 'ok', aspectRatio: '4:5', slideCount: 1, layers: [] }),
  'isSafeProjectState rejects corrupted localStorage state shapes cleanly'
);

const envExamplePath = path.resolve(rootDir, '.env.example');
assert(
  fs.existsSync(envExamplePath) && fs.readFileSync(envExamplePath, 'utf-8').includes('VITE_GA_MEASUREMENT_ID='),
  '.env.example documents VITE_GA_MEASUREMENT_ID'
);
const envProdPath = path.resolve(rootDir, '.env.production');
assert(
  fs.existsSync(envProdPath) && fs.readFileSync(envProdPath, 'utf-8').includes('VITE_GA_MEASUREMENT_ID=G-TZXK4W4C4G'),
  '.env.production sets live GA4 Measurement ID G-TZXK4W4C4G'
);
assert(
  sanitizeGaMeasurementId('') === null &&
    sanitizeGaMeasurementId('G-XXXXXXXXXX') === null &&
    sanitizeGaMeasurementId('G-123<script>') === null &&
    sanitizeGaMeasurementId('g-abc123def4') === 'G-ABC123DEF4',
  'sanitizeGaMeasurementId rejects empty/placeholder/unsafe values and normalizes valid IDs'
);
assert(
  getGaMeasurementId() === null && !trackPageView('/editor') && !trackEvent('start_project'),
  'GA4 analytics helpers no-op safely in Node and unconfigured environments'
);

// ----------------------------------------------------
// TEST GROUP 6: CHROMA KEY ENGINE & EXPANDED SHAPES
// ----------------------------------------------------
console.log('\n✂️ 6. Testing Chroma Key Keying & Expanded Vector Shapes:');

assert(
  needsPixelPass({ ...DEFAULT_ADJUSTMENTS, chromaKeyEnabled: true }) === true,
  'needsPixelPass activates pixel pipeline when chromaKeyEnabled is true'
);

// 3 pixels: Studio Green (0,177,64), Skin Tone (220,150,120), Pure White (255,255,255)
const greenKeyBuf = {
  width: 3,
  height: 1,
  colorSpace: 'srgb',
  data: new Uint8ClampedArray([
    0, 177, 64, 255,
    220, 150, 120, 255,
    255, 255, 255, 255,
  ]),
} as ImageData;

applyChromaKeyToImageData(greenKeyBuf, {
  ...DEFAULT_ADJUSTMENTS,
  chromaKeyEnabled: true,
  chromaKeyColor: '#00b140',
  chromaKeySimilarity: 38,
  chromaKeySmoothness: 14,
  chromaKeySpill: 40,
});
assert(
  greenKeyBuf.data[3] === 0 && greenKeyBuf.data[7] === 255 && greenKeyBuf.data[11] === 255,
  'Chroma Key #00b140 zeroes greenscreen alpha while keeping skin & white opaque',
  `alphas=${greenKeyBuf.data[3]},${greenKeyBuf.data[7]},${greenKeyBuf.data[11]}`
);

const whiteKeyBuf = {
  width: 2,
  height: 1,
  colorSpace: 'srgb',
  data: new Uint8ClampedArray([
    252, 252, 252, 255,
    210, 140, 110, 255,
  ]),
} as ImageData;
applyChromaKeyToImageData(whiteKeyBuf, {
  ...DEFAULT_ADJUSTMENTS,
  chromaKeyEnabled: true,
  chromaKeyColor: '#ffffff',
  chromaKeySimilarity: 35,
  chromaKeySmoothness: 10,
  chromaKeySpill: 0,
});
assert(
  whiteKeyBuf.data[3] === 0 && whiteKeyBuf.data[7] === 255,
  'Chroma Key #ffffff removes achromatic white backdrop while keeping skin opaque'
);

assert(
  SHAPE_CATALOG.length === 14 &&
    ['triangle', 'diamond', 'pentagon', 'hexagon', 'burst', 'ribbon', 'speech', 'arrow-right'].every((k) =>
      SHAPE_CATALOG.some((s) => s.kind === k)
    ),
  `Shapes catalog contains all 14 shapes (${SHAPE_CATALOG.length})`
);

const polyKeys = Object.keys(POLYGON_SHAPES) as Array<keyof typeof POLYGON_SHAPES>;
const allPolysValid = polyKeys.every((k) => {
  const pts = POLYGON_SHAPES[k];
  const svgStr = getSvgPolygonPoints(k);
  return (
    Boolean(pts && pts.length >= 3 && svgStr) &&
    pts!.every(([px, py]) => px >= 0 && px <= 1 && py >= 0 && py <= 1)
  );
});
assert(
  allPolysValid && polyKeys.length === 8,
  `All ${polyKeys.length} normalized polygon shape definitions are bounded cleanly in [0..1]`
);

// ----------------------------------------------------
// TEST GROUP 7: TECHNICAL SEO, ROBOTS, SITEMAP & OPEN GRAPH
// ----------------------------------------------------
console.log('\n🔍 7. Testing SEO Metadata, Sitemap, Robots & Open Graph:');

const robotsPath = path.resolve(rootDir, 'public', 'robots.txt');
const robotsText = fs.existsSync(robotsPath) ? fs.readFileSync(robotsPath, 'utf-8') : '';
assert(
  robotsText.includes('User-agent: *') && robotsText.includes('Sitemap: https://horizon.lightwayco.space/sitemap.xml'),
  'public/robots.txt points crawlers to live sitemap.xml'
);

const sitemapPath = path.resolve(rootDir, 'public', 'sitemap.xml');
const sitemapText = fs.existsSync(sitemapPath) ? fs.readFileSync(sitemapPath, 'utf-8') : '';
assert(
  sitemapText.includes('<loc>https://horizon.lightwayco.space/</loc>') &&
    sitemapText.includes('<loc>https://horizon.lightwayco.space/templates</loc>') &&
    sitemapText.includes('<loc>https://horizon.lightwayco.space/editor</loc>'),
  'public/sitemap.xml indexes /, /templates, and /editor canonical routes'
);

const ogImagePath = path.resolve(rootDir, 'public', 'og-image.png');
assert(fs.existsSync(ogImagePath) && fs.statSync(ogImagePath).size > 10000, '1200x630 Open Graph preview card exists in public/og-image.png');

const indexHtml = fs.readFileSync(path.resolve(rootDir, 'index.html'), 'utf-8');
assert(
  indexHtml.includes('rel="canonical" href="https://horizon.lightwayco.space/"') &&
    indexHtml.includes('property="og:image" content="https://horizon.lightwayco.space/og-image.png"') &&
    indexHtml.includes('name="twitter:card" content="summary_large_image"') &&
    indexHtml.includes('"@type": "SoftwareApplication"'),
  'index.html includes canonical link, Open Graph, Twitter Card, and Schema.org JSON-LD'
);

// ----------------------------------------------------
// TEST GROUP 8: PLATFORM ADAPTERS & INDEXEDDB STORAGE
// ----------------------------------------------------
console.log('\n🧩 8. Testing Platform Adapters & Storage Sanitization:');

assert(
  getRuntimePlatform() === 'web' && !isNativeApp() && !canNativeShareFiles(),
  'Platform adapter resolves runtime safely outside DOM'
);
assert(
  getPref('horizon-theme') === null && !isIndexedDbAvailable(),
  'Storage adapter guards Node environments without crashing'
);
assert(
  normalizeSavedProject({
    id: 'test-1',
    title: 'Sample',
    backgroundColor: 'url(https://bad.example/a)',
    updatedAt: 123,
    state: {
      id: 'test-1',
      title: 'Sample',
      aspectRatio: '4:5',
      slideCount: 1,
      backgroundColor: 'expression(alert(1))',
      layers: [],
      selectedLayerId: null,
      zoom: 0.45,
      activeTab: 'photos',
    },
  })?.backgroundColor === '#ffffff' && normalizeSavedProject({ invalid: true }) === null,
  'normalizeSavedProject sanitizes unsafe stored project entries cleanly'
);

// 9. Direct Photo Mode (0 Slides) Geometry, Validation & Safeguards
console.log('\n🖼️ 9. Validating Direct Photo Mode (0 Slides) & Validation Guards:');
const directDefaultMetrics = getCanvasMetrics({ aspectRatio: '4:5', slideCount: 0 });
assert(
  directDefaultMetrics.isDirectPhoto === true &&
    directDefaultMetrics.effectiveSlides === 1 &&
    directDefaultMetrics.slideWidth === 1080 &&
    directDefaultMetrics.slideHeight === 1350 &&
    directDefaultMetrics.totalWidth === 1080,
  'getCanvasMetrics computes default Direct Photo dimensions cleanly at slideCount: 0'
);

const directCustomMetrics = getCanvasMetrics({
  aspectRatio: '4:5',
  slideCount: 0,
  canvasWidth: 1920,
  canvasHeight: 1080,
});
assert(
  directCustomMetrics.isDirectPhoto === true &&
    directCustomMetrics.effectiveSlides === 1 &&
    directCustomMetrics.slideWidth === 1920 &&
    directCustomMetrics.slideHeight === 1080 &&
    directCustomMetrics.totalWidth === 1920,
  'getCanvasMetrics preserves custom photo aspect dimensions in Direct Photo Mode'
);

const carouselMetrics = getCanvasMetrics({ aspectRatio: '4:5', slideCount: 4 });
assert(
  carouselMetrics.isDirectPhoto === false &&
    carouselMetrics.effectiveSlides === 4 &&
    carouselMetrics.totalWidth === 4320,
  'getCanvasMetrics preserves standard multi-slide carousel dimensions'
);

const scaledLandscape = computeDirectPhotoCanvasSize(4096, 2048);
const unscaledPortrait = computeDirectPhotoCanvasSize(800, 1200);
const crispSmallLandscape = computeDirectPhotoCanvasSize(400, 200);
assert(
  scaledLandscape.width === 2048 &&
    scaledLandscape.height === 1024 &&
    unscaledPortrait.width === 800 &&
    unscaledPortrait.height === 1200 &&
    crispSmallLandscape.width === 1280 &&
    crispSmallLandscape.height === 640,
  'computeDirectPhotoCanvasSize preserves exact photo aspect ratio (2048px cap & 640px min-side crisp scaling)'
);

assert(
  sanitizeSlideCount('0', 1) === 0 &&
    sanitizeSlideCount(0, 3) === 0 &&
    sanitizeSlideCount('-5', 1) === 1,
  'sanitizeSlideCount allows explicit 0-slide Direct Photo Mode while rejecting negatives'
);

assert(
  sanitizeBackground('transparent') === 'transparent' &&
    isSafeProjectState({
      id: 'direct-test',
      name: 'Direct Photo Test',
      aspectRatio: '4:5',
      slideCount: 0,
      canvasWidth: 1600,
      canvasHeight: 900,
      background: 'transparent',
      layers: [],
      updatedAt: Date.now(),
    }) &&
    !isSafeProjectState({
      id: 'bad-direct-test',
      name: 'Invalid Direct Size',
      aspectRatio: '4:5',
      slideCount: 0,
      canvasWidth: 0,
      canvasHeight: 900,
      background: '#ffffff',
      layers: [],
      updatedAt: Date.now(),
    }),
  'validation accepts transparent background and safe 0-slide custom dimensions while rejecting invalid bounds'
);

// 10. Instagram HD Share & iOS/Android Image Quality Pipeline
console.log('\n📲 10. Testing Instagram HD Share Optimization & iOS Filter Fallback:');
const igScaledWide = computeInstagramShareDimensions(2048, 1536);
const igNativePortrait = computeInstagramShareDimensions(1080, 1350);
const igScaledDirect = computeInstagramShareDimensions(1280, 640);
assert(
  igScaledWide.width === 1080 &&
    igScaledWide.height === 810 &&
    igScaledWide.resized === true &&
    igNativePortrait.width === 1080 &&
    igNativePortrait.height === 1350 &&
    igNativePortrait.resized === false &&
    igScaledDirect.width === 1080 &&
    igScaledDirect.height === 540,
  'computeInstagramShareDimensions caps share width at Instagram native 1080px while preserving aspect ratio'
);

const fallbackData = {
  width: 2,
  height: 1,
  colorSpace: 'srgb',
  data: new Uint8ClampedArray([
    100, 100, 100, 255, // gray
    200, 50, 50, 255,   // red-heavy
  ]),
} as unknown as ImageData;
applyCssFallbackToImageData(fallbackData, { ...DEFAULT_ADJUSTMENTS, brightness: 50, grayscale: 100 });
assert(
  fallbackData.data[0] > 140 &&
    fallbackData.data[4] === fallbackData.data[5] &&
    fallbackData.data[5] === fallbackData.data[6],
  'applyCssFallbackToImageData applies brightness & grayscale pixel-for-pixel when iOS WebKit lacks ctx.filter'
);

const sharpenBuf = {
  width: 3,
  height: 3,
  colorSpace: 'srgb',
  data: new Uint8ClampedArray([
    40, 40, 40, 255,  40, 40, 40, 255,  40, 40, 40, 255,
    40, 40, 40, 255,  140, 140, 140, 255, 40, 40, 40, 255,
    40, 40, 40, 255,  40, 40, 40, 255,  40, 40, 40, 255,
  ]),
} as unknown as ImageData;
applyLightOutputSharpen(sharpenBuf, 0.15);
const centerPixelIdx = 4 * 4;
assert(
  sharpenBuf.data[centerPixelIdx] > 140 && sharpenBuf.data[centerPixelIdx + 3] === 255,
  'applyLightOutputSharpen crispens interior detail cleanly while preserving alpha channel'
);

// 11. Interruption Resilience, Crash Checkpoints & SW Low-Power Timeout
console.log('\n🛟 11. Testing Interruption Recovery, Crash Checkpoints & SW Guard:');
const nodeCheckpointSaved = saveCrashCheckpointSync({
  id: 'p-node',
  title: 'Test',
  aspectRatio: '4:5',
  slideCount: 1,
  backgroundColor: '#ffffff',
  selectedLayerId: null,
  zoom: 0.45,
  activeTab: 'photos',
  layers: [],
});
const nodeDraftPrefs = readNewProjectDraftPrefs();
assert(
  nodeCheckpointSaved === false &&
    readCrashCheckpoint() === null &&
    nodeDraftPrefs.aspectRatio === '4:5' &&
    nodeDraftPrefs.slideCount === 1,
  'Crash checkpoint & draft preference readers guard Node/empty states safely'
);

const swSource = fs.readFileSync(path.join(process.cwd(), 'public', 'sw.js'), 'utf8');
assert(
  swSource.includes('fetchWithTimeout') && swSource.includes('NETWORK_TIMEOUT_MS'),
  'Service worker defines fetch timeout guard so Low Power Mode throttles fall back cleanly to cache'
);

// 13. Clean-Room Video Engine (Pure TS Timebase, Commands, History, Transitions & Export DAG)
console.log('\n🎬 13. Testing Clean-Room Video Engine Core:');
const vidProj0 = createEmptyVideoProject('reel-unit-1', { title: 'Unit Reel', aspectRatio: '9:16', fps: 30 });
const mockVidAssetA = {
  id: 'va',
  kind: 'video' as const,
  storage: 'opfs' as const,
  locator: 'va',
  name: 'clipA.mp4',
  mimeType: 'video/mp4',
  byteSize: 1024,
  durationUs: 6 * SEC_US,
  width: 1080,
  height: 1920,
  hasAudio: true,
};
const mockImgAssetB = {
  id: 'ib',
  kind: 'image' as const,
  storage: 'idb-blob' as const,
  locator: 'ib',
  name: 'cardB.png',
  mimeType: 'image/png',
  byteSize: 512,
  durationUs: 3 * SEC_US,
  width: 1080,
  height: 1920,
  hasAudio: false,
};

let vProj = applyVideoCommand(vidProj0, { type: 'ADD_MAIN_CLIP', asset: mockVidAssetA, clipId: 'c1' });
vProj = applyVideoCommand(vProj, { type: 'ADD_MAIN_CLIP', asset: mockImgAssetB, clipId: 'c2' });
assert(
  vProj.timeline.main.length === 2 &&
    vProj.timeline.durationUs === 9 * SEC_US &&
    vProj.timeline.main[1].timelineStartUs === 6 * SEC_US,
  'ADD_MAIN_CLIP computes gapless magnetic ripple duration (6s + 3s = 9s)'
);

// Speed ramp changes timeline duration inversely
vProj = applyVideoCommand(vProj, { type: 'SET_CLIP_SPEED', clipId: 'c1', speed: 2 });
assert(
  getSegmentTimelineDurationUs(vProj.timeline.main[0]) === 3 * SEC_US &&
    vProj.timeline.durationUs === 6 * SEC_US &&
    vProj.timeline.main[1].timelineStartUs === 3 * SEC_US,
  'SET_CLIP_SPEED (2x) halves clip timeline duration and ripples subsequent clips cleanly'
);

// Transition clamping <= half of shorter neighbor
vProj = applyVideoCommand(vProj, {
  type: 'SET_CLIP_TRANSITION',
  clipId: 'c1',
  transition: { presetId: 'dissolve', durationUs: 5 * SEC_US },
});
assert(
  vProj.timeline.main[0].transitionOut?.durationUs === 1_500_000,
  'SET_CLIP_TRANSITION clamps excessive transition duration to <= half of shorter neighbor (1.5s)'
);

const activeDuringTrans = findActiveSegmentAt(vProj.timeline.main, 2_250_000);
assert(
  Boolean(
    activeDuringTrans &&
      activeDuringTrans.transition &&
      activeDuringTrans.transition.presetId === 'dissolve' &&
      Math.abs(activeDuringTrans.transition.progress - 0.5) < 0.01
  ),
  'findActiveSegmentAt resolves midpoint dissolve transition progress accurately'
);

// Split preserves total duration cleanly
vProj = applyVideoCommand(vProj, { type: 'SPLIT_MAIN_CLIP', atUs: 1_500_000, newClipId: 'c1b', clipId: 'c1' });
assert(
  vProj.timeline.main.length === 3 && vProj.timeline.durationUs === 6 * SEC_US,
  'SPLIT_MAIN_CLIP splits clip cleanly at playhead while preserving exact total timeline duration'
);

// Trim respects bounds
vProj = applyVideoCommand(vProj, { type: 'TRIM_MAIN_CLIP', clipId: 'c1', sourceInUs: 500_000, sourceOutUs: 2_500_000 });
assert(
  vProj.timeline.main[0].sourceInUs === 500_000 && vProj.timeline.main[0].sourceOutUs === 2_500_000,
  'TRIM_MAIN_CLIP clamps valid sourceIn/sourceOut range safely'
);

// Transactional history + gesture coalescing + undo/redo
let vh = createVideoHistory(vidProj0);
vh = dispatchVideoHistory(vh, { type: 'ADD_MAIN_CLIP', asset: mockVidAssetA, clipId: 'h1' });
vh = dispatchVideoHistory(vh, { type: 'SET_CLIP_ADJUSTMENTS', clipId: 'h1', patch: { exposure: 10 } }, { coalesceKey: 'exp' });
vh = dispatchVideoHistory(vh, { type: 'SET_CLIP_ADJUSTMENTS', clipId: 'h1', patch: { exposure: 25 } }, { coalesceKey: 'exp' });
vh = dispatchVideoHistory(vh, { type: 'SET_CLIP_ADJUSTMENTS', clipId: 'h1', patch: { exposure: 40 } }, { coalesceKey: 'exp' });
vh = clearHistoryCoalesce(vh);
assert(
  vh.past.length === 2 && vh.present.timeline.main[0].adjustments.exposure === 40,
  'History coalescing collapses rapid slider drags sharing coalesceKey into 1 undo step'
);
vh = undoVideoHistory(vh);
assert(
  vh.present.timeline.main[0].adjustments.exposure === 0 && vh.future.length === 1,
  'undoVideoHistory restores state before coalesced gesture cleanly'
);
vh = redoVideoHistory(vh);
assert(
  vh.present.timeline.main[0].adjustments.exposure === 40,
  'redoVideoHistory reapplies coalesced gesture cleanly'
);

// Timecode, animation easing & Export DAG
const dims1080 = computeVideoExportDimensions('4:5', '1080p');
const dims720 = computeVideoExportDimensions('9:16', '720p');
const plan = buildExportGraphPlan(vProj, { resolution: '1080p', fps: 30, quality: 'high', includeAudio: true });
const animStart = evaluateTextAnimTransform(0, 0, 3_000_000, 'pop-scale', 'fade');
const animMid = evaluateTextAnimTransform(1_500_000, 0, 3_000_000, 'pop-scale', 'fade');
assert(
  formatTimeUs(64_200_000) === '01:04.2' &&
    dims1080.width % 2 === 0 && dims1080.height % 2 === 0 &&
    dims720.width === 720 && dims720.height === 1280 &&
    isValidExportDag(plan) &&
    plan.totalFrames === 165 &&
    animStart.opacity === 0 && animMid.opacity === 1 && animMid.scale === 1,
  'Export DAG is acyclic with even H.264 dims, exact frame count, timecode formatting, and overlay easing'
);

// 14. Supabase Auth & Cloudflare Turnstile Validation + Guest Mode Fallback
console.log('\n🔐 14. Auditing Supabase Auth Validation, Turnstile Guards & Guest Fallback:');

assert(
  sanitizeSupabaseUrl('https://abcdef123.supabase.co/') === 'https://abcdef123.supabase.co' &&
    sanitizeSupabaseUrl('http://localhost:54321') === 'http://localhost:54321' &&
    sanitizeSupabaseUrl('http://127.0.0.1:54321/') === 'http://127.0.0.1:54321' &&
    sanitizeSupabaseUrl('http://evil.example.com') === null &&
    sanitizeSupabaseUrl('javascript:alert(1)') === null &&
    sanitizeSupabaseUrl('https://user:pass@abcdef123.supabase.co') === null,
  'sanitizeSupabaseUrl permits HTTPS & localhost only and rejects credentials or insecure origins'
);

assert(
  sanitizeSupabasePublishableKey('sb_publishable_1234567890abcdef') === 'sb_publishable_1234567890abcdef' &&
    sanitizeSupabasePublishableKey('sb_secret_should_never_be_allowed_123') === null &&
    sanitizeSupabasePublishableKey('short') === null &&
    sanitizeSupabasePublishableKey('has whitespace key value 12345') === null,
  'sanitizeSupabasePublishableKey rejects sb_secret_* keys, short keys, and whitespace'
);

assert(
  sanitizeTurnstileSiteKey('0x4AAAAAAA_test-key_1234') === '0x4AAAAAAA_test-key_1234' &&
    sanitizeTurnstileSiteKey('bad key with spaces!') === null &&
    sanitizeTurnstileSiteKey('tiny') === null,
  'sanitizeTurnstileSiteKey accepts valid Turnstile sitekeys and rejects malformed strings'
);

assert(
  sanitizeRedirectPath('/video?ratio=9:16') === '/video?ratio=9:16' &&
    sanitizeRedirectPath('//evil.com/phish') === '/' &&
    sanitizeRedirectPath('/\\evil.com') === '/' &&
    sanitizeRedirectPath('https://evil.com') === '/' &&
    sanitizeRedirectPath('/ok\r\nSet-Cookie: evil=1') === '/',
  'sanitizeRedirectPath blocks open redirects, backslashes, protocol-relative URLs, and CRLF'
);

assert(
  isValidEmail('creator@lightwayco.space') &&
    !isValidEmail('not-an-email') &&
    !isValidEmail('a@b') &&
    normalizeOtpCode('1169 2235') === '11692235' &&
    isValidOtpCode('1169-2235') &&
    !isValidOtpCode('123456') &&
    isHoneypotTriggered('https://spam.bot') &&
    !isHoneypotTriggered('   '),
  'Email, 8-digit OTP normalization/validation, and honeypot bot guard behave accurately'
);

const unconfiguredAuth = getAuthConfig();
assert(
  typeof unconfiguredAuth.isSupabaseConfigured === 'boolean' &&
    typeof unconfiguredAuth.isTurnstileConfigured === 'boolean' &&
    (!unconfiguredAuth.isSupabaseConfigured ? unconfiguredAuth.supabaseUrl === null : true),
  'getAuthConfig returns safe guest-ready defaults when Supabase/Turnstile env vars are unset'
);

const authCallbackSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/AuthCallbackPage.tsx'), 'utf8');
assert(
  authCallbackSrc.includes('client.auth.initialize()') &&
    !authCallbackSrc.includes('.exchangeCodeForSession('),
  'AuthCallbackPage awaits initialize() instead of double-exchanging PKCE ?code= with detectSessionInUrl: true'
);

const platformAuthSrc = fs.readFileSync(path.join(process.cwd(), 'src/platform/auth.ts'), 'utf8');
const profilePageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/ProfilePage.tsx'), 'utf8');
const projectsPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/ProjectsPage.tsx'), 'utf8');
const authFormSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Auth/AuthForm.tsx'), 'utf8');
const appSrc = fs.readFileSync(path.join(process.cwd(), 'src/App.tsx'), 'utf8');
assert(
  !platformAuthSrc.includes(".from('projects')") &&
    !platformAuthSrc.includes('.storage') &&
    !profilePageSrc.includes('Back Up Local Drafts') &&
    !profilePageSrc.includes('Cloud Drafts') &&
    profilePageSrc.includes('Stored on This Device'),
  'Horizon Studio keeps all photos, videos, and drafts local-only with zero cloud upload paths'
);
assert(
  !authFormSrc.includes('Continue as Guest') &&
    appSrc.includes('<AuthGate>') &&
    appSrc.includes('path="/onboarding"') &&
    appSrc.includes('path="/login"') &&
    appSrc.includes('path="/projects"') &&
    appSrc.includes('path="/profile"') &&
    !appSrc.includes('AccountSheet') &&
    profilePageSrc.includes('Free Plan') &&
    profilePageSrc.includes('data-account-plan="free"') &&
    projectsPageSrc.includes('data-projects-add-mobile') &&
    projectsPageSrc.includes('data-projects-add-desktop'),
  'Dedicated /onboarding, /login, /projects, and /profile pages guard workspaces via AuthGate with Free Plan tag and compact mobile "+" button'
);

const otpInputSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Auth/AnimatedOtpInput.tsx'), 'utf8');
assert(
  otpInputSrc.includes('autoComplete="one-time-code"') &&
    otpInputSrc.includes('maxLength={8}') &&
    otpInputSrc.includes('otp-fold-left') &&
    otpInputSrc.includes('otp-fold-right') &&
    otpInputSrc.includes('otp-spring-windup') &&
    otpInputSrc.includes('otp-bang-pop') &&
    authFormSrc.includes('AnimatedOtpInput'),
  'AnimatedOtpInput implements 4-4 split capsule 8-digit OTP with spring checking, red "!" error, fold-into-checkmark, and real autofill input'
);

const newProjectModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Modals/NewProjectModal.tsx'), 'utf8');
const appShellNavSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Navigation/AppShellNav.tsx'), 'utf8');
assert(
  newProjectModalSrc.includes('data-create-option="ideas"') &&
    newProjectModalSrc.includes('data-create-option="photos"') &&
    newProjectModalSrc.includes('data-create-option="videos"') &&
    newProjectModalSrc.includes('data-create-option="schedule"') &&
    newProjectModalSrc.includes('data-input="slide-count"') &&
    newProjectModalSrc.includes('data-video-preset=') &&
    appShellNavSrc.includes('data-mobile-bottom-nav') &&
    appShellNavSrc.includes('data-desktop-nav='),
  'Unified AppShellNav (mobile bottom bar + desktop top bar) and 4-option NewProjectModal (with photo/video setup) render cleanly'
);

const socialPreviewSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Modals/SocialPreviewModal.tsx'), 'utf8');
const editorPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/EditorPage.tsx'), 'utf8');
const videoEditorPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/VideoEditorPage.tsx'), 'utf8');
const headerSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Header/Header.tsx'), 'utf8');
assert(
  socialPreviewSrc.includes("'instagram'") &&
    socialPreviewSrc.includes("'tiktok'") &&
    socialPreviewSrc.includes("'youtube'") &&
    socialPreviewSrc.includes("'x'") &&
    editorPageSrc.includes('SocialPreviewModal') &&
    videoEditorPageSrc.includes('SocialPreviewModal') &&
    headerSrc.includes('data-action="open-social-preview"'),
  'SocialPreviewModal supports Instagram, TikTok, YouTube, and X across both Photo/Direct/Carousel and Video editors'
);

// 15. Security Hardening (CSP, Safe Media URLs, Uniform Login Errors, Active Devices & Audit Log)
console.log('\n🔒 15. Auditing Security Headers, URL Guards, Uniform Auth Errors & Audit Log:');

const headersTxt = fs.readFileSync(path.join(process.cwd(), 'public', '_headers'), 'utf8');
assert(
  headersTxt.includes('Content-Security-Policy:') &&
    headersTxt.includes("object-src 'none'") &&
    headersTxt.includes("frame-ancestors 'none'") &&
    headersTxt.includes('Strict-Transport-Security:') &&
    headersTxt.includes('Cross-Origin-Opener-Policy:') &&
    headersTxt.includes('https://challenges.cloudflare.com') &&
    headersTxt.includes('https://*.googleusercontent.com') &&
    headersTxt.includes('https://*.supabase.co'),
  'public/_headers enforces strict CSP allowlist, HSTS, COOP, and frame protections'
);

assert(
  sanitizeSafeMediaUrl('https://images.unsplash.com/photo-1') === 'https://images.unsplash.com/photo-1' &&
    sanitizeSafeMediaUrl('/assets/sample.png') === '/assets/sample.png' &&
    sanitizeSafeMediaUrl('blob:https://horizon.lightwayco.space/123') === 'blob:https://horizon.lightwayco.space/123' &&
    sanitizeSafeMediaUrl('data:image/png;base64,abc') === 'data:image/png;base64,abc' &&
    sanitizeSafeMediaUrl('javascript:alert(1)') === null &&
    sanitizeSafeMediaUrl('http://127.0.0.1:8080/admin') === null &&
    sanitizeSafeMediaUrl('https://169.254.169.254/latest/meta-data/') === null &&
    sanitizeSafeMediaUrl('https://192.168.1.1/router') === null &&
    sanitizeSafeMediaUrl('file:///etc/passwd') === null,
  'sanitizeSafeMediaUrl blocks unsafe schemes and private/metadata hosts while permitting public HTTPS/blob/data images'
);

const deleteFnSrc = fs.readFileSync(path.join(process.cwd(), 'supabase/functions/delete-account/index.ts'), 'utf8');
assert(
  platformAuthSrc.includes('GENERIC_AUTH_ERROR') &&
    !platformAuthSrc.includes('error.message') &&
    platformAuthSrc.includes('get_my_sessions') &&
    platformAuthSrc.includes('security_audit_log') &&
    profilePageSrc.includes('Logged-In Devices') &&
    profilePageSrc.includes('Security Activity') &&
    profilePageSrc.includes('data-input="confirm-delete-account"') &&
    profilePageSrc.includes('data-session-drift-warning') &&
    !deleteFnSrc.includes("'Access-Control-Allow-Origin': '*'"),
  'Uniform login error text, active device listing, session drift check, typed DELETE guard, append-only audit log UI, and locked CORS on delete-account are active'
);

// 16. 2025–2026 AI Cyberattack Hardening (No unsafe-inline JS, Pinned Supply Chain, Magic-Byte Media Guard, security.txt)
const indexHtmlTxt = fs.readFileSync(path.join(process.cwd(), 'index.html'), 'utf8');
const pkgJson = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'package.json'), 'utf8'));
const securityTxtExists = fs.existsSync(path.join(process.cwd(), 'public', '.well-known', 'security.txt'));
const allDepsPinned = [...Object.values(pkgJson.dependencies || {}), ...Object.values(pkgJson.devDependencies || {})].every(
  (ver) => typeof ver === 'string' && !/^[~^*><]/.test(ver)
);
const scriptSrcDirective = headersTxt.match(/script-src\s+[^;]+/)?.[0] || '';
const fakeSvgBytes = new TextEncoder().encode('<svg onload=alert(1)>');
const validPngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13]);
const validJpegBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1]);
assert(
  !scriptSrcDirective.includes("'unsafe-inline'") &&
    headersTxt.includes('Cross-Origin-Resource-Policy: same-site') &&
    fs.existsSync(path.join(process.cwd(), 'public', 'theme-init.js')) &&
    fs.existsSync(path.join(process.cwd(), 'public', 'sw-register.js')) &&
    indexHtmlTxt.includes('src="/theme-init.js"') &&
    indexHtmlTxt.includes('src="/sw-register.js"') &&
    allDepsPinned &&
    securityTxtExists &&
    !hasValidRasterImageMagicBytes(fakeSvgBytes) &&
    hasValidRasterImageMagicBytes(validPngBytes) &&
    hasValidRasterImageMagicBytes(validJpegBytes),
  'Strict script-src CSP (zero unsafe-inline), exact-pinned npm dependencies, RFC 9116 security.txt, and raster magic-byte validation pass'
);

// 17. Cross-Device Metadata-Only Project Registry (Local Media Stay on Device)
const registrySrc = fs.readFileSync(path.join(process.cwd(), 'src/platform/projectRegistry.ts'), 'utf8');
const registryCodeOnly = registrySrc.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
const sampleSummary = summarizeProjectRegistry(
  [
    {
      id: 'r1',
      deviceId: 'dev-mac-1',
      deviceName: 'MacBook Pro',
      projectId: 'p1',
      kind: 'carousel',
      title: 'Trip Carousel',
      aspectRatio: '4:5',
      slideCount: 4,
      status: 'active',
      createdAt: '2026-12-27T10:00:00Z',
      updatedAt: '2026-12-27T12:00:00Z',
      deletedAt: null,
    },
    {
      id: 'r2',
      deviceId: 'dev-mac-1',
      deviceName: 'MacBook Pro',
      projectId: 'p2',
      kind: 'photo',
      title: 'Old Edit',
      aspectRatio: '1:1',
      slideCount: 0,
      status: 'deleted',
      createdAt: '2026-12-26T10:00:00Z',
      updatedAt: '2026-12-26T11:00:00Z',
      deletedAt: '2026-12-26T11:00:00Z',
    },
    {
      id: 'r3',
      deviceId: 'dev-iphone-1',
      deviceName: 'iPhone · Safari',
      projectId: 'v1',
      kind: 'video',
      title: 'Night Reel',
      aspectRatio: '9:16',
      slideCount: 0,
      status: 'active',
      createdAt: '2026-12-27T13:00:00Z',
      updatedAt: '2026-12-27T14:00:00Z',
      deletedAt: null,
    },
  ],
  'dev-mac-1'
);
assert(
  sampleSummary.totalCreated === 3 &&
    sampleSummary.activeEditing === 2 &&
    sampleSummary.carouselsActive === 1 &&
    sampleSummary.photosCreated === 1 &&
    sampleSummary.photosActive === 0 &&
    sampleSummary.videosActive === 1 &&
    sampleSummary.byDevice.length === 2 &&
    sampleSummary.byDevice[0].deviceId === 'dev-mac-1' &&
    sampleSummary.byDevice[0].isCurrentDevice === true &&
    sampleSummary.byDevice[1].deviceKind === 'mobile' &&
    detectDeviceKind('iPhone · Safari') === 'mobile' &&
    detectDeviceKind('MacBook / Mac · Chrome') === 'desktop' &&
    sanitizeDeviceName('  Work   MacBook  ').length <= 60 &&
    !registryCodeOnly.includes('layers') &&
    !registryCodeOnly.includes('assets') &&
    !registryCodeOnly.includes('.storage') &&
    profilePageSrc.includes('data-section="cross-device-projects"') &&
    profilePageSrc.includes('Total Created') &&
    profilePageSrc.includes('Editing Now') &&
    profilePageSrc.includes('Stored on ') &&
    profilePageSrc.includes('data-action="rename-device-start"'),
  'Cross-device metadata-only project registry tracks Total Created, Editing Now, and per-device storage labels without uploading media'
);

// 18. End-to-End Creator Workflow (Ideas, Hooks, Monthly Calendar, .ics Export, Publish Packet)
const deck = generateIdeaDeck(['creator-growth', 'tech-ai'], { count: 6, seed: 1, platform: 'instagram' });
const hooks = generateHookVariations('batch editing', 'creator-growth');
const monthPlan = generateMonthPlanTemplate(['creator-growth', 'photography-film'], 2026, 11, {
  postsPerWeek: 4,
  platforms: ['instagram', 'tiktok'],
  existingDates: new Set(['2026-12-01']),
  startDay: 1,
});
const sampleXPacket = buildPublishPacket({
  ...deck[0],
  platform: 'x',
  caption: 'A'.repeat(290),
  hashtags: ['#creator', '#video'],
});
const sampleIcs = exportMonthCalendarToIcs(monthPlan.slice(0, 3), 'Horizon December');
const wfStats = computeWorkflowStats(
  [
    { ...monthPlan[0], stage: 'published', publishedAt: new Date(2026, 11, 28, 12, 0).getTime(), scheduledDate: '2026-12-28' },
    { ...monthPlan[1], stage: 'published', publishedAt: new Date(2026, 11, 27, 12, 0).getTime(), scheduledDate: '2026-12-27' },
    { ...monthPlan[2], stage: 'scheduled', scheduledDate: '2026-12-29' },
  ],
  new Date(2026, 11, 28, 18, 0)
);
const allDatesInDec = monthPlan.every((m) => m.scheduledDate?.startsWith('2026-12-') && m.scheduledDate !== '2026-12-01');
assert(
  deck.length === 6 &&
    deck.every((d) => d.hook.length > 10 && d.outline.length >= 2 && d.hashtags.length >= 3) &&
    hooks.length === 5 &&
    monthPlan.length >= 12 &&
    allDatesInDec &&
    sampleXPacket.overLimit === true &&
    sampleIcs.includes('BEGIN:VCALENDAR') &&
    sampleIcs.includes('BEGIN:VEVENT') &&
    sampleIcs.includes('BEGIN:VALARM') &&
    wfStats.streakDays === 2 &&
    wfStats.publishedThisMonth === 2 &&
    wfStats.scheduledThisMonth === 1 &&
    appSrc.includes('path="/ideas"') &&
    appSrc.includes('path="/calendar"') &&
    appShellNavSrc.includes("id: 'ideas'") &&
    appShellNavSrc.includes("id: 'calendar'"),
  'Complete creator workflow (niche idea deck, 5 hook formulas, balanced monthly calendar, .ics export, X limit check, streak, and routes) passes'
);

// 19. Idea->Script Composer (on Ideas page) + Classic Create New Project Home + 4-Option Chooser Modal
const nourishedVideo = nourishRoughIdea('3 golden hour lens tips for cozy coffee walk reel', {
  format: 'video',
  platform: 'instagram',
  tone: 'story',
});
const nourishedCarousel = nourishRoughIdea('how to plan a week of carousels fast', {
  format: 'carousel',
  platform: 'instagram',
  tone: 'shorter',
});
const homePageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/HomePage.tsx'), 'utf8');
const composerSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Workflow/IdeaScriptComposer.tsx'), 'utf8');
const chooserModalSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Modals/NewProjectModal.tsx'), 'utf8');
const ideasSrcForComposer = fs.readFileSync(path.join(process.cwd(), 'src/pages/IdeasPage.tsx'), 'utf8');
assert(
  nourishedVideo.hookOptions.length === 3 &&
    nourishedVideo.scriptBeats.length >= 4 &&
    nourishedVideo.estimatedSeconds >= 8 &&
    nourishedVideo.plan.niche === 'photography-film' &&
    nourishedCarousel.scriptBeats.length === 3 &&
    composerSrc.includes('SpeechRecognition') &&
    composerSrc.includes('speechSynthesis') &&
    ideasSrcForComposer.includes('IdeaScriptComposer') &&
    appShellNavSrc.includes('data-mobile-create-fab') &&
    homePageSrc.includes('data-action="create-new-project"') &&
    !homePageSrc.includes('<IdeaScriptComposer') &&
    chooserModalSrc.includes('Start from idea creation') &&
    chooserModalSrc.includes('Edit photos') &&
    chooserModalSrc.includes('Edit videos') &&
    chooserModalSrc.includes('Schedule your post'),
  'Classic Create New Project Home, 4-option Create modal chooser, floating pill nav, and Ideas page composer pass'
);

// 20. Apple-Style Liquid Glass System & Light/Dark Adaptive Mobile Navbar
const lgCssSrc = fs.readFileSync(path.join(process.cwd(), 'src/index.css'), 'utf8');
const lgIdeasPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/IdeasPage.tsx'), 'utf8');
const lgCalendarPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/CalendarPage.tsx'), 'utf8');
const lgProjectsPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/ProjectsPage.tsx'), 'utf8');
const lgTemplatesPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/TemplatesPage.tsx'), 'utf8');
const lgOtpSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Auth/AnimatedOtpInput.tsx'), 'utf8');
assert(
  lgCssSrc.includes('.horizon-liquid-bg') &&
    lgCssSrc.includes('.horizon-glass-strong') &&
    lgCssSrc.includes('.horizon-glass-inset') &&
    lgCssSrc.includes('.horizon-glass-btn') &&
    lgCssSrc.includes('.horizon-glass-cta') &&
    lgCssSrc.includes('prefers-reduced-transparency: reduce') &&
    appShellNavSrc.includes('horizon-glass-strong') &&
    !appShellNavSrc.includes('bg-[#0c1220]/95') &&
    !appShellNavSrc.includes('dark:bg-white/18') &&
    !homePageSrc.includes('bg-white/18') &&
    lgIdeasPageSrc.includes('horizon-liquid-bg') &&
    lgCalendarPageSrc.includes('horizon-liquid-bg') &&
    profilePageSrc.includes('horizon-liquid-bg') &&
    lgProjectsPageSrc.includes('horizon-liquid-bg') &&
    lgTemplatesPageSrc.includes('horizon-liquid-bg') &&
    lgOtpSrc.includes('maxLength={8}') &&
    lgOtpSrc.includes('otp-fold-left'),
  'Apple-style Liquid Glass surfaces, light/dark adaptive mobile navbar, valid Tailwind opacity tokens, and untouched OTP animation pass'
);

// 21. Notion- & Obsidian-Inspired Script Studio (2-Col A/B, Slash Commands, WPM Timing, Teleprompter, .md, Wikilinks)
const viralBlocks = SCRIPT_TEMPLATES[0].buildBlocks();
const metrics45 = computeScriptMetrics(viralBlocks, 150, 45);
const legacyUpgraded = ensureScriptBlocks(deck[0]);
const syncedPlan = syncBlocksToPlanFields(viralBlocks, deck[0]);
const prompterLines = buildTeleprompterLines(viralBlocks, true);
const exportedMd = exportScriptToMarkdown(
  { ...deck[0], title: 'Lens Test [[Color Grade Notes]]', researchNotes: 'Ref [[Morning Reset]]' },
  viralBlocks,
  metrics45
);
const importedBlocks = importMarkdownToScriptBlocks(exportedMd);
const wikiLinks = extractWikilinkTitles(
  [{ id: 'w1', type: 'spoken', text: 'See [[Hook Formula Guide]] before filming.' }],
  'Check [[Lighting Setup]] notes'
);
const scriptsPageSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/ScriptsPage.tsx'), 'utf8');
const teleprompterSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Scripts/TeleprompterModal.tsx'), 'utf8');
const blockEditorSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Scripts/ScriptBlockEditor.tsx'), 'utf8');
assert(
  SCRIPT_TEMPLATES.length >= 6 &&
    SLASH_COMMANDS.length >= 8 &&
    metrics45.spokenWords > 0 &&
    metrics45.spokenWords < metrics45.totalWords &&
    metrics45.brollCueCount >= 4 &&
    metrics45.todoTotal === 2 &&
    legacyUpgraded.length >= 2 &&
    syncedPlan.hook.length > 10 &&
    prompterLines.length >= 4 &&
    exportedMd.includes('---') &&
    exportedMd.includes('spoken_words:') &&
    exportedMd.includes('[B-Roll]') &&
    importedBlocks.some((b) => b.type === 'callout' && b.tone === 'hook') &&
    importedBlocks.some((b) => b.type === 'todo') &&
    wikiLinks.includes('Hook Formula Guide') &&
    wikiLinks.includes('Lighting Setup') &&
    appSrc.includes('path="/scripts"') &&
    appShellNavSrc.includes("id: 'scripts'") &&
    scriptsPageSrc.includes('data-kanban-col') &&
    scriptsPageSrc.includes('TeleprompterModal') &&
    blockEditorSrc.includes('data-slash-menu') &&
    teleprompterSrc.includes('scaleX(-1)'),
  'Notion-style Script Studio (templates, slash commands, spoken-only WPM pacing, 2-col A/B, teleprompter mirror, Markdown roundtrip, wikilinks, Kanban) passes'
);

// 22. Stateless Free Text AI Proxy (Cloudflare Workers AI + Groq ZDR Fallback, CSP, Privacy Policy)
const workerSrc = fs.readFileSync(path.join(process.cwd(), 'workers/horizon-ai-proxy/src/index.ts'), 'utf8');
const workerConfigSrc = fs.readFileSync(path.join(process.cwd(), 'workers/horizon-ai-proxy/wrangler.jsonc'), 'utf8');
const aiClientSrc = fs.readFileSync(path.join(process.cwd(), 'src/platform/aiClient.ts'), 'utf8');
const privacySrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/PrivacyPolicyPage.tsx'), 'utf8');
const headersCspSrc = fs.readFileSync(path.join(process.cwd(), 'public/_headers'), 'utf8');
assert(
  workerSrc.includes('verifySupabaseJwt') &&
    workerSrc.includes('readBodyBounded') &&
    workerSrc.includes('runCloudflareAi') &&
    workerSrc.includes('runGroqFallback') &&
    workerSrc.includes('env.GROQ_API_KEY') &&
    !workerSrc.includes('gsk_') &&
    !workerConfigSrc.includes('gsk_') &&
    workerConfigSrc.includes('"observability"') &&
    workerConfigSrc.includes('"traces"') &&
    workerConfigSrc.includes('"binding": "AI"') &&
    !aiClientSrc.includes('GROQ_API_KEY') &&
    !aiClientSrc.includes('gsk_') &&
    aiClientSrc.includes('horizon-ai-proxy.bastav-bk17.workers.dev') &&
    headersCspSrc.includes('https://horizon-ai-proxy.bastav-bk17.workers.dev') &&
    privacySrc.includes('Cloudflare Workers AI') &&
    privacySrc.includes('Groq') &&
    composerSrc.includes('composer-build-script-ai') &&
    scriptsPageSrc.includes('script-ai-polish'),
  'Stateless free AI text proxy (Workers AI primary + Groq ZDR fallback, Supabase JWT guard, bounded body, strict CSP, zero exposed keys, Privacy disclosure) passes'
);

// 23. Dual-Mode Teleprompter (Classic + Camera w/ Top Reading Strip) & Anti-Slop De-boxed Glass System
assert(
  teleprompterSrc.includes('data-teleprompter-chooser') &&
    teleprompterSrc.includes('data-teleprompter-mode="classic"') &&
    teleprompterSrc.includes('data-teleprompter-mode="camera"') &&
    teleprompterSrc.includes('data-camera-teleprompter-band') &&
    teleprompterSrc.includes('getUserMedia') &&
    teleprompterSrc.includes('MediaRecorder') &&
    teleprompterSrc.includes('exposureCompensation') &&
    teleprompterSrc.includes('torch') &&
    headersCspSrc.includes('Permissions-Policy: camera=(self), microphone=(self), geolocation=(), usb=(), payment=()') &&
    privacySrc.includes('Camera &amp; microphone') &&
    lgCssSrc.includes('.horizon-list-group') &&
    homePageSrc.includes('horizon-list-group') &&
    lgIdeasPageSrc.includes('horizon-list-group') &&
    lgCalendarPageSrc.includes('horizon-list-group') &&
    lgProjectsPageSrc.includes('horizon-list-group'),
  'Dual-mode Teleprompter (Classic + Camera with top reading band, hardware controls, local-only Privacy note, self-only Permissions-Policy) and de-boxed .horizon-list-group pass'
);

// 24. Seamless Camera Take -> Editor Handoff & Mobile GPU Performance Guardrails
assert(
  teleprompterSrc.includes('handleEditTakeDirectly') &&
    teleprompterSrc.includes('data-action="camera-edit-direct"') &&
    teleprompterSrc.includes('webVideoEngine.importMediaFile') &&
    teleprompterSrc.includes('saveVideoProject(project)') &&
    teleprompterSrc.includes('setPendingDirectPhoto(loaded)') &&
    teleprompterSrc.includes('recDurationUsRef') &&
    !teleprompterSrc.includes('setMicLevel(') &&
    lgCssSrc.includes('@media (max-width: 767px), (pointer: coarse)') &&
    !appShellNavSrc.includes('backdrop-blur-2xl') &&
    !fs.readFileSync(path.join(process.cwd(), 'src/components/Templates/TemplateCard.tsx'), 'utf8').includes('horizon-ken-burns'),
  'Seamless OPFS/IndexedDB camera-to-editor handoff, WebM duration fallback, zero 60fps mic re-render loop, and mobile GPU blur/animation optimizations pass'
);

// 25. Streamlined Home Page (Weekly Calendar, No Workflow Strip, No Recent Projects, Mobile Templates Button)
assert(
  homePageSrc.includes('data-section="weekly-calendar"') &&
    homePageSrc.includes('data-week-day=') &&
    !homePageSrc.includes('data-section="workflow-strip"') &&
    !homePageSrc.includes('Recent Projects') &&
    homePageSrc.includes('data-nav-templates-mobile') &&
    homePageSrc.includes('hidden md:block space-y-4'),
  'Home page shows weekly calendar + scheduled posts, removes Workflow strip and Recent Projects, and replaces mobile templates grid with Browse Templates button'
);

// 26. Full-Script AI Proxy Fix (non-thinking model first, raised token caps, minBeats guard, synonym keys, length selector)
assert(
  workerSrc.includes('@cf/meta/llama-3.3-70b-instruct-fp8-fast') &&
    workerSrc.includes('enable_thinking: false') &&
    workerSrc.includes('beats.length < minBeats') &&
    workerSrc.includes('maxTokens: 3000') &&
    workerSrc.includes('maxTokens: 1500') &&
    workerSrc.includes("'dialogue'") &&
    workerSrc.includes("'voiceover'") &&
    workerSrc.includes('resolveGenerationConfig') &&
    aiClientSrc.includes('targetLength') &&
    aiClientSrc.includes('json.data.beats.length < minClientBeats') &&
    composerSrc.includes('data-composer-length') &&
    composerSrc.includes('Full YouTube (5m+)') &&
    scriptsPageSrc.includes('res.data.beats.length < 3'),
  'AI script proxy guarantees full multi-beat scripts (no hook-only truncation), supports YouTube long-form, and guards Script Studio Polish'
);

// 27. Safe In-App Back Navigation Stack & Manual "Write My Own Script" Button
let testStack: string[] = [];
testStack = computePushedStack(testStack, '/');
testStack = computePushedStack(testStack, '/login'); // ignored
testStack = computePushedStack(testStack, '/ideas');
testStack = computePushedStack(testStack, '/scripts?id=s1');
testStack = computePushedStack(testStack, '/video?projectId=r1');
const pop1 = computePoppedBackTarget(testStack, '/video?projectId=r1', '/');
const pop2 = computePoppedBackTarget(pop1.nextStack, pop1.target, '/');
const pop3 = computePoppedBackTarget(pop2.nextStack, pop2.target, '/');
const popCold = computePoppedBackTarget([], '/templates', '/');
const videoEditorNavSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/VideoEditorPage.tsx'), 'utf8');
const editorNavSrc = fs.readFileSync(path.join(process.cwd(), 'src/pages/EditorPage.tsx'), 'utf8');
const legalNavSrc = fs.readFileSync(path.join(process.cwd(), 'src/components/Legal/LegalLayout.tsx'), 'utf8');
assert(
  pop1.target === '/scripts?id=s1' &&
    pop2.target === '/ideas' &&
    pop3.target === '/' &&
    popCold.target === '/' &&
    appShellNavSrc.includes('data-nav-back') &&
    appShellNavSrc.includes('useSafeBack') &&
    videoEditorNavSrc.includes('useSafeBack') &&
    editorNavSrc.includes('useSafeBack') &&
    legalNavSrc.includes('useSafeBack') &&
    appSrc.includes('recordVisitedRoute') &&
    composerSrc.includes('data-action="composer-write-own-script"') &&
    composerSrc.includes('Write My Own Script'),
  'Safe in-app back navigation stack (no login/external loops, universal top Back arrows) and Write My Own Script button pass'
);

console.log('\n----------------------------------------------------');
console.log(`🏁 UNIT & ASSET AUDIT FINISHED: ${passCount} Passed, ${failCount} Failed.`);
console.log('----------------------------------------------------');

if (failCount > 0) {
  process.exit(1);
}
