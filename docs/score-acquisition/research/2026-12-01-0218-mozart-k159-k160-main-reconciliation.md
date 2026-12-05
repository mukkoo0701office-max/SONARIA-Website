# Mozart K.159 / K.160: edition and main reconciliation (2026-12-01 02:18 JST)

Scope: research-only; no PDFs downloaded, rights approval, quality approval, or publication. The collection cursor is not advanced.

## Source / work verification
- K.159 (String Quartet No.6, B-flat major; Vn I, Vn II, Va, Vc; 3 movements): https://imslp.org/wiki/String_Quartet_No.6_in_B-flat_major%2C_K.159_%28Mozart%2C_Wolfgang_Amadeus%29
  - Autograph #972091: manuscript, no publisher/editor identified; primary-source reference, not a modern performance set.
  - Breitkopf & Härtel (Leipzig, 1881), Mozarts Werke Serie XIV, #64126, complete score; Series XIV editorial group listed, exact individual editor unconfirmed. Historical edition; page quality uninspected.
  - Bärenreiter (Kassel, 1966), Neue Mozart-Ausgabe, #481962, complete score; Karl Heinz Füssl, Wolfgang Plath, Wolfgang Rehm. Scholarly critical edition; editorial material and reuse rights require independent review.
  - Gory (2010), #53402, complete score, CC BY 3.0 stated on IMSLP. Parts reported on IMSLP but individual IDs and edition matching not reverified in this run.
- K.160/159a (String Quartet No.7, E-flat major; Vn I, Vn II, Va, Vc; 3 movements): https://imslp.org/wiki/String_Quartet_No.7_in_E-flat_major%2C_K.160%2F159a_%28Mozart%2C_Wolfgang_Amadeus%29
  - Autograph #972092: manuscript, no modern editor; primary-source reference.
  - Breitkopf & Härtel (Leipzig, 1881), Mozarts Werke Serie XIV, #64127, complete score; exact individual editor unspecified.
  - Bärenreiter (Kassel, 1966), Neue Mozart-Ausgabe, #481968, complete score; Füssl, Plath, Rehm. Critical edition, reproduction rights not approved.
  - Gory (2010), #53407, complete score, CC BY 3.0 as stated on IMSLP; parts not individually verified in this run.

For both works: **score inventory identified on source listing only**; part inventory **unverified** (Vn I, Vn II, Va, Vc); score-part edition match **unknown**; set completeness **unverified**. No claims of PDF readability, completeness, permission for SONARIA redistribution, or rights approval. Candidate statuses remain unchanged.

## Repository and publication reconciliation
- At 2026-12-01 02:18 JST, GitHub branch `coordination/gpt-claude-score-queue` files `CLAUDE.md`, `docs/workflow.md`, `docs/score-acquisition/README.md` read. The queue.json contents API returned empty content despite a nonempty blob SHA `3d321923ef5dc499fa70bdc2290999cb30dab8ce`. Thus **no reliable complete duplicate scan or cursor read**; no queue mutation or new candidate entry.
- `main` `frontend/next.config.ts` inspected: `NEXT_PUBLIC_SITE_URL` defaults to empty and `NEXT_PUBLIC_INDEXABLE` defaults to 0. GitHub Pages preview URL is described as `https://mukkoo0701office-max.github.io/SONARIA-Website/`, but no live verification was completed. Production domain and live score/detail/PDF listing **unverified**. Do not equate main, PR, and deployed state.
- Main `docs/score-acquisition/queue.json` returned 404. This does not establish that a work is absent from main's site catalog. Main score catalog, PDFs, Claude additions/deletions/replacements, and edition duplicates remain **unreconciled**.
- No change to main, queue, cursor, rights status, or published content. Next: recover queue via blob/tree retrieval, compare full main Work/Edition/ScoreAsset registry and live site, then safely update queue only after exact duplication check.
