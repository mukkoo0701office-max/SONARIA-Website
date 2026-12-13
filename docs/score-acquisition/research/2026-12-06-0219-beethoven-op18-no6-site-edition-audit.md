# Beethoven Op.18 No.6 — edition and site audit (2026-12-06 02:19 JST)

## Scope and evidence
Work: Ludwig van Beethoven, String Quartet No.6 in B-flat major, Op.18 No.6; violin I, violin II, viola, cello.
IMSLP: https://imslp.org/wiki/String_Quartet_No.6%2C_Op.18_No.6_%28Beethoven%2C_Ludwig_van%29
Metadata inspected only. No PDFs downloaded or examined. All rights, legibility, actual contents and completeness remain unverified.

| Edition/source | Score file ID | Parts file IDs | Publisher / editor | Notes |
|---|---|---|---|---|
| Breitkopf & Härtel 1862, Werke Serie 6 No.42 | #973806 (18 pp); alternative #04760 (18 pp, monochrome 600dpi) | not identified for this exact edition | Leipzig: Breitkopf & Härtel; individual editor unknown | #04760 is a 1970 Dover reprint scan; reproduction provenance and rights require independent checking |
| Breitkopf & Härtel 1886 | not identified | #293740 (46 pp, combined four parts; per-part pages unverified) | Leipzig, plate 16948; Engelbert Röntgen | Different edition from 1862 score. Metadata says black-and-white conversion from 250dpi color images |
| Schott 1867 | #182378 (10 pp) | individual files exist on IMSLP; IDs require precise recheck | Mainz: Schott, plate 66.6; editor unknown | Same-edition score/parts alignment not established |
| Mollo first edition 1801 | not identified | Vn I #112721; Vn II #112722; viola #112723; cello #112724 | Vienna: Mollo, plate 169; first edition | IMSLP warns barely readable 50dpi color scans; reject as preferred practical edition pending quality review |
| Universal Edition Philharmonia / Kalmus reprint | #90199 (29 pp) | not identified | Vienna: Universal Edition c.1920; New York Kalmus 1937 reprint; editor unknown | IMSLP notes low resolution; rights/reprint details unverified |
| Peters 1905 collection Op.18 | not identified here | Op.18 collection Vn I #1051511, Vn II #1051512, viola #1051513, cello #1051514 | Leipzig: Edition Peters; Joseph Joachim and Andreas Moser | Collection covers six quartets; exact No.6 page ranges, part content, scans and rights not inspected |

Source for edition and IDs: https://imslp.org/wiki/String_Quartet_No.6%2C_Op.18_No.6_%28Beethoven%2C_Ludwig_van%29 and https://imslp.org/wiki/6_String_Quartets%2C_Op.18_%28Beethoven%2C_Ludwig_van%29

## Queue / duplication
- Working branch queue.json blob c042a4696cfcf5638223b4649c62d043a4fdd5e2: 196 records. Existing record `beethoven-op18-no6-roentgen-breitkopf-parts`; do not add another work record.
- Existing queue score #973806 and combined parts #293740: **different_edition**, not a verified matched set.
- Queue cursor still Mozart / string_quartet / K.590; inconsistent with current Beethoven research. Left unchanged to avoid conflicting with Claude's edits.
- Same-work registration in main: `frontend/src/data/scores/catalog.json` blob 9db59f8cd6fdcc6304b098468d02c4d1dc98de18 contains an Op.18 No.6 work (catalog number `18-6`), with `old-site` edition and `rights.status=pending`. Therefore this is **already registered in main**, not an unrecorded work. This does NOT prove the specific IMSLP editions are registered, or that the work is publicly accessible.
- PR catalog blob df20cbef1ccde3abdba50049318622dfdf6be761 differs from main; no definitive equivalence/asset hash comparison. Site PDF asset and per-part links not fully reconciled.
- main `docs/score-acquisition/queue.json` not found (404); PR queue and main catalog must not be conflated.

## Public site and deployment
- GitHub Pages preview URL inferred from `frontend/next.config.ts`: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible in this run; **live-site reconciliation incomplete**.
- Production site URL not established from configuration; `NEXT_PUBLIC_SITE_URL` defaults empty. Do not infer live publication.
- main comparison reference: commit 220c1f2c8aa413db47a2cc6d1840fc13fe01b960 at time of check; main catalog and working PR are distinct snapshots. No live changes confirmed.

## Next action
Review Op.18 No.6 same-edition score/individual parts, check catalogue old-site PDF identities and SHA-256 with Claude, then proceed to next Beethoven quartet after checking cursor and published catalog. Avoid duplicate work/edition records. Rights remain unknown/unapproved; PDF quality unverified; no download, publication, or rights-status changes.
