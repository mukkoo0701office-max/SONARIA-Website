# SONARIA decorative asset library (proposal)

This folder stores **reusable assets only**. No component imports or production UI changes are included. Original design system values: navy `#182B45`, gold `#B79656`, background `#FAF9F6`.

## Assets
- `dividers/gold-wave.svg` — quiet section separator
- `dividers/soundwave.svg` — music-inspired divider
- `corners/ivory-gold.svg` — corner accent
- `seasonal/spring-leaves.svg` — spring overlay
- `seasonal/winter-light.svg` — winter overlay

## Usage
Choose one subtle asset per section; load the SVG as an image or CSS background, keep opacity modest, and preserve accessibility and legibility. Respect `prefers-reduced-motion`; these assets are static. Month/day changes, walking mascot, and original raster generations have **not** been wired into production or uploaded as PNG. Confirm fidelity and usability before publishing.

## Design note
SVGs are newly authored lightweight approximations, **not copies of the previously generated PNG artwork**. Previous raster images remain local to the ChatGPT conversation until explicitly transferred.

## 2026-12-08 additions (season / weekday)
- `seasonal/autumn-amber.svg` — autumn / September–November, 960×540 viewBox, 607 UTF-8 bytes; low-opacity amber leaf motif in top-right. Decorative only; avoid over text.
- `seasonal/summer-daylight.svg` — summer / June–August, 960×540 viewBox, 503 UTF-8 bytes; diffuse diagonal daylight bands. Decorative only; avoid over text.
- `weekday/weekday-accents.css` — Monday–Sunday, 1,165 UTF-8 bytes; opt-in static gradient and thin border. Set `data-sonaria-weekday="mon"` through `"sun"` on an ancestor and add `sonaria-weekday-accent` to a noninteractive section. No JavaScript or animation required; host integration must set the day according to the desired locale/timezone. Contrast-increase preference removes the background. Do not apply to form controls or text.

These files are proposals in the asset branch only. No live site integration or deployment. SVG dimensions are scalable; use CSS sizing and opacity as needed. Keep overlays outside the text foreground and check actual page contrast before release.

## 2026-12-08 monthly set (January–March)
- `monthly/january-frost.svg` — January, 960×540 viewBox, 574 UTF-8 bytes. Fine winter frost geometry at upper-left and lower-right; decorative only, no motion. Avoid placing over body text.
- `monthly/february-soft-halo.svg` — February, 960×540 viewBox, 535 UTF-8 bytes. Restrained warm halo at upper-right, distinct from the all-season winter-light overlay. Use as one background layer at low opacity.
- `monthly/march-bud-trace.svg` — March, 960×540 viewBox, 673 UTF-8 bytes. Sparse early-spring bud linework at opposite corners, visually distinct from the fuller spring-leaves overlay. Keep away from important controls and text.

All three are standalone scalable static SVGs (no scripts, external assets, animations or fonts). Suggested usage: `<img src="..." alt="" aria-hidden="true">` positioned behind content with `pointer-events:none`. Use only one monthly overlay at a time, and verify mobile crop and text contrast. Month selection and live integration are intentionally not included.

## 2026-12-08 monthly set (April–June)
- `monthly/april-petal-trace.svg` — April, 960×540 viewBox, 534 ASCII bytes. Sparse blush petal traces in opposite corners, distinct from March's budding branches. Decorative only; keep away from headings.
- `monthly/may-green-light.svg` — May, 960×540 viewBox, 501 ASCII bytes. Two restrained sage radial washes and faint contours. Use at most one overlay on an off-white surface.
- `monthly/june-rain-glass.svg` — June, 960×540 viewBox, 499 ASCII bytes. Static misted-glass wash and six fine rain strokes; no animated raindrops. Ensure legibility on mobile.

All three are standalone static SVGs with no scripts, external assets, fonts, or animation. Intended as optional background accents behind content; use `alt=""`, `aria-hidden="true"`, `pointer-events:none`, and test contrast/cropping. No production wiring or main-branch changes.

## 2026-12-08 monthly set (July–September)
- `monthly/july-clear-breeze.svg` — July / transparent sky-blue breeze strokes, low contrast; 960×540 viewBox; 478 UTF-8 bytes. Decorative background only; avoid text/controls.
- `monthly/august-sunshade.svg` — August / shaded late-summer diagonal sunlight, no animation; 960×540 viewBox; 487 UTF-8 bytes. Decorative background only; avoid text/controls.
- `monthly/september-harvest-lines.svg` — September / early-autumn fine grain-like lines, separate from autumn-amber; 960×540 viewBox; 600 UTF-8 bytes. Decorative background only; avoid text/controls.

Static, responsive SVGs; no scripts, fonts, external dependencies, instruments, or motion. Use one at a time behind content with `alt=""`, `aria-hidden="true"`, `pointer-events:none`; check contrast and mobile crop. Not imported into production. July's blue breeze, August's diagonal shade, and September's sparse harvest lines are distinct from existing June rain, summer daylight and autumn amber overlays.

## 2026-12-08 monthly set (October–December)
- `monthly/october-copper-arc.svg` — October; 960×540 viewBox, 585 UTF-8 bytes. Warm copper/gold upper-right arc, distinct from September's harvest lines and the generic autumn leaves. Keep behind content.
- `monthly/november-slate-haze.svg` — November; 960×540 viewBox, 577 UTF-8 bytes. Restrained navy/slate lower-left haze with sparse lines, distinct from October's warm arc. Do not reduce body-text contrast.
- `monthly/december-starlight-dots.svg` — December; 960×540 viewBox, 621 UTF-8 bytes. Sparse gold dots and tiny cross-shaped highlights, without animated particles; avoid covering controls.

All three are scalable static SVGs with no scripts, external assets, fonts, animations, instruments, or bows. Suggested implementation: a single decorative image with `alt=""`, `aria-hidden="true"`, and `pointer-events:none` behind readable content. Test 320px mobile cropping and foreground contrast before use. These are only saved in the asset branch; no live imports, main merge, or deployment. The January–December monthly set is now complete, but no automatic switching is implemented.
