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

## 2026-12-08 weekday overlay set (Monday–Wednesday)

- `weekday/monday-quiet-lines.svg` — Monday / quiet navy parallel phrase lines and two gold accents; 960×540 viewBox; 460 UTF-8 bytes. For a calm start of week, behind a hero or section background.
- `weekday/tuesday-warm-arc.svg` — Tuesday / pale-gold corner radial wash and two arcs; 960×540 viewBox; 525 UTF-8 bytes. Use as a gentle warm accent, not over text.
- `weekday/wednesday-water-ripple.svg` — Wednesday / still-water concentric ripple traces in muted sage and small gold accent; 960×540 viewBox; 452 UTF-8 bytes. Suitable for calm middle-of-week decoration.

All are standalone static SVGs with no scripts, fonts, external requests, animations, instruments, or bows. The designs are separate from the existing `weekday/weekday-accents.css` tint layer and do not repeat the monthly seasonal compositions. Load **one** weekday overlay only as an optional background image; suggested HTML is `<img src="..." alt="" aria-hidden="true">` with CSS `pointer-events:none`. Check readability, mobile crop at 320px, and color contrast before release. The weekday selection logic and live integration are intentionally not included. Thursday–Sunday individual SVG overlays remain to be created.

## 2026-12-08 weekday overlay set (Thursday–Saturday)

- `weekday/thursday-steady-grid.svg` — Thursday / fine navy geometric grid at upper-right, gold curved accent and lower-left stroke; 960×540 viewBox; 482 UTF-8 bytes. Intended for quiet, structured section backgrounds.
- `weekday/friday-soft-ribbon.svg` — Friday / two gently flowing parallel ribbons in muted gold and navy; 960×540 viewBox; 461 UTF-8 bytes. Different from Monday's short phrase lines and Tuesday's corner arcs.
- `weekday/saturday-light-arc.svg` — Saturday / spacious lower-left daylight wash and two soft arcs; 960×540 viewBox; 563 UTF-8 bytes. Keep distinct from the monthly August sunlight asset.

All are static scalable SVGs, without scripts, external fonts, animation, instruments or bows. Use only one weekday overlay at a time, behind content, with `alt=""`, `aria-hidden="true"`, and `pointer-events:none`; test contrast and 320px mobile cropping. They are proposals in the asset branch, not integrated into the live site. Sunday remains to be created.

## 2026-12-08 Sunday and seasonal edge additions

- `weekday/sunday-quiet-horizon.svg` — Sunday; 960×540 viewBox, 725 ASCII bytes. Quiet low-contrast horizon near bottom, distinct from Saturday's daylight arc. The seven individual weekday SVGs (Monday–Sunday) are now complete.
- `seasonal/season-edge-accents.css` — spring (March–May), summer (June–August), autumn (September–November), winter (December–February); 1,178 ASCII bytes. Optional opt-in class `sonaria-season-edge` with ancestor `data-sonaria-season="spring|summer|autumn|winter"`. Static radial edge washes; no animation. Month-to-season selection is not implemented.

These are decorative, not semantic indicators. Keep out of text and controls; avoid stacking overlays. The CSS uses a negative stacking layer inside an isolated container: verify visibility and layering against actual layouts before adoption. For SVG images use `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Check 320px mobile crop and foreground contrast. No production imports, main merge, or live deployment.

## 2026-12-08 seasonal variations (spring, summer, autumn)

- `seasonal/early-spring-window.svg` — March–April; 960×540 viewBox, 741 ASCII bytes. Quiet window-frame geometry and small leaf silhouettes, suitable for a sparse upper-right background. Different from the March bud and April petal overlays.
- `seasonal/midsummer-shadow-bars.svg` — July–August; 960×540 viewBox, 616 ASCII bytes. Three static diagonal architectural shadow bands; distinct from July breeze and August sunlight washes. Do not overlay text or interactive controls.
- `seasonal/late-autumn-paper-grain.svg` — October–November; 960×540 viewBox, 505 ASCII bytes. Sparse lower-left paper-grain lines and small angular shapes, not another copper arc or leaf cluster.

All are static SVGs, no script, animation, external asset, instrument or bow. For decoration use an empty alt attribute and `aria-hidden="true"`, set `pointer-events:none`, position behind content, and use **one overlay at a time**. Verify 320px crop and actual text contrast before production use. These additions are stored only on the asset branch; they are not loaded by the website and have not been merged to main.

## 2026-12-08 winter variations (December–February)

- `seasonal/early-winter-quiet-arches.svg` — December–January, 960×540 viewBox, 554 UTF-8 bytes. Three fine navy architectural arches in the upper-right with subtle gold baseline strokes in the lower-left. Suitable for restrained winter hero backgrounds; not a substitute for the existing December starlight overlay.
- `seasonal/deep-winter-stillness.svg` — January–February, 960×540 viewBox, 560 UTF-8 bytes. Soft navy lower-left winter haze and two still horizontal contours with one tiny gold geometric snowflake at upper-right. Distinct from January's frost geometry and February's warm halo.

Both are static, scalable, decorative-only SVGs with no scripts, external assets, fonts, animation, string instruments, or bows. Use at most one overlay per section behind content; provide `alt=""`, `aria-hidden="true"` and `pointer-events:none`. Verify text contrast and cropping at 320px before adoption. These are proposals on the asset branch only; no production import, main merge, or deployment.

## 2026-12-08 transitional seasonal overlays (late spring / early autumn)

- `seasonal/late-spring-canopy.svg` — May–June; 960×540 viewBox; 688 UTF-8 bytes. Sparse upper-right canopy silhouette, fine navy branches and muted gold leaf accents. Different from spring-leaves and early-spring-window; intended for spacious background areas, not headings.
- `seasonal/early-autumn-terrace.svg` — September–October; 960×540 viewBox; 517 UTF-8 bytes. Quiet lower-left terrace geometry and restrained gold contour, distinct from harvest lines, copper arc, and paper grain.

Both are scalable static SVGs with no scripts, external references, fonts, animation, string instruments, or bows. Use a single decorative overlay per section, with `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Test mobile crop at 320px and actual text/control contrast before release. No production imports, main merge, or deployment.


## 2026-12-08 seasonal transitions (early / late summer)

- `seasonal/early-summer-hydrangea-geometry.svg` — June–July; 960×540 viewBox. Three sparse geometric flower clusters in the upper-right and a quiet lower baseline. A seasonal floral geometry, not a duplicate of the June rain or July breeze assets.
- `seasonal/late-summer-evening-steps.svg` — August–September; 960×540 viewBox. Low-contrast architectural steps at the lower-left and a muted evening disk at the upper-right, distinct from August sunshade and September harvest lines.

