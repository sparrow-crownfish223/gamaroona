/**
 * audit.js — Visual + DOM responsiveness auditor for Affluent Accord
 * Pages: index.html, brands.html, creators.html
 * Viewports: 320 → 1440
 *
 * Outputs:
 *   /audit-screenshots/*.png   (visual secondary check)
 *   /audit-report.md           (PRIMARY: measured, exact class/id issues)
 *   /audit-report.json         (raw data)
 *
 * Run:  node audit.js
 */

const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

/* ================= CONFIG ================= */
const PAGES = ['index.html', 'brands.html', 'creators.html'];

// Widths we MEASURE (cheap, text-only)
const MEASURE_WIDTHS = [320, 375, 768, 1024, 1200, 1440];

// Widths we also SCREENSHOT (costs image tokens)
const SCREENSHOT_WIDTHS = [320, 375, 768, 1200];

// Device heights
const HEIGHTS = { 320: 720, 375: 812, 768: 1024, 1024: 768, 1200: 800, 1440: 900 };

// Capture the sticky "stacking cards" animation on ONE page only
const STACKING_PAGE = 'index.html';
const STACKING_WIDTHS = [375, 1200];
const STACKING_SHOTS = 3;
/* ========================================== */

const OUT_DIR = path.join(__dirname, 'audit-screenshots');
if (!fs.existsSync(OUT_DIR)) fs.mkdirSync(OUT_DIR, { recursive: true });

// Everything we can MEASURE inside the live page
function measure(vw, vh) {
  // Helper moved INSIDE so it works in the browser context
  function sel(el) {
    if (el.id) return '#' + el.id;
    let s = el.tagName.toLowerCase();
    const cls = (typeof el.className === 'string' ? el.className : '')
      .trim().split(/\s+/).filter(Boolean).slice(0, 3);
    if (cls.length) s += '.' + cls.join('.');
    return s;
  }

  const doc = document.documentElement;
  const body = document.body;
  const scrollW = Math.max(doc.scrollWidth, body.scrollWidth);
  const overflowX = scrollW > vw + 1;

  // 1) Elements sticking out horizontally
  const offenders = [];
  document.querySelectorAll('body *').forEach((el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return;
    const overRight = r.right - vw;
    const overLeft = 0 - r.left;
    if (overRight > 1 || overLeft > 1) {
      offenders.push({
        selector: sel(el),
        tag: el.tagName.toLowerCase(),
        overRightPx: Math.round(overRight),
        overLeftPx: Math.round(overLeft),
        width: Math.round(r.width),
        pos: getComputedStyle(el).position,
      });
    }
  });
  offenders.sort((a, b) => Math.max(b.overRightPx, b.overLeftPx) - Math.max(a.overRightPx, a.overLeftPx));

  // 2) Text / content clipped by overflow:hidden
  const clipped = [];
  document.querySelectorAll('body *').forEach((el) => {
    const st = getComputedStyle(el);
    if ((st.overflowX === 'hidden' || st.overflowY === 'hidden') &&
        el.scrollWidth > el.clientWidth + 2 && el.clientWidth > 0) {
      clipped.push({ selector: sel(el), hiddenPx: el.scrollWidth - el.clientWidth });
    }
  });

  // 3) Broken images
  const brokenImgs = [];
  document.querySelectorAll('img').forEach((img) => {
    if (img.complete && img.naturalWidth === 0) {
      brokenImgs.push({ src: (img.getAttribute('src') || '').slice(0, 80), selector: sel(img) });
    }
  });

  // 4) Fixed/sticky chrome
  const fixedEls = [];
  document.querySelectorAll('body *').forEach((el) => {
    const p = getComputedStyle(el).position;
    if (p === 'fixed' || p === 'sticky') {
      const r = el.getBoundingClientRect();
      fixedEls.push({ selector: sel(el), position: p, top: Math.round(r.top), height: Math.round(r.height) });
    }
  });

  // 5) Hero height check
  const hero = document.querySelector('.hero');
  const heroH = hero ? Math.round(hero.getBoundingClientRect().height) : null;

  // 6) Long words that can't wrap
  const longWords = [];
  document.querySelectorAll('h1,h2,h3,.hero-title,.section-title,.manifesto-text').forEach((el) => {
    const t = el.textContent.trim();
    if (/[^\s]{18,}/.test(t)) longWords.push({ selector: sel(el), sample: t.slice(0, 40) });
  });

  return {
    vw, vh, scrollW, overflowX,
    offenders: offenders.slice(0, 15),
    clipped: clipped.slice(0, 10),
    brokenImgs: brokenImgs.slice(0, 10),
    fixedEls: fixedEls.slice(0, 8),
    heroH,
    longWords: longWords.slice(0, 8),
  };
}

function flag(m) {
  const f = [];
  if (m.overflowX) f.push('HORIZONTAL OVERFLOW (page is ' + (m.scrollW - m.vw) + 'px too wide)');
  if (m.offenders.length) f.push(m.offenders.length + ' element(s) past viewport edge');
  if (m.clipped.length) f.push(m.clipped.length + ' clipped element(s)');
  if (m.brokenImgs.length) f.push(m.brokenImgs.length + ' broken image(s)');
  if (m.longWords.length) f.push(m.longWords.length + ' non-wrapping long word(s)');
  if (m.vw >= 1024 && m.heroH && Math.abs(m.heroH - m.vh) > m.vh * 0.06) f.push('Hero not ~100svh (h=' + m.heroH + ' vs vh=' + m.vh + ')');
  return f.length ? f : ['clean'];
}

