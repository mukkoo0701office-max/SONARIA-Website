# Mozart K.465 — source verification and catalog reconciliation (2026-12-03 08:20 JST)

## Scope and evidence
- Main checked: `CLAUDE.md` (blob 23c048a84077d05ca19a8d48b8d9f5a0ba51d684), `docs/workflow.md` (7f310350e1229643ed4eaf14e6ee97982df60937), `frontend/next.config.ts` (764e9b2f6ab67645a38e9028e5c5cd4bd06468cc).
- Working branch checked: `docs/score-acquisition/README.md` (82a541a49bdbb37590968cdf84f33f00381ea4bd), `queue.json` (3d321923ef5dc499fa70bdc2290999cb30dab8ce). Cursor remains Mozart/string_quartet, next K.458. Do not advance until edition-level deduplication.
- Existing PR #10 confirmed open via GitHub issue metadata at check time.
- Public deployment: `NEXT_PUBLIC_SITE_URL` defaults to empty; `NEXT_PUBLIC_INDEXABLE` defaults to 0. Sakura production domain not established from inspected config. GitHub Pages is a preview, not proof of production. Live site and PDFs **not reconciled**.
- Claude's PR #20 describes 203 migrated works / 678 files and explicitly says PR not deployed; PR #95 describes 203 editions in a rights triage. These PR statements are not a live-site verification or an edition-level deduplication result. See https://github.com/mukkoo0701office-max/SONARIA-Website/pull/20 and /pull/95.

## IMSLP direct source: Mozart String Quartet No.19 in C major, K.465
Source URL: https://imslp.org/wiki/String_Quartet_No.19_in_C_major%2C_K.465_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin I, violin II, viola, cello. Source page identifies 6 score entries and 16 part entries (not proof of complete PDFs).

| IMSLP file | Source type | Publisher/editor | Publication / reliability notes |
|---|---|---|---|
| #428117 | complete score | Johann André | Offenbach c.1824, plate 4786; **not** Breitkopf. Historical print, PDF unchecked |
| #64142 | complete score | Breitkopf & Härtel; Serie XIV editors not individually attributed | Leipzig 1882, 300dpi grayscale converted to 600dpi monochrome; PDF unchecked |
| #482556 | complete score | Bärenreiter; Ludwig Finscher | Neue Mozart-Ausgabe 1962, urtext; explicit copyright caveat, **rights unknown for SONARIA** |
| #53468 | complete score | Gory (editor and publisher) | 2010 typeset, CC BY 3.0 label on IMSLP; license applicability and attribution unreviewed |
| #838487 | autograph | manuscript | 1785 holograph; not a modern performance edition, PDF unchecked |
| #33169/#33170/#33171/#33172 | Vn I / Vn II / Va / Vc | publisher/editor not independently established in this pass | IMSLP lists four individual parts; page count 9/8/6/6. Do not infer same edition as any score |

For the 4 parts above, attribution to Artaria in earlier research is **not independently revalidated in this pass**; keep attribution pending source section inspection. Previously identified Peters, Finscher, and Gory parts remain unverified in this pass, not removed. Score/part edition match: unknown. Set completeness: unverified. Missing checks: all movements and pages, exact plate/editor of parts, visual legibility, matching score/parts, PDF SHA duplication, Japanese/other-country redistribution rights.

## Decision and next step
- New queue candidates: **0**. Existing work/edition deduplication against actual main catalog, PR catalog and live site is incomplete; do not claim unpublished status.
- No queue modification, no cursor change, no rights status change, no PDF access or download.
- Locate actual main Work/Edition/ScoreAsset catalog paths (not guessed `catalog.json`), inspect deployed site from authoritative URL, compare K.458/K.464/K.465 by work ID, edition, and each part asset. Only then enrich existing queue entries or advance to K.499/K.575 as appropriate.
- Source reliability is metadata-level only. No approval or publication is implied.
