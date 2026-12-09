# Mozart K.526 / K.547 edition and site audit — 2026-12-05 22:20 JST

## Scope and provenance
- Read `CLAUDE.md` (main), `docs/workflow.md` (main), `docs/score-acquisition/README.md` and `queue.json` (PR #10 branch).
- PR #10 head before write: `c596a54696844799bfbc33690b8cb82dcd0e84b6`; main PR base SHA: `2305de2053711364e525adf88c70c3e8f7f50af3`. Recent main commit search returned `0f771f667395335d9c88e0c1dd5c41f97a3443dd` (merged PR #113, Beethoven quartets), newer than prior audit's `f3d67232`. These are distinct snapshots.
- Queue: 196 items, both K.526 and K.547 already registered as Breitkopf 1879; no duplicate candidate inserted. Cursor remains Mozart/string_quartet/K.590; historical cursor is inconsistent with ongoing violin sonata edition audits, and is not advanced without resolving Claude concurrency.
- Public GitHub Pages preview `https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/` was attempted but inaccessible to web retrieval. Production Sakura domain is not established from the read Next config: `NEXT_PUBLIC_SITE_URL` defaults empty; site-vs-main published records, aliases, PDF paths/hashes, and recent Claude additions/deletions remain **unverified**. GitHub code search for literal K.526/K.547 returned no matches, which is **not** proof of non-publication.

## K.526 — Violin Sonata in A major, 1787 (violin + piano)
IMSLP: https://imslp.org/wiki/Violin_Sonata_in_A_major%2C_K.526_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, *Mozarts Werke*, Serie XVIII, Bd.2 No.42, 1879, plate W.A.M. 526: complete score **#63117** (24 pp) and separate violin part **#63118** (8 pp). Series editors Goldschmidt/Joachim/Reinecke/Rudorff/Waldersee; individual editor unknown. Historical publisher, monochrome-converted grayscale scan; page content and matching not inspected.
- C.F. Peters, ca.1887, plate 6952, Friedrich Hermann: score **#90995** (20 pp), violin part **#91032** (7 pp). IMSLP describes color source scan, monochrome available; SONARIA monochrome preference needs verification.
- G. Schirmer, 1906, plate 17358, Schradieck/Rihm: combined score+violin **#86890** (36 pp); separate violin section boundaries unverified.
- C.F. Peters, 1912, plate 9700, Schnabel/Flesch: score **#00995** (20 pp); matching separate part not identified in this pass.
- Bärenreiter, Neue Mozart-Ausgabe VIII/23, 1965, Eduard Reeser: score **#468328** (22 pp), violin **#468329** (6 pp); region-specific copyright labels and edition rights require human review. Do not approve.

## K.547 — Violin Sonata in F major, 1788 (violin + piano)
IMSLP: https://imslp.org/wiki/Violin_Sonata_in_F_major%2C_K.547_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, *Mozarts Werke*, Serie XVIII, Bd.2 No.43, 1879, plate W.A.M. 547: complete score **#63119** (14 pp) and violin **#63120** (4 pp). Same series editors; individual editor unspecified. IMSLP says converted to 600dpi monochrome.
- C.F. Peters, ca.1887, plate 6952, Friedrich Hermann: score **#90996** (12 pp), violin **#91033** (4 pp). Color source; monochrome derivative mentioned.
- G. Schirmer, 1906, plate 17358, Schradieck/Rihm: combined score and part **#86892** (22 pp); split and completeness unverified.
- C.F. Peters, 1912, plate 9700, Schnabel/Flesch: score **#00996** (12 pp), independent violin part not identified.
- Bärenreiter NMA VIII/23, 1965, Eduard Reeser: score **#468330** (13 pp), violin **#468331** (4 pp). IMSLP lists special regional copyright notes; Japanese redistribution not approved.

## Duplicate / asset / status decision
- Both works are **existing queue candidates**, not new works; the above are alternative editions and scans, not separate works. Check edition identity and file hashes before splitting any edition records.
- For each Breitkopf set, score and violin IDs are **identified on IMSLP metadata**, but same-edition page-level coverage, integrity, readability, PDF hash, and SONARIA existing assets are **unverified**. Piano material is in the complete score, not a separate piano part.
- **New work candidates 0; existing works re-audited 2; edition families examined 10; identified score file IDs 10; identified violin/combined part file IDs 8; PDF downloaded 0; rights approvals 0; published 0.**
- No change to `queue.json`, cursor, published data or rights. Continue with inventory reconciliation and then remaining genuine Mozart violin-sonata gaps, excluding spurious K.55–61 and arrangements from the canonical list until verified.
