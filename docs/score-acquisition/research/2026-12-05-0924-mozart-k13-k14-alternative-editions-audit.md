# Mozart K.13 / K.14 violin sonatas — edition-source audit (2026-12-05 09:24 JST)

## Scope and boundaries
Candidate metadata only. No PDF retrieved; no rights or quality approval; no publication. Current branch queue already has Breitkopf K.13/K.14 records, so **do not create duplicate work candidates**. Branch queue cursor still says Mozart/string_quartet after K.590; earlier K.6–K.12 research is not yet integrated. This note does not advance that cursor.

## K.13 — F major, Op.3 No.4
Source: https://imslp.org/wiki/Violin_Sonata_in_F_major%2C_K.13_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin (or flute), keyboard, optional cello; 3 movements.
- Breitkopf & Härtel, Leipzig, 1879, Mozarts Werke Serie XVIII, plate W.A.M.13: complete keyboard/violin score IMSLP #57791; separate violin #57792. Series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; individual editor not stated. Cello omitted. Historical edition; PDF content and legibility uninspected.
- DALTORPS / Brian Cohn, 2008, editor-typeset: complete score #22339, violin/flute #22340, optional cello #22341. IMSLP lists CC BY 3.0; reported sources Breitkopf 1879 and NMA 1966 for cello. Same-editor set by metadata only, not verified for movement/page completeness. License scope, attribution and Japan redistribution not approved.
- Neue Mozart-Ausgabe / Bärenreiter, 1966, editors Wolfgang Plath and Wolfgang Rehm: DME score #421972, critical reference; IMSLP labels non-PD US. Not a recommended redistribution candidate absent legal review.
- Alternative scan score #498610, violin #498611, cello #498612: edition relationship to Breitkopf and rights remain unverified.

## K.14 — C major, Op.3 No.5
Source: https://imslp.org/wiki/Violin_Sonata_in_C_major%2C_K.14_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin (or flute), keyboard, optional cello; 3 movements.
- Breitkopf & Härtel, Leipzig, 1879, Mozarts Werke Serie XVIII, plate W.A.M.14: score #57794, separate violin #57795; series editorial board as above, individual editor not specified. Optional cello omitted. Historical edition; actual PDF uninspected.
- DALTORPS / Brian Cohn, 2008: score #23789, violin/flute #23790, optional cello #23791. IMSLP lists CC BY 3.0, typeset from Breitkopf 1879 and NMA 1966 cello. Same-edition group by source listing; PDF completeness, fidelity, licensing obligations not checked.
- Neue Mozart-Ausgabe / Bärenreiter, 1966, Wolfgang Plath and Wolfgang Rehm: DME score #421973, critical reference, marked non-PD US. No redistribution approval.
- Alternative scan score #498614, violin #498615, cello #498616: relation to main Breitkopf record and actual asset contents unverified.

## Repository/site comparison
- main: read CLAUDE.md, docs/workflow.md, frontend/next.config.ts. Queue file is absent on main (404). Site config exports static files, production Sakura URL depends on NEXT_PUBLIC_SITE_URL and is not set in checked config.
- existing PR branch: read CLAUDE.md, docs/workflow.md, docs/score-acquisition/README.md, queue.json. Queue has 196 records; K.13/K.14 Breitkopf entries already present. Their alternative DALTORPS source sets are **not new works**.
- Public preview attempted: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible at check. Production hostname not established; public catalog/detail/PDF references and edition-level duplicate detection **not completed**. Do not assert missing/published status.
- Main and PR differ materially in CLAUDE.md rights-language and frontend configuration; no rights-status mutation is authorized by this audit.
- Main published works database / PDF hash inventory not fully located. Claude additions/removals and cross-branch file-hash matches cannot be confirmed.

## Follow-up
1. Reconcile K.6–K.12 audit notes into existing queue entries without overwriting concurrent Claude edits; then record K.13/K.14 DALTORPS as alternative-edition metadata, preserving Breitkopf entries.
2. Identify live production hostname and inspect current main catalog/detail/asset references before treating any item as uncollected.
3. Next research K.15; do not promote any edition to approved/complete_verified without PDF and rights inspection.

Evidence checked 2026-12-05 09:24 JST: IMSLP metadata pages above, GitHub main and existing PR branch, and preview URL attempt. Source metadata ≠ PDF inspection or redistribution permission.
