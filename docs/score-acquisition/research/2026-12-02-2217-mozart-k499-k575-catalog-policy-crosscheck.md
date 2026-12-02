# SONARIA IMSLP metadata and catalog reconciliation — 2026-12-02 22:17 JST

## Scope and safeguards
Read main CLAUDE.md and docs/workflow.md; working PR README.md and queue.json. PR #10 open at initial head ccbc0711a495b34a5b3e4f4cbbd6084bca1d935d; main base 2305de2053711364e525adf88c70c3e8f7f50af3. This is a metadata-only follow-up, not an authorization to download, approve rights, or publish. No queue cursor or statuses modified. Do not infer that the GitHub Pages preview is the production site.

## Inventory comparison (separate snapshots)
- main frontend/src/data/scores/catalog.json: 203 works, blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b.
- PR branch frontend/src/data/scores/catalog.json: 156 works, blob df20cbef1ccde3abdba50049318622dfdf6be761.
- PR branch docs/score-acquisition/queue.json: 196 candidates, blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce; cursor Mozart string_quartet, next K.458. The 47-work count difference is NOT proof of publication changes.
- Live site: NEXT_PUBLIC_SITE_URL defaults to empty in main frontend/next.config.ts. GitHub Pages preview https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ could not be accessed during this run. Production URL, live detail pages, live PDF links and Claude's actual publication/deletion changes NOT verified.
- Candidate IDs already in queue: mozart-string-quartet-no17-k458-breitkopf-1882, mozart-string-quartet-no20-k499-breitkopf-1882, mozart-string-quartet-no21-k575-breitkopf-1882, mozart-string-quartet-no22-k589-breitkopf-1882, mozart-string-quartet-no23-k590-breitkopf-1882. No new work candidate created.

## Source metadata cross-check — Mozart K.499 (string quartet, Vn I, Vn II, Va, Vc)
IMSLP work URL: https://imslp.org/wiki/String_Quartet_No.20_in_D_major%2C_K.499_%28Mozart%2C_Wolfgang_Amadeus%29
- T. Monzani, London, ca.1798? (date uncertain): Vn I #248838, Vn II #248839, Va #248840, Vc #248841. Historic printed parts; editor not stated in checked listing. No matching score verified.
- C.F. Peters, Leipzig, ca.1882, plate 6686, editors Andreas Moser and Hugo Becker: historical edition, separate from Monzani and Gory. Previously reported parts #01882–#01885 require exact file and grouping recheck before attaching to queue.
- Gory, typeset 2010, editor Gory: Vn I #53474, Vn II #53475, Va #53476, Vc #53477; previously reported score #53473 requires recheck in source listing. IMSLP labels this group CC BY 3.0; jurisdiction-specific redistribution and attribution not approved.
- Reliability: historical publisher metadata or self-published typeset listing, not a PDF-content quality assessment. All four original instrument roles are listed; full movement coverage, edition-to-score matching, legibility, rights, hashes remain unverified.

## Source metadata cross-check — Mozart K.575 (string quartet, Vn I, Vn II, Va, Vc)
IMSLP work URL: https://imslp.org/wiki/String_Quartet_No.21_in_D_major%2C_K.575_%28Mozart%2C_Wolfgang_Amadeus%29
- Johann André, Offenbach, 1824, plate 4787: complete score #428118; editor unspecified.
- Breitkopf & Härtel, Leipzig, 1882, Mozarts Werke Serie XIV: complete score #64145; exact individual editor unspecified, series editors include Goldschmidt, Joachim, Reinecke, Rudorff and Waldersee.
- Bärenreiter Neue Mozart-Ausgabe, 1961, editor Ludwig Finscher: complete score #484900; #484901 is a **fragment** and MUST NOT be marked as complete score. Urtext/critical edition with jurisdiction-specific rights questions.
- Gory, typeset 2010: complete score #53478, Vn I #53479, Vn II #53480, Va #53481, Vc #53482 (parts as previously recorded; exact source grouping should be reconfirmed). IMSLP lists CC BY 3.0 for Gory; no approval.
- Other four-part set: #01886, #01887, #01888, #01889. Do not claim edition match with any score without inspection.
- Reliability: metadata confirms distinct score families, not interchangeable editions. All PDFs uninspected; full movements, readability, edition consistency and Japanese redistribution rights remain unknown.

## Policy discrepancy requiring human review
main CLAUDE.md says pending-rights editions may be shown on production under a 2026-11-28 decision; docs/workflow.md requires human approval for rights_status changes and deployment. This acquisition task explicitly forbids rights approval and publication. This report follows the stricter task constraint and does not alter either policy or publish.

## Next actions
1. Resolve production domain from deployment/hosting configuration and test the actual site (not GitHub Pages preview alone).
2. Compare catalog work IDs, normalized titles, catalog numbers, edition IDs, score and each part asset, and linked PDF references across main, PR and live.
3. Revisit formal cursor K.458 and its candidate before advancing; audit old candidates without inventing verification. Distinguish already queued candidates from genuinely new works.
4. Preserve unknown statuses until Claude performs file-level and rights checks. No PDF downloaded.
