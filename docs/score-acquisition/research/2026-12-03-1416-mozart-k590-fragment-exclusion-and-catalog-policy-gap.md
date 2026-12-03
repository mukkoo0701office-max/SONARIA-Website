# SONARIA score acquisition audit — 2026-12-03 14:16 JST

## Scope and source separation
- Main: `CLAUDE.md` blob 23c048a84077d05ca19a8d48b8d9f5a0ba51d684; `docs/workflow.md` blob 7f310350e1229643ed4eaf14e6ee97982df60937; `frontend/src/data/scores/catalog.json` blob 4cd09cd46263fbaaf53282aadfb22151c0821d2b (203 works).
- Existing PR #10: `coordination/gpt-claude-score-queue`, head before this note b74052f0e6339569fc86948841aa95c687891495; `queue.json` blob 3d321923ef5dc499fa70bdc2290999cb30dab8ce (196 items), cursor Mozart/string_quartet, last K.428/421b; PR catalog blob df20cbef1ccde3abdba50049318622dfdf6be761 (156 works).
- Both catalogs have Mozart K.465, but no K.590 work ID / K.590 catalog entry in their Mozart work lists. This does **not** establish absence from deployed production.
- Main `frontend/next.config.ts`: production is intended for Sakura static hosting; `NEXT_PUBLIC_SITE_URL` defaults to empty; GitHub Pages is a preview with base path `/SONARIA-Website`. Attempted https://mukkoo0701office-max.github.io/SONARIA-Website/ja/scores/ — inaccessible to the research tool. Production URL, live listings, details, and live PDF references **not verified**. Live-vs-main and Claude deployment changes cannot be certified.

## Primary-source IMSLP metadata (not PDF inspection)
1. Mozart **K.590**, F major, string quartet for violin I, violin II, viola, cello; 4 movements. https://imslp.org/wiki/String_Quartet_No.23_in_F_major%2C_K.590_%28Mozart%2C_Wolfgang_Amadeus%29
   - Complete score **#64149**, Breitkopf & Härtel, Leipzig 1882, *Mozarts Werke* Serie XIV, series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee (specific editor unspecified). IMSLP states grayscale scan converted to 600dpi monochrome. Publisher metadata historically credible; no PDF integrity check.
   - Complete score **#484904**, Bärenreiter, Kassel 1961, *Neue Mozart-Ausgabe* VIII/20, Ludwig Finscher. Critical/urtext edition; editorial rights and Japan redistribution **unknown**; do not approve.
   - Four separate **Peters** parts: Vn I **#01894**, Vn II **#01895**, Va **#01896**, Vc **#01897**. C.F. Peters, Leipzig, ca.1882, Andreas Moser / Hugo Becker; **different edition** from the above two scores.
   - Manuscript **#641159**, holograph, 26 pages (metadata); cannot equate with a published performing score.
   - Source #01803 listed as complete score; publisher/editor not independently established here.
   - All score/part matching, page integrity, all-movement coverage, image quality, and Japan redistribution rights **unverified**. `set_completeness=unverified`; do not claim a same-edition complete set from the above mixture.
2. Mozart **K.Anh.73/589b**, F major, quartet fragment (2 violins, viola, cello): https://imslp.org/wiki/String_Quartet_in_F_major%2C_K.Anh.73/589b_%28Mozart%2C_Wolfgang_Amadeus%29 . IMSLP lists **#484915**, a **one-page fragment**, Bärenreiter 1961, Ludwig Finscher; **no parts** listed. This is **not K.590**, nor a complete performance-ready quartet. Exclude from normal complete-score acquisition; log as research-only fragment, not a candidate for automatic publication.

## Duplicate and policy controls
- Existing K.590 candidate is already in queue; **0 new candidates**. No destructive changes to `queue.json` or cursor, which still needs K.458 edition-level reconciliation.
- Main `CLAUDE.md` currently states that pending-rights scores may be shown in production under a 2026-11-28 operator decision, while PR `docs/score-acquisition/README.md` requires human approval before publishing. **Do not silently resolve this policy discrepancy.** For this research workflow, user instruction is unequivocal: no rights approval, no PDF acquisition, no publication.
- Publication state must be checked against actual deployment, not merely work IDs or catalog file counts. Work-level nonmatch is not edition-level nonmatch.
- Metadata confidence: high for IMSLP file IDs, instrumentation, and publisher/editor where explicitly displayed; low/unknown for PDF content, precise edition match, current deployed status, and redistribution rights.
- No PDFs downloaded, no rights or quality approval, no publication, no direct push to main.

## Next
Continue K.458 edition reconciliation and formal queue cursor advancement only after verifying duplicates; determine production URL from authoritative deployment configuration if available; compare actual live work and asset URLs with main and PR.