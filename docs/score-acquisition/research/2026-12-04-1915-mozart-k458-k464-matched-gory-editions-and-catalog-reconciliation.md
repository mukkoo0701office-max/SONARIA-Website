# Mozart K.458 / K.464: same-editor score and four-part alternatives; catalog reconciliation
Checked: 2026-12-04 19:15–19:25 JST. Research only; no PDF downloaded, rights approval, quality approval, or publication.

## Source pages and confirmed IMSLP listing (not PDF inspection)
- K.458 https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus) — original instrumentation 2 violins, viola, cello; 4 movements.
- K.464 https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus) — same instrumentation; 4 movements.

| Work | Publisher / editor / date | Score IMSLP # | Violin I | Violin II | Viola | Cello | Assessment |
|---|---|---:|---:|---:|---:|---:|---|
| K.458 | Gory / Gory / 2010 (IMSLP CC BY 3.0 label) | 53458 | 53459 | 53460 | 53461 | 53462 | All five files grouped under Gory; plausible same-edition set, **not** PDF verified |
| K.464 | Gory / Gory / 2010 (IMSLP CC BY 3.0 label) | 53463 | 53464 | 53465 | 53466 | 53467 | All five files grouped under Gory; plausible same-edition set, **not** PDF verified |
| K.458 | Breitkopf & Härtel / Mozarts Werke Serie XIV editorial collective / 1882 | 64140 | unknown | unknown | unknown | unknown | Historical score; matching same-edition parts not identified |
| K.464 | Breitkopf & Härtel / Mozarts Werke Serie XIV editorial collective / 1882 | 64141 | unknown | unknown | unknown | unknown | Historical score; matching same-edition parts not identified |
| K.458 | C.F. Peters / Andreas Moser, Hugo Becker / ca.1882 | unknown | 01870 | 01871 | 01872 | 01873 | All four parts listed; same-edition score not identified |
| K.464 | C.F. Peters / Andreas Moser, Hugo Becker / ca.1882 | unknown | 01874 | 01875 | 01876 | 01877 | All four parts listed; same-edition score not identified |
| K.458 | Artaria & Co. / first edition, individual editor not stated / ca.1785 | unknown | 33157 | 33158 | 33159 | 33160 | Historic first-edition parts, PDF uninspected |
| K.464 | Artaria & Co. / first edition, individual editor not stated / 1785 | unknown | 33165 | 33166 | 33167 | 33168 | Historic first-edition parts, PDF uninspected |

Additional K.458 historical score #428115 Johann/Jean André 1824, K.464 #428116 Johann André 1824. K.464 #482555 is Bärenreiter-Verlag / Ludwig Finscher 1962, **not** Gory; K.458 #482550 likewise Bärenreiter/Finscher. The Gory score for K.464 is #53463.

## Reliability and legal/quality caveats
IMSLP identifies the Gory files as a single editor's set and labels them CC BY 3.0; neither full license applicability to each PDF nor attribution obligations and Japanese redistribution rights have been legally reviewed. Modern engravings require manual checks for editorial accuracy, movements, page order, notation, grayscale/black-and-white policy, and scan quality. No candidate is approved. No PDF retrieved. `set_completeness=unverified`; `score_part_edition_match` is only a metadata-level same-editor indication, not verified same-edition content. Breitkopf score + Peters parts are different editions.

## Queue and catalogs (independent snapshots)
- Existing queue branch `coordination/gpt-claude-score-queue`: 196 entries; cursor composer=Mozart, stage=string_quartet, last_work="K.428/421b metadata audited; next K.458". Existing candidate IDs `mozart-string-quartet-no17-k458-breitkopf-1882`, `mozart-string-quartet-no18-k464-breitkopf-1882`, and K.465 already exist. **0 new work records**; do not duplicate them. This research note adds alternative edition metadata pending careful queue integration.
- `main` catalog at `frontend/src/data/scores/catalog.json`: 203 works; `coordination/gpt-claude-score-queue` catalog: 156 works. These are separate snapshots; 47-count difference alone does not identify Claude edits. Both include `mozart-string-quartet-dissonance` (K.465); verify its actual edition and asset hashes before treating queue K.465 as unrecorded.
- K.458 and K.464: no catalog entries found by K number in either snapshot; aliases/edition-level duplication and actual deployed status **not conclusively excluded**.
- `frontend/next.config.ts` uses `NEXT_PUBLIC_SITE_URL` default empty and GitHub Pages preview base path only when configured; official Sakura production URL not established from inspected settings. Live site pages, score details, PDF links and production-vs-main differences **not verified**. Do not infer published/unpublished status.
- No cursor advance: queue candidate and same-edition verification remain outstanding. No destructive overwrite of Claude-edited queue or catalog.

## Next actions
1. In a future conflict-safe queue update, attach Gory alternative score and all four individual part IDs as unverified edition-level research evidence for K.458 and K.464; retain Breitkopf entries and the formal cursor until validated.
2. Verify Gory file content and rights with Claude/manual review; compare K.465 site assets by edition and SHA-256.
3. Establish canonical production URL from deployment configuration before asserting live publication.
