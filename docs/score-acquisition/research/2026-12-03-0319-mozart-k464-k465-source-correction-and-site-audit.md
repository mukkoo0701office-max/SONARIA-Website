# SONARIA IMSLP metadata audit — 2026-12-03 03:19 JST

## Scope and provenance
- main: `CLAUDE.md`, `docs/workflow.md`, `frontend/next.config.ts` fetched during this run.
- working branch: `docs/score-acquisition/README.md` and `queue.json` fetched during this run; queue blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`, 196 items.
- Existing PR #10 is open. No new PR, no change to queue or cursor.
- Cursor: Mozart / string_quartet / K.428 metadata audited; next K.458. Existing K.458, K.464, K.465 entries are research_needed. These are **not new works**.
- IMSLP pages checked: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29 and https://imslp.org/wiki/String_Quartet_No.19_in_C_major%2C_K.465_%28Mozart%2C_Wolfgang_Amadeus%29

## K.464, String Quartet No.18 in A major
- Instrumentation: violin I, violin II, viola, cello; four movements (IMSLP work metadata).
- IMSLP lists individual scanned parts #33165 (Vn I), #33166 (Vn II), #33167 (Va); Vc ID **not reverified in this run**. Scanner uploader Carmar1791, publisher/editor **not confirmed from checked excerpt**.
- Prior research refers to Breitkopf & Härtel (1882) #64141, Bärenreiter/Finscher #482555, Gory #53463. Treat these identifiers as **prior-recorded, not independently reverified this run**. Edition-to-parts match unresolved.
- Quality and edition reliability: historical or scholarly labels alone do not establish correct engraving, complete movements, or matching parts. PDF uninspected; Japan redistribution rights unknown.

## K.465, String Quartet No.19 in C major
- Instrumentation: violin I, violin II, viola, cello; four movements.
- **Important metadata correction**: IMSLP current work page labels **#428117** as Johann André, Offenbach, circa 1824, *Partitions des 10 principaux quatuors*, plate 4786. Earlier research described #428117 as Breitkopf & Härtel (1882); that attribution must NOT be relied on. The **Breitkopf & Härtel (1882)** complete score is **#64142** (600dpi monochrome converted scan; Series XIV editorial collective, exact editor not identified).
- **#482556**: Bärenreiter-Verlag, *Neue Mozart-Ausgabe*, 1962, Ludwig Finscher, scholarly/urtext complete score; editorial copyright and redistribution require separate review.
- **#53468**: Gory, editor/publisher Gory, 2010, typeset complete score, CC BY 3.0 indicated by IMSLP; attribution requirements and local reuse rights still require review.
- **#838487**: autograph manuscript scan, 1785, 24 pp, British Library source; manuscript scan rights and practical quality unverified.
- Original string parts **#33169, #33170, #33171, #33172** listed for violin I, violin II, viola, cello respectively; scanner uploader Carmar1791; publisher/editor not established in this run. Do not pair automatically with Breitkopf score.
- Other prior-identified Peters/Moser-Becker, Bärenreiter/Finscher, Gory part sets need individual revalidation and edition matching before intake.
- Source: https://imslp.org/wiki/String_Quartet_No.19_in_C_major%2C_K.465_%28Mozart%2C_Wolfgang_Amadeus%29

## Three-way inventory audit (NOT complete)
- **Public production site**: `NEXT_PUBLIC_SITE_URL` defaults to empty in main `frontend/next.config.ts`; the deployed production URL was not established, so live score listings, details, PDF links, and actual publication state are **unverified**.
- **main**: workflow/configuration inspected, but a complete inventory of work/edition/assets was not obtained this run. No assertion of absence or presence of K.464/K.465 on main.
- **PR branch**: queue inspected; K.458/K.464/K.465 already recorded, hence no duplicate candidates added. Existing catalog and PDF references on PR branch not fully reconciled with main.
- **Claude changes**: additions, removals, replacements and publication transitions **not established** from available evidence. Do not infer them from previous inventory counts.
- **Next**: locate authoritative Work/Edition/ScoreAsset and published PDF inventory; compare exact IDs and edition keys against main, PR, and live site before changing queue status or cursor. Reconcile K.465 #428117 metadata correction with existing queue record carefully using fresh blob SHA and non-destructive merge.

## Safety
No PDF downloaded; no rights or quality approval; no publication or deployment; no main push. All edition identity, page completeness, monochrome legibility, and Japan redistribution remain unapproved unless explicitly verified.