Both are static, scalable SVG backgrounds using approved navy `#182B45` and gold `#B79656`, with transparent backgrounds, no scripts, animation, external dependencies, string instruments or bows. Display only one decorative overlay per section, behind content; use `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Check 320px mobile cropping, contrast and visual hierarchy before adoption. No production imports, main merge or deployment.

## 2026-12-08 additional seasonal geometry (spring / autumn)

- `seasonal/spring-soft-terrace-plan.svg` — March–May; 960×540 viewBox. Thin upper-right stepped architectural plan lines, three restrained gold points, and sparse lower-left rules. Unlike existing spring leaves, buds, petals, canopy and window motifs, this is a non-botanical architectural accent.
- `seasonal/autumn-ginkgo-fan.svg` — September–November; 960×540 viewBox. A single abstract ginkgo fan outline at upper-right with a short stem and faint lower-left baseline. Distinct from existing autumn copper arc, paper grain, terrace and harvest lines.

Both are transparent, responsive, static SVG files using approved navy `#182B45` and gold `#B79656`; no JavaScript, external resources, fonts, motion, instruments or bows. These are decorative only, not labels for a month or season. Place **one** overlay behind content, with `alt=""`, `aria-hidden="true"` and `pointer-events:none`; verify contrast, 320px mobile crop and any clipping before adoption. Do not place over form fields or text. No production imports, deployment, existing-page changes or main merge.


## 2026-12-08 additional quiet seasonal overlays (winter / autumn)

- `seasonal/winter-folded-paper.svg` — December–February; 960×540 viewBox. Two transparent folded-paper corner geometries in navy and gold, without frost, stars, haze or architectural arches. Use for spacious winter section backgrounds, not as a semantic winter indicator.
- `seasonal/autumn-reed-silhouette.svg` — September–November; 960×540 viewBox. Three sparse reed stems at the right edge and a faint left baseline, distinct from ginkgo, harvest, leaf, copper and terrace motifs. Keep the right-side foreground clear.

Both are standalone static SVGs with no scripts, external references, fonts, motion, string instruments or bows. Use one decorative overlay per section, behind readable content; set `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Check 320px mobile cropping and text/control contrast. No production import, main merge, or deployment.

## 2026-12-08 seasonal additions (spring seed / summer tidal lines)

- `seasonal/spring-floating-seed.svg` — March–May; 960×540 viewBox, scalable transparent SVG. Three airy seed-like line clusters at the upper-right and a faint lower-left contour. Unlike existing buds, petals, leaves and architectural spring assets, this motif suggests drifting seeds without animation.
- `seasonal/summer-tidal-contours.svg` — June–August; 960×540 viewBox, scalable transparent SVG. Three restrained tidal contours along the lower edge, with small gold horizon marks in the upper-right. Distinct from existing rain, daylight, shadow, hydrangea and evening-step compositions.

Both are decorative-only static SVGs using approved navy `#182B45` and gold `#B79656`; no JavaScript, external resources, animation, instruments or bows. Apply only one overlay behind content, with `alt=""`, `aria-hidden="true"` and `pointer-events:none`. Keep foreground text and controls unobstructed; inspect 320px mobile cropping and contrast before adoption. No production imports, main merge, or deployment.

## 2026-12-08 additional seasonal textures (summer / winter)

- `seasonal/summer-linen-weave.svg` — June–August; 960×540 transparent viewBox. A quiet upper-right linen-like orthogonal weave, with a single muted gold rule and a short lower-left line. Unlike summer tidal contours, daylight, breeze or shadows, this is a stationary textile-inspired grid.
- `seasonal/winter-quiet-compass.svg` — December–February; 960×540 transparent viewBox. Small fine-lined compass geometry in the upper-right and minimal lower-left rules; not a frost, star, arch or folded-paper motif. It is purely decorative, not a navigation control.

Both are static SVGs, no scripts, animation, external resources, fonts, string instruments or bows. Palette: approved navy `#182B45` and restrained gold `#B79656`. Use one overlay behind content at a time, `alt=""`, `aria-hidden="true"`, `pointer-events:none`; test mobile 320px cropping and contrast. No main merge, production import, or deployment.

## 2026-12-08 seasonal micro-accents (spring dew / autumn chevrons)

- `seasonal/spring-dew-beads.svg` — March–May, 960×540 transparent viewBox; small dew rings along fine upper-right curved lines and two quiet lower-left rules. Intended for airy spring background margins; unlike existing floating seeds, leaves and buds, it uses simple dew droplets.
- `seasonal/autumn-migrating-chevrons.svg` — September–November, 960×540 transparent viewBox; sparse, abstract V-shaped migrating marks in the upper-right and subtle lower-left rules. Distinct from reeds, ginkgo, harvest and architectural autumn motifs.

Both are static responsive SVGs using approved navy `#182B45` and gold `#B79656`, without scripts, external references, fonts, animation, string instruments or bows. Use one overlay per section, behind foreground content, with `alt=""`, `aria-hidden="true"`, `pointer-events:none`. Keep away from text and controls; verify contrast and cropping at 320px. They do not convey semantic dates. No production import, main merge or deployment.

## 2026-12-08 seasonal margin studies (winter facets / spring book)

- `seasonal/winter-ice-facets.svg` — December–February; 960×540 transparent viewBox; 415 ASCII bytes. Sparse angular ice-like facets in the upper-right and lower-left, distinct from frost, haze, compass and folded-paper assets. Decorative only, not a weather indicator.
- `seasonal/spring-open-book-margin.svg` — March–May; 960×540 transparent viewBox; 471 ASCII bytes. Open-book-inspired fine page contours in the upper-right and two lower-left margin rules. Distinct from botanical and architectural spring overlays; **not** an interactive reading/download icon.

Both are scalable static SVGs with approved navy `#182B45` and restrained gold `#B79656`. No scripts, fonts, external assets, animation, string instruments or bows. Display at most one overlay behind content with `alt=""`, `aria-hidden="true"` and `pointer-events:none`; check 320px mobile cropping, readability and actual foreground contrast before use. These are proposals only: no site import, existing screen changes, main merge or deployment.

## 2026-12-08 additional seasonal studies (summer ceramic / winter pine)

- `seasonal/summer-ceramic-inlay.svg` — June–August; 960×540 transparent viewBox; subtle upper-right ceramic tile inset, crossed center lines and an oval gold inlay, with minimal lower-left rules. Unlike existing summer linen weave, tidal contours, sunshade and breeze assets, this uses a single framed ornamental tile.
- `seasonal/winter-pine-silence.svg` — December–February; 960×540 transparent viewBox; sparse evergreen needle silhouette entering from the upper-right, with two faint lower-left rules. Unlike existing winter frost, folded paper, compass, arches and ice facets, this is a quiet botanical margin accent.

