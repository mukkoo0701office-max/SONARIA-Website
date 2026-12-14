// Web・AI 顧問の販売ページ（LP）・広告の案内ページ・利用規約の文言の検査（2026-12-13 claude-hub Issue #177）
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { advisoryLpCopy, advisoryLpPath, advisoryOfferCopy, adsLpCopy, adsLpPath } from "../src/data/webAdvisory.ts";
import { advisoryTermsCopy, advisoryTermsPagePath, advisoryTermsPrices, advisoryTermsTitleParts } from "../src/data/advisoryTerms.ts";
import { supportTermsCopy } from "../src/data/supportTerms.ts";
import { adTermsCopy, adTermsPath } from "../src/data/adTerms.ts";
import { ja } from "../src/data/dictionaries/ja.ts";
import { advisoryApplyPath, advisoryTermsPath } from "../src/data/advisory.ts";
import { businessPaths } from "../src/data/business.ts";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
const keys = (o) => (o && typeof o === "object" ? Object.keys(o).sort().map((k) => [k, keys(o[k])]) : typeof o);
const lpJa = JSON.stringify(advisoryLpCopy("ja"));
const terms = JSON.stringify(advisoryTermsCopy);
const adsJa = JSON.stringify(adsLpCopy("ja"));
const adTerms = JSON.stringify(adTermsCopy);

test("パス: 販売ページ・広告の案内は businessPaths に入り（sitemap・hreflang）、規約は申込フォームのリンク先と同じ", () => {
  assert.equal(advisoryLpPath, businessPaths.advisory);
  assert.equal(adsLpPath, businessPaths.ads);
  assert.equal(advisoryTermsPath, "/ja/legal/advisory/");
  assert.equal(`/ja${advisoryTermsPagePath}`, advisoryTermsPath);
  // 言語の切り替えで、無い言語の規約・あるのに「無い」とされた販売ページへのリンクを作らない
  const avail = read("../src/lib/localeAvailability.ts");
  assert.match(avail, /add\(advisoryTermsPagePath, \["ja"\]\)/);
  assert.ok(!/add\("\/business\/web\/advisory\/", \[\]\)/.test(avail));
  assert.equal(advisoryApplyPath, "/business/web/advisory/apply/");
  assert.match(read("../src/app/[locale]/legal/advisory/page.tsx"), /return \[\{ locale: "ja" \}\];/);
});

test("日英は同じ構造", () => {
  assert.deepEqual(keys(advisoryLpCopy("ja")), keys(advisoryLpCopy("en")));
  assert.deepEqual(keys(adsLpCopy("ja")), keys(adsLpCopy("en")));
  assert.deepEqual(keys(advisoryOfferCopy("ja")), keys(advisoryOfferCopy("en")));
});

test("料金の数字を販売ページに書かない（正本はデータベースの advisory_offer()）", () => {
  const all = JSON.stringify([advisoryLpCopy("ja"), advisoryLpCopy("en"), adsLpCopy("ja"), adsLpCopy("en")]);
  assert.ok(!/\d{1,3},\d{3}\s*円|¥\s?\d|22,?000|19,?800|17,?600|118,?800|211,?200|1,?100\s*円|3,?300|5,?500/.test(all), "文言に料金の数字がある");
});

test("利用規約の料金は、データベースの移行の価格・最低月数と同じ（#231: 規約に金額と最低支払総額を書く）", () => {
  const mig = read("../../supabase/migrations/20261213000030_advisory_prices.sql");
  const p = advisoryTermsPrices;
  assert.match(mig, new RegExp(`'monthly', 1, ${p.monthly},`));
  assert.match(mig, new RegExp(`'semiannual', 6, ${p.semiannual},`));
  assert.match(mig, new RegExp(`'annual', 12, ${p.annual},`));
  assert.match(mig, new RegExp(`set min_months = ${p.minMonths}`));
  const y = (n) => `${n.toLocaleString("ja-JP")}円`;
  for (const s of [`1か月${y(p.monthly)}`, `最初の契約期間は${p.minMonths}か月`, `最低支払総額は${y(p.monthly * p.minMonths)}`, y(p.semiannual), y(p.annual), `1か月あたり${y(p.semiannual / 6)}`, `1か月あたり${y(p.annual / 12)}`]) {
    assert.ok(terms.includes(s), `利用規約に「${s}」が無い`);
  }
  // 規約に出る金額は、この5つだけ（ほかの数字を作らない）
  const amounts = new Set((terms.match(/\d{1,3}(,\d{3})+円/g) ?? []));
  assert.deepEqual([...amounts].sort(), [p.monthly, p.monthly * p.minMonths, p.semiannual, p.semiannual / 6, p.annual, p.annual / 12].map(y).sort());
});

