# SONARIA score acquisition audit — 2026-12-04 20:17 JST

## Scope and repository snapshot
- PR #10: OPEN; head branch `coordination/gpt-claude-score-queue`; head commit at start `db3d3b83d5b0385907b85ccfbd2b3b6bc75d92e2`. Main base SHA shown by PR: `2305de2053711364e525adf88c70c3e8f7f50af3`.
- Read `CLAUDE.md`, `docs/workflow.md` from main; `docs/score-acquisition/README.md` and `queue.json` from the PR branch. The acquisition files are not on main (404), which is not evidence of deletion from the PR.
- Queue blob before this report: `9bc90127df16664f3bdf50acd22d1fceef83931c`; 196 existing items; cursor Mozart / string_quartet / next K.458. Existing K.458 and K.464 Breitkopf candidates already present; do NOT add duplicate works.
- main catalog blob `4cd09cd46263fbaaf53282aadfb22151c0821d2b`: 203 works; PR catalog blob `df20cbef1ccde3abdba50049318622dfdf6be761`: 156 works. These are distinct snapshots; difference not attributable to Claude without history audit.
- K.465 work `mozart-string-quartet-dissonance` appears in main and PR catalogs by K-number; do not treat as new work. Edition identity and PDF hashes remain unverified.
- Production canonical URL not established (`frontend/next.config.ts` defaults `NEXT_PUBLIC_SITE_URL` to empty). GitHub Pages preview `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` could not be accessed via web inspection today. Live list/detail/PDF inventory reconciliation **incomplete**; never infer live publication from GitHub main.

## Primary IMSLP metadata verified today (no PDF downloaded)
Work pages:
- K.458: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major,_K.458_(Mozart,_Wolfgang_Amadeus)
- K.464: https://imslp.org/wiki/String_Quartet_No.18_in_A_major,_K.464_(Mozart,_Wolfgang_Amadeus)
Both original scoring: violin I, violin II, viola, cello; four movements each.

| Work | Edition / publisher / editor | Full score IMSLP ID | Vn I | Vn II | Viola | Cello | Finding |
|---|---|---|---|---|---|---|---|
| K.458 | Gory, 2010; editor/publisher Gory | 53458 | 53459 | 53460 | 53461 | 53462 | Matching editorial attribution on IMSLP, CC BY 3.0 listed; content and licensing compliance unverified |
| K.464 | Gory, 2010; editor/publisher Gory | 53463 | 53464 | 53465 | 53466 | 53467 | Matching editorial attribution on IMSLP, CC BY 3.0 listed; content and licensing compliance unverified |
| K.458 | Breitkopf & Härtel, 1882; Series XIV editorial collective (individual editor unresolved) | 64140 | ? | ? | ? | ? | Historic score only; do not mix with Gory/Peters parts as same edition |
| K.464 | Breitkopf & Härtel, 1882; Series XIV editorial collective (individual editor unresolved) | 64141 | ? | ? | ? | ? | Historic score only |
| K.458 | C.F. Peters, ca.1882; Andreas Moser and Hugo Becker | ? | 01870 | 01871 | 01872 | 01873 | Four parts listed; matching score not identified |
| K.464 | C.F. Peters, ca.1882; Andreas Moser and Hugo Becker | ? | 01874 | 01875 | 01876 | 01877 | Four parts listed; matching score not identified |
| K.458 | Artaria & Co., ca.1785; first edition, individual editor unspecified | ? | 33157 | 33158 | 33159 | 33160 | Four historical parts, matching score not identified |
| K.464 | Artaria & Co., ca.1785; first edition, individual editor unspecified | ? | 33165 | 33166 | 33167 | 33168 | Four historical parts, matching score not identified |

Additional K.458 edition: Rick Henry (2016) score #438310 and parts #438311–#438314; IMSLP states CC BY-NC-SA 4.0. **Noncommercial restriction: do not treat as cleared for SONARIA commercial/advertising use.** Not added as an approved candidate.

IMSLP metadata corroborates K.464 Bärenreiter/Finscher 1962 score #482555 (not Gory); K.458 Bärenreiter/Finscher score #482550. Modern scholarly edition rights remain unknown for SONARIA use. Historic edition metadata does not establish a usable scanned PDF or redistribution rights in Japan.

## Inventory and safety decisions
- New work candidates: 0; existing works re-audited: 2.
- Two Gory full scores and eight corresponding individual parts identified by IMSLP metadata; **not** `complete_verified` because PDF content and completeness not inspected.
- K.458/K.464 existing Breitkopf queue items remain edition-specific. Do not overwrite their `score_inventory` or `part_inventory` with Gory IDs. Consider distinct edition candidate records only after deduplicating by work + editor + publisher + file ID.
- `queue.json` and cursor intentionally unchanged to avoid concurrent Claude edits; this report is supplemental candidate/edition metadata for integration.
- Open questions: exact movement/page completeness, print legibility, source attribution/credit obligations, license validity in Japan, same-edition identity, current site asset hashes, public site accessibility.
- No PDF download, rights approval, quality approval, publication, or push to main.

## Next
Safely integrate Gory edition as separate edition-level candidate(s) into queue with fresh blob SHA and preserve Breitkopf candidates. Audit K.465 existing edition and SHA-256 against queue before any addition. Reattempt actual live site comparison when canonical deployment URL is known.
