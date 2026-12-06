# SONARIA score acquisition — Mozart K.590 source and catalog audit (2026-12-03 13:24 JST)

## Scope and read-only checks
- Branch: `coordination/gpt-claude-score-queue`; existing open PR #10, head at start: `7adb0db8c5c166ac6a4d29223a0b167f68b16c24`; main at start: `2305de2053711364e525adf88c70c3e8f7f50af3`.
- Read `CLAUDE.md` and `docs/workflow.md` on main; `docs/score-acquisition/README.md` and `queue.json` on the working branch.
- Existing queue: 196 records. Cursor: Mozart/string_quartet, K.428 audited, next K.458. No cursor advancement: earlier K.458 audit and site reconciliation remain incomplete.
- Catalog: `frontend/src/data/scores/catalog.json`, main 203 works vs PR branch 156 works. These are distinct snapshots; the PR branch's older catalog must not overwrite main. Main contains Mozart K.465 (id `mozart-string-quartet-dissonance`) but no K.590 quartet entry by Mozart quartet metadata. This does **not** establish that K.590 is absent from the live website.
- Live site: production hostname not established. `frontend/next.config.ts` defaults `NEXT_PUBLIC_SITE_URL` to empty and indicates GitHub Pages as preview only; Sakura is production target. Live work pages, download links and PDF references were **not verified**. No inferred publication state.
- Prior queue already contains K.590: do not create a duplicate work or edition record.

## Direct IMSLP source verification — K.590
Primary source: https://imslp.org/wiki/String_Quartet_No.23_in_F_major,_K.590_(Mozart,_Wolfgang_Amadeus) (HTML metadata checked 2026-12-03 13:24 JST). Original scoring: violin I, violin II, viola, cello; four movements.

| Edition / source | Score file | Violin I | Violin II | Viola | Cello | Publisher / editor / metadata |
|---|---|---|---|---|---|---|
| Breitkopf & Härtel, Mozarts Werke, Serie XIV, Bd.2, 1882 | #64149 | unknown | unknown | unknown | unknown | Leipzig; Series XIV editors (exact editor unspecified); 20pp; IMSLP notes 300dpi grayscale converted to 600dpi monochrome |
| Neue Mozart-Ausgabe | #484904 | unknown | unknown | unknown | unknown | Bärenreiter, 1961; Ludwig Finscher; 36pp; critical/urtext scan; IMSLP EU/rights notes require jurisdictional review |
| C.F. Peters, Quartette Band 1 No.10, ca.1882 | unknown | #01894 | #01895 | #01896 | #01897 | Andreas Moser and Hugo Becker; 8/7/7/6 pp. respectively; individual part entries grouped under same edition |
| Gory, 2010 | #53488 | #53489 | #53490 | #53491 | #53492 | Gory, editor/typesetter; 41pp score, 15/13/13/12pp parts; IMSLP labels CC BY 3.0, not independently cleared for SONARIA |
| Holograph manuscript | #641159 | n/a | n/a | n/a | n/a | manuscript, n.d.; 26pp; not a modern performing set |
| Score #01803 | #01803 | unknown | unknown | unknown | unknown | 20pp; edition metadata not confirmed in this audit |

### Edition matching and selection cautions
- Gory score and four parts appear grouped as a single edition on the IMSLP HTML page, but PDF contents, page order, all movements, engraving quality, attribution and reuse terms are **unverified**.
- Peters four parts are grouped as a set, but there is no confirmed matching Peters score. **Do not** pair with Breitkopf or Bärenreiter score as if same edition.
- Bärenreiter is editorially authoritative as a scholarly edition, but the metadata's public-domain wording does not constitute Japan redistribution approval.
- Breitkopf historical score is a candidate, not a verified four-part set; original scanning and monochrome conversion noted, legibility untested.
- All listed file numbers are HTML metadata identifiers, not evidence that a PDF was downloaded or reviewed.
- Duplicate avoidance: K.590 already in queue. Work/edition-level match against main and PR was metadata-only; PDF SHA-256 and live URL deduplication remain pending.
- Rights: unknown; quality: unchecked; status: research only. No rights_status, publish status, or queue cursor changes.

## Follow-up
1. Complete the pending K.458 work/edition audit before moving the formal cursor.
2. Compare K.590 queue's existing edition IDs to these verified IMSLP HTML identifiers; amend existing record with current blob SHA only when safe.
3. Establish the actual Sakura production hostname and test live scores listing/detail/PDF references without downloading PDFs; separate live vs main vs PR findings.
4. Investigate Claude's main catalog changes since PR branch diverged, never copy the stale PR catalog onto main.
