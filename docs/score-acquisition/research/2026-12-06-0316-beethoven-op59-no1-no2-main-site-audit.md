# Beethoven Op.59 Nos.1–2 — edition and site inventory audit
Checked: 2026-12-06 03:16–03:25 JST (metadata only; no PDF downloaded)

## Scope and safety
Read CLAUDE.md, docs/workflow.md (main), docs/score-acquisition/README.md and queue.json (PR branch). Existing queue has 196 items, including both Op.59 Nos.1–2. Cursor remains Mozart / string_quartet / K.590, deliberately unchanged due to concurrent work. No new candidate inserted, no rights or publication status modified.

## Sources and edition comparisons
- Op.59 No.1 (F major): https://imslp.org/wiki/String_Quartet_No.7%2C_Op.59_No.1_%28Beethoven%2C_Ludwig_van%29
  - Breitkopf & Härtel, Leipzig, 1862, complete score #973807 (alternative #04761, monochrome 600dpi, later Dover reprint). Editor not individually identified. Historically established complete score; PDF pages and accuracy not inspected.
  - Johann André, Offenbach, circa 1830, score #592518, listed as first score edition, 400dpi COLOR scan: reject for black-and-white preference pending alternatives; editor not identified.
  - Bureau des Arts et d'industrie, Vienna, 1808, complete parts #51161, first-edition parts; editor not identified. Original-edition source, but actual four-part division/legibility uninspected.
  - N. Simrock 1808 four part scans #328852 (Vn I), #328853 (Vn II), #328854 (Va), #328855 (Vc), each shared across Op.59 Nos.1–3 according to existing queue. Publisher/editor and individual work boundaries require verification against source. NOT same edition as Breitkopf 1862 score.
- Op.59 No.2 (E minor): https://imslp.org/wiki/String_Quartet_No.8%2C_Op.59_No.2_%28Beethoven%2C_Ludwig_van%29
  - Johann André, Offenbach, circa 1830, complete score #592966, plate 5299, first score edition; editor not identified. Historical edition, image quality and monochrome suitability unverified.
  - Breitkopf & Härtel, 1862, complete score #973808 (existing queue metadata), editor not individually identified; PDF uninspected.
  - Existing queue assigns the same Simrock part files #328852–855 spanning Op.59 Nos.1–3; do not count as four newly unique PDFs for this work. All four parts listed but movement/page boundaries unverified. Different edition from Breitkopf score.

Instrumentation for both: violin I, violin II, viola, cello. Source metadata only, not evidence of playable or matching full sets. Rights: unknown for Japanese republication, including scans/reprints; IMSLP's own labels are not SONARIA authorization. Quality: unverified. All candidates held at research_needed, not approved.

## Three-way comparison
1. **main**: frontend/src/data/scores/catalog.json (blob SHA 9db59f8cd6fdcc6304b098468d02c4d1dc98de18) has work IDs beethoven-string-quartet-7 (Op.59/1) and beethoven-string-quartet-8 (Op.59/2). Op.59/1 contains named local PDF references and release download references for Vn I, Vn II, Va and Vc; this is a catalog registration, not proof the URLs currently serve files. Existing source/edition identity and hashes must be compared before calling these newly researched editions missing.
2. **working PR**: queue.json blob SHA c042a4696cfcf5638223b4649c62d043a4fdd5e2 already includes beethoven-op59-no1-simrock-parts-breitkopf-score and beethoven-op59-no2-simrock-parts-breitkopf-score. Both research_needed, rights unknown. Existing score and part identifiers retained. Cursor untouched.
3. **published preview**: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ could not be retrieved by the web tool (internal error). Official production URL cannot be established from main next.config.ts because NEXT_PUBLIC_SITE_URL defaults to blank; docs specify Sakura production and GitHub Pages preview. Live page/asset verification INCOMPLETE. Do not infer publication status from catalog alone.

## Required next checks
- Check live score list, detail pages, PDF responses, per-part movement completeness, and edition equivalence once preview/production is accessible.
- Compare main catalog SHA-256 references to queue edition identities, without downloading PDFs during GPT research.
- Verify whether #328852–855 are truly Simrock 1808 multi-work scans; first-edition Bureau parts #51161 must not be silently conflated.
- Audit Op.59 No.3 next. Recheck main and branch SHA immediately before further updates. No PDF download, approval, publication or main push occurred.
