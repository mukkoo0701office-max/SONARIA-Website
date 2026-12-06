# Mozart violin sonatas K.10–K.12: source and reconciliation audit
Checked: 2026-12-05 08:16 JST (IMSLP public metadata; GitHub PR/main reads). Candidate research only. No PDFs retrieved, no copyright or quality approval.

## Sources and distinct editions
| Work | IMSLP work URL | Edition | Publisher / editor | Score | Violin part | Optional cello | Notes |
|---|---|---|---|---|---|---|---|
| K.10 B-flat major, 3 movements | https://imslp.org/wiki/Violin_Sonata_in_B-flat_major%2C_K.10_%28Mozart%2C_Wolfgang_Amadeus%29 | Mozarts Werke Serie XVIII, 1879 | Breitkopf & Härtel; series editors Goldschmidt/Joachim/Reinecke/Rudorff/Waldersee, exact work editor unknown | #57719 | #57720 | omitted in scan | historical scan, full contents not inspected |
| K.10 | same | DALTORPS 2008 | DALTORPS; Brian Cohn | #20956 | #20957 | #20958 | editor-typeset; IMSLP CC BY 3.0 label, Japan redistribution unapproved |
| K.11 G major, 3 movements | https://imslp.org/wiki/Violin_Sonata_in_G_major%2C_K.11_%28Mozart%2C_Wolfgang_Amadeus%29 | Mozarts Werke Serie XVIII, 1879 | Breitkopf & Härtel; exact editor unknown (series editors as above) | #57722 | #57723 | omitted in scan | historical scan, contents not inspected |
| K.11 | same | DALTORPS 2008 | DALTORPS; Brian Cohn | #21347 | #21348 | #21349 | IMSLP CC BY 3.0 label, no rights approval |
| K.12 A major, 2 movements | https://imslp.org/wiki/Violin_Sonata_in_A_major%2C_K.12_%28Mozart%2C_Wolfgang_Amadeus%29 | Mozarts Werke Serie XVIII, 1879 | Breitkopf & Härtel; exact editor unknown | #57788 | #57789 | omitted in scan | historical scan, contents not inspected |
| K.12 | same | DALTORPS 2008 | DALTORPS; Brian Cohn | #21562 | #21563 | #21564 | IMSLP CC BY 3.0 label, no rights approval |

Instrumentation: violin or flute and keyboard, with optional cello ad libitum (K.10–K.12); piano/keyboard is included in the complete score. These are *existing work candidates*, not three new works. Score and violin part file IDs are metadata matches by edition, NOT verified PDF completeness. DALTORPS optional cello is separate; retain for collection decisions. Bärenreiter Neue Mozart-Ausgabe alternative metadata appears on IMSLP, but do not mix editions or infer Japanese rights.

## Reconciliation, duplicate policy and cursor
- PR #10: open, branch coordination/gpt-claude-score-queue, head SHA 16e627d8c3552b1d9e13221e7449d38ab9170d90 at read; queue.json already contains K.10, K.11, K.12 as separate existing candidates (196 total). **New work records: 0**; **existing works audited: 3**; **six edition groups and 15 score/part/cello file IDs identified**.
- Current queue cursor still says Mozart/string_quartet, K.590 done and next violin sonatas; K.6–K.9 independent notes already exist. No cursor advancement here because main/public catalog alias and PDF hash comparison are incomplete.
- GitHub main read: frontend/next.config.ts confirms Sakura production static hosting, optional GitHub Pages preview with /SONARIA-Website basePath, and NEXT_PUBLIC_SITE_URL default empty. Official production URL not established. Preview candidate https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ was not accessible via browser tool.
- Main work/edition/PDF inventory: NOT comprehensively fetched this run. Public live catalog, details and PDF references: NOT verified. **Do not claim these works are unpublished, absent, or newly collectible**. Claude changes since prior run: not comprehensively diffed.
- Existing queue.json unchanged to avoid concurrent overwrites. Next: reconcile K.6–K.12 with main and deployed catalog using work aliases, edition identity and file SHA-256, then merge metadata into existing records and advance cursor only when safe.
- Quality, movements, scan integrity, publication/reprint and Japan-specific redistribution rights: unverified. No PDFs downloaded; no approvals; no publication; no main push.
