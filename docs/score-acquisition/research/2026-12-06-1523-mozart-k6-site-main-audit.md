# SONARIA score acquisition audit — 2026-12-06 15:23 JST

## Sources and branch separation
- PR #10: https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10; head `coordination/gpt-claude-score-queue` at `001d0164771ff194240e34e151aeab633f39796e`; open, unmerged at audit.
- main: PR base SHA `2305de2053711364e525adf88c70c3e8f7f50af3` at audit. This is not evidence of the public deployment.
- Governance read on collection branch: `CLAUDE.md`, `docs/workflow.md`, `docs/score-acquisition/README.md`, `docs/score-acquisition/queue.json`. The queue has 196 existing entries and cursor Mozart/string_quartet/K.590; no cursor mutation made.
- Main configuration: `frontend/next.config.ts` states static export, optional GitHub Pages base path `/SONARIA-Website`, and separately configured production site URL. GitHub Pages preview tested at https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ but inaccessible via the available retrieval tool at this time. Production deployment URL and public work/detail/PDF contents could not be independently verified. **Public-site reconciliation incomplete**. Do not infer absence/presence from this.
- Main score catalog location and current work/edition/PDF SHA inventory not established during this run. Hence **main versus queue duplication remains unverified**. No new candidate or publication status was asserted.

## Mozart violin sonata K.6 — re-audit of existing queue item
Existing ID: `mozart-violin-sonata-k6-breitkopf-1879`; work: C major, K.6 (Op.1 No.1), violin and piano, four movements. IMSLP source: https://imslp.org/wiki/Violin_Sonata_in_C_major%2C_K.6_%28Mozart%2C_Wolfgang_Amadeus%29 (web metadata checked 2026-12-06 15:23 JST).

| Edition | Publisher/editor | Score / piano | Violin part | Evidence and limitation |
|---|---|---|---|---|
| Mozarts Werke, Serie XVIII, Bd.1 No.1 (1879) | Breitkopf & Härtel; collective editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; exact work editor unspecified | #57710, 13 pp, full score with piano | #57711, 6 pp | IMSLP lists both together; page-level contents and same-edition integrity uninspected |
| Historical Paris issue [1764] | Mme Vendôme; editor not identified | #427829, 26 pp, labelled complete parts; piano/violin segmentation unverified | Within #427829, individual ID not identified | Historical alternative; do not assume completeness or independent piano part |
| DALTORPS engraving (2009) | Brian Cohn; source cited as Breitkopf 1879 | #29017, 19 pp | #29018, 10 pp | Modern engraving, CC BY 3.0 indicated on IMSLP; verify license and transcription accuracy |
| Neue Mozart-Ausgabe VIII/23 | Eduard Reeser | #467399, 22 pp | #467401, 5 pp | Critical modern edition; IMSLP notes Non-PD US. **Hold for territorial rights verification** |
| RSB engraving | RSB | #110068, 18 pp; separately #259477 piano, 16 pp | #259478, 7 pp | CC BY 3.0 indicated; check independent asset provenance and score/part alignment |

### Quality, rights and duplication
- Reliability: historical Breitkopf engraving is a strong source candidate for historical fidelity; NMA is useful as a critical comparison only pending legal review. Neither has been checked against the actual PDF pages. No quality pass.
- Score and violin IDs #57710/#57711 are already in queue, so **0 new K.6 candidates**. The piano is printed in the full score; an independent historical piano part is not confirmed.
- Existing queue item status remains `research_needed`; rights remain `unknown`; no changes to these fields.
- Distinguish source-listing metadata from actual PDF verification; work, edition, file SHA and live site aliases require further reconciliation.
- No PDF downloaded, no rights approved, no publication, no direct main push.

## Follow-up
1. Locate the current main Work/Edition/ScoreAsset catalog and compare K.6 across catalog numbers, editions, part IDs and hashes.
2. Verify production URL/deployment and live work detail/PDF references separately from GitHub Pages preview.
3. Continue K.7 onwards only after checking existing queue entries and current main, preserving original cursor and Claude's concurrent changes.
