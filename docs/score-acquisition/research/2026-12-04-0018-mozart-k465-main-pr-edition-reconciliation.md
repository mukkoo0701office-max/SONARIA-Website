# Mozart K.465 — edition inventory and main/PR reconciliation (2026-12-04 00:18 JST)

## Scope and safety
Research only. No PDFs retrieved, no copyright or quality approval, no publication. This record supplements existing K.465 queue item `mozart-string-quartet-no19-k465-breitkopf-1882`; **do not add another Work**. Existing queue count at read: 196; cursor remains Mozart/string_quartet, after K.428 (next K.458). Review earlier outstanding K.458/K.464 before advancing cursor.

## IMSLP source metadata
Work: Mozart String Quartet No.19 in C major K.465, four movements, violin I, violin II, viola, cello.
Source: https://imslp.org/wiki/String_Quartet_No.19_in_C_major,_K.465_(Mozart,_Wolfgang_Amadeus)
Metadata inspected 2026-12-04 00:18 JST (IMSLP indexed page; PDF contents uninspected).

| Source / edition | Score | Vn I | Vn II | Viola | Cello | Publisher / editor and uncertainty |
|---|---|---|---|---|---|---|
| Breitkopf & Härtel, Mozarts Werke XIV, 1882 | #64142 (20 pp) | unknown | unknown | unknown | unknown | Series editorial group, exact individual editor unresolved; 300dpi gray converted to 600dpi monochrome; same-edition parts unlocated |
| Artaria first edition, Vienna ca.1785, plate 59 | unknown | #33169 | #33170 | #33171 | #33172 | First edition; named editor not supplied; four parts listed, complete content uninspected |
| C.F. Peters, Quartette Bd.1 No.6, ca.1882, plate 6686 | unknown | #01878 or #251346 | #01879 or #251347 | #01880 or #251348 | #01881 or #251349 | Editors Andreas Moser and Hugo Becker. Two scan groups; do not treat as different editions without evidence. EU flags on #251346–#251349 require jurisdiction review |
| Gory, 2010 | #53468 | #53469 | #53470 | #53471 | #53472 | Editor/publisher Gory; CC BY 3.0 shown on IMSLP, license and actual PDFs unverified; separate modern engraving |
| Johann André, Offenbach ca.1824 | #428117 (36 pp) | unknown | unknown | unknown | unknown | Partitions des 10 principaux quatuors No.6, plate 4786; editor unconfirmed |
| Bärenreiter / Ludwig Finscher | #482556 (36 pp) | unknown | unknown | unknown | unknown | Urtext; territorial copyright warnings; not automatically cleared |
| Autograph manuscript | #838487 (24 pp) | not applicable | not applicable | not applicable | not applicable | Manuscript dated 1785, very large 715.68 MB scan; source study only, not an ordinary performance edition |

Source identifiers are IMSLP file IDs, **not** proof of PDF inspection, complete movements, permission to republish, or identical score/parts edition. Gory score/parts appear same publisher but need actual-content verification. Never combine Breitkopf score with Artaria or Peters parts as if one edition. A modern flute/violin/viola/cello arrangement (#1066604–#1066608) is not a string-quartet replacement.

## SONARIA main vs working PR (read 2026-12-04 00:18 JST)
- main branch SHA: `3b71e4964c595cc6a1b98ad88bd0ff63a54d19ac`; `frontend/src/data/scores/catalog.json` blob `4cd09cd46263fbaaf53282aadfb22151c0821d2b`. K.465 exists as `mozart-string-quartet-dissonance`, catalog K=465, with four old-site part assets and release URLs, page counts 8/8/7/7. No score asset established by this check. Do not add a new Work. Source edition of these assets is not proven to be Peters, Artaria, Gory or Breitkopf by matching page counts.
- PR branch before update SHA: `066873cef9ff6327ea197b4e9ad251fb9599c384`; `catalog.json` blob `df20cbef1ccde3abdba50049318622dfdf6be761`. Same Work ID exists, but file paths and asset hashes differ from main. The PR catalog must **not** be assumed to represent deployed production. These are branch differences, not evidence of Claude's live publishing.
- Queue blob before update: `21c93d1181b920d3fffd7acaba1e07b3766ba15b`; 196 items. Existing K.465 record already has Breitkopf score #64142, Artaria parts #33169–#33172 and Peters alternate IDs in edition comparison. Therefore no duplicate queue entry.
- `CLAUDE.md` (main) describes Sakura production hosting and GitHub Pages preview with `/SONARIA-Website` base path; `frontend/next.config.ts` has empty default `NEXT_PUBLIC_SITE_URL`. Production domain not established.
- Preview attempted: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible to current browsing tool. Public list, detail pages, served PDFs and production state **not reconciled**. Do not infer published/unpublished from the failed access.

## Claude follow-up
1. Reconcile K.465 main vs PR asset SHA and identify the actual editions before any queue status change. Distinguish local file paths, release URLs, originalSha256 and transformed sha256.
2. Check K.458 and K.464 existing queue records against current main and actual live site; do not advance cursor until the gap is resolved.
3. Verify Peters two scan groups and the four Gory parts against their matching score. Record rights, content, legibility, all movements and geographic restrictions separately. No automatic rights-status change.
