# Mozart K.304 / K.305 edition and deployment audit — 2026-12-05 16:15 JST

## Scope and safety
Research-only. No PDF downloaded, no rights or quality approval, no public deployment. Source metadata ≠ PDF inspection. Existing queue records retained unchanged to avoid conflicts with Claude. Checked existing PR #10 (open) and its branch head 67e133742a367bad46b80a0fae594bc34284ceda; main branch SHA 3ceda6bbd33c7583609b3fc322034ae5a9477793. Times are run-time observations, not a guarantee of concurrent consistency.

## Duplicate and cursor check
- PR queue.json: 196 items, blob c042a4696cfcf5638223b4649c62d043a4fdd5e2.
- K.304/300c existing ID: mozart-violin-sonata-k304-breitkopf-1879, primary IMSLP #63029.
- K.305/293d existing ID: mozart-violin-sonata-k305-breitkopf-1879, primary IMSLP #63047.
- No new work record created; alternative editions are research-only, not automatically new approved records.
- Cursor still Mozart/string_quartet/K.590, out of sync with violin-sonata research. Not advanced until reconciled with Claude's edits.

## K.304/300c, E minor — violin and piano
IMSLP: https://imslp.org/wiki/Violin_Sonata%2C_K.304_%28Mozart%2C_Wolfgang_Amadeus%29

| Edition | Score IMSLP ID | Violin part IMSLP ID | Publisher/editor | Evidence / qualification |
|---|---|---|---|---|
| Breitkopf & Härtel, Mozarts Werke, 1879 | 63029 | 63030 | Series XVIII editorial team (Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee); exact individual editor unknown | 10pp score + 4pp Vn, monochrome conversion stated; metadata identified, pages uninspected |
| C. F. Peters ca.1850 | 816260 | 816261 | Plate 3311, editor not established | Royal College of Music scan, 12pp + 4pp; scan quality and rights unverified |
| G. Schirmer 1906 | 86880 (combined) | 86880 (combined, contents unverified) | Henry Schradieck / Alexander Rihm | 17pp combined; must confirm both assets and completeness |
| C. F. Peters 1912 | 00985 | unknown | Artur Schnabel / Carl Flesch | 8pp score; standalone violin part not identified |
| Bärenreiter NMA scan | 467456 | 467457 | critical edition, exact bibliographic metadata pending | territorial/copyright restrictions; do not approve |
| Productions du Moliantegok 2013 | 276215 | 276216 | Jacques Larocque | CC BY-NC 3.0; commercial reuse not cleared; hold |

## K.305/293d, A major — violin and piano
IMSLP: https://imslp.org/wiki/Violin_Sonata%2C_K.305_%28Mozart%2C_Wolfgang_Amadeus%29

| Edition | Score IMSLP ID | Violin part IMSLP ID | Publisher/editor | Evidence / qualification |
|---|---|---|---|---|
| Breitkopf & Härtel, Mozarts Werke, 1879 | 63047 | 63048 | Series XVIII editorial team; exact individual editor unknown | 12pp score + 4pp Vn; source says converted to monochrome, PDFs not inspected |
| C. F. Peters 1912 | 00973 | unknown | Artur Schnabel / Carl Flesch | 13pp score, separate violin part not identified |
| Bärenreiter NMA | 467458 | 467459 | critical edition, exact editor metadata pending | regional rights display requires individual legal verification |
| Johann André ca.1842 | unknown | unknown | Plate 6508; editor unknown | historical publication noted on IMSLP, file pairing not established |
| G. Schirmer 1906 | unknown | unknown | Henry Schradieck / Alexander Rihm | historical alternative noted, matching file IDs not independently identified |

## Website vs main vs PR
- main: 3ceda6bbd33c7583609b3fc322034ae5a9477793, fetched from GitHub branch API. frontend/next.config.ts specifies static export, Sakura production hosting, GitHub Pages preview base path /SONARIA-Website, and NEXT_PUBLIC_SITE_URL default empty. Main queue.json returns 404, so cannot use it for full inventory reconciliation.
- PR #10: open, head 67e133742a367bad46b80a0fae594bc34284ceda, queue has 196 entries; these two works already queued. PR queue is NOT proof of public listing.
- Preview: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ was inaccessible to the web reader. Production SONARIA URL could not be established from inspected configuration. Old Jimdo https://www.mukkoo0701music.jp/ is accessible but is not evidence of the new SONARIA deployment.
- Site catalog, individual score detail pages, publication statuses, actual PDF references, Work/Edition/ScoreAsset identity and SHA-256 comparisons remain unverified. Do not mark as absent or present.
- No confirmed Claude addition/removal/replacement detected: this requires full catalog and public-site access. No status changes inferred.

## Next checks
1. Reconcile K.304/K.305 with main Work/Edition/ScoreAsset catalog by aliases and PDF hashes, and with actual deployed site once accessible.
2. Check original PDF pages for score vs violin part, matching edition, complete movements, black/white and standard notation.
3. Verify territorial reproduction/redistribution rights independently; do not treat IMSLP public-domain labels as SONARIA approval.
4. Integrate prior K.6–K.303 research into queue with fresh blob SHA and conflict-aware merge; advance cursor only when reconciled.
5. Continue K.306/300l next, preserving composer/category order.
