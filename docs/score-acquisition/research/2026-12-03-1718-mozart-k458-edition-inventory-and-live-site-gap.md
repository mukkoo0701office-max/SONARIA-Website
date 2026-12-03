# 2026-12-03 17:18 JST — Mozart K.458 source/edition and site reconciliation

## Scope and provenance
- Main: `2305de2053711364e525adf88c70c3e8f7f50af3` (PR base SHA; main catalog file fetched independently in this run; live branch HEAD may differ)
- Working PR #10: `1634b1fcd1604656996bd39c13315155f3133665` at inspection; branch `coordination/gpt-claude-score-queue`
- IMSLP source inspected 2026-12-03 17:18 JST: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
- Preview URL inferred from frontend/next.config.ts: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible on this run. Production Sakura URL not established. **Live published-site reconciliation incomplete.**
- Main catalog `frontend/src/data/scores/catalog.json`: 203 works; working PR catalog: 156 works. K.458 metadata search (work id/title/catalog) yielded no match in either; this does **not** establish non-publication or absence of a differently named edition/PDF.

## K.458 (string quartet: violin I, violin II, viola, cello)
All IMSLP identifiers below are **page metadata only**; no PDF fetched or inspected.

| Edition / source | Complete score IMSLP ID | Violin I | Violin II | Viola | Cello | Publisher / editor | Assessment |
|---|---|---|---|---|---|---|---|
| Artaria first edition c.1785 | unknown | #33157 | #33158 | #33159 | #33160 | Vienna: Artaria & Co., plate 59; first edition | Original parts set identified; score in same edition not identified |
| C.F. Peters c.1882 | unknown | #01870 | #01871 | #01872 | #01873 | Leipzig: C.F. Peters, plate 6686; Andreas Moser / Hugo Becker | Four parts listed; no same-edition score identified |
| Gory 2010 | #53458 | #53459 | #53460 | #53461 | #53462 | Gory, editor and publisher; IMSLP CC BY 3.0 | Same listed edition across score and four parts; **physical completeness and reuse rights unverified** |
| Rick Henry 2016 | #438310 | #438311 | #438312 | #438313 | #438314 | Rick Henry; based on Artaria first edition | CC BY-NC-SA 4.0 listed: noncommercial condition; hold for commercial use review |
| Breitkopf & Härtel 1882 | #64140 | unknown | unknown | unknown | unknown | Mozarts Werke Serie XIV; series editors, exact editor unspecified | 16pp, IMSLP says 300dpi grayscale converted to 600dpi monochrome; no same-edition parts identified |
| Jean André c.1824 | #428115 | unknown | unknown | unknown | unknown | Offenbach, plate 4783; editor unknown | Historic score, part match unknown |
| A. Payne's Musikverlag | #178854 | unknown | unknown | unknown | unknown | Leipzig, plate 34; editor unknown | Alternate score; part match unknown |
| Bärenreiter 1962 | #482550 | unknown | unknown | unknown | unknown | Neue Mozart-Ausgabe, Ludwig Finscher | Urtext scan; specific legal review necessary |
| Autograph 1784 | #805769 | n/a | n/a | n/a | n/a | Holograph manuscript | Primary source, not practical engraved part set |

IMSLP lists #482551 as **one-page fragment**, not complete score. Arrangement entries (including flute quartet) must not be confused with the original instrumentation.

## Duplication and next actions
- Existing queue record: `mozart-string-quartet-no17-k458-breitkopf-1882`; do not add duplicate work or edition.
- Queue has 196 items, cursor `K.428/421b metadata audited; next K.458`. Cursor intentionally **not advanced** until main/PR/live reconciliation and queue record enrichment.
- Potential useful addition to the existing queue record on a future safe edit: Gory same-edition score + four individual parts; Artaria and Peters four-part IDs; rights and PDF checks remain unverified.
- Source file IDs are IMSLP listing IDs, not validated download URLs; source_file_url remains unknown.
- Pending: inspect score and every part for all movements, legibility, black-and-white suitability, matching editions, file hashes; verify copyright and license for Japan and other target jurisdictions. No rights status approval, download, publication, deletion or main push.
- The main CLAUDE.md permits pending files in certain production contexts, while the score-acquisition README requires human approval. This research-only workflow uses the stricter **no auto-publication** rule without changing either policy.
