# SONARIA score candidate audit — 2026-12-04 09:18 JST

Status: **research only; not approval, not publication**. No PDF fetched.

## Sources and repository snapshots
- main: `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac` (read 2026-12-04 09:18 JST), catalog `frontend/src/data/scores/catalog.json` blob `4cd09cd46263fbaaf53282aadfb22151c0821d2b`.
- PR #10: open, `coordination/gpt-claude-score-queue`, head `0b036a7672e73ba6426746e5802b8fc879a4dce4` at read, queue blob `9bc90127df16664f3bdf50acd22d1fceef83931c`.
- Queue: 196 items. Cursor Mozart/string_quartet, K.428 audited; next K.458. K.458 and K.464 each already have an entry; **no duplicate candidate added**.
- main `docs/score-acquisition/README.md` is absent; read the file on the PR branch instead. `CLAUDE.md` and `docs/workflow.md` read on main.
- main catalog and PR catalog are different blobs (`4cd09...` vs `df20cbef1ccde3abdba50049318622dfdf6be761`). Full work/edition/PDF hash diff was **not** established; do not interpret differences as publication or deletion.
- Deployment: `frontend/next.config.ts` uses `NEXT_PUBLIC_SITE_URL ?? ""`, Sakura production host unspecified; preview convention `https://mukkoo0701office-max.github.io/SONARIA-Website/`. Live site, individual score detail pages and PDF references **not verified in this run**. Therefore published/unpublished state **unknown**, not "uncollected".

## Mozart K.458 — String Quartet No.17 in B-flat major (2 violins, viola, cello)
Primary metadata page: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, plate W.A.M. 458: **complete score #64140**, 16 pp. Series editorial collective listed (Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee); individual attribution unknown. Historical scholarly source; quality untested. Matching Breitkopf parts **not identified**.
- Johann André, Offenbach ca.1824, plate 4783: complete score **#428115**, 29 pp; different edition.
- Autograph manuscript 1784: complete score **#805769**, 22 pp; not a modern performance edition.
- C.F. Peters, Moser/Becker: violin I **#01870**, violin II **#01871**, viola **#01872**; cello ID to be checked on source page. Do not join with Breitkopf score as same edition.
- Outstanding: verify fourth Peters part and all Artaria/Gory part identifiers, publication attribution, complete movements, scan legibility and Japanese redistribution rights. No PDF opened.

## Mozart K.464 — String Quartet No.18 in A major (2 violins, viola, cello)
Primary metadata page: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, plate W.A.M. 464: **complete score #64141**, 18 pp. Individual editor unknown; same-edition Breitkopf parts not identified.
- Johann André, Offenbach ca.1824, plate 4785: complete score **#428116**, 32 pp.
- Artaria & Co., Vienna 1785, first-edition parts plate 59: violin I **#33165**, violin II **#33166**, viola **#33167**, cello **#33168**. All four listed on IMSLP; not the same edition as Breitkopf score.
- C.F. Peters, Leipzig ca.1882, plate 6686, editors Andreas Moser / Hugo Becker: violin I **#01874**, violin II **#01875**, viola **#01876**, cello **#01877**. Four listed; PDF contents unverified.
- Gory typeset 2010, CC BY 3.0 indicated on IMSLP: complete score **#53463**, parts **#53464–#53467** as recorded in existing queue. Attribution, PDF content, and license application to each file still require verification.
- Bärenreiter/Finscher scan **#482555**: territorial restrictions indicated; do not approve.
- Outstanding: do not conflate edition families; validate full score/part compatibility, movement coverage, scan quality, rights, and duplicates by file hash after authorized acquisition.

## Operational result
Existing queue K.458/K.464 records already carry Breitkopf score IDs and unknown matching part IDs; do not destructively overwrite those records. This new independent research note records extra metadata and explicit unverified conditions for Claude. **New work candidates: 0; existing works reviewed: 2; score IDs cross-checked: 2 (Breitkopf); alternative part IDs: 7 directly cited above, with four more Gory IDs carried forward from existing queue but not independently verified here.**
No queue cursor advancement; no changes to rights, status, published pages or PDFs.
