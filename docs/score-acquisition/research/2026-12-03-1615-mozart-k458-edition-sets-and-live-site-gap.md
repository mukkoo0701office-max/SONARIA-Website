# SONARIA candidate audit — Mozart K.458 (2026-12-03 16:15 JST)

## Scope and authoritative separation
- Read main: `CLAUDE.md`, `docs/workflow.md`, `frontend/next.config.ts`, `frontend/src/data/scores/catalog.json`.
- Read working branch: `docs/score-acquisition/README.md`, `docs/score-acquisition/queue.json`.
- PR #10 status independently confirmed **open** via GitHub issue metadata; reuse `coordination/gpt-claude-score-queue`.
- Main catalog blob SHA `4cd09cd46263fbaaf53282aadfb22151c0821d2b`; queue blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce` at inspection. Main catalog has 203 works; literal K.458/K.590 not present in serialized catalog. This is NOT proof of absence from live site or of edition/PDF-hash uniqueness.
- Production Sakura URL cannot be determined from `frontend/next.config.ts`: `NEXT_PUBLIC_SITE_URL` defaults to empty. GitHub Pages preview expected at https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ but external fetch failed. Live list/detail/PDF and Claude's latest deployed changes **not reconciled**. Site status unknown; no published/unpublished assertion.
- Queue has 196 items, K.458 candidate already exists: `mozart-string-quartet-no17-k458-breitkopf-1882`. Cursor still "K.428/421b metadata audited; next K.458". Do not create a duplicate or advance cursor until edition and inventory reconciliation.

## IMSLP primary source (page metadata, not PDFs)
https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
Original scoring: violin I, violin II, viola, cello; 4 movements.

| Edition/source | Full score IMSLP ID | Individual parts (Vn I, Vn II, Va, Vc) | Publisher/editor | Assessment |
| --- | --- | --- | --- | --- |
| First edition | not identified as same-edition full score | #33157, #33158, #33159, #33160 | Artaria & Co., Vienna ca.1785, plate 59; first edition | historical primary source; 4 individual part listings; PDF integrity not checked |
| Breitkopf & Härtel | #64140 | same-edition parts not identified | Mozarts Werke XIV, 1882; series editors incl. Joachim et al., individual editor unspecified | established historic score; 600dpi monochrome conversion claimed; content not inspected |
| A. Payne | #178854 | same-edition parts not identified | A. Payne's Musikverlag, Leipzig, plate 34; editor unknown | alternative historic score; not verified with parts |
| Neue Mozart-Ausgabe | #482550 | same-edition parts not identified | Bärenreiter, 1962; Ludwig Finscher | scholarly edition, but rights and editorial additions require separate assessment |
| Gory | #53458 | #53459, #53460, #53461, #53462 | Gory, 2010; editor Gory | IMSLP groups score and all four parts; CC BY 3.0 listing, attribution/license and Japan reuse unverified |
| Rick Henry | #438310 | #438311, #438312, #438313, #438314 | Rick Henry, 2016, typeset based on Artaria first edition | complete listing, **CC BY-NC-SA 4.0**: noncommercial restriction makes commercial SONARIA redistribution unsuitable without separate permission; do not promote |

Other IMSLP score #428115 (Jean André, ca.1824) and Peters individual parts #01870–#01873 (Andreas Moser/Hugo Becker, ca.1882) are separate edition groups. Never combine the Breitkopf score with Peters parts as a same-edition set.

## Review gates
- **New queue records:** 0; duplicate K.458 work candidate already present.
- **Research assets identified in this run:** Gory 1 score + 4 parts; Rick Henry 1 score + 4 parts; Artaria 4 parts; additional existing score/parts sources reconfirmed.
- **Unknown:** PDF completeness, print quality, part-to-score correspondence by musical content, Japan publication rights, file hash matching to main, public deployment state.
- **Action for Claude:** validate same-edition sets, compare Work/Edition/ScoreAsset IDs and SHA-256, check rights and attribution; do not download/publish/approve based on this note.
- **Policy discrepancy:** main CLAUDE.md documents a past pending-rights publication decision, while this acquisition workflow expressly prohibits automatic approval/publication. This run follows stricter candidate-only scope; no rights status changed.
- **No PDF downloaded; no rights approved; no publication; no main push.**
