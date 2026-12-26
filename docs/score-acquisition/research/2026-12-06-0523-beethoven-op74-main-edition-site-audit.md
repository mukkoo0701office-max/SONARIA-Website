# Beethoven Op.74 edition and main/site reconciliation — 2026-12-06 05:23 JST

## Scope and sources
- Work: Ludwig van Beethoven, String Quartet No.10 in E-flat major, Op.74 (“Harp”), 4 movements, 2 violins/viola/cello.
- IMSLP work and editions: https://imslp.org/wiki/String_Quartet_No.10%2C_Op.74_%28Beethoven%2C_Ludwig_van%29 (metadata only, 2026-12-06 05:23 JST).
- main: `220c1f2c8aa413db47a2cc6d1840fc13fe01b960`, `frontend/src/data/scores/catalog.json` blob `9db59f8cd6fdcc6304b098468d02c4d1dc98de18` (read 2026-12-06 05:23 JST).
- Working PR #10: branch `coordination/gpt-claude-score-queue`, previous head `66a5d12309f51d37fc35d823a006f8402c081fe7`; queue blob `c042a4696cfcf5638223b4649c62d043a4fdd5e2` (read 2026-12-06 05:23 JST).
- Preview target inferred from `frontend/next.config.ts`: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ ; request failed, so **published site unverified**. Production domain cannot be established from `NEXT_PUBLIC_SITE_URL` (default empty); do not equate preview/main with live production.

## Main and queue duplication
- main already includes `beethoven-string-quartet-10` (catalog Op.74), `publishedAt: 2026-12-05`, with score edition `imslp-4764` and four parts under edition `imslp-182354`. Each has a repository file reference, release URL, and SHA-256 field. **Catalog registration is confirmed; live availability, actual PDF contents, and rights are not.** The score and parts are stored as **different edition IDs** and must not be silently called a same-edition set.
- Queue already contains `beethoven-op74-first-edition-parts-breitkopf-score` (Op.74), status `research_needed`, hence **0 new work candidates**, 1 existing item reviewed. Queue has 196 items. Cursor remains Mozart / string_quartet / K.590; no changes to cursor or queue to avoid concurrent Claude edits.
- No PDF was fetched or compared by SHA. IMSLP source #04764 corresponds to the main score ID 4764 (leading zero normalization). IMSLP #182354 appears as the main part-edition identifier; four distinct parts in the catalog share that edition ID, but per-part source mapping and edition identity still need independent inspection.

## IMSLP edition and asset inventory (metadata only)
| Edition / publication | Editor | Score IMSLP ID | Parts IMSLP ID | Evidence / unresolved |
|---|---|---|---|---|
| Breitkopf & Härtel, Leipzig, 1810 first edition, plate 1609 | first edition; individual editor unknown | none confirmed for this same issue | #51242 (complete parts, 32 pp.) | Historic primary source; each of 4 parts and all movements uninspected; not the 1863 score edition |
| Breitkopf & Härtel, Leipzig, 1863, Beethoven Werke Serie 6 Bd.2 No.46 | individual editor unknown | #04764 (24 pp., 600dpi monochrome, 1970 Dover reprint scan) / #973810 preview | same-edition parts unconfirmed | Strong historical complete-score candidate; #04764 listed monochrome; 1970 reprint/scan redistribution rights still unverified |
| Clementi & Compy, London, 1810 | unknown | same-edition score not identified | violin 1 #803631; violin 2 #803632; viola #803633; cello #803634 | Four separately listed historic parts; scan metadata only, not verified monochrome, page order or full movements |
| Jean André, Offenbach, circa 1830, plate 5284 | unknown | #274827 (18 pp., 400dpi **color**) | same-edition parts not identified | Historical score, excluded from preferred monochrome selection; no PDF inspection |
| Eulenburg, Leipzig, circa 1911, plate E.E.1122 | Wilhelm Altmann | #1024957 (50 pp.) | same-edition parts not identified | Edited study score; editorial details and Japan reuse rights not reviewed |
| Henle / Beethoven Werke VI/4 | Paul Mies | #886260 (EU restricted indicator) | not checked | Rights region unclear; **hold**, do not use or approve |
| Beethoven autograph, 1809 | autograph (no editor) | #774455 | not applicable | Manuscript reference only; not a standard engraved practical edition |

All edition IDs and publishers above are listed at the IMSLP work URL. File links are discoverable from that page; individual PDFs were **not** downloaded. Reliability is an assessment of historical provenance, **not** validation of completeness or legal permission. Score and four separate parts are required for a usable set; mixed editions require explicit comparison. Movement II tempo wording differs in historical parts (“Adagio”) versus autograph (“Adagio ma non troppo”): compare before selecting.

## Gates and next actions
- **Not approved:** work/edition duplicate confirmed in queue and main; edition identity and source PDF hashes unverified; full score and four parts' page-by-page completeness unverified; legal rights for Japan and international reuse unknown; public site and release links unverified.
- No additions to queue, no status transitions, no rights approval, no downloads, no deployment, no deletion.
- Next: Beethoven Op.95 (String Quartet No.11) and compare main's existing entry/edition against IMSLP; independently check the public site and per-part asset references when accessible.
