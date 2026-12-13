# Mozart K.458 / K.464 IMSLP metadata audit — 2026-12-02 11:17 JST

## Source separation
- GitHub main: CLAUDE.md and docs/workflow.md read on 2026-12-02 JST. Main base SHA reported by PR #10: 2305de2053711364e525adf88c70c3e8f7f50af3. Full current main score catalog and site PDF references NOT verified; do not infer absence or presence.
- Working PR #10 (https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10), branch coordination/gpt-claude-score-queue, head 29eb6d0cec05c1373a2e0853b957149749a00d7e at inspection; queue blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce, 196 items, cursor {"composer":"Mozart","stage":"string_quartet","last_work":"K.428/421b metadata audited; next K.458","note":"Existing K.428 candidate enriched; no new candidate. Main catalog.json 203 works and no K.428 catalog entry by work metadata; working PR catalog and live published site not fully reconciled. Production URL not established. No PDF download, rights approval or publication."}. Existing K.458/K.464 records: mozart-string-quartet-no17-k458-breitkopf-1882, mozart-string-quartet-no18-k464-breitkopf-1882.
- Public production site: canonical production URL not established; GitHub Pages preview is not evidence of live production publication. Site listing, detail pages and PDF URLs NOT verified. Claude's publication changes cannot be reconciled this run.

## IMSLP metadata findings (not PDF inspection)
1. Mozart, String Quartet No.17 in B-flat major, K.458; 2 violins, viola, cello; work page https://imslp.org/wiki/String_Quartet_No.17%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29 . Breitkopf & Härtel 1882, historical Mozart collected edition, complete score #64140; series editors include Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee, individual editor attribution uncertain. Alternative score: A. Payne's Musikverlag, undated, #178854. C.F. Peters ca.1882, editors Andreas Moser / Hugo Becker; separate Gory typeset individual parts Vn1 #53459, Vn2 #53460, viola #53461, cello #53462 (Gory is NOT the Peters edition). Bärenreiter 1962, editor Ludwig Finscher, scholarly score #482550, territory-specific rights require review. Rick Henry 2016 parts #438311–#438314, CC BY-NC-SA 4.0: noncommercial restrictions; do not mark approved.
2. Mozart, String Quartet No.18 in A major, K.464; 2 violins, viola, cello; work page https://imslp.org/wiki/String_Quartet_No.18%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29 . Peters scanned individual parts Vn1 #33165, Vn2 #33166, viola #33167, cello #33168; publisher/editor attribution and same-edition score linkage require checking on IMSLP page. Gory alternative edition and Breitkopf historical score are noted in earlier research, but no fresh file-level verification of those items in this run.

## Verification and queue policy
- IMSLP HTML listings only, not PDF bytes; completeness, monochrome readability, movements, page order, edition matching, Japanese redistribution rights, and SONARIA published status all unverified.
- Existing candidate IDs were not duplicated. Queue and cursor left unchanged to avoid racing Claude. No new candidate: 0; works audited: 2; newly verified file IDs from live IMSLP HTML: 9 (#64140, #178854, #53459–#53462, #33165–#33168 actually 10); held/unknown rights: all.
- No PDF downloads, rights approval, publishing, destructive edits, or push to main.

## Next
Resolve actual main catalog path and production URL; compare main vs PR vs public site. Then audit K.458 Peters original part set and K.464 same-edition score/parts before advancing cursor.
