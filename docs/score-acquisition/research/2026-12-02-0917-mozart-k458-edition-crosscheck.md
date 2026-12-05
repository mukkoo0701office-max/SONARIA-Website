# Mozart K.458 edition and asset metadata cross-check — 2026-12-02 09:17 JST

## Source separation
- GitHub main: `CLAUDE.md`, `docs/workflow.md`, `frontend/next.config.ts` read on 2026-12-02 09:17 JST; main PR base SHA `2305de2053711364e525adf88c70c3e8f7f50af3`. The Next.js configuration defines an optional `NEXT_PUBLIC_SITE_URL` with empty fallback, and documents GitHub Pages preview path; it does **not** establish a production URL.
- Working PR #10: `coordination/gpt-claude-score-queue`, head SHA before writing `5fedcda45219cb90492dc6bd424f407752963a7a`; `docs/score-acquisition/README.md` and full `queue.json` read. Queue blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`, 196 items. Cursor: Mozart / string_quartet / "K.428/421b metadata audited; next K.458".
- Public preview attempt: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible in this run. **Live catalog, work detail pages, PDF links, and Claude deployment changes NOT reconciled**. No production URL established.
- No new candidate inserted: existing queue item `mozart-string-quartet-no17-k458-breitkopf-1882` already covers K.458. Queue cursor/status left unchanged.

## IMSLP source evidence (web metadata only; PDFs NOT downloaded)
Work: Mozart, String Quartet No.17 in B-flat major K.458, for 2 violins, viola and cello, 4 movements.
Canonical work page: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29

| Edition or set | Publisher/editor | IMSLP IDs and instrumentation | Reliability / unresolved |
| --- | --- | --- | --- |
| Historical full score | Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, series editors Goldschmidt/Joachim/Reinecke/Rudorff/Waldersee (specific editor uncertain) | #64140, complete score, 16 pp | Historical source; matching same-edition Vn1/Vn2/Va/Vc NOT confirmed. Existing queue item; not a new work. |
| Historical full score | A. Payne's Musikverlag, Leipzig, undated, plate 34; editor unknown | #178854, complete score, 36 pp | PDF scope, engraving and rights NOT inspected. |
| Historical Peters full score | C.F. Peters, Leipzig ca.1882, Andreas Moser / Hugo Becker | #482550, complete score scan, 28 pp | Peters collected edition; matching individual parts not independently verified. |
| Modern typeset score and parts | Rick Henry, 2016, source noted as Artaria first edition | #438310 score; #438311 Vn1; #438312 Vn2; #438313 Va; #438314 Vc | Listed as CC BY-NC-SA 4.0: commercial redistribution NOT approved; PDF quality, scope, Japanese rights and edition consistency require human review. |
| Modern typeset parts | IMSLP uploader jgjgjg, editor/publisher unverified | #53459 Vn1; #53460 Vn2; #53461 Va; #53462 Vc | Metadata only; check provenance, actual file contents, edition and rights. |

IMSLP collection context: https://imslp.org/wiki/Mozart_-_String_Quartets_%28Peters%29 (Peters editors and edition context).

## Reconciliation and next actions
- **Confirmed queue duplicate**: 1 work (K.458). New queue candidates: 0. Existing 196 records unchanged.
- **Metadata identified**: 4 full-score IDs and 8 individual-part IDs; this is not an assertion that any PDFs are complete or legally redistributable.
- The 203-work main catalog count and any main/PR catalog divergence from previous runs were **not independently rechecked this run**. Do not infer published/absent from a missing live response.
- Next: obtain actual production URL and current main catalog data path, reconcile Work/Edition/ScoreAsset and PDF references, and review K.458 historic Peters four-part edition, then advance cursor only with evidence.
- No PDF download, rights approval, publication, main push, destructive queue overwrite or change to Claude-owned files.
