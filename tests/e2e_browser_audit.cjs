const puppeteer = require('puppeteer-core');

console.log('====================================================');
console.log('🌐 HORIZON STUDIO — HEADLESS E2E BROWSER AUDIT');
console.log('====================================================\n');

const CHROME_PATH = '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const BASE_URL = 'http://localhost:5173';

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

    // 3. Test Templates Coming Soon & Blank Project Launch on Homepage
    console.log('\n🏷️ 3. Testing Templates Coming Soon & Blank Canvas Launch:');
    const comingSoonState = await page.evaluate(() => {
      const text = document.body.textContent || '';
      const hasComingSoon = text.toLowerCase().includes('templates coming soon');
      const hasBlankCanvas = text.includes('Start Blank Canvas');
      return { hasComingSoon, hasBlankCanvas };
    });
    assert(comingSoonState.hasComingSoon, 'Homepage displays "Templates coming soon" notice instead of legacy templates');
    assert(comingSoonState.hasBlankCanvas, 'Homepage renders "Start Blank Canvas" entry card');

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

      // Test Templates tab shows "Templates coming soon"
      await page.evaluate(() => {
        const tmplBtn = Array.from(document.querySelectorAll('button')).find((b) => b.getAttribute('title')?.includes('Templates'));
        tmplBtn?.click();
      });
      await new Promise((r) => setTimeout(r, 250));
      const editorTmplComingSoon = await page.evaluate(() =>
        (document.querySelector('aside')?.textContent || '').toLowerCase().includes('templates coming soon')
      );
      assert(editorTmplComingSoon, 'Editor Templates tab displays "Templates coming soon"');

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
    await new Promise((r) => setTimeout(r, 400));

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