test("販売ページと利用規約で、回数・時間・しないことが同じ", () => {
  for (const s of ["60分", "45分", "月4回まで", "作業4時間まで", "3か月に1つ", "次の営業日まで", "月1枚の報告", "AI 用の取扱説明書"]) {
    assert.ok(lpJa.includes(s), `販売ページに「${s}」が無い`);
    assert.ok(terms.includes(s), `利用規約に「${s}」が無い`);
  }
  for (const s of ["独自のシステムの開発", "毎回の更新の代行", "法律・税金についての助言", "24時間の対応"]) {
    assert.ok(advisoryLpCopy("ja").excludes.items.some((x) => x.startsWith(s)), `販売ページの「含まれないこと」に「${s}」が無い`);
    assert.ok(terms.includes(s), `利用規約に「${s}」が無い`);
  }
  // AI の利用料はお客様の負担（無料で使えると誤解させない）
  assert.match(lpJa, /AI（Claude など）の利用料は、お客様のご負担/);
  assert.match(terms, /AI（Claude など）の利用料は、顧問の料金に含まず、お客様のご負担/);
});

test("返金なし（#231 の決定）を規約・販売ページ・申込・特商法に同じ言い方で書き、規約と特商法に「準備中」を残さない", () => {
  const commerce = JSON.stringify(ja.contentPages.commerce);
  for (const [name, text] of [["規約", terms], ["更新サポートの規約", JSON.stringify(supportTermsCopy)], ["特商法", commerce]]) {
    assert.ok(!/準備中/.test(text), `${name}に「準備中」が残っている`);
  }
  assert.match(advisoryLpCopy("ja").pricing.refund, /お客様のご都合で解約した場合、お支払いいただいた料金は返金しません/);
  assert.match(terms, /お客様のご都合で解約した場合も返金しません/);
  assert.match(commerce, /お客様のご都合による解約では、お支払いいただいた料金は返金しません/);
  // 法令上の権利を制限しない・STRAURA の都合と誤請求は返金する
  assert.match(terms, /法令でお客様に認められた/);
  assert.match(terms, /STRAURA の都合で契約を終わらせ/);
  // 解約の申し出の期限・サービスが終わる日・請求が止まることを分けて書く
  assert.match(terms, /次の請求日の前日（日本時間）までに/);
  assert.match(terms, /今の期間の最後の日まで顧問をご利用いただけ、その日で終わります。次の請求はありません。/);
  // 契約の相手は個人（屋号）。法人格を名乗らない
  assert.match(advisoryTermsCopy.lead, /^この規約は、向山有輝（屋号：STRAURA。以下「STRAURA」）/);
  assert.match(commerce, /向山有輝（屋号：STRAURA）/);
  // 責任の範囲: 一律の免責と賠償の上限を書かない（#202）
  assert.ok(!/上限とします/.test(terms + JSON.stringify(supportTermsCopy)));
  // 広告は固定の月額。上限は最低保証ではない（2026-12-14 決定 0019 で広告枠の規約は /legal/ads/ に分けた）
  assert.match(adTerms, /固定の月額/);
  assert.match(adTerms, /最低の表示回数を保証するものではありません/);
  assert.match(adsJa, /最低の表示回数を保証するものではありません/);
  // 顧問の規約には、もう広告枠の条件を書かない（別の契約であることだけ）
  assert.ok(!/3分の1まで|表示回数|掲載の基準/.test(terms), "顧問の規約に広告枠の条件が残っている");
  assert.match(advisoryTermsCopy.lead, /楽譜ページの広告枠は、顧問とは別の契約/);
  assert.deepEqual(advisoryTermsCopy.sections.map((x) => Number(x.heading.split(".")[0])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.match(advisoryTermsCopy.footnote ?? "", /2026年12月14日/);
  assert.equal(adsLpCopy("ja").local.label, "準備中");
  assert.ok(!/円|申し込み|お申し込み/.test(JSON.stringify(adsLpCopy("ja").local)), "地域の広告枠に料金・申込の案内がある");
  assert.match(adsLpCopy("ja").local.body.join(""), /講師の方から広告料や掲載料をいただくことはありません/);
  assert.match(advisoryTermsCopy.footnote ?? "", /専門家の確認は経ていません/);
});

test("料金が未設定のときは「準備中」だけを出し、申込のボタンは受付中のときだけ", () => {
  const src = read("../src/components/advisory/AdvisoryOffer.tsx");
  const preparing = src.indexOf("offer.plans.length !== 3) return");
  const button = src.indexOf("<ButtonLink");
  assert.ok(preparing > 0 && button > preparing, "料金が3つそろわないときに先に返していない");
  assert.match(src, /\{offer\.accepting \? \(\s*<div[^>]*>\s*<ButtonLink href=\{localizedPath\("ja", advisoryApplyPath\)\}/);
  assert.equal((src.match(/<ButtonLink/g) ?? []).length, 1);
  assert.match(advisoryOfferCopy("ja").preparing, /料金は準備中です/);
  // 販売ページは料金の部品を通してだけ申込へ移る（ページに申込の直リンクを書かない）
  const lp = read("../src/app/[locale]/business/web/advisory/page.tsx");
  assert.ok(!/advisoryApplyPath|\/apply/.test(lp), "販売ページに申込への直リンクがある");
  assert.match(lp, /<AdvisoryOffer /);
});

test("広告の案内: 顧問とは別のサービスで、広告枠だけで申し込めると書く。申込のボタンは受付中のときだけ（決定 0019）", () => {
  const page = read("../src/app/[locale]/business/web/ads/page.tsx");
  // 決済の直リンク・フォームはページに置かない。申込へは AdsApplyLink を通してだけ移る
  assert.ok(!/checkout|stripe\.com|<form|\/apply\//i.test(page), "広告の案内ページに決済・申込の直リンクがある");
  assert.match(page, /<AdsApplyLink locale=\{locale\} \/>/);
  assert.match(page, /href=\{adTermsPath\}/);
  assert.ok(!/advisoryTermsPath|advisoryLpPath/.test(page), "広告の案内が顧問の規約・顧問のページへ案内している");
  assert.equal(adTermsPath, "/ja/legal/ads/");
  for (const l of ["ja", "en"]) {
    const all = JSON.stringify(adsLpCopy(l));
    assert.ok(!/オプション|ご契約の方だけ|option|advisory clients/i.test(all), `${l}: 顧問のオプションの言い方が残っている`);
  }
  assert.match(adsLpCopy("ja").score.lead, /Web・AI 顧問とは別のサービス/);
  assert.match(adsLpCopy("ja").score.lead, /広告枠だけでお申し込みいただけます/);
  assert.deepEqual(adsLpCopy("ja").score.how.map((x) => x.split("：")[0]), ["申込とお支払い", "内容の確認", "掲載"]);
  assert.equal(adsLpCopy("ja").apply.label, "申し込む");
  assert.match(adsLpCopy("ja").apply.preparing, /準備中/);
  assert.match(adsJa, /3分の1まで/);
  assert.match(adTerms, /3分の1まで/);
  assert.match(adTerms, /講師個人のレッスンの宣伝/);
  // 申込のボタンは受付中のときだけ。止まっている・読めないときは「準備中」
  const link = read("../src/components/advisory/AdsApplyLink.tsx");
  const prep = link.indexOf("!offer.accepting) return");
  assert.ok(prep > 0 && link.indexOf("<ButtonLink") > prep, "受付中でないときに先に返していない");
  assert.equal((link.match(/<ButtonLink/g) ?? []).length, 1);
  assert.match(link, /localizedPath\("ja", adApplyPath\)/);
  // 顧問の販売ページのよくある質問も、広告枠は別のサービスと書く
  assert.match(lpJa, /広告枠だけでお申し込みいただけます/);
});

test("表記: お客様にそろえ、法人格・根拠のない言い過ぎを書かない", () => {
  const all = JSON.stringify([advisoryLpCopy("ja"), adsLpCopy("ja"), advisoryTermsCopy, adTermsCopy]);
  assert.ok(!/お客さま/.test(all));
  assert.ok(!/株式会社|合同会社|Inc\.|Ltd\.|LLC/.test(JSON.stringify([advisoryLpCopy("ja"), advisoryLpCopy("en"), adsLpCopy("ja"), adsLpCopy("en"), advisoryTermsCopy, adTermsCopy])));
  // 「日本一」「必ず上達」は掲載基準の禁止例として規約にだけ出る
  assert.ok(!/業界最安|誰でも簡単|日本一|必ず|お客様の声|導入実績/.test(JSON.stringify([advisoryLpCopy("ja"), adsLpCopy("ja")])));
});

test("見出しの区切り: つなげると題名と同じ・英語の区切りに空白を含めない・最低期間を言い切らない", () => {
  assert.equal(advisoryTermsTitleParts.join(""), advisoryTermsCopy.title);
  for (const parts of [advisoryLpCopy("en").hero.titleParts, adsLpCopy("en").hero.titleParts]) {
    for (const p of parts) assert.equal(p, p.trim(), `区切りの端に空白がある: 「${p}」`);
  }
  assert.ok(!/1,000回あたりの単価/.test(adsJa + terms + adTerms), "広告を表示回数の従量課金のように書いている");
});
