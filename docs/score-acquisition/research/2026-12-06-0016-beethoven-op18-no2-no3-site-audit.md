# SONARIA candidate edition/site audit — 2026-12-06 00:16 JST

Research only. No PDF fetched; no rights or quality approval; no publication or main push.

## Repository and publication separation
- PR #10 is OPEN, branch coordination/gpt-claude-score-queue; head at read: 7fadbdd11f3a2293b4067b58d97e45a63f064479.
- queue.json blob c042a4696cfcf5638223b4649c62d043a4fdd5e2: 196 entries. Existing Beethoven Op.18 No.2 and No.3 records; **zero new work entries**. Cursor still Mozart/string_quartet, K.590; inconsistent with subsequent research, left unchanged rather than overwriting concurrent coordination.
- main catalog and PR catalog are distinct. Main catalog blob and branch catalog must be checked for edition IDs, aliases, asset URLs and PDF hashes before publication status is inferred. Full live comparison incomplete.
- Public preview attempted: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ ; inaccessible through retrieval. No verified canonical production site URL. Do not infer published or unpublished.
- Source file IDs below are IMSLP page metadata, NOT PDF inspection.

## Beethoven String Quartet No.2 in G major, Op.18 No.2
Work URL: https://imslp.org/wiki/String_Quartet_No.2%2C_Op.18_No.2_%28Beethoven%2C_Ludwig_van%29
Instrumentation: violin I, violin II, viola, cello; four movements.
- Breitkopf & Härtel, Leipzig, 1862, Ludwig van Beethovens Werke VI/1, plate B.38: full score **#973802** (18 pp), alternative monochrome 600dpi scan **#04756** (18 pp); individual editor not stated. Historical score; source metadata plausible, quality and contents unverified.
- Breitkopf & Härtel, Leipzig, 1886, Engelbert Röntgen, plate 16944: **complete parts #293213** (42 pp, converted to monochrome). Four parts are claimed as bundle, not individually PDF-verified. **Different edition** from 1862 full score; no same-edition complete set established.
- B. Schott's Söhne, Mainz, 1867, plate 49.2: violin I **#224892**, violin II **#224893**, viola **#224894**, cello **#224895**. Editor not identified. All four listed, score of same edition unlocated; page-by-page verification pending.
- G. Henle Verlag, Munich, 1962, Paul Mies, critical edition: full score **#880572**; violin I **#925646**, violin II **#925647**, viola **#925648**, cello **#925649**. Apparent edition family but score/parts edition match and territorial copyright require independent review; no approval.
- Gory typeset score **#21344** marked CC BY-NC 3.0; commercial republication cannot be presumed allowed. Not preferred without legal review.
- Jean André 1829 score **#274934** is a color scan, excluded under monochrome-first policy unless an acceptable alternative is unavailable.
Existing queue ID: beethoven-op18-no2-roentgen-breitkopf-parts. Retain status/rights unchanged; same-edition set **unverified**, score/parts **different edition** for existing chosen sources.

## Beethoven String Quartet No.3 in D major, Op.18 No.3
Work URL: https://imslp.org/wiki/String_Quartet_No.3%2C_Op.18_No.3_%28Beethoven%2C_Ludwig_van%29
Instrumentation: violin I, violin II, viola, cello; four movements.
- Breitkopf & Härtel, Leipzig, 1862, Beethoven Werke Serie 6, plate B.39: full score **#973803** (22 pp) or monochrome 600dpi **#04757** (22 pp); editor not identified. Two scans of same publication, not two editions.
- Breitkopf & Härtel, Leipzig, 1886, Engelbert Röntgen, plate 16945: complete parts **#293214** (47 pp, monochrome conversion). Distinct edition from 1862 score; individual parts and movement coverage unverified.
- G. Henle Verlag, Munich, 1962, Paul Mies: full score **#880573** (22 pp); territorial rights and critical apparatus not cleared.
- Jean André 1829 score **#274932** (15 pp), color scan: not first choice.
- Gory 2008 typeset full score **#21471**, marked CC BY 3.0 by IMSLP; edition identity, attribution conditions, quality and rights still require review.
- Separate historical violin I **#112709**, violin II **#112710**, viola **#112711**, cello **#112712** listed; publisher/editor for that group not verified in this pass. Do not combine with Breitkopf score as same-edition without evidence.
Existing queue ID: beethoven-op18-no3-roentgen-breitkopf-parts. Its recorded Henle score #880573 and Röntgen parts #293214 are different editions. Keep rights/status unchanged; set completeness unverified.

## Follow-up and limitations
- Both works already exist in queue: new candidates **0**, reaudited **2**, duplicated works skipped **2**.
- Identified metadata: score IDs 9 (No.2 five, No.3 four), individual part IDs 12 (No.2 eight, No.3 four), plus two complete-parts bundles. Counts are references, not validated assets.
- Need full main vs PR Work/Edition/ScoreAsset ID and PDF-reference comparison, and live site comparison. Main/branch publication or Claude changes not determined.
- PDF download, SHA-256 comparison, image quality, page order, movements, license in Japan and other jurisdictions, and human publication approval remain **unverified**.
- Next: Beethoven Op.18 Nos.4–5; also reconcile stale Mozart K.590 cursor with research chronology without overwriting Claude changes.
