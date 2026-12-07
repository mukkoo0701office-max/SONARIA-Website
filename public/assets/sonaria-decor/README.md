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
