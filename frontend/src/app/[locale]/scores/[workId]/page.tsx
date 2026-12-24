import { existsSync } from "node:fs";
import { join } from "node:path";
import SponsoredSlot from "@/components/ads/SponsoredSlot";
import { arrangementGroups, workScorings } from "@/data/scores/arrangements";
import adExcluded from "@/data/scores/adExcludedWorks.json";
import type { Metadata } from "next";
import { curatorNoteFor } from "@/data/scores/curatorNotes";
import Link from "next/link";
import { notFound } from "next/navigation";
import Container from "@/components/layout/Container";
import AffiliateSlot from "@/components/library/AffiliateSlot";
import AmazonRelated from "@/components/library/AmazonRelated";
import AmazonSearchBanner from "@/components/library/AmazonSearchBanner";
import { amazonItemsFor } from "@/data/affiliate/amazon";
import BowingBanner from "@/components/library/BowingBanner";
import { offersBowing } from "@/lib/scores/bowingOffer";
import HelpfulBar from "@/components/library/HelpfulBar";
import PdfFile from "@/components/library/PdfFile";
import ScoreComments from "@/components/library/ScoreComments";
import WorkList from "@/components/library/WorkList";
import WorkVideo from "@/components/library/WorkVideo";
import Breadcrumbs from "@/components/seo/Breadcrumbs";
import BackToSearchLink from "@/components/library/BackToSearchLink";
import JsonLd from "@/components/seo/JsonLd";
import { getDictionary } from "@/data/dictionaries";
import { catalogLabel, catalogSuffix, categoriesOf, categoryLocales, composerLocales, usesRemotePdf, composerOf, getWork, isSampleCatalog, partOrder, workLocales, worksByComposer, worksForLocale, works as allWorks } from "@/data/scores/catalog";
import { libraryPaths } from "@/data/scores/paths";
import { filtersToSearch } from "@/lib/scores/filters";
import type { Work } from "@/data/scores/types";
import { pagePaths } from "@/data/site";
import { toolPaths } from "@/data/tools";
import { tr, isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { musicalKeyName } from "@/lib/scores/musicalKey";
import { withBasePath } from "@/lib/paths";
import { absoluteUrl, pageMetadata } from "@/lib/seo";
import { licenseUrl } from "@/data/scores/license";

// 作品詳細ページ。catalog.json の公開済み作品（承認済みの版があるもの）から自動で静的生成する。
// 英語の解説が無い作品は英語ページを作らない。確認できない項目は表示しない（推測で埋めない）。


// 広告を出さない作品（権利の一次仕分けで「要確認（優先）」の版がある作品。公開とは別。tools/score-acquisition/rights_triage.py）
const adExcludedWorkIds = new Set<string>(adExcluded.works);
type Params = { locale: string; workId: string };
type Props = { params: Promise<Params> };

// 静的書き出しでは生成した URL 以外は 404
export const dynamicParams = false;

// 公開作品が 0 件のときも書き出しが失敗しないよう、表示しない仮の ID を 1 つ返す（ページ側で 404 にする）
const NONE = "_none";

export function generateStaticParams({ params }: { params: { locale: string } }): { workId: string }[] {
  if (!isLocale(params.locale)) return [{ workId: NONE }];
  const list = worksForLocale(params.locale).map((w) => ({ workId: w.id }));
  return list.length > 0 ? list : [{ workId: NONE }];
}

function load(p: Params): { locale: Locale; work: Work } | null {
  if (!isLocale(p.locale)) return null;
  const work = getWork(p.workId);
  if (!work || !workLocales(work).includes(p.locale)) return null;
  return { locale: p.locale, work };
}

function partLabel(t: ReturnType<typeof getDictionary>["library"], locale: Locale, a: Work["editions"][number]["assets"][number]): string {
  const base = a.part === "other" && a.label ? tr(a.label, locale) : t.parts[a.part];
  return a.part !== "other" && a.label ? `${base}（${tr(a.label, locale)}）` : base;
}

function instrumentation(t: ReturnType<typeof getDictionary>["library"], w: Work, locale: Locale): string {
  // 楽器違いの版がある作品は全部の編成を並べる（元の編成が先）
  return workScorings(w).map((s) => t.scoring[s]).join(locale === "ja" ? "・" : " / ");
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const loaded = load(await params);
  if (!loaded) return {};
  const { locale, work } = loaded;
  const t = getDictionary(locale).library;
  const c = composerOf(work);
  const assets = work.editions.flatMap((e) => e.assets);
  const parts = [...new Set(assets.map((a) => t.parts[a.part]))].join(locale === "ja" ? "・" : ", ");
  const preview = assets.find((a) => a.preview)?.preview;
  // シェア用のカード画像（tools/og/work_cards.py が作る 1200×630）。まだなければ楽譜の 1 ページ目の画像を使う
  const card = `/og/works/${work.id}.jpg`;
  const hasCard = existsSync(join(process.cwd(), "public", card));
  return pageMetadata({
    locale,
    path: `/scores/${work.id}/`,
    title: t.work.metaTitle(tr(c.short ?? c.name, locale), tr(work.title, locale), catalogSuffix(work, tr(work.title, locale))),
    description: t.work.metaDescription(tr(c.name, locale), tr(work.title, locale), catalogSuffix(work, tr(work.title, locale)), parts),
    availableLocales: workLocales(work),
    type: "article",
    image: hasCard
      ? { url: card, width: 1200, height: 630, alt: t.work.previewAlt(tr(work.title, locale)) }
      : preview
        ? { url: preview.file, width: preview.width, height: preview.height, alt: t.work.previewAlt(tr(work.title, locale)) }
        : null,
  });
}

export default async function WorkPage({ params }: Props) {
  const loaded = load(await params);
  if (!loaded) notFound();
  const { locale, work } = loaded;
  const dict = getDictionary(locale);
  const t = dict.library;
  const tw = t.work;
  const c = composerOf(work);
  const text = work.text?.[locale];
  const composerPage = localizedPath(composerLocales(c).includes(locale) ? locale : "ja", `/composers/${c.id}/`);
  const assets = work.editions.flatMap((e) => e.assets);
  const partNames = [...new Set(assets.filter((a) => a.part !== "score").sort((a, b) => partOrder.indexOf(a.part) - partOrder.indexOf(b.part)).map((a) => partLabel(t, locale, a)))];
  // サイト内回遊（2026-12-05）: 同じ作曲家の作品・同じ編成の作品・カテゴリ・検索・新着への導線
  const byComposer = worksByComposer(c.id);
  const sameComposer = byComposer.filter((o) => o.id !== work.id).slice(0, 6);
  const sameScoring = allWorks
    .filter((o) => workScorings(o).some((x) => workScorings(work).includes(x)) && o.composerId !== work.composerId)
    .sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.id.localeCompare(b.id))
    .slice(0, 6);
  const workCategories = categoriesOf(work);
  const searchHref = `${localizedPath(locale, pagePaths.scores)}${filtersToSearch({ composer: c.id })}`;
  const amazonItems = amazonItemsFor(work.id);
  const note = curatorNoteFor(work.id, locale);
  const catalogText = catalogLabel(work);
  // 見出しに添える番号（題名にすでにあるものは除く）
  const headingCatalog = catalogSuffix(work, tr(work.title, locale));
  // 楽器違いの版（2026-12-21）。2 つ以上あれば、楽器ごとに見出しを立て、上に楽器を選ぶリンクを並べる
  const groups = arrangementGroups(work);
  const multi = groups.length > 1;
  const pageUrl = absoluteUrl(localizedPath(locale, `/scores/${work.id}/`));

  // 事実の表に足す「収録」「印刷の目安」（以前の「この楽譜について」の質問と答えは、表と重複するため廃止。運営者の決定 2026-11-28）
  const scoreCount = assets.filter((a) => a.part === "score").length;
  const partCount = assets.length - scoreCount;
  const totalPages = assets.reduce((n, a) => n + a.pages, 0);
  const reference = work.sources?.find((src) => src.url && /imslp\.org/.test(src.url)) ?? null;

  const ld = {
    "@context": "https://schema.org",
    "@type": "MusicComposition",
    name: tr(work.title, locale),
    ...(work.title.original ? { alternateName: [work.title.original, ...(work.aliases ?? [])] } : work.aliases?.length ? { alternateName: work.aliases } : {}),
    ...(pageUrl ? { url: pageUrl } : {}),
    // 2026-12-08: 概要とシェア用カード画像も検索エンジンに伝える
    ...(work.summary && tr(work.summary, locale) ? { description: tr(work.summary, locale) } : {}),
    ...(existsSync(join(process.cwd(), "public", `/og/works/${work.id}.jpg`)) && absoluteUrl(`/og/works/${work.id}.jpg`)
      ? { image: absoluteUrl(`/og/works/${work.id}.jpg`) }
      : {}),
    inLanguage: locale,
    composer: {
      "@type": "Person",
      name: c.name.original,
      ...(absoluteUrl(composerPage) ? { url: absoluteUrl(composerPage) } : {}),
      alternateName: [c.name.ja, c.name.en].filter((n) => n !== c.name.original),
      ...(c.born ? { birthDate: c.born } : {}),
      ...(c.died ? { deathDate: c.died } : {}),
    },
    ...(catalogText ? { musicCompositionForm: t.genre[work.genre], identifier: catalogText } : { musicCompositionForm: t.genre[work.genre] }),
    ...(work.key ? { musicalKey: musicalKeyName(work.key, locale) } : {}),
    ...(work.composed ? { dateCreated: work.composed } : {}),
    dateModified: work.updatedAt,
    workExample: work.editions.flatMap((e) =>
      e.assets.map((a) => {
        // PDF はリリースの添付ファイルから配る設定（usesRemotePdf）のとき、サイト内のパスには実体がない。実際に取得できる URL を伝える
        const fileUrl = usesRemotePdf && a.remote ? a.remote : absoluteUrl(a.file);
        return {
          "@type": "SheetMusic",
          name: `${tr(work.title, locale)} – ${partLabel(t, locale, a)}`,
          encodingFormat: "application/pdf",
          isAccessibleForFree: true,
          ...(fileUrl ? { url: fileUrl } : {}),
          ...(e.publisher ? { publisher: { "@type": "Organization", name: e.publisher } } : {}),
          ...(e.rights.license ? { license: e.rights.license } : {}),
        };
      }),
    ),
  };

  return (
    <Container className="pb-12">
      {/* 2026-12-13 運営者の指示: 作品ページの上から、いつでも楽譜検索の画面へ戻れるようにする（パンくずだけでは小さく分かりにくい） */}
      <BackToSearchLink href={localizedPath(locale, pagePaths.scores)} label={t.backToSearch} />
      <Breadcrumbs
        label={t.breadcrumb}
        items={[
          { label: t.home, href: localizedPath(locale, "/") },
          { label: t.scores, href: localizedPath(locale, pagePaths.scores) },
          { label: tr(c.short ?? c.name, locale), href: composerPage },
          { label: tr(work.title, locale) },
        ]}
      />
      {isSampleCatalog && <p className="mt-4 rounded-card border border-line bg-subtle p-3 text-xs">{t.sampleNotice}</p>}

      <header className="mt-5">
        {/* 曲名は「第6番」の途中で折れやすいので、行の長さをそろえる指定（globals.css の h1）を外し、入るだけ1行に入れる */}
        <h1 className="text-2xl leading-snug text-navy [text-wrap:wrap] [word-break:normal] sm:text-[32px]">
          {tr(work.title, locale)}
          {headingCatalog && <span className="ml-2 text-lg text-muted">{headingCatalog}</span>}
        </h1>
        {work.title.original && work.title.original !== tr(work.title, locale) && <p className="mt-2 text-sm text-muted" lang="und">{work.title.original}</p>}
        <p className="mt-2 flex items-center gap-2 text-sm">
          {c.portrait && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={withBasePath(c.portrait.file)} width={36} height={48} alt={tr(c.portrait.alt, locale)} className="aspect-[3/4] w-9 rounded border border-line object-cover" />
          )}
          <Link href={composerPage} className="text-navy underline">
            {tr(c.name, locale)}
          </Link>
          {c.name.original !== tr(c.name, locale) && <span className="ml-2 text-muted">{c.name.original}</span>}
        </p>
        {/* 「役に立った」と、コメントの欄へのリンク（決定 0032） */}
        <HelpfulBar workId={work.id} locale={locale} />
      </header>

      {work.summary && (
        <div className="mt-4 max-w-[68ch]">
          <p className="text-[15px] leading-[1.9]">{tr(work.summary, locale)}</p>
          {reference?.url && (
            <p className="mt-1 text-xs text-muted">
              {tw.summaryReference}:{" "}
              <a href={reference.url} target="_blank" rel="noopener" className="underline">
                IMSLP
              </a>
            </p>
          )}
        </div>
      )}

      {/* 監修メモ: 管理人の実体験にもとづく一次情報（curatorNotes.json）。その言語の文章があるときだけ */}
      {note && (
        <section aria-labelledby="curator-note" className="mt-6 max-w-[68ch] rounded-card border border-line bg-card p-[17px]">
          <h2 id="curator-note" className="text-[14px] font-bold">
            {tw.curatorNote}
          </h2>
          <p className="mt-2 whitespace-pre-line text-[14px] leading-[1.9]">{note.text}</p>
          <p className="mt-2 text-xs text-muted">
            <time dateTime={note.updatedAt}>{note.updatedAt}</time>
          </p>
        </section>
      )}

      <section aria-labelledby="facts" className="mt-6">
        <h2 id="facts" className="sr-only">
          {tw.facts}
        </h2>
        <dl className="grid gap-2.5 rounded-card border border-line bg-card p-[17px] text-[13px]">
          <Fact term={tw.composer}>{tr(c.name, locale)}</Fact>
          {catalogText && <Fact term={tw.catalogNumber}>{catalogText}</Fact>}
          {work.key && <Fact term={tw.key}>{musicalKeyName(work.key, locale)}</Fact>}
          {work.composed && <Fact term={tw.composed}>{work.composed}</Fact>}
          <Fact term={tw.instrumentation}>{instrumentation(t, work, locale)}</Fact>
          {work.movements && work.movements.length > 0 && (
            <Fact term={tw.movements}>
              <ol className="grid gap-0.5">
                {work.movements.map((m, i) => (
                  <li key={i}>{tr(m, locale)}</li>
                ))}
              </ol>
            </Fact>
          )}
          {work.duration && (
            <Fact term={tw.duration}>
              {tw.durationValue(work.duration.minutes)}
              <span className="ml-2 text-xs text-muted">（{work.duration.source.label}）</span>
            </Fact>
          )}
          {work.difficulty && <Fact term={tw.difficulty}>{tw.difficultyLevels[work.difficulty.level]}</Fact>}
          <Fact term={tw.contents}>{tw.contentsValue(scoreCount, partCount)}</Fact>
          <Fact term={tw.printVolume}>{tw.printVolumeValue(assets.length, totalPages)}</Fact>
        </dl>
      </section>

      <section aria-labelledby="scores" className="mt-8">
        <h2 id="scores" className="heading-rule text-lg font-bold leading-snug text-navy">
          {tw.scoresTitle}
        </h2>
        <p className="mt-1 text-xs text-muted">{usesRemotePdf ? tw.scoresLeadRemote : tw.scoresLead}</p>
        {multi && (
          <nav aria-labelledby="arrangements-nav" className="mt-3">
            <p id="arrangements-nav" className="text-xs font-semibold text-muted">
              {tw.arrangementsNav}
            </p>
            <ul className="mt-1.5 flex flex-wrap gap-2">
              {groups.map((g) => (
                <li key={g.scoring}>
                  <a href={`#arr-${g.scoring}`} className="inline-block rounded-full border border-navy px-3 py-1.5 text-[13px] font-semibold text-navy hover:bg-navy hover:text-card focus-visible:bg-navy focus-visible:text-card">
                    {t.scoring[g.scoring]}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {groups.map((g) => (
          <div key={g.scoring} id={multi ? `arr-${g.scoring}` : undefined} className={multi ? "mt-6 scroll-mt-48 border-t border-line pt-4" : undefined}>
            {multi && <h3 className="text-base font-bold">{t.scoring[g.scoring]}</h3>}
            {g.editions.map((e) => (
              <div key={e.id} className="mt-4">
                {multi ? <h4 className="text-[15px] font-bold">{tr(e.label, locale)}</h4> : <h3 className="text-[15px] font-bold">{tr(e.label, locale)}</h3>}
                {/* 運営者の決定（2026-11-28）: 本番では権利確認前の表示をしない。プレビューだけ運営者向けに表示 */}
                {e.rights.status === "pending" && process.env.NEXT_PUBLIC_PREVIEW === "1" && (
                  <p className="mt-1.5 rounded-button border border-navy bg-subtle px-2.5 py-1.5 text-xs font-semibold text-navy">{tw.pendingRights}</p>
                )}
                <dl className="mt-1 grid gap-0.5 text-xs text-muted">
                  {e.publisher && <Meta term={tw.publisher}>{e.publisher}</Meta>}
                  {e.year && <Meta term={tw.year}>{e.year}</Meta>}
                  {e.editor && <Meta term={tw.editor}>{e.editor}</Meta>}
                  <Meta term={tw.source}>
                    {e.source.url ? (
                      <a href={e.source.url} target="_blank" rel="noopener" className="underline">
                        {tw.sourceTypes[e.source.type]}
                      </a>
                    ) : (
                      tw.sourceTypes[e.source.type]
                    )}
                    {e.source.note && <> – {e.source.note}</>}
                  </Meta>
                  {e.rights.license && (
                    <Meta term={tw.license}>
                      {licenseUrl(e.rights.license) ? (
                        <a href={licenseUrl(e.rights.license) ?? undefined} target="_blank" rel="license noopener" className="underline">
                          {e.rights.license}
                        </a>
                      ) : (
                        e.rights.license
                      )}
                    </Meta>
                  )}
                  {e.rights.status === "approved" && <Meta term={tw.rightsBasis}>{e.rights.basis}</Meta>}
                </dl>
                <ul className="mt-3 grid gap-2.5">
                  {[...e.assets]
                    .sort((a, b) => partOrder.indexOf(a.part) - partOrder.indexOf(b.part))
                    .map((a) => (
                      <PdfFile
                        key={a.id}
                        label={partLabel(t, locale, a)}
                        file={a.file}
                        remote={usesRemotePdf ? a.remote : null}
                        filename={a.filename}
                        pages={a.pages}
                        bytes={a.bytes}
                        preview={a.preview}
                        locale={locale}
                        listItem={{ w: work.id, e: e.id, a: a.id }}
                        listHref={localizedPath(locale, toolPaths.list)}
                        headingLevel={multi ? 5 : 4}
                      />
                    ))}
                </ul>
              </div>
            ))}
          </div>
        ))}
      </section>



      {text?.overview && <Prose id="overview" title={tw.overview} body={text.overview} />}
      {text?.features && <Prose id="features" title={tw.features} body={text.features} />}
      {text?.performanceTips && <Prose id="tips" title={tw.performanceTips} body={text.performanceTips} />}

      {work.videos && work.videos.length > 0 && (
        <section aria-labelledby="videos" className="mt-8">
          <h2 id="videos" className="heading-rule text-lg font-bold leading-snug text-navy">
            {tw.videos}
          </h2>
          <ul className="mt-2 grid gap-1 text-sm">
            {work.videos.map((v) => (
              <li key={v.url}>
                <a href={v.url} target="_blank" rel="noopener" className="text-navy underline">
                  {v.title}
                </a>
                {v.note && <span className="ml-2 text-xs text-muted">{v.note}</span>}
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 演奏動画（YouTube。2026-12-12 運営者の承認）: 動画があるときだけ、ページを開いたあとに出る。
          ページの下の方に置き、出たときに上の内容（楽譜のダウンロード）が動かないようにする。
          catalog に手で入れた動画（参考音源・演奏動画）がある作品は、見出しが重ならないよう自動の欄を出さない */}
      {!(work.videos && work.videos.length > 0) && <WorkVideo workId={work.id} workTitle={tr(work.title, locale)} locale={locale} />}

      {/* コメント（決定 0032）: ふだんは畳んでおく。広告の枠とは、出典・更新日を挟んで離す */}
      <ScoreComments workId={work.id} locale={locale} />

      <section aria-labelledby="sources" className="mt-8 text-xs text-muted">
        {work.sources && work.sources.length > 0 && (
          <>
            <h2 id="sources" className="text-sm font-bold text-ink">
              {tw.sources}
            </h2>
            <ul className="mt-1 grid gap-0.5">
              {work.sources.map((s) => (
                <li key={s.label}>{s.url ? <a href={s.url} target="_blank" rel="noopener" className="underline">{s.label}</a> : s.label}</li>
              ))}
            </ul>
          </>
        )}
        <p className="mt-3">
          {tw.published}: <time dateTime={work.publishedAt}>{work.publishedAt}</time> ・ {tw.updated}: <time dateTime={work.updatedAt}>{work.updatedAt}</time>
        </p>
        {work.changelog && work.changelog.length > 0 && (
          <details className="mt-1">
            <summary className="cursor-pointer">{tw.changelog}</summary>
            <ul className="mt-1 grid gap-0.5">
              {work.changelog.map((ch) => (
                <li key={ch.date + ch.note}>
                  <time dateTime={ch.date}>{ch.date}</time> {ch.note}
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>

      {/* Google AdSense（1 枠）。ダウンロードの操作ボタンから離すため、出典・更新日の後に置き、
          ページ最下部の Amazon 枠とは「誤りの報告」・関連作品を挟んで分ける（docs/ads/ADSENSE_PLAN.md）。
          2026-12-09 審査対策: 作品の解説が無いページ（中身が薄い）と、権利の確認を優先する版がある作品（adExcludedWorks.json）には出さない */}
      {/* 2026-12-13: 同じ枠で、Web・AI 顧問のオプションの直販広告（日本語のページ・作品の最初の分野）を先に当て、当たらなければ AdSense を出す。
          1 社は分野の表示の 3 分の 1 まで（docs/payments/ADVISORY_DESIGN.md「4. 広告枠」）。出さない作品の条件は AdSense と同じ */}
      {work.summary && tr(work.summary, locale) && !adExcludedWorkIds.has(work.id) && (
        <SponsoredSlot unit="work-after-downloads" category={categoriesOf(work)[0]?.id ?? null} direct={locale === "ja"} t={t.adsense} />
      )}

      <section aria-labelledby="report" className="mt-8 rounded-card border border-line bg-card p-[17px]">
        <h2 id="report" className="text-[15px] font-bold">
          {tw.reportTitle}
        </h2>
        <p className="mt-1 text-[13px]">{tw.reportLead}</p>
        {/* TODO: 問い合わせ窓口（送信機能）が決まったら、作品 ID を引き継いだ報告フォームにする */}
        <Link href={`${localizedPath(locale, pagePaths.contact)}?topic=score-error&work=${encodeURIComponent(work.id)}`} className="mt-2 inline-block text-[13px] text-navy underline">
          {tw.reportCta}
        </Link>
      </section>

      {/* 運指・運弓付け（STRAURA の有料サービス）の案内。広告ではない。2026-12-13 claude-hub #205 で、ダウンロードのボタンのすぐ下から
          ここ（誤りの報告の後・関連作品の前）へ移した。上の広告枠とは「誤りの報告」を、最下部の Amazon 枠とは関連作品と「探す」を挟み、
          ダウンロード・広告のどちらの隣にも置かない。受付がヴァイオリンだけなので、ヴァイオリンの楽譜がある作品だけに出す（offersBowing） */}
      {offersBowing(work) && (
        <BowingBanner
          locale={locale}
          t={t.bowing}
          context={{ title: tr(work.title, locale), composer: tr(c.name, locale), workId: work.id, parts: partNames, assets: assets.map((a) => a.id) }}
        />
      )}

      {/* 回遊: 同じ作曲家・同じ編成の作品（生成済み HTML にリンクを含め、検索エンジンも作品ページへたどれるようにする） */}
      {sameComposer.length > 0 && (
        <section aria-labelledby="same-composer" className="mt-8">
          <h2 id="same-composer" className="heading-rule text-lg font-bold leading-snug text-navy mb-3">
            {tw.sameComposerTitle(tr(c.short ?? c.name, locale))}
          </h2>
          <WorkList works={sameComposer} locale={locale} />
        </section>
      )}
      {sameScoring.length > 0 && (
        <section aria-labelledby="same-scoring" className="mt-8">
          <h2 id="same-scoring" className="heading-rule text-lg font-bold leading-snug text-navy mb-3">
            {tw.sameScoringTitle(instrumentation(t, work, locale))}
          </h2>
          <WorkList works={sameScoring} locale={locale} />
        </section>
      )}

      <nav aria-labelledby="explore" className="mt-8 rounded-card border border-line bg-card p-[17px]">
        <h2 id="explore" className="text-[15px] font-bold">
          {tw.explore}
        </h2>
        {/* スマホでも押しやすいよう、1 行に 1 つ・高さ 44px 以上のリンクにする */}
        <ul className="mt-2 grid gap-1 text-[14px] sm:grid-cols-2">
          <li>
            <Link href={composerPage} className="flex min-h-11 items-center text-navy underline">
              {tw.moreByComposer(tr(c.short ?? c.name, locale), byComposer.length)}
            </Link>
          </li>
          {workCategories.map((cat) => (
            <li key={cat.id}>
              <Link href={localizedPath(categoryLocales(cat.id).includes(locale) ? locale : "ja", libraryPaths.category(cat.id))} className="flex min-h-11 items-center text-navy underline">
                {tr(cat.name, locale)} <span className="ml-1 text-muted">({cat.works.length})</span>
              </Link>
            </li>
          ))}
          <li>
            <Link href={searchHref} className="flex min-h-11 items-center text-navy underline">
              {tw.backToSearch}
            </Link>
          </li>
          <li>
            <Link href={`${localizedPath(locale, pagePaths.scores)}#newest`} className="flex min-h-11 items-center text-navy underline">
              {tw.newest}
            </Link>
          </li>
        </ul>
      </nav>

      {/* Amazon の広告枠はページ最下部の 1 枠だけ（運営者の指示 2026-11-27。本文途中の検索ウィジェットは撤去）。
          中身は 確認済みの商品（amazon.json。approved_for_implementation のみ）→ 作品ごとのリンク → 作曲家の楽譜を探すバナー の順で 1 つ */}
      {amazonItems.length > 0 ? (
        <AmazonRelated items={amazonItems} locale={locale} t={t.ad} />
      ) : work.affiliate && work.affiliate.length > 0 ? (
        <AffiliateSlot placement="work" t={t.ad} links={work.affiliate} />
      ) : (
        <AmazonSearchBanner t={t.ad} s={t.amazonSearch} composer={tr(c.short ?? c.name, locale)} keyword={t.amazonSearch.bannerKeyword(tr(c.short ?? c.name, locale))} />
      )}

      <JsonLd data={ld} />
    </Container>
  );
}

function Fact({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      {/* 長い1語（独語など）が値に重ならないよう、見出しの幅の中で折り返す（2026-12-14） */}
      <dt className="w-32 flex-none text-muted hyphens-auto [overflow-wrap:anywhere]">{term}</dt>
      <dd className="min-w-0 flex-1">{children}</dd>
    </div>
  );
}

function Meta({ term, children }: { term: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="inline">{term}: </dt>
      <dd className="inline">{children}</dd>
    </div>
  );
}

function Prose({ id, title, body }: { id: string; title: string; body: string }) {
  return (
    <section aria-labelledby={id} className="mt-8">
      <h2 id={id} className="heading-rule text-lg font-bold leading-snug text-navy">
        {title}
      </h2>
      {body.split(/\n{2,}/).map((p, i) => (
        <p key={i} className="mt-2 text-[15px] leading-[1.9]">
          {p}
        </p>
      ))}
    </section>
  );
}