Both are standalone scalable static SVGs using approved navy `#182B45` and gold `#B79656`; no scripts, animation, external requests, fonts, string instruments or bows. Decorative only: use one per section behind content with `alt=""`, `aria-hidden="true"` and `pointer-events:none`. Test 320px mobile cropping and foreground contrast; avoid overlays on text and controls. No site imports, main merge, existing-page edits or deployment.

## 2026-12-08 seasonal margin additions (autumn rain / summer shell)

- `seasonal/autumn-rain-window.svg` — September–November; transparent 960×540 viewBox; 458 ASCII bytes. Sparse upper-right window mullions and isolated rain traces, with one short gold lower-left rule. Unlike autumn reeds, ginkgo, harvest or migrating marks, this depicts a still rainy window.
- `seasonal/summer-shell-spiral.svg` — June–August; transparent 960×540 viewBox; 502 ASCII bytes. Small upper-right seashell-inspired spiral and understated lower-left rule, distinct from tidal contours, linen weave and ceramic inlay. Decorative motif, not a shell icon or navigation control.

Both are scalable static SVGs using approved navy `#182B45` and restrained gold `#B79656`; no script, fonts, external resources, animation, string instruments or bows. Use at most one overlay behind content with `alt=""`, `aria-hidden="true"` and `pointer-events:none`; check mobile cropping at 320px and foreground contrast. Neither is a semantic month/weather indicator. No production imports, main merge, existing-page changes or deployment.

## 2026-12-08 seasonal additions (cicada wing / persimmon)
- `seasonal/summer-cicada-wing-geometry.svg` — June–August; abstract cicada-wing veins in the upper-right, away from text; 960×540 viewBox; 429 ASCII bytes. Decorative background only.
- `seasonal/autumn-persimmon-orbit.svg` — October–November; small persimmon-inspired circular outline in the lower-left; 960×540 viewBox; 463 ASCII bytes. Decorative background only.

Both are static scalable SVGs without scripts, external assets, animation, instruments, or bows. Use one optional background overlay per section, behind foreground content; for decorative `<img>` use `alt=""` and `aria-hidden="true"`, plus `pointer-events:none`. Test cropping at 320px and foreground contrast. These are proposals only: no production imports, site changes, or main merge.

## 2026-12-08 quiet seasonal studies (moon reflection / wool stitch)

- `seasonal/autumn-moon-reflection.svg` — September–November; 960×540 transparent viewBox; 429 ASCII bytes. A fine gold autumn moon at upper-right with three muted navy horizontal reflection lines and tiny lower-left rules. Distinct from the existing ginkgo, reeds, rain-window and persimmon motifs. Use in spacious background margins, not as a weather or lunar-phase indicator.
- `seasonal/winter-wool-stitch.svg` — December–February; 960×540 transparent viewBox; 416 ASCII bytes. Two short rows of interlocking wool-stitch chevrons at upper-right and sparse gold edge rules. Different from winter pine, frost, compass, ice facets and folded paper; this is a textile stitch motif rather than the summer linen grid.

Both are standalone static SVGs using approved navy `#182B45` and gold `#B79656`; no scripts, fonts, external resources, animation, instruments or bows. Decorative-only: use one overlay per section, behind readable content, with `alt=""`, `aria-hidden="true"` and `pointer-events:none`. Test 320px mobile crop and text/control contrast; do not overlay form controls or use as semantic season indicators. These files are asset-branch proposals only: no production import, main merge, deployment or existing-screen changes.


## 2026-12-09 seasonal details (bamboo / acorn)

- `seasonal/summer-bamboo-nodes.svg` — June–August; 960×540 transparent SVG (471 ASCII bytes). Sparse bamboo stalk joints at the upper-right, with restrained gold lower-left rules. Unlike linen weave, cicada veins, tidal lines or ceramic inlay, this is a vertical botanical rhythm.
- `seasonal/autumn-acorn-cup.svg` — September–November; 960×540 transparent SVG (543 ASCII bytes). Single acorn-and-cup line drawing at the upper-right, with small gold margin rules. Distinct from persimmon, ginkgo, reeds, moon and harvest accents.

Both are static, scalable, decorative-only SVGs in approved navy `#182B45` and gold `#B79656`, with no scripts, animation, external resources, instruments or bows. Use at most one overlay per section behind content, with `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Check 320px mobile cropping and foreground text/control contrast; never use these as semantic month or weather indicators. Stored only in the asset branch; no main merge, production import or deployment.

## 2026-12-09 seasonal accents (winter camellia / spring garden path)

- `seasonal/winter-camellia-outline.svg` — December–February; transparent 960×540 viewBox. A restrained upper-right camellia outline and small lower-left rules; distinct from existing pine, frost, wool, compass and ice motifs.
- `seasonal/spring-garden-path.svg` — March–May; transparent 960×540 viewBox. Four irregular stepping-stone contours at right, with small gold grass marks; distinct from existing flowers, seeds, buds, books and terrace lines.

Both are static, responsive SVG backgrounds in approved navy `#182B45` and gold `#B79656`, with no scripts, external assets, animation, instruments or bows. Decorative only; use a single overlay per section behind text, `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Verify 320px mobile cropping and foreground contrast; never use as semantic date indicators. These are asset-branch proposals only: no production import, main merge or deployment.


## 2026-12-09 quiet seasonal margins (spring wing / winter lantern)

- `seasonal/spring-swallowtail-breeze.svg` — March–May; transparent 960×540 viewBox, 528 ASCII bytes. Sparse upper-right swallowtail-wing geometry with small lower-left baseline, unlike the existing seed, dew, bud, garden path and camellia motifs. Decorative only; not a species identifier.
- `seasonal/winter-lantern-window.svg` — December–February; transparent 960×540 viewBox, 507 ASCII bytes. A small geometric window with lantern-like inner silhouette and muted lower-left rules, distinct from frost, pine, wool, camellia, compass and folded paper. Not a functional window or lighting control.

Both are static scalable SVGs using approved navy `#182B45` and gold `#B79656`; no scripts, external references, fonts, animation, string instruments or bows. Use only one background overlay per section behind foreground content, with `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Check 320px mobile cropping and text/control contrast; do not place over form fields or convey semantic month or weather information. These remain asset-branch proposals only; no production import, main merge or deployment.

## 2026-12-09 restrained seasonal silhouettes (spring kite / autumn fan)

- `seasonal/spring-paper-kite.svg` — March–May; transparent 960×540 viewBox, 485 UTF-8 bytes. Small upper-right paper kite with a short ribbon tail and faint lower-left rules; distinct from existing spring flowers, seeds, garden paths and wing motifs.
- `seasonal/autumn-folding-fan.svg` — September–November; transparent 960×540 viewBox, 477 UTF-8 bytes. Quiet upper-right folding fan linework with gold edge and faint lower-left rules; distinct from ginkgo, persimmon, acorn, reeds and moon motifs.

Both are responsive static SVGs using approved navy `#182B45` and gold `#B79656`, with no scripts, fonts, external resources, animation, string instruments or bows. Decorative only: use at most one overlay per section behind content, with `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Check 320px mobile cropping and foreground contrast before use. Not a semantic seasonal indicator. Stored only in the asset branch; no production imports, main merge, site changes or deployment.

