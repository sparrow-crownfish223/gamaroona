# Responsiveness & Styling Audit — Affluent Accord

**Scope:** viewports 320px–1440px. Files audited: `index.html`, `brands.html`, `creators.html`, `styles.css`, `script.js`. No code was modified. CSS media-query breakpoints in play: 320(max), 480(max), 520(max), 560(max), 640(min), 720(min), 760(min), 800(min), 860(min), 900(min/max), 920(min), 1100(min).

---

## 1. Responsiveness Audit (bugs / layout breakage, 320px–1440px)

1. **Header `nav-inner` overflow on mobile (approx. 320px–520px).** `.nav-inner` is sized `min(100% - var(--gutter) * 2, var(--container))` (~284px at 320px) but contains a `white-space: nowrap` logo ("Affluent Accord" + 46px mark), the `.nav-switch` pill with two links, and the 40px `.nav-toggle`. The combined min-content width exceeds the container, so content overflows horizontally and is silently clipped by `body { overflow-x: hidden }`. Logo and menu tap targets can be partially unreachable on small phones.

2. **Header `nav-inner` overflow on desktop (approx. 900px–1150px).** At the 900px breakpoint the desktop nav activates (`.nav-links`, `.nav-cta`, `.nav-toggle` hidden). The row now holds the logo, six `.nav-links`, `.nav-switch`, and `.nav-cta` inside a container ~810px wide at 900px. Flex items cannot shrink below min-content, so the row is prone to overflow/clipping just above the 900px breakpoint until the viewport is wide enough (~1150px+).

3. **Invalid logo markup on `brands.html` (all viewports).** Line 27: `width="150px important!" height=""` is not valid HTML for `img` width/height, so browsers ignore it and the logo renders at its intrinsic/fallback size instead of the intended 46×40px. Logo size is inconsistent with `index.html` and `creators.html` on every viewport.

4. **Unbalanced logo markup on `creators.html` (all viewports).** Line 27 has an empty `<span class="logo-text"></span>` closed immediately followed by a stray `</span>`. `.logo-text` never wraps the text, so the logo structure differs from the other pages (mostly cosmetic, but "Accord" gold/italic styling still applies via `.logo span`).

5. **Niche stack-card "stack-word" clipping (approx. 320px–560px).** `.stack-word` uses `clamp(3.4rem, 10vw, 7.4rem)` (clamped to 44.8px at 320px; inside the 560px media query `clamp(2.8rem, 15vw, 4.4rem)` resolves to ~48–84px) inside `.stack-body` which has ~20–40px side padding. Long single words ("Bushcraft", "Traditional Skills", "Woodworking") exceed the available width and are clipped by `.stack-card { overflow: hidden }` with no `word-break`/`overflow-wrap` safety net.

6. **Stack cards consume most of short mobile viewports.** `.stack-card { height: clamp(440px, 72vh, 640px) }` (400px–520px inside the 560px media query) combined with `margin-bottom: clamp(18px, 3vh, 30px)` and sticky stacking makes each card occupy a large fraction of a small screen (e.g. ~400px on a ~570px-tall phone), forcing excessive scrolling through the niches deck.

7. **Hero CTA button wrapping (approx. 481px–720px on brands/creators pages).** `.hero-ctas` places two `.btn-lg` buttons side by side; below ~720px they only stack below 480px. Between 481px and ~720px the two large buttons plus gap exceed the container width, so they wrap to two lines (flex-wrap saves it from overflow, but creates an awkward two-line hero on small phones just above 480px).

8. **Process `steps` four-column narrowness (1100px–1440px).** At 1100px+ `.steps` uses `repeat(4, 1fr)` (~310px columns at 1440px inside the 1240px container). `.step-num` scales up to 4.2rem and `.step p` wraps `max-width: 34ch` over several lines, producing uneven row heights in the grid; border logic also switches at 1100px (all steps get `border-right`, bottom borders removed).

9. **Pricing `formula` three-column narrowness (800px–1440px).** At 800px `.formula` becomes `repeat(3, 1fr)` (~240px columns). Large `.value` typography (`clamp(2.6rem, 6vw, 4.4rem)`, ~48px at 800px) fits short tokens ("ER", "CPM", "CPE") but leaves little breathing room; `.desc` (`max-width: 26ch`) wraps heavily in narrow columns.

10. **`body { overflow-x: hidden }` masks overflow globally.** Instead of preventing overflow, it clips it invisibly, which hides breakage (items 1, 2, 5) and can make overflowed content unreachable via keyboard/touch.

11. **Mobile drawer is workable but non-fluid at mid widths (520px–899px).** The drawer spans full width with `padding: var(--space-md) var(--gutter) var(--space-xl)` and fixed `font-size: 1.05rem` links; no breakage observed, but it is the only nav state across a 380px range with no width adaptation.

12. **`hero::before` at ≤320px.** The 320px media query overrides `.hero::before` width to `100vw`, which on systems with a scrollbar can exceed the layout viewport (clipped by `overflow-x: hidden`); at 321px+ it reverts to `min(1100px, 130vw)`.

13. **Anchor scroll offset relies on fixed nav height.** `scroll-padding-top: calc(var(--nav-h) + var(--space-md))` (68px + 16px) is static; if nav height ever changes, in-page anchor targets land misaligned behind the fixed header.

---

## 2. Hardcoded Value Audit (raw `px` values)

Padding / margins / font sizes that should use relative units:

