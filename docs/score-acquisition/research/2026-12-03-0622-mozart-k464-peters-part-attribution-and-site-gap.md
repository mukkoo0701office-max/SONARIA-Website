# 2026-12-03 06:22 JST — Mozart K.464 edition attribution / site reconciliation

## Scope and authoritative sources
Read main CLAUDE.md and docs/workflow.md; read working-branch docs/score-acquisition/README.md and queue.json. PR #10 was open at read time. Working queue has 196 items, cursor Mozart/string_quartet, last K.428, next K.458. Existing candidates K.458, K.464, K.465 are present; no new work/edition candidate is added here.

## IMSLP source verification (metadata only)
- K.464 (A major, 1785, four movements, 2 violins, viola, cello): https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Mozarts Werke Serie XIV, vol.2 no.18, Leipzig 1882; complete score #64141 (18 pp, 300dpi grayscale converted to 600dpi monochrome). Series editors listed collectively, individual attribution unknown.
- Bärenreiter, Neue Mozart-Ausgabe VIII/20, Ludwig Finscher, 1962: score #482555 (34 pp), high-quality scan claimed by source; reuse rights in Japan not assessed.
- Gory (2010), CC BY 3.0 metadata: complete score #53463, Vn I #53464, Vn II #53465, viola #53466, cello #53467. Same named editor/publisher on listing; actual score-part edition correspondence and all pages not inspected.
- Four historical scanned parts #33165 (Vn I), #33166 (Vn II), #33167 (viola), #33168 (cello) appear in a distinct grouping. Earlier research called them Artaria first-edition parts; the current text extraction did not reliably establish publisher/editor for that grouping, so keep attribution flagged for manual confirmation rather than treating it as definitive.
- C.F. Peters, Quartette Band 1 No.5, plate 6686, ca.1882, editors Andreas Moser and Hugo Becker: separately listed quartet parts on the same IMSLP page. Do not conflate this edition with Artaria, Gory or Breitkopf. Cross-reference https://imslp.org/wiki/Mozart_-_String_Quartets_%28Peters%29 ; individual Peters file IDs require revalidation.
- K.458: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29 ; Breitkopf 1882 score #64140; A. Payne's Musikverlag score #178854. Both distinct from K.464.

## Work/edition and published-site audit
- Working queue contains K.458 (Breitkopf), K.464 (Breitkopf), K.465 (Breitkopf). No duplicate appended. Cursor unchanged pending source-to-catalog reconciliation.
- Main CLAUDE.md specifies static export to Sakura and GitHub Pages preview. main frontend/next.config.ts defaults NEXT_PUBLIC_SITE_URL to empty and NEXT_PUBLIC_INDEXABLE to 0; production host cannot be proven from these settings.
- Attempted https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ ; inaccessible from inspection environment. This is a preview URL, NOT a verified production URL.
- Main published-work inventory, detail pages, PDF references, and Claude changes since last run were not exhaustively retrieved; live-vs-main-vs-PR comparison INCOMPLETE. Do not infer unpublished status or claim a new missing work.
- Note policy discrepancy: main CLAUDE.md describes allowing pending rights editions to be published under a 2026-11-28 decision, whereas score-acquisition README forbids auto-publication. This research task follows stricter no-publication rule; no rights-status changes.

## Outstanding review
Confirm publisher grouping of #33165-#33168 directly against the rendered IMSLP sections; establish Peters individual part IDs; locate main's actual Work/Edition/ScoreAsset catalog; check deployed site and PDF references; verify score/parts edition match, full movements, image legibility, Japanese reuse rights. All remain unverified; no PDFs downloaded, no rights approval, no publishing, no main push.
