# 2026-12-02 08:23 JST — Mozart K.458 IMSLP edition / asset metadata follow-up

## Source separation and access
- GitHub main inspected 2026-12-02 08:23 JST: `CLAUDE.md`, `docs/workflow.md`, `frontend/next.config.ts`, `docs/decisions/0004-launch-decisions-20261128.md`; PR #10 base SHA `2305de2053711364e525adf88c70c3e8f7f50af3` at inspection.
- PR #10 inspected 2026-12-02 08:23 JST: open, branch `coordination/gpt-claude-score-queue`, head SHA `a21ed24bd746dd7b1919cc76474b4cdc36cf02ea`; README read. `docs/score-acquisition/queue.json` blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`, but GitHub connector returned empty content for both UTF-8 and base64. **No queue edits, deduplication certification or cursor movement**.
- Preview address inferred from checked Next.js configuration: https://mukkoo0701office-max.github.io/SONARIA-Website/ ; web access failed at inspection. `NEXT_PUBLIC_SITE_URL` defaults to empty; no production URL confirmed. Public pages, PDF links and Claude publication changes **not verified**. Main source catalog and PR catalog not exhaustively compared.

## IMSLP research — K.458, string quartet no.17, B-flat major
Primary work page: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
Alternate IMSLP URL: https://imslp.org/wiki/String_Quartet_No.17%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin I, violin II, viola, cello. Four movements. IMSLP page metadata inspected, **not PDFs**.

### Candidate edition A — C.F. Peters historical parts
- Edition: Leipzig, C.F. Peters, No.16, ca.1882, plate 6686; editors Andreas Moser / Hugo Becker according to IMSLP.
- The K.458 page includes a Peters-related listing; do **not** infer file IDs or complete matching set without inspecting the precise file blocks.
- Historic publisher/editor metadata is a useful reliability indicator, **not** a quality or rights approval.
- Outstanding: identify exact Peters Vn1/Vn2/Va/Vc file IDs and whether score exists; confirm movements, actual scans, publisher consistency, Japanese rights, site/queue duplicate.

### Candidate edition B — modern typeset Rick Henry (separate edition; NOT historical Peters)
- IMSLP metadata: Rick Henry (editor/publisher), 2016; derived from Artaria ca.1785, typeset in LilyPond; marked CC BY-NC-SA 4.0 by IMSLP.
- Score #438310; Vn1 #438311; Vn2 #438312; Viola #438313; Cello #438314.
- Evidence: https://imslp.org/wiki/String_Quartet_No.17%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- This is a **different edition**; NC license may restrict intended commercial/ad-supported redistribution. **Held for rights review; do not select for automatic collection or publication.**
- Page listing only verified, no PDF completeness/quality review.

### Candidate edition C — user-typeset four parts (publisher/editor not established)
- IMSLP page metadata: Vn1 #53459, Vn2 #53460, Viola #53461, Cello #53462; typesetter/upload name jgjgjg, 2010. Score and licensing unknown.
- Evidence: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- **Do not attribute these parts to Peters without inspecting edition block boundaries.** Hold pending publisher/editor/source and rights identification.

## Status and next action
- Newly registered queue candidates: 0 (queue unreadable; existing K.458 candidate possible).
- Works researched: 1; edition/asset groups described: 3; score IDs identified: 1; part IDs identified: 8 (IMSLP listing only, not PDFs).
- Deduplication: not completed; cursor: not verified or changed; public-site reconciliation: incomplete.
- Next: recover full queue JSON and main catalog, compare work+edition IDs and file refs, verify Peters part IDs, then advance formal cursor only after safe reconciliation.
- No PDFs downloaded; no rights/quality approved; no publication or main push.
