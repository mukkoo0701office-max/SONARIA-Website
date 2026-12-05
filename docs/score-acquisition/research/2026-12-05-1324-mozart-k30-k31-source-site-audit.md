# SONARIA score acquisition — Mozart K.30 / K.31 source and site audit

Checked: 2026-12-05 13:24 JST. Research-only; no PDF retrieved, no rights/quality/publication approval.

## Repository sources and separation
- Read branch `coordination/gpt-claude-score-queue`: `CLAUDE.md`, `docs/workflow.md`, `docs/score-acquisition/README.md`, `docs/score-acquisition/queue.json` (blob c042a4696cfcf5638223b4649c62d043a4fdd5e2; 196 items).
- Existing queue IDs: `mozart-violin-sonata-k30-breitkopf-1879` and `mozart-violin-sonata-k31-breitkopf-1879`; DO NOT add duplicate Work/Edition records.
- Cursor still says Mozart/string_quartet K.590 and is stale relative to the K.6–K.29 separate research notes. Do not advance without reconciling those notes with queue and site.
- `main` catalog `frontend/src/data/scores/catalog.json` blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b; PR branch catalog blob df20cbef1ccde3abdba50049318622dfdf6be761. Literal `K.30` and `K.31` absent in both; main catalog DOES contain `62273` somewhere, so file-ID overlap requires inspecting its record before asserting absence or duplication. PR catalog has neither `62273` nor `62275` as literal strings. This is NOT a complete Work/Edition/ScoreAsset or SHA-256 reconciliation.
- `main` `frontend/next.config.ts` blob 764e9b2f6ab67645a38e9028e5c5cd4bd06468cc: `NEXT_PUBLIC_SITE_URL` fallback empty; GitHub Pages preview path `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` was inaccessible at check time. Production URL and live score/detail/PDF publication states unverified. Do not infer unpublished or published.

## K.30 — F major, Op.4 No.5, violin and piano, two movements
IMSLP work URL: https://imslp.org/wiki/Violin_Sonata%2C_K.30_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig, 1879, Mozarts Werke Serie XVIII Bd.1 No.15, plate W.A.M.30: complete keyboard/violin score **#62273** (6 pp), separate violin **#62274** (2 pp). Series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; individual work editor unknown. Historical source; score+part same listed edition, actual PDF content and completeness unverified.
- Alternate scan **#467441** score (5 pp), **#467442** violin (2 pp), listing marked EU; scan/edition identity relative to Breitkopf needs verification, do not count as an independent edition without evidence.
- Bärenreiter Neue Mozart-Ausgabe (NMA VIII/23), Kassel, 1964, Eduard Reeser: score **#422014** (5 pp), no matching separately listed violin file verified. Critical scholarly reference, not automatically redistribution-cleared; IMSLP shows Non-PD US. Do not combine with Breitkopf part as a verified same-edition set.
- Unknown: PDF page completeness, independent piano-only part, notation legibility, file hash duplicates, Japan/other territories' rights.

## K.31 — B-flat major, Op.4 No.6, violin and piano, two movements
IMSLP work URL: https://imslp.org/wiki/Violin_Sonata%2C_K.31_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig, 1879, Mozarts Werke Serie XVIII Bd.1 No.16, plate W.A.M.31: complete score **#62275** (8 pp), separate violin **#62276** (2 pp). Same Serie XVIII editorial committee; individual editor unknown. Metadata supports a same-edition candidate pair, PDF uninspected.
- Alternate scan **#467443** score (7 pp), **#467444** violin (2 pp), EU marking; do not assume independent edition or NMA association without proof.
- Bärenreiter NMA VIII/23, Kassel, 1964, Eduard Reeser: score **#422015** (7 pp), standalone matching violin file not identified. Scholarly reference only, rights not cleared; IMSLP shows Non-PD US.
- Unknown: independent piano-only part, score/part movement completeness, quality, file hashes, Japan/other territories' rights.

## Reconciliation and next action
- New Work candidates: **0**; existing queue records reviewed: **2**; score IDs identified from IMSLP metadata: **6** (three per work); separate violin IDs: **4** (two per work); no PDF assets verified complete.
- Investigate main catalog's `62273` occurrence before any queue status change. Compare normalized titles/catalog IDs and Work/Edition/ScoreAsset records, not only literal matching.
- Review K.6–K.29 research notes and integrate without destructive overwrite. Queue cursor unchanged intentionally because the shared JSON is actively edited by Claude and live reconciliation remains incomplete.
- Next sequential work after reconciling queue: K.301/293a (K.30 and K.31 already queued). Check the actual cursor before proceeding.
- Rights status remains unknown, quality unverified, publication unverified. No PDF downloads, rights changes, deployment, or main push.
