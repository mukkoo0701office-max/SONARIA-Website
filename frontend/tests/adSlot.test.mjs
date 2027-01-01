// 楽譜ページの広告枠（広告枠だけの申込。2026-12-14 決定 docs/decisions/0019）の画面と文の検査
// - 申込ページ・規約・決済画面の要点（supabase/functions/_shared/advisory.ts の checkoutTermsMessage の "ad"）が食い違わない
// - 料金の数字を文に書かない（正本はデータベースの ad_prices。値は claude-hub #50）
// - 管理画面のデモ（審査・不合格・月の終わりで止める・料金と受付）がデータベースの関数と同じ動きをする
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { adApplyCopy, adApplyPath, adBodyMax, adTitleMax } from "../src/data/adApply.ts";
import { adTermsCopy, adTermsPagePath, adTermsPath, adTermsTitleParts } from "../src/data/adTerms.ts";
import { adsLpCopy } from "../src/data/webAdvisory.ts";
import { isAdLinkUrl, parseAdOffer } from "../src/lib/adSlot.ts";
import { salesStepMissing } from "../src/lib/salesFunnel.ts";
import { AD_CATEGORIES, checkoutTermsMessage, isAdLink } from "../../supabase/functions/_shared/advisory.ts";
import { adCategoryDefs } from "../src/data/scores/categories.ts";
import { createDemoAdvisory } from "../src/admin/demo/demoAdvisory.ts";
import { ja } from "../src/data/dictionaries/ja.ts";
import { en } from "../src/data/dictionaries/en.ts";
import { de } from "../src/data/dictionaries/de.ts";
import { fr } from "../src/data/dictionaries/fr.ts";
import { es } from "../src/data/dictionaries/es.ts";
import { it as itDict } from "../src/data/dictionaries/it.ts";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
const terms = JSON.stringify(adTermsCopy);
const apply = JSON.stringify(adApplyCopy);
const termsUrl = `https://straura.jp${adTermsPath}`;
const msg = checkoutTermsMessage({ service: "ad", amount: 1000, months: 1, termsUrl });

