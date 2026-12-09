# SONARIA IMSLP / catalog reconciliation — 2026-12-01 05:18 JST

## Scope and safe status
- Branch: coordination/gpt-claude-score-queue; existing PR #10 open when checked.
- main commit at check: b882be08bca1aa1b3cf082517c7744f1a457c42c
- collection branch commit before write: 6b72b26b721eac788a8b526e0560c76ffb22ede1
- queue.json blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce: 196 records; cursor remains Mozart / string_quartet / K.428 completed, K.458 next.
- No queue entry added: K.172 and K.173 already exist. No rights changes, downloads, publishing or PDF inspection.

## IMSLP source cross-check (metadata only)
1. Mozart K.172, B-flat major, quartet (Vn I, Vn II, Va, Vc):
   - https://imslp.org/wiki/String_Quartet_No.12_in_B-flat_major%2C_K.172_%28Mozart%2C_Wolfgang_Amadeus%29
   - Breitkopf & Härtel, 1882, Mozarts Werke XIV collective editors (individual editor not identified), complete score #64134, plate W.A.M.172.
   - NMA/Bärenreiter, 1966, Füssl/Plath/Rehm, score #481980; Gory, 2010, score #53433, CC BY 3.0 as labeled by IMSLP.
   - Existing queue identifies Breitkopf parts #178850–178853 and separately warns that #01850–01853 are C.F. Peters (Moser/Becker), not Breitkopf. Retain that distinction. No PDF pages inspected; matching edition and all movement content remain subject to Claude inspection.
2. Mozart K.173, D minor, quartet (Vn I, Vn II, Va, Vc):
   - https://imslp.org/wiki/String_Quartet_No.13_in_D_minor%2C_K.173_%28Mozart%2C_Wolfgang_Amadeus%29
   - Breitkopf & Härtel, 1882, collective editors (individual editor not identified), complete score #64135.
   - Bärenreiter/NMA, 1966, Füssl/Plath/Rehm, score #481981; #481982 is *only* the earlier version of the final movement, not a complete score.
   - Gory, 2010, score #53438, CC BY 3.0 as labeled by IMSLP.
   - Existing queue lists C.F. Peters (Moser/Becker) separate parts #01854–#01857; do not assume these match the Breitkopf score edition.
   - Physical legibility, complete movement coverage, publisher/editor accuracy at PDF level, edition matching, legal reuse in Japan and overseas all unverified.

## Website / main / working branch separation
- Main latest ref was checked independently. Working branch ref and queue blob were checked independently.
- main frontend/next.config.ts uses NEXT_PUBLIC_SITE_URL default empty; this does not establish a production domain. Preview path is described as GitHub Pages; do not infer that it is currently deployed.
- Public-site catalog/details/PDF references: **not verified this run**. No claim of published/unpublished status.
- Full current main catalog and working branch catalog were **not diffed this run**; no Claude change attribution or status migration.
- Queue records for K.172 and K.173 already exist; this report adds only metadata cross-check and preserves their existing statuses.
- Continue at queue cursor K.458 after complete main/branch/public reconciliation. Avoid rewriting queue until conflict-safe reconciliation is possible.

## Policy
Research only. IMSLP labels are not rights approvals. No PDF retrieval, rights approval, quality approval, publication, or main push.