(async () => {
  console.log('Launching Chromium…');
  const browser = await chromium.launch();
  const ctx = await browser.newContext({ deviceScaleFactor: 1 });
  const report = [];

  for (const file of PAGES) {
    const abs = path.join(__dirname, file);
    if (!fs.existsSync(abs)) { console.warn('Skip (missing):', file); continue; }
    const url = pathToFileURL(abs).href;
    const page = await ctx.newPage();

    for (const w of MEASURE_WIDTHS) {
      const h = HEIGHTS[w] || 800;
      await page.setViewportSize({ width: w, height: h });
      try {
        await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 });
      } catch (e) { console.warn('nav timeout', file, w); }
      
      await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
      await page.waitForTimeout(500);

      // CRITICAL: Scroll down to trigger vanilla IntersectionObserver / reveal animations
      await page.evaluate(async () => {
        const h = document.body.scrollHeight;
        for (let y = 0; y <= h; y += 300) {
          window.scrollTo(0, y);
          await new Promise(r => setTimeout(r, 100));
        }
        window.scrollTo(0, 0);
        await new Promise(r => setTimeout(r, 100));
      });
      await page.waitForTimeout(300);

      const m = await page.evaluate(measure, [w, h]);
      m.page = file;
      report.push(m);
      console.log(`${file} @${w}px → ${flag(m).join(' | ')}`);

      // Screenshots for the curated subset
      if (SCREENSHOT_WIDTHS.includes(w)) {
        await page.screenshot({ path: path.join(OUT_DIR, `${file.replace('.html','')}_${w}_hero.png`) });
        await page.screenshot({ path: path.join(OUT_DIR, `${file.replace('.html','')}_${w}_full.png`), fullPage: true });
      }
    }

    // Stacking-card scroll sequence
    if (file === STACKING_PAGE) {
      for (const w of STACKING_WIDTHS) {
        const h = HEIGHTS[w] || 800;
        await page.setViewportSize({ width: w, height: h });
        await page.goto(url, { waitUntil: 'networkidle' }).catch(() => {});
        await page.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
        
        // Trigger reveals first
        await page.evaluate(async () => {
          const h = document.body.scrollHeight;
          for (let y = 0; y <= h; y += 300) {
            window.scrollTo(0, y);
            await new Promise(r => setTimeout(r, 100));
          }
        });

        const top = await page.evaluate(() => {
          const c = document.querySelector('.stacking-container');
          return c ? c.getBoundingClientRect().top + window.scrollY : 0;
        });
        for (let i = 0; i < STACKING_SHOTS; i++) {
          await page.evaluate((y) => window.scrollTo({ top: y, left: 0, behavior: 'instant' }), top + i * h * 0.85);
          await page.waitForTimeout(300);
          await page.screenshot({ path: path.join(OUT_DIR, `stacking_${w}_step${i}.png`) });
        }
      }
    }
    await page.close();
  }

  await browser.close();

  /* ---- write JSON ---- */
  fs.writeFileSync(path.join(__dirname, 'audit-report.json'), JSON.stringify(report, null, 2));

  /* ---- write human-readable MD ---- */
  let md = '# Affluent Accord — Automated Responsiveness Report\n\n';
  md += 'Generated by audit.js. **This is measured data from the live DOM.**\n\n';
  md += '## Summary table\n\n| Page | Width | Overflow | Offenders | Clipped | Broken imgs | Long words | HeroH/vh |\n|---|---|---|---|---|---|---|---|\n';
  for (const m of report) {
    md += `| ${m.page} | ${m.vw} | ${m.overflowX ? 'YES +' + (m.scrollW - m.vw) + 'px' : 'no'} | ${m.offenders.length} | ${m.clipped.length} | ${m.brokenImgs.length} | ${m.longWords.length} | ${m.heroH}/${m.vh} |\n`;
  }
  md += '\n## Detailed findings (only widths with issues)\n\n';
  for (const m of report) {
    if (m.offenders.length || m.clipped.length || m.brokenImgs.length || m.longWords.length || m.overflowX) {
      md += `### ${m.page} @ ${m.vw}px\n`;
      if (m.offenders.length) {
        md += '**Past-edge elements:**\n';
        m.offenders.forEach(o => md += `- \`${o.selector}\` (${o.tag}, pos:${o.pos}) → right +${o.overRightPx}px, left +${o.overLeftPx}px, w=${o.width}px\n`);
      }
      if (m.clipped.length) { md += '**Clipped (overflow:hidden):**\n'; m.clipped.forEach(c => md += `- \`${c.selector}\` hides ${c.hiddenPx}px\n`); }
      if (m.brokenImgs.length) { md += '**Broken images:**\n'; m.brokenImgs.forEach(b => md += `- \`${b.selector}\` src=${b.src}\n`); }
      if (m.longWords.length) { md += '**Non-wrapping words:**\n'; m.longWords.forEach(l => md += `- \`${l.selector}\` "${l.sample}"\n`); }
      md += '\n';
    }
  }
  md += '## Screenshots available (upload a FEW as secondary visual check)\n';
  md += 'Hero + full-page for: ' + SCREENSHOT_WIDTHS.join(', ') + 'px on all 3 pages.\n';
  md += 'Stacking animation sequence (index.html): ' + STACKING_WIDTHS.map(w => `${w}px ×${STACKING_SHOTS}`).join(', ') + '.\n';

  fs.writeFileSync(path.join(__dirname, 'audit-report.md'), md);
  console.log('\n✓ Done. Wrote audit-report.md, audit-report.json, and screenshots in /audit-screenshots');
})();