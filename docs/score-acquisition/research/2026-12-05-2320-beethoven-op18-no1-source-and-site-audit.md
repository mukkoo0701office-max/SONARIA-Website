# SONARIA score-source audit — Beethoven Op.18 No.1 (2026-12-05 23:20 JST)

## Separate states and provenance
- main commit at check: 0f771f667395335d9c88e0c1dd5c41f97a3443dd; repository catalog path `frontend/src/data/scores/catalog.json` exists, but its complete 1.35 MB contents and PDF hashes were not inspected this run. Published/not-published cannot be established.
- collection PR #10 branch: coordination/gpt-claude-score-queue, pre-write head 5d7b996f403d9f3c88c2457478a7520855c3b7ad; queue total 196, existing Beethoven Op.18 No.1 candidates: beethoven-op18-no1-roentgen-breitkopf-parts.
- queue cursor: {"composer":"Mozart","stage":"string_quartet","last_work":"K.590 metadata rechecked; next Mozart violin sonata inventory (confirm stage order)","note":"K.590 existing candidate updated; Gory score + four parts metadata identified; main and PR catalogs have no literal K.590, site preview unavailable; alias/PDF hashes, quality, rights unverified."}. It still references Mozart K.590 string quartets despite subsequent sonata audits; left unchanged to avoid concurrent Claude edits.
- public deployment: repository Next.js config says GitHub Pages preview base path /SONARIA-Website and Sakura production base path empty; production domain not established. No successful live page/PDF reference inspection this run; public state UNVERIFIED.
- Mozart cello sonata stage: no confidently identified canonical Mozart cello sonata for this target sequence; absence/completeness not formally established. Continue to Beethoven string quartets, preserving stage audit notes.

## IMSLP work / edition candidates (metadata only)
Work: Ludwig van Beethoven, String Quartet No.1 in F major, Op.18 No.1; violin I, violin II, viola, cello; 4 movements. Source: https://imslp.org/wiki/String_Quartet_No.1%2C_Op.18_No.1_%28Beethoven%2C_Ludwig_van%29

1. **Breitkopf & Härtel, Leipzig, 1862, Ludwig van Beethovens Werke Serie VI No.37**: full score IMSLP #04755, monochrome 600 dpi per source listing; another scan #973801 (2025 upload). Named individual editor not established. Historic collected edition, useful score reference, PDF uninspected. Source: work page above.
2. **Breitkopf & Härtel, Leipzig, 1886, plate 16943, editor Engelbert Röntgen**: complete parts bundled IMSLP #293031, source metadata says original color scans converted to black-and-white. This is the existing queue's preferred edition family. Four instruments listed, individual page boundaries and same-edition score unverified. Source: work page above.
3. **B. Schott's Söhne, Mainz, 1867, plate 49.1**: separate parts IMSLP #224897 (violin I), #224898 (violin II), #224899 (viola), #224900 (cello). Editor not identified; historic publication, page-by-page completeness unverified. Source: work page above.
4. **C.F. Peters, Leipzig, 1873, no.1336a; Merton reprint**: separate parts IMSLP #958751 violin I, #958748 violin II, #958749 viola, #958750 cello. Reprint date 1996–2010 listed; scan/reprint rights need independent review. Source: work page above.
5. **G. Henle, Munich, 1962, editor Paul Mies**: modern critical edition, score #563414 and individual parts #925650–#925653 (region restricted). Copyright and territorial restrictions require manual verification; not approved for collection. Source: work page above.

## Deduplication, completeness and legal gates
- Existing queue already has Op.18 No.1. **0 new work records**, 1 existing work reviewed; do not add duplicate editions until Work/Edition/PDF matching is performed.
- Breitkopf 1862 score and Röntgen 1886 parts are **different editions**; do not mark same-edition or complete-verified. Röntgen #293031 is a parts bundle, NOT a full score. Schott and Peters parts are separate edition options.
- Source metadata inspected; PDF not downloaded, opened or quality-tested. IMSLP rights tags do not authorize redistribution in Japan. Rights unknown, quality unverified, public availability unverified. No approval, deletion, deployment or direct main push.
- Main catalog and public site full matching outstanding; any Claude changes to the queue must be reconciled before changing status/cursor.

## Next
Audit Beethoven Op.18 Nos.2–3 with individual score and all four parts; reconcile main catalog and public page before any new candidate; separately correct stale cursor with a conflict-aware update after verifying earlier research notes.
