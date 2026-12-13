# Beethoven Op.132 — edition and main/site audit (2026-12-06 10:20 JST)

## Scope and source
- Work: String Quartet No.15 in A minor, Op.132, 5 movements; two violins, viola, cello.
- IMSLP work page (opened 2026-12-06 JST): https://imslp.org/wiki/String_Quartet_No.15%2C_Op.132_%28Beethoven%2C_Ludwig_van%29
- Research only; no PDF downloaded, no rights approval, no quality pass, no publication.
- Existing queue ID: `beethoven-op132-breitkopf-score-schott-parts`; do not duplicate work or edition.

## Verified IMSLP page metadata (not PDF inspection)
| Material | IMSLP ID | Publisher / editor | Scope / caveat |
|---|---|---|---|
| Full score | #51359 | Schlesinger, first edition, Berlin, plate 1447 | 29 pages; original first-edition score; complete score label, uninspected |
| Full score | #973815 | Breitkopf & Härtel, Beethovens Werke Serie 6, 1863, plate B.51 | 48 pages, metadata only |
| Full score | #04769 | Breitkopf & Härtel 1863, Dover 1970 reprint | 30 pages, IMSLP notes monochrome 600 dpi; uninspected |
| Full score | #23573 | Gory, editor and publisher, 2008 | 68 pages; CC BY 3.0 as listed, license and Japan reuse not approved |
| Complete parts | #51360 | Schlesinger, first edition, Berlin, plate 1443 | 64 pages combined; all four parts / movements not independently checked |
| Complete parts | #51358 | Manuscript, date unknown | 59 pages; different source, uninspected |
| Violin I | #182305 | Schott, Mainz, ca.1867, plate 18900 | 6 pages; uninspected |
| Violin II | #182306 | Schott, Mainz, ca.1867, plate 18900 | 6 pages; uninspected |
| Viola | #182307 | Schott, Mainz, ca.1867, plate 18900 | 6 pages; uninspected |
| Cello | #182308 | Schott, Mainz, ca.1867, plate 18900 | 6 pages; uninspected |
| Violin I/II/Viola/Cello | #29081/#29082/#29083/#29084 | Gory editor/publisher, CC BY 3.0 | 25/25/25/24 pages, uninspected |

All IDs are findable from the work page. Schlesinger score #51359 and parts #51360 have different plate numbers; same-edition compatibility remains to be checked. Breitkopf #973815 plus Schott #182305–308 are **different editions**, not a verified matching set. Gory #23573 with Gory #29081–084 may be a more internally consistent set but needs musical, attribution/license and quality review.

## Three independent states
- **GitHub main** (connector read 2026-12-06 10:20 JST): `frontend/src/data/scores/catalog.json`, blob SHA `9db59f8cd6fdcc6304b098468d02c4d1dc98de18`, 302 works. `beethoven-string-quartet-15` already exists, with Breitkopf score #973815 and Schott parts #182305–308 in separate editions. Each has a PDF file path, a release URL and SHA-256 metadata. Rights are `pending`. These are repository references, **not proof of public availability or file contents**.
- **Working PR #10 branch** (connector read 2026-12-06 10:20 JST): 156 works in its own older `catalog.json` (blob SHA `df20cbef1ccde3abdba50049318622dfdf6be761`), no literal Op.132 entry; queue `queue.json` blob SHA `c042a4696cfcf5638223b4649c62d043a4fdd5e2`, 196 candidates, already includes Op.132. Queue cursor remains Mozart K.590, not moved to avoid overwriting concurrent workflow. Do not interpret old branch catalog as main.
- **Public site**: attempted `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` on 2026-12-06 JST; unavailable to the web reader. Official production domain and deployed revision not independently confirmed. Listing/detail/PDF HTTP availability and contents **not verified**. No inference of published/unpublished status.

## Duplicate and next-step audit
- Existing Op.132 queue and main work mean **zero new work records**; retain existing IDs and data.
- Need compare SHA-256 of the actual assets with source files (not downloaded here), verify five movements, full four-part coverage, publisher/editor identities, source editions and licensing.
- Important main-vs-PR drift: 302 vs 156 works; never replace main catalog from stale PR.
- Source metadata is verified on IMSLP page only; PDF quality, actual rights in Japan and redistribution permission are unverified. No approval given.
- Next chronological target: Beethoven String Quartet No.16 Op.135, after checking current main and queue for duplicate; also reconcile pending Op.132 edition match.
