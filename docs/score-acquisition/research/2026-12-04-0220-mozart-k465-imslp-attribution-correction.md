# Mozart K.465 — IMSLP edition attribution correction (2026-12-04 02:20 JST)

## Scope and sources
- IMSLP primary page (retrieved 2026-12-04 JST): https://imslp.org/wiki/String_Quartet_No.19_in_C_major,_K.465_(Mozart,_Wolfgang_Amadeus)
- GitHub main: `frontend/src/data/scores/catalog.json` (blob SHA 4cd09cd46263fbaaf53282aadfb22151c0821d2b), read 2026-12-04 JST; entire edition/asset/hash inventory not reconciled.
- PR #10 working branch `coordination/gpt-claude-score-queue` head before write `4bb3c5cc5b3dc2ac2f3616cfb6812b985f3e3dba`; `queue.json` blob SHA `21c93d1181b920d3fffd7acaba1e07b3766ba15b`, 196 records.
- Live preview https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ inaccessible via web retrieval; production Sakura domain not established. **Live publication and PDF-reference reconciliation incomplete.** No inference of published/unpublished status.

## High-priority correction — two distinct part sets
The IMSLP original listing **explicitly attributes #251346–#251349 to Ludwig Finscher / Bärenreiter-Verlag (1962), plate BA 4750**. They are **NOT** C.F. Peters / Moser–Becker parts, contrary to the existing K.465 queue record and the prior research note. This is a material edition mismatch, not merely two scans of the same Peters edition.

| Edition | Editor | Score IMSLP # | Violin I | Violin II | Viola | Cello | Notes |
|---|---|---|---|---|---|---|---|
| Breitkopf & Härtel, 1882 | Mozarts Werke Serie XIV collective; exact individual unspecified | 64142 | unknown | unknown | unknown | unknown | Historical score; no matching parts identified |
| C.F. Peters, ca.1882, plate 6686 | Andreas Moser; Hugo Becker | unknown | 01878 | 01879 | 01880 | 01881 | Historical Peters parts, PDF not inspected |
| Bärenreiter-Verlag, 1962, plate BA 4750 | Ludwig Finscher | 482556 | 251346 | 251347 | 251348 | 251349 | Urtext scholarly edition; original-page metadata grouping supports same publisher/editor, but PDF identity and scope unverified; jurisdictional rights unresolved |
| Artaria & Co., ca.1785, plate 59 | First edition, named editor unknown | unknown | 33169 | 33170 | 33171 | 33172 | Early parts; score not matched |
| Gory, 2010 | Gory | 53468 | 53469 | 53470 | 53471 | 53472 | CC BY 3.0 listed; attribution and commercial redistribution conditions require review; PDF uninspected |
| Johann André, 1824 | unknown | 428117 | unknown | unknown | unknown | unknown | Historical score |

IMSLP lists the original work for two violins, viola and cello, four movements. It separately labels the Bärenreiter scan `EU` and warns of country-specific rights for scholarly editions. No PDF was retrieved, no page-by-page checks performed, no rights approval granted.

## Queue reconciliation and safe follow-up
- Existing candidate `mozart-string-quartet-no19-k465-breitkopf-1882` incorrectly has `edition.part_file_ids` #251346–#251349 and `edition.parts_publisher` = Peters, `parts_editor` = Moser/Becker. These must be corrected together to avoid corrupting provenance.
- `part_inventory` presently lists Artaria #33169–#33172, a **different edition** from the Breitkopf score #64142. Maintain `score_part_edition_match=different_edition` or `unknown` as appropriate; do not mark complete.
- Do not create a second K.465 work candidate: one exists already. If a separate Bärenreiter edition candidate is eventually desired, first compare existing main/PR Edition records and PDF hashes and confirm legal suitability.
- Cursor remains `Mozart/string_quartet`, last work K.428, next K.458, because K.458–K.465 and live-site reconciliation are incomplete.
- The current repository's `CLAUDE.md` includes a general rule permitting pending-rights publication; this research automation has the **stricter explicit prohibition on publishing or approving rights**, which is preserved.
- No PDF download, rights status changes, publication, main push, or destructive edits. This is a research-only corrective note to avoid overwriting concurrent Claude changes.
