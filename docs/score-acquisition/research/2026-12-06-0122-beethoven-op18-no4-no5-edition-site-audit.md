# Beethoven Op.18 Nos.4–5 — edition and site audit (2026-12-06 01:22 JST)

## Scope / provenance
- Repository: mukkoo0701office-max/SONARIA-Website
- main head at inspection: 220c1f2c8aa413db47a2cc6d1840fc13fe01b960 (merged PR #114, SEO-library); catalog.json header generatedAt 2026-12-05T12:25:00+00:00.
- Existing collection PR #10 head before this report: 3fcbe09457514b9344463c869eb5ff75d57e765a.
- Work queue: 196 entries, cursor Mozart / string_quartet / K.590. This is out of sync with recent Beethoven research. Do not silently advance it.
- Both works already exist in queue: beethoven-op18-no4-roentgen-breitkopf-parts, beethoven-op18-no5-roentgen-breitkopf-parts. New work records: 0. Existing records not overwritten.
- Public GitHub Pages preview attempted: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ ; inaccessible through research browser. Actual production domain not established: next.config.ts uses NEXT_PUBLIC_SITE_URL environment setting and Sakura static export. Published-state and PDF/edition duplicate audit **incomplete**; do not infer missing/present.
- Main catalog path confirmed: frontend/src/data/scores/catalog.json; only header inspected, not complete work/edition/PDF hashes. Thus main-versus-PR edition-level duplication remains unverified. No Claude additions/deletions are asserted without evidence.

## Op.18 No.4 in C minor — two violins, viola, cello
IMSLP: https://imslp.org/wiki/String_Quartet_No._4_%28Beethoven%2C_Ludwig_van%29
- Jean André, Offenbach 1829, score #274829, 14pp, 400dpi **color**: unsuitable under monochrome preference unless compliant alternate verified; editor unspecified.
- Breitkopf & Härtel, Leipzig 1862, complete score #973804 (18pp), alternate scan #04758 (18pp, 600dpi monochrome, Dover reprint). Editor unspecified. Historical collected edition; PDF integrity uninspected.
- B. Schott's Söhne, Mainz 1867, individual parts: Vn I #224884, Vn II #224885, viola #224886, cello #224887. Editor unspecified; listed four parts, movement completeness and readability not examined.
- Breitkopf & Härtel, Leipzig 1886, Engelbert Röntgen edited complete parts #293521 (46pp, four-part bundle). Different edition from 1862 Breitkopf score: **not a same-edition set**.
- G. Henle Verlag 1962, Paul Mies, score #880574 (EU-restricted tags); modern scholarly edition, regional rights and original editorial content unapproved; hold.

## Op.18 No.5 in A major — two violins, viola, cello
IMSLP: https://imslp.org/wiki/String_Quartet_No.5%2C_Op.18_No.5_%28Beethoven%2C_Ludwig_van%29
- Jean André, Offenbach 1829, score #274828 (14pp), color scan; editor unspecified; not preferred for black-and-white source policy.
- Breitkopf & Härtel, Leipzig 1862, complete score #973805 (20pp), alternate monochrome scan #04759 (20pp, Dover reprint 1970); editor unspecified. Historical edition, quality unverified.
- Vienna Mollo first edition 1801, individual parts Vn I #112717, Vn II #112718, viola #112719, cello #112720; **IMSLP warns barely readable 50dpi color**: deprioritize.
- Breitkopf & Härtel 1886, Engelbert Röntgen edited complete parts #293602 (48pp), converted monochrome; distinct edition from 1862 score, collate differences before combining.
- G. Henle Verlag 1962, Paul Mies, score #880575 (EU-restricted tags); hold for rights review.

## Required follow-up
1. Compare work IDs, opus/catalog aliases, edition IDs and PDF SHA-256 in complete main catalog, actual public site and PR before new queue insertion. No publication inference from GitHub source alone.
2. Verify all four parts, movement coverage, page order, scan quality, standard notation and same-edition score/part matches. Historical publisher does not automatically certify scan quality or republication rights.
3. Confirm region-specific copyright, reprint/scanning conditions and editorial contributions. **rights_status remains unknown; no approval.**
4. Reconcile cursor K.590 against completed Mozart sonata and Beethoven research only after checking Claude's latest queue edits.
5. Next: Beethoven Op.18 No.6, then continue according to established priority and actual inventory gaps.

No PDFs fetched, rights/quality approved, site published, or main pushed.
