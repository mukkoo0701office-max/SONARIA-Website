# Mozart violin sonata K.29 — source and site audit (2026-12-05 12:23 JST)

## Scope and provenance
- Target order: Haydn → Mozart → Beethoven → Brahms; quartet → violin sonata → cello sonata. Previous run examined Mozart K.27/K.28, so this run examines K.29.
- Checked PR #10 open, branch `coordination/gpt-claude-score-queue`, head SHA `4dd8ff4d7caacaf20770df6b6260f3b0e46a287c` before writing. Main SHA `3ceda6bbd33c7583609b3fc322034ae5a9477793` at lookup.
- Read branch CLAUDE.md, docs/workflow.md, docs/score-acquisition/README.md and queue.json. Queue cursor still says K.590 → Mozart violin sonatas; earlier independent research documents did not advance cursor. Queue file SHA `c042a4696cfcf5638223b4649c62d043a4fdd5e2`. Do not infer K.29 is absent from queue.
- Main queue.json returned HTTP 404; this is not proof that the score is absent from the main catalog.
- Main frontend/next.config.ts specifies GitHub Pages preview under /SONARIA-Website and a Sakura static production deployment; NEXT_PUBLIC_SITE_URL defaults to empty. Production domain not verified.
- Preview https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ inaccessible at check; published work, edition, score and PDF asset comparisons **not completed**. Main catalog, detail pages, and PDF hashes not exhaustively inspected. No published/unpublished determination.

## Work
Mozart, Violin Sonata in D major, K.29 (Op.4 No.4), 1766; violin and piano, two movements (Allegro molto; Menuetto). IMSLP work URL:
https://imslp.org/wiki/Violin_Sonata_in_D_major%2C_K.29_%28Mozart%2C_Wolfgang_Amadeus%29

## Edition and asset candidates (IMSLP page metadata only; PDF not downloaded)
1. **Breitkopf & Härtel, Leipzig, 1879**, Mozarts Werke Serie XVIII, Bd.1 No.14, plate W.A.M. 15. Complete keyboard/violin score **#62271** (4 pages), separate violin part **#62272** (2 pages). Series editors: Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; individual K.29 editor unknown. Historic printed edition, promising source; no PDF-quality or completeness confirmation. Same-edition metadata association, not verified against contents.
2. **Breitkopf & Härtel alternate scan**, complete score **#467418** (4 pages), violin part **#467419** (2 pages). IMSLP marks these EU. Likely same historical edition, but actual identity and duplication versus #62271/#62272 require inspection and hash comparison. Do not register as distinct edition without verification.
3. **Bärenreiter-Verlag, Kassel, 1964**, Neue Mozart-Ausgabe VIII/23, editor **Eduard Reeser**, plate BA 4539. Complete score **#422013** (4 pages), standalone violin part for this file **not identified**. Critical/Urtext-type modern edition. IMSLP notes Non-PD US; Japan and other jurisdictions, editorial/engraving rights and reuse **unverified**. Do not approve.

## Required follow-up
- Check exact K.29 identity, K.29/Op.4 No.4 aliases, edition and file IDs against main Work/Edition/ScoreAsset catalog, queue, PR, deployed pages and site PDF references. Existing queue entries may already cover K.29; do not duplicate.
- Identify piano part coverage (keyboard part appears in complete score but actual pages not inspected), violin part and same-edition match. No cello part required for K.29. Do not mark complete_verified.
- Confirm PDF page sequence, movement coverage, readable engraving, black-and-white printing, scans, rights, SHA-256 and cross-edition differences through Claude's review.
- Preserve queue.json and its cursor until concurrent edits and complete site/catalog reconciliation are possible; then integrate evidence safely and proceed to K.30.

## Safety
Research-only; candidate/research_needed. Rights unknown, quality unverified, publication not approved. No PDFs downloaded, no rights_status changed, no deployment, no direct main push.

Sources: IMSLP K.29 work page above; https://imslp.org/wiki/Neue_Mozart-Ausgabe ; https://imslp.org/wiki/Template%3AViolin_Sonatas_%28Mozart%2C_Wolfgang_Amadeus%29 .
