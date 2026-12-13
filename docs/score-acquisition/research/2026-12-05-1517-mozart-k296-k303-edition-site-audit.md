# Mozart K.296 / K.303 source and site audit — 2026-12-05 15:17 JST

## Scope and authoritative sources
Read `CLAUDE.md`, `docs/workflow.md`, `docs/score-acquisition/README.md`, and `docs/score-acquisition/queue.json` from PR #10 branch. Research only; no PDF downloaded, rights approved, publication or main push.

PR #10 open, head SHA before write: `7c7a84dfa976760bdafb164d0e2de0d4aae61914`; base main SHA (PR metadata): `2305de2053711364e525adf88c70c3e8f7f50af3`. Queue: 196 items; cursor remains Mozart/string_quartet K.590 and is **stale** relative to research logs. Do not advance without reconciling previously audited works. Existing queue entries `mozart-violin-sonata-k296-breitkopf-1879` and `mozart-violin-sonata-k303-breitkopf-1879`; **0 new work records** to avoid duplication.

## K.296, C major, violin and piano, 3 movements
Source: https://imslp.org/wiki/Violin_Sonata_in_C_major%2C_K.296_%28Mozart%2C_Wolfgang_Amadeus%29

| Edition | Publisher/editor | Score | Violin part | Assessment |
|---|---|---|---|---|
| Mozarts Werke, 1879 | Breitkopf & Härtel; Serie XVIII editors Goldschmidt/Joachim/Reinecke/Rudorff/Waldersee, individual editor unspecified | IMSLP #63018 (18pp) | #63019 (6pp) | Historical monochrome scan, promising matching edition; PDF content uninspected |
| c.1887 | C.F. Peters; Friedrich Hermann | #90920 (11pp) | #91023 (4pp) | Listing says color scan (monochrome here); confirm actual output monochrome |
| c.1815 | Pleyel, plate 202; editor unknown | #835028 (18pp) | #835029 (4pp) | Early edition, compare notation and completeness |
| 1964 NMA | Bärenreiter; Eduard Reeser | #467477 (15pp) | #467478 (5pp) | Critical edition; marked Non-PD US; rights not approved |
| 1906 | G. Schirmer; Schradieck/Rihm | #86876 (score + part, 23pp) | bundled, not separately identified | Validate bundling and exact part coverage |

## K.303/293c, C major, violin and piano, 2 movements
Source: https://imslp.org/wiki/Violin_Sonata_K.303_%28Mozart%2C_Wolfgang_Amadeus%29

| Edition | Publisher/editor | Score | Violin part | Assessment |
|---|---|---|---|---|
| Mozarts Werke, 1879 | Breitkopf & Härtel; Serie XVIII editors, individual editor unspecified | #63027 (10pp) | #63028 (3pp) | Monochrome scan; matching edition listed, PDF uninspected |
| 1906 | G. Schirmer; Schradieck/Rihm | #86879 (combined, 15pp) | bundled, not separately identified | Confirm violin part in same PDF |
| 1912 | C.F. Peters; Schnabel/Flesch | #00984 (10pp, pp.14–23) | not identified | Score only, incomplete asset set |
| 1964 NMA | Bärenreiter; Eduard Reeser | #467454 (10pp) | #467455 (3pp) | Scholarly edition; Non-PD US; rights unapproved |

All IMSLP IDs above are **metadata listed on the IMSLP work pages**, not independently opened PDF files. Edition trust is preliminary based on bibliographic provenance, not a quality pass. All items retain `rights_status=unknown`, no publication approval. Verify source URLs, score and violin-part movement coverage, page order, black-and-white legibility, editor's additions, edition match, Japanese republication rights, file identity/hash before ingestion. Avoid treating separate scans as distinct editions automatically.

## Three-state comparison
- **main**: inspected `frontend/next.config.ts` (GitHub main) on 2026-12-05 15:17 JST; static export to Sakura and optional GitHub Pages preview basePath; `NEXT_PUBLIC_SITE_URL` defaults empty. Attempt to read `docs/score-acquisition/queue.json` on main returned 404 (not present). `frontend/src/data/scores.ts` returned 404 (path unverified). Main's complete catalog/PDF asset inventory not located. GitHub code search for 63018 and 63027 returned no results; not proof of absence.
- **working PR**: fetched `queue.json` from branch at 15:17 JST; 196 entries, K.296 and K.303 existing candidates; no new duplicates added. Branch queue cursor is behind research progress. The historical work/edition/file identities and PDF hashes still require complete reconciliation.
- **public preview**: attempted https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ at 15:17 JST; retrieval failed. Formal Sakura production URL not verified from current config. **Published state, score/parts/PDF links, Claude additions/deletions/replacements and main-vs-live differences: unverified**; do not infer not published.

## Next steps
1. Locate canonical catalog paths and production URL from deployment configuration; compare main and live pages with PR, including edition/score/parts and PDF references.
2. Reconcile K.6–K.303 prior research with queue and cursor under SHA-safe conflict handling; do not overwrite Claude edits.
3. Then audit K.304/300c and K.305/293d (already present as work candidates); prioritize existing record enrichment rather than duplicate entries.

No PDF retrieval, no rights changes, no publication, no direct main push.
