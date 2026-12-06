# Mozart K.458 / K.464 — alternative score sources and live-site reconciliation
Checked: 2026-12-04 17:18 JST (IMSLP listing, GitHub connector, preview access)

## Workflow and duplicate control
- Reviewed branch CLAUDE.md, docs/workflow.md, docs/score-acquisition/README.md and queue.json; main catalog.json and branch catalog.json.
- PR #10 remains OPEN, head coordination/gpt-claude-score-queue, head SHA before write feb05300c2d02ceb022e065a783f7ac5304756f3.
- Queue has 196 items, cursor Mozart/string_quartet, next K.458. Existing K.458 and K.464 candidates already present. **No duplicate new candidate**.
- The queue is not edited by this report. Formal cursor remains unchanged pending verified edition/part reconciliation.
- Main catalog 203 works (blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b); PR branch catalog 156 works (blob df20cbef1ccde3abdba50049318622dfdf6be761). These are distinct snapshots; count delta is not proof of specific additions/deletions.
- Main catalog contains Mozart K.465 under id mozart-string-quartet-dissonance with four local PDF references; edition/file hash equivalence to queued K.465 is NOT verified. Do not add duplicate work.

## IMSLP listing evidence (not PDF inspection)
Both are for 2 violins, viola and cello, four movements.
- K.458: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
  - #64140: Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, editors collective (individual editor unspecified), 16-page complete score, monochrome conversion listed.
  - #428115: Jean André, Offenbach ca.1824, plate 4783, 29-page complete score; historic alternative edition.
  - #01797: 16-page complete score, Feldmahler upload, publisher/editor attribution NOT confirmed from adjacent listing; do not assume it is Breitkopf.
  - #482550: 28-page complete score scan, Ludwig Finscher / Bärenreiter Neue Mozart-Ausgabe 1962 (EU-marked); editorial rights in Japan not reviewed.
  - #805769: 1784 holograph manuscript, 22 pages, reference source; large file and not suitable for automatic production selection.
- K.464: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus)
  - #64141: Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV, editorial collective (individual editor unspecified), 18-page complete score.
  - #428116: Johann André, Offenbach ca.1824, plate 4785, 32-page complete score.
  - #01798: 18-page complete score, Feldmahler upload, publisher/editor attribution NOT confirmed.
  - #482555: Ludwig Finscher, Bärenreiter Neue Mozart-Ausgabe 1962, 34-page score, EU-marked; **not Gory**. Editorial rights not approved.
  - #838480: 1785 holograph manuscript, 24 pages; archival reference only.
- Earlier research identifies Peters/Moser-Becker individual parts K.458 #01870–#01873 and K.464 #01874–#01877. These were NOT independently rechecked in this run and remain different-edition alternatives to Breitkopf scores. No same-edition four-part set is established.
- All IMSLP IDs are listing metadata only; no PDF downloaded or inspected. Legibility, completeness, music-text accuracy, and rights remain unverified. IMSLP copyright tags do not constitute SONARIA distribution approval.

## Site check, 2026-12-04 17:18 JST
- Preview attempted: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible through inspection tool; no live catalog/detail/PDF assertions.
- Production URL: not established. Both main and branch frontend/next.config.ts default NEXT_PUBLIC_SITE_URL to empty; no deployed value verified.
- main reference: frontend/src/data/scores/catalog.json blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b.
- PR reference: frontend/src/data/scores/catalog.json blob df20cbef1ccde3abdba50049318622dfdf6be761.
- K.458/K.464 live publication and asset inventory: **unverified**, not declared absent.
- Claude additions/deletions/edition swaps: full work/edition/PDF hash diff not completed; no ungrounded status changes.

## Next
Verify Peters four-part IDs directly on IMSLP, compare same-edition score options, check main/branch K.465 editions and hashes, obtain canonical live URL, then update queue records with current blob SHA and preserve Claude edits.

Safety: no PDF retrieval, no rights or quality approval, no deployment, no main push.
