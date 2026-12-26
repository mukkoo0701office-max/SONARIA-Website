# SONARIA score acquisition: K.589/K.590 cross-source reconciliation (2026-12-02 02:15 JST)

## Scope and evidence boundaries
Read `CLAUDE.md`, `docs/workflow.md`, `docs/score-acquisition/README.md` on the collection branch. The `queue.json` blob SHA was `3d321923ef5dc499fa70bdc2290999cb30dab8ce` but the GitHub connector returned **empty content**. Thus no reliable queue-item duplicate or cursor verification was possible; **do not advance cursor or assert unlisted status**. The main branch returned 404 for this queue path, which is distinct from the collection PR.

## IMSLP source-page metadata (not PDF validation)
- K.589, Mozart String Quartet No.22, B-flat major, 4 movements, Vn I/Vn II/Va/Vc. Work page: https://imslp.org/wiki/String_Quartet_No.22_in_B-flat_major%2C_K.589_%28Mozart%2C_Wolfgang_Amadeus%29
  - Complete score IMSLP #64148: Breitkopf & Härtel, Leipzig 1882, *Mozarts Werke*, Serie XIV, vol. 2, plate W.A.M. 589; series editors listed (Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee), individual editor **not specified**. Historical collected edition; scan not inspected.
  - Complete score IMSLP #484902: Bärenreiter scholarly/Urtext score; editor/publishing specifics and Japanese rights **require separate verification**.
  - Individual parts reported in earlier audit as Peters/Moser-Becker #01890–#01893 and Gory #53484–#53487 with Gory score #53483. These **previously reported file IDs are not independently reverified in this run**. No same-edition set accepted.
- K.590, Mozart String Quartet No.23, F major, 4 movements, Vn I/Vn II/Va/Vc. Work page: https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
  - Complete score IMSLP #64149: Breitkopf & Härtel, Leipzig 1882, *Mozarts Werke*, Serie XIV, vol. 2, plate W.A.M. 590; series editors as above, individual editor unspecified.
  - Complete score IMSLP #641159: holograph manuscript, no publisher/editor; source evidence, not a performance part set.
  - Bärenreiter scholarly edition: editor Ludwig Finscher, Neue Mozart-Ausgabe VIII/20, vol. 3, Kassel 1961, plate BA 4526; file identifier **not reverified**.
  - Earlier audit reported Peters/Moser-Becker parts #01894–#01897 and Gory #53489–#53492, Gory score #53488; **not independently reverified this run**.

## Edition and asset judgments
- Score identification: K.589 #64148, #484902; K.590 #64149, #641159. Four page-listed score files; the manuscript is not an edition.
- Individual parts: 0 independently reverified this run; 8 earlier-reported part file IDs pending recheck.
- `score_part_edition_match=unknown`; `set_completeness=unverified`; `rights_status=unknown`. PDF not downloaded or examined. The Bärenreiter scholarly status does **not** establish permission to redistribute in Japan.
- Both works may already be in queue (previous audits reported a 196-entry queue). Do not create new candidate records without current queue and main/public inventory verification.

## main vs collection branch vs public deployment
- Main `frontend/next.config.ts` SHA `764e9b2f6ab67645a38e9028e5c5cd4bd06468cc`: `NEXT_PUBLIC_SITE_URL` defaults to empty; GitHub Pages is configured as a preview base path only. No verified canonical production domain.
- Main `docs/score-acquisition/queue.json`: 404, as opposed to the collection branch's existing blob SHA. Not evidence that production has no scores.
- Public preview `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` could not be accessed in this run. Public score listing, detail pages, on-site PDF references and Claude publication changes: **reconciliation incomplete**.
- Review status: PR #10 found by GitHub open-PR search; reused existing branch. This report adds no new queue records and does not change publication status or main.

## Next action
Recover full queue via GitHub blob/raw endpoint or connector paging, cross-check K.589/K.590 work and edition identifiers and actual published assets, then investigate the next unprocessed item according to queue cursor and composer/category order. Do not infer publication from IMSLP listings.
