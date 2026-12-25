import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import Container from "@/components/layout/Container";
import SalesViewTracker from "@/components/analytics/SalesViewTracker";
import ButtonLink from "@/components/ui/ButtonLink";
import { ConditionBadges, SectionHeading } from "@/components/business/BusinessPage";
import { businessHeroImages, personalLpImages, type SiteImage } from "@/data/images";
import ContentPicker from "@/components/business/ContentPicker";
import { CampaignStatusBlock, HeroPrice, OneTimePrice, PriceTable } from "@/components/business/WebCampaign";
import { businessLocales, businessPaths } from "@/data/business";
import { webCompanyPath, webEstimateAnchor } from "@/data/webCompany";
import { applyHref, webApplyPath, webSalesCopy, webSalesEnNotice, webSalesPath } from "@/data/webSales";
import { pagePaths } from "@/data/site";
import { demoPath, phoneImage, previewImage, templateCopy, templateIds, thumbImage } from "@/data/webTemplates";
import { isLocale, localizedPath, type Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";
import { pageMetadata } from "@/lib/seo";
import DesignCarousel from "@/components/business/DesignCarousel";
import PageToc from "@/components/layout/PageToc";
import { personalToc } from "@/data/pageToc";

type Props = { params: Promise<{ locale: string }> };

// 個人向けのホームページ制作（2026-12-10 の整理で /business/web/ の販売ページの中身をここへ移した。決定は docs/decisions/0013）。
// 並び（2026-12-22 に組み直し。docs/decisions/0024）: 1 約束 → 2 AI への頼み方 → 3 相談 → 4 作っている人 → 5 デザイン → 6 料金と範囲 → 7 公開後の手順 → 8 質問・流れ・申し込み
// - 申込ボタンは最初の画面と最後の 2 か所だけ（デザインのカードには体験版へのリンクだけを置く）
// - 受付状況・いまの価格はデータベースの実数だけ（部品 WebCampaign がページを開いたときに読む）。読み込めないときは数字を出さない
// - 申込フォーム（/business/web/apply/）は日本語だけ。英語のページは概要・3つのデザイン・日本語のページへの案内だけ
// - AI の訴求は「無料の ChatGPT・Claude に変更案を作ってもらい、ご自身が GitHub の画面で反映する」の範囲だけ（docs/web-business/11）
// - 事例は STRAURA 自身のサイトだけ（自社サイトの事例と明記）。お客様の声は 0 件のため出さない
// デザイン: docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md。2026-12-23 から、この LP もサイト全体と同じ「白と深い青」で組む（この LP だけの色はやめた。docs/decisions/0026）
export function generateStaticParams() {
  return businessLocales.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  if (!isLocale(locale)) return {};
  const m = locale === "ja" ? webSalesCopy().meta : webSalesEnNotice().meta;
  return pageMetadata({ locale, path: webSalesPath, title: m.title, description: m.description, availableLocales: businessLocales, image: { url: previewImage("classic").src, width: 960, height: 600, alt: m.title } });
}

export default async function Page({ params }: Props) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  if (locale !== "ja") return <EnglishNotice locale={locale} />;

  const t = webSalesCopy();
  const tpl = templateCopy("ja");
  const apply = localizedPath("ja", webApplyPath);
  const company = localizedPath("ja", webCompanyPath);
  const card = "rounded-card border border-line bg-card px-6 py-6 sm:px-10 sm:py-8";

  return (
    <Container width="wide" className="py-8 lg:py-12">
      <PageToc locale="ja" items={personalToc} />
      <SalesViewTracker product="web" />
      {/*
        2026-12-22 向山さんの依頼で組み直した LP（docs/decisions/0024）。
        読む順：1 約束（することと、手に入るもの・いまの値段）→ 2 ひと目でわかる（もらえる物・いくら・あなたがすること・公開後の直し方）→ 3 AI への頼み方 → 4 相談できる → 5 作っている人 → 6 デザイン → 7 料金と範囲 → 8 公開後の手順 → 9 質問・流れ・申し込み
        使った型（web-design-review の型の辞書）：最初の画面「スタッガー」（見出し → 説明 → 金の線）、スクロール「スタッガー」（カードが少しずつずれて浮かぶ）と「マーカーを引く」（動かさない印）、乗せたとき「画像ズーム」（デザインのカード）
        見た目の一言：「朝の光が入る練習室」＝白い壁に、深い青の文字と細い金の線（docs/decisions/0026）
      */}
      {/* 1 約束：最初の画面で「何をしたら、何が手に入るか」と、いまの価格・申込ボタン（申込ボタン 1 か所目） */}
      <section aria-labelledby="ws-title" className="overflow-hidden rounded-card border border-line bg-paper">
        <div className="grid lg:grid-cols-[1.5fr_1fr]">
          <div className="px-6 py-8 sm:px-10 sm:py-12">
            {/* 空白の位置でだけ改行する（幅320で「個人向／け」と1字だけ残らないように） */}
            <p className="text-[13px] font-semibold tracking-wide text-muted">
              {t.hero.eyebrow.split(" ").map((word, i) => (
                <Fragment key={`${word}-${i}`}>
                  {i > 0 && " "}
                  <span className="inline-block whitespace-nowrap">{word}</span>
                </Fragment>
              ))}
            </p>
            {/* 語の切れ目（titleParts）でだけ改行する。いちばん伝えたい一行なので、本文との差を大きく（スマホ 34px・幅 360 未満は 28px で1区切りを1行に・PC 52px） */}
            <h1 id="ws-title" className="mt-3 text-balance font-brand text-[28px] leading-[1.32] min-[360px]:text-[34px] sm:text-[48px] lg:text-[52px]">
              {t.hero.titleParts.map((part, i) => (
                // 最後の一語だけ深い青。下の金の線は h1 に共通（globals.css。型：下線のドロー）
                <span key={part} className={`inline-block ${i === t.hero.titleParts.length - 1 ? "text-navy" : ""}`}>
                  {part}
                </span>
              ))}
            </h1>
            {/* 行末に1〜2字だけ残らないよう、幅 640 以上では「。」の切れ目でだけ改行する（スマホは幅が狭いので普通の改行） */}
            <p className="mt-5 max-w-2xl text-pretty text-[16px] leading-[1.8] sm:text-[17px]">
              {t.hero.lead.split(/(?<=。)/).map((sentence) => (
                <span key={sentence} className="sm:inline-block">
                  {sentence}
                </span>
              ))}
            </p>
            <h2 className="sr-only">{t.promise.heading}</h2>
            <ul className="mt-6 grid gap-3">
              {t.promise.items.map((p) => (
                <li key={p.when} className="grid gap-0.5 border-t border-line pt-3 sm:grid-cols-[7.5em_1fr] sm:gap-4">
                  <span className="text-[14px] font-bold leading-relaxed text-navy">{p.when}</span>
                  {/* 文節の切れ目（<wbr>）でだけ折り返す。keep-all は Safari でも効くので、iPhone でも 1〜2 字だけの行が出ない */}
                  <span className="text-[17px] font-bold leading-snug [word-break:keep-all] sm:text-[19px]">
                    {p.get.map((part, i) => (
                      <Fragment key={`${p.when}-${i}`}>
                        {part}
                        <wbr />
                      </Fragment>
                    ))}
                    {p.note ? <span className="mt-1 block text-[13px] font-semibold text-muted">{p.note}</span> : null}
                  </span>
                </li>
              ))}
            </ul>
          </div>
          {/* 見出し画像（2026-12-22 向山さんの依頼）。スマホは見出しの上に横長の帯（3:1）、PC は右の列いっぱい。装飾なので alt は空 */}
          {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
          <img
            src={withBasePath(businessHeroImages.personal.src)}
            width={businessHeroImages.personal.width}
            height={businessHeroImages.personal.height}
            alt=""
            decoding="async"
            style={businessHeroImages.personal.focus ? { objectPosition: businessHeroImages.personal.focus } : undefined}
            className="order-first aspect-[3/1] w-full object-cover lg:order-none lg:aspect-auto lg:h-full"
          />
        </div>
        <div className="border-t border-line bg-card px-6 py-5 sm:px-10">
          <ConditionBadges items={t.hero.badges} />
          <HeroPrice applyHref={applyHref(apply, undefined, "sales")} />
        </div>
      </section>

      {/*
        2 ひと目でわかる（2026-12-26 向山さんの依頼：何がもらえる・いくら・自分は何をする・公開後どうなる、が上から順に分かる）
        型：3列カード（STRAURA がすること／かかるお金／あなたがすること）＋ 直し方の比べ表（行ごとに手間と費用。楽な行だけ枠を太く、準備中は点線）
        面の強弱：淡い帯（paper）の上に白い面。数字はデータベースのいまの値段（買い切り）を大きく
      */}
      <section aria-labelledby="ws-overview" className="mt-6 rounded-card bg-paper px-6 py-6 sm:px-10 sm:py-8">
        <LpHeading id="ws-overview">{t.overview.heading}</LpHeading>
        {/* 型：3列カード（帯の面の上に白い面。枠は「かかるお金」だけ太く）。並びは もらえる物 → いくら → あなたがすること。iPad の縦では列が狭すぎるので、幅 1024 から3列 */}
        <div className="mt-5 grid gap-3 lg:grid-cols-3">
          <OverviewColumn title={t.overview.gets.title} items={t.overview.gets.items} />
          <OverviewColumn title={t.overview.cost.title} items={t.overview.cost.items} strong>
            <OneTimePrice />
          </OverviewColumn>
          <OverviewColumn title={t.overview.yours.title} items={t.overview.yours.items} />
        </div>
        <h3 className="mt-7 text-[17px] font-bold text-navy sm:text-[19px]">
          <Phrases text={t.overview.waysHeading} />
        </h3>
        {/* 型：比べ表。スマホと iPad の縦は行ごとのカード、幅 1024 以上で3列の表に見える（中身は同じ dl） */}
        <div className="mt-3 grid gap-2">
          <div aria-hidden="true" className="hidden grid-cols-[13rem_1fr_14rem] gap-4 px-4 text-[12px] font-semibold text-muted lg:grid">
            <span>{t.overview.waysHead.way}</span>
            <span>{t.overview.waysHead.effort}</span>
            <span>{t.overview.waysHead.cost}</span>
          </div>
          {t.overview.ways.map((w) => (
            <dl
              key={w.label}
              className={`grid gap-1 rounded-control bg-card p-4 text-[14px] leading-relaxed lg:grid-cols-[13rem_1fr_14rem] lg:gap-4 ${w.easy ? "border-2 border-navy" : w.soon ? "border border-dashed border-line" : "border border-line"}`}
            >
              <dt className="font-bold text-navy">{w.label}</dt>
              <dd>
                <span className="sr-only">{t.overview.waysHead.effort}：</span>
                <Phrases text={w.effort} />
              </dd>
              <dd className="text-[13px] font-semibold lg:text-[14px]">
                <span className="text-muted lg:sr-only">{t.overview.waysHead.cost}：</span>
                <Phrases text={w.cost} />
              </dd>
            </dl>
          ))}
        </div>
      </section>

      {/* 3 AI への頼み方（架空の例と明示。動きは付けない） */}
      <section aria-labelledby="ws-ai" className={`mt-6 ${card}`}>
        <LpHeading id="ws-ai">{t.aiExamples.heading}</LpHeading>
        <LeadWithImage image={personalLpImages.ask}>{t.aiExamples.lead}</LeadWithImage>
        <ul className="mt-5 grid gap-4 md:grid-cols-2">
          {t.aiExamples.items.filter((ex) => !ex.more).map((ex) => (
            <ChatExample key={ex.user} ex={ex} userLabel={t.aiExamples.userLabel} aiLabel={t.aiExamples.aiLabel} />
          ))}
        </ul>
        {/* 読まなくていい例は畳む（2026-12-25 向山さんの依頼） */}
        <details className="mt-3 rounded-control border border-line bg-paper p-4 [&_summary]:cursor-pointer">
          <summary className="text-[14px] font-bold text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">{t.aiExamples.moreLabel}</summary>
          <ul className="mt-3 grid gap-4 md:grid-cols-2">
            {t.aiExamples.items.filter((ex) => ex.more).map((ex) => (
              <ChatExample key={ex.user} ex={ex} userLabel={t.aiExamples.userLabel} aiLabel={t.aiExamples.aiLabel} />
            ))}
          </ul>
        </details>
        <p className="mt-4 text-[14px] font-semibold leading-relaxed">{t.aiExamples.saveNote}</p>
        <p className="mt-2 text-[12px] leading-relaxed text-muted">{t.aiExamples.note}</p>
      </section>

      {/* 4 相談できる（料金に込みの「アドバイス 1 回」の範囲だけを約束する） */}
      <section aria-labelledby="ws-consult" className="mt-6 rounded-card border border-navy bg-card px-6 py-6 sm:px-10 sm:py-8">
        <LpHeading id="ws-consult">{t.consult.heading}</LpHeading>
        <LeadWithImage image={personalLpImages.consult}>{t.consult.lead}</LeadWithImage>
        <ul className="mt-4 flex flex-wrap gap-2">
          {t.consult.topics.map((topic) => (
            <li key={topic} className="rounded-full border border-line bg-paper px-4 py-2 text-[14px] font-bold text-navy">
              {topic}
            </li>
          ))}
        </ul>
        {/* 型：マーカーを引く（動かさない。約束の範囲を示す一文だけ） */}
        <p className="mt-5 text-[15px] leading-[1.8]">
          <mark className="box-decoration-clone bg-accent/25 px-1 font-bold text-ink">{t.consult.scope}</mark>
        </p>
        <p className="mt-2 text-[14px] leading-relaxed">
          {t.consult.more}{" "}
          <Link href={localizedPath("ja", businessPaths.advisory)} className="font-semibold text-navy underline">
            {t.consult.moreLink}
          </Link>
        </p>
      </section>

      {/* 5 作っている人（STRAURA 自身のサイト。代表名を出してよいのは /business/web/ 以下だけ。0013 #1） */}
      <section aria-labelledby="ws-works" className={`mt-6 ${card}`}>
        <SectionHeading id="ws-works">{t.works.heading}</SectionHeading>
        <p className="mt-3 text-[14px] leading-relaxed">{t.works.lead}</p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          <div data-reveal="" className="rounded-control border border-line bg-paper p-5">
            <h3 className="text-[15px] font-bold">{t.works.siteName}</h3>
            <p className="mt-2 text-[14px] leading-relaxed">{t.works.siteBody}</p>
          </div>
          <div data-reveal="" className="rounded-control border border-line p-5">
            <h3 className="text-[13px] font-semibold text-muted">{t.works.creatorHeading}</h3>
            <p className="mt-1 text-[15px] font-bold">
              {t.works.creatorName}
              <span className="ml-2 text-[13px] font-normal text-muted">{t.works.creatorRole}</span>
            </p>
            <p className="mt-2 text-[14px] leading-relaxed">{t.works.creatorBody}</p>
          </div>
        </div>
      </section>

      {/* 6 3つのデザイン（旧 /business/web/templates/ を統合。体験版の戻り先もここ） */}
      <DesignList
        locale="ja"
        heading={t.designs.heading}
        lead={t.designs.lead}
        arrange={t.designs.arrange}
        demoLabel={t.designs.demo}
        forLabel={tpl.labels.for}
      />

      {/* 7 料金と範囲：買い切りの料金（数字はデータベースの実数だけ）・含まれるもの・載せたい内容の確かめ・含まれないもの */}
      <div className={`mt-6 ${card}`}>
        <section id="pricing" aria-labelledby="ws-pricing" className="scroll-mt-32">
          <LpHeading id="ws-pricing">{t.pricing.heading}</LpHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.pricing.lead}</p>
          <div className="mt-5">
            <CampaignStatusBlock />
          </div>
          <PriceTable />
          <p className="mt-3 text-[12px] leading-relaxed text-muted">{t.pricing.note}</p>
          <p className="mt-4 text-[14px] leading-relaxed">
            {t.pricing.custom}{" "}
            <Link href={company} className="font-semibold text-navy underline">
              {t.pricing.customLink}
            </Link>
          </p>
        </section>

        <section aria-labelledby="ws-includes" className="mt-8">
          <SectionHeading id="ws-includes">{t.includes.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.includes.lead}</p>
          {/* 型：2列のチェックリスト（箱を並べず、線で区切って縦を短く） */}
          <dl className="mt-4 grid gap-x-8 sm:grid-cols-2">
            {t.includes.items.map((it) => (
              <div key={it.title} className="border-t border-line py-3">
                <dt className="flex gap-2 text-[14px] font-bold">
                  <span aria-hidden="true" className="text-navy">
                    ✓
                  </span>
                  {it.title}
                </dt>
                <dd className="mt-0.5 pl-5 text-[13px] leading-relaxed text-muted">{it.body}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section aria-labelledby="ws-contents" className="mt-8">
          <SectionHeading id="ws-contents">{t.contents.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.contents.lead}</p>
          <ContentPicker
            standardHeading={t.contents.standardHeading}
            standard={t.contents.standard}
            extraHeading={t.contents.extraHeading}
            extra={t.contents.extra}
            hint={t.contents.hint}
            allStandard={t.contents.allStandard}
            hasExtra={t.contents.hasExtra}
            extraLink={t.contents.extraLink}
            extraHref={company}
          />
        </section>

        {/* 使うサービス（2026-12-25 向山さんの依頼：明朗に。必ず使う物と、場合により使う物） */}
        <section aria-labelledby="ws-services" className="mt-8">
          <SectionHeading id="ws-services">{t.services.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.services.lead}</p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <div className="rounded-control border border-navy p-4">
              <h3 className="text-[14px] font-bold text-navy">{t.services.requiredHeading}</h3>
              <dl className="mt-2 grid gap-2 text-[14px] leading-relaxed">
                {t.services.required.map((x) => (
                  <div key={x.name}>
                    <dt className="font-bold">{x.name}</dt>
                    <dd className="text-[13px]">{x.body}</dd>
                  </div>
                ))}
              </dl>
            </div>
            <div className="rounded-control border border-line p-4">
              <h3 className="text-[14px] font-bold">{t.services.optionalHeading}</h3>
              <dl className="mt-2 grid gap-2 text-[14px] leading-relaxed">
                {t.services.optional.map((x) => (
                  <div key={x.use}>
                    <dt className="font-bold">
                      {x.use}
                      <span aria-hidden="true" className="mx-1 text-muted">
                        →
                      </span>
                      <span className="sr-only">は</span>
                      {x.name}
                    </dt>
                    <dd className="text-[13px]">{x.body}</dd>
                  </div>
                ))}
              </dl>
            </div>
          </div>
          <p className="mt-3 text-[13px] leading-relaxed">{t.services.note}</p>
        </section>

        {/* 含まれないもの・別途の費用（申込の前に必ず目に入る位置） */}
        <section aria-labelledby="ws-excludes" className="mt-8">
          <SectionHeading id="ws-excludes">{t.excludes.heading}</SectionHeading>
          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div className="rounded-control border border-line p-5">
              <h3 className="text-[14px] font-bold">{t.excludes.notIncludedHeading}</h3>
              <ul className="mt-2 grid gap-1.5 text-[14px] leading-relaxed">
                {t.excludes.notIncluded.map((x) => (
                  <li key={x}>・{x}</li>
                ))}
              </ul>
            </div>
            <div className="rounded-control border border-line p-5">
              <h3 className="text-[14px] font-bold">{t.excludes.costsHeading}</h3>
              <ul className="mt-2 grid gap-1.5 text-[14px] leading-relaxed">
                {t.excludes.costs.map((x) => (
                  <li key={x}>・{x}</li>
                ))}
              </ul>
            </div>
          </div>
        </section>
      </div>

      <div className={`mt-6 ${card}`}>
        {/* 8 公開後の更新のしかた（AI対応の中身）。AI が自動で直すと誤解されないよう、手順と注意を必ず並べる */}
        <section aria-labelledby="ws-update">
          <SectionHeading id="ws-update">{t.update.heading}</SectionHeading>
          <p className="mt-3 text-[14px] leading-relaxed sm:text-[15px]">{t.update.lead}</p>
          {/* 手順は畳む。開いた人だけが読む（2026-12-25 向山さんの依頼） */}
          <div className="mt-4 grid gap-2">
            <details className="rounded-control border border-line bg-paper p-4 [&_summary]:cursor-pointer">
              <summary className="text-[14px] font-bold text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">{t.update.freeLabel}</summary>
              <ol className="mt-3 grid gap-3 text-[14px] leading-relaxed">
                {t.update.steps.map((step, i) => (
                  <li key={step} className="flex gap-3">
                    <span aria-hidden="true" className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-navy text-[12px] font-bold text-navy">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </details>
            <details className="rounded-control border border-line bg-paper p-4 [&_summary]:cursor-pointer">
              <summary className="text-[14px] font-bold text-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">{t.update.paidLabel}</summary>
              <p className="mt-3 text-[14px] leading-relaxed">{t.update.paid}</p>
            </details>
          </div>
          <p className="mt-4 text-[14px] leading-relaxed">{t.update.recovery}</p>
          <ul className="mt-4 grid gap-1.5 rounded-control border border-line bg-paper p-4 text-[13px] leading-relaxed">
            {t.update.caution.map((c) => (
              <li key={c}>・{c}</li>
            ))}
          </ul>
        </section>

        {/* 9 よくある質問 */}
        <section aria-labelledby="ws-faq" className="mt-8">
          <SectionHeading id="ws-faq">{t.faq.heading}</SectionHeading>
          <div className="mt-4 grid gap-2">
            {t.faq.items.map((f) => (
              <details key={f.q} className="rounded-control border border-line bg-paper p-4 [&_summary]:cursor-pointer">
                <summary className="text-[14px] font-bold focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">{f.q}</summary>
                <p className="mt-2 text-[14px] leading-relaxed">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        {/* 9 お申し込み: 流れと申込ボタン（申込ボタン 2 か所目） */}
        <section aria-labelledby="ws-flow" className="mt-8">
          <SectionHeading id="ws-flow">{t.flow.heading}</SectionHeading>
          <ol className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {t.flow.steps.map((s, i) => (
              <li key={s.title} data-reveal="" className="rounded-control border border-line bg-paper p-4">
                <p className="flex items-center gap-2 text-[15px] font-bold">
                  <span aria-hidden="true" className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy text-[13px] text-white">
                    {i + 1}
                  </span>
                  {s.title}
                </p>
                <p className="mt-2 text-[13px] leading-relaxed">{s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="ws-cta" className="mt-8 rounded-control border border-line bg-paper p-5 sm:p-7">
          <h2 id="ws-cta" className="text-[19px] font-bold leading-snug text-navy sm:text-[22px]">
            {t.cta.heading}
          </h2>
          <p className="mt-2 text-[14px] leading-relaxed">{t.cta.body}</p>
          <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-3">
            <Link
              href={applyHref(apply, undefined, "sales")}
              className="tactile inline-flex min-h-12 items-center justify-center gap-1 rounded-button border border-navy bg-navy px-6 py-3 text-[14px] font-semibold text-white hover:bg-navy/90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
            >
              {t.cta.button}
            </Link>
            <Link href={company} className="text-[13px] font-semibold text-navy underline">
              {t.cta.custom}
            </Link>
          </div>
        </section>

        <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
          <Link href={localizedPath("ja", pagePaths.webTerms)} className="text-navy underline">
            {t.legal.terms}
          </Link>
          <Link href={localizedPath("ja", pagePaths.commerce)} className="text-navy underline">
            {t.legal.commerce}
          </Link>
        </p>
      </div>
    </Container>
  );
}

/**
 * 区画の説明文と挿絵（2026-12-23 Muse の画像）。スマホは説明文の上に横長の帯（3:1）、
 * md 以上は説明文の右に小さく置く。スクロールを長くしないため、帯は低く保つ。
 */
function LeadWithImage({ image, children }: { image: SiteImage & { alt: string }; children: ReactNode }) {
  return (
    <div className="mt-3 grid gap-4 md:grid-cols-[minmax(0,1fr)_16rem] md:items-center">
      <p className="max-w-3xl text-[15px] leading-[1.8] sm:text-[16px]">{children}</p>
      {/* eslint-disable-next-line @next/next/no-img-element -- 静的書き出しのため next/image の最適化は使えない */}
      <img
        src={withBasePath(image.src)}
        width={image.width}
        height={image.height}
        alt={image.alt}
        loading="lazy"
        decoding="async"
        style={image.focus ? { objectPosition: image.focus } : undefined}
        className="order-first aspect-[3/1] w-full rounded-control object-cover md:order-none md:aspect-[3/2]"
      />
    </div>
  );
}

/** 「、」「。」のあとと「（」の前でだけ折り返す（「押／す」のような1字だけの行や、「お／知らせ」のような言葉の途中の折れを出さない） */
function Phrases({ text }: { text: string }) {
  return (
    <>
      {text.split(/(?<=[、。])|(?=（)/).map((part) => (
        <span key={part} className="inline-block">
          {part}
        </span>
      ))}
    </>
  );
}

/** ひと目でわかる区画の1列（白い面に見出しと短い行。strong は「かかるお金」だけ：太い枠で目を止める） */
function OverviewColumn({ title, items, strong, children }: { title: string; items: readonly string[]; strong?: boolean; children?: ReactNode }) {
  return (
    <div className={`rounded-control bg-card p-5 ${strong ? "border-2 border-navy" : ""}`}>
      <h3 className="text-[16px] font-bold text-navy">{title}</h3>
      {children && <div className="mt-3">{children}</div>}
      <ul className={`mt-3 leading-relaxed ${children ? "text-[13px]" : "text-[14px]"}`}>
        {items.map((x) => (
          <li key={x} className="border-t border-line py-2">
            <Phrases text={x} />
          </li>
        ))}
      </ul>
    </div>
  );
}

// この LP の大きな見出し（区画の主役。本文との差を大きく：スマホ 22px・PC 30px）。「、」のあとでだけ折り返す
function LpHeading({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={id} data-reveal="" className="heading-rule text-[22px] font-bold leading-snug text-navy sm:text-[30px]">
      {children.split(/(?<=、)/).map((part) => (
        <span key={part} className="inline-block">
          {part}
        </span>
      ))}
    </h2>
  );
}

// 3つのデザインを横にめくって選ぶ所（日英で共通。components/business/DesignCarousel）。申込ボタンは最初の画面と最後の 2 か所だけにするため、ここには体験版へのリンクだけを置く
// 体験版は、そのデザインで作った対象別の見本サイト（/sample-site/<名前>/。data/webTemplates.ts の sampleSiteOf）
function DesignList({ locale, heading, lead, arrange, demoLabel, forLabel }: { locale: Locale; heading: string; lead: string; arrange?: string; demoLabel: string; forLabel: string }) {
  const tpl = templateCopy(locale);
  return (
    <section id="designs" aria-labelledby="ws-designs" className="mt-8 scroll-mt-32">
      <SectionHeading id="ws-designs">{heading}</SectionHeading>
      <p className="mt-3 max-w-3xl text-[14px] leading-relaxed sm:text-[15px]">{lead}</p>
      <DesignCarousel
        labels={{ ...tpl.carousel, demo: demoLabel, suits: forLabel }}
        slides={templateIds.map((id) => {
          const c = tpl.templates[id];
          const image = (img: { src: string; width: number; height: number }) => ({ ...img, src: withBasePath(img.src) });
          return {
            id,
            name: c.name,
            kind: c.kind,
            tagline: c.tagline,
            suits: c.for,
            href: withBasePath(demoPath(id)),
            alt: c.previewAlt,
            desktop: image(previewImage(id)),
            phone: image(phoneImage(id)),
            thumb: image(thumbImage(id)),
          };
        })}
      />
      {arrange ? <p className="mt-4 max-w-3xl rounded-control border border-line bg-card p-4 text-[14px] leading-relaxed">{arrange}</p> : null}
    </section>
  );
}

/** AI への頼み方の例（架空）。1 つの吹き出しの組 */
function ChatExample({ ex, userLabel, aiLabel }: { ex: { user: string; ai: string; via?: string }; userLabel: string; aiLabel: string }) {
  return (
    <li data-reveal="" className="grid gap-2 rounded-control border border-line bg-paper p-4 text-[14px] leading-relaxed">
      <p className="ml-auto max-w-[90%] rounded-control bg-navy px-3 py-2 text-white">
        <span className="sr-only">{userLabel}: </span>
        {ex.user}
      </p>
      <p className="max-w-[90%] rounded-control border border-line bg-card px-3 py-2">
        <span className="block text-[12px] font-semibold text-muted">{ex.via ?? aiLabel}</span>
        {ex.ai}
      </p>
    </li>
  );
}

// 英語のページ: 申込フォームは日本語だけ（0013 #6）。概要・3つのデザイン（体験版の戻り先）・日本語のページと企業向けの見積もりへの案内だけ
function EnglishNotice({ locale }: { locale: Locale }) {
  const t = webSalesEnNotice();
  const tpl = templateCopy(locale);
  return (
    <Container width="wide" className="py-8 lg:py-12">
      <section aria-labelledby="ws-en-title" className="rounded-card border border-line bg-card px-6 py-10 sm:px-10">
        <h1 id="ws-en-title" className="font-brand text-[30px] leading-tight text-navy sm:text-[40px]">
          {t.title}
        </h1>
        <p className="mt-4 max-w-2xl text-[15px] leading-relaxed">{t.lead}</p>
        <div className="mt-4 grid max-w-2xl gap-2 text-[14px] leading-relaxed">
          {t.body.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
          <ButtonLink href={localizedPath("ja", webSalesPath)}>{t.japanese}</ButtonLink>
          <Link href={`${localizedPath(locale, webCompanyPath)}#${webEstimateAnchor}`} className="text-[13px] text-navy underline">
            {t.consult}
          </Link>
        </div>
      </section>
      <DesignList locale={locale} heading={t.designsHeading} lead={t.designsLead} demoLabel={t.demo} forLabel={tpl.labels.for} />
      <p className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-[13px]">
        <Link href={localizedPath(locale, pagePaths.webTerms)} className="text-navy underline">
          {t.terms}
        </Link>
        <Link href={localizedPath(locale, pagePaths.commerce)} className="text-navy underline">
          {t.commerce}
        </Link>
      </p>
    </Container>
  );
}
