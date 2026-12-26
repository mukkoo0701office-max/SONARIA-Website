# SONARIA score acquisition audit — 2026-12-02 04:19 JST

## Sources and isolation
- main: CLAUDE.md blob 419efc25bc357971e7d35d6412e898a36da7c71a; docs/workflow.md blob 7f310350e1229643ed4eaf14e6ee97982df60937; frontend/next.config.ts blob 764e9b2f6ab67645a38e9028e5c5cd4bd06468cc; catalog.json blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b (partial fetch only).
- Working PR #10 (open): coordination/gpt-claude-score-queue, README blob 82a541a49bdbb37590968cdf84f33f00381ea4bd; queue.json blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce, fetched in full via Git blob endpoint.
- Queue: 196 items; cursor remains Mozart/string_quartet, last_work 'K.428/421b metadata audited; next K.458'. K.589 and K.590 already present as research_needed (IDs mozart-string-quartet-no22-k589-breitkopf-1882 and mozart-string-quartet-no23-k590-breitkopf-1882). No duplicate candidate added, no cursor/status mutation.
- Preview URL https://mukkoo0701office-max.github.io/SONARIA-Website/ inaccessible from web lookup on 2026-12-02 04:19 JST. Canonical production URL not established: next.config.ts NEXT_PUBLIC_SITE_URL defaults to empty string. Live publication, detail pages, actual PDF references and Claude's publication changes NOT verified. Do not infer absent/present from branch catalog.

## Verified IMSLP page-level evidence (not PDF inspection)
Instrumentation for both: violin I, violin II, viola, cello; four movements.
- K.589 B-flat major: https://imslp.org/wiki/String_Quartet_No.22_K.589_(Mozart,_Wolfgang_Amadeus)
  - Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, score #64148, editor Series XIV committee (individual editor unspecified).
  - Bärenreiter, Neue Mozart-Ausgabe, Ludwig Finscher, 1961, score #484902 (critical/urtext; national copyright/reprint status requires separate verification).
  - C.F. Peters part scans #01890 violin I, #01891 violin II, #01892 viola, #01893 cello; editor/publisher details for those individual scans require edition-page recheck. All four file IDs independently listed under instrument labels on IMSLP. Do not claim same-edition match to Breitkopf score.
  - Gory score #53483 (modern typesetting, CC BY 3.0 indicated on IMSLP), no PDF verification; distinguish from historical editions.
- K.590 F major: https://imslp.org/wiki/String_Quartet_No.23_K.590_(Mozart,_Wolfgang_Amadeus)
  - Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, score #64149, Series XIV committee (individual editor unspecified).
  - Bärenreiter, Neue Mozart-Ausgabe, Ludwig Finscher, 1961, score #484904; copyright territory check required.
  - Autograph manuscript #641159, score, no individual playing parts.
  - Earlier reported Peters part IDs #01894–#01897 remain UNVERIFIED in this audit, not promoted to confirmed.
- Both works: all editions, page completeness, part-to-score edition matching, scan quality, Japanese redistribution rights and public status remain unverified. Do not download PDFs, approve rights, or publish.

## Reconciliation / next action
- Queue's K.589 and K.590 records already exist; no new candidate, duplicate skip 2 works. Page-level identification this run: 2 Breitkopf scores, 2 Bärenreiter scores, 1 autograph score, 1 Gory score, and 4 K.589 part IDs. These are metadata findings, not inspected PDFs.
- Reconcile K.458 cursor first, then existing K.464/K.465/K.499/K.575/K.589/K.590 entries and latest main vs PR catalog, including edition IDs and actual PDF asset URLs; use full catalog blobs rather than truncated fetch.
- No changes to queue.json, rights_status, catalog, public site, or main. This is a non-destructive research note only.
