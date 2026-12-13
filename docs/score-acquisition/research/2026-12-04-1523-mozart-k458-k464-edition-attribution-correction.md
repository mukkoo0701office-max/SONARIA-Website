# IMSLP metadata audit — Mozart K.458 / K.464 (2026-12-04 15:23 JST)

Status: research-only; no PDF fetched, no rights or quality approval, no publication.

## Material correction to earlier research
**K.464 IMSLP #482555 is listed under editor/publisher Gory, with CC BY 3.0 on the IMSLP page; it is NOT established as Bärenreiter/Finscher.** Earlier research notes attributed #482555 to Bärenreiter/Finscher. Treat that attribution as erroneous pending further verification. Do not transfer the earlier claim into queue.json or treat the CC notice as automatic Japanese redistribution approval.

Source: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29

## K.458 — String Quartet No.17, B-flat major
Source: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin I, violin II, viola, cello.
- Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV, plate W.A.M. 458: complete score #64140. The IMSLP listing gives a collective series editorial board, not a confirmed individual editor of this item.
- Johann/Jean André, Offenbach, ca.1824, plate 4783: complete score #428115; different edition from the Peters parts.
- C.F. Peters, Leipzig, ca.1882, plate 6686, editors Andreas Moser / Hugo Becker: violin I #01870, violin II #01871, viola #01872, cello #01873. Four individual parts are listed; contents and movement completeness not inspected.
- Autograph manuscript: complete score #805769, source manuscript, not a performance-edition match.
- No verified same-edition Breitkopf score + Peters parts set.

## K.464 — String Quartet No.18, A major
Source: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin I, violin II, viola, cello. Four movements.
- Breitkopf & Härtel, Leipzig, 1882, plate W.A.M. 464: complete score #64141. Individual item editor not established.
- Johann André, Offenbach, ca.1824, plate 4785: complete score #428116.
- Artaria & Co., Vienna, first edition ca.1785, plate 59: violin I #33165, violin II #33166, viola #33167, cello #33168. First-edition designation is IMSLP metadata only.
- C.F. Peters, editors Andreas Moser / Hugo Becker: violin I #01874, violin II #01875, viola #01876, cello #01877 (previously identified; recheck all file entries on source page before use).
- Gory, 2010: score #482555, per IMSLP metadata. Earlier Bärenreiter/Finscher attribution of this number is incorrect.
- No verified same-edition Breitkopf score + Artaria/Peters parts set.

## Repository / deployment reconciliation
Read at 2026-12-04 15:23 JST:
- main catalog: frontend/src/data/scores/catalog.json, blob SHA 4cd09cd46263fbaaf53282aadfb22151c0821d2b; only partial content retrieved this run, so work/edition/PDF hashes and counts NOT exhaustively reconciled.
- coordination branch catalog: same path, blob SHA df20cbef1ccde3abdba50049318622dfdf6be761; differs from main.
- coordination branch queue: docs/score-acquisition/queue.json, blob SHA 9bc90127df16664f3bdf50acd22d1fceef83931c, cursor Mozart/string_quartet, next K.458; full queue duplicate scan not completed this run.
- main does not have docs/score-acquisition/queue.json at that path (404); do not confuse PR inventory with main.
- frontend/next.config.ts (main) has NEXT_PUBLIC_SITE_URL default empty and mentions GitHub Pages preview base path /SONARIA-Website; this does not establish a production domain. Public site listing/detail pages and actual PDF responses NOT verified.
- Main and coordination branch CLAUDE.md differ; docs/workflow.md matches in inspected file SHA. README for acquisition available on coordination branch.

## Outstanding
1. Reconcile all K.458/K.464 candidate records with latest queue and catalog before editing shared queue.
2. Verify exact publication/edition of every score/part, including Gory #482555, and resolve erroneous Bärenreiter attribution in existing research.
3. Compare work identities, edition IDs, and SHA-256 asset hashes across main, coordination branch, and live production after production URL is established.
4. PDF quality, missing pages, part identity, reuse rights in Japan, and actual public availability remain **unverified**. No automatic approval.

No new work candidate was inserted; this is an independent corrective audit to avoid conflicting with Claude's queue edits.
