# Mozart K.402–K.404 edition/source and site recheck — 2026-12-05 20:16 JST

## Scope and safety
Metadata-only recheck of three already-registered Mozart violin-and-piano sonata/fragment records. No PDF retrieved, copyright approved, quality passed, or site published. Keep queue statuses and cursor unchanged pending Claude coordination.

## Repository snapshots and duplication
- PR #10 open, branch `coordination/gpt-claude-score-queue`, head before write `726b00b4148b3a20c44c8bc5688502d121e2df82`.
- Branch queue blob `c042a4696cfcf5638223b4649c62d043a4fdd5e2`: 196 candidates; all three K.402/K.403/K.404 already present as distinct Breitkopf records. **0 new candidates; 3 existing records rechecked; no duplicates inserted.**
- Cursor remains Mozart/string_quartet/K.590, inconsistent with the ongoing violin-sonata research sequence. Do not overwrite it without coordinating with Claude.
- main CLAUDE.md blob `6ea418fbefa338ada3aa7ad9cf86f2161647c06e`; main frontend/next.config.ts blob `764e9b2f6ab67645a38e9028e5c5cd4bd06468cc`. These are file blobs, **not main commit SHA**. GitHub code search for literal K.402 yielded no hits; this is not proof of absence in the full main Work/Edition/ScoreAsset catalog. Main catalog, aliases, PDF references and SHA-256 duplicates not fully audited.
- GitHub Pages preview https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ inaccessible during this run; public SONARIA score inventory and individual detail pages therefore **not verified**. The accessible https://www.mukkoo0701music.jp/ is the old Jimdo site, not proof of SONARIA deployment. Production URL cannot be determined from inspected next.config.ts (NEXT_PUBLIC_SITE_URL defaults to empty). Public/main/PR must remain distinct.

## Source recheck (IMSLP metadata only)
All original works are violin and piano. Score includes piano staff; no standalone piano-only part was established. All score and violin-part identifiers below are listings, **not validated PDF contents**.

| Work | IMSLP work URL | Edition / publisher, editor | Listed score | Listed violin part | Qualification |
|---|---|---|---|---|---|
| K.402/385e A major | https://imslp.org/wiki/Violin_Sonata_K.402_%28Mozart%2C_Wolfgang_Amadeus%29 | Breitkopf & Härtel 1879, Serie XVIII editors (individual unknown); Maximilian Stadler completion | #63105 | #63106 | Mozart's unfinished fugue, Stadler contribution extent unclear |
| K.402/385e | same | C.F. Peters c.1887, Friedrich Hermann; Stadler completion | #90991 | #91028 | Source says colour scan converted to monochrome; inspect final image |
| K.402/385e | same | G. Schirmer 1906, Henry Schradieck / Alexander Rihm | #86888 (combined) | #86888 (combined) | Separate page/part boundaries not checked |
| K.402/385e | same | Bärenreiter 1965 NMA, Eduard Reeser | #468342 | #468343 | Modern scholarly edition; rights not approved |
| K.403/385c C major | https://imslp.org/wiki/Violin_Sonata_K.403_%28Mozart%2C_Wolfgang_Amadeus%29 | Breitkopf & Härtel 1879, Serie XVIII editors (individual unknown); Stadler completion | #63107 | #63108 | Third movement completed by Stadler from middle of bar 20 |
| K.403/385c | same | C.F. Peters 1912, Artur Schnabel / Carl Flesch; Stadler completion | #00980 | not identified | Separate violin part not established |
| K.403/385c | same | Bärenreiter 1965 NMA, Eduard Reeser | #468340 | #468341 | Modern edition rights not approved |
| K.404/385d C major | https://imslp.org/wiki/Violin_Sonata_in_C_major%2C_K.404%2F385d_%28Mozart%2C_Wolfgang_Amadeus%29 | Breitkopf & Härtel, n.d., Serie XVIII editors (individual unknown) | #63110 | #63111 | Only two incomplete movements; must be labeled fragment |
| K.404/385d | same | Bärenreiter 1965 NMA, Eduard Reeser | #468336 | #468337 | Modern edition rights not approved |

**Reliability:** historical Breitkopf printed edition is a reasonable bibliographic candidate, not a verified reliable performance set. NMA is scholarly reference but its copyright, editorial additions, and scan reuse require separate jurisdiction-specific review. Different publishers' score and violin parts must not be silently paired. Neither original incompleteness nor Stadler's completion should be hidden.

**Unverified:** direct PDF contents/page order/legibility; whether all movements and each part match; original-versus-completion labeling; Japanese and international redistribution rights; existing SONARIA work aliases, edition IDs, file hashes, live published status. All remain research_needed or unapproved as currently recorded.

## Next
Review K.454 and K.481 edition metadata next, after checking the existing queue. Prioritize obtaining a complete main catalog and deployed SONARIA inventory, and resolving the stale cursor safely without overwriting Claude edits.
