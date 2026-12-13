# Mozart K.465 — edition metadata and main/PR reconciliation (2026-12-04 01:17 JST)

## Scope and sources
- IMSLP work page: https://imslp.org/wiki/String_Quartet_No.19_in_C_major%2C_K.465_%28Mozart%2C_Wolfgang_Amadeus%29 (web metadata inspected 2026-12-04 JST; no PDFs downloaded).
- GitHub main: `frontend/src/data/scores/catalog.json`, blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`, 203 works.
- Collection branch: same catalog path, blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`, 156 works.
- Collection branch queue: `docs/score-acquisition/queue.json`, blob SHA `21c93d1181b920d3fffd7acaba1e07b3766ba15b`, 196 items. Cursor still Mozart string_quartet, after K.428 and before K.458. This note does not advance it.
- Rules read from main `CLAUDE.md`, `docs/workflow.md`, and collection branch `docs/score-acquisition/README.md`.
- GitHub Pages preview `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/`: attempted, inaccessible to browsing tool; production Sakura URL not established. Live site verification incomplete. Do not infer publication status from catalog.

## IMSLP edition and asset comparison — K.465
Original scoring: two violins, viola, cello; four movements.
1. **Breitkopf & Härtel**, Leipzig 1882, *Mozarts Werke*, Serie XIV, Bd.2, plate W.A.M.465. Score **#64142**, 20 pages, scanned at 300dpi grayscale and converted to 600dpi monochrome. Series editors include Goldschmidt, Joachim, Reinecke, Rudorff and Waldersee; individual editor attribution unresolved. Same-edition separate parts not identified. Historical print provenance reasonably strong; PDF integrity and Japan republication rights unverified.
2. **Artaria & Co.**, Vienna ca.1785, plate 59, first edition: Vn I **#33169**, Vn II **#33170**, viola **#33171**, cello **#33172**. Score of this exact edition not identified. Historic source; legibility, completeness and rights unverified.
3. **C.F. Peters**, Leipzig ca.1882, plate 6686, edited **Andreas Moser and Hugo Becker**: parts Vn I **#01878**, Vn II **#01879**, viola **#01880**, cello **#01881**; second scan set **#251346–#251349**. The latter is also Peters/Moser-Becker, NOT Bärenreiter. Two scan sets are not two independent editions without proof. Exact matching score not identified. PDF completeness and rights unverified.
4. **Johann André**, Offenbach 1824, plate 4786: complete score **#428117**, 36 pages. Matching separate parts not identified. Historic publication, PDF and rights unverified.
5. **Gory**, editor/publisher Gory, 2010, CC BY 3.0: score **#53468**, parts **#53469–#53472**. IMSLP metadata identifies one edition family; license conditions, attribution requirements, page completeness and PDF quality require independent review. Do not approve for republication.
6. **Bärenreiter**, Ludwig Finscher, 1962: score **#482556**. Urtext rights notes and country-specific rights require review; matching parts not established. Do not approve.

All identifiers are IMSLP listing metadata, not verified PDF contents. Do not combine scores and parts of different editions without documenting mismatch. No edition is rights-approved or quality-approved by this audit.

## Catalog and duplicate findings
- Both main and PR catalog include work `mozart-string-quartet-dissonance`, K.465. Thus do NOT add a new work candidate for K.465.
- Both catalogs refer to four instrumental parts. Main and PR asset paths and SHA-256 values differ. This alone does not prove a publication change or the provenance of either PDF.
- The queue already contains `mozart-string-quartet-no19-k465-breitkopf-1882`. No new queue item created. The existing entry mixes Breitkopf score and Peters parts as alternatives, which must remain clearly labeled different editions.
- The 196-item queue and cursor were not changed because K.458/K.464 reconciliation and live-site verification remain incomplete.
- Check PR #16's separate score-set selection workflow before changing queue structure; avoid concurrent edits to Claude-owned assets.

## Pending checks
- Access actual Sakura production site and live score detail/PDF references; record URL, timestamp and observed publication state.
- Compare all four part files by edition, plate, page order, all movements, visual quality and hashes; compare against catalog assets.
- Resolve main-vs-PR catalog drift without overwriting Claude changes.
- Validate Japan and other applicable jurisdictional republication rights independently. No download, rights change, deployment, or publication in this run.
