# Mozart K.575 / K.590 — edition and site reconciliation (2026-12-02 21:20 JST)

## Provenance and status
- PR #10: open at inspection; branch `coordination/gpt-claude-score-queue`; main and PR are distinct snapshots.
- Read main `CLAUDE.md` and `docs/workflow.md`; read PR branch `docs/score-acquisition/README.md` and `queue.json` (blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce). The acquisition files were absent from main at inspection.
- Queue cursor: Mozart / string_quartet / next K.458. Do not advance: prior works and edition-level inventory have not been fully reconciled. Existing queue entries mean **zero new work candidates** this run.
- Frontend config: `frontend/next.config.ts` on PR branch sets `NEXT_PUBLIC_SITE_URL` to empty by default; preview is GitHub Pages and production is Sakura. A confirmed canonical production URL and complete live site / PDF reference reconciliation are unavailable. No claim of live publication or absence.
- Catalog on PR branch `frontend/src/data/scores/catalog.json` was accessible, but full work/edition/asset comparison with current main and live production was not completed. Claude changes remain unverified. Do not infer status from counts.

## IMSLP source metadata (not PDF inspections)
### K.575 — String Quartet No.21 in D major
Source: https://imslp.org/wiki/String_Quartet_No.21_in_D_major%2C_K.575_%28Mozart%2C_Wolfgang_Amadeus%29
- Original instrumentation: violin I, violin II, viola, cello; four movements.
- Gory 2010, editor/publisher Gory: score **#53478** (35 pp); violin I **#53479** (13 pp), violin II **#53480** (13 pp), viola **#53481** (13 pp), cello **#53482** (11 pp). All five are listed as Gory engraving, hence plausible same-edition set; *not* page-by-page verified. IMSLP lists CC BY 3.0; Japanese republication rights, license attribution and any third-party additions still require review.
- C.F. Peters ca.1882, editors Andreas Moser and Hugo Becker: violin I **#01886**, violin II **#01887**, viola **#01888**, cello **#01889**; no matching Peters score established here. Do not combine with Gory score as a verified same-edition set.
- Bärenreiter / Ludwig Finscher (1961): **#484900** full score; **#484901** is *fragment*, not complete score. Critical-edition copyright questions unresolved.

### K.590 — String Quartet No.23 in F major
Source: https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
- Original instrumentation: violin I, violin II, viola, cello; four movements.
- Gory 2010, editor/publisher Gory: score **#53488** (41 pp), violin I **#53489** (15 pp), violin II **#53490** (13 pp), viola **#53491** (13 pp), cello **#53492** (12 pp). Same publisher/editor metadata, not PDF-verified.
- Breitkopf & Härtel, 1882, *Mozarts Werke* Series XIV, score **#64149** (20 pp); series editors named, exact editor for work unspecified. No corresponding part set verified.
- Bärenreiter / Ludwig Finscher, 1961, critical score **#484904** (36 pp); no corresponding part set verified; edition rights unresolved.
- Autograph manuscript score **#641159** (26 pp), not a publication-edition match to Gory parts.

## Risk / next actions
1. Reconcile current main catalog work IDs, edition IDs and PDF assets against PR queue; compare with live pages only after official production URL is verified. Explicitly record published/removed/replaced items before modifying queue status.
2. Audit K.458 onward according to cursor, including original four-part instrumentation and edition-level duplicate checks; do not register already queued editions as new candidates.
3. Validate exact PDF contents, all movements, part labels, legibility, publisher/editor and licensing in Claude review, not in GPT research.
4. No PDF downloads, rights approvals, status promotions, site deployment or direct main push occurred in this research.
