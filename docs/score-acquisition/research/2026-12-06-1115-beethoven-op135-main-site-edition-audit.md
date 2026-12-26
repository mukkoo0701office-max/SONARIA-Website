# Beethoven String Quartet No.16 Op.135 — metadata / main / site audit

Checked: 2026-12-06 11:15 JST (approx.; source retrieval during this run). Research only. No PDF downloaded, no rights or quality approval, no publication.

## Sources and branch separation
- IMSLP work: https://imslp.org/wiki/String_Quartet_No.16%2C_Op.135_%28Beethoven%2C_Ludwig_van%29
- GitHub main: frontend/src/data/scores/catalog.json (blob SHA 9db59f8cd6fdcc6304b098468d02c4d1dc98de18), 302 works.
- Collection branch: coordination/gpt-claude-score-queue, catalog 156 works; queue.json blob SHA c042a4696cfcf5638223b4649c62d043a4fdd5e2, 196 candidates; these are not equivalent to current main.
- Production deployment per CLAUDE.md: Sakura static hosting, actual custom-domain URL not established; GitHub Pages is a preview at https://mukkoo0701office-max.github.io/SONARIA-Website/ . Preview /ja/scores/ fetch failed, so live listing, detail pages, PDF endpoints and actual production status remain **unverified**. Old Jimdo site https://www.mukkoo0701music.jp/ accessible but is NOT evidence of new SONARIA deployment.
- No claim that an unverified live page is unpublished.

## Work identity and edition comparison
Beethoven, String Quartet No.16 in F major, Op.135, four movements; violin I, violin II, viola, cello. IMSLP metadata only:
1. Schlesinger first-edition full score #51364, Berlin, plate 1448, 18 pp; editor described as first edition, named editor not stated. Parts bundle #51365, Schlesinger, plate 1444, 36 pp. Same publisher but distinct plates: musical identity, completeness and same-edition pairing **not verified**. High historical-source interest, quality untested.
2. Breitkopf & Härtel 1863, Ludwig van Beethovens Werke Serie 6 Band 2 No.52, score #973816, 18 pp; named editor unknown. Alternative scan/reprint #04770, Dover 1970, metadata says monochrome 600dpi. Neither has a matched Breitkopf four-part set identified here. Reliability as established historical publication; PDF legibility and rights unverified.
3. Universal Edition Philharmonia ca.1920 / Kalmus ca.1937 score #01760, 29 pp; IMSLP notes low resolution. Named editor unknown; parts not identified; lower scan priority.
4. Gory 2008 typeset score #23766, 42 pp, editor Gory, CC BY 3.0 as labelled by IMSLP. Parts not verified; new editorial copyright/license obligations require separate review. Not approved.
5. Separate parts #182232 violin I, #182233 violin II, #182234 viola, #182235 cello (the last file number requires independent verification); scan attribution Aldona Jones / US-R; publisher and exact edition must be checked on IMSLP. Do not assume identity with Schlesinger or Breitkopf score.

All numbers and publication labels are IMSLP page metadata, NOT PDF inspections. Full four movements, all parts, pagination, scan fidelity, publisher/edition match, Japan/other-jurisdiction rights, and reuse conditions remain open.

## Duplication and collection status
- Existing queue entry: beethoven-op135-breitkopf-score-schlesinger-parts, research_needed; **no duplicate candidate added**.
- main contains beethoven-string-quartet-16, Op.135, edition imslp-182232, four individual parts (violin1/violin2/viola/cello), rights pending; no score asset in that work's catalog entry. Files and SHA-256 were not downloaded/verified; edition attribution needs inspection.
- collection branch catalog has no Op.135 work entry. This is stale branch data, not evidence of absence from main or live site.
- Main already has four part references, so treat missing-score as catalog-level finding only. Do not infer actual file availability.
- Queue cursor remains Mozart K.590; no cursor change because this is a parallel re-audit of Beethoven and Mozart stage completion has not been established.
- Changes made: this independent research report only; no edits to shared queue or catalog; no status/rights mutation.

## Next
Verify the exact edition of main's #182232 parts, confirm #182235, locate matching score and four parts, reconcile Claude's current catalog against live production after site access becomes possible, then proceed to next Beethoven quartet target (Op.133 as separately catalogued Great Fugue, or remaining quartet inventory) according to queue policy.