## 2026-12-09 quiet seasonal architectural overlays

- `seasonal/summer-bamboo-shade.svg` — June–August; transparent 960×540 SVG. Sparse bamboo-blind shade lines at the far right with small gold ties; distinct from summer daylight, breeze, tidal contours and shadow bars.
- `seasonal/winter-silent-columns.svg` — December–February; transparent 960×540 SVG. Three restrained lower-left architectural uprights and a short upper-right gold rule; distinct from winter arches, paper folds, frost and haze.

Both are standalone static scalable SVGs using approved navy `#182B45` and gold `#B79656`. No scripts, animation, fonts, external resources, instruments or bows. Use one decorative overlay per section, behind readable content, with `alt=""`, `aria-hidden="true"` and `pointer-events:none`. Verify 320px mobile cropping and foreground contrast before use. No production imports, main merge or deployment.


## 2026-12-09 seasonal details (spring iris / summer water glints)

- `seasonal/spring-iris-blade.svg` — March–May; transparent 960×540 viewBox, 533 ASCII bytes. Sparse iris-like blade contours at the upper-right and two tiny lower-left margin rules. Distinct from existing spring seed, dew, petal, garden path, and kite motifs.
- `seasonal/summer-water-glints.svg` — June–August; transparent 960×540 viewBox, 466 ASCII bytes. Three fine broken water-surface glint lines at the upper-right with two tiny gold highlights; unlike existing tidal contours, linen, shade, ceramic, or shell motifs.

Both use the approved navy `#182B45` and gold `#B79656` as low-opacity decorative strokes. Static, responsive SVGs; no scripts, animation, fonts, external assets, string instruments, or bows. Intended as a single optional background overlay behind content, never as semantic month/weather indicators. Use `alt=""`, `aria-hidden="true"`, and `pointer-events:none`; avoid text and controls, and verify cropping and legibility at 320px. Assets are stored on this branch only, without production imports, main merge, or deployment.


## 2026-12-09 quiet seasonal contours (spring fern / winter snowbank)

- `seasonal/spring-fern-scroll.svg` — March–May; 960×540 transparent viewBox; 429 ASCII bytes. A single fine curled fern frond at upper-right and small lower-left rules; different from the existing iris, dew, garden path, seeds and leaves.
- `seasonal/winter-snowbank-contour.svg` — December–February; 960×540 transparent viewBox; 413 ASCII bytes. Three static snowbank-like contour lines at upper-right and faint lower-left rules, unlike the existing frost facets, wool stitches, pine, camellia and architectural columns.

Both are standalone responsive SVGs using approved navy `#182B45` and gold `#B79656`, with no scripts, fonts, animation, external references, string instruments or bows. They are purely decorative and do not communicate actual weather or dates. Place at most one overlay per section behind readable content, with `alt=""`, `aria-hidden="true"` and `pointer-events:none`. Test cropping at 320px and foreground contrast; avoid placing over text or controls. These files remain on the asset branch only: no production imports, main merge, or deployment.


## 2026-12-09 seasonal edge details (chestnut burr / icicle eaves)

- `seasonal/autumn-chestnut-burr.svg` — September–November; transparent 960×540 viewBox, 594 ASCII bytes. A small upper-right chestnut husk with sparse spines and quiet gold margin rules. Distinct from acorn, persimmon, harvest lines, ginkgo, and autumn fan.
- `seasonal/winter-icicle-eaves.svg` — December–February; transparent 960×540 viewBox, 429 ASCII bytes. A thin upper-right eave with five irregular static icicles and quiet gold lower-left rules. Distinct from snowbank contours, frost geometry, winter columns, lantern window and paper folds.

Both use approved navy `#182B45` and restrained gold `#B79656`; static scalable SVGs without scripts, external resources, fonts, animations, string instruments, or bows. Decorative only: place one overlay per section behind readable content, use `alt=""`, `aria-hidden="true"` and `pointer-events:none`. Check 320px mobile crop and text/control contrast. Neither communicates actual weather, date or season semantically. Asset-branch proposals only; no production import, main merge, existing-screen edit or deployment.

## 2026-12-09 seasonal accents (terraced fields / bare branch)

- `seasonal/autumn-terraced-fields.svg` — September–November; transparent 960×540 SVG. Four quiet contour terraces in the upper-right, with tiny gold marks and lower-left rules. Distinct from harvest lines, reeds, fans and autumn fruit; intended as a background accent, not a geographic depiction.
- `seasonal/winter-bare-branch.svg` — December–February; transparent 960×540 SVG. Sparse leafless branch geometry in the upper-right with faint gold margin strokes. Distinct from pine, icicles, snowbank, frost and architectural motifs.

Both are static, scalable, decorative-only SVGs using approved navy `#182B45` and gold `#B79656`. No scripts, external assets, animation, fonts, instruments or bows. Use at most one overlay per section behind readable content; for `<img>` use `alt=""` and `aria-hidden="true"`, and set `pointer-events:none` on its wrapper. Test 320px mobile cropping and foreground contrast; do not overlay controls or imply real weather. No production import, main merge, screen changes or deployment.


## 2026-12-09 seasonal margin studies (summer cloud / autumn seed pod)

- `seasonal/summer-cloud-shadow.svg` — June–August; 960×540 transparent viewBox, 467 ASCII bytes. Small upper-right outlined summer cloud and a restrained under-shadow stroke; distinct from water glints, bamboo shade, breeze and sunlight overlays. For quiet section margins only, not a live weather symbol.
- `seasonal/autumn-seed-pod.svg` — September–November; 960×540 transparent viewBox, 533 ASCII bytes. A fine branching seed-pod silhouette at upper-right with a single gold seed and understated lower-left rules; distinct from acorn, chestnut, fan, terraces and bare winter branches.

Both are static, responsive, decorative-only SVGs using approved navy `#182B45` and gold `#B79656`; no scripts, fonts, animation, external resources, string instruments or bows. Use no more than one overlay per section behind foreground content. For an image use `alt=""` and `aria-hidden="true"`; keep the wrapper `pointer-events:none`. Test 320px mobile crop and actual text/control contrast; never present these as semantic month/weather indicators. Stored on the asset branch only: no production import, main merge, existing-screen edits or deployment.


## 2026-12-09 quiet seasonal margins (summer awning / winter plum)

