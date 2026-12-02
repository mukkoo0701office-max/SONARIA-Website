# Mozart K.575 / K.590: Gory complete-parts crosscheck and main/live audit
Checked: 2026-12-02 20:24 JST (IMSLP web results, GitHub connector). Research only; no PDF obtained, no rights approval, no publication.

## Sources and complete instrumentation
- K.575 (D major, 1789), original quartet 2 violins, viola, cello, four movements: https://imslp.org/wiki/String_Quartet_No.21_in_D_major%2C_K.575_%28Mozart%2C_Wolfgang_Amadeus%29
- K.590 (F major, 1790), original quartet 2 violins, viola, cello, four movements: https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29

### K.575 Gory (2010), editor/publisher Gory
- Complete score #53478 (35 pp); Violin 1 #53479 (13 pp); Violin 2 #53480 (13 pp); Viola #53481 (13 pp); Cello #53482 (11 pp). IMSLP metadata lists CC BY 3.0. Score and four parts are *listed* under Gory; physical PDF contents, movement completeness and license compliance remain unchecked. This is a stronger same-edition *metadata* grouping than the previously recorded Peters parts #01886–#01889, which are a different edition.
- Alternate historical Peters parts #01886–#01889, editor Andreas Moser / Hugo Becker, C.F. Peters, Leipzig, circa 1882, plate 6686; do not pair as same edition with Gory score.
- Alternative score: Bärenreiter / Ludwig Finscher NMA 1961 #484900 (28 pp); #484901 is a **fragment**, not a complete score. Rights of critical edition and editorial additions require independent Japanese review.

### K.590 Gory (2010), editor/publisher Gory
- Complete score #53488 (41 pp); Violin 1 #53489 (15 pp); Violin 2 #53490 (13 pp); Viola #53491 (13 pp); Cello #53492 (12 pp). Metadata-level same-edition group, **not** verified complete PDF set. 
- Alternative historical Breitkopf & Härtel 1882 score #64149 (20 pp), Mozarts Werke series XIV, editor names include Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee (exact individual editor unspecified). NMA Bärenreiter / Finscher 1961 #484904 (36 pp). Holograph #641159. Peters/Moser-Becker separate parts #01894–#01897 must not be assumed same edition as those scores.
- Quality: editorial provenance of Gory is self-published typesetting, not independently verified critical edition. Compare against historical/urtext witnesses before preference. No scan inspection.

## Duplicate / cursor / site reconciliation
- Existing PR #10 branch coordination/gpt-claude-score-queue is open at inspection. Queue blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`, existing cursor Mozart/string_quartet, next K.458; previously audited K.575 and K.590 are not added as new works. Queue count from prior runs: 196 (not independently recounted in this note).
- Main branch `frontend/src/data/scores/catalog.json` fetched (blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`), but full catalog item-level match for K.575/K.590, editions, score asset URLs and PDF references not completed. No publication claim.
- Main `frontend/next.config.ts` fetched (SHA `764e9b2f6ab67645a38e9028e5c5cd4bd06468cc`): `NEXT_PUBLIC_SITE_URL` defaults empty, static production on Sakura; preview base path /SONARIA-Website. Preview URL tested: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible from research tool. Production URL not established. Published state **unverified**, distinct from main and PR.
- Claude additions/deletions/edition swaps and 47-work historical main-vs-PR count difference not exhaustively reconciled. Do not infer absence or publication from failed access.
- Follow-up: audit K.458 cursor, compare exact Work/Edition/ScoreAsset IDs and PDF refs in main vs PR and reachable live site; then advance cursor only after successful evidence-based reconciliation. Keep `rights_status` unchanged.
