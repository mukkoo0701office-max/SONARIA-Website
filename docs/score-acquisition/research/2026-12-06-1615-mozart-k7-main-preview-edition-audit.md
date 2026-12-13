# Mozart K.7 — edition and site audit (2026-12-06 16:15 JST)

## Scope and safety
Candidate metadata only. No PDF downloaded, rights approved, quality certified, or content published. Existing queue entry `mozart-violin-sonata-k7-breitkopf-1879` found; **do not create a duplicate**. Queue cursor remains Mozart / string_quartet / K.590 pending stage reconciliation. No change to queue.json in this commit to avoid competing with Claude's edits.

## IMSLP work metadata
- Work: Mozart, Violin Sonata in D major, K.7 (Op.1 No.2), three movements; violin and piano.
- Primary URL: https://imslp.org/wiki/Violin_Sonata_in_D_major%2C_K.7_%28Mozart%2C_Wolfgang_Amadeus%29
- Source inspected: IMSLP HTML work page, 2026-12-06 16:15 JST. Source page metadata is not PDF verification.

## Edition comparison (IMSLP listing; files not downloaded)
| Edition | Editor / publisher | Keyboard score | Violin part | Evidence / caveat |
| --- | --- | --- | --- | --- |
| Mozarts Werke, Serie XVIII, 1879 | Breitkopf & Härtel, Leipzig; series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; individual editor unspecified | #57712 (8 pp.) | #57713 (2 pp.) | Historical engraving; 300dpi grayscale converted to 600dpi monochrome according to listing; legibility, three-movement completeness and same-edition pairing require PDF inspection |
| Neue Mozart-Ausgabe 1964 | Bärenreiter, Kassel; Eduard Reeser | #421876 (8 pp.) | matching separate violin part not identified in this entry | Critical scholarly source, but jurisdiction-specific reuse rights unresolved; not approved |
| DALTORPS 2009 | Brian Cohn (editor and publisher) | #30907 (15 pp.) | #30908 (7 pp.) | Listed CC BY 3.0; provenance and license compliance must be verified; re-engraving not necessarily preferred to historical print |
| RSB 2011–12 | RSB | #110589 (14 pp.), alternate piano #259692 (11 pp.) | #259693 (5 pp.) | Listed CC BY 3.0; confirm whether piano and violin parts are matching engraving and complete |
| Alternate historical scan | Breitkopf & Härtel / Mozarts Werke | #467402 (8 pp.) | #467403 (2 pp.) | Appears alternate scan of historical edition; edition-level and PDF-hash dedup pending |

IMSLP shows instrumentation violin + piano, not string quartet. `Complete Score` here refers to the keyboard-inclusive score; separate violin part is listed. Piano part may be embedded in complete score. Do not infer an independently extracted piano part for Breitkopf.

## Cross-source reconciliation
- **PR branch**: queue.json has 196 entries and existing K.7 candidate; current cursor still Mozart string_quartet / K.590. Read on 2026-12-06 around 16:15 JST; queue blob SHA c042a4696cfcf5638223b4649c62d043a4fdd5e2.
- **main**: CLAUDE.md and frontend/next.config.ts fetched; main queue.json not found (404). Main catalogue/score asset inventory and Work/Edition/PDF hashes not exhaustively located; no definitive K.7 inclusion/exclusion claim.
- **deployment**: main frontend/next.config.ts specifies static export; GitHub Pages preview path uses /SONARIA-Website, production expected on Sakura hosting. https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ could not be retrieved on this run. Public work detail pages and live PDF references unverified. Legacy https://www.mukkoo0701music.jp/ is reachable but not evidence of new SONARIA deployment.
- **PR state**: existing branch available; PR #10 open/merged state could not be independently resolved through available PR search; verify before subsequent branch-policy decisions.
- **dedup**: K.7 exists in queue, so 0 new work entries. File IDs #57712/#57713 already recorded there; other edition alternatives are audit metadata only, not newly approved assets. Main and live-site edition/hash duplication not conclusively checked.
- **Claude changes**: new/deleted/replaced published assets not reliably detectable without full main/live catalogue; no status transition authorized.

## Next action
Verify PR #10 state, reconcile K.590 stage cursor before advancing; inspect K.7 main catalogue aliases/edition assets, then K.8 if order permits. Verify violin and keyboard coverage, same-edition consistency, full movements, print readability, provenance and Japan/other-territory rights before any status change. All rights remain unknown/pending and all quality checks remain unverified.
