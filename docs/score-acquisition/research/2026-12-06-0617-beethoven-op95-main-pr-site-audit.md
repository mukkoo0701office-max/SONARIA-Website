# Beethoven String Quartet No.11 Op.95 — edition / main / preview audit
Checked: 2026-12-06 06:17 JST (scheduled investigation; source metadata only).

## Separation of sources
- **IMSLP:** https://imslp.org/wiki/String_Quartet_No.11%2C_Op.95_%28Beethoven%2C_Ludwig_van%29 (web search source; actual PDF bytes NOT downloaded or examined).
- **main:** `frontend/src/data/scores/catalog.json` blob SHA `9db59f8cd6fdcc6304b098468d02c4d1dc98de18`; 302 works parsed. No exact Beethoven Op.95/No.11 work ID found in inspected catalog (catalog alias and PDF SHA equivalence not established).
- **collection branch:** `coordination/gpt-claude-score-queue` catalog blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`; 156 works parsed. Different snapshot from main: do not overwrite/rebase catalog as part of this research.
- **queue:** `docs/score-acquisition/queue.json` blob SHA `c042a4696cfcf5638223b4649c62d043a4fdd5e2`; 196 items. Existing candidate `beethoven-op95-first-edition-parts-breitkopf-score` already records this work, so **0 new candidate records**. Cursor still Mozart K.590/string_quartet; left unchanged to avoid overwriting other work.
- **site preview:** `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` inaccessible through available web fetch; live publication, edition identity and PDF URLs **not verified**. GitHub Pages is preview, not necessarily Sakura production. No production deployment URL independently established.
- Differences in main/PR catalogs do NOT prove a publication/deletion event. No automated status change.

## Original scoring
String quartet: violin I, violin II, viola, cello; four movements (IMSLP work listing).

## Edition/source options (metadata only)
| Source | Publisher/editor | IMSLP file identifiers | Asset scope / caution |
|---|---|---|---|
| Historical full score | Breitkopf & Härtel, Leipzig, 1863, Beethoven Werke Series 6 No.47; individual editor unknown | #973811, alternate #04765 | Full score, 22 pp; historical engraved source, page and notation integrity unchecked |
| First-edition parts | S.A. Steiner & Co., Vienna, 1816, plate S. et C. 2580; editor first edition / otherwise unknown | violin I #164588, violin II #164589, viola #164592, cello #164593; low-resolution combined #51274 | Four instrument-specific scans identified, completeness and legibility not inspected; different edition from Breitkopf full score |
| Early alternative parts | Clementi & Co., London, 1817; editor unknown | violin I #803635, violin II #803636, viola #803637, cello #803638 | Four distinct scans; substantial sizes (~12MB each); visual quality and edition matching not tested |
| Historical alternative parts | Pleyel & fils aîné, Paris, 1817, plate 1258; editor unknown | combined #328659 | 36pp, 300dpi; verify presence/order of all four parts |
| Alternative full score | Universal Edition Philharmonia series c.1920, Kalmus reprint c.1937; editor unknown | #90442 | 33pp, source notes low resolution; do not prefer without visual check |
| Manuscript reference | Beethoven autograph 1810, Austrian National Library | #396267 | 90pp manuscript, research source not directly a modern usable parts set |

## Status and review tasks
- Candidate already exists in queue; preserve its status `research_needed`. Do not add duplicate edition or work.
- Score #973811 and Steiner first-edition parts #164588/#164589/#164592/#164593 are **different editions**. A mixed set cannot be labelled same-edition or complete_verified.
- Score 1 identified source + 4 separately identified first-edition part IDs; none of the five PDF files opened. Alternative 4 Clementi part IDs identified, but no matching Clementi full score established.
- Publisher/editor facts are based on IMSLP listings, not title-page verification. Missing: exact source file URLs/rights by jurisdiction, scans' grayscale/monochrome quality, complete movement/page order, source-versus-asset identity, same-edition score, live site/PDF hashes.
- **Rights unknown; quality unverified; publish not approved.** IMSLP's public-domain labels are not legal approval for SONARIA redistribution.
- No PDF downloads, rights changes, public deployment, or direct main pushes.
