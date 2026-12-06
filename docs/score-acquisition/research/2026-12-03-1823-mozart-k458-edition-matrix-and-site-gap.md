# Mozart K.458 — edition/part verification and three-way reconciliation (2026-12-03 18:23 JST)

## Scope and evidence
- Read main: CLAUDE.md, docs/workflow.md, frontend/src/data/scores/catalog.json, frontend/next.config.ts.
- Read PR #10 branch: docs/score-acquisition/README.md, docs/score-acquisition/queue.json, frontend/src/data/scores/catalog.json.
- PR #10 open at inspection; head 34d4c937b39b5bf4233b55f729c17c0dbae4d0ed; main PR base 2305de2053711364e525adf88c70c3e8f7f50af3.
- Main has catalog.json (large catalog); working branch catalog contains 156 works; do not equate branch catalog with main or production.
- Main lacks docs/score-acquisition/README.md and queue.json (404): these live on the PR branch.
- Production host is Sakura per CLAUDE.md, but no confirmed production domain in checked configuration. GitHub Pages preview https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ was inaccessible on this run. **Production reconciliation incomplete**. No assumption about live publication or PDF availability.
- Branch queue contains 196 candidates. Cursor remains Mozart/string_quartet, after K.428/421b; next K.458. Existing K.458 candidate ID mozart-string-quartet-no17-k458-breitkopf-1882; **do not add duplicate**. Existing K.464 and K.465 records also present.

## IMSLP primary source
https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
Original scoring: violin I, violin II, viola, cello; 4 movements. The following are metadata identifications, **not PDF inspections**.

| Edition/source | Score | Violin I | Violin II | Viola | Cello | Publisher/editor | Match |
|---|---|---|---|---|---|---|---|
| Artaria first edition ca.1785 | not identified | #33157 | #33158 | #33159 | #33160 | Artaria & Co., plate 59; first edition | parts grouped, score unknown |
| C.F. Peters ca.1882 | not identified | #01870 | #01871 | #01872 | #01873 | Moser/Becker; plate 6686 | parts grouped, score unknown |
| Gory 2010 | #53458 | #53459 | #53460 | #53461 | #53462 | Gory; CC BY 3.0 shown on IMSLP | same named edition on page, contents unchecked |
| Rick Henry 2016 | #438310 | #438311 | #438312 | #438313 | #438314 | Rick Henry; CC BY-NC-SA 4.0 | same named edition, noncommercial restriction |
| Breitkopf & Härtel 1882 | #64140 | unknown | unknown | unknown | unknown | Mozarts Werke XIV; Series XIV editors, individual attribution uncertain | parts not matched |
| Jean André 1824 | #428115 | unknown | unknown | unknown | unknown | Jean André, plate 4783 | parts not matched |
| A. Payne | #178854 | unknown | unknown | unknown | unknown | A. Payne's Musikverlag, plate 34; editor unknown | parts not matched |
| Bärenreiter 1962 | #482550 | unknown | unknown | unknown | unknown | Ludwig Finscher, NMA VIII/20 | modern critical edition; rights unverified in Japan |

IMSLP separately lists autograph score #805769, not a print edition; fragment #482551 is one page, not a complete score. The IMSLP file numbers above are *source identifiers*, not confirmed downloadable assets or valid republication grants.

## Candidate decisions
- **0 new work/edition queue records**: K.458 already in queue, and these edition alternatives have been covered in earlier research; avoid duplicate.
- Existing K.458 Breitkopf score #64140 and Artaria/Peters/Gory/Rick Henry part groups have metadata evidence, but **no same-edition Breitkopf 4-part set identified**.
- Priority for Claude: compare Gory score and four parts page-by-page, check all four movements, editorial provenance, scan/notation clarity, Japan rights, and compare with first edition. Rick Henry is held for commercial republication pending permission.
- Main Work/Edition/ScoreAsset exact match and SHA-256 duplicate test are not complete; the public site was inaccessible. Do not conclude unlisted or unpublished from absent metadata alone.
- Rights: unknown/unapproved; quality: uninspected; source access: IMSLP HTML confirmed; PDFs: not downloaded; publication: prohibited by this task.
- Cursor unchanged until work/edition/live-site reconciliation supports advancement. No destructive change to queue.json or other Claude-maintained files.

## Safety and next action
Continue K.458 existing candidate enrichment only after checking current queue blob SHA and concurrent edits. Investigate confirmed Sakura production domain and verify live scores index/details/PDF references separately from main and PR. Do not alter rights_status, delete files, publish, or push main.
