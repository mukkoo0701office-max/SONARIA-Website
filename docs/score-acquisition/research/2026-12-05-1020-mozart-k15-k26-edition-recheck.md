# Mozart K.15 / K.26 edition recheck — 2026-12-05 10:20 JST

## Scope and state separation
- Research branch: `coordination/gpt-claude-score-queue`; existing PR #10 (open when checked).
- Main: separate from the research branch. Main `docs/score-acquisition/queue.json` returned 404; do not infer that main has no score works. Full main Work/Edition/ScoreAsset catalog and PDF hashes not audited.
- Public preview attempted: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible from research tool at check time. This is a preview guess, **not a confirmed production URL**.
- https://www.mukkoo0701music.jp/ was reachable but identifies the legacy Jimdo site, not verified as SONARIA production. No SONARIA publication claim.
- Queue at check: 196 items; cursor still says K.590/string_quartet. Existing entries for both K.15 and K.26, so **zero new candidates**. Do not advance the shared cursor until previous K.6–K.14 research notes and main/site checks are reconciled.
- Queue blob SHA at check: `c042a4696cfcf5638223b4649c62d043a4fdd5e2`. No destructive overwrite.

## K.15 — B-flat major, Op.3 No.6; violin (or flute), keyboard, optional cello; 2 movements
IMSLP: https://imslp.org/wiki/Violin_Sonata_in_B-flat_major%2C_K.15_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig, 1879, `Mozarts Werke` Serie XVIII, plate W.A.M. 15; collective editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee; individual editor not identified. Complete keyboard/violin score **#57797**, violin part **#57798**. Edition explicitly omits optional cello. Historical printed source, not a verified PDF-quality endorsement.
- Alternate scan (edition provenance not independently resolved): score **#498622**, violin **#498623**, optional cello **#498624**; do not associate its cello with the Breitkopf score as a same-edition set.
- DALTORPS / Brian Cohn, 2009, typeset: score **#27295**, violin/flute **#27296**, optional cello **#27297**. IMSLP lists CC BY 3.0. Editor's notes identify Breitkopf as basis and NMA Plath/Rehm 1966 as source for optional cello; a mixed-source edition. Redistribution rights in Japan remain unapproved.
- Bärenreiter Neue Mozart-Ausgabe 1966, Wolfgang Plath/Wolfgang Rehm, critical score **#421975**; separate violin/cello parts not established from this listing; copyright and commentary restrictions unresolved.
- Existing queue K.15 already holds most file IDs. Its optional cello `edition.part_file_ids.optional_cello=498624` is **not** the Breitkopf edition and must not be marked a matching part. Standalone keyboard part not identified, keyboard staff in score only.

## K.26 — E-flat major, Op.4 No.1; violin and keyboard; 3 movements
IMSLP: https://imslp.org/wiki/Violin_Sonata_in_E-flat_major%2C_K.26_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig, 1879, `Mozarts Werke` Serie XVIII, plate W.A.M. 26; collective editors as above, individual editor unknown. Complete score **#62265**, violin part **#62266**. Historical printed source, PDF quality not examined.
- Alternate scan: complete score **#467409**, violin **#467410** (IMSLP EU tagged); confirm same edition/scan provenance before any asset pairing.
- Bärenreiter Neue Mozart-Ausgabe, Eduard Reeser, 1964, DME score **#422007**; editorial quality is scholarly but independent legal clearance is needed; standalone part not identified for this DME file.
- Existing queue K.26 already records these IDs. No cello required; keyboard included in score, standalone keyboard part not identified.

## Duplication and pending checks
- Work-level duplicate: K.15 and K.26 already present in research queue. No new candidate rows added.
- Edition-level: repeated scans and mixed-source optional cello require provenance comparison; no edition equivalence certified.
- Main/public-site Work IDs, editions, assets, aliases and SHA-256 comparisons: **not completed**; neither published nor absent status can be asserted.
- PDF content, all movements, pages, legibility, file integrity, copyright status in Japan, license compliance, and permission to redistribute: **unverified / not approved**.
- No PDFs downloaded, rights statuses changed, files published, or main pushed.
- Next: reconcile K.6–K.14 independent research with queue and main/site catalogs, then K.15/K.26 inventory audit and K.27 research. Avoid cursor advance until the backlog is reconciled.

Sources checked 2026-12-05 10:20 JST: IMSLP pages above and https://imslp.org/wiki/Neue_Mozart-Ausgabe_%28Mozart%2C_Wolfgang_Amadeus%29 .
