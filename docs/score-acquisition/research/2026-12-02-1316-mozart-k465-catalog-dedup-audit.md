# SONARIA score acquisition audit — 2026-12-02 13:16 JST

## Sources and scope
- GitHub main: `CLAUDE.md`, `docs/workflow.md`, `frontend/src/data/scores/catalog.json` (blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`; 203 works).
- Existing PR #10 branch `coordination/gpt-claude-score-queue`: `docs/score-acquisition/README.md`, `queue.json` (196 items; cursor Mozart string quartet, next K.458), `frontend/src/data/scores/catalog.json` (blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`; 156 works).
- Catalog K.465 is **already present in main** as `mozart-string-quartet-dissonance` with catalog K.465, and also in PR catalog. Existing queue entry `mozart-string-quartet-no19-k465-breitkopf-1882` already exists. **Do not create another candidate.** Main catalog registration is not proof of published site or specific edition/PDF availability.
- Main and PR catalogs differ in total count (203 vs 156); not evidence of deletion or publication. Do not overwrite either catalog.
- Production site URL not established or accessed in this run; live score list/detail/PDF reference comparison **incomplete**. GitHub Pages is a preview, not proof of production deployment. No assertions about actual live availability.

## K.465 IMSLP source audit (metadata only)
Work: Wolfgang Amadeus Mozart, String Quartet No.19 in C major K.465, 2 violins, viola, cello, four movements.
IMSLP work URL: https://imslp.org/wiki/String_Quartet_No.19_K.465_%28Mozart%2C_Wolfgang_Amadeus%29

| Source/edition | IMSLP ID | Editor / publisher | Finding |
| --- | --- | --- | --- |
| Autograph manuscript, 1785 | #838487 | autograph, publisher not applicable | complete score listed, 24 pp; huge 715.68 MB scan; no PDF inspection |
| Johann André, Offenbach, ca.1824 | #428117 | editor not identified | complete score listed, 36 pp; original historical edition metadata |
| Breitkopf & Härtel, Mozarts Werke, 1882 | #64142 | Serie XIV collective; exact individual editor unspecified | complete score listed, 20 pp |
| Bärenreiter, Neue Mozart-Ausgabe, 1962 | #482556 | Ludwig Finscher | complete score listed, 36 pp; urtext/critical edition, separate rights examination required |
| Gory engraving | #53468 | Gory | complete score listed, 43 pp; CC BY 3.0 metadata, terms and attribution require review |
| Historical part set | #33169 / #33170 / #33171 / #33172 | Existing queue labels Artaria & Co.; **verify this attribution against IMSLP part-group publisher metadata before relying on it** | Vn I / Vn II / Va / Vc listed, 9/8/6/6 pp; no PDF inspection |

All file IDs above were observed in IMSLP metadata on 2026-12-02. The four part IDs represent a group separate from the Breitkopf score; **score-part edition match = different/unknown, not verified same edition**. Other parts and Gory same-edition set may exist but were not individually audited in this run.

## Status / unresolved
- New candidate entries: **0**; existing works re-audited: **1** (K.465); score file IDs recorded: **5**; part file IDs recorded: **4**; complete verified sets: **0**.
- Catalog duplication: K.465 already in main and PR catalog, and in acquisition queue. Main catalog count 203, PR catalog count 156.
- PDF content, part completeness, legibility, monochrome, movement coverage, actual public PDF links, publisher/editor attribution for parts, rights in Japan and distribution jurisdictions: **unverified**.
- Published site and Claude publication/deletion/replacement events: **unverified**.
- Queue and cursor unchanged to avoid overwriting concurrent Claude work.
- No PDFs downloaded; no copyright/quality/publication approval; no production changes; no push to main.
