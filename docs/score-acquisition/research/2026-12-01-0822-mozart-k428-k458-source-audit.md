# SONARIA IMSLP source audit — Mozart K.428 and K.458
Checked: 2026-12-01 08:22 JST. Research-only; NOT a queue registration or rights approval.

## Source-of-truth separation
- main: b882be08bca1aa1b3cf082517c7744f1a457c42c (GitHub branch endpoint, checked 08:22 JST).
- PR #10: https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10 (open at check); research branch coordination/gpt-claude-score-queue.
- Production site: not identified. Both Next.js configs default NEXT_PUBLIC_SITE_URL to empty; production URL, deployed catalogue, detail pages and PDF references NOT VERIFIED. GitHub preview URL is not proof of production.
- queue.json: blob SHA 3d321923ef5dc499fa70bdc2290999cb30dab8ce; content retrieval returned empty. Existing records, edition duplication and cursor NOT VERIFIED. No queue or cursor modification. Do not add these as new candidates before comparing to queue and main catalogue.

## K.428 / K.421b — String Quartet No.16, E-flat major
Source: https://imslp.org/wiki/String_Quartet_No.16_in_E-flat_major%2C_K.428%2F421b_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin I, violin II, viola, cello; four movements.
- Breitkopf & Härtel, Mozarts Werke Serie XIV, Leipzig 1882, plate W.A.M. 428; complete score IMSLP #64138; individual editor not established. Historical collected edition, not proof of critical accuracy. Parts from same edition NOT verified.
- Gory, editor/publisher Gory, typeset 2010; complete score #53453, violin I #53454, violin II #53455, viola #53456, cello #53457. Listed as one edition group on IMSLP; page completeness, engraving quality, matching music and license conditions NOT independently checked. IMSLP lists CC BY 3.0; downstream license and attribution review required.
- Bärenreiter Neue Mozart-Ausgabe, editor Ludwig Finscher, 1962/1990, plate BA 4750; scholarly source; actual scan, full part inventory, legal status by jurisdiction and commentary rights NOT checked.
- Autograph manuscript #838469; not an engraved performance set.
Edition matching: Gory files listed as same group, physical comparison not performed; set_completeness=unverified; rights_status=unknown.

## K.458 — String Quartet No.17, B-flat major ('Hunt')
Source: https://imslp.org/wiki/String_Quartet_No.17_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
Instrumentation: violin I, violin II, viola, cello; four movements.
- Breitkopf & Härtel, Mozarts Werke Serie XIV, Leipzig 1882, plate W.A.M. 458; complete score #64140; Series XIV editors, exact individual editor unspecified. Historic source, parts from matching edition not verified.
- A. Payne's Musikverlag, Leipzig, plate 34, undated; complete score #178854; editor unknown; edition quality and relation to other part sets unverified.
- Bärenreiter Neue Mozart-Ausgabe, scholarly critical score #482550; editor, matching parts and rights require individual verification.
- Rick Henry modern typeset based on Artaria first edition, IMSLP page lists CC BY-NC-SA 4.0; not suitable for unrestricted commercial reuse without legal review.
For all K.458 versions: individual violin I/II, viola, cello part identifiers and edition-match NOT fully audited. set_completeness=unverified; rights_status=unknown.

## Required follow-up before queue mutation
1. Recover and parse queue.json in full, compare K.428/K.458 work IDs, edition IDs, file IDs and cursor; preserve Claude edits.
2. Compare main's published works/editions/assets and any confirmed deployed site separately; never equate a repo work with published status.
3. Verify individual parts and edition consistency, legibility, grayscale, complete movements, rights in Japan and overseas.
4. No PDF downloads, rights approvals, publication, deletion or direct main push were performed.
