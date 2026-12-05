# Beethoven Op.127 — IMSLP edition / main / PR / site audit
Checked: 2026-12-06 07:22 JST (IMSLP web listing and GitHub connector reads). Research only. No PDF downloaded, rights approved, or public deployment.

## Work and edition evidence
- Beethoven String Quartet No.12 in E-flat major, Op.127, four movements, 2 violins/viola/cello.
- IMSLP: https://imslp.org/wiki/String_Quartet_No.12%2C_Op.127_%28Beethoven%2C_Ludwig_van%29
- Schott Mainz first-edition score (1826), IMSLP #51352, 26 pp; editor labelled first edition. Source metadata only; quality and Japanese redistribution rights unknown.
- Breitkopf & Härtel (1863), Ludwig van Beethovens Werke Serie 6 Band 2 No.48, plate B.48: complete score #973812 (32 pp), alternative scan #04766 (32 pp), booklet scan #97131 (16 pp). Editor unspecified. Historical series; scan legibility and exact edition correspondence unverified.
- Universal Edition Philharmonia ca.1920, reprint E.F. Kalmus ca.1937: score #90443 (50 pp), editor unknown, rights unverified.
- Schott Paris first-edition parts (1826), Royal College of Music Library GB-Lcm D1662/6: violin I #803643 (16 pp), violin II #803644 (12 pp), viola #803645 (12 pp), cello #803646 (12 pp). Four parts individually listed; page contents, movement coverage, black-and-white suitability and physical legibility NOT checked. Schott Paris parts and Schott Mainz score are separately described imprints; identical musical edition NOT established.
- Another four Schott-part files #804194–#804197 are listed; edition and scan differences require checking.
- Gory editor score #22281, CC BY 3.0 as listed on IMSLP; license compliance and source quality unverified.
All IMSLP file numbers refer to metadata, NOT obtained PDFs. IMSLP PD labels do not constitute Japanese republication approval.

## Reconciliation — separate states
- GitHub main: commit 220c1f2c8aa413db47a2cc6d1840fc13fe01b960; frontend/src/data/scores/catalog.json blob 9db59f8cd6fdcc6304b098468d02c4d1dc98de18; 302 works.
- Main DOES contain beethoven-string-quartet-12 (Op.127). Two edition records: imslp-973812 (score asset with SHA-256), imslp-182350 (violin I, violin II, viola, cello assets with SHA-256). Both rights pending. The main four-part record is NOT the Schott #803643–646 parts listed above. Exact provenance, content and edition consistency of #182350 require inspection. Do not treat it as the same edition as #973812. Local PDF paths in catalog do not prove public accessibility.
- Collection PR #10, branch coordination/gpt-claude-score-queue: queue.json contains beethoven-op127-breitkopf-score-historical-parts, research_needed; 196 candidates total; cursor still Mozart K.590. The PR branch catalog has 156 works and no beethoven-string-quartet-12 entry, so its catalog is stale relative to main. DO NOT overwrite main or sync catalog as part of research.
- Duplicate handling: no new queue record. Existing Op.127 candidate is already present. Existing main work and edition #973812 match researched metadata by identifier, but the other historical Schott parts are separate; SHA-256 equivalence and all alias checks remain incomplete.
- Site: attempted https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ ; unavailable to web reader. Formal production deployment URL not independently established. Public list/detail pages and public PDF accessibility remain **NOT VERIFIED**; do not infer unpublished or published from main alone.
- Differences: main has Op.127 and PDF asset references; PR branch catalog does not; PR queue does. No confirmed Claude addition/deletion/replacement in this run beyond this snapshot; previous main baseline is not a complete diff.
- No queue cursor/status modification because the same candidate is already present and the cursor is assigned to Mozart K.590. No destructive changes to Claude files.

## Next review
1. Verify IMSLP #182350 (main part-edition identifier) against #803643–646 and historical source; check publisher/editor and whether all four parts are same edition.
2. Verify actual PDF page content, black-and-white standard engraving, movements, score/part agreement, and PDF hashes by authorized Claude process only.
3. Confirm deployment target from config and public site when accessible; check each published asset URL before status changes.
4. Continue Beethoven quartet research with Op.130 after checking the canonical queue cursor and earlier-stage coverage.
Status: research_needed; rights unknown/pending; quality unverified; no publication approval.
