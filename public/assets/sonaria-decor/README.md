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
