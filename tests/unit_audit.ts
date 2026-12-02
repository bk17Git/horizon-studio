import fs from 'fs';
import path from 'path';
import { TEMPLATES_CATALOG, TEMPLATE_BUILDERS } from '../src/data/templatePresets';
import { ASPECT_RATIOS, AspectRatioType, DEFAULT_ADJUSTMENTS } from '../src/types/scrl';
import {
  getCssFilterString,
  needsPixelPass,
  applyPixelAdjustmentsToImageData,
  applyChromaKeyToImageData,
} from '../src/utils/filterEngine';
import { SHAPE_CATALOG, POLYGON_SHAPES, getSvgPolygonPoints } from '../src/utils/shapes';
import { LUTS_MANIFEST, GRIDS_MANIFEST } from '../src/data/assetsManifest';
import { resolveScrlGridRects } from '../src/utils/gridLoader';
import {
  sanitizeAspectRatio,
  sanitizeSlideCount,
  sanitizeBackground,
  isSafeProjectState,
} from '../src/utils/validation';
import {
  sanitizeGaMeasurementId,
  getGaMeasurementId,
  trackPageView,
  trackEvent,
} from '../src/utils/analytics';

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

assert(TEMPLATES_CATALOG.length === 10, 'Catalog contains 10 templates', `Found ${TEMPLATES_CATALOG.length}`);

for (const tmpl of TEMPLATES_CATALOG) {
  const builder = TEMPLATE_BUILDERS[tmpl.id];
  assert(Boolean(builder), `Template builder exists for "${tmpl.name}" (${tmpl.id})`);

  if (builder) {
    const cfg = ASPECT_RATIOS[tmpl.ratio];
    const layers = builder(cfg);
    assert(layers.length > 0, `"${tmpl.name}" generates at least 1 layer`, `Generated ${layers.length}`);

    // Verify all layers have valid coordinates, dimensions, and type
    const allValid = layers.every((l) => 
      typeof l.x === 'number' &&
      typeof l.y === 'number' &&
      l.width > 0 &&
      l.height > 0 &&
      (l.type === 'image' || l.type === 'text' || l.type === 'shape')
    );
    assert(allValid, `"${tmpl.name}" all layers have valid geometric bounds & types`);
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
assert(manifestContent.name === 'Horizon Studio — Seamless Carousel Creator', 'PWA name is correct');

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
    sitemapText.includes('<loc>https://horizon.lightwayco.space/editor</loc>'),
  'public/sitemap.xml indexes / and /editor canonical routes'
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

console.log('\n----------------------------------------------------');
console.log(`🏁 UNIT & ASSET AUDIT FINISHED: ${passCount} Passed, ${failCount} Failed.`);
console.log('----------------------------------------------------');

if (failCount > 0) {
  process.exit(1);
}
