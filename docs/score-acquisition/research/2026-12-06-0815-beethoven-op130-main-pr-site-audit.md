# Beethoven String Quartet No.13 Op.130 — source, main, PR, preview audit
Checked: 2026-12-06 08:15 JST (source metadata and GitHub reads; no PDF retrieved)

## Scope and sources
- Work: Beethoven, String Quartet No.13 in B-flat major, Op.130; violin I, violin II, viola, cello.
- IMSLP: https://imslp.org/wiki/String_Quartet_No.13%2C_Op.130_%28Beethoven%2C_Ludwig_van%29
- main: frontend/src/data/scores/catalog.json (blob SHA 9db59f8cd6fdcc6304b098468d02c4d1dc98de18), 302 works; work id beethoven-string-quartet-13; editions imslp-973813 (one asset) and imslp-182309 (four assets), rights pending. Publisher/edition match of latter not verified.
- collection PR branch: catalog blob SHA df20cbef1ccde3abdba50049318622dfdf6be761, 156 works, no literal Op.130 match; queue.json blob SHA c042a4696cfcf5638223b4649c62d043a4fdd5e2, 196 items, existing item beethoven-op130-breitkopf-score-historical-parts. Branch catalog is stale relative to main; do not overwrite.
- PR #10 is open (GitHub PR search, checked this run): https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10
- CLAUDE.md and docs/workflow.md read on main; score-acquisition README and queue read on PR branch (not on main).
- Preview URL identified from CLAUDE.md: https://mukkoo0701office-max.github.io/SONARIA-Website/ ; attempted /ja/scores/ but inaccessible. **Public site listing, detail, PDF links and deployed revision NOT VERIFIED.** Main catalog entries are not proof of live publication.

## IMSLP edition/source comparison (metadata only)
| Source | Score IMSLP ID | Parts | Publisher / editor | Reliability / unresolved |
|---|---|---|---|---|
| First-edition score | 51355 | not established as matching | Artaria, Vienna, plate 870; editor marked first edition | Historical primary witness; completeness and relationship to part edition unverified |
| Historical complete score | 973813 | not same-edition verified | Breitkopf & Härtel, Leipzig, 1863, plate B.49; editor not named | Main already records this score; 9x12 scan, quality uninspected |
| Alternate scan/reprint of historical score | 04767 | not same-edition verified | Breitkopf & Härtel 1863; Dover reprint 1970; editor not named | IMSLP notes monochrome 600 dpi; potential scan/edition duplicate of 973813, do not add as distinct work |
| Edited score | 411715 | no matching parts identified | Ernst Eulenburg 1911, Wilhelm Altmann | Editor identified; 52 pages; edition and Japan rights unverified |
| Philharmonia score | 90444 | no matching parts identified | Universal Edition c.1920; E.F. Kalmus reprint c.1937; editor unknown | IMSLP explicitly notes low resolution, lower priority |
| Historical separate parts | score same edition unknown | violin I 803651, violin II 803652, viola 803653, cello 803654 (existing queue metadata) | Maurice Schlesinger per existing queue; editor unknown | Existing candidate; PDF content, all movements, final-movement variant and part/score compatibility unverified |

All IDs are IMSLP listing metadata, not PDF inspections. The four part IDs come from existing queue; current IMSLP search visibly reconfirmed the first three, fourth retained as **previously recorded / not independently reconfirmed this run**. Historical editions must not be mixed as a verified complete set.

## Duplication, stage, safety
- New work candidates: 0. Existing work re-audited: 1. Historical source families compared: 6. Score IDs recorded: 5. Individual part IDs referenced: 4 (three reconfirmed in current IMSLP listing).
- Existing queue item and main work already cover Op.130; no duplicate queue item added. Main contains separate score and four-part editions, not a verified same-edition complete set. Asset ID 182309 needs provenance and edition check.
- Queue cursor remains Mozart K.590 / next Mozart violin sonata inventory; **not advanced**, since research order and Claude concurrent changes require reconciliation.
- Key work-specific issue: original finale Große Fuge Op.133 versus replacement finale; verify movements and avoid treating Op.133 as an unrelated duplicate asset.
- Rights status unknown/unapproved for this research; scan quality and completeness unverified; no PDF download, approval, publication, main push, destructive queue rewrite or catalog change.
- Next: verify edition identity of main asset #182309, locate same-edition four-part set, then proceed Op.131 after checking main and queue.
