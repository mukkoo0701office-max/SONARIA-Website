# SONARIA score acquisition audit — Mozart K.458 (2026-12-01 22:19 JST)

## Scope and branch separation
- main: reviewed CLAUDE.md, docs/workflow.md, frontend/next.config.ts (production NEXT_PUBLIC_SITE_URL defaults empty; GitHub Pages preview uses /SONARIA-Website). Official production URL not established; live-site score/detail/PDF audit **incomplete**.
- Working PR: #10 (open), coordination/gpt-claude-score-queue, head SHA checked before write: 350f00eec0f587621c6341f1e037b76941a80173.
- queue.json blob SHA 3d321923ef5dc499fa70bdc2290999cb30dab8ce retrieved via Git blob endpoint (fetch_file returned empty). Parsed 196 entries; cursor is Mozart/string_quartet, next K.458. **K.458 already exists** as mozart-string-quartet-no17-k458-breitkopf-1882; do not create duplicate. K.464 onward also already have queue records.
- main work/edition/asset inventory, live published site, PR-vs-main site differences, Claude's latest changes: **not fully reconciled**. Do not assert absent or published.
- No queue mutation; cursor remains K.458 pending main/live reconciliation. This file is non-destructive metadata audit.

## IMSLP primary source
https://imslp.org/wiki/String_Quartet_No.17%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
Mozart String Quartet No.17 in B-flat major, K.458 (1784), 4 movements, violin I, violin II, viola, cello.

## Edition and asset inventory (IMSLP metadata only; PDF not downloaded)
| Edition | Publisher/editor | Score | Violin I | Violin II | Viola | Cello | Notes |
|---|---|---|---|---|---|---|---|
| Historical collected works | Breitkopf & Härtel, Leipzig, 1882; Mozarts Werke Serie XIV, editorial board (individual editor unspecified) | #64140 (16 pp) | unknown same-edition | unknown same-edition | unknown same-edition | unknown same-edition | Existing queue record; do not equate unrelated parts with this edition |
| First edition parts | Artaria & Co., Vienna, ca.1785, plate 59; editor: first edition | no matching score identified | #33157 | #33158 | #33159 | #33160 | Four parts listed; completeness unverified |
| Historical performing edition | C.F. Peters, Leipzig, ca.1882, plate 6686; Andreas Moser / Hugo Becker | no matching score identified | #01870 | #01871 | #01872 | #01873 | Four parts listed; do not combine with Breitkopf score as same edition |
| Modern engraving | Rick Henry, 2016, based on Artaria; editor Rick Henry | #438310 | #438311 | #438312 | #438313 | #438314 | Listed five-file set; CC BY-NC-SA 4.0, commercial/republication compatibility requires review |
| Earlier historical score | Jean André, Offenbach, ca.1824, plate 4783; editor unknown | #428115 | unknown | unknown | unknown | unknown | Score-only metadata |
| Autograph | Holograph manuscript 1784; editor none | #805769 (673 MB) | n/a | n/a | n/a | n/a | Very large; not retrieved |

Source for all file identifiers and editorial attribution: IMSLP work page above. Edition quality is **not verified**; historical publisher/urtext/first edition labels alone are not a quality pass. Same-edition matching for Breitkopf is **unknown**; other combined sets are **unverified** until page-by-page inspection. PDF completeness, monochrome, standard notation, file hashes, licensing in Japan and overseas, and rights of modern engravings **not approved**. File references are IMSLP IDs, not downloaded PDF URLs.

## Findings and next action
- Existing K.458 queue entry already identifies Breitkopf #64140; avoid duplicate work/edition registration. Additional historical Artaria/Peters and Rick Henry inventory documented here for later non-destructive merge into the existing record.
- Queue's cursor is **quartet K.458**, despite recent standalone audits covering violin sonatas. Follow canonical queue cursor and finish quartet/site reconciliation before advancing to K.464.
- Confirm published main Work/Edition/ScoreAsset inventory and live pages against all listed file IDs before any candidate status changes. If site unavailable, keep reconciliation incomplete.
- No PDF downloaded, no rights approval, no main push, no publication.