- `seasonal/summer-awning-scallops.svg` — June–August; 960×540 transparent viewBox, 464 ASCII bytes. Upper-right scalloped summer awning edge with sparse gold trim and lower-left margin rules. Distinct from bamboo shade, sunlight bands, shell and ceramic motifs.
- `seasonal/winter-plum-branch.svg` — December–February; 960×540 transparent viewBox, 588 ASCII bytes. Small upper-right plum branch with two restrained five-petal blossom outlines and subtle lower-left rules. Distinct from winter camellia, pine, snowbank and bare-branch motifs.

Both are scalable static SVGs using approved navy `#182B45` and restrained gold `#B79656`. No scripts, fonts, external assets, animation, string instruments or bows. Use at most one decorative overlay per section behind readable foreground content, with `alt=""`, `aria-hidden="true"` and `pointer-events:none`. Test 320px mobile cropping and text/control contrast; do not treat these as semantic dates or weather indicators. Asset-branch proposals only: no production imports, main merge, existing-screen edits or deployment.


## 2026-12-09 seasonal studies (spring tulip vase / summer paper fan)

- `seasonal/spring-tulip-vase.svg` — March–May; 960×540 transparent viewBox; 552 ASCII bytes. Small upper-right tulip bloom in a simple vase with restrained gold edge lines. Distinct from existing spring iris, fern, dew, garden path, kite, and petal studies.
- `seasonal/summer-paper-fan.svg` — June–August; 960×540 transparent viewBox; 492 ASCII bytes. Upper-right open hand-fan with fine radial ribs and a short handle, distinct from summer awning, bamboo shade, shell, water glints, and linen motifs.

Both are standalone static responsive SVGs in approved navy `#182B45` and gold `#B79656`. No scripts, animation, external assets, fonts, string instruments or bows. Intended as optional decoration only: place at most one overlay behind content; use `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Keep away from text and controls; verify 320px mobile cropping and actual foreground contrast before use. Not a semantic month/weather indicator. Saved only to the asset branch, without production imports, main merge, existing-page edits or deployment.

## 2026-12-09 seasonal studies (spring stone bridge / winter tea steam)

- `seasonal/spring-stone-bridge.svg` — March–May; 960×540 transparent SVG, 449 ASCII bytes. Restrained upper-right stone footbridge silhouette and two quiet water contours, with minimal lower-left gold rules. Distinct from spring garden paths, architectural terraces, buds and flowers.
- `seasonal/winter-tea-steam.svg` — December–February; 960×540 transparent SVG, 464 ASCII bytes. Small upper-right teacup outline with two static steam curves and understated gold rules, unlike winter frost, icicles, bare branches, wool and lanterns.

Both are static, scalable, decorative-only SVGs using approved navy `#182B45` and gold `#B79656`. No scripts, fonts, external references, animation, string instruments or bows. Use at most one overlay per section behind readable content, with `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Check 320px mobile cropping, foreground contrast, and whether imagery is culturally appropriate; neither implies live weather or date. These are proposals on the asset branch only, not imported into production or merged to main.


## 2026-12-09 seasonal margins (spring butterfly / summer citrus)

- `seasonal/spring-butterfly-outline.svg` — March–May; a restrained butterfly wing outline in the upper-right, distinct from the existing spring flowers, seeds, fern and stone bridge; transparent 960×540 viewBox, 500 ASCII bytes.
- `seasonal/summer-citrus-segment.svg` — June–August; a quiet citrus wedge outline in the upper-right, distinct from existing summer fan, shell, water and awning; transparent 960×540 viewBox, 473 ASCII bytes.

Both are static, scalable decorative SVGs using approved navy `#182B45` and gold `#B79656`; no scripts, fonts, external assets, animation, string instruments or bows. Use one overlay per section behind content with `alt=""`, `aria-hidden="true"` and `pointer-events:none`. Test 320px mobile cropping and text/control contrast; these do not communicate actual weather or dates. Asset branch only: no production imports, main merge or deployment.


## 2026-12-09 seasonal geometry (summer parasol / autumn basket)

- `seasonal/summer-parasol-plan.svg` — June–August; transparent 960×540 viewBox. Sparse upper-right overhead parasol rib geometry and a faint gold edge, distinct from the existing paper fan, awning and bamboo shade. Decorative only, not an umbrella control.
- `seasonal/autumn-woven-basket.svg` — September–November; transparent 960×540 viewBox. Small upper-right woven-basket silhouette with subtle navy cross-lines and gold rim, distinct from existing seed pods, terraces, reeds and fruit motifs.

Both are static, scalable SVGs using approved navy `#182B45` and gold `#B79656`; no scripts, animation, fonts, external assets, string instruments or bows. Use at most one background overlay per section with `alt=""`, `aria-hidden="true"` and `pointer-events:none` on the decorative layer. Keep away from text and interactive controls, verify contrast and cropping at 320px, and avoid treating either as a semantic date or weather indicator. Stored on the asset branch only; no production imports, main merge, or deployment.

## 2026-12-09 ceramic seasonal margin accents

- `seasonal/spring-ceramic-planter.svg` — March–May; transparent 960×540 viewBox, 575 UTF-8 bytes. Small upper-right ceramic planter with restrained sprouting leaves and short lower-left gold rules; unlike the existing spring tulip vase, fern, seed and garden motifs, the focus is a simple potted sprout.
- `seasonal/autumn-ceramic-pitcher.svg` — September–November; transparent 960×540 viewBox, 554 UTF-8 bytes. Small upper-right ceramic pitcher with a handle and two restrained dried-leaf marks, plus lower-left gold rules; distinct from autumn woven basket, seed pod, chestnut and terraces.

Both are static scalable decorative SVGs using approved navy `#182B45` and gold `#B79656`, with no scripts, external fonts/assets, animation, string instruments or bows. Intended for quiet background margins only, one overlay per section. For `<img>`, set `alt=""` and `aria-hidden="true"`; keep the layer `pointer-events:none`. Check 320px mobile cropping and foreground text/control contrast; do not treat either as a semantic date or weather indicator. Saved only to the asset branch, with no production import, main merge, existing-screen change or deployment.


## 2026-12-09 quiet seasonal margins (summer sail / winter mittens)

- `seasonal/summer-sail-silhouette.svg` — June–August; 960×540 transparent viewBox; 486 ASCII bytes. A restrained two-sail boat silhouette and short water ripples at the upper-right, with tiny lower-left gold margin rules. Distinct from parasol, shell, awning and tidal-line motifs. Decorative only, not a marine condition indicator.
- `seasonal/winter-knitted-mittens.svg` — December–February; 960×540 transparent viewBox; 660 ASCII bytes. A pair of small outlined knitted mittens with subtle cuffs and one gold connecting line at the upper-right, plus lower-left margin rules. Distinct from wool-stitch texture, tea steam, snowbank and frost assets. Decorative only, not a temperature indicator.

