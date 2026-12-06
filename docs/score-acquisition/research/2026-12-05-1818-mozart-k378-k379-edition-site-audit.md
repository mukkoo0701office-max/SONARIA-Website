# Mozart K.378/317d and K.379/373a — edition/source and site audit
Checked: 2026-12-05 18:18 JST (IMSLP metadata and GitHub). Candidate research only. No PDF downloaded, inspected, approved or published.

## Work identity and duplicates
- K.378/317d: B-flat major, violin and piano; existing queue id `mozart-violin-sonata-k378-breitkopf-1879`.
- K.379/373a: G major, violin and piano; existing queue id `mozart-violin-sonata-k379-breitkopf-1879`.
- Both already appear in PR queue (196 items). **0 new work records**; avoid duplicating work or edition. File IDs below refer to IMSLP metadata, not confirmed PDF contents.
- Queue cursor remains Mozart / string_quartet / K.590, inconsistent with ongoing violin-sonata audit. Do not advance without coordinating with Claude.

## K.378 source editions
IMSLP: https://imslp.org/wiki/Violin_Sonata%2C_K.378_%28Mozart%2C_Wolfgang_Amadeus%29
| Edition | Publisher / date | Editor | Complete piano+violin score | Violin part | Notes |
|---|---|---|---|---|---|
| Mozarts Werke XVIII | Breitkopf & Härtel, Leipzig 1879 | Series editors Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee; individual unknown | #63061 | #63062 | Monochrome conversion stated; strong historical source; legibility and all movements unverified |
| Peters | C.F. Peters ca.1887 | Friedrich Hermann | #90997 | #91025 | Source says color scan (monochrome here); confirm actual black-and-white suitability |
| Schirmer | G. Schirmer 1906 | Henry Schradieck, Alexander Rihm | #86885 combined | #86885 combined, not separately checked | Verify actual separation and scope |
| Peters | C.F. Peters 1912 | Artur Schnabel, Carl Flesch | #00979 | unknown | Piano score only identified |
| NMA | Bärenreiter 1964 | Eduard Reeser | #467479 | #467480 | Critical edition; IMSLP marks Non-PD US; rights held pending jurisdiction review |

## K.379 source editions
IMSLP: https://imslp.org/wiki/Violin_Sonata%2C_K.379_%28Mozart%2C_Wolfgang_Amadeus%29
| Edition | Publisher / date | Editor | Complete piano+violin score | Violin part | Notes |
|---|---|---|---|---|---|
| Holograph | Manuscript 1781 | Mozart | #292798 | none separately identified | Autograph, not an independently printed part |
| Peters | C.F. Peters ca.1850 | unknown | #816262 | #816263 | Royal College of Music scan; historical |
| Mozarts Werke XVIII | Breitkopf & Härtel 1879 | Series editors; individual unknown | #63091 | #63092 | Monochrome conversion stated; historical source |
| Peters | C.F. Peters ca.1887 | Friedrich Hermann | #90923 | #91026 | Source notes color scan (monochrome here); confirm output |
| Schirmer | G. Schirmer 1906 | Henry Schradieck, Alexander Rihm | #86886 combined | #86886 combined, unverified | Combined score/part |
| Peters | C.F. Peters 1912 | Artur Schnabel, Carl Flesch | #00990 | unknown | Standalone violin part unconfirmed |
| NMA | Bärenreiter 1965 | Eduard Reeser | #468310 | #468312 | Critical edition; jurisdiction-specific rights unverified |

## Completeness and quality
Both works: piano-containing complete score and independent violin part **identified in IMSLP listing** for Breitkopf; score-part edition match appears same edition by grouping but not validated from PDF. Set completeness `unverified`, not `complete_verified`. No independent piano part needed if complete keyboard score is present, subject to inspection. No source PDF acquired. All page order, movements, score/part matching, print clarity, file hash, reuse rights and Japanese redistribution remain **unverified**.

## Site/main/PR distinction (2026-12-05 18:18 JST)
- GitHub main: commit `3ceda6bbd33c7583609b3fc322034ae5a9477793`; recursive tree obtained. Site contains `frontend/public/scores/` asset directories, but no work-to-edition-to-PDF exhaustive comparison completed. Main queue not established; catalog/alias/hash comparisons incomplete. Do not infer absent or present.
- PR #10 branch `coordination/gpt-claude-score-queue`: head before this note `4fda1f3021da120a0e08d60f3a7a46198eb51432`. `queue.json` fetched: 196 entries, both K.378 and K.379 already recorded. Cursor still K.590. No queue overwrite.
- Deployment configuration `frontend/next.config.ts`: static export; `NEXT_PUBLIC_SITE_URL` default empty, preview basePath `/SONARIA-Website`, Sakura production hostname not established. GitHub Pages preview `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` inaccessible to checking tool. **Published-site reconciliation incomplete**, including pages, editions, PDF references and Claude changes.
- Source reference: https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10

## Follow-up
1. Compare main's structured Work/Edition/ScoreAsset data and published site with queue, including aliases, edition identifiers, individual part inventory, PDF hashes, additions/removals/replacements.
2. Integrate this research into existing queue entries with SHA-guarded updates only when safe; never overwrite Claude's edits.
3. Reconcile cursor with completed violin-sonata audits; proceed to K.376/K.377/K.380 in catalog-appropriate order after duplicate checks.
4. Rights status remains unknown, quality unverified, publication prohibited.
