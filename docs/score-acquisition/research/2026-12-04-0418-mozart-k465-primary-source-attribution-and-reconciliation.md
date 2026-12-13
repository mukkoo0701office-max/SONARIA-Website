# Mozart K.465 — IMSLP primary-source attribution and SONARIA reconciliation
Checked: 2026-12-04 04:18 JST (IMSLP page retrieved this run)
Source: https://imslp.org/wiki/String_Quartet_No.19_in_C_major,_K.465_(Mozart,_Wolfgang_Amadeus)
Scope: candidate research only; no PDF downloaded, rights approval, quality approval, or publication.

## Critical correction to existing queue
The existing K.465 record (`mozart-string-quartet-no19-k465-breitkopf-1882`) assigns #251346–#251349 to C.F. Peters / Andreas Moser / Hugo Becker. **This is incorrect according to the actual IMSLP page grouping.** #251346 (Vn1), #251347 (Vn2), #251348 (Va), #251349 (Vc) appear under **Bärenreiter-Verlag, 1962, Ludwig Finscher, plate BA 4750**. The **Peters / Moser / Becker** group is #01878 (Vn1), #01879 (Vn2), #01880 (Va), #01881 (Vc), Leipzig C.F. Peters, ca.1882, plate 6686. The two sets are **different editions**, not alternate scans of the same Peters publication. Earlier research notes contradict one another: resolve against the source page, not previous summaries. This file is an independent correction record; do not assume the queue has already been repaired.

## Original instrumentation and edition groups
Work: String Quartet No.19 in C major, K.465; 2 violins, viola, cello; four movements.
| Edition / publisher / editor | Full score | Individual parts (Vn1, Vn2, Va, Vc) | Source-based assessment |
|---|---|---|---|
| Breitkopf & Härtel, 1882, *Mozarts Werke* Serie XIV, collective editors (individual attribution unspecified) | #64142 (20 pp; 600dpi monochrome conversion) | Not identified in same edition | Historic engraved score; score/part matching unverified |
| Artaria & Co., Vienna, ca.1785, first edition (editor unnamed), plate 59 | Not identified | #33169, #33170, #33171, #33172 | Historic first-edition parts; scan contents uninspected |
| C.F. Peters, Leipzig, ca.1882, Andreas Moser / Hugo Becker, plate 6686 | Not identified | #01878, #01879, #01880, #01881 | Four individually listed parts; PDF contents uninspected |
| Bärenreiter-Verlag, Kassel, 1962, Ludwig Finscher, plate BA 4750 | #482556 (NMA VIII/20; plate BA 4530 shown for score) | #251346, #251347, #251348, #251349 | Scholarly/urtext; rights of editorial material require legal review; matching engraving and completeness not verified |
| Gory, 2010, editor/publisher Gory | #53468 | #53469, #53470, #53471, #53472 | Same editor/publisher group, CC BY 3.0 shown; quality and license applicability unverified |
| Johann André, Offenbach, 1824, plate 4786 | #428117 | Not identified | Historical full score; no matched parts verified |
| Autograph, 1785 | #838487 | Not applicable | Manuscript reference only, not an engraved publication candidate |

All IDs and edition groupings above come from the IMSLP **Scores** and **Parts** sections of the linked original-work page. These are *metadata identifications*, not PDF inspections, proof of complete movements, or proof of republication rights in Japan. IMSLP page's urtext commentary specifically advises local legal verification.

## Existing queue and catalog reconciliation
- Working PR branch `coordination/gpt-claude-score-queue` was read: `queue.json` blob SHA `21c93d1181b920d3fffd7acaba1e07b3766ba15b`; **196 candidate records**. K.458, K.464 and K.465 already have records; no new duplicate record is justified.
- Formal cursor remains Mozart / string_quartet / "K.428/421b metadata audited; next K.458". Do not advance without a complete reconciliation.
- K.465 queue currently combines Breitkopf score #64142 and Artaria parts #33169–#33172 (different editions); `edition.part_file_ids` simultaneously incorrectly attributes Bärenreiter #251346–#251349 to Peters. Keep `score_part_edition_match=different_edition`, `set_completeness=unverified`, and rights status unknown.
- `frontend/src/data/catalog.json` was not found on main at the attempted path. This does **not** prove that the site has no catalog: actual path discovery is still required.
- Main `frontend/next.config.ts` has `NEXT_PUBLIC_SITE_URL` defaulting to empty and `NEXT_PUBLIC_INDEXABLE` defaulting to 0; a GitHub Pages preview base path is documented. A definitive Sakura production URL was not established here.
- Live published pages, individual score detail pages, PDFs and exact work/edition/hash matching were **not verified**. Public-site vs main vs PR comparisons remain incomplete; do not mark published/unpublished or infer Claude modifications.
- Main rules consulted: `CLAUDE.md`, `docs/workflow.md`; PR rules: `docs/score-acquisition/README.md`, `docs/score-acquisition/queue.json`. Never push to main.

## Next safe action
Re-fetch `queue.json` and its current blob SHA; correct only K.465's misattributed `edition.part_file_ids` / `parts_publisher` / `parts_editor` and the associated edition-comparison prose, preserving any concurrent Claude edits. Keep edition groups distinct and report unknown score/parts matching. Locate the actual main catalog path and verify the deployed site before changing duplication or publication status.
