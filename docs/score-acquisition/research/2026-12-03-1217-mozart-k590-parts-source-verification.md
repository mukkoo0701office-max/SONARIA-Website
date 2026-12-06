# Mozart K.590 — IMSLP source/parts audit (2026-12-03 12:17 JST)

## Scope and safeguards
Research-only additive note; no PDF downloaded, no rights or quality approval, no publication, no main push. Follow CLAUDE.md, docs/workflow.md, docs/score-acquisition/README.md and queue.json. The existing queue entry is `mozart-string-quartet-no23-k590-breitkopf-1882`; do not duplicate it.

## Direct IMSLP evidence
Work page: https://imslp.org/wiki/String_Quartet_No.23_in_F_major,_K.590_(Mozart,_Wolfgang_Amadeus)
Original instrumentation: two violins, viola, cello. Four movements: Allegro moderato; Andante; Menuetto Allegretto; Allegro. Composer W. A. Mozart, K.590, F major.

| Source/edition | Score | Vn I | Vn II | Va | Vc | Publisher / editor | Source assessment |
|---|---|---|---|---|---|---|---|
| Breitkopf & Härtel (1882), Mozarts Werke Serie XIV, plate W.A.M.590 | #64149 (20 pp) | not identified | not identified | not identified | not identified | Breitkopf & Härtel; Series XIV editorial team, exact responsible editor unspecified | IMSLP reports original 300dpi greyscale converted to 600dpi monochrome; score metadata verified, content/legibility uninspected |
| C.F. Peters (ca.1882), plate 6686 | not identified | #01894 (8 pp) | #01895 (7 pp) | #01896 (7 pp) | #01897 (6 pp) | C.F. Peters; Andreas Moser and Hugo Becker | All four individual part IDs, instruments, page counts and common publisher/editor attribution verified from the same IMSLP group; PDF pages and completeness uninspected |
| Neue Mozart-Ausgabe (1961) | #484904 (36 pp) | not identified | not identified | not identified | not identified | Bärenreiter; Ludwig Finscher | Urtext/critical edition, 600dpi scan according to IMSLP; jurisdiction-specific rights and critical material remain unapproved |
| Gory (2010) | #53488 (41 pp) | #53489 (15 pp) | #53490 (13 pp) | #53491 (13 pp) | #53492 (12 pp) | Gory, edited/typeset by Gory | Same-edition score and all four parts listed; IMSLP says CC BY 3.0, but license compliance, rights and actual content remain unverified |
| Autograph manuscript | #641159 (26 pp) | not identified | not identified | not identified | not identified | Holograph, undated | Manuscript reference only; not interchangeable with published edition |

Additional score #01803 (20 pp) is present, but publisher/editor attribution is not independently established in the visible file group; do not infer that it is the same Breitkopf edition.

## Key correction and selection logic
The four Peters files #01894–#01897 are confirmed **C.F. Peters / Moser–Becker** parts, **not** Breitkopf parts. Pairing them with Breitkopf #64149 yields `score_part_edition_match=different_edition`; do not label as a complete same-edition set. Gory's #53488–#53492 constitute an IMSLP-listed same-edition score/parts group, but `set_completeness=unverified` until PDF inspection. The historical Breitkopf/Peters mixed set may be a useful fallback only after musical comparison. NMA must not be treated as automatically redistributable.

## Catalog, queue and deployment audit
Checked 2026-12-03 12:17 JST:
- GitHub main `CLAUDE.md`, `docs/workflow.md`, and `frontend/src/data/scores/catalog.json` (catalog blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`): 203 work entries. No exact K.590 string-quartet work identified in metadata; substring matches elsewhere (e.g. K.590 incidental numerical matches) must not be counted as the work.
- Existing coordination branch `docs/score-acquisition/README.md` and `queue.json` (queue blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`): 196 entries; existing K.590 Breitkopf/Peters mixed-edition candidate. Cursor still `K.428/421b metadata audited; next K.458`. Do not advance cursor on this audit.
- The repository guide describes Sakura static hosting as production and GitHub Pages as preview. Definitive deployed production URL and a live score-list/detail/PDF endpoint were not established or verified in this run. **Live publication reconciliation incomplete.** A main catalog entry is not proof of a live published PDF; its absence is not proof of live absence.
- Branch-versus-main catalog and Claude's latest live additions/deletions/replacements were not exhaustively reconciled; no published/unpublished status change authorized.

## Pending Claude checks
Verify full movement coverage, actual PDF content/page order/black-white quality, same-edition pairing, work/edition/PDF SHA-256 duplicates against current main and any deployed catalog, Japanese republication rights and attribution requirements. Do not download or publish on this research task. Maintain `rights_status=unknown` and `set_completeness=unverified` until separately reviewed.

Evidence: https://imslp.org/wiki/String_Quartet_No.23_in_F_major,_K.590_(Mozart,_Wolfgang_Amadeus) (IMSLP page metadata inspected 2026-12-03 12:17 JST).
