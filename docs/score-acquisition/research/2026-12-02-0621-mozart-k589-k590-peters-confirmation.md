# IMSLP / GitHub reconciliation — Mozart K.589 / K.590 (2026-12-02 06:21 JST)

## Scope and source separation
- Research time: 2026-12-02 06:21 JST.
- GitHub main: CLAUDE.md and docs/workflow.md fetched. main is authoritative; do not push directly.
- Collection PR: #10 (open branch coordination/gpt-claude-score-queue), docs/score-acquisition/README.md fetched.
- Collection queue: docs/score-acquisition/queue.json blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce` returned **empty content** through GitHub fetch_file; do not interpret as an empty queue. Previous runs reported 196 entries and cursor K.458, but **not reverified in this run**. No queue mutation or cursor advancement.
- Published website: production domain not established from inspected docs; deployment and live work/detail/PDF pages not verified. Site-to-main-to-PR reconciliation **incomplete**. No inference of unpublished/published status; no Claude change detection confirmed.

## Verified IMSLP work pages and metadata (page listing only; PDF files NOT downloaded)
1. Mozart, String Quartet No.22 in B-flat, K.589, four movements, 2 violins/viola/cello.
   Work: https://imslp.org/wiki/String_Quartet_No.22_in_B-flat_major%2C_K.589_%28Mozart%2C_Wolfgang_Amadeus%29
   - Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, score #64148; series editors listed but individual editor unspecified. Historical collected edition; score scan/contents untested.
   - C.F. Peters, Leipzig, ca.1882, Quartette Band 1 No.9, plate 6686, editors Andreas Moser and Hugo Becker: Violin I #01890 (6pp), Violin II #01891 (6pp), Viola #01892 (6pp), Cello #01893 (6pp). Four distinct parts identified on page, not inspected in PDF.
   - Bärenreiter 1961 Neue Mozart-Ausgabe, editor Ludwig Finscher: score #484902; #484903 is explicitly a **one-page fragment**, not a substitute full score. Edition and jurisdictional rights need review.
   - Gory 2010 typeset: score #53483, parts #53484/#53485/#53486/#53487; IMSLP labels CC BY 3.0; attribution/actual file terms require independent check.
2. Mozart, String Quartet No.23 in F, K.590, four movements, 2 violins/viola/cello.
   Work: https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
   - Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, score #64149; individual series editor unspecified.
   - C.F. Peters, Leipzig, ca.1882, Quartette Band 1 No.10, plate 6686, editors Andreas Moser and Hugo Becker: Violin I #01894 (8pp), Violin II #01895 (7pp), Viola #01896 (7pp), Cello #01897 (6pp). **All four individual parts confirmed in IMSLP listing this run**.
   - Bärenreiter 1961 Neue Mozart-Ausgabe, editor Ludwig Finscher: score #484904, rights unapproved.
   - Holograph manuscript score #641159, source identification/legibility not inspected.

## Edition / completeness cautions
- Peters four-part sets for both K.589 and K.590 are **listing-identified**; page counts are listing metadata, not PDF content verification.
- Breitkopf and Bärenreiter scores are **different editions** from Peters parts. Do not label these combinations same-edition or complete_verified.
- Edition reliability: historical Breitkopf/Peters editions provide recognizable publication provenance; Bärenreiter is a scholarly edition, but legal status is **not** inferred from editorial reputation. Gory is a modern typeset with listed CC license, not independently validated.
- set_completeness=unverified; score_part_edition_match=different_edition for Breitkopf/Peters and Bärenreiter/Peters combinations; rights_status remains unchanged/unknown; no approval.
- Outstanding: actual PDF identity, all movements, page order, print quality, notation differences, same-edition score for Peters, Japanese redistribution rights, PDF hashes, live site presence, queue duplicate check, current cursor, Claude modifications.

## Queue action and next step
- New queue candidates: **0**; existing queue entry count/duplicate status unverified due to empty connector response; avoid destructive edits.
- Existing works re-researched: **2**. IMSLP-listed score IDs: K.589 #64148/#484902/#53483, K.590 #64149/#484904/#641159 (6); identified individual parts: K.589 Peters 4 and Gory 4, K.590 Peters 4 (12); actual PDF inspections 0.
- Next run: recover queue content and cursor, inspect main's score catalog and deployment configuration, identify canonical production URL and verify public work pages/PDF references, then resume canonical ordering without duplicate addition.
- No PDFs downloaded, rights changed, deployment/publication, or main push.
