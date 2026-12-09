# Beethoven Op.135 / Op.133 — source and site audit (2026-12-06 12:20 JST)

## Provenance and separation
- PR #10: https://github.com/mukkoo0701office-max/SONARIA-Website/pull/10; head 2b57fe55e963cf50de6e077d33a1cafa5d602204; base 2305de2053711364e525adf88c70c3e8f7f50af3; OPEN at check. Reuse existing branch; no main changes.
- main: frontend/src/data/scores/catalog.json read on 2026-12-06 12:20 JST, 302 works. Op.135 has an edition imslp-182232 with violin1, violin2, viola, cello assets, rights pending, no score asset in this catalog entry. No literal Op.133 / Große Fuge catalog match in the main catalog (alias, file hashes and other registries not exhaustively checked).
- PR queue: 196 items; Op.135 and Op.133 already represented; therefore **zero new work entries**. Cursor still Mozart K.590. Do not advance cursor while its stage differs from this retrospective Beethoven audit.
- Site: https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ inaccessible to public fetch at check. Cannot infer live listing or asset availability. https://www.mukkoo0701music.jp/ is an accessible legacy Jimdo site, **not** evidence of new SONARIA deployment. Formal production URL/deployment configuration not verified in this run.

## Op.135, string quartet in F major (2 violins, viola, cello)
Source: https://imslp.org/wiki/String_Quartet_No.16%2C_Op.135_%28Beethoven%2C_Ludwig_van%29
- Schlesinger first edition score **#51364**, Berlin, plate 1448, 18 pp; first edition parts **#51365**, plate 1444, 36 pp, combined. Editor identified only as “First edition”; named editor unknown. Matching publisher/period does not establish textual identity; first edition score/parts plate numbers differ. All four parts and four movements inside PDF unverified.
- Breitkopf & Härtel 1863 score **#973816**, Ludwig van Beethovens Werke, Serie 6, Band 2, no.52. Editor not specified on listing; same-edition individual parts unlocated.
- Independent parts **#182232** violin I, **#182233** violin II, **#182234** viola, cello file ID not reverified in this run. Main has four assets but no full-score asset; edition metadata/hashes and physical PDF integrity require Claude verification.
- Quality: Schlesinger historical first printing may aid textual comparison; score/parts print readability and complete movements untested. Breitkopf critical editorial reliability not independently assessed. Rights and Japanese republication not approved.

## Op.133 Große Fuge (original string quartet, not the Op.134 piano-four-hands arrangement)
Source: https://imslp.org/wiki/Gro%C3%9Fe_Fuge_%28Beethoven%2C_Ludwig_van%29
- Artaria Vienna first-edition full score **#51361** (39 pp) and color scan **#694811** (38 pp), plate M.A.876 (1827); editor listed as First edition; named editor unknown. Color version is excluded by SONARIA monochrome preference. Corresponding quartet parts not identified in this audit.
- E. Bote & G. Bock Berlin c.1860 full score **#203240** (23 pp), 600dpi grayscale converted to monochrome; first and last score pages described as slightly damaged. Editor unknown. Parts not identified.
- Breitkopf & Härtel 1863 score **#978499** (22 pp), Ludwig van Beethovens Werke, Serie 6, Band 2 no.53; alternative **#04771** monochrome 600dpi Dover reprint of Breitkopf, editorial identity of parts not established.
- Universal Edition / Kalmus **#01464** is noted very low resolution; lower priority. Op.133 is also related to Op.130 original finale: prevent duplication of the same PDF or mislabelling the replacement finale.
- All four quartet parts, page ranges, edition matching, quality, rights, and whether the site already serves a matching PDF remain **unverified**.

## Safeguards and next actions
- Candidate-only research: no PDF fetched, no rights_status or quality approval, no publication, no main push.
- Claude: check complete quartet part inventories individually, same-edition score/parts and movements, alias and SHA-256 duplicates against live assets; confirm main and site deployment status. Reconcile Op.133 with Op.130 before any new work creation.
- Continue composer/stage order from actual queue cursor after rechecking main and published site; do not change cursor based on this retrospective review.