Both are static, scalable SVGs with approved navy `#182B45` and gold `#B79656`, no scripts, external assets, fonts, animation, string instruments or bows. Display no more than one optional overlay per section behind foreground content. Use `alt=""`, `aria-hidden="true"`, and `pointer-events:none` on the decorative layer; test 320px mobile crop and foreground contrast. Do not place over text or controls. Stored on the asset branch only; no production imports, main merge, or deployment.


## 2026-12-09 seasonal margin studies (spring watering can / autumn maple samaras)

- `seasonal/spring-watering-can.svg` — March–May; transparent 960×540 viewBox, 551 ASCII bytes. Small upper-right watering can outline with a few stationary droplets and two subtle lower-left gold rules. Unlike existing spring planters, tulip vase and fern, this depicts the gardening tool rather than the plant.
- `seasonal/autumn-maple-samaras.svg` — September–November; transparent 960×540 viewBox, 591 ASCII bytes. Upper-right pair of winged maple seeds with minimal gold margin rules, distinct from autumn seed pods, ginkgo, reeds and fruit motifs.

Both are static, scalable SVGs using approved navy `#182B45` and gold `#B79656`; no scripts, external references, fonts, animation, string instruments or bows. Decorative only: use at most one overlay per section behind foreground content, with `alt=""`, `aria-hidden="true"` and `pointer-events:none` on its layer. Verify cropping at 320px and text/control contrast before production use; these are not semantic indicators of season or actual weather. Asset branch only: no production imports, main merge, existing-screen changes or deployment.


## 2026-12-09 seasonal margins (summer pebbles / winter ridge)

- `seasonal/summer-pebble-balance.svg` — June–August; 960×540 transparent viewBox, 603 ASCII bytes. Three small balanced pebble outlines at upper-right and restrained lower-left gold rules; distinct from tidal contours, shell, citrus and sailboat motifs. Decorative only, not a beach or weather indicator.
- `seasonal/winter-alpine-ridge.svg` — December–February; 960×540 transparent viewBox, 469 ASCII bytes. Fine upper-right mountain-ridge contours with a minimal gold baseline; distinct from snowbank, icicles, frost, mittens and winter arches. Decorative only, not a geographic or weather indicator.

Both are static, scalable SVGs in approved navy `#182B45` and gold `#B79656`, with no scripts, external resources, fonts, animation, string instruments or bows. Use at most one overlay per section behind foreground content, with `alt=""`, `aria-hidden="true"`, and `pointer-events:none` on its layer. Verify 320px mobile crop and foreground text/control contrast before production use; do not place over text or controls. Asset branch only: no production imports, main merge, existing-screen changes or deployment.


## 2026-12-09 quiet seasonal outlines (autumn pinecone / spring birdhouse)

- `seasonal/autumn-pinecone-outline.svg` — September–November; transparent 960×540 viewBox, 498 ASCII bytes. Sparse upper-right pinecone scales and two lower-left gold rules; distinct from acorn cup, chestnut burr, maple samaras and seed pod.
- `seasonal/spring-birdhouse-outline.svg` — March–May; transparent 960×540 viewBox, 459 ASCII bytes. Small upper-right geometric birdhouse and lower-left margin rules; distinct from the existing kite, bridge, watering can, planters and flower motifs.

Both are scalable static SVGs in approved navy `#182B45` and restrained gold `#B79656`, without scripts, external resources, fonts, animation, string instruments or bows. Decorative only: at most one background overlay per section; for an `<img>` use `alt=""`, `aria-hidden="true"`, and `pointer-events:none` on its layer. Test 320px mobile crop and actual foreground contrast, avoiding text and controls. These do not communicate actual season or weather. Stored only in the asset branch; no production import, main merge, existing-screen changes or deployment.


## 2026-12-09 seasonal paper / glass margin accents

- `seasonal/autumn-origami-crane.svg` — September–November; transparent 960×540 SVG (437 UTF-8 bytes). Small folded-paper crane geometry at the upper-right and quiet lower-left rules; distinct from existing pinecone, seed, fan, basket and fruit motifs. Decorative, not an icon or action.
- `seasonal/winter-window-condensation.svg` — December–February; transparent 960×540 SVG (453 UTF-8 bytes). Quiet window frame with a few static condensation traces; unlike the existing winter lantern window, icicles, arches and tea steam. Not a weather report or interactive window.

Static, scalable SVGs using approved navy `#182B45` and gold `#B79656`, with no scripts, external assets, fonts, animation, string instruments or bows. Use one decorative overlay per section behind content, with `alt=""`, `aria-hidden="true"`, and `pointer-events:none` on its layer. Check 320px mobile cropping and foreground contrast; do not overlap text or controls. Asset branch only; no production import, main merge or deployment.


## 2026-12-09 architectural seasonal margins (autumn roof / winter cloche)

- `seasonal/autumn-roof-tiles.svg` — September–November; 960×540 transparent viewBox, 437 ASCII bytes. Three fine rows of traditional curved roof-tile outlines at upper-right and short gold margin rules at lower-left; distinct from existing autumn paper, basket, terrace and pinecone motifs.
- `seasonal/winter-glass-cloche.svg` — December–February; 960×540 transparent viewBox, 441 ASCII bytes. Small still-life outline of a glass display cloche at upper-right with minimal gold baseline rules, distinct from winter windows, teacups, mittens and mountain silhouettes. Not a bell, button or interactive control.

Both are static responsive SVGs using approved navy `#182B45` and restrained gold `#B79656`; no scripts, external resources, fonts, animation, string instruments or bows. Decorative only: one overlay per section behind content. For `<img>`, use `alt=""` and `aria-hidden="true"`, and set `pointer-events:none` on its layer. Check foreground contrast and cropping at 320px mobile widths; do not overlap headings, controls or essential content. These are asset-branch proposals only; no production imports, main merge, existing-screen changes or deployment.


## 2026-12-09 seasonal quiet objects (spring seed envelope / summer deckchair)

- `seasonal/spring-seed-envelope.svg` — March–May; transparent 960×540 SVG (442 ASCII bytes). A small upper-right seed envelope with restrained botanical lines and lower-left gold margin rules. Distinct from planters, watering cans, garden paths and floating seeds; no text is drawn on the envelope.
- `seasonal/summer-striped-deckchair.svg` — June–August; transparent 960×540 SVG (438 ASCII bytes). A small folded-frame striped deckchair outline at upper-right with subtle lower-left gold rules. Distinct from parasols, sails, awnings, pebbles and bamboo shade.