test("パス: 申込ページは決済の戻り先と同じ・規約は決済画面の要点のリンク先と同じ・どちらも日本語だけで検索に出さない", () => {
  assert.equal(adApplyPath, "/business/web/ads/apply/");
  assert.match(read("../../supabase/functions/advisory/index.ts"), /ad: "business\/web\/ads\/apply\/"/);
  assert.equal(`/ja${adTermsPagePath}`, adTermsPath);
  assert.match(read("../../supabase/functions/_shared/advisoryStripe.ts"), /i\.service === "ad" \? "ads"/);
  const avail = read("../src/lib/localeAvailability.ts");
  assert.match(avail, /add\(adApplyPath, \["ja"\]\)/);
  assert.match(avail, /add\(adTermsPagePath, \["ja"\]\)/);
  const page = read("../src/app/[locale]/business/web/ads/apply/page.tsx");
  assert.match(page, /return \[\{ locale: "ja" \}\];/);
  assert.match(page, /robots: \{ index: false/);
  assert.match(read("../src/app/[locale]/legal/ads/page.tsx"), /return \[\{ locale: "ja" \}\];/);
  assert.equal(adTermsTitleParts.join(""), adTermsCopy.title);
});

test("料金の数字を文に書かない（正本はデータベースの ad_offer()）", () => {
  const all = JSON.stringify([adApplyCopy, adTermsCopy, adsLpCopy("ja"), adsLpCopy("en")]);
  assert.ok(!/\d{1,3},\d{3}\s*円|¥\s?\d|\d+\s*円/.test(all), "文に料金の数字がある");
});

test("申込ページの料金: 月額と上限がそろわない・形が違うときは受け付けず、数字を出さない", () => {
  const ok = parseAdOffer({ accepting: true, reason: null, amount: 5500, monthlyCap: 10000, full: ["violin-solo"], portalUrl: "https://billing.stripe.com/p/login/x" });
  assert.deepEqual(ok, { accepting: true, amount: 5500, monthlyCap: 10000, full: ["violin-solo"], portalUrl: "https://billing.stripe.com/p/login/x", lastMonth: null, lastMonthServed: {} });
  // 料金が無い（移行では行を入れない）: 受け付けず、数字も出さない
  assert.deepEqual(parseAdOffer({ accepting: false, reason: "prices_not_set", amount: null, monthlyCap: null, full: [], portalUrl: null }), {
    accepting: false, amount: null, monthlyCap: null, full: [], portalUrl: null, lastMonth: null, lastMonthServed: {},
  });
  // 分野ごとの前の月の表示回数: 形の正しい月と分野と整数だけを通す（作った数字を出さない）
  const lm = parseAdOffer({ accepting: true, amount: 5500, monthlyCap: 10000, full: [], lastMonth: "2026-11", lastMonthServed: { cello: 4321, "<b>": 5, "violin-solo": -1, "piano-chamber": 1.5, "string-trio": 0 } });
  assert.equal(lm?.lastMonth, "2026-11");
  assert.deepEqual(lm?.lastMonthServed, { cello: 4321, "string-trio": 0 });
  assert.equal(parseAdOffer({ accepting: true, amount: 5500, monthlyCap: 10000, full: [], lastMonth: "2026-13", lastMonthServed: { cello: 1 } })?.lastMonth, null);
  assert.deepEqual(parseAdOffer({ accepting: true, amount: 5500, monthlyCap: 10000, full: [], lastMonth: "2026-13", lastMonthServed: { cello: 1 } })?.lastMonthServed, {});
  // 受付中でも上限が欠けていれば受け付けない
  assert.equal(parseAdOffer({ accepting: true, amount: 5500, monthlyCap: null, full: [] })?.accepting, false);
  assert.equal(parseAdOffer({ accepting: true, amount: "5500", monthlyCap: 10000, full: [] }), null);
  assert.equal(parseAdOffer({ accepting: true, amount: 5500, monthlyCap: 10000, full: "x" }), null);
  assert.equal(parseAdOffer(null), null);
  // ポータルの入口は Stripe のものだけ。分野の名前は形の正しいものだけ
  const odd = parseAdOffer({ accepting: true, amount: 5500, monthlyCap: 10000, full: ["ok-1", "<b>"], portalUrl: "https://evil.example/" });
  assert.equal(odd?.portalUrl, null);
  assert.deepEqual(odd?.full, ["ok-1"]);
});

test("リンク先の検査は、サーバー（validateApply の isAdLink）と同じ結果", () => {
  for (const v of ["https://example.com/", "https://example.com/a?b=c", "http://example.com/", "https://localhost/", "https://a b.com/", "https://user:pw@example.com/", 'https://example.com/"x', "javascript:alert(1)", `https://example.com/${"a".repeat(600)}`]) {
    assert.equal(isAdLinkUrl(v), isAdLink(v), v);
  }
  // 文字数の上限はデータベースの check と同じ
  assert.equal(adTitleMax, 60);
  assert.equal(adBodyMax, 140);
  assert.match(read("../../supabase/migrations/20261214000037_ad_standalone.sql"), /draft_title text check \(draft_title is null or char_length\(draft_title\) between 1 and 60\)/);
  assert.match(read("../../supabase/migrations/20261214000037_ad_standalone.sql"), /draft_body text check \(draft_body is null or char_length\(draft_body\) between 1 and 140\)/);
});

test("決済画面の要点と規約・申込ページが食い違わない（申込と同時に支払い・確認のあとに掲載・不合格は返金・月の終わりで止める）", () => {
  assert.ok(msg.length <= 1200, "Stripe の上限を超えている");
  assert.ok(msg.includes(termsUrl));
  // 料金の形: 固定の月額・上限は最低保証ではない
  for (const s of ["固定の月額", "最低の表示回数を保証するものではありません"]) {
    assert.ok(msg.includes(s), `要点: ${s}`);
    assert.ok(terms.includes(s), `規約: ${s}`);
    assert.ok(apply.includes(s), `申込ページ: ${s}`);
  }
  // 毎月同じ日に自動で請求
  assert.match(msg, /毎月同じ日に/);
  assert.match(terms, /1か月ごとに自動で更新し、同じ日/);
  assert.match(apply, /毎月、同じ日に/);
  // 支払いのあとに STRAURA が確かめ、問題がなければ掲載
  assert.match(msg, /お支払いのあと、STRAURA が広告の中身を確かめ、お支払いから3営業日以内に結果をメールでお知らせします。問題がなければ掲載を始め/);
  assert.match(terms, /お支払いのあと、STRAURA が広告の内容とリンク先を「2\. 掲載の基準」に照らして確かめ、お支払いから3営業日以内に結果をメールでお知らせします/);
  assert.match(terms, /問題がなければ掲載を始め/);
  // 不合格のとき: 止めて返金（返す額は [要決定]。要点と同じ「お支払いいただいた料金をお返しします」で書く）
  const refundOnReject = "お支払いいただいた料金をお返しします";
  assert.match(msg, /掲載できないと判断したときは契約を止め、お支払いいただいた料金をお返しします/);
  assert.match(terms, /掲載できないと判断したときは、理由をメールでお知らせし、契約を止めます。このときは、お支払いいただいた料金をお返しします。/);
  assert.ok(apply.includes(refundOnReject));
  // やめ方: 次の請求日の前日までに、ポータルか問い合わせ。今の期間の最後の日で止める
  for (const s of ["次の請求日の前日", "お支払いの管理画面（Stripe）", "お問い合わせ", "期間の最後の日"]) {
    assert.ok(msg.includes(s), `要点: ${s}`);
    assert.ok(terms.includes(s), `規約: ${s}`);
    assert.ok(apply.includes(s), `申込ページ: ${s}`);
  }
  // 自己都合は返さない。STRAURA の都合で出せなかった日・誤った請求は除く
  const noRefund = "お客様のご都合でやめた場合、お支払いいただいた料金は返金しません";
  assert.ok(msg.includes(noRefund));
  assert.ok(terms.includes(noRefund));
  assert.ok(apply.includes(noRefund));
  assert.match(msg, /STRAURA の都合で広告を出せなかった日や、誤った請求の分を除きます/);
  assert.match(terms, /STRAURA の都合（サイトの障害など）で、広告を丸1日以上出せなかったときは、出せなかった日数の分を日割りで返金します/);
  assert.match(terms, /誤った請求をしたときは、確かめたうえで多くいただいた分を返金します/);
  assert.match(terms, /最低の契約期間はありません/);
  // 法令上の権利を制限しない・個人（屋号）が相手・専門家の確認は経ていない
  assert.match(terms, /法令でお客様に認められた/);
  assert.match(adTermsCopy.lead, /^この規約は、向山有輝（屋号：STRAURA。以下「STRAURA」）/);
  assert.match(adTermsCopy.footnote ?? "", /専門家の確認は経ていません/);
  assert.ok(!/上限とします/.test(terms));
});

test("規約: 顧問の前提を書かない・番号と参照がそろう・表示回数の数え方は今の文のまま", () => {
  assert.ok(!/顧問をご契約の方だけ|顧問が終わったら|顧問の契約が終わったとき|顧問のお支払い|オプション/.test(terms), "顧問の前提が残っている");
  assert.match(terms, /ほかのサービスの契約が終わっても広告枠は続きます/);
  const heads = adTermsCopy.sections.map((s) => s.heading);
  assert.deepEqual(heads.map((h) => Number(h.split(".")[0])), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  for (const ref of terms.match(/「\d+\. [^」]+」/g) ?? []) {
    const name = ref.slice(1, -1);
    assert.ok(heads.some((h) => h === name || h.startsWith(`${name}（`)), `参照先の見出しが無い: ${ref}`);
  }
  const count = adTermsCopy.sections.find((s) => s.heading.startsWith("6."));
  assert.equal(count?.heading, "6. 表示回数とクリック数の数え方");
  assert.equal(count?.items?.length, 5);
  assert.match(count?.items?.[3] ?? "", /^機械による閲覧を取り除く処理はしていません/);
  // 画像はフォームで受けない
  assert.match(terms, /画像は、確認の結果のご連絡のあとにメールでお送りください。掲載は画像を待たずに始まり/);
});

test("申込フォーム: 画像を受けない・受付中で料金があるときだけ欄を出す・満枠の分野は選べない・計測する", () => {
  const src = read("../src/components/forms/AdApplyForm.tsx");
  assert.ok(!/type="file"/.test(src), "画像の欄がある");
  assert.match(apply, /画像は、このフォームではお受けしません/);
  assert.match(src, /\{loaded && loaded\.accepting && amount !== null && cap !== null && \(\s*<form/);
  assert.match(src, /disabled=\{full\.has\(c\.id\)\}/);
  assert.match(src, /trackSales\("form", "ads"\)/);
  assert.match(src, /trackSalesThenGo\("ads", r\.url\)/);
  assert.match(src, /\^SA-/);
  assert.deepEqual(salesStepMissing.ads, []);
  // 分野は楽譜ライブラリの 11 分野。サーバー（AD_CATEGORIES）と同じ一覧
  assert.match(read("../src/app/[locale]/business/web/ads/apply/page.tsx"), /adCategoryDefs\.map\(\(c\) => \(\{ id: c\.id, name: c\.name\.ja \}\)\)/);
  assert.deepEqual(adCategoryDefs.map((c) => c.id), [...AD_CATEGORIES]);
  // 作品ページの広告の分野も、広告の分野でないカテゴリ（noAds。docs/decisions/0043）を飛ばす
  assert.match(read("../src/app/[locale]/scores/[workId]/page.tsx"), /category=\{workCategories\.find\(\(cat\) => !cat\.noAds\)\?\.id \?\? null\}/);
});

test("特定商取引法の表示とプライバシーポリシー: 6 言語で広告枠を顧問から切り離し、改定日を足した", () => {
  const commerceJa = JSON.stringify(ja.contentPages.commerce);
  assert.ok(!/顧問の契約が終わると、その時点で広告枠も終わり|広告枠だけをやめるときは、お問い合わせページから|お申し込みの前に個別にお知らせ/.test(commerceJa));
  assert.match(commerceJa, /月額と上限は、申込ページに表示し/);
  assert.match(commerceJa, /広告枠は、お申し込みのときに最初の1か月分をお支払いいただきます/);
  assert.match(commerceJa, /STRAURA が広告の内容を確かめ、お支払いから3営業日以内に結果をメールでお知らせします。問題がなければ掲載を始めます/);
  assert.match(commerceJa, /「楽譜ページの広告枠の利用規約」/);
  const privacyJa = JSON.stringify(ja.contentPages.privacy);
  assert.match(privacyJa, /楽譜ページの広告枠のお申し込みで入力された情報（事業者名、ご担当者のお名前、メールアドレス、広告の見出し・本文・リンク先）/);
  assert.match(privacyJa, /広告の確認と掲載/);
  const dates = { ja: "2026年12月14日", en: "14 December 2026", de: "14. Dezember 2026", fr: "14 décembre 2026", es: "14 de diciembre de 2026", it: "14 dicembre 2026" };
  for (const [loc, d] of Object.entries({ ja, en, de, fr, es, it: itDict })) {
    assert.ok((d.contentPages.commerce.footnote ?? "").includes(dates[loc]), `${loc}: 特商法の改定日`);
    assert.ok((d.contentPages.privacy.footnote ?? "").includes(dates[loc]), `${loc}: プライバシーポリシーの改定日`);
    // 解約の節の項目数はどの言語も同じ（日本語と同じ構造）
    const cancel = (x) => x.contentPages.commerce.sections.find((s) => s.items?.some((i) => /3/.test(i)) && s.heading === x.contentPages.commerce.sections[x.contentPages.commerce.sections.length - 2].heading);
    assert.equal(cancel(d)?.items?.length, cancel(ja)?.items?.length, `${loc}: 解約の節の項目数`);
    assert.equal(d.contentPages.privacy.sections[0].items?.length, ja.contentPages.privacy.sections[0].items?.length, `${loc}: 取得する情報の項目数`);
    assert.equal(d.contentPages.privacy.sections[1].items?.length, ja.contentPages.privacy.sections[1].items?.length, `${loc}: 利用目的の項目数`);
  }
});

test("管理画面のデモ: 顧問の広告枠は作れない・確認待ちは合格で掲載・不合格は止めて返金は手で・料金が無いと受付を始められない", async () => {
  const repo = createDemoAdvisory(new Date("2026-12-14T03:00:00Z"));
  await assert.rejects(repo.createAdPlacement("demo-adv-1", "violin-solo"), /ad_option_closed/);
  const list = await repo.listAdvisory();
  const waiting = list.find((c) => c.service === "ad" && c.adReview > 0);
  assert.ok(waiting, "確認待ちの広告枠の契約がデモに無い");
  const d = await repo.getAdvisory(waiting.id);
  const ad = d.ads.find((a) => a.reviewStatus === "waiting");
  assert.ok(ad?.draftTitle && ad.draftLinkUrl && !ad.title, "下書きと表示用が分かれていない");
  await repo.approveAd(ad.id);
  const after = await repo.getAdvisory(waiting.id);
  assert.equal(after.ads[0].status, "active");
  assert.equal(after.ads[0].title, ad.draftTitle);
  assert.equal(after.contract.adReview, 0);
  await assert.rejects(repo.approveAd(ad.id), /invalid_state/);

  // 不合格: 別のデモで確かめる（契約は止まり、出来事に「返金は Stripe で手動」と支払いの情報が残る）
  const repo2 = createDemoAdvisory(new Date("2026-12-14T03:00:00Z"));
  const r = await repo2.rejectAd(ad.id, "掲載の基準に合わないため");
  assert.equal(r.stripe, "cancelled");
  const rej = await repo2.getAdvisory(waiting.id);
  assert.equal(rej.ads[0].reviewStatus, "rejected");
  assert.equal(rej.contract.status, "cancelled");
  const ev = rej.events.find((e) => e.action === "ad_rejected");
  assert.equal(ev?.data.refund, "manual_stripe");
  assert.ok(ev?.data.subscription && ev?.data.customer && Array.isArray(ev?.data.invoices));

  // 月の終わりで止める: 広告枠だけの契約だけ
  const live = list.find((c) => c.service === "ad" && c.adReview === 0);
  const c = await repo.cancelAdAtPeriodEnd(live.id);
  assert.ok(c.cancelAt);
  await assert.rejects(repo.cancelAdAtPeriodEnd("demo-adv-1"), /not_ad/);

  // 料金と受付
  const s = await repo.getAdvisorySettings();
  assert.equal(s.config.adAccepting, false);
  assert.ok(Array.isArray(s.adPrices));
  await assert.rejects(repo.addAdPrice(1000, 1000, "2026-12-01"), /past_effective_date/);
});

test("管理画面: 不合格の確認に「返金は Stripe で向山さんが行う」と支払いの情報を出し、顧問の「広告枠を作る」を外した", () => {
  const view = read("../src/admin/views/AdvisoryView.tsx");
  assert.ok(!/createAdPlacement\(/.test(view), "顧問の詳細から広告枠を作れる");
  assert.match(view, /t\.adCreate\.closed/);
  assert.match(view, /need\(\)\.approveAd\(ad\.id\)/);
  assert.match(view, /need\(\)\.rejectAd\(ad\.id, reason\.trim\(\)\)/);
  assert.match(view, /need\(\)\.cancelAdAtPeriodEnd\(c\.id\)/);
  assert.match(view, /need\(\)\.addAdPrice\(/);
  assert.match(view, /disabled=\{busy \|\| \(!d\.config\.adAccepting && !adCurrent\)\}/);
  assert.ok(!/adUnitPerMille|adMonthlyCap/.test(view), "顧問の広告枠の単価と上限の欄が残っている");
  const i18n = read("../src/admin/i18n.ts");
  assert.match(i18n, /返金はこの画面では行いません。向山さんが Stripe の管理画面で、下の支払いを返金してください。/);
  for (const k of ["c.contractNo", "c.email", "c.stripeSubscription", "c.stripeCustomer", "i.stripeInvoice"]) assert.ok(view.includes(k), k);
  const repo = read("../src/admin/supabase/advisoryRepo.ts");
  assert.match(repo, /action: "ad_approve"/);
  assert.ok(!/admin_ad_approve/.test(repo), "合格は Stripe の次の請求日を動かすので、関数の直接呼び出しは使わない");
  assert.match(repo, /action: "ad_reject"/);
  assert.match(repo, /action: "ad_cancel_period_end"/);
  assert.match(repo, /rest\("rpc\/admin_ad_add_price"/);
  assert.match(repo, /ad_prices\?select=/);
});

test("確認の結果は3営業日以内・期間は掲載を始めた日から数える: 申込ページ・規約・決済画面の要点・販売ページ・特商法・管理画面で食い違わない", () => {
  const lp = JSON.stringify(adsLpCopy("ja"));
  for (const [name, text] of [["申込ページ", apply], ["規約", terms], ["決済画面の要点", msg], ["販売ページ", lp]]) {
    assert.match(text, /3営業日以内/, `${name}: 3営業日以内`);
    assert.match(text, /掲載を始めた日/, `${name}: 掲載を始めた日から数える`);
  }
  // 特商法（6 言語）: 結果の連絡と期間の数え方、2回目以降の請求
  assert.match(JSON.stringify(ja.contentPages.commerce), /お支払いから3営業日以内に結果をメールでお知らせします/);
  assert.match(JSON.stringify(ja.contentPages.commerce), /掲載を始めた日から数え、確認にかかった日数は含めません/);
  assert.match(JSON.stringify(ja.contentPages.commerce), /広告枠の2回目以降は、掲載を始めた日の1か月後から/);
  for (const [name, d, re] of [["en", en, /within 3 business days of payment/], ["de", de, /innerhalb von 3 Werktagen nach der Zahlung/], ["fr", fr, /sous 3 jours ouvrés après le paiement/],
    ["es", es, /en un plazo de 3 días hábiles desde el pago/], ["it", itDict, /entro 3 giorni lavorativi dal pagamento/]]) {
    assert.match(JSON.stringify(d.contentPages.commerce), re, `${name}: 3営業日以内の結果`);
  }
  // 管理画面の案内（画像の受け取り時期・合格で次の請求日が動く・返す額が未定のあいだは受付を始めない）
  const i18n = read("../src/admin/i18n.ts");
  assert.match(i18n, /お客さまに合格か不合格かをメールでお知らせしたあとに、お客さまからメールで届きます/);
  assert.match(i18n, /不合格のときに返す額（全額かどうか。やることリスト（#50）/);
  assert.match(i18n, /Stripe の次の請求日は、今日の1か月後に動きます/);
});
