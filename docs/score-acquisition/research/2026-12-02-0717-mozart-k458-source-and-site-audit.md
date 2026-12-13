# SONARIA score research — 2026-12-02 07:17 JST

## Snapshot / provenance
- Main: GitHub tree SHA `fcfd6b804c1bb95334cef748e81a05163a143ba4` (read 2026-12-02 07:17 JST); `CLAUDE.md`, `docs/workflow.md` read.
- Research PR: [#10](https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10) open; branch head SHA `c83e50ccd79988e6992e12e2c7f6aec019a835dd` at check time; `docs/score-acquisition/README.md` read.
- Queue: `docs/score-acquisition/queue.json` blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`; fetch_file returned empty body; raw fetch rejected as oversized. **Queue contents, duplicate status, formal cursor, and candidate count cannot be verified this run.** No queue mutation.
- Preview URL from `.github/workflows/preview-pages.yml`: https://mukkoo0701office-max.github.io/SONARIA-Website/ . Web access failed on 2026-12-02 07:17 JST. This is a preview, **not verified production site**. Production URL and live published score/PDF inventory not verified. No published/unpublished inference.
- Main tree contains `frontend/public/scores/` preview JPG folders, but these do not prove PDF publication or work catalog membership. Full main catalog and PDF references not cross-checked.

## IMSLP research (Mozart string quartet, formal queue cursor not advanced)
**K.458** — String Quartet No.17 in B-flat major, for violin I, violin II, viola, cello; four movements. Work URL: https://imslp.org/wiki/String_Quartet_No.17%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29

| IMSLP file ID | Type (IMSLP listing) | Publisher / editor | Evidence / status |
|---|---|---|---|
| #64140 | Complete score, 16 pp | Leipzig: Breitkopf & Härtel, 1882, *Mozarts Werke*, Serie XIV; series editors include Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; exact editor unspecified | IMSLP work listing, metadata only; scanned PDF not downloaded or inspected |
| #178854 | Complete score, 36 pp | Leipzig: A. Payne's Musikverlag, n.d., plate 34; editor unknown | IMSLP work listing, metadata only; scanned PDF not downloaded or inspected |

Edition reliability: Breitkopf historical complete edition is identifiable, but edition choice and scan legibility remain unverified. A. Payne's edition has a clear imprint but editor/date unconfirmed. Neither is approved for redistribution.
Part inventory: violin I, violin II, viola, cello all **unverified** for these two editions. Do not mark set complete. Score-part edition match unknown.

Other source: https://imslp.org/wiki/Quartette_f%C3%BCr_2_Violinen%2C_Viola_und_Violoncello_%28Mozart%2C_Wolfgang_Amadeus%29 (Peters collection, editors Andreas Moser / Hugo Becker, includes K.458; individual file IDs and matching parts not verified here).

## Reconciliation and next steps
- New queue entries: **0**. This is an evidence-only report; K.458 may already exist in the unread queue.
- Duplicate checks against queue and live published editions: **blocked**, not completed. No status/cursor edits.
- Next: recover full queue via safe size-aware access, confirm formal cursor, inspect main work/edition/asset data, and compare with reachable live production site. Then verify K.458 individual parts and complete same-edition set before adding any candidate.
- No PDFs downloaded; no rights or quality approval; no deployment or main push.