Both are static scalable SVGs with no scripts, external resources, fonts, animation, string instruments or bows. Approved navy `#182B45` and restrained gold `#B79656` only. Optional background decoration, not weather or calendar indicators. Display at most one overlay per section behind content; use `alt=""`, `aria-hidden="true"`, `pointer-events:none` on the decorative layer. Check mobile cropping at 320px and foreground contrast; avoid overlapping text, controls or important content. These are asset-branch proposals only; no production imports, main merge, screen changes or deployment.


## 2026-12-09 quiet seasonal additions (magnolia / glass carafe)

- `seasonal/spring-magnolia-buds.svg` — March–May; 960×540 transparent viewBox, 532 ASCII bytes. Three spare magnolia buds along a diagonal branch entering the upper-right margin; distinct from existing spring fern, tulip vase, iris blade and seed envelope.
- `seasonal/summer-glass-carafe.svg` — June–August; 960×540 transparent viewBox, 478 ASCII bytes. Small upper-right glass water carafe with a still waterline and two understated marks; distinct from existing citrus, parasol, deckchair, sail and water-glint motifs.

Both are scalable static SVGs in approved navy `#182B45` and restrained gold `#B79656`, with no scripts, animation, fonts, external assets, string instruments or bows. Intended as optional non-semantic margin accents only. Show at most one overlay per section, behind content, with `alt=""`, `aria-hidden="true"`, and `pointer-events:none` on its layer. Verify 320px mobile cropping and foreground contrast; do not overlap headings, controls or essential content. Neither represents live weather or a date. Asset branch only; no production import, main merge, screen changes or deployment.

## 2026-12-10 quiet seasonal paper / textile accents

- `seasonal/spring-pressed-flower-card.svg` — March–May; transparent 960×540 viewBox, 592 ASCII bytes. A small pressed botanical specimen on a tilted archival card at the upper-right, with short gold lower-left margin rules. Unlike the existing seed envelope, open book, magnolia buds and planters, this is a flat preserved flower/card motif.
- `seasonal/winter-folded-scarf.svg` — December–February; transparent 960×540 viewBox, 591 ASCII bytes. A neatly folded scarf with quiet textile folds and fringe at the upper-right, plus restrained lower-left gold rules. Distinct from winter mittens, wool stitches, window condensation and mountain silhouettes.

Both are static, responsive SVGs using approved navy `#182B45` and subtle gold `#B79656`; no animation, scripts, fonts, external dependencies, string instruments or bows. Decorative only: use one overlay per section, behind foreground content. For an `<img>`, set `alt=""`, `aria-hidden="true"`, and `pointer-events:none` on the decorative layer. Test 320px mobile cropping and actual text/control contrast; do not overlay essential information. These assets are not weather or calendar indicators. Stored on the asset branch only; no production imports, main merge, existing-screen changes or deployment.


## 2026-12-10 quiet garden / architectural seasonal margins

- `seasonal/spring-garden-trowel.svg` — March–May; transparent 960×540 viewBox, 502 ASCII bytes. Small upper-right garden trowel outline with two lower-left gold rules. Distinct from the existing watering can, garden path, seed envelope and ceramic planter motifs.
- `seasonal/autumn-stone-lantern.svg` — September–November; transparent 960×540 viewBox, 544 ASCII bytes. Small upper-right traditional stone garden lantern silhouette with a restrained gold window detail and lower-left rules. Distinct from roof tiles, terrace, paper crane and ceramic pitcher motifs; not a clickable lamp control.

Both are static responsive SVGs using approved navy `#182B45` and restrained gold `#B79656`, without scripts, external resources, fonts, animation, string instruments or bows. Decorative only: use one overlay per section behind content; with `<img>` set `alt=""` and `aria-hidden="true"` and apply `pointer-events:none`. Verify text/control contrast and 320px mobile crop before adoption. These are not actual season or weather indicators. Asset branch only: no production imports, main merge, existing-screen changes or deployment.


## 2026-12-10 seasonal margin objects (winter boots / summer lemonade)

- `seasonal/winter-snow-boots.svg` — December–February; transparent 960×540 SVG. Two small winter boots in the upper-right, with fine lower-left gold rules. Different from the existing scarf, mittens, alpine ridge and winter window motifs.
- `seasonal/summer-lemonade-glass.svg` — June–August; transparent 960×540 SVG. A small glass with ice, a citrus slice and a straw in the upper-right, with fine lower-left gold rules. Different from the existing water carafe, deckchair and sail motifs.

Both are static responsive SVGs in approved navy `#182B45` and restrained gold `#B79656`; no scripts, external resources, fonts, animations, string instruments or bows. Decorative only: one overlay per section behind readable content. Use `alt=""`, `aria-hidden="true"`, and `pointer-events:none` on the image layer; verify contrast and 320px mobile crop. These are not weather or calendar indicators. Asset branch only: no production import, main merge, existing-screen changes or deployment.


## 2026-12-10 botanical margin accents (spring / autumn)
- `seasonal/spring-lily-of-valley.svg` — March–May; transparent 960×540 viewBox; 595 UTF-8 bytes. Three small bell-shaped lily-of-the-valley blossoms at the upper-right, with two short margin rules at the lower-left. Unlike the existing magnolia, iris and fern studies, this is a sparse hanging-flower silhouette.
- `seasonal/autumn-grape-tendril.svg` — September–November; transparent 960×540 viewBox; 587 UTF-8 bytes. A small grape cluster and curled vine tendril at the upper-right, with understated lower-left rules. Unlike the existing persimmon, chestnut and seed-pod studies, this uses a climbing-vine composition.

Both are static, scalable SVGs using approved navy `#182B45` and restrained gold `#B79656`; no animation, scripts, external dependencies, fonts, string instruments or bows. Decorative only: place at most one behind a section's content, using `alt=""`, `aria-hidden="true"`, and CSS `pointer-events:none`. Keep the motifs away from text and controls; verify foreground contrast and cropping at 320px mobile width before any future integration. No production imports, main merge, or deployment.


## 2026-12-10 quiet seasonal study (summer map / autumn books)

- `seasonal/summer-folded-map.svg` — June–August; transparent 960×540 viewBox, 503 ASCII bytes. Small folded travel-map geometry in the upper-right, with understated lower-left gold rules; distinct from the existing summer sail, fan, parasol and deckchair motifs.
- `seasonal/autumn-bookends.svg` — September–November; transparent 960×540 viewBox, 521 ASCII bytes. Small bookends and three differently tilted book spines in the upper-right, with restrained lower-left rules; distinct from autumn roof tiles, folded paper, basket and botanical motifs.

Both are static scalable SVGs in approved navy `#182B45` and restrained gold `#B79656`, without scripts, external references, fonts, animation, string instruments or bows. Decorative only: place at most one overlay behind section content. For `<img>`, set `alt=""` and `aria-hidden="true"`; apply `pointer-events:none` on the decorative layer. Check 320px mobile cropping and foreground contrast, and avoid overlapping controls or important text. These motifs do not indicate real travel, weather, calendar dates or book availability. Asset branch only: no production imports, main merge, screen changes or deployment.


