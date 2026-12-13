# Mozart violin sonatas K.8 / K.9 — edition and catalog reconciliation
Checked: 2026-12-05 07:20 JST. Research only; no PDF downloaded, rights approval, publishing or main push.

## Source of truth and state
Read `CLAUDE.md`, `docs/workflow.md`, `docs/score-acquisition/README.md`, and `docs/score-acquisition/queue.json` on coordination/gpt-claude-score-queue. Queue contains 196 items. Its cursor still says Mozart/string_quartet after K.590, while K.6 and K.7 have already been separately researched. Existing K.8 and K.9 candidate IDs are `mozart-violin-sonata-k8-breitkopf-1879` and `mozart-violin-sonata-k9-breitkopf-1879`. DO NOT create duplicate candidates. This file records evidence for merging into those entries after resolving concurrent edits.

## K.8 (B-flat major, Op.2 No.1), violin + piano
IMSLP work URL: https://imslp.org/wiki/Violin_Sonata_in_B-flat_major%2C_K.8_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1879, `Mozarts Werke` Serie XVIII, volume 1 no.3, plate W.A.M.8: complete keyboard/violin score **#57714**, separate violin part **#57715**. Series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; editor for this work individually not identified. Existing queue already lists these IDs; corroborated, not a new edition. Separate piano-only part not identified; piano is in complete score.
- DALTORPS / Brian Cohn, 2009 (derived from 1879 Breitkopf): complete score **#30909**, violin part **#30910**. IMSLP displays CC BY 3.0; *not* a Japan republication approval. Alternative edition to historical Breitkopf, not same PDF.
- Bärenreiter Neue Mozart-Ausgabe (Eduard Reeser, 1964): complete score **#421967**, 1964 scholarly edition. Separate matching violin part not confirmed on work listing; metadata indicates DME, EU restriction and non-PD US caution. Hold pending rights review.
- Additional historical Breitkopf scan: score **#467404**, violin **#467405**, same publication metadata but distinct scan IDs; deduplicate by edition and compare PDF hashes later.
- RSB/Notenschreiber separately typeset material **#110925** (score), **#259695** (piano), **#259696** (violin): matching edition/engraving relationship unverified; do not combine without inspection.
IMSLP metadata says 3 movements; verify all movements and page order in actual PDF.

## K.9 (G major, Op.2 No.2), violin + piano
IMSLP work URL: https://imslp.org/wiki/Violin_Sonata_in_G_major%2C_K.9_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1879, `Mozarts Werke` Serie XVIII, volume 1 no.4, plate W.A.M.9: complete keyboard/violin score **#57716**, separate violin part **#57717**. Series editors as above; individual editor unknown. Already in queue; corroborated only. Piano included in score.
- DALTORPS / Brian Cohn 2009, based on Breitkopf: score **#30911**, violin part **#30912**, IMSLP CC BY 3.0 metadata. Alternative edition, rights unapproved.
- Additional Breitkopf historical scan: score **#467406**, violin **#467407**, distinct scans, same publication metadata; compare hashes later.
- Bärenreiter Neue Mozart-Ausgabe (Eduard Reeser, 1964): score **#421968**; matching separate part not verified. EU/non-PD US notes on IMSLP; rights review required.
IMSLP metadata says 3 movements; verify all movements and page order in actual PDF.

## Duplicate / site audit (2026-12-05 07:20 JST)
- `main` commit **6958778a4b0cdaa16e3cb9f8f30e6c90fb64e572**: `frontend/src/data/scores/catalog.json` has **203** works, including 14 Mozart works; no literal K.8/K.9 or #57714/#57716 match in catalog text. This is **not** proof of non-publication; aliases, other catalogs, PDF hash and remote DB not fully checked.
- Work branch `coordination/gpt-claude-score-queue`, PR #10 open, head at start of audit **36c006c62219cf6769d0d0d86fb67410155b56b5**: catalog JSON has **156** works, 9 Mozart works. Queue has existing K.8/K.9 records, so no new records.
- Deployment config `frontend/next.config.ts` points to static Sakura hosting in production and GitHub Pages preview using `/SONARIA-Website` base path; `NEXT_PUBLIC_SITE_URL` defaults to empty. Preview URL attempted: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible via available web reader. Production domain not verified. **Live-site comparison incomplete; publication and file references unknown**. Do not infer status from branch catalog.
- Work/Edition/PDF SHA-256 matching and Claude publication/delisting deltas **not completed**. Keep candidate status `research_needed`, `rights_status=unknown`, `set_completeness=unverified`. No asset is quality-verified.
- This is an append-only evidence note to avoid overwriting Claude's concurrent queue edits. Queue cursor intentionally unchanged. Next: reconcile K.6/K.7 audit with queue, merge this K.8/K.9 evidence into their existing records using fresh blob SHA, then move cursor to K.10 if publication/duplicate audit permits.

Source URLs checked as IMSLP metadata (not PDF content):
https://imslp.org/wiki/Violin_Sonata_in_B-flat_major%2C_K.8_%28Mozart%2C_Wolfgang_Amadeus%29
https://imslp.org/wiki/Violin_Sonata_in_G_major%2C_K.9_%28Mozart%2C_Wolfgang_Amadeus%29
https://imslp.org/wiki/Mozart%2C_Neue_Mozart-Ausgabe
