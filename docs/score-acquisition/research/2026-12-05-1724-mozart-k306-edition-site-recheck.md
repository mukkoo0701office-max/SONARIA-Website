# Mozart K.306/300l — edition and site recheck (2026-12-05 17:24 JST)

## Scope and state
- Composer: Wolfgang Amadeus Mozart; violin sonata in D major K.306/300l, 3 movements, violin and piano.
- Existing queue item: `mozart-violin-sonata-k306-breitkopf-1879`, status `research_needed`; no new work record. Existing queue contains 196 items. Cursor remains Mozart/string_quartet, last_work K.590, not synchronized with sonata rechecks; do not advance without coordinated reconciliation.
- Primary IMSLP source: https://imslp.org/wiki/Violin_Sonata_in_D_major%2C_K.306%2F300l_%28Mozart%2C_Wolfgang_Amadeus%29 (page metadata checked 2026-12-05 17:24 JST; PDFs not accessed).
- Evidence is metadata only. All PDF integrity, legibility, content, completeness, licensing and Japanese redistribution checks are unverified; rights remain unapproved.

## Editions and asset inventory
| Edition | Publisher/year | Editor | Complete score | Violin part | Status / issue |
|---|---|---|---|---|---|
| Mozarts Werke Serie XVIII Bd.2 No.30, plate W.A.M.306 | Breitkopf & Härtel, Leipzig 1879 | Series: Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee; individual editor unknown | IMSLP #63052 (22 pp) | #63053 (8 pp) | Existing queue's preferred candidate; grayscale-to-monochrome metadata, pages not inspected |
| Plate 6952 | C.F. Peters, Leipzig ca.1887 | Friedrich Hermann | #90916 (23 pp) | #91019 (7 pp) | Distinct edition, metadata says color scan (monochrome here); check original scan/monochrome suitability |
| Plate 17358 | G. Schirmer, New York 1906 | Henry Schradieck; Alexander Rihm | #86882 (combined score and violin part, 34 pp) | Same combined PDF #86882 | Part boundaries and all movements unverified |
| Plate 9700 | C.F. Peters, Leipzig 1912 | Artur Schnabel; Carl Flesch | #00986 (21 pp) | Not identified in this work listing | Partial asset inventory; cannot call set complete |
| NMA VIII/23, Band 1, BA4539 | Bärenreiter, Kassel 1964 | Eduard Reeser | #467469 (21 pp) | #467470 (7 pp) | Scholarly edition; IMSLP flags Non-PD US; do not approve; fragments #467471/#467472 are not complete substitute parts |

Score includes the keyboard music; a standalone piano part is not identified or required for this duo if the complete score is verified. For Breitkopf and Peters, score and violin parts are grouped by IMSLP under the same edition, but actual page-by-page same-edition and movement checks remain pending.

## Three-way reconciliation
- **PR branch** `coordination/gpt-claude-score-queue`: fetched queue blob SHA `c042a4696cfcf5638223b4649c62d043a4fdd5e2` on 2026-12-05 17:24 JST; K.306 already listed, including Breitkopf #63052/#63053. No duplicate candidate inserted.
- **main**: `docs/score-acquisition/queue.json` returned 404; `frontend/next.config.ts` fetched (blob SHA 764e9b2f6ab67645a38e9028e5c5cd4bd06468cc). The Next.js config supports Sakura static production and optional GitHub Pages base path; `NEXT_PUBLIC_SITE_URL` defaults to empty. Main's current work/edition/PDF inventory could not be fully enumerated. No claim of unpublished status.
- **public preview**: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ could not be accessed using available web retrieval at 17:24 JST. Live publication state, detail page, exact PDF links, asset hashes, and any Claude changes remain **unreconciled**.
- **PR**: https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10 confirmed open before write. This report is additive; queue and cursor untouched to avoid concurrent edits.

## Follow-up
1. Obtain main's actual score catalogue and production URL from deployment configuration; compare Work, Edition, ScoreAsset, file IDs and hashes against PR and live site.
2. Inspect Breitkopf #63052/#63053 for three movements, page order, scan quality and edition match; compare alternative editions only after resolving rights and quality.
3. Coordinate cursor update and consolidation of previous K.6–K.305 reports with Claude; next unreviewed repertoire after K.306 only after checking existing queue and site.
4. No PDF downloaded, rights status changed, publication performed, or main push.
