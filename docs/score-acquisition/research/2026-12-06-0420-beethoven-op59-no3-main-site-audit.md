# Beethoven Op.59 No.3 — edition and site audit (2026-12-06 04:20 JST)

## Scope and sources
- Candidate-only research. No PDF downloaded, no rights or quality approval, no publication.
- IMSLP work page: https://imslp.org/wiki/String_Quartet_No.9%2C_Op.59_No.3_%28Beethoven%2C_Ludwig_van%29
- Four parts required: violin I, violin II, viola, cello. All metadata-only; movements/pages not checked.
- Existing queue entry: `beethoven-op59-no3-simrock-parts-breitkopf-score` (status `research_needed`), among 196 entries. No duplicate work/edition entry added. Cursor still Mozart string_quartet K.590; unchanged to avoid conflicting with Claude.
- Repository instructions reviewed: main CLAUDE.md, docs/workflow.md; working-branch docs/score-acquisition/README.md and queue.json.

## IMSLP edition candidates (file identifiers are IMSLP metadata, NOT inspected PDF)
| Source | File IDs | Publisher/editor | Assessment |
| --- | --- | --- | --- |
| Full score | #973809 (28 pp), #04763 (28 pp, Dover 1970 reprint) | Breitkopf & Härtel, Leipzig, 1862; editor not specified | Historical collected-works score; print quality and rights of reprint not verified |
| Full score | #592498 (34 pp) | J. André, Offenbach, c.1830; marked first-edition score | Historical edition; page quality unverified |
| Complete parts | #51164 (40 pp) | Bureau des arts et d'industrie, Vienna, 1808; first edition | Four-part bundle listed; individual part boundaries and movements unverified |
| Individual parts, collection spanning Op.59 Nos.1–3 | Vn I #328852, Vn II #328853, Va #328854, Vc #328855 | N. Simrock, Bonn, 1808; editor not identified; plate 591 | 300dpi collection parts; all four listed, but work-specific ranges and image quality unverified |
| Full score (hold) | #886259 | G. Henle, 1968; Paul Mies | Scholarly/urtext; regional rights unverified, do not approve |
| Full score (low priority) | #90440 | Universal Edition / Kalmus, c.1920 / 1937 | IMSLP notes low resolution |

**Edition pairing:** Breitkopf 1862 score and Simrock 1808 parts are DIFFERENT editions; not a verified same-edition set. André score and Bureau first-edition parts are also different publications; matching cannot be assumed. Full-score manuscript #51163 (1806) is a manuscript rather than the 1808 published parts.

**Outstanding:** PDF opening and legibility; movement coverage, part page boundaries, score/part editorial agreement; exact edition of SONARIA old-site files; per-asset SHA256 comparisons against IMSLP originals; Japanese and other jurisdiction redistribution rights. Status remains research_needed / rights unknown / quality unverified.

## Three-way inventory check
- **main**: `frontend/src/data/scores/catalog.json` fetched; 302 works, including `beethoven-string-quartet-9` (Op.59 No.3). Its `old-site` edition already lists four local PDF asset references (violin1, violin2, viola, cello) and SHA256 fields. No independently identified score in this entry. Existing edition cannot be equated with IMSLP Simrock/Breitkopf without comparing the actual PDFs and hashes. Do NOT add duplicate work.
- **PR branch**: queue has 196 candidates and the above existing Op.59 No.3 item; score #973809 and four Simrock IDs already present. No status or cursor mutation.
- **public preview**: `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` attempted, inaccessible in this run; actual public listing, detail page and PDF URLs **NOT VERIFIED**. The main next.config.ts declares GitHub Pages preview base path and production NEXT_PUBLIC_SITE_URL environment value (not resolved here); do not equate main catalog with live site.
- **Discrepancy:** main catalog contains an old-site four-part edition; queue describes different IMSLP edition pairing; public deployment remains unverified. No proof of new/removed/replaced live works this run.
- Confirmed source URLs: IMSLP page above; GitHub main `frontend/src/data/scores/catalog.json`, PR branch `docs/score-acquisition/queue.json`. Audit timestamp 2026-12-06 04:20 JST.

## Next
Check next Beethoven quartet after Op.59 No.3, prioritizing genuinely absent editions only after main/PR/site duplicate checks; separately resolve the stale Mozart K.590 cursor with Claude. Do not approve rights or publish.
