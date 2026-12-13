# 2026-12-02 05:15 JST — Mozart K.590 Peters parts verification and deployment audit

## Scope and source separation
- main: CLAUDE.md blob 419efc25bc357971e7d35d6412e898a36da7c71a; docs/workflow.md blob 7f310350e1229643ed4eaf14e6ee97982df60937; frontend/next.config.ts blob 764e9b2f6ab67645a38e9028e5c5cd4bd06468cc.
- collection branch: docs/score-acquisition/README.md blob 82a541a49bdbb37590968cdf84f33f00381ea4bd; queue.json blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce. The queue fetch returned **zero characters**, therefore its contents, cursor, counts, and duplicate status could NOT be verified this run. Prior reports of 196 entries / cursor K.458 are historical only, not current proof.
- PR #10 found in GitHub open-PR search; reuse existing branch. No main changes.
- Site: main config NEXT_PUBLIC_SITE_URL defaults to empty, NEXT_PUBLIC_INDEXABLE defaults to 0; production domain not established. GitHub Pages is a preview convention, not evidence of current deployment. No verified live score listing/detail/PDF inventory or Claude publication delta. Site-vs-main-vs-PR reconciliation **incomplete**.

## Source-verified edition metadata (not approved)
IMSLP work page: https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
Work: Wolfgang Amadeus Mozart, String Quartet No.23 in F major K.590, two violins, viola, cello, four movements.

**C.F. Peters, Leipzig, Quartette Band 1 No.10, plate 6686, ca.1882; editors Andreas Moser and Hugo Becker**. IMSLP work page explicitly identifies all four separate parts:
- violin_1: IMSLP #01894, 8 pp.
- violin_2: IMSLP #01895, 7 pp.
- viola: IMSLP #01896, 7 pp.
- cello: IMSLP #01897, 6 pp.
IMSLP metadata checked; PDF files not downloaded/opened, movement coverage and pagination not verified. Peters complete score for this same edition not identified. score_part_edition_match=unknown; set_completeness=unverified. missing_assets=[same-edition complete score unverified]. Source: https://imslp.org/wiki/Mozart_-_String_Quartets_%28Peters%29

**Breitkopf & Härtel, Leipzig, Mozarts Werke Series XIV, Bd.2, 1882**, complete score IMSLP #64149, series editors listed on IMSLP but exact individual editor unspecified. No same-edition four-part set verified. The score is a historical collected edition, not proof of a complete matching set.

**Bärenreiter, Kassel, Neue Mozart-Ausgabe VIII/20, 1961, Ludwig Finscher**, scholarly score IMSLP #484904. IMSLP describes it as critical/Urtext; rights differ by jurisdiction, and reuse in Japan is NOT approved. No same-edition four parts identified. Work page also lists autograph #641159, a manuscript source rather than a modern performance edition.

## Evaluation and next steps
- New queue records: **0** (duplicate and publication state unverified).
- Existing-work metadata research: **1 work, 3 printed edition families plus manuscript**.
- Newly reverified individual part identifiers: **4**, all Peters K.590.
- No invented same-edition score/parts pairing, no status/rights/cursor edits.
- Next: recover queue.json through alternate authorized fetch, reconcile Work/Edition/PDF IDs and latest main catalog, establish live URL and compare public data before modifying candidate status; then continue per formal cursor.
- Rights status: unknown/unapproved. PDF quality: unverified. No PDF download, rights approval, or publication.
