# SONARIA score acquisition audit — 2026-12-04 11:17 JST

## Sources and separation
- PR #10 open, branch coordination/gpt-claude-score-queue, head before write `665443bde5d389f7a12174c0557bd89fe048cb61`.
- main catalog: `frontend/src/data/scores/catalog.json`, blob `4cd09cd46263fbaaf53282aadfb22151c0821d2b`, 203 works.
- PR queue: `docs/score-acquisition/queue.json`, blob `9bc90127df16664f3bdf50acd22d1fceef83931c`, 196 candidates. Cursor remains Mozart / string_quartet / next K.458.
- PR catalog differs from main; avoid assuming it is deployed.
- Production URL not established; GitHub Pages is preview, not proof of Sakura production deployment. Public site/PDF URLs and live publication status NOT VERIFIED.

## Critical catalog reconciliation
**K.465 is already present in main** as `mozart-string-quartet-dissonance`, catalog K.465, old-site edition, with four individually listed PDF asset references and SHA-256 values. The PR queue also includes `mozart-string-quartet-no19-k465-breitkopf-1882`. This is a **work-level overlap**; edition-level identity remains unverified. Do not create another K.465 work, do not mark the Breitkopf edition as published, and do not equate its IMSLP files with the old-site PDFs without comparing hashes/edition provenance. Main catalog rights.status is pending. Queue status and rights_status unchanged.

## IMSLP metadata: K.458 / K.464 (no PDFs downloaded)
Source: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- K.458, B-flat major, two violins, viola, cello. C.F. Peters, edited Andreas Moser / Hugo Becker, ca.1882, plate series 6686 (edition metadata to reconfirm against specific entry): Vn I #01870; Vn II #01871; viola #01872; **cello #01873 now identified**. Four part IDs on IMSLP, actual PDF contents and edition coherence not inspected.
- Artaria first edition (Vienna, ca.1785), separate publication lineage; do not mix with Peters parts or Breitkopf full score #64140. Johann André full score #428115, another distinct edition.
Source: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29
- K.464, A major, two violins, viola, cello. Breitkopf & Härtel, Mozarts Werke Serie XIV, Leipzig 1882, plate W.A.M. 464, full score #64141, series editors listed (individual attribution unresolved).
- C.F. Peters, Moser / Becker, Quartette Band 1 No.5, ca.1882, plate 6686: Vn I #01874, Vn II #01875, viola #01876, cello #01877.
- Artaria first edition, Vienna 1785, plate 59: Vn I #33165, Vn II #33166, viola #33167, cello #33168. Johann André 1824 full score #428116.
- Both works: full score and four parts are NOT demonstrated to be the same edition; quality, all movements, rights in Japan and redistribution remain unverified. IMSLP public-domain tags are not SONARIA approval.

## Deduplication and next action
- New work records: 0; existing candidates audited: 2; newly resolved missing individual part ID: 1 (#01873). Queue stays 196.
- Main catalog includes K.465: prioritize catalog matching by normalized work identity (composer + K-number), then edition and file SHA, not merely string matching for the title.
- Keep queue cursor unchanged until K.458 and K.464 catalog/PR/live reconciliation is complete. Do not change rights, download, publish, or deploy.
- Claude may be editing queue.json. This independent audit note avoids overwriting shared data. Reconcile this evidence into queue with fresh blob SHA on a later safe update.
