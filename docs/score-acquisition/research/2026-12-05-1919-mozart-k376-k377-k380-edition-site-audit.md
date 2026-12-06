# Mozart K.376, K.377, K.380 — edition and deployment audit (2026-12-05 19:19 JST)

## Scope and separation of evidence
- GitHub main: `frontend/next.config.ts` read 2026-12-05 19:19 JST. Static export, GitHub Pages preview base path `/SONARIA-Website`, Sakura production URL not configured in this file (`NEXT_PUBLIC_SITE_URL` defaults to empty). Main catalog, score detail pages, PDF paths and live production inventory **not fully inspected**.
- Working PR #10: `coordination/gpt-claude-score-queue`, head SHA before write `1ed8a7f9d4c3f06bdfbdf4501e42d9cf5766c2b1`, queue blob `c042a4696cfcf5638223b4649c62d043a4fdd5e2`; queue has 196 items. K.376, K.377 and K.380 are **already queued**. Do not add duplicate Work or Edition entries.
- Public preview: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ attempted 2026-12-05 19:19 JST; inaccessible to the browsing tool. **Live catalog / detail / PDF audit incomplete**. No conclusion of published or absent.
- Queue cursor remains Mozart / string_quartet / K.590; actual violin sonata research is ahead of this cursor. Cursor not advanced without resolving stage ownership and Claude concurrent edits.
- Rights status and quality remain **unverified**, and no PDF downloaded.

## IMSLP source metadata (not PDF inspection)
All are violin and piano originals. The listed score is the piano-inclusive complete score; separate violin part is essential. Historical edition metadata is not a quality or Japanese republication-rights approval.

| Work | Edition | Publisher / editor | Score IMSLP # | Violin IMSLP # | Assessment |
|---|---|---|---|---|---|
| K.376/374d F major | Mozarts Werke Serie XVIII (1879) | Breitkopf & Härtel; series Goldschmidt/Joachim/Reinecke/Rudorff/Waldersee, individual editor unknown | 63056 | 63057 | Monochrome-converted scan listed; candidate for page-by-page verification |
| K.376/374d | Pleyel ca.1815 | Pleyel; editor unknown | 835026 | 835027 | Early print; historical source, full content and scan quality unverified |
| K.377/374e F major | Mozarts Werke Serie XVIII (1879) | Breitkopf & Härtel; individual editor unknown | 63059 | 63060 | Monochrome-converted scan listed; metadata only |
| K.377/374e | Peters ca.1887 | C.F. Peters; Friedrich Hermann | 90921 | 91024 | IMSLP notes original color scan displayed monochrome; verify file itself |
| K.377/374e | Schirmer 1906 | G. Schirmer; Henry Schradieck / Alexander Rihm | 86884 | 86884 (combined, unverified) | Combined score + part listed; boundaries and pages unverified |
| K.380/374f E-flat major | Mozarts Werke Serie XVIII (1879) | Breitkopf & Härtel; individual editor unknown | 63098 | 63099 | Monochrome-converted scan listed; metadata only |
| K.380/374f | Peters ca.1887 | C.F. Peters; Friedrich Hermann | 90990 | 91027 | IMSLP notes original color scan displayed monochrome; verify file itself |
| K.380/374f | Schirmer 1906 | G. Schirmer; Henry Schradieck / Alexander Rihm | 86887 | 86887 (combined, unverified) | Combined file; inspect for full part and completeness |

IMSLP work pages checked:
- https://imslp.org/wiki/Violin_Sonata%2C_K.376_%28Mozart%2C_Wolfgang_Amadeus%29
- https://imslp.org/wiki/Violin_Sonata%2C_K.377_%28Mozart%2C_Wolfgang_Amadeus%29
- https://imslp.org/wiki/Violin_Sonata_K.380_%28Mozart%2C_Wolfgang_Amadeus%29

## Duplication / required follow-up
- Work-level duplicate **in queue**: three existing entries (`mozart-violin-sonata-k376-breitkopf-1879`, `mozart-violin-sonata-k377-breitkopf-1879`, `mozart-violin-sonata-k380-breitkopf-1879`). No new queue records.
- Edition-level and PDF hash duplicates against main and live site: **unverified**. Existing queue's Breitkopf score IDs agree with IMSLP listings. No assertion that other editions are missing.
- Confirm official deployment URL from runtime settings/domain configuration; compare live catalog and main Work/Edition/ScoreAsset including all score and violin part links, movements, file hashes and deletion/replacement history.
- Verify actual PDF legibility, completeness, color/monochrome, page boundaries, score/part edition match, and Japan redistribution rights separately; all **pending Claude/human review**.
- Next work: resolve cursor / earlier research integration before advancing beyond K.380. No status promotion, rights approval, publication or download.
