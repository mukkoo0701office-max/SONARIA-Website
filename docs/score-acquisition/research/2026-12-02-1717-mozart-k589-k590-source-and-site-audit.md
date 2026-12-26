# Mozart K.589 / K.590 edition audit — 2026-12-02 17:17 JST

## Scope and repository state
- Main guidance read: CLAUDE.md (blob 419efc25bc357971e7d35d6412e898a36da7c71a), docs/workflow.md (blob 7f310350e1229643ed4eaf14e6ee97982df60937).
- Working branch guidance read: docs/score-acquisition/README.md (blob 82a541a49bdbb37590968cdf84f33f00381ea4bd), queue.json (blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce; 1,067,404 UTF-8 characters).
- PR #10 OPEN at inspection; head 2352ddf0f0d6ec4db35715ee051c8db5fd223c8e, base main 2305de2053711364e525adf88c70c3e8f7f50af3.
- Queue cursor remains Mozart / string_quartet / "K.428/421b metadata audited; next K.458". Do not advance without complete catalog/site and duplicate reconciliation.
- Production site: CLAUDE.md identifies Sakura static hosting and GitHub Pages preview /SONARIA-Website; no authoritative production domain verified this run. Public score list, score detail, site PDF references, and live-versus-main publication differences **NOT RECONCILED**. No published/unpublished conclusion is made.
- Main catalog, working-PR catalog, and site inventories not exhaustively compared in this run. Avoid claiming any new unlisted work.

## IMSLP metadata (listing only; NO PDFs retrieved)
Source K.589: https://imslp.org/wiki/String_Quartet_No.22_K.589_%28Mozart%2C_Wolfgang_Amadeus%29
Source K.590: https://imslp.org/wiki/String_Quartet_No.23_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
Both are original quartets for violin I, violin II, viola, cello; four movements each.

| Work | IMSLP file | Role | Publisher / editor | Notes |
|---|---|---|---|---|
| K.589 | #428121 | Complete score | Johann André, Offenbach, c.1824, plate 4789; editor unknown | Historical source, 28 pp; PDF quality and same-edition parts unverified |
| K.589 | #64148 | Complete score | Breitkopf & Härtel, Leipzig, 1882, Mozart Werke XIV, plate W.A.M.589; exact series editor unknown | Historical collected edition; scan legibility unverified |
| K.589 | #484902 | Complete score | Bärenreiter, Kassel, 1961, Neue Mozart-Ausgabe; Ludwig Finscher | Scholarly edition; rights require separate jurisdictional review; 28 pp |
| K.589 | #53483 | Complete score | Gory, editor Gory | Modern typeset, CC BY 3.0 listing; attribution/rights and quality unverified |
| K.589 | #01890 / #01891 / #01892 / #01893 | Vn I / Vn II / Va / Vc | Publisher and editor not established in this audit | Four individual part listings, 6 pp each; no same-edition score match established |
| K.590 | #641159 | Manuscript complete score | Autograph manuscript; editor not applicable | 26 pp, historical source; performance readability unverified |
| K.590 | #64149 | Complete score | Breitkopf & Härtel, Leipzig, 1882, Mozart Werke XIV, plate W.A.M.590; exact series editor unknown | Historical collected edition; scan legibility unverified |
| K.590 | #484904 | Complete score | Bärenreiter, Kassel, 1961, Neue Mozart-Ausgabe; Ludwig Finscher | Scholarly edition; rights require separate jurisdictional review; 36 pp |
| K.590 | #01803 | Complete score | Publisher/editor unconfirmed here | 20 pp, metadata only |

### Asset / edition decision
- K.589: score listings identified, four individual parts identified by IMSLP IDs. All four **unverified** at PDF level; edition match **unknown**, completeness **unverified**.
- K.590: score listings identified; four individual original-instrument part IDs **not established in this run**. Do not confuse arrangements with original quartet parts. Completeness **unverified**.
- The files above are *research leads* for existing queue items, **not** newly approved editions or proof of legal redistribution.
- Neither K.589 nor K.590 added to queue (0 new records); existing record identity and edition-level duplication must be reconciled against main catalog and the actual public site before any queue mutation.
- File IDs are metadata from IMSLP page listings, not direct verified PDF downloads. Publisher/edition trust is contextual only, not a quality-pass.
- Missing: complete page inspection, movement completeness, score-part version match, original edition of K.589 parts, K.590 original part IDs, duplicate PDF hashes, Japan/international redistribution rights, production URL and live asset status.
- No rights approval, publication, download, deployment, main push, queue overwrite or cursor change.

## Next
Resolve production URL from deployment settings, read main's current score catalog and PDF asset mappings, compare live listing/detail pages, then safely audit queue's K.458 cursor and K.589/K.590 edition duplicates. Verify all four original K.590 parts before marking set complete.
