# Mozart K.499 / K.575 IMSLP metadata audit — 2026-12-02 14:18 JST

## Scope and source separation
- Main: CLAUDE.md and docs/workflow.md fetched from default branch this run; site is Next.js static export, production Sakura rental server; GitHub Pages is preview only. Production URL not established.
- Working PR: #10 open, branch `coordination/gpt-claude-score-queue` confirmed. README and queue.json fetched from branch. Queue cursor still Mozart/string_quartet, next K.458; do not advance without main/live reconciliation.
- Published site: not verified; no claim that either work is unpublished. No production PDF or detail-page comparison completed.
- Existing queue: both works must be checked for duplicate work+edition+file before any insertion. This note is metadata research only; queue untouched.

## K.499 — Mozart, String Quartet No.20 in D major
IMSLP work URL: https://imslp.org/wiki/String_Quartet_No.20_K.499_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin I, violin II, viola, cello.
- T. Monzani, London, circa 1798? (date uncertain), historical printed parts: Vn I #248838, Vn II #248839, viola #248840, cello #248841. Editor unknown. IMSLP listing confirms individual part labels; PDF integrity and completeness not inspected.
- C.F. Peters, Leipzig, circa 1882, editors Andreas Moser / Hugo Becker, Quartette Band 1 No.7, plate 6686: Vn I #01882, Vn II #01883, viola #01884, cello #01885. Publisher/editor metadata from IMSLP; same-edition full score not identified.
- Gory typeset (2010), CC BY 3.0 as labeled by IMSLP: complete score #53473; parts Vn I #53474, Vn II #53475, viola #53476, cello #53477. Attribution/license requirements and commercial republication still require separate review; no approval.
Source: https://imslp.org/wiki/String_Quartet_No.20_in_D_major%2C_K.499_%28Mozart%2C_Wolfgang_Amadeus%29

## K.575 — Mozart, String Quartet No.21 in D major
IMSLP work URL: https://imslp.org/wiki/String_Quartet_No.21_K.575_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin I, violin II, viola, cello.
- Johann André, Offenbach, circa 1824, plate 4787: complete score #428118; editor not stated. Separate part match not established.
- Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Series XIV: complete score #64145, Series XIV editorial collective (individual responsible editor unspecified); distinct from Peters part scans.
- C.F. Peters-associated part scans require edition attribution recheck before linking: Vn I #01886, Vn II #01887, viola #01888, cello #01889. Publisher/editor association and PDF contents to be validated against IMSLP listing before treating as a set.
- Gory typeset: complete score #53478, CC BY 3.0 on IMSLP; individual same-edition part IDs not confirmed in this run.
Source: https://imslp.org/wiki/String_Quartet_No.21_K.575_%28Mozart%2C_Wolfgang_Amadeus%29

## Outstanding
- Check queue item IDs and edition/file duplication in full JSON; avoid changing cursor or status.
- Resolve actual Sakura production domain from deployment config, compare live listing, main catalog, working PR catalog and PDF references separately, with timestamps.
- Verify every score/part PDF, movements, print quality, source access, Japanese copyright and republication rights. IMSLP PD tag is not automatic permission.
- No PDF download, rights approval, publication, main push or destructive overwrite.
