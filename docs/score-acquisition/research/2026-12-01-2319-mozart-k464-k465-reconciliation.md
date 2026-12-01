# Mozart K.464 / K.465 — queue reconciliation (2026-12-01 23:19 JST)

## Scope and non-approval
Research only; no PDF downloaded, rights approval, quality approval, or publication. IMSLP page metadata is not a PDF inspection. Japanese republication rights unknown.

## GitHub baselines
- PR #10: https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10 ; open at audit start; head 1c94e1f211088062cf7ee64218abf4b7f2b8bda1; branch coordination/gpt-claude-score-queue.
- queue.json blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce read through GitHub blob endpoint; 196 items.
- Queue cursor: Mozart / string_quartet / "K.428/421b metadata audited; next K.458". Prior run separately audited K.458 but cursor remains unchanged. Do not advance without verifying live/main inventory.
- Main workflow and CLAUDE.md read; main Next.js config at frontend/next.config.ts blob 764e9b2f6ab67645a38e9028e5c5cd4bd06468cc.
- Deployment: main says Sakura production, GitHub Pages preview at /SONARIA-Website. Canonical production domain not established. Main catalog and live score/PDF inventory not fully read; site reconciliation incomplete. Do not assert unpublished or published status.

## Existing queue entries — no duplicates added
1. K.464 A major, String Quartet No.18, 2 violins, viola, cello, 4 movements.
   - Existing ID mozart-string-quartet-no18-k464-breitkopf-1882, research_needed.
   - IMSLP https://imslp.org/wiki/String_Quartet_No.18%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29
   - Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV, editors collectively listed (individual attribution unresolved), complete score #64141. Historic published score; score PDF uninspected.
   - Bärenreiter / Ludwig Finscher, Neue Mozart-Ausgabe 1962, score #482555. Critical edition, separate modern editorial and reuse rights require review.
   - First Artaria parts 1785 mentioned by IMSLP; individual file IDs and edition matching not verified this run.
   - Existing record's Peters cello #01877 is NOT sufficient to establish four-part availability.
   - Score identified in listing, Violin I/II, Viola, Cello individually unverified for a matched edition; completeness unverified; score/parts edition match unknown.
2. K.465 C major, String Quartet No.19 'Dissonance', 2 violins, viola, cello, 4 movements.
   - Existing ID mozart-string-quartet-no19-k465-breitkopf-1882, research_needed.
   - IMSLP https://imslp.org/wiki/String_Quartet_No.19_K.465_%28Mozart%2C_Wolfgang_Amadeus%29
   - Breitkopf & Härtel 1882 Mozarts Werke Serie XIV, score #64142 in existing queue (recheck IMSLP file mapping before use); individual editor unresolved.
   - Bärenreiter / Ludwig Finscher, Neue Mozart-Ausgabe 1962, score #482556, critical edition; NOT the Breitkopf score.
   - Existing queue Artaria first-edition parts #33169 (Vn I), #33170 (Vn II), #33171 (Va), #33172 (Vc); these are different edition from Breitkopf score and PDFs were not inspected. Peters/Moser-Becker alternative parts #251346–#251349 are also recorded, not interchangeable without inspection.
   - Four parts identified in existing queue but NOT validated as complete PDFs; score/parts edition match different_edition; set completeness unverified, rights unknown.

## Action and limitations
- New candidate records: 0; existing queue duplicates skipped: 2; queue items remain 196.
- Research notes added separately to avoid concurrent overwrite of queue.json. No status, cursor, or rights mutation.
- Main work/edition/file catalog, live website, PDF references, and Claude publication changes could not be fully reconciled in this run; any published/unpublished inference is prohibited.
- Next: verify main and live catalog by stable source paths and canonical deployed domain, inspect K.458/K.464/K.465 inventory and four parts per same edition; then progress cursor conservatively toward K.499.
