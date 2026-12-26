# SONARIA IMSLP metadata reconciliation — 2026-12-03 04:21 JST

## Scope and provenance
- main: `CLAUDE.md`, `docs/workflow.md`, `frontend/next.config.ts` read 2026-12-03 JST.
- Working PR #10 branch `coordination/gpt-claude-score-queue`: `docs/score-acquisition/README.md`, `queue.json` read 2026-12-03 JST.
- Queue cursor remains Mozart/string_quartet, next K.458; 196 queue items. K.458, K.464, K.465 already have separate existing candidate records. **No new candidate records**.
- IMSLP work metadata (not PDF contents) checked: https://imslp.org/wiki/String_Quartet_No.17%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29 and https://imslp.org/wiki/String_Quartet_No.18%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29 .

## K.458 (2 violins, viola, cello; four movements)
- Breitkopf & Härtel, Leipzig, 1882, *Mozarts Werke* Serie XIV, editorial collective (individual attribution unspecified): **complete score #64140**, 16 pp; IMSLP describes 300dpi grayscale converted to 600dpi monochrome. Historic source, PDF and same-edition parts **not inspected/identified**.
- A. Payne's Musikverlag, Leipzig, undated, plate 34: **score #178854** (36 pp). Earlier research that associates this file with Bärenreiter is incorrect; distinguish by file ID and publisher.
- Bärenreiter, Kassel, 1962, Neue Mozart-Ausgabe, Ludwig Finscher: **critical score #482550**, 28 pp. Modern scholarly edition; reuse rights in Japan **unverified**.
- Gory, 2010, editor/publisher Gory: four individual parts **#53459 (Vn I), #53460 (Vn II), #53461 (Va), #53462 (Vc)**; Gory score **#53458** previously recorded, recheck score/part alignment before using. IMSLP displays CC BY 3.0 for Gory material; license compliance and any third-party material require review.
- Rick Henry, 2016: score **#438310**, parts **#438311–#438314**; IMSLP displays CC BY-NC-SA 4.0, **noncommercial restriction**. Not automatically eligible for SONARIA redistribution.

## K.464 (2 violins, viola, cello; four movements)
- Breitkopf & Härtel, Leipzig, 1882, *Mozarts Werke* Serie XIV: **complete score #64141** (18 pp), monochrome conversion indicated; exact individual editor unspecified.
- Bärenreiter, Kassel, 1962, Neue Mozart-Ausgabe, Ludwig Finscher: **complete score #482555** (34 pp). Scholarly/urtext label; Japanese rights and any editorial material not cleared.
- Gory, 2010: **complete score #53463** (43 pp), IMSLP CC BY 3.0. Four same-edition instrumental parts not established in this check.
- Separate scanned parts **#33165 Vn I, #33166 Vn II, #33167 Va, #33168 Vc**; uploader Carmar1791, original publisher/editor not established in this check. **Do not pair as same edition with #64141/#482555/#53463** without PDF inspection.

## Duplicate and publication reconciliation
- Existing queue records: `mozart-string-quartet-no17-k458-breitkopf-1882`, `mozart-string-quartet-no18-k464-breitkopf-1882`, `mozart-string-quartet-no19-k465-breitkopf-1882`. No duplicate record created.
- Site configuration: `NEXT_PUBLIC_SITE_URL` defaults to empty; production URL cannot be confirmed from this config. GitHub Pages is a preview route, **not proof of live publication**.
- Paths `frontend/src/data/catalog.json` and `frontend/data/catalog.json` returned 404 on main. This does **not** prove absence of a catalog elsewhere.
- **Published site, actual catalog location, all detail pages, site-hosted PDF references, and Claude publication/deletion/replacement differences NOT reconciled.** Do not classify works as unpublished on that basis.
- Main and PR are distinct snapshots; no production state inferred from either. No queue cursor/status change because publication-level duplicate checks are incomplete.

## Pending for Claude/human
1. Locate authoritative catalog and actual production URL from deployment settings; compare work IDs, edition IDs, file references and score/four parts against queue.
2. Verify each PDF's original instrumentation, all four movements, part coverage, legibility, publisher/editor and edition match; confirm source file permalinks individually.
3. Review Japanese redistribution rights, including modern editorial contributions and CC licenses. Rights and quality remain **unverified**; no approval or publication.
4. Resolve any conflicting prior K.458 #178854 attribution by source file ID; avoid destructive edits to shared queue.

**No PDFs downloaded, rights status changed, main pushed, or pages published.**
