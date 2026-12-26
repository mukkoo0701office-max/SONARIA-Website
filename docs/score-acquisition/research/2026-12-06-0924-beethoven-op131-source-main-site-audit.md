# SONARIA score-source and site audit — 2026-12-06 09:24 JST — Beethoven Op.131

## Scope and boundaries
Research-only addendum. No PDFs downloaded, no rights or quality approval, no publication, no main push. Source pages consulted 2026-12-06 09:24 JST. GitHub branch reads during this run; published site access was not established. Existing queue entries preserved, no cursor changes.

## Reconciliation
- Queue (PR branch): 196 items; existing record `beethoven-op131-breitkopf-score-schott-parts` is `research_needed`. New work/edition candidate count **0**; duplicate work avoided. Queue cursor remains Mozart / string_quartet / K.590, so this Beethoven retrospective audit must not advance it.
- main `frontend/src/data/scores/catalog.json`: 302 works. `beethoven-string-quartet-14` has edition `imslp-182346`, four parts (violin1, violin2, viola, cello), all rights `pending`; **no score asset in this edition**. Op.130 has score edition `imslp-973813` and separate parts edition `imslp-182309`, both pending. Metadata does not establish edition compatibility or public reachability.
- PR branch catalog: 156 works, no literal Op.130/Op.131 work IDs. Do not copy or overwrite this stale catalog. These are different Git revisions, not proof of deletions on live site.
- Live SONARIA URL: not reliably determined from deployment settings in this pass. Attempted GitHub Pages `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` inaccessible via browsing tool; `https://www.mukkoo0701music.jp/` resolves to legacy Jimdo site, not evidence of SONARIA live catalog. **Published site reconciliation incomplete**. No claim that Op.131 is published/unpublished. Live score detail and PDF HTTP checks not performed.

## IMSLP Op.131 source comparison
Work: Beethoven String Quartet No.14 in C-sharp minor, Op.131, string quartet (Vn I, Vn II, Va, Vc), seven movements.
Source: https://imslp.org/wiki/String_Quartet_No.14%2C_Op.131_%28Beethoven%2C_Ludwig_van%29
File IDs below are IMSLP page metadata only; PDF content, pagination, completeness and licensing for SONARIA not independently tested.

| File ID | Type | Publisher/editor | Assessment and outstanding verification |
|---|---|---|---|
| #51356 | score, 26 pp | Schott, Mainz, 1827, plate 2692; first edition | Historically valuable; page-level legibility and complete seven movements unverified |
| #51357 | complete parts, 53 pp | Schott first-edition context; individual bibliographic match needs confirmation | Potential same-edition partner for #51356; verify 4 parts, 7 movements, print/plate and scan quality |
| #973814 | score, 40 pp | Breitkopf & Härtel, 1863, Werke series 6 no.50, plate B.50; editor unspecified | Existing queue score; different edition from Schott parts, not a matched set |
| #04768 | score, 40 pp | Breitkopf & Härtel, 1863; Dover 1970 reprint | IMSLP reports monochrome 600dpi; physical legibility and identity with #973814 unverified |
| #00901 | score, 55 pp | Will Oram, Mutopia Project, 2005, CC BY 3.0 indicated on IMSLP | Modern typesetting; separate attribution/license and accuracy review; no automatic rights approval |
| #23373 | score, 86 pp | Gory, 2008, CC BY 3.0 indicated on IMSLP | Modern engraving; accuracy, attribution and reuse terms need checking |
| #774463 | autograph score, 186 pp | Beethoven manuscript 1826, PL-Kj | Historical source, not a substitute for performance edition; quality and rights of scan unverified |

Existing queue lists Schott individual parts: violin_1 #182346, violin_2 #182347, viola #182348, cello #182349. Each remains `unverified` until PDF-level checks. Existing main edition uses #182346 as edition ID with four assets, not four verified IMSLP file IDs. Schott #51356 + #51357 is a plausible historically aligned pair **not yet verified as the same edition**; compare plates, contents and readings before considering a matched set.

## Op.130 follow-up: correct part identity
Source: https://imslp.org/wiki/String_Quartet_No.13%2C_Op.130_%28Beethoven%2C_Ludwig_van%29
IMSLP page shows #182309 violin 1, #182310 violin 2, #182311 viola, and remaining cello ID must be rechecked from page metadata. Therefore `imslp-182309` in main is an edition label, **not proof that all four assets are identical PDF #182309**. The Op.130 finale (replacement finale versus Große Fuge Op.133) needs movement-specific validation. Do not infer complete set or matching edition.

## Follow-up for Claude
1. Verify the four Schott Op.131 parts individually, all seven movements, and whether #51357 is an identical print to the individual parts.
2. Compare Schott score #51356 with Schott parts; compare Breitkopf score #973814/#04768 only as a different edition.
3. Inspect main Op.131 asset source fields and SHA-256 values against source IDs before asserting duplicates; check Op.130 cello source and finale.
4. Resolve canonical SONARIA deployed URL from deployment config, inspect live score listing/detail and PDF links, and record independent check time.
5. Preserve queue cursor and rights `pending`; no approval without explicit human decision.

Status: research_needed; quality unverified; rights unapproved/unknown for reuse; live publication unknown.
