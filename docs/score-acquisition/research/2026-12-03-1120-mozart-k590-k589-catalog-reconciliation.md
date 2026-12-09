# SONARIA score research — 2026-12-03 11:20 JST — Mozart K.590 / K.589

## Scope and source separation
- GitHub PR #10 remains OPEN, head `2bc3241184b080a3e4a05ec1ac9366c16cc27422` at pre-write inspection; no new PR or main push.
- main catalog: `frontend/src/data/scores/catalog.json`, blob `4cd09cd46263fbaaf53282aadfb22151c0821d2b`, 203 works. Neither K.589 nor K.590 identified by Mozart work metadata.
- PR branch catalog: same path, blob `df20cbef1ccde3abdba50049318622dfdf6be761`, 156 works. Neither K.589 nor K.590 identified by Mozart work metadata. These two catalogs diverge and are NOT a live-site publication check.
- Queue: `docs/score-acquisition/queue.json` blob `3d321923ef5dc499fa70bdc2290999cb30dab8ce`, 196 items; K.589 and K.590 each already have a Breitkopf 1882 candidate. **Do not duplicate**. Cursor remains Mozart/string_quartet, next K.458, until sequential reconciliation is complete.
- Production URL: `frontend/next.config.ts` has `NEXT_PUBLIC_SITE_URL` default empty; production on Sakura server, preview GitHub Pages configured separately. Public live catalog, detail pages, and PDF URLs **not verified**. No published/unpublished claim.

## IMSLP evidence (metadata only, 2026-12-03 JST)
Primary pages:
- K.590: https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
- K.589: https://imslp.org/wiki/String_Quartet_No.22_in_B-flat_major%2C_K.589_%28Mozart%2C_Wolfgang_Amadeus%29

### K.590 (F major, string quartet, Vn I/Vn II/Va/Vc; 4 movements)
- #64149 **complete score**, Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV Bd.2 No.23, plate W.A.M.590; series editors listed Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee (exact responsible editor unspecified). IMSLP notes 300dpi grayscale source converted to 600dpi monochrome. Historical published score, promising black/white scan; PDF integrity and part match untested.
- #484904 **complete score**, Bärenreiter-Verlag, Kassel 1961, Neue Mozart-Ausgabe VIII/20 Band 3, Ludwig Finscher; urtext edition, IMSLP notes territorial copyright qualifications; Japanese republication rights **unverified**.
- #641159 **holograph manuscript score**, publisher not applicable, editor unknown, date unknown; manuscript, not a replacement for verified performing parts.
- #01803 **complete score**, source publisher/editor attribution not established in this pass; do not assume identical to #64149.
- All four individual parts: **not identified in this pass**. Score/parts edition match UNKNOWN; completeness UNVERIFIED. IMSLP Peters collection https://imslp.org/wiki/Mozart_-_String_Quartets_%28Peters%29 lists K.590 in Band 1; file-to-part attribution requires separate direct check.

### K.589 (B-flat major, string quartet, Vn I/Vn II/Va/Vc; 4 movements)
- #428121 **complete score**, Johann André, Offenbach, circa 1824, plate 4789; historical edition, editor unknown, PDF unchecked.
- #64148 **complete score**, Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Serie XIV Bd.2 No.22, plate W.A.M.589; series editors as above, exact editor unspecified; IMSLP notes monochrome conversion.
- #484902 **complete score**, Bärenreiter-Verlag, Kassel 1961, Ludwig Finscher, Neue Mozart-Ausgabe VIII/20 Band 3; critical edition with territorial copyright caveats.
- #484903 is a **fragment (1 page)**, not a complete score.
- Four parts of any selected same edition: **not directly verified this pass**. Previous research lists Peters #01890–#01893 and Gory #53484–#53487; retain as previous claims pending fresh direct attribution and PDF checks; no edition match assumed.

## Disposition
New candidate records: **0**; existing works reviewed: **2**; newly documented K.590 score identifiers: **4**; K.589 score/fragment identifiers: **4**; individually verified parts this pass: **0**. Existing K.589/K.590 queue entries not overwritten, avoiding Claude concurrent-edit risk. Missing assets: four parts per selected edition and confirmed same-edition score/part correspondence. Source access on IMSLP is metadata only; no PDFs retrieved, no copyright/quality approval, no publication. Next: confirm K.590 individual parts and reconcile queue cursor from K.458; identify production domain from deployment secrets/settings if accessible, then compare actual live catalog and PDF references.
