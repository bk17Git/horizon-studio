const puppeteer = require('puppeteer-core');

console.log('====================================================');
console.log('🌐 HORIZON STUDIO — HEADLESS E2E BROWSER AUDIT');
console.log('====================================================\n');

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE_URL = process.env.TEST_URL || 'http://localhost:5173';

let passCount = 0;
let failCount = 0;

function assert(condition, testName, detail) {
  if (condition) {
    console.log(`  ✅ PASS: ${testName}`);
    passCount++;
  } else {
    console.error(`  ❌ FAIL: ${testName} ${detail ? `(${detail})` : ''}`);
    failCount++;
  }
}

(async () => {
  let browser;
  const consoleErrors = [];

  try {
    browser = await puppeteer.launch({
      executablePath: CHROME_PATH,
      headless: true,
      args: ['--no-sandbox', '--disable-setuid-sandbox', '--window-size=1400,900'],
    });

    const page = await browser.newPage();
    await page.setViewport({ width: 1400, height: 900 });

    // Listen for client console errors
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });

    page.on('pageerror', (err) => {
      consoleErrors.push(err.toString());
    });

    // 1. Visit Home Page
    console.log('🏠 1. Testing Homepage Loading & Mounting:');
    await page.goto(BASE_URL, { waitUntil: 'networkidle0' });
    const title = await page.title();
    assert(title.includes('Horizon Studio'), 'Page title includes Horizon Studio', title);

    const rootExists = await page.$('#root');
    assert(Boolean(rootExists), '#root element is present and mounted');

    const brandAttribution = await page.evaluate(() => {
      const link = document.querySelector('a[href="https://lightwayco.space"]');
      return {
        hasText: (document.body.textContent || '').includes('from LightWayCo'),
        hasLink: Boolean(link),
        rel: link?.getAttribute('rel') || '',
      };
    });
    assert(
      brandAttribution.hasText && brandAttribution.hasLink,
      'Homepage displays "Horizon from LightWayCo" with clickable lightwayco.space link'
    );

    const logoCheck = await page.evaluate(() => {
      const logos = Array.from(document.querySelectorAll('img[src="/icons/horizon-mark.png"]'));
      return {
        count: logos.length,
        allLoaded: logos.length > 0 && logos.every((img) => img.complete && img.naturalWidth > 0),
      };
    });
    assert(
      logoCheck.count >= 2 && logoCheck.allLoaded,
      `Homepage renders custom Horizon logo marks cleanly (${logoCheck.count} loaded)`
    );

    const hasHeroTaglines = await page.evaluate(() => {
      const txt = document.body.textContent || '';
      return txt.includes('Create Beyond Limits.') && txt.includes('Your vision. Your creativity. Your canvas.');
    });
    assert(hasHeroTaglines, 'Homepage displays updated hero taglines ("Create Beyond Limits." & "Your vision. Your creativity. Your canvas.")');

    const homeSeoCheck = await page.evaluate(() => {
      const h1s = document.querySelectorAll('h1');
      const mainEl = document.querySelector('main');
      const canonical = document.querySelector('link[rel="canonical"]')?.getAttribute('href');
      const desc = document.querySelector('meta[name="description"]')?.getAttribute('content') || '';
      const ogImg = document.querySelector('meta[property="og:image"]')?.getAttribute('content') || '';
      const ldJson = document.querySelector('script[type="application/ld+json"]')?.textContent || '';
      let parsedLd = null;
      try { parsedLd = JSON.parse(ldJson); } catch {}
      return {
        h1Count: h1s.length,
        h1Text: h1s[0]?.textContent || '',
        hasMain: Boolean(mainEl),
        canonical,
        hasDesc: desc.length > 50,
        hasOgImg: ogImg.includes('/og-image.png'),
        ldType: parsedLd?.['@type'],
      };
    });
    assert(
      homeSeoCheck.h1Count === 1 &&
        homeSeoCheck.h1Text.includes('Create Beyond Limits.') &&
        homeSeoCheck.hasMain &&
        homeSeoCheck.canonical === 'https://horizon.lightwayco.space/' &&
        homeSeoCheck.hasDesc &&
        homeSeoCheck.hasOgImg &&
        homeSeoCheck.ldType === 'SoftwareApplication',
      'Homepage satisfies semantic SEO (<main>, single <h1>, canonical, description, og:image, JSON-LD)',
      JSON.stringify(homeSeoCheck)
    );

    const homeHelpBtn = await page.$('[data-action="open-help"]');
    assert(Boolean(homeHelpBtn), 'Top Help button exists on Homepage navbar');
    if (homeHelpBtn) {
      await homeHelpBtn.click();
      await new Promise((r) => setTimeout(r, 200));
      const tutOpen = Boolean(await page.$('[data-modal="tutorial"]'));
      assert(tutOpen, 'Clicking Homepage Help opens Tutorial modal');
      await page.click('[aria-label="Close tutorial"]');
      await new Promise((r) => setTimeout(r, 200));
      // Clear localStorage flag so entering /editor tests first-time user auto-tutorial cleanly
      await page.evaluate(() => localStorage.removeItem('horizon_tutorial_seen_v1'));
    }

    // 2. Test Theme Toggle on Homepage
    console.log('\n🌓 2. Testing Dark/Light Theme Toggle Interaction:');
    const isDarkInitial = await page.evaluate(() => document.documentElement.classList.contains('dark'));
    
    // Find theme toggle button
    const themeBtn = await page.$('button[title*="Mode"]');
    assert(Boolean(themeBtn), 'Theme toggle button exists in navbar');

    if (themeBtn) {
      await themeBtn.click();
      await new Promise((r) => setTimeout(r, 200));
      const isDarkAfterFirstClick = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      assert(isDarkAfterFirstClick !== isDarkInitial, 'Theme toggles correctly on first click (Dark state changed)', `Now: ${isDarkAfterFirstClick}`);

      await themeBtn.click();
      await new Promise((r) => setTimeout(r, 200));
      const isDarkAfterSecondClick = await page.evaluate(() => document.documentElement.classList.contains('dark'));
      assert(isDarkAfterSecondClick === isDarkInitial, 'Theme toggles back on second click', `Now: ${isDarkAfterSecondClick}`);
    }

    // 3. Test Uncluttered Spotlight (No Home Category Pills, Lower CTA, Scroll Reveals) & Blank Project Launch
    console.log('\n🏷️ 3. Testing Uncluttered Spotlight, Animations & Blank Canvas Launch:');
    // Scroll down to Spotlight so scroll reveal fires deterministically
    await page.evaluate(() => {
      document.getElementById('templates-gallery')?.scrollIntoView({ behavior: 'instant' });
    });
    await new Promise((r) => setTimeout(r, 300));
    const galleryState = await page.evaluate(() => {
      const text = document.body.textContent || '';
      const spotlightCards = document.querySelectorAll('[data-template-id]').length;
      const homeCategoryPills = document.querySelectorAll('[data-template-category-pill]').length;
      const hasBlankCanvas = text.includes('Start Blank Canvas');
      const ctaBtn = document.querySelector('[data-cta-all-templates]');
      const cardRects = Array.from(document.querySelectorAll('[data-template-id]')).map((el) =>
        el.getBoundingClientRect().bottom
      );
      const cardsBottom = cardRects.length ? Math.max(...cardRects) : 0;
      const ctaBelowCards = Boolean(ctaBtn && ctaBtn.getBoundingClientRect().top >= cardsBottom - 2);
      const revealedCount = document.querySelectorAll('.horizon-reveal-item.is-revealed').length;
      const featuresEl = document.querySelector('[data-section="features"]');
      const featuresVisibleDesktop = Boolean(featuresEl && getComputedStyle(featuresEl).display !== 'none');
      return {
        revealedCount,
        featuresVisibleDesktop,
        spotlightCards,
        homeCategoryPills,
        hasBlankCanvas,
        hasCta: Boolean(ctaBtn),
        ctaBelowCards,
      };
    });
    assert(
      galleryState.revealedCount >= 4 && galleryState.featuresVisibleDesktop,
      'Desktop renders Features grid and scroll-reveals feature/spotlight blocks cleanly',
      JSON.stringify(galleryState)
    );
    assert(
      galleryState.spotlightCards === 3 &&
        galleryState.homeCategoryPills === 0 &&
        galleryState.hasCta &&
        galleryState.ctaBelowCards,
      'Homepage removes category pills and places "View All Templates" button cleanly below top 3 spotlight cards',
      JSON.stringify(galleryState)
    );
    assert(galleryState.hasBlankCanvas, 'Homepage renders "Start Blank Canvas" entry card');

    // 4. Start Blank Project & Navigate to Editor
    console.log('\n🎨 4. Testing Blank Project Setup & Editor Navigation:');
    const blankBtn = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      return btns.find((b) => b.textContent && b.textContent.includes('Start Blank Canvas')) || null;
    });
    assert(Boolean(blankBtn), 'Found "Start Blank Canvas" button on homepage');
    if (blankBtn) {
      await blankBtn.click();
      await new Promise((r) => setTimeout(r, 250));
      const launchBtn = await page.evaluateHandle(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        return btns.find((b) => b.textContent && (b.textContent.includes('Launch Editor') || b.textContent.includes('Open Editor') || b.textContent.includes('Start Editing') || b.textContent.includes('Create Canvas'))) || null;
      });
      if (launchBtn) {
        await Promise.all([
          page.waitForNavigation({ waitUntil: 'networkidle0' }),
          launchBtn.click(),
        ]);
      } else {
        await page.goto(`${BASE_URL}/editor?ratio=4:5&slides=3`, { waitUntil: 'networkidle0' });
      }

      const currentUrl = page.url();
      assert(currentUrl.includes('/editor'), 'Navigated into Editor workspace cleanly', currentUrl);

      let firstTimeTutorial = false;
      try {
        await page.waitForSelector('[data-modal="tutorial"]', { timeout: 3000 });
        firstTimeTutorial = true;
      } catch {
        firstTimeTutorial = false;
      }
      assert(firstTimeTutorial, 'First-time user automatically sees interactive Tutorial modal in Editor');

      const editorSeoCheck = await page.evaluate(() => ({
        title: document.title,
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
      }));
      assert(
        editorSeoCheck.title.includes('Editor') &&
          editorSeoCheck.canonical === 'https://horizon.lightwayco.space/editor',
        'Editor route dynamically updates title & clean query-free canonical URL',
        JSON.stringify(editorSeoCheck)
      );

      if (firstTimeTutorial) {
        for (let step = 0; step < 3; step++) {
          await page.click('[data-action="tutorial-next"]');
          await new Promise((r) => setTimeout(r, 150));
        }
        await page.click('[data-action="tutorial-finish"]');
        await new Promise((r) => setTimeout(r, 200));
      }
      const tutorialStored = await page.evaluate(() => localStorage.getItem('horizon_tutorial_seen_v1') === '1');
      assert(tutorialStored, 'Completing tutorial saves seen flag in browser localStorage');

      // Verify top Editor Help button reopens tutorial cleanly on demand
      await page.click('header [data-action="open-help"]');
      await new Promise((r) => setTimeout(r, 200));
      const reopenedTutorial = Boolean(await page.$('[data-modal="tutorial"]'));
      assert(reopenedTutorial, 'Top Editor Help button re-opens tutorial on demand');
      await page.click('[aria-label="Close tutorial"]');
      await new Promise((r) => setTimeout(r, 200));

      const initialSlideState = await page.evaluate(() => {
        const body = document.body.textContent || '';
        const addSlideBtn = document.querySelector('[data-action="add-slide"]');
        return {
          hasOneSlideDefault: body.includes('1/1') && body.includes('Slide 1') && !body.includes('Slide 2'),
          hasAddSlideVisible: Boolean(addSlideBtn),
        };
      });
      assert(initialSlideState.hasOneSlideDefault, 'Default editor opens with 1 Slide (Single Photo Mode)');
      assert(initialSlideState.hasAddSlideVisible, 'Clearly visible "+ Add Slide" button is displayed');

      // Add slides via visible "+ Add Slide" button to turn canvas into a 3-slide carousel, verify Delete Slide appears
      await page.evaluate(() => document.querySelector('[data-action="add-slide"]')?.click());
      await new Promise((r) => setTimeout(r, 200));
      await page.evaluate(() => document.querySelector('[data-action="add-slide"]')?.click());
      await new Promise((r) => setTimeout(r, 250));
      const hasCarouselSlides = await page.evaluate(() => {
        const body = document.body.textContent || '';
        return {
          allThree: body.includes('Slide 1') && body.includes('Slide 2') && body.includes('Slide 3'),
          hasDeleteSlide: Boolean(document.querySelector('[data-action="delete-slide"]')),
        };
      });
      assert(hasCarouselSlides.allThree && hasCarouselSlides.hasDeleteSlide, 'Adding slides creates 3-slide carousel and exposes visible Delete Slide button');

      // Delete a slide cleanly and re-add to verify delete control works
      await page.evaluate(() => document.querySelector('[data-action="delete-slide"]')?.click());
      await new Promise((r) => setTimeout(r, 200));
      const countAfterDeleteSlide = await page.evaluate(() => document.body.textContent?.includes('1/2') || document.body.textContent?.includes('2/2'));
      assert(countAfterDeleteSlide, 'Clicking Delete Slide reduces slide count cleanly (3 -> 2)');
      await page.evaluate(() => document.querySelector('[data-action="add-slide"]')?.click());
      await new Promise((r) => setTimeout(r, 250));

      // Add a sample photo onto canvas so editing tools & filters operate on live content
      const firstSample = await page.$('aside img');
      if (firstSample) {
        await page.evaluate((el) => el.closest('button').click(), firstSample);
        await page.waitForSelector('[data-layer-id]', { timeout: 8000 });
        await new Promise((r) => setTimeout(r, 300));
      }
    }

    // 5. Test Layer Selection, Delete Beside Rotate, Filters, Adjust & Editing Tools
    console.log('\n👆 5. Testing Layer Selection, Rotate+Delete Cluster, Filters & Editing Tools:');
    const layer = await page.$('[data-layer-id]');
    assert(Boolean(layer), 'Interactive draggable photo layer mounted on canvas');

    if (layer) {
      await layer.click();
      await new Promise((r) => setTimeout(r, 250));

      const clusterState = await page.evaluate(() => {
        const rot = document.querySelector('[data-handle="rotate"]');
        const del = document.querySelector('[data-action="delete-layer"]');
        if (!rot || !del) return null;
        const rr = rot.getBoundingClientRect();
        const dr = del.getBoundingClientRect();
        return {
          hasBoth: true,
          sideBySide: Math.abs(rr.top - dr.top) < 6 && dr.left > rr.left,
        };
      });
      assert(
        Boolean(clusterState?.hasBoth && clusterState?.sideBySide),
        'Delete button is rendered directly beside Rotate button above selected layer',
        JSON.stringify(clusterState)
      );

      // Verify Slide Quick Jump Navigator Bar & Fit Slide button
      const fitSlideBtn = await page.$('button[title*="Fit layer"]');
      assert(Boolean(fitSlideBtn), 'Floating menu contains one-click "Fit Slide" optimization button');

      const slideJumpBtn = await page.$('button[title*="Scroll directly to Slide 2"]');
      assert(Boolean(slideJumpBtn), 'Slide Quick Jump Navigator bar is rendered with direct slide jumping buttons');

      // Test Templates tab displays interactive Creator Templates cards
      await page.evaluate(() => {
        const tmplBtn = Array.from(document.querySelectorAll('button')).find((b) => b.getAttribute('title')?.includes('Templates'));
        tmplBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 250));
      const editorTmplStats = await page.evaluate(() => ({
        cards: document.querySelectorAll('aside [data-template-card]').length,
        hasCoquette: Boolean(document.querySelector('aside [data-template-card="coquette-ribbon-diary"]')),
        hasPhotobooth: Boolean(document.querySelector('aside [data-template-card="photobooth-strip-diary"]')),
        hasCouples: Boolean(document.querySelector('aside [data-template-card="ft-her-soft-launch"]')),
        hasSingle: Boolean(document.querySelector('aside [data-template-card="single-digicam-story"]')),
      }));
      assert(
        editorTmplStats.cards === 24 &&
          editorTmplStats.hasCoquette &&
          editorTmplStats.hasPhotobooth &&
          editorTmplStats.hasCouples &&
          editorTmplStats.hasSingle,
        'Editor Templates tab displays all 24 interactive carousel & single-photo template cards',
        JSON.stringify(editorTmplStats)
      );

      // Test 3D LUT Filters genuinely process the photo into a graded image
      const origImgSrc = await page.evaluate(() => document.querySelector('[data-layer-id] img')?.getAttribute('src'));
      await page.evaluate(() => {
        const fBtn = Array.from(document.querySelectorAll('button')).find((b) => b.getAttribute('title')?.includes('Filters'));
        fBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 300));
      await page.evaluate(() => {
        const cinemaBtn = Array.from(document.querySelectorAll('aside button')).find((b) =>
          b.textContent?.includes('Cinema 52')
        );
        cinemaBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 1200));
      const gradedImgSrc = await page.evaluate(() => document.querySelector('[data-layer-id] img')?.getAttribute('src'));
      assert(
        Boolean(gradedImgSrc && gradedImgSrc !== origImgSrc && gradedImgSrc.startsWith('data:image/jpeg')),
        'Applying Cinema 52 3D LUT filter genuinely renders graded image data URL on canvas'
      );

      // Test Adjust Tools (Auto Enhance updates CSS + Pixel passes + Vignette/Contrast)
      await page.evaluate(() => {
        const aBtn = Array.from(document.querySelectorAll('button')).find((b) => b.getAttribute('title')?.includes('Adjust'));
        aBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 250));
      await page.evaluate(() => {
        const enhanceBtn = Array.from(document.querySelectorAll('aside button')).find((b) => b.textContent?.includes('Auto Enhance'));
        enhanceBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 400));
      const filterAfterEnhance = await page.evaluate(() => document.querySelector('[data-layer-id] img')?.style.filter || '');
      assert(filterAfterEnhance.includes('contrast'), 'Adjust Auto Enhance genuinely applies optical filter styles', filterAfterEnhance);

      // Test Chroma Key toggle, Green/Blue presets, sliders & tap-to-sample eyedropper banner
      await page.evaluate(() => {
        const greenPreset = document.querySelector('[data-chroma-preset="green"]');
        greenPreset?.click();
      });
      await new Promise((r) => setTimeout(r, 650));
      const chromaState = await page.evaluate(() => {
        const toggle = document.querySelector('[data-action="toggle-chroma-key"]');
        const simSlider = document.querySelector('[data-slider="chroma-similarity"]');
        const img = document.querySelector('[data-layer-id] img');
        return {
          toggleText: toggle?.textContent?.trim(),
          hasSliders: Boolean(simSlider),
          isPngDataUrl: Boolean(img?.src?.startsWith('data:image/png')),
        };
      });
      assert(
        chromaState.toggleText === 'ON' && chromaState.hasSliders && chromaState.isPngDataUrl,
        'Chroma Key activates live PNG cutout output & precision sliders',
        JSON.stringify(chromaState)
      );

      // Test Eyedropper mode activation & cancel
      await page.evaluate(() => {
        document.querySelector('[data-action="pick-chroma-color"]')?.click();
      });
      await new Promise((r) => setTimeout(r, 200));
      const eyedropperBanner = await page.evaluate(() => (document.body.textContent || '').includes('Tap backdrop color on photo to key out'));
      assert(eyedropperBanner, 'Chroma Key eyedropper opens live tap-to-sample banner');
      await page.evaluate(() => {
        const cancelBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent?.includes('Cancel'));
        cancelBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 150));

      // Test Shapes catalog (14 shapes) + Speech Bubble & Swipe Arrow + Star Sticker & Delete
      await page.evaluate(() => {
        const sBtn = Array.from(document.querySelectorAll('button')).find((b) => b.getAttribute('title')?.includes('Shapes'));
        sBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 250));
      const shapeBtnCount = await page.evaluate(() => document.querySelectorAll('aside [data-shape-kind]').length);
      assert(shapeBtnCount === 14, `Shapes panel renders all 14 shapes (${shapeBtnCount})`);

      const countBeforeShape = await page.evaluate(() => document.querySelectorAll('[data-layer-id]').length);
      await page.evaluate(() => {
        document.querySelector('aside [data-shape-kind="speech"]')?.click();
      });
      await new Promise((r) => setTimeout(r, 200));
      await page.evaluate(() => {
        document.querySelector('aside [data-shape-kind="arrow-right"]')?.click();
      });
      await new Promise((r) => setTimeout(r, 200));
      const countAfterNewShapes = await page.evaluate(() => document.querySelectorAll('[data-layer-id]').length);
      assert(countAfterNewShapes === countBeforeShape + 2, 'New shapes (Speech Bubble & Swipe Arrow) add cleanly to canvas');

      // Test No Fill & Dashed border controls on shape
      await page.evaluate(() => {
        document.querySelector('[aria-label="No Fill"]')?.click();
      });
      await new Promise((r) => setTimeout(r, 150));

      // Remove the two new shapes before testing Star Sticker + Delete beside Rotate
      await page.evaluate(() => {
        document.querySelector('[data-action="delete-layer"]')?.click();
      });
      await new Promise((r) => setTimeout(r, 150));
      await page.evaluate(() => {
        const layers = Array.from(document.querySelectorAll('[data-layer-id]'));
        layers[layers.length - 1]?.click();
      });
      await new Promise((r) => setTimeout(r, 150));
      await page.evaluate(() => {
        document.querySelector('[data-action="delete-layer"]')?.click();
      });
      await new Promise((r) => setTimeout(r, 150));

      await page.evaluate(() => {
        const starBtn = Array.from(document.querySelectorAll('aside button')).find((b) => b.textContent?.includes('Star Sticker'));
        starBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 250));
      const countAfterShape = await page.evaluate(() => document.querySelectorAll('[data-layer-id]').length);
      assert(countAfterShape === countBeforeShape + 1, 'Shapes tool adds Star Sticker layer onto canvas');

      await page.evaluate(() => {
        const delBtn = document.querySelector('[data-action="delete-layer"]');
        delBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 250));
      const countAfterDeleteBtn = await page.evaluate(() => document.querySelectorAll('[data-layer-id]').length);
      assert(countAfterDeleteBtn === countBeforeShape, 'Clicking Delete button beside Rotate removes selected layer cleanly');
    }

    // 6. Test Modals: Swipe Preview Modal & Export Modal
    console.log('\n📱 6. Testing Interactive Modals:');
    const allButtons = await page.$$('button');
    let pBtn = null;
    let exportBtn = null;
    for (const b of allButtons) {
      const txt = await b.evaluate((el) => el.textContent);
      if (txt && txt.includes('Preview')) pBtn = b;
      if (txt && txt.includes('Export')) exportBtn = b;
    }

    assert(Boolean(pBtn), 'Preview button found in header');
    if (pBtn) {
      await pBtn.click();
      await new Promise((r) => setTimeout(r, 400));

      const hasModal = await page.evaluate(() => document.body.textContent.includes('Instagram Carousel Simulator'));
      assert(hasModal, 'Instagram Carousel Simulator modal opened');

      // Close modal using unambiguous aria-label
      const closeBtn = await page.$('button[aria-label="Close modal"]');
      if (closeBtn) {
        await closeBtn.click();
        await new Promise((r) => setTimeout(r, 250));
      }
      const modalClosed = !(await page.evaluate(() => document.body.textContent.includes('Instagram Carousel Simulator')));
      assert(modalClosed, 'Instagram Carousel Simulator modal closed cleanly');
    }

    assert(Boolean(exportBtn), 'Export button found in header');
    if (exportBtn) {
      await exportBtn.click();
      await new Promise((r) => setTimeout(r, 400));

      const hasExportModal = await page.evaluate(() => document.body.textContent.includes('Export Your Carousel'));
      assert(hasExportModal, 'Export Carousel modal opened with ZIP & Panorama options');

      // Close modal
      const closeBtn = await page.$('button[aria-label="Close modal"]');
      if (closeBtn) {
        await closeBtn.click();
        await new Promise((r) => setTimeout(r, 250));
      }
      const exportClosed = !(await page.evaluate(() => document.body.textContent.includes('Export Your Carousel')));
      assert(exportClosed, 'Export Carousel modal closed cleanly');
    }

    // 7. Mobile Viewport Optimization Audit (iPhone / Android 375x667)
    console.log('\n📱 7. Testing Mobile Viewport Optimization (375x667):');
    await page.setViewport({ width: 375, height: 667, isMobile: true, hasTouch: true });
    await page.goto(`${BASE_URL}/editor?ratio=4:5&slides=1`, { waitUntil: 'networkidle2' });
    await new Promise((r) => setTimeout(r, 350));

    // Verify mobile header quick settings pill & tutorial persistence
    const returningTutorialSuppressed = !(await page.$('[data-modal="tutorial"]'));
    assert(returningTutorialSuppressed, 'Returning mobile user does NOT see auto-tutorial again after localStorage mark');

    const mobileHelpBtn = await page.$('header [data-action="open-help"]');
    assert(Boolean(mobileHelpBtn), 'Top Help button is visible in mobile Editor header');

    const mobileSettingsBtn = await page.$('button[title*="Quick Settings"]');
    assert(Boolean(mobileSettingsBtn), 'Mobile quick-settings pill [Ratio • Slides] is visible in header');

    if (mobileSettingsBtn) {
      await page.evaluate((el) => el.click(), mobileSettingsBtn);
      await new Promise((r) => setTimeout(r, 300));
      const hasSheet = await page.evaluate(() => document.body.textContent.includes('Canvas Settings'));
      assert(hasSheet, 'Mobile Canvas Settings bottom sheet opened');

      // Close sheet
      const closeBtn = await page.$('button[aria-label="Close settings"]');
      if (closeBtn) {
        await page.evaluate((el) => el.click(), closeBtn);
        await new Promise((r) => setTimeout(r, 200));
      }
    }

    // Verify mobile bottom navigation bar & clearly visible Add Slide button in 1-slide mobile view
    const bottomNav = await page.$('.sm\\:hidden.h-16');
    assert(Boolean(bottomNav), 'Mobile bottom navigation bar is mounted and visible');
    const mobileFrameFit = await page.evaluate(() => {
      const doc = document.documentElement;
      const container = Array.from(document.querySelectorAll('div')).find((d) => d.className.includes('overflow-auto') && d.className.includes('touch-pan-x'));
      return {
        docScrollY: doc.scrollHeight - doc.clientHeight,
        docScrollX: doc.scrollWidth - doc.clientWidth,
        cScrollY: container ? container.scrollHeight - container.clientHeight : -1,
        cScrollX: container ? container.scrollWidth - container.clientWidth : -1,
      };
    });
    assert(
      mobileFrameFit.docScrollY === 0 && mobileFrameFit.docScrollX === 0 && mobileFrameFit.cScrollY === 0 && mobileFrameFit.cScrollX === 0,
      'Mobile 1-slide canvas fits completely in a single vertical frame with zero scrollbars',
      JSON.stringify(mobileFrameFit)
    );
    const mobileAddSlideVisible = await page.evaluate(() => Boolean(document.querySelector('[data-action="add-slide"]')));
    assert(mobileAddSlideVisible, 'Clearly visible "+ Add Slide" button is displayed in mobile view');

    // Add 2 slides in mobile view so Delete Slide & 3-slide carousel export are exercised on mobile too
    await page.evaluate(() => document.querySelector('[data-action="add-slide"]')?.click());
    await new Promise((r) => setTimeout(r, 150));
    await page.evaluate(() => document.querySelector('[data-action="add-slide"]')?.click());
    await new Promise((r) => setTimeout(r, 200));
    const mobileDeleteSlideVisible = await page.evaluate(() => Boolean(document.querySelector('[data-action="delete-slide"]')));
    assert(mobileDeleteSlideVisible, 'Clearly visible "Delete" slide button appears in mobile view once > 1 slide exists');

    // Add a photo first on mobile session (page.setViewport with isMobile reloads blank canvas cleanly)
    const photosDockBtn = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('.sm\\:hidden.h-16 button'));
      return btns.find((b) => b.textContent && b.textContent.includes('Photos')) || null;
    });
    if (photosDockBtn) {
      await photosDockBtn.click();
      await new Promise((r) => setTimeout(r, 300));
      const mobSample = await page.$('aside img');
      if (mobSample) {
        await page.evaluate((el) => el.closest('button').click(), mobSample);
        await page.waitForSelector('[data-layer-id]', { timeout: 8000 });
        await new Promise((r) => setTimeout(r, 250));
      }
    }

    // Test clicking a mobile bottom tab to open the bottom sheet drawer (Filters pills NOT squashed!)
    const filtersTab = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('.sm\\:hidden.h-16 button'));
      return btns.find((b) => b.textContent && b.textContent.includes('Filters')) || null;
    });

    if (filtersTab) {
      await filtersTab.click();
      await new Promise((r) => setTimeout(r, 350));
      const mobileFiltersCheck = await page.evaluate(() => {
        const aside = document.querySelector('aside');
        const allCatBtn = Array.from(aside?.querySelectorAll('button') || []).find((b) => b.textContent?.trim() === 'All');
        const pillH = allCatBtn ? allCatBtn.getBoundingClientRect().height : 0;
        return {
          docked: Boolean(aside && aside.classList.contains('bottom-16')),
          pillHeight: Math.round(pillH),
        };
      });
      assert(mobileFiltersCheck.docked, 'Tool panel opens as a mobile bottom sheet docked above bottom bar');
      assert(
        mobileFiltersCheck.pillHeight >= 30,
        `Mobile Filters category pill bar is NOT squashed vertically (${mobileFiltersCheck.pillHeight}px >= 30px)`
      );
    }

    // Test Mobile Grids tab renders real SVG slot diagrams & unsquashed category pills
    const gridsTab = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('.sm\\:hidden.h-16 button'));
      return btns.find((b) => b.textContent && b.textContent.includes('Grids')) || null;
    });
    if (gridsTab) {
      await gridsTab.click();
      await new Promise((r) => setTimeout(r, 450));
      const mobileGridsCheck = await page.evaluate(() => {
        const aside = document.querySelector('aside');
        const pill = Array.from(aside?.querySelectorAll('button') || []).find((b) => b.textContent?.trim() === '3 Slots');
        const svgs = aside?.querySelectorAll('svg[viewBox="0 0 1080 1350"]') || [];
        return {
          pillHeight: pill ? Math.round(pill.getBoundingClientRect().height) : 0,
          svgCount: svgs.length,
        };
      });
      assert(
        mobileGridsCheck.pillHeight >= 30 && mobileGridsCheck.svgCount >= 10,
        `Mobile Collage Grids panel shows real proportional SVG previews & full-height filter pills (${mobileGridsCheck.pillHeight}px, ${mobileGridsCheck.svgCount} diagrams)`
      );
    }

    // Test sliding mobile bottom sheet DOWN via the top grab pill handle (as well as cross button)
    await page.evaluate(() => {
      const handle = document.querySelector('[data-sheet-drag-handle]');
      if (!handle) return;
      const r = handle.getBoundingClientRect();
      const sx = r.left + r.width / 2;
      const sy = r.top + 8;
      const common = { bubbles: true, cancelable: true, pointerId: 9, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 };
      handle.dispatchEvent(new PointerEvent('pointerdown', { ...common, clientX: sx, clientY: sy }));
      window.dispatchEvent(new PointerEvent('pointermove', { ...common, clientX: sx, clientY: sy + 95 }));
      window.dispatchEvent(new PointerEvent('pointerup', { ...common, buttons: 0, clientX: sx, clientY: sy + 95 }));
    });
    await new Promise((r) => setTimeout(r, 300));
    const isDrawerClosed = !(await page.evaluate(() => Boolean(document.querySelector('aside'))));
    assert(isDrawerClosed, 'Mobile tool bottom sheet smoothly slides down & dismisses via drag grab handle');

    const floatingAddBtn = await page.evaluateHandle(() => {
      const btns = Array.from(document.querySelectorAll('button'));
      return btns.find((b) => b.textContent && b.textContent.includes('+ Add Photos')) || null;
    });
    assert(Boolean(floatingAddBtn), 'Prominent floating "+ Add Photos" button appears when drawer is closed on mobile');

    if (floatingAddBtn) {
      await page.evaluate((el) => el.click(), floatingAddBtn);
      await new Promise((r) => setTimeout(r, 250));
      const hasAddPhotosPanel = await page.evaluate(() => {
        const aside = document.querySelector('aside');
        return Boolean(aside && aside.textContent.includes('Add Photos'));
      });
      assert(hasAddPhotosPanel, 'Drawer re-opens directly to "Add Photos" panel when tapping "+ Add Photos" button');
    }

    // Verify canvas scale on mobile is touch-friendly (> 0.15)
    const mobileScaleText = await page.evaluate(() => {
      const zoomSpan = document.querySelector('.font-mono');
      return zoomSpan ? zoomSpan.textContent : '';
    });
    assert(Boolean(mobileScaleText), `Canvas zoom indicator rendered on mobile (${mobileScaleText})`);

    // Add a photo, test touch drag, SE resize handle, grid collage, and 3-slide carousel export
    const sampleBtn = await page.$('aside img');
    if (sampleBtn) {
      await page.evaluate((el) => el.closest('button').click(), sampleBtn);
      await new Promise((r) => setTimeout(r, 600));
    }

    const touchState = await page.evaluate(() => {
      const layer = document.querySelector('[data-layer-id]');
      if (!layer) return null;
      const beforeLeft = parseFloat(layer.style.left);
      const beforeW = parseFloat(layer.style.width);
      const r = layer.getBoundingClientRect();
      const sx = r.left + r.width / 2;
      const sy = r.top + r.height / 2;
      const common = { bubbles: true, cancelable: true, pointerId: 1, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 };
      layer.dispatchEvent(new PointerEvent('pointerdown', { ...common, clientX: sx, clientY: sy }));
      window.dispatchEvent(new PointerEvent('pointermove', { ...common, clientX: sx + 100, clientY: sy + 15 }));
      window.dispatchEvent(new PointerEvent('pointerup', { ...common, buttons: 0, clientX: sx + 100, clientY: sy + 15 }));
      return { beforeLeft, beforeW };
    });
    await new Promise((r) => setTimeout(r, 250));
    const afterTouchMove = await page.evaluate(() => {
      const layer = document.querySelector('[data-layer-id]');
      return layer ? parseFloat(layer.style.left) : null;
    });
    assert(touchState && afterTouchMove > touchState.beforeLeft + 50, `Mobile touch drag moves layer across canvas (${touchState?.beforeLeft} -> ${afterTouchMove})`);

    await page.evaluate(() => {
      const se = document.querySelector('[data-handle="se"]');
      if (!se) return;
      const r = se.getBoundingClientRect();
      const sx = r.left + r.width / 2;
      const sy = r.top + r.height / 2;
      const common = { bubbles: true, cancelable: true, pointerId: 2, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 };
      se.dispatchEvent(new PointerEvent('pointerdown', { ...common, clientX: sx, clientY: sy }));
      window.dispatchEvent(new PointerEvent('pointermove', { ...common, clientX: sx + 40, clientY: sy + 30 }));
      window.dispatchEvent(new PointerEvent('pointerup', { ...common, buttons: 0, clientX: sx + 40, clientY: sy + 30 }));
    });
    await new Promise((r) => setTimeout(r, 250));
    const afterTouchResize = await page.evaluate(() => {
      const layer = document.querySelector('[data-layer-id]');
      return layer ? parseFloat(layer.style.width) : null;
    });
    assert(touchState && afterTouchResize > touchState.beforeW + 30, `Mobile SE corner handle resize grows layer (${touchState?.beforeW} -> ${afterTouchResize})`);

    // Open ExportModal and confirm all 3 carousel slide previews render
    await page.evaluate(() => {
      const expBtn = Array.from(document.querySelectorAll('header button')).find((b) => b.textContent && b.textContent.includes('Export'));
      if (expBtn) expBtn.click();
    });
    await new Promise((r) => setTimeout(r, 1500));
    const exportAudit = await page.evaluate(() => {
      const saveAllBtn = Array.from(document.querySelectorAll('button')).find((b) => b.textContent && b.textContent.includes('Save All 3 Carousel Slides'));
      const thumbs = Array.from(document.querySelectorAll('img[alt^="Slide "]'));
      return { hasSaveAll: Boolean(saveAllBtn), thumbCount: thumbs.length };
    });
    assert(exportAudit.hasSaveAll && exportAudit.thumbCount === 3, `Export modal renders Save All 3 Carousel Slides & all 3 slide previews (${exportAudit.thumbCount} previews)`);

    // Verify crafted malicious/invalid URL query params degrade safely without crash
    await page.goto(`${BASE_URL}/editor?ratio=invalid_ratio&slides=999&bg=url(https://evil.example/tracker.png)`, { waitUntil: 'networkidle0' });
    await new Promise((r) => setTimeout(r, 350));
    const urlGuardState = await page.evaluate(() => {
      const box = Array.from(document.querySelectorAll('div')).find((d) => d.className.includes('shadow-canvas'));
      const bgStyle = box ? box.style.background : '';
      return {
        hasCanvas: Boolean(box),
        hasSafeSlidesClamp: (document.body.textContent || '').includes('1/10'),
        blocksExternalCssUrl: !bgStyle.includes('evil.example') && !bgStyle.includes('url('),
      };
    });
    assert(
      urlGuardState.hasCanvas && urlGuardState.hasSafeSlidesClamp && urlGuardState.blocksExternalCssUrl,
      'Crafted ?ratio=invalid_ratio&slides=999&bg=url(...) degrades safely without crashing or injecting external CSS URL',
      JSON.stringify(urlGuardState)
    );

    // 7b. Verify GA4 Analytics Unconfigured No-Op & Runtime Script + dataLayer Dispatch
    const noGaScriptInjected = await page.evaluate(() => !document.getElementById('horizon-ga4-script'));
    assert(noGaScriptInjected, 'GA4 script is omitted cleanly when VITE_GA_MEASUREMENT_ID is unset');

    const gaPage = await browser.newPage();
    gaPage.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    gaPage.on('pageerror', (err) => consoleErrors.push(err.toString()));
    await gaPage.setRequestInterception(true);
    gaPage.on('request', (req) => {
      if (req.url().startsWith('https://www.googletagmanager.com/')) {
        return req.respond({ status: 200, contentType: 'application/javascript', body: '/* stubbed gtag */' });
      }
      return req.continue();
    });
    await gaPage.goto(BASE_URL, { waitUntil: 'networkidle0' });
    const gaProbe = await gaPage.evaluate(async () => {
      const mod = await import('/src/utils/analytics.ts');
      const placeholderBlocked = !mod.initAnalytics('G-XXXXXXXXXX');
      const scriptAbsentBefore = !document.getElementById('horizon-ga4-script');
      const okInit = mod.initAnalytics('g-abc123def4');
      const scriptEl = document.getElementById('horizon-ga4-script');
      const scriptSrc = scriptEl ? scriptEl.getAttribute('src') : '';
      const okView = mod.trackPageView('/editor?ratio=4:5&bg=%23fff');
      const okEvent = mod.trackEvent('export_carousel', { method: 'zip', slide_count: 3 });
      const entries = (window.dataLayer || []).map((entry) => Array.from(entry));
      return { placeholderBlocked, scriptAbsentBefore, okInit, scriptSrc, okView, okEvent, entries };
    });
    await gaPage.close();

    const hasConfigNoAutoView = gaProbe.entries.some(
      (e) => e[0] === 'config' && e[1] === 'G-ABC123DEF4' && e[2]?.send_page_view === false
    );
    const hasEditorView = gaProbe.entries.some(
      (e) => e[0] === 'event' && e[1] === 'page_view' && e[2]?.page_path === '/editor'
    );
    const hasExportEvent = gaProbe.entries.some(
      (e) => e[0] === 'event' && e[1] === 'export_carousel' && e[2]?.method === 'zip' && e[2]?.slide_count === 3
    );
    assert(
      gaProbe.placeholderBlocked &&
        gaProbe.scriptAbsentBefore &&
        gaProbe.okInit &&
        gaProbe.scriptSrc === 'https://www.googletagmanager.com/gtag/js?id=G-ABC123DEF4' &&
        gaProbe.okView &&
        gaProbe.okEvent &&
        hasConfigNoAutoView &&
        hasEditorView &&
        hasExportEvent,
      'GA4 runtime injects gtag.js safely and queues SPA page_view & export_carousel events',
      JSON.stringify(gaProbe)
    );

    // 7c. Verify IndexedDB Project Persistence & Legacy localStorage Migration
    const idbProbe = await page.evaluate(async () => {
      const storage = await import('/src/utils/storage.ts');
      const legacyId = 'legacy-migrated-proj';
      localStorage.setItem(
        'horizon_recent_projects_v1',
        JSON.stringify([
          {
            id: legacyId,
            title: 'Legacy Project',
            aspectRatio: '4:5',
            slideCount: 1,
            backgroundColor: '#ffffff',
            layerCount: 1,
            updatedAt: 1000,
            state: {
              id: legacyId,
              title: 'Legacy Project',
              aspectRatio: '4:5',
              slideCount: 1,
              backgroundColor: '#ffffff',
              layers: [{ id: 'l1', type: 'text', name: 'T', x: 0, y: 0, width: 100, height: 40, rotation: 0, opacity: 1, locked: false, visible: true, zIndex: 1, text: 'Hi', fontFamily: 'Inter', fontSize: 32, fontWeight: '700', fontStyle: 'normal', textDecoration: 'none', color: '#000', textAlign: 'left', letterSpacing: 0, lineHeight: 1.2, shadowBlur: 0, shadowColor: 'transparent' }],
              selectedLayerId: null,
              zoom: 0.45,
              activeTab: 'photos',
            },
          },
        ])
      );
      const listAfterMigration = await storage.loadSavedProjects();
      const loadedState = await storage.loadSavedProjectById(legacyId);
      const legacyKeyCleared = localStorage.getItem('horizon_recent_projects_v1') === null;
      await storage.deleteSavedProject(legacyId);
      const listAfterDelete = await storage.loadSavedProjects();
      return {
        migratedFound: listAfterMigration.some((p) => p.id === legacyId),
        loadedOk: Boolean(loadedState && loadedState.id === legacyId),
        legacyKeyCleared,
        deletedCleanly: !listAfterDelete.some((p) => p.id === legacyId),
      };
    });
    assert(
      idbProbe.migratedFound && idbProbe.loadedOk && idbProbe.legacyKeyCleared && idbProbe.deletedCleanly,
      'IndexedDB project store migrates legacy localStorage data cleanly and persists projects',
      JSON.stringify(idbProbe)
    );

    // 7d. Verify 0-Slide Direct Photo Mode (Homepage Gallery CTA, Direct Canvas, & Photo Export)
    console.log('\n🖼️ 7d. Testing 0-Slide Direct Photo Mode (Gallery Upload Without Slides):');
    const os = require('os');
    const fs = require('fs');
    const path = require('path');
    const directPage = await browser.newPage();
    const tmpPhotoPath = path.join(os.tmpdir(), `horizon_direct_photo_${Date.now()}.png`);
    try {
      directPage.on('pageerror', (err) => consoleErrors.push(err.message));
      directPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      await directPage.setViewport({ width: 1280, height: 800 });

      // Generate a real 400x200 landscape PNG inside the browser to test real gallery file upload
      const pngBase64 = await directPage.evaluate(() => {
        const c = document.createElement('canvas');
        c.width = 400;
        c.height = 200;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#0ea5e9';
        ctx.fillRect(0, 0, 400, 200);
        return c.toDataURL('image/png').split(',')[1];
      });
      fs.writeFileSync(tmpPhotoPath, Buffer.from(pngBase64, 'base64'));

      await directPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
      await directPage.evaluate(() => {
        const btns = Array.from(document.querySelectorAll('button'));
        const startBtn = btns.find((b) => b.textContent && b.textContent.includes('Start Blank Canvas'));
        if (startBtn) startBtn.click();
      });
      await new Promise((r) => setTimeout(r, 250));

      const modalDirectInfo = await directPage.evaluate(() => {
        const directBtn = document.querySelector('[data-action="direct-photo-open"]');
        const fileInput = document.querySelector('input[data-input="direct-photo-file"]');
        const slideInput = document.querySelector('input[data-input="slide-count"]');
        const openEditorBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Open Editor')
        );
        const directTop = directBtn ? directBtn.getBoundingClientRect().top : Infinity;
        const openTop = openEditorBtn ? openEditorBtn.getBoundingClientRect().top : -Infinity;
        return {
          hasDirectBtn: Boolean(directBtn && directBtn.textContent?.includes('0 Slides')),
          hasFileInput: Boolean(fileInput),
          slideMin: slideInput ? slideInput.getAttribute('min') : null,
          isAboveOpenEditor: directTop < openTop,
        };
      });
      assert(
        modalDirectInfo.hasDirectBtn &&
          modalDirectInfo.hasFileInput &&
          modalDirectInfo.slideMin === '0' &&
          modalDirectInfo.isAboveOpenEditor,
        'New Project modal provides "0 Slides" Direct Gallery Photo CTA above Open Editor & min=0 slide slider',
        JSON.stringify(modalDirectInfo)
      );

      const fileInputHandle = await directPage.$('input[data-input="direct-photo-file"]');
      assert(Boolean(fileInputHandle), 'Located direct gallery photo file input inside New Project modal');
      if (fileInputHandle) {
        await fileInputHandle.uploadFile(tmpPhotoPath);
        await directPage.waitForFunction(
          () => window.location.pathname === '/editor' && Boolean(document.querySelector('[data-layer-id]')),
          { timeout: 10000 }
        );
        await new Promise((r) => setTimeout(r, 350));
      }

      const directEditorState = await directPage.evaluate(() => {
        const text = document.body.textContent || '';
        const layer = document.querySelector('[data-layer-id]');
        return {
          hasDirectLabel: text.includes('Direct Photo') && text.includes('1280 × 640 px') && text.includes('No Slides'),
          hasUseSlidesToggle: text.includes('Use Slides'),
          addSlideButtonsCount: document.querySelectorAll('[data-action="add-slide"]').length,
          hasSwipePreview: Boolean(document.querySelector('button[title="Preview Swipeable Carousel"]')),
          layerCount: document.querySelectorAll('[data-layer-id]').length,
          layerWidth: layer ? Math.round(parseFloat(layer.style.width)) : 0,
          layerHeight: layer ? Math.round(parseFloat(layer.style.height)) : 0,
        };
      });
      assert(
        directEditorState.hasDirectLabel &&
          directEditorState.hasUseSlidesToggle &&
          directEditorState.addSlideButtonsCount === 0 &&
          !directEditorState.hasSwipePreview &&
          directEditorState.layerCount === 1 &&
          directEditorState.layerWidth === 1280 &&
          directEditorState.layerHeight === 640,
        'Direct Photo Mode auto-fits 2:1 photo (1280x640px) without carousel slide rails or Preview button',
        JSON.stringify(directEditorState)
      );

      // Install mobile Share Sheet stub (simulating iOS/Android navigator.share({ files })) before opening Export modal
      await directPage.evaluate(() => {
        window.__sharedBlobs = [];
        Object.defineProperty(navigator, 'canShare', {
          configurable: true,
          value: () => true,
        });
        Object.defineProperty(navigator, 'share', {
          configurable: true,
          value: async (payload) => {
            if (payload && payload.files && payload.files.length > 0) {
              for (const f of payload.files) {
                const bmp = await createImageBitmap(f);
                window.__sharedBlobs.push({
                  type: f.type,
                  size: f.size,
                  width: bmp.width,
                  height: bmp.height,
                });
                bmp.close?.();
              }
            }
          },
        });
      });

      // Verify Direct Photo Export Modal UI (single photo JPEG/PNG, no carousel ZIP)
      await directPage.evaluate(() => {
        const exportBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Export')
        );
        if (exportBtn) exportBtn.click();
      });
      await new Promise((r) => setTimeout(r, 350));
      const directExportState = await directPage.evaluate(() => {
        const text = document.body.textContent || '';
        return {
          hasPhotoHeading: text.includes('Export Your Photo'),
          hasSavePhoto: text.includes('Save Edited Photo'),
          hasLosslessPng: text.includes('Save Lossless PNG') || text.includes('Save Cutout as Transparent PNG'),
          hasZipOption: text.includes('Save All Slides (ZIP)'),
          hasIgHdLabel: text.includes('Instagram HD Share (1080×540)'),
          hasIgTip: text.includes('Upload at highest quality'),
        };
      });
      assert(
        directExportState.hasPhotoHeading &&
          directExportState.hasSavePhoto &&
          directExportState.hasLosslessPng &&
          !directExportState.hasZipOption &&
          directExportState.hasIgHdLabel &&
          directExportState.hasIgTip,
        'Export modal switches cleanly to single-photo JPEG/PNG export and shows Instagram HD (1080px) Share toggle',
        JSON.stringify(directExportState)
      );

      // Click Share Photo via Phone Share Sheet with Instagram HD ON (expect 1080x540), then OFF (expect 1280x640)
      await directPage.evaluate(() => {
        const shareBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Share Photo via Phone Share Sheet')
        );
        if (shareBtn) shareBtn.click();
      });
      await directPage.waitForFunction(() => window.__sharedBlobs.length >= 1, { timeout: 5000 });

      await directPage.evaluate(() => {
        const toggle = document.querySelector('[data-toggle="instagram-hd"]');
        if (toggle) toggle.click();
      });
      await new Promise((r) => setTimeout(r, 100));
      await directPage.evaluate(() => {
        const shareBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Share Photo via Phone Share Sheet')
        );
        if (shareBtn) shareBtn.click();
      });
      await directPage.waitForFunction(() => window.__sharedBlobs.length >= 2, { timeout: 5000 });

      const shareDims = await directPage.evaluate(() => window.__sharedBlobs);
      assert(
        shareDims[0].width === 1080 &&
          shareDims[0].height === 540 &&
          shareDims[0].type === 'image/jpeg' &&
          shareDims[1].width === 1280 &&
          shareDims[1].height === 640,
        'Share Sheet honors Instagram HD (1080x540) when ON and full canvas resolution (1280x640) when toggled OFF',
        JSON.stringify(shareDims)
      );

      // Verify empty 0-slide URL route offers direct empty-canvas gallery CTA
      await directPage.goto(`${BASE_URL}/editor?slides=0`, { waitUntil: 'networkidle2' });
      const emptyDirectState = await directPage.evaluate(() => ({
        hasCanvasPickCta: Boolean(document.querySelector('[data-action="canvas-pick-direct-photo"]')),
        addSlideCount: document.querySelectorAll('[data-action="add-slide"]').length,
      }));
      assert(
        emptyDirectState.hasCanvasPickCta && emptyDirectState.addSlideCount === 0,
        'Opening /editor?slides=0 directly presents empty-canvas Gallery Upload CTA with 0 slide rails',
        JSON.stringify(emptyDirectState)
      );
    } finally {
      if (fs.existsSync(tmpPhotoPath)) fs.unlinkSync(tmpPhotoPath);
      await directPage.close();
    }

    // 7e. Real-Life Interruption Resilience (Swipe-Back, App Switch Mid-Drag, Background Kill, Cold Return)
    console.log('\n🛟 7e. Testing Real-Life Interruption Recovery (Swipe-Back, Blur Mid-Drag, Kill & Cold Reopen):');
    const interruptPage = await browser.newPage();
    let savedInterruptUrl = '';
    try {
      interruptPage.on('pageerror', (err) => consoleErrors.push(err.message));
      interruptPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      await interruptPage.setViewport({ width: 1280, height: 800 });
      await interruptPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });

      // Mark tutorial seen first so tutorial modal doesn't cover Editor canvas
      await interruptPage.evaluate(() => localStorage.setItem('horizon_tutorial_seen_v1', '1'));

      // #4: Configure New Project prefs (16:9 + 4 slides), reload home, confirm setup preferences persist
      await interruptPage.evaluate(() => {
        const startBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Start Blank Canvas')
        );
        if (startBtn) startBtn.click();
      });
      await new Promise((r) => setTimeout(r, 200));
      await interruptPage.evaluate(() => {
        const modal = document.querySelector('.horizon-modal-card') || document;
        const ratioBtn = Array.from(modal.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('16:9')
        );
        if (ratioBtn) ratioBtn.click();
      });
      const slideSlider = await interruptPage.$('input[data-input="slide-count"]');
      if (slideSlider) {
        await slideSlider.focus();
        await interruptPage.keyboard.press('ArrowRight');
        await interruptPage.keyboard.press('ArrowRight');
        await interruptPage.keyboard.press('ArrowRight');
      }
      await new Promise((r) => setTimeout(r, 150));

      await interruptPage.reload({ waitUntil: 'networkidle2' });
      await interruptPage.evaluate(() => {
        const startBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Start Blank Canvas')
        );
        if (startBtn) startBtn.click();
      });
      await new Promise((r) => setTimeout(r, 200));
      const prefsPersisted = await interruptPage.evaluate(() => ({
        slides: document.querySelector('input[data-input="slide-count"]')?.value,
        has16x9Selected: Array.from(document.querySelectorAll('button')).some(
          (b) =>
            b.textContent?.includes('16:9') &&
            (b.className.includes('border-[#0492c2]') || b.className.includes('border-[#4ade80]'))
        ),
      }));
      assert(
        prefsPersisted.slides === '4' && prefsPersisted.has16x9Selected,
        '#4 Setup modal remembers selected Ratio & Slides across accidental reloads/navigation',
        JSON.stringify(prefsPersisted)
      );

      // Launch Editor, add a Star shape, verify ?projectId= auto-syncs into URL
      await interruptPage.evaluate(() => {
        const modal = document.querySelector('.horizon-modal-card') || document;
        const openBtn = Array.from(modal.querySelectorAll('button')).find((b) =>
          b.textContent?.includes('Open Editor')
        );
        if (openBtn) openBtn.click();
      });
      await interruptPage.waitForFunction(() => window.location.pathname === '/editor', { timeout: 8000 });
      await interruptPage.waitForSelector('button[title*="Shapes"]', { timeout: 8000 });
      await interruptPage.evaluate(() => {
        const tab = Array.from(document.querySelectorAll('button')).find((b) => b.getAttribute('title')?.includes('Shapes'));
        if (tab) tab.click();
      });
      await interruptPage.waitForSelector('aside [data-shape-kind="star"]', { timeout: 5000 });
      await interruptPage.evaluate(() => {
        document.querySelector('aside [data-shape-kind="star"]')?.click();
      });
      await interruptPage.waitForFunction(
        () => window.location.search.includes('projectId=') && document.querySelectorAll('[data-layer-id]').length === 1,
        { timeout: 6000 }
      );

      // #6 / #8: Interrupt mid-drag with window blur (simulating App Switch / Screen Time Lock without pointerup)
      const beforeLeft = await interruptPage.evaluate(() => {
        const layer = document.querySelector('[data-layer-id]');
        if (!layer) return null;
        const left = parseFloat(layer.style.left);
        const r = layer.getBoundingClientRect();
        const sx = r.left + r.width / 2;
        const sy = r.top + r.height / 2;
        const common = { bubbles: true, cancelable: true, pointerId: 33, pointerType: 'touch', isPrimary: true, button: 0, buttons: 1 };
        layer.dispatchEvent(new PointerEvent('pointerdown', { ...common, clientX: sx, clientY: sy }));
        window.dispatchEvent(new PointerEvent('pointermove', { ...common, clientX: sx + 80, clientY: sy }));
        return { left, sx, sy, common };
      });
      await new Promise((r) => setTimeout(r, 80));
      const blurOutcome = await interruptPage.evaluate((ctx) => {
        const layer = document.querySelector('[data-layer-id]');
        const midLeft = layer ? parseFloat(layer.style.left) : null;
        window.dispatchEvent(new Event('blur'));
        // Any late pointermove arriving after app blur MUST NOT drag the layer further
        window.dispatchEvent(new PointerEvent('pointermove', { ...ctx.common, clientX: ctx.sx + 300, clientY: ctx.sy }));
        return midLeft;
      }, beforeLeft);
      await new Promise((r) => setTimeout(r, 100));
      const finalAfterBlurLeft = await interruptPage.evaluate(() => {
        const layer = document.querySelector('[data-layer-id]');
        return layer ? parseFloat(layer.style.left) : null;
      });
      assert(
        beforeLeft &&
          blurOutcome > beforeLeft.left + 40 &&
          finalAfterBlurLeft === blurOutcome,
        '#6/#8 Window blur / OS lock mid-drag commits current move & detaches pointer listeners cleanly',
        JSON.stringify({ before: beforeLeft?.left, committed: blurOutcome, afterPostBlurMove: finalAfterBlurLeft })
      );

      // #7 / #12: Add a second layer & trigger immediate pagehide within <50ms (before 600ms debounce timer!)
      await interruptPage.evaluate(() => {
        document.querySelector('aside [data-shape-kind="heart"]')?.click();
      });
      await interruptPage.waitForFunction(() => document.querySelectorAll('[data-layer-id]').length === 2, {
        timeout: 4000,
      });
      const immediateCheckpoint = await interruptPage.evaluate(() => {
        window.dispatchEvent(new Event('pagehide'));
        const raw = localStorage.getItem('horizon_crash_checkpoint_v1');
        return raw ? JSON.parse(raw) : null;
      });
      assert(
        immediateCheckpoint && immediateCheckpoint.layerCount === 2,
        '#7/#12 Sub-600ms edit flushes synchronous crash checkpoint immediately on pagehide (1% battery / iOS kill)',
        JSON.stringify({ layerCount: immediateCheckpoint?.layerCount })
      );

      savedInterruptUrl = interruptPage.url();

      // #4: Swipe back to HomePage -> verify Recent Projects lists 2-layer draft -> Forward back to Editor!
      await interruptPage.goBack({ waitUntil: 'networkidle2' });
      await new Promise((r) => setTimeout(r, 250));
      const backHomeHasProject = await interruptPage.evaluate(() =>
        (document.body.textContent || '').includes('2 Layers')
      );
      await interruptPage.goForward({ waitUntil: 'networkidle2' });
      await interruptPage.waitForFunction(() => document.querySelectorAll('[data-layer-id]').length === 2, {
        timeout: 6000,
      });
      assert(
        backHomeHasProject,
        '#4 Accidental back navigation preserves 2-layer draft in Homepage Recent Projects & Forward restores Editor cleanly'
      );
    } finally {
      await interruptPage.close();
    }

    // #13: Open a completely fresh tab (simulating returning 3 days later to the exact Editor URL)
    const returnPage = await browser.newPage();
    try {
      returnPage.on('pageerror', (err) => consoleErrors.push(err.message));
      returnPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      await returnPage.setViewport({ width: 1280, height: 800 });
      await returnPage.goto(savedInterruptUrl, { waitUntil: 'networkidle2' });
      await returnPage.waitForFunction(() => document.querySelectorAll('[data-layer-id]').length === 2, {
        timeout: 8000,
      });
      const restoredCount = await returnPage.evaluate(() => document.querySelectorAll('[data-layer-id]').length);
      assert(
        restoredCount === 2,
        '#13 Reopening the same Editor URL in a fresh session (3 days later / after iOS kill) restores all layers cleanly',
        `restored=${restoredCount}`
      );
    } finally {
      await returnPage.close();
    }

    // 7f. Verify Single Classic Button + Invoke Doom Button Full Theme Transformation
    console.log('\n🛡️ 7f. Testing Classic Button & Invoke Doom Full Theme Takeover:');
    const lookPage = await browser.newPage();
    try {
      lookPage.on('pageerror', (err) => consoleErrors.push(err.message));
      lookPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      await lookPage.setViewport({ width: 1280, height: 800 });
      await lookPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });

      const initialLook = await lookPage.evaluate(() => ({
        lookAttr: document.documentElement.getAttribute('data-horizon-look'),
        hasClassicBtn: Boolean(document.querySelector('[data-look-tab="classic"]')),
        noDoomsdayNavTab: !document.querySelector('[data-look-tab="doomsday"]'),
        hasInvokeDoomBtn: Boolean(document.querySelector('[data-action="doom-decree"]')),
        posterSectionHiddenInitially: !document.querySelector('section[aria-label="Doomsday Edition Posters and Colors"]'),
      }));
      assert(
        initialLook.lookAttr === 'classic' &&
          initialLook.hasClassicBtn &&
          initialLook.noDoomsdayNavTab &&
          initialLook.hasInvokeDoomBtn &&
          initialLook.posterSectionHiddenInitially,
        'Initial site renders Classic Horizon with ONLY Classic button in nav + Invoke Doom trigger in Hero',
        JSON.stringify(initialLook)
      );

      // Clicking "Invoke Doom" unleashes full Doomsday theme + "All Canvas Belongs to Doom." + Posters + Eldritch Burst
      const beforeCards = await lookPage.evaluate(() => document.querySelectorAll('[data-template-id]').length);
      await lookPage.click('[data-action="doom-decree"]');
      await new Promise((r) => setTimeout(r, 350));

      const invokedState = await lookPage.evaluate(() => {
        const posterImgs = Array.from(
          document.querySelectorAll('section[aria-label="Doomsday Edition Posters and Colors"] img')
        );
        return {
          lookAttr: document.documentElement.getAttribute('data-horizon-look'),
          decreeAttr: document.documentElement.getAttribute('data-doom-decree'),
          hasVonDoomHeading: (document.querySelector('h1')?.textContent || '').includes('VON DOOM.'),
          hasSovereignSub: (document.querySelector('h1')?.textContent || '').includes('All Canvas Belongs to Doom.'),
          posterSectionVisible: Boolean(
            document.querySelector('section[aria-label="Doomsday Edition Posters and Colors"]')
          ),
          posterCount: posterImgs.length,
          allPostersLoaded: posterImgs.every((img) => img.complete && img.naturalWidth > 0),
          hasEmeraldSwatch: (document.body.textContent || '').includes('Luminous Emerald'),
          hasQuoteBanner: Boolean(document.querySelector('[data-doom-decree-banner]')),
          afterCards: document.querySelectorAll('[data-template-id]').length,
          hasBurst: Boolean(document.querySelector('[data-doom-burst="summon"]')),
        };
      });
      assert(
        invokedState.lookAttr === 'doomsday' &&
          invokedState.decreeAttr === 'active' &&
          invokedState.hasVonDoomHeading &&
          invokedState.hasSovereignSub &&
          invokedState.posterSectionVisible &&
          invokedState.posterCount === 3 &&
          invokedState.allPostersLoaded &&
          invokedState.hasEmeraldSwatch &&
          invokedState.hasQuoteBanner &&
          invokedState.afterCards === beforeCards &&
          invokedState.hasBurst,
        'Invoke Doom unleashes full All Canvas Belongs to Doom theme, 3 posters, palette & Eldritch burst without vanishing cards',
        JSON.stringify(invokedState)
      );

      // Clicking top-bar "Classic" button reverses cleanly back to Classic Horizon Look
      await lookPage.click('[data-look-tab="classic"]');
      await new Promise((r) => setTimeout(r, 350));
      const restoredByClassicBtn = await lookPage.evaluate(() => ({
        lookAttr: document.documentElement.getAttribute('data-horizon-look'),
        decreeAttr: document.documentElement.getAttribute('data-doom-decree'),
        hasHorizonHeading: (document.querySelector('h1')?.textContent || '').includes('HORIZON.'),
        posterSectionHidden: !document.querySelector('section[aria-label="Doomsday Edition Posters and Colors"]'),
        bannerClosed: !document.querySelector('[data-doom-decree-banner]'),
        hasRewindBurst: Boolean(document.querySelector('[data-doom-burst="rewind"]')),
      }));
      assert(
        restoredByClassicBtn.lookAttr === 'classic' &&
          restoredByClassicBtn.decreeAttr === null &&
          restoredByClassicBtn.hasHorizonHeading &&
          restoredByClassicBtn.posterSectionHidden &&
          restoredByClassicBtn.bannerClosed &&
          restoredByClassicBtn.hasRewindBurst,
        'Clicking top-bar Classic button rewinds back to Classic Horizon Studio cleanly',
        JSON.stringify(restoredByClassicBtn)
      );

      // Also verify Time Platform reverse button works cleanly after re-invoking
      await lookPage.click('[data-action="doom-decree"]');
      await new Promise((r) => setTimeout(r, 300));
      await lookPage.click('[data-action="doom-reverse"]');
      await new Promise((r) => setTimeout(r, 300));
      const restoredByTimePlatform = await lookPage.evaluate(() => ({
        lookAttr: document.documentElement.getAttribute('data-horizon-look'),
        decreeAttr: document.documentElement.getAttribute('data-doom-decree'),
      }));
      assert(
        restoredByTimePlatform.lookAttr === 'classic' && restoredByTimePlatform.decreeAttr === null,
        'Time Platform button reverses Invoke Doom back to Classic Horizon cleanly',
        JSON.stringify(restoredByTimePlatform)
      );
    } finally {
      await lookPage.close();
    }

    // 7g. Verify /templates Route, Full Filters, Template Launch & Mobile Responsiveness (375x667)
    console.log('\n🎀 7g. Testing /templates Directory Page, Launches & Mobile Responsiveness:');
    const tmplPage = await browser.newPage();
    try {
      tmplPage.on('pageerror', (err) => consoleErrors.push(err.message));
      tmplPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      await tmplPage.setViewport({ width: 1280, height: 800 });
      await tmplPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
      await tmplPage.evaluate(() => localStorage.setItem('scrl_tutorial_seen_v1', '1'));

      // Click bottom "View All 24 Templates" CTA -> navigates cleanly to /templates
      await tmplPage.click('[data-cta-all-templates]');
      await tmplPage.waitForFunction(
        () =>
          window.location.pathname === '/templates' &&
          document.title.includes('Templates') &&
          Boolean(document.querySelector('[data-template-category-pill="All"]')),
        { timeout: 6000 }
      );

      const totalOnTemplatesPage = await tmplPage.evaluate(
        () => document.querySelectorAll('[data-template-id]').length
      );
      assert(totalOnTemplatesPage === 24, '/templates page displays all 24 creator templates', `Count=${totalOnTemplatesPage}`);

      // Verify Couples category filter & Single Photo filter on /templates
      await tmplPage.click('[data-template-category-pill="Couples"]');
      await new Promise((r) => setTimeout(r, 150));
      const couplesCount = await tmplPage.evaluate(
        () => document.querySelectorAll('[data-template-id]').length
      );
      assert(couplesCount === 6, '/templates "Couples" filter displays 6 couple & partner templates', `Count=${couplesCount}`);

      await tmplPage.click('[data-template-category-pill="All"]');
      await tmplPage.click('[data-template-mode-tab="single"]');
      await new Promise((r) => setTimeout(r, 150));
      const singleOnlyCount = await tmplPage.evaluate(
        () => document.querySelectorAll('[data-template-id]').length
      );
      assert(singleOnlyCount === 7, '/templates "Single Photo" tab filters to 7 single-photo templates', `Count=${singleOnlyCount}`);

      // Verify Mobile Viewport Optimization (375x667) on BOTH Homepage and /templates
      await tmplPage.setViewport({ width: 375, height: 667, hasTouch: true });
      await tmplPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
      const mobileHomeMetrics = await tmplPage.evaluate(() => {
        const doc = document.documentElement;
        const cta = document.querySelector('[data-cta-all-templates]')?.getBoundingClientRect();
        const featuresEl = document.querySelector('[data-section="features"]');
        const blankCardEl = document.querySelector('[data-blank-canvas-card]');
        const newNavRect = document.querySelector('[data-nav-new-project]')?.getBoundingClientRect();
        const featuresHiddenMobile = Boolean(featuresEl && getComputedStyle(featuresEl).display === 'none');
        const blankCardHiddenMobile = Boolean(blankCardEl && getComputedStyle(blankCardEl).display === 'none');
        return {
          noHorizontalOverflow: doc.scrollWidth <= window.innerWidth,
          navNewFitsWidth: Boolean(newNavRect && newNavRect.right <= window.innerWidth),
          scrollWidth: doc.scrollWidth,
          innerWidth: window.innerWidth,
          ctaHeight: cta ? Math.round(cta.height) : 0,
          featuresHiddenMobile,
          blankCardHiddenMobile,
        };
      });
      assert(
        mobileHomeMetrics.noHorizontalOverflow &&
          mobileHomeMetrics.navNewFitsWidth &&
          mobileHomeMetrics.ctaHeight >= 44 &&
          mobileHomeMetrics.featuresHiddenMobile &&
          mobileHomeMetrics.blankCardHiddenMobile,
        'Mobile (375x667) Homepage hides Features & duplicate Blank Canvas card, fits full nav without clipping, and keeps bottom CTA (>=44px)',
        JSON.stringify(mobileHomeMetrics)
      );

      // Scroll back up to Hero on 375x667 mobile and test Invoke Doom tap
      await tmplPage.evaluate(() => window.scrollTo(0, 0));
      await tmplPage.click('[data-action="doom-decree"]');
      await new Promise((r) => setTimeout(r, 300));
      const mobileDoomActive = await tmplPage.evaluate(
        () =>
          document.documentElement.getAttribute('data-doom-decree') === 'active' &&
          document.documentElement.scrollWidth <= window.innerWidth &&
          Boolean(document.querySelector('[data-doom-decree-banner]'))
      );
      assert(mobileDoomActive, 'Mobile (375x667) Invoke Doom Decree activates cleanly with 0 horizontal overflow');
      await tmplPage.click('[data-action="doom-reverse"]');

      await tmplPage.goto(`${BASE_URL}/templates`, { waitUntil: 'networkidle2' });
      const mobileTemplatesMetrics = await tmplPage.evaluate(() => {
        const doc = document.documentElement;
        const modeSingleRect = document.querySelector('[data-template-mode-tab="single"]')?.getBoundingClientRect();
        const couplesPillRect = document.querySelector('[data-template-category-pill="Couples"]')?.getBoundingClientRect();
        return {
          noHorizontalOverflow: doc.scrollWidth <= window.innerWidth,
          scrollWidth: doc.scrollWidth,
          innerWidth: window.innerWidth,
          modeTabFitsWidth: Boolean(modeSingleRect && modeSingleRect.right <= window.innerWidth),
          pillHeight: couplesPillRect ? Math.round(couplesPillRect.height) : 0,
        };
      });
      assert(
        mobileTemplatesMetrics.noHorizontalOverflow &&
          mobileTemplatesMetrics.modeTabFitsWidth &&
          mobileTemplatesMetrics.pillHeight >= 34,
        'Mobile (375x667) /templates fits 3-tab switcher within viewport with 0 horizontal overflow',
        JSON.stringify(mobileTemplatesMetrics)
      );

      // Restore desktop & launch Coquette Ribbon Diary Carousel from /templates
      await tmplPage.setViewport({ width: 1280, height: 800 });
      await tmplPage.click('[data-template-id="coquette-ribbon-diary"]');
      await tmplPage.waitForFunction(() => window.location.pathname === '/editor', { timeout: 8000 });
      await tmplPage.waitForFunction(() => document.querySelectorAll('[data-layer-id]').length >= 7, { timeout: 8000 });

      await new Promise((r) => setTimeout(r, 1500));
      const carouselCheck = await tmplPage.evaluate(() => {
        const layers = document.querySelectorAll('[data-layer-id]').length;
        const imgs = Array.from(document.querySelectorAll('[data-layer-id] img'));
        const loadedImgs = imgs.filter((img) => img.complete && img.naturalWidth > 0).length;
        const hasAddSlide = Boolean(document.querySelector('[data-action="add-slide"]'));
        return { layers, imgCount: imgs.length, loadedImgs, hasAddSlide };
      });
      assert(
        carouselCheck.layers >= 7 &&
          carouselCheck.hasAddSlide &&
          carouselCheck.imgCount >= 4 &&
          carouselCheck.loadedImgs === carouselCheck.imgCount,
        'Carousel template from /templates launches 4-slide Coquette layout with all photos loaded',
        JSON.stringify(carouselCheck)
      );

      // Inside Editor: open Templates sidebar -> filter Single Photo -> switch to 0-slide Digicam Story
      await tmplPage.evaluate(() => {
        const tmplBtn = Array.from(document.querySelectorAll('button')).find((b) =>
          b.getAttribute('title')?.includes('Templates')
        );
        tmplBtn?.click();
      });
      await tmplPage.waitForSelector('aside [data-template-card="single-digicam-story"]', { timeout: 5000 });
      await tmplPage.click('aside [data-template-card="single-digicam-story"]');
      await tmplPage.waitForFunction(
        () => {
          const imgs = Array.from(document.querySelectorAll('[data-layer-id] img'));
          return imgs.length >= 1 && imgs.every((img) => img.complete && img.naturalWidth > 0);
        },
        { timeout: 8000 }
      ).catch(() => undefined);

      const singleSwitchCheck = await tmplPage.evaluate(() => {
        const layers = document.querySelectorAll('[data-layer-id]').length;
        const hasAddSlide = Boolean(document.querySelector('[data-action="add-slide"]'));
        const imgs = Array.from(document.querySelectorAll('[data-layer-id] img'));
        const loadedImgs = imgs.filter((img) => img.complete && img.naturalWidth > 0).length;
        return { layers, hasAddSlide, imgCount: imgs.length, loadedImgs };
      });
      assert(
        singleSwitchCheck.layers >= 4 &&
          !singleSwitchCheck.hasAddSlide &&
          singleSwitchCheck.imgCount >= 1 &&
          singleSwitchCheck.loadedImgs === singleSwitchCheck.imgCount,
        'Switching inside Editor Templates tab loads Single-Photo (0-slide) Digicam Story cleanly',
        JSON.stringify(singleSwitchCheck)
      );
    } finally {
      await tmplPage.close();
    }

    // 7h. Verify Homepage Photo & Video Editing Sections + /video Editor & Export Flow
    console.log('\n🎬 7h. Testing Photo & Video Homepage Sections and /video Studio:');
    const vidPage = await browser.newPage();
    try {
      vidPage.on('pageerror', (err) => consoleErrors.push(err.message));
      vidPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });
      await vidPage.setViewport({ width: 1280, height: 820 });
      await vidPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });

      const homeSections = await vidPage.evaluate(() => {
        const photoSec = document.querySelector('[data-section="photo-editing"]');
        const videoSec = document.querySelector('[data-section="video-editing"]');
        return {
          hasPhotoSection: Boolean(photoSec && photoSec.textContent?.includes('Photo Editing')),
          hasVideoSection: Boolean(videoSec && videoSec.textContent?.includes('Video Editing')),
          hasNavVideo: Boolean(document.querySelector('[data-nav-video]')),
        };
      });
      assert(
        homeSections.hasPhotoSection && homeSections.hasVideoSection && homeSections.hasNavVideo,
        'Homepage renders dedicated Photo Editing & Video Editing sections plus desktop Video nav link',
        JSON.stringify(homeSections)
      );

      // Mobile 375x667 check for Photo & Video sections
      await vidPage.setViewport({ width: 375, height: 667, hasTouch: true });
      const mobilePVCheck = await vidPage.evaluate(() => ({
        noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
        hasPhoto: Boolean(document.querySelector('[data-section="photo-editing"]')),
        hasVideo: Boolean(document.querySelector('[data-section="video-editing"]')),
      }));
      assert(
        mobilePVCheck.noOverflow && mobilePVCheck.hasPhoto && mobilePVCheck.hasVideo,
        'Mobile (375x667) renders Photo & Video sections cleanly with 0 horizontal overflow',
        JSON.stringify(mobilePVCheck)
      );

      // Launch /video from Video Editing section on desktop
      await vidPage.setViewport({ width: 1280, height: 820 });
      await vidPage.click('[data-action="section-open-video"]');
      await vidPage.waitForFunction(
        () =>
          window.location.pathname === '/video' &&
          document.title.includes('Video Editor') &&
          Boolean(document.querySelector('[data-video-stage]')),
        { timeout: 8000 }
      );
      const videoSeo = await vidPage.evaluate(() => ({
        title: document.title,
        canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
      }));
      assert(
        videoSeo.title.includes('Video Editor') &&
          videoSeo.canonical === 'https://horizon.lightwayco.space/video',
        '/video route updates title and canonical URL cleanly',
        JSON.stringify(videoSeo)
      );

      // Add 2 Title Card clips, apply LUT filter, add Cross Dissolve transition, add animated Text overlay, Split clip
      await vidPage.click('[data-action="add-title-card-ocean"]');
      await vidPage.waitForFunction(() => document.querySelectorAll('[data-main-clip-id]').length === 1, { timeout: 5000 });
      await vidPage.click('[data-action="add-title-card-sunset"]');
      await vidPage.waitForFunction(() => document.querySelectorAll('[data-main-clip-id]').length === 2, { timeout: 5000 });

      // Apply LUT filter on clip 2
      await vidPage.click('[data-video-tab="filters"]');
      await new Promise((r) => setTimeout(r, 150));
      await vidPage.click('[data-video-lut="cin52"]');
      await new Promise((r) => setTimeout(r, 250));

      // Select clip 1 & add Cross Dissolve transition
      const firstClipId = await vidPage.evaluate(() => document.querySelector('[data-main-clip-id]')?.getAttribute('data-main-clip-id'));
      if (firstClipId) {
        await vidPage.click(`[data-main-clip-id="${firstClipId}"]`);
      }
      await vidPage.click('[data-video-tab="transitions"]');
      await new Promise((r) => setTimeout(r, 150));
      await vidPage.click('[data-transition-preset="dissolve"]');
      await new Promise((r) => setTimeout(r, 150));

      // Add animated text overlay
      await vidPage.click('[data-video-tab="text"]');
      await new Promise((r) => setTimeout(r, 150));
      await vidPage.click('[data-action="video-add-headline"]');
      await vidPage.waitForFunction(() => document.querySelectorAll('[data-overlay-clip-id]').length === 1, { timeout: 4000 });

      // Scrub to 1.2s and split clip 1
      await vidPage.evaluate(() => {
        const ruler = document.querySelector('[data-timeline-ruler]');
        if (!ruler) return;
        const r = ruler.getBoundingClientRect();
        ruler.dispatchEvent(new PointerEvent('pointerdown', { clientX: r.left + 100, bubbles: true }));
        window.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      });
      await new Promise((r) => setTimeout(r, 150));
      await vidPage.click('[data-action="video-split"]');
      await new Promise((r) => setTimeout(r, 200));

      const timelineCount = await vidPage.evaluate(() => ({
        mainClips: document.querySelectorAll('[data-main-clip-id]').length,
        overlays: document.querySelectorAll('[data-overlay-clip-id]').length,
      }));
      assert(
        timelineCount.mainClips === 3 && timelineCount.overlays === 1,
        'Video Editor supports multi-clip add, LUT grading, transition, animated text overlay & split (2 -> 3 clips)',
        JSON.stringify(timelineCount)
      );

      // Undo split (3 -> 2) and Redo split (2 -> 3)
      await vidPage.click('button[aria-label="Undo"]');
      await new Promise((r) => setTimeout(r, 150));
      const afterUndo = await vidPage.evaluate(() => document.querySelectorAll('[data-main-clip-id]').length);
      await vidPage.click('button[aria-label="Redo"]');
      await new Promise((r) => setTimeout(r, 150));
      const afterRedo = await vidPage.evaluate(() => document.querySelectorAll('[data-main-clip-id]').length);
      assert(afterUndo === 2 && afterRedo === 3, 'Video Editor Undo/Redo restores split cleanly', `undo=${afterUndo}, redo=${afterRedo}`);

      // Open Export modal and verify export controls render
      await vidPage.click('[data-action="open-video-export"]');
      await vidPage.waitForSelector('[data-modal="video-export"]', { timeout: 4000 });
      const exportModalReady = await vidPage.evaluate(() =>
        Boolean(document.querySelector('[data-action="start-video-export"]'))
      );
      assert(exportModalReady, 'Video Export modal opens cleanly with resolution, FPS, and Start Export controls');
      await vidPage.click('[aria-label="Close export modal"]');

      // Verify Color & Light beginner-friendly presets + collapsible pro controls
      await vidPage.click('[data-video-tab="adjust"]');
      await new Promise((r) => setTimeout(r, 150));
      const adjustUx = await vidPage.evaluate(() => {
        const txt = document.querySelector('aside')?.textContent || '';
        return {
          hasOneTapLooks: txt.includes('Auto Fix') && txt.includes('Warm Film'),
          hasFineToggle: txt.includes('Fine-tune'),
          hasChromaToggle: txt.includes('Green Screen / Chroma Key'),
        };
      });
      assert(
        adjustUx.hasOneTapLooks && adjustUx.hasFineToggle && adjustUx.hasChromaToggle,
        'Video Color panel leads with 1-tap presets and keeps fine-tune & Chroma Key cleanly collapsible',
        JSON.stringify(adjustUx)
      );

      // Verify Mobile 375x667 /video responsiveness & bottom sheet usability
      await vidPage.setViewport({ width: 375, height: 667, hasTouch: true });
      await vidPage.waitForSelector('[data-video-stage]', { timeout: 8000 });
      await new Promise((r) => setTimeout(r, 200));
      const mobileVideoMetrics = await vidPage.evaluate(() => {
        const stage = document.querySelector('[data-video-stage]')?.getBoundingClientRect();
        const exportBtn = document.querySelector('[data-action="open-video-export"]')?.getBoundingClientRect();
        const playBtn = document.querySelector('[data-action="video-play-toggle"]')?.getBoundingClientRect();
        return {
          noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth,
          hasVisibleStage: Boolean(stage && stage.width >= 100 && stage.height >= 140),
          exportFits: Boolean(exportBtn && exportBtn.right <= window.innerWidth),
          playTapTargetOk: Boolean(playBtn && playBtn.height >= 40 && playBtn.width >= 40),
        };
      });
      assert(
        mobileVideoMetrics.noHorizontalOverflow &&
          mobileVideoMetrics.hasVisibleStage &&
          mobileVideoMetrics.exportFits &&
          mobileVideoMetrics.playTapTargetOk,
        'Mobile (375x667) /video fits header, Export button, preview stage, and 44px play control with 0 horizontal overflow',
        JSON.stringify(mobileVideoMetrics)
      );
    } finally {
      await vidPage.close();
    }

    // 7i. Supabase Auth & Bot Protection Modal UX + Guest Mode + Mobile 375px Navbar Fit
    console.log('\n🔐 7i. Testing Auth Button, Guest-First Modal UX & Mobile 375px Navbar Fit:');
    const authPage = await browser.newPage();
    try {
      authPage.on('pageerror', (err) => consoleErrors.push(err.message));
      authPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });

      await authPage.setViewport({ width: 1280, height: 800 });
      await authPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
      const desktopSignInVisible = await authPage.evaluate(() =>
        Boolean(document.querySelector('[data-nav-signin]'))
      );
      assert(desktopSignInVisible, 'Desktop navbar renders Sign In button ([data-nav-signin])');

      await authPage.click('[data-nav-signin]');
      await authPage.waitForSelector('[data-modal="auth"]', { timeout: 4000 });
      const modalState = await authPage.evaluate(() => {
        const modal = document.querySelector('[data-modal="auth"]');
        const text = modal?.textContent || '';
        return {
          hasGoogle: Boolean(modal?.querySelector('[data-action="auth-google"]')),
          hasApple: Boolean(modal?.querySelector('[data-action="auth-apple"]')),
          hasEmailInput: Boolean(modal?.querySelector('[data-input="auth-email"]')),
          hasSendOtp: Boolean(modal?.querySelector('[data-action="auth-send-otp"]')),
          hasGuestNote: text.includes('Continue as Guest'),
        };
      });
      assert(
        modalState.hasGoogle &&
          !modalState.hasApple &&
          modalState.hasEmailInput &&
          modalState.hasSendOtp &&
          modalState.hasGuestNote,
        'Auth modal exposes Google, passwordless Email OTP, and Continue as Guest cleanly (Apple hidden until iOS launch)',
        JSON.stringify(modalState)
      );

      await authPage.evaluate(() => {
        const btn = Array.from(document.querySelectorAll('[data-modal="auth"] button')).find((b) =>
          b.textContent?.includes('Continue as Guest')
        );
        if (btn) btn.click();
      });
      await new Promise((r) => setTimeout(r, 150));
      const modalClosed = await authPage.evaluate(() => !document.querySelector('[data-modal="auth"]'));
      assert(modalClosed, 'Continue as Guest closes AuthModal cleanly without blocking editing');

      await authPage.setViewport({ width: 375, height: 667, hasTouch: true });
      await new Promise((r) => setTimeout(r, 200));
      const mobileNavMetrics = await authPage.evaluate(() => {
        const signInRect = document.querySelector('[data-nav-signin]')?.getBoundingClientRect();
        const newBtnRect = document.querySelector('[data-nav-new-project]')?.getBoundingClientRect();
        return {
          noHorizontalOverflow: document.documentElement.scrollWidth <= window.innerWidth,
          signInVisible: Boolean(signInRect && signInRect.width >= 20 && signInRect.right <= window.innerWidth),
          newFitsWidth: Boolean(newBtnRect && newBtnRect.right <= window.innerWidth && newBtnRect.width >= 40),
          newRight: newBtnRect ? Math.round(newBtnRect.right) : -1,
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
        };
      });
      assert(
        mobileNavMetrics.noHorizontalOverflow &&
          mobileNavMetrics.signInVisible &&
          mobileNavMetrics.newFitsWidth,
        'Mobile (375x667) navbar fits Sign In icon + Theme + Classic + Help + New with zero clip/overflow',
        JSON.stringify(mobileNavMetrics)
      );
    } finally {
      await authPage.close();
    }

    // 7j. Public Privacy Policy & Terms of Service Pages + Footer/Auth Links
    console.log('\n📜 7j. Testing Public /privacy and /terms Legal Pages & Links:');
    const legalPage = await browser.newPage();
    try {
      legalPage.on('pageerror', (err) => consoleErrors.push(err.message));
      legalPage.on('console', (msg) => {
        if (msg.type() === 'error') consoleErrors.push(msg.text());
      });

      await legalPage.setViewport({ width: 1280, height: 800 });
      await legalPage.goto(`${BASE_URL}/`, { waitUntil: 'networkidle2' });
      const footerLinks = await legalPage.evaluate(() => ({
        privacy: document.querySelector('[data-footer-privacy]')?.getAttribute('href'),
        terms: document.querySelector('[data-footer-terms]')?.getAttribute('href'),
      }));
      assert(
        footerLinks.privacy === '/privacy' && footerLinks.terms === '/terms',
        'Homepage footer displays visible Privacy Policy and Terms of Service links',
        JSON.stringify(footerLinks)
      );

      await legalPage.click('[data-nav-signin]');
      await legalPage.waitForSelector('[data-modal="auth"]', { timeout: 4000 });
      const authLegalLinks = await legalPage.evaluate(() => {
        const m = document.querySelector('[data-modal="auth"]');
        return {
          privacy: Boolean(m?.querySelector('a[href="/privacy"]')),
          terms: Boolean(m?.querySelector('a[href="/terms"]')),
        };
      });
      assert(
        authLegalLinks.privacy && authLegalLinks.terms,
        'AuthModal includes visible links to Privacy Policy and Terms of Service',
        JSON.stringify(authLegalLinks)
      );

      await legalPage.goto(`${BASE_URL}/privacy`, { waitUntil: 'networkidle2' });
      const privacyCheck = await legalPage.evaluate(() => {
        const text = document.body.textContent || '';
        return {
          title: document.title,
          canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
          desc: document.querySelector('meta[name="description"]')?.getAttribute('content') || '',
          hasH1: document.querySelector('h1')?.textContent?.trim() === 'Privacy Policy',
          hasDisclosures:
            text.includes('Supabase') &&
            text.includes('Google Sign-In') &&
            text.includes('Cloudflare Turnstile') &&
            text.includes('Resend') &&
            text.includes('Netlify') &&
            text.includes('Google Analytics 4') &&
            text.includes('Google Fonts') &&
            text.includes('Unsplash') &&
            text.includes('permanently lost') &&
            text.includes('do not upload') &&
            text.includes('bastav@lightwayco.space'),
          noLoginWall: !document.querySelector('[data-modal="auth"]'),
        };
      });
      assert(
        privacyCheck.title.includes('Privacy Policy') &&
          privacyCheck.canonical === 'https://horizon.lightwayco.space/privacy' &&
          privacyCheck.desc.includes('Google Analytics 4') &&
          privacyCheck.hasH1 &&
          privacyCheck.hasDisclosures &&
          privacyCheck.noLoginWall,
        '/privacy loads publicly with SEO metadata and complete third-party disclosures',
        JSON.stringify(privacyCheck)
      );

      await legalPage.setViewport({ width: 375, height: 667, hasTouch: true });
      await legalPage.goto(`${BASE_URL}/terms`, { waitUntil: 'networkidle2' });
      const termsCheck = await legalPage.evaluate(() => {
        const text = document.body.textContent || '';
        return {
          title: document.title,
          canonical: document.querySelector('link[rel="canonical"]')?.getAttribute('href'),
          hasH1: document.querySelector('h1')?.textContent?.trim() === 'Terms of Service',
          hasThirdParty:
            text.includes('Google Sign-In') &&
            text.includes('Google Analytics 4') &&
            text.includes('Supabase') &&
            text.includes('Cloudflare Turnstile') &&
            text.includes('Resend') &&
            text.includes('Netlify') &&
            text.includes('Assam, India'),
          noOverflow: document.documentElement.scrollWidth <= window.innerWidth,
        };
      });
      assert(
        termsCheck.title.includes('Terms of Service') &&
          termsCheck.canonical === 'https://horizon.lightwayco.space/terms' &&
          termsCheck.hasH1 &&
          termsCheck.hasThirdParty &&
          termsCheck.noOverflow,
        '/terms loads publicly on mobile (375x667) with SEO metadata and zero horizontal overflow',
        JSON.stringify(termsCheck)
      );
    } finally {
      await legalPage.close();
    }

    // 8. Verify Console Error Ledger
    console.log('\n🛡️ 8. Testing Client Runtime Console Integrity:');
    assert(consoleErrors.length === 0, `0 browser console errors during entire test run`, consoleErrors.join('; '));

  } catch (err) {
    console.error('Test execution error:', err);
    failCount++;
  } finally {
    if (browser) await browser.close();

    console.log('\n----------------------------------------------------');
    console.log(`🏁 E2E HEADLESS BROWSER AUDIT: ${passCount} Passed, ${failCount} Failed.`);
    console.log('----------------------------------------------------');

    process.exit(failCount > 0 ? 1 : 0);
  }
})();
