# Mozart K.499 — IMSLP metadata and SONARIA reconciliation audit

Checked: 2026-12-02 23:18 JST. Candidate-only metadata audit. No PDFs downloaded, no rights approvals, no publication.

## Sources and branch separation
- GitHub main: CLAUDE.md (blob 419efc25bc357971e7d35d6412e898a36da7c71a), docs/workflow.md (blob 7f310350e1229643ed4eaf14e6ee97982df60937), frontend/next.config.ts (blob 764e9b2f6ab67645a38e9028e5c5cd4bd06468cc).
- Collection PR #10, branch coordination/gpt-claude-score-queue: docs/score-acquisition/README.md (blob 82a541a49bdbb37590968cdf84f33f00381ea4bd), queue.json (blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce).
- PR #10 was returned in open PR search.
- Production: NEXT_PUBLIC_SITE_URL defaults to empty in main next.config.ts. Production hostname and actual deployed works/PDF references **not verified**. GitHub Pages is preview, not production.
- main and PR work catalog complete comparison: **not completed**. The guessed frontend/data/catalog.json path returned 404 on both refs; do not treat this as an empty catalog or absence of works. Claude changes, publication and removal cannot be confirmed.

## K.499 — String Quartet No.20 in D major, 2 violins, viola, cello
Source: https://imslp.org/wiki/String_Quartet_No.20_in_D_major%2C_K.499_%28Mozart%2C_Wolfgang_Amadeus%29
IMSLP lists 4 movements; edition metadata only, not file verification.

| IMSLP file | Asset | Publisher/editor | Source reliability and outstanding checks |
| --- | --- | --- | --- |
| #801955 | autograph complete score (28 pp.) | Mozart manuscript, 1786; no editor | Primary manuscript source, but legibility, completeness, scan conditions and reuse rights unverified |
| #01800 | complete score (20 pp.) | publisher/editor not established | Scanned score listing; edition identity and relationship to parts unknown |
| #64144 | complete score (20 pp.) | Breitkopf & Härtel, 1882, Mozarts Werke Series XIV; series editors listed, individual editor unspecified | Historical critical edition; compare against manuscript, PDF and rights not checked |
| #484899 | complete score (34 pp.) | Bärenreiter, Neue Mozart-Ausgabe, 1961; Ludwig Finscher | Scholarly edition; IMSLP country-dependent urtext warning. Japanese rights **unknown**, do not approve |
| #484898 | frontmatter only (12 pp.) | Bärenreiter / Finscher | **Not a complete score**; do not misclassify as such |
| #53473 | complete score (41 pp.) | Gory, 2010; Gory | IMSLP lists CC BY 3.0; license scope, attribution and Japanese redistribution still require review |

IMSLP lists 16 individual part files overall, but same-edition violin I, violin II, viola and cello mappings for these scores were **not independently rechecked this run**. No complete set is asserted. In particular, the score #484899 cannot be paired with unidentified parts as verified same edition.

## Duplicate / cursor controls
- queue.json cursor reads Mozart / string_quartet / 'K.428/421b metadata audited; next K.458'. Preserve this authoritative cursor.
- K.499 has been investigated in earlier research reports; this is a **re-audit**, not a new candidate. No queue insertion, no invented edition ID and no status change.
- Work-level and edition-level duplicate check against full queue and current deployed site remains **incomplete**; do not infer absence from an incomplete catalog lookup.
- The repository CLAUDE.md describes a 2026-11-28 decision permitting publication of pending-rights editions, whereas the collection README prohibits publication before explicit approval. For this collection workflow use the **stricter no-publication rule**, flag the discrepancy for human resolution, and do not alter rights status.

## Follow-up
1. Locate actual catalog and asset manifest paths from repository tree/implementation; compare main and PR by composer + catalog number + edition + file ID, and compare the live production pages separately when the canonical URL is established.
2. For K.499, inventory each of the 4 instrumental parts by IMSLP ID, publisher, editor and edition; keep missing/unverified separate from absent.
3. Reconcile K.458 cursor in queue only after complete deduplication and source checks.
4. No PDF retrieval, rights approval, quality approval, deletion, main push or publication.
