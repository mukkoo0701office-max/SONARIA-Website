# Mozart K.458 / K.464 — cursor-first IMSLP metadata audit
Checked: 2026-12-03 00:16–00:25 JST. Research only; no PDF download, rights approval, or publication.

## Sources and branch separation
- main: CLAUDE.md and docs/workflow.md read from main; frontend/next.config.ts has NEXT_PUBLIC_SITE_URL default empty, static production hosted on Sakura and GitHub Pages preview convention.
- working PR: #10 (coordination/gpt-claude-score-queue), head at start 345e6bebed3f8b09ef55f632884afcbc10152065. queue.json has 196 entries and cursor "K.428/421b metadata audited; next K.458". Existing candidate IDs mozart-string-quartet-no17-k458-breitkopf-1882 and mozart-string-quartet-no18-k464-breitkopf-1882. These are NOT new works; no duplicate candidate created.
- preview URL attempted: https://mukkoo0701office-max.github.io/SONARIA-Website/ ; inaccessible through available web fetch. Production URL unestablished; live published scores, score detail pages, PDF references and Claude publication changes cannot be reconciled. No inference about actual publication.
- main docs/score-acquisition/queue.json and README.md absent; these exist on PR branch. The PR branch and main differ; this is not proof of public deployment.

## K.458, String Quartet No.17 in B-flat major (2 violins, viola, cello; 4 movements)
Source: https://imslp.org/wiki/String_Quartet_No.17_in_B-flat_major%2C_K.458_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Series XIV, editors listed as Series XIV editorial group (Goldschmidt, Joachim, Reinecke, Rudorff, Waldersee; exact individual attribution unspecified): complete score IMSLP #64140. Historical collected edition; original PDF not inspected.
- A. Payne's Musikverlag, Leipzig, undated, plate 34: complete score #178854. Editor unknown; PDF not inspected.
- Bärenreiter, Neue Mozart-Ausgabe 1962, Ludwig Finscher: critical score #482550; copyright and editorial additions require independent jurisdiction-specific review.
- Gory, 2010, CC BY 3.0 listed by IMSLP: Violin I #53459, Violin II #53460, Viola #53461, Cello #53462. Same-engraver group according to page metadata, but matching Gory complete score ID and PDF contents not verified in this run. Do not pair with Breitkopf score as same edition.
- Peters ca.1882, editors Andreas Moser and Hugo Becker: alternative historical parts listed; file IDs and exact scopes not verified here.
- Required: inspect each file, movements, engraving, rights in Japan, score-part edition match, PDF hash, existing site catalog.

## K.464, String Quartet No.18 in A major (2 violins, viola, cello; 4 movements)
Source: https://imslp.org/wiki/String_Quartet_No.18_in_A_major%2C_K.464_%28Mozart%2C_Wolfgang_Amadeus%29
- Breitkopf & Härtel, Leipzig 1882, Mozarts Werke Series XIV, same editorial group: complete score #64141; historical collected edition, PDF not inspected.
- Bärenreiter, Neue Mozart-Ausgabe 1962, Ludwig Finscher: critical complete score #482555; editorial copyright and jurisdiction-specific status not approved.
- Gory, 2010, CC BY 3.0 listed: complete score #53463. No verified Gory individual part IDs in this run.
- Scanned parts uploaded by Carmar1791, underlying publisher/editor not established in this run: Violin I #33165, Violin II #33166, Viola #33167, Cello #33168. Do not claim these match Gory/Breitkopf score. PDF contents and completeness unchecked.
- Required: determine publisher of four scanned parts, same-edition score/parts, page completeness, quality, rights, site duplication.

## Audit disposition
New works 0; existing works metadata audited 2; newly noted complete scores 5 (#64140, #178854, #482550, #64141, #482555) plus Gory #53463 = 6; explicitly enumerated parts 8 (#53459–#53462 and #33165–#33168). All are metadata identifications, not file validation. No queue changes and no cursor advancement because public-site/catalog reconciliation and edition-level duplicate verification remain incomplete. No rights_status changes. No PDF retrieved. Next: K.458/K.464 part-to-score edition pairing and main catalog path discovery before advancing to K.465.
