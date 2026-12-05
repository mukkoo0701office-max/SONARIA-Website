# Mozart K.589 / K.590 — metadata and catalog audit (2026-12-02 18:17 JST)

## Source separation
- GitHub main: `frontend/src/data/scores/catalog.json`, blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`, 203 works; no K.589/K.590 catalog number match in parsed work records.
- Working PR #10: same catalog path, blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`, 156 works; no K.589/K.590 catalog number match in parsed work records. A 47-work count difference is **not** evidence of publication/removal; full item-level comparison pending.
- PR queue: `docs/score-acquisition/queue.json`, blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`, 196 items. Both works already present: `mozart-string-quartet-no22-k589-breitkopf-1882` and `mozart-string-quartet-no23-k590-breitkopf-1882`; status `research_needed`. Cursor remains K.458. No duplicate items added.
- Production: `CLAUDE.md` describes Sakura Rental Server as production and GitHub Pages as preview; canonical production domain not established. Live score list, detail pages, PDF references and deployed version **not verified**. Do not infer publication status from repository catalog.
- Checked at 2026-12-02 18:17 JST. PR head before writing: `c19c86ef5a58078980abefad1bc8a4c1e63a9e9a`.

## K.589 — Mozart String Quartet No.22 in B-flat major
Source: https://imslp.org/wiki/String_Quartet_No.22_K.589_%28Mozart%2C_Wolfgang_Amadeus%29
- Original scoring: violin I, violin II, viola, cello; four movements.
- #428121: complete score, Johann André, Offenbach, c.1824, plate 4789; editor not stated. Historic source, PDF and rights unverified.
- #64148: complete score, Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Series XIV, plate W.A.M. 589; series editors listed but individual editor not established. Historical collected edition; PDF uninspected.
- #484902: complete score, Bärenreiter Neue Mozart-Ausgabe, Ludwig Finscher; modern scholarly edition, country-specific edition rights and PDF completeness unverified.
- Earlier research identifies parts #01890–#01893; this run did not independently establish the exact publisher/edition association of each part. No same-edition score/part match established.

## K.590 — Mozart String Quartet No.23 in F major
Source: https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
- Original scoring: violin I, violin II, viola, cello; four movements.
- #641159: autograph/holograph manuscript complete score, no publisher or editor; historical primary source, scan completeness unverified.
- #64149: complete score, Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Series XIV, plate W.A.M. 590; series editors listed but individual editor unspecified; historical collected edition.
- #484904: complete score, Bärenreiter Neue Mozart-Ausgabe, 1961, Ludwig Finscher; scholarly critical edition; rights of edition/commentary require jurisdiction-specific review.
- #01803: complete score listed; publisher/editor not established in this run.
- Original-instrument four-part set (Vn I, Vn II, Va, Vc): not identified with reliable file-to-edition mapping this run. This means **unverified**, not absent. Do not treat arrangements as original parts.

## Quality, rights and next steps
- IMSLP metadata/listing checked; **no PDFs downloaded**, no page-by-page inspection, no scan integrity or printability validation, no SHA-256 comparison.
- Score/part edition match = unknown; set completeness = unverified; each of four original parts remains unverified as a matched set.
- Japanese reproduction/distribution rights and any editorial contributions = unknown; no rights approval or public deployment.
- Continue at official queue cursor K.458 until site/catalog reconciliation and existing edition dedup are resolved; then examine missing same-edition parts and proceed in catalogue order.
- This file is research evidence only; queue statuses and cursor deliberately unchanged to avoid overwriting Claude work.
