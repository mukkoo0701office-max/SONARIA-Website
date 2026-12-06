# Mozart K.590 and K.589: IMSLP metadata and publication reconciliation gap (2026-12-02 16:15 JST)

## Scope and source state
- Existing open PR: #10, branch `coordination/gpt-claude-score-queue`; branch HEAD before writing: `45df5986e1382207c371b092d95a1fbff90f60d4`.
- Read on working branch: CLAUDE.md (blob ed977d81eba74f8cff0d927f490005293cb90687), docs/workflow.md (7f310350e1229643ed4eaf14e6ee97982df60937), docs/score-acquisition/README.md (82a541a49bdbb37590968cdf84f33f00381ea4bd), queue.json (3d321923ef5dc499fa70bdc2290999cb30dab8ce).
- Queue cursor: Mozart / string_quartet / "K.428/421b metadata audited; next K.458". This audit does not advance cursor. Earlier reports indicate 196 entries; this run did not independently parse/count the entire queue.
- Main branch `frontend/next.config.ts` blob 764e9b2f6ab67645a38e9028e5c5cd4bd06468cc: NEXT_PUBLIC_SITE_URL defaults to empty; production Sakura hostname not established. Preview path suggested by code: https://mukkoo0701office-max.github.io/SONARIA-Website/ (inaccessible on this run).
- Main catalog and PDF references: not exhaustively obtained; live production vs main vs PR status unresolved. Neither work below is claimed to be absent from the site. No queue entries or rights flags changed.

## IMSLP candidate metadata (listing only; no PDF inspection)

### K.590 — String Quartet No.23 in F major (1790)
- Work: https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
- Instrumentation: violin I, violin II, viola, cello; four movements (Allegro moderato, Andante, Menuetto. Allegretto, Allegro).
- Full score #64149: Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV, Bd.2 No.23; series editors listed as Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee (exact individual editor unspecified). 20 pp; monochrome conversion claimed in listing. Historical edition, bibliographically identifiable, not quality verified.
- Full score #641159: holograph manuscript, publisher not applicable, 26 pp; scanning provenance unknown. Historical source, not a substitute for clean performance parts.
- Full score #01803: 20 pp, listing identifies a score but publisher/editor not independently verified in this run.
- All four matching original-instrument parts: **not identified/verified**. Do not classify as complete. Need Vn I, Vn II, Va, Vc individual IMSLP IDs, same-edition compatibility, movements, image legibility, and Japan republication rights.

### K.589 — String Quartet No.22 in B-flat major (1790)
- Work: https://imslp.org/wiki/String_Quartet_No.22_in_B-flat_major%2C_K.589_%28Mozart%2C_Wolfgang_Amadeus%29
- Instrumentation: violin I, violin II, viola, cello; four movements.
- Full score #428121: Johann André, Offenbach, circa 1824, plate 4789, `Partitions des 10 principaux quatuors` No.9; 28 pp; Sibley scan. Editor not established. Historical edition; quality and reproduction permissions unverified.
- IMSLP also lists a four-cello arrangement #07323 by Yuriy Leonovich (2007), CC BY-ND 3.0; **not** an acceptable substitute for original quartet parts.
- Earlier research on this PR lists additional scores (#64148 Breitkopf, #484902 Bärenreiter/Finscher, #53483 Gory) and parts (#01890–#01893), but these identifiers were **not revalidated independently in this run**; preserve as prior claims pending confirmation.
- Same-edition score/part pairing, full original instrumentation, scan quality and rights: unresolved.

## Dedupe and next action
Both K.589 and K.590 are **research references, not new queue candidates**. Check exact work+edition+file IDs against full queue and main catalog before insertion; check any published detail page and PDF asset references separately. The queue cursor remains K.458. Distinguish absence of evidence from evidence of absence.

## Compliance
No PDFs downloaded; no rights approval, publication, deletion, direct main push, or modification to Claude's queue/catalog. Sources checked via IMSLP metadata and working-branch GitHub; page listings do not verify actual PDF contents.