1. `.stack-tag { padding: 6px 14px }` — `styles.css:1370`
2. `.stack-tag { padding: 5px 10px }` — `styles.css:1431` (inside `@media (max-width: 560px)`)
3. `.manifesto li:hover { padding-left: 28px }` — `styles.css:1476` (hover state changes padding in a hardcoded px amount)
4. `.stack-top { gap: 16px }` — `styles.css:1351`
5. `.stack-word { margin-bottom: 4px }` — `styles.css:1393`
6. `.stack-body h3 { margin-bottom: 10px }` — `styles.css:1405`
7. `.field label .req { margin-left: 2px }` — `styles.css:1681`
8. `.checks { margin-top: 4px }` — `styles.css:1742`
9. `<legend style="margin-bottom: 8px;">` — `brands.html:535` and `creators.html:536` (hardcoded inline margin)
10. **Font sizes:** no raw `px` font sizes found — all use `clamp(...)` or `rem`/`em` (compliant).

Other hardcoded `px` dimensions (spacing-adjacent, worth noting):

11. `--container: 1240px` — `styles.css:46`
12. `--nav-h: 68px` — `styles.css:48` (feeds `.nav` height, `scroll-padding-top`, hero padding-top, `.sticky-head` top, `.stack-card` top)
13. `--radius: 14px` — `styles.css:49`
14. `.nav-toggle { width: 40px; height: 40px }` — `styles.css:402-403`
15. `.nav-toggle { border-radius: 10px }` — `styles.css:406`; `.field input/select/textarea { border-radius: 10px }` — `styles.css:1690`; `.check { border-radius: 10px }` — `styles.css:1752`; `.form-error { border-radius: 10px }` — `styles.css:1829`; `.check-box { border-radius: 4px }` — `styles.css:1780`; `:focus-visible { border-radius: 2px }` — `styles.css:121`
16. `1px` presentational hairlines throughout (`.section + .section` border L156, nav borders L280/439/454, `.nav-links a::after` L339, `.hero::after` L638, `.rule-list li::before` L942, `.steps` borders L981–1056, `.formula`/`.stats` borders L1107–1208, `.manifesto` pseudo L1470, `.form-error` L1828, footer borders L1928/1960/2019)
17. `border-radius: 999px` (pill shapes) — `.nav-switch` L366-367, `.badge` L663, `.stack-tag` L1372
18. `-webkit-text-stroke: 1px` — `styles.css:1073`
19. `.faq-chevron::before { border-right/bottom: 1.5px }` — `styles.css:1573-1574`; `.check-box::after { border-left/bottom: 1.5px }` — `styles.css:1788-1789`
20. `.field textarea { min-height: 120px }` — `styles.css:1701`
21. `max-width` lockups in px: `.section-head` 760px L160; `.section-intro` 640px L205; `.hero h1` 980px L697; `.hero-sub` 640px L716; `.audience-ctas` 860px L781; `.hero--page .hero-sub` 620px L881; `.formula-note` 760px L1163; `.honesty` 860px L1253; `.stack` 1040px L1289; `.manifesto` 1080px L1443; `.manifesto-note` 560px L1510; `.faq` 820px L1521; `.form-shell` 820px L1614; `.final-cta h2` 820px L1933; `.final-cta p` 600px L1939; `.footer-brand p` 300px L1978
22. `.manifesto { grid-template-columns: 64px 1fr }` — `styles.css:1460` (fixed number column)
23. Transform offsets in px: `.nav-toggle[aria-expanded="true"] span { translateY(±6.5px) }` L417/425; `.btn .arrow:hover { translateX(4px) }` L534; `.check-box::after { translateY(-1px) }` L1790/1800
24. `width="150px important!" height=""` — invalid `img` attributes `brands.html:27`
25. `.stack-card { height: clamp(440px, 72vh, 640px) }` L1297 and `margin-bottom: clamp(18px, 3vh, 30px)` L1298; `--stack-top: 10px` / `--stack-step: 5px` L1419-1420 (clamp boundaries or fallbacks in px)

---

## 3. Layout Integrity Audit (overflow / clipping / misalignment risk)

1. **Horizontal overflow clipping** — `body { overflow-x: hidden }` combined with oversize rows in the header (items 1–2 above) clips content silently on both mobile and desktop breakpoints.
2. **Stack-word text clipping** — `.stack-card { overflow: hidden }` clips long niche words at 320px–560px (item 5 above).
3. **Logo sizing inconsistency** — invalid `width` attribute on `brands.html` and unbalanced spans on `creators.html` make the brand mark render differently across pages/viewports (items 3–4 above).
4. **Hero glow width at exactly 320px** — `width: 100vw` in the 320px media query can overflow the layout viewport on scrollbar-bearing devices before being clipped (item 12 above).
5. **Steps grid row-height imbalance** — four narrow columns at 1100px–1440px with large step numbers and wrapped descriptions create uneven cells and tight quarters for long titles (item 8 above).
6. **Formula grid column tightness** — three columns from 800px with `max-width: 26ch` descriptions wrapping heavily; minimal horizontal headroom at the lower end of the range (item 9 above).
7. **Audience CTA description edge case** — `.audience-cta .desc { max-width: 34ch }` is borderline against column width at the 720px two-column transition (item 7-adjacent).
8. **Footer brand description width** — `.footer-brand p { max-width: 300px }` exceeds the ~284px mobile container and the narrowest footer column at 760px; it wraps but is a fixed cap rather than fluid.
9. **Sticky stack top alignment dependency** — `.stack-card` sticky `top` is calculated from `--nav-h` (68px); any nav height change misaligns the stack slot relative to the header (item 13 above).
10. **Reveal content hidden without JavaScript** — `.reveal { opacity: 0; transform: translateY(26px) }` only becomes visible via the IntersectionObserver in `script.js`; with JS blocked/failed, sections stay invisible on all viewports (functional/integrity concern, not a stylesheet overflow).
11. **Fixed nav height vs. content** — `.nav { height: var(--nav-h) }` (68px) is fixed; the logo and nav-switch have no shrinkability, contributing to the overflow conditions in items 1 and 2.
