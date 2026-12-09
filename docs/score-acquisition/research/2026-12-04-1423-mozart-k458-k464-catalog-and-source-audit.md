# SONARIA score-source and catalog audit — 2026-12-04 14:23 JST

## Scope and safeguards
Research-only update on the existing open PR #10 branch `coordination/gpt-claude-score-queue`. Read `CLAUDE.md`, `docs/workflow.md`, `docs/score-acquisition/README.md`, `docs/score-acquisition/queue.json` and both catalog snapshots. No PDFs downloaded, no rights decisions, no publication, no main push. Queue cursor remains Mozart/string_quartet next K.458; 196 records at read time.

## IMSLP source metadata (verified on 2026-12-04 JST)
Original ensemble for both works: violin I, violin II, viola, cello; four movements. No PDF pages examined.

| Work | Publisher / edition | IMSLP file | Kind | Editor | Assessment |
|---|---|---|---|---|---|
| Mozart K.458 | Breitkopf & Härtel, Leipzig 1882, W.A.M.458 | #64140 | complete score, 16 pp | Series XIV editorial group; individual attribution unresolved | historical full score; same-edition parts not located |
| Mozart K.458 | Jean André, Offenbach 1824, plate 4783 | #428115 | complete score, 29 pp | not listed | alternative historic score, parts unverified |
| Mozart K.458 | autograph manuscript, 1784 | #805769 | complete score, 22 pp | Mozart autograph | primary witness, not performance parts |
| Mozart K.464 | Breitkopf & Härtel, Leipzig 1882, W.A.M.464 | #64141 | complete score, 18 pp | Series XIV editorial group; individual attribution unresolved | historical full score; same-edition parts not located |
| Mozart K.464 | Johann André, Offenbach 1824, plate 4785 | #428116 | complete score, 32 pp | not listed | alternative historic score, parts unverified |
| Mozart K.464 | autograph manuscript, 1785 | #838480 | complete score, 24 pp | Mozart autograph | primary witness, not performance parts |
| Mozart K.464 | Bärenreiter / Neue Mozart-Ausgabe, 1962, BA4530 | #482555 | critical-edition score, 34 pp | Ludwig Finscher | editorial and Japanese redistribution rights require independent review |

Primary work pages:
- https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
- https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus)

Previous research identified Peters/Moser-Becker part sets K.458 #01870–#01873 and K.464 #01874–#01877. Those are **not** Breitkopf same-edition parts. These part IDs were not independently revalidated this run, so retain as previous findings requiring recheck. Individual same-edition Breitkopf parts remain unknown. Never mark `complete_verified`.

## Snapshot reconciliation (read 2026-12-04 14:23 JST)
- PR #10: open, head SHA before write: `54fb84b761500970949bea8fd81262165bf966b5`.
- Branch queue: 196 candidate records, existing K.458 and K.464 entries, no new work entries added; cursor still next K.458.
- Main catalog `frontend/src/data/scores/catalog.json`: 203 works, blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`.
- Working branch catalog same path: 156 works, blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`.
- In both catalogs, `mozart-string-quartet-dissonance` (K.465) exists with four part asset references. Thus K.465 is a known **work-level** duplicate of a queue entry; edition identity, PDF SHA matching, and public deployment status remain unresolved.
- K.458 and K.464 have no Mozart catalog entry matching catalog number 458 or 464 in either parsed catalog. This does not prove absence under alternate metadata or on live site.
- Catalog entries contain legacy site URLs under `www.mukkoo0701music.jp`; this does not establish the current official SONARIA production domain. The current deployment URL was not verified; live score listing, details, and PDF references **not reconciled**.
- The two catalogs differ by 47 work records in total. This is a snapshot difference, not proof of Claude additions/deletions; detailed record-level and deployed-site comparison remains pending.

## Next actions for Claude / next research
1. Validate Peters part metadata on IMSLP again and preserve separate publisher identity; seek matched score/part sets.
2. Reconcile K.465 legacy asset SHA-256 and edition against queue before any acquisition.
3. Identify the official deployed URL from deployment configuration and test live listing/details/PDF references; record separate timestamps for main, branch and live.
4. After concurrent-write check, update existing K.458/K.464 queue records only if new verified data justify it. Do not overwrite concurrent Claude edits.
5. Rights status unknown; quality unchecked; no download, approval or publication.