## 2026-12-10 seasonal margin accents (winter hourglass / summer sunhat)

- `seasonal/winter-hourglass-outline.svg` — December–February; transparent 960×540 viewBox, 559 ASCII bytes. A small outlined hourglass at the upper-right with a subtle gold sand shape and two short lower-left margin rules. Distinct from winter boots, scarf, snowbank and window motifs. Purely decorative; not a timer or time indicator.
- `seasonal/summer-woven-sunhat.svg` — June–August; transparent 960×540 viewBox, 574 ASCII bytes. A small woven summer sunhat at the upper-right with a restrained gold band and two short lower-left rules. Distinct from parasols, deckchairs, maps and glassware; not a weather or UV indicator.

Both are static responsive SVGs in approved navy `#182B45` and restrained gold `#B79656`. No scripts, fonts, external references, animation, string instruments or bows. Intended only for optional background accents, at most one overlay per section behind content. When used as an `<img>`, set `alt=""` and `aria-hidden="true"`; use `pointer-events:none`. Verify readability, contrast and cropping at 320px before integration. These remain asset-branch proposals only: no production import, main merge, existing-screen changes or deployment.

## 2026-12-10 coastal summer / woodland autumn margin studies

- `seasonal/summer-lighthouse-outline.svg` — June–August; 960×540 transparent viewBox, 522 ASCII bytes. Small static lighthouse silhouette at upper-right with sparse light-direction strokes and short gold lower-left rules. Unlike existing summer sail, shell, deckchair, and tidal contour assets, this is a coastal architectural landmark. It is not a navigation beacon or active status.
- `seasonal/autumn-mushroom-study.svg` — September–November; 960×540 transparent viewBox, 544 ASCII bytes. Two fine-lined woodland mushrooms at upper-right with tiny gold details and short lower-left rules. Unlike the existing autumn seed pods, chestnuts, grapes, and books, this is a restrained forest-floor study. It does not identify edible species.

Both are static, responsive SVGs using approved navy `#182B45` and restrained gold `#B79656`, with no scripts, external assets, fonts, animation, string instruments, or bows. Decorative only; use no more than one overlay per section, behind foreground content. For an `<img>`, set `alt=""` and `aria-hidden="true"`; apply `pointer-events:none` to the decorative layer. Check text/control contrast and cropping at 320px mobile width before use. These are asset-branch proposals only: no production imports, main merge, existing-screen changes, or deployment.


## 2026-12-10 quiet seasonal margin objects (summer binoculars / winter candleholder)

- `seasonal/summer-binoculars-outline.svg` — June–August; transparent 960×540 viewBox, 585 ASCII bytes. Small upper-right binoculars in fine navy outlines with restrained gold details and two lower-left rules. Distinct from the summer map, lighthouse, sunhat, and glassware; decorative, not an interactive zoom/search icon.
- `seasonal/winter-candleholder-outline.svg` — December–February; transparent 960×540 viewBox, 487 ASCII bytes. Small still candle and pedestal holder in fine navy and gold lines at upper-right, with lower-left margin rules. Unlike winter cloche, lantern window, hourglass, and tea steam; not a real flame or status indicator.

Both are static, scalable SVGs using approved navy `#182B45` and gold `#B79656`, without scripts, external assets, fonts, animation, string instruments, or bows. Use at most one decorative overlay per section, behind content. For `<img>`, set `alt=""` and `aria-hidden="true"`; apply `pointer-events:none` on the decorative layer. Verify text/control contrast and cropping at 320px mobile width before any integration. Asset branch only; no production import, main merge, existing-screen changes, or deployment.


## 2026-12-10 quiet seasonal additions

- `seasonal/spring-lattice-gate.svg` — March–May <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" fill="none"><g stroke="#182B45" stroke-width="2" opacity=".24"><path d="M716 74V305M772 74V305M828 74V305M884 74V305M686 122H920M686 180H920M686 238H920"/><path d="M686 74H920V305H686Z" stroke-width="3"/></g><g stroke="#B79656" stroke-width="3" opacity=".58" stroke-linecap="round"><path d="M704 272q34-52 70-22t84-54"/><path d="M771 250q-13-19-26-15m77-23q4-21 20-25"/></g><path d="M48 461h166m-166 12h103" stroke="#182B45" opacity=".14" stroke-width="2"/></svg>; 960×540 viewBox; 525 UTF-8 bytes. Decorative only.
- `seasonal/autumn-inkwell-outline.svg` — September–November <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 540" fill="none"><g stroke="#182B45" stroke-width="3" stroke-linejoin="round" opacity=".32"><path d="M710 212h143l-14 111H725Z"/><path d="M730 190h102l21 22H710Z"/><path d="M742 173h78v17h-78Z"/><path d="M736 323h105"/></g><g stroke="#B79656" stroke-width="2.5" stroke-linecap="round" opacity=".6"><path d="M777 140q16-22 37-13m-36 13q-8-18-24-15"/><path d="M769 244q18 12 35 0"/></g><path d="M61 448h168m-168 13h107" stroke="#182B45" stroke-width="2" opacity=".13"/></svg>; 960×540 viewBox; 530 UTF-8 bytes. Decorative only.

Transparent static SVGs using approved navy `#182B45` and gold `#B79656`. No scripts, fonts, animation, external resources, string instruments or bows. Intended as a single optional background accent behind content; use `alt=""`, `aria-hidden="true"`, and `pointer-events:none`. Test 320px mobile cropping and text/control contrast; avoid stacking overlays or covering interactive elements. No production imports, existing-page changes, main merge, or deployment.


## 2026-12-10 seasonal margin illustrations (summer / autumn)

- `seasonal/summer-dragonfly-outline.svg` — June–August; 960×540 transparent viewBox, 612 ASCII bytes. Fine dragonfly silhouette at upper-right with quiet lower-left lines. Optional noninteractive background ornament; distinct from existing summer cicada-wing, shell and daylight motifs.
- `seasonal/autumn-leaf-bookmark.svg` — September–November; 960×540 transparent viewBox, 511 ASCII bytes. Minimal bookmark outline with a single leaf inside, upper-right. Distinct from standalone leaves, bookends and folding fans. It is not a bookmark button.

Both are static responsive SVGs using approved navy `#182B45` and restrained gold `#B79656`. No JavaScript, fonts, external assets, animation, string instruments or bows. Use only one decorative overlay per section behind content; for `<img>`, use `alt=""` and `aria-hidden="true"`, plus `pointer-events:none`. Test crop at 320px and actual foreground contrast. These are proposal assets only: no production imports, main merge, existing-screen changes or deployment.
