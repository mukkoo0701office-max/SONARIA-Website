// ホームページ制作の販売ページ・申込フォーム（docs/decisions/0013、docs/web-business/02・10）の保護テスト。
// 受付状況は実数だけ・価格の写しはデータベースの初期値と同じ・申込は日本語だけ・カードのみ・旧プランを出さない、を固定する
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  applyHref,
  readApplyQuery,
  webApplyCopy,
  webApplyPath,
  webHoldDays,
  webOrderFrom,
  webOrderLaunch,
  webOrderLimits,
  webOrderMaterials,
  webOrderTemplates,
  webEntryCopy,
  webIndexPath,
  webSalesCopy,
  webSalesEnNotice,
  webSalesPath,
} from "../src/data/webSales.ts";
import { companyCopy } from "../src/data/webCompany.ts";
import * as webSales from "../src/data/webSales.ts";
import { WEB_ORDER_FROM, WEB_ORDER_LAUNCH, WEB_ORDER_LIMITS, WEB_ORDER_MATERIALS, WEB_ORDER_PAYMENTS, WEB_ORDER_TEMPLATES, validateSubmission } from "../../supabase/functions/_shared/validate.ts";
import { campaignEnded, campaignTotals, parseCampaignStatus, phraseChunks, priceView } from "../src/lib/webCampaign.ts";
import { describeSubmission } from "../src/admin/replies/describe.ts";
import { buildReply, purposesByKind } from "../src/admin/replies/engine.ts";

const read = (rel) => readFileSync(new URL(rel, import.meta.url), "utf8");
const migration = read("../../supabase/migrations/20261210000026_web_campaign.sql");

const bankMigration = read("../../supabase/migrations/20261225000048_web_bank_transfer.sql");
const payload = {
  kind: "web_order",
  locale: "ja",
  pageLocale: "ja",
  contact: { name: "山本 さくら", email: "sakura@example.com" },
  consent: true,
  agreements: { terms: true, cancellation: true },
  campaign: { tier: "tier1", priceJpy: 6000 },
  webOrder: { template: "natural", business: "さくらピアノ教室", industry: "ピアノ教室", phone: "090-1234-5678", purpose: "生徒募集", pages: "ホーム、料金", materials: "partial", launch: "within3m", message: "", from: "sales", payment: "bank_transfer" },
};

test("画面の選択肢と受付関数の検証が同じ", () => {
  assert.deepEqual([...webOrderTemplates], [...WEB_ORDER_TEMPLATES]);
  assert.deepEqual([...webOrderMaterials], [...WEB_ORDER_MATERIALS]);
  assert.deepEqual([...webOrderLaunch], [...WEB_ORDER_LAUNCH]);
  assert.deepEqual([...webOrderFrom], [...WEB_ORDER_FROM]);
  assert.deepEqual([...webSales.webOrderPayments], [...WEB_ORDER_PAYMENTS]);
  assert.deepEqual({ ...webOrderLimits }, { ...WEB_ORDER_LIMITS });
});

test("価格・定員の数字を静的に持たない（正本はデータベース。初期値は運営者の決定どおり）", () => {
  assert.equal("webPriceTable" in webSales, false);
  // マイグレーションの初期値 [確定 2026-12-10]
  assert.match(migration, /\('tier1', 'start-2026', 1, '第1期', 'Phase 1', 6000, 5\)/);
  assert.match(migration, /\('tier2', 'start-2026', 2, '第2期', 'Phase 2', 12000, 5\)/);
  assert.match(migration, /\('regular', 'start-2026', 3, '通常価格', 'Regular price', 19800, null\)/);
  const table = read("../src/components/business/WebCampaign.tsx");
  const priceTable = table.slice(table.indexOf("export function PriceTable"));
  // 読み込めるまでは文言だけ（行を出さない）
  assert.match(priceTable, /if \(status\.state !== "ready"\) \{/);
  const all = JSON.stringify(webSalesCopy());
  assert.ok(!/6,?000|12,?000|19,?800|先着 ?5 ?名/.test(all), "販売ページの文言に価格・定員の数字がある");
});

test("仮受付の日数の定数は、データベースの初期値と同じ", () => {
  assert.equal(webHoldDays, 7);
  assert.match(migration, /hold_days integer not null default 7/);
  assert.match(migration, /values \('start-2026', 'paused', 7\)/);
});

test("受付は停止中で始まる（Stripe の本番化と利用規約の公開のあと、運営者が管理画面で始める）", () => {
  assert.match(migration, /insert into public\.web_campaigns \(id, status, hold_days\) values \('start-2026', 'paused', 7\)/);
});

test("受付関数: 必須・同意・日本語だけ・金額や支払い方法を受け取らない", () => {
  const ok = validateSubmission(payload);
  assert.equal(ok.ok, true, JSON.stringify(ok));
  assert.deepEqual(ok.campaign, { tier: "tier1", priceJpy: 6000 });
  const bad = (p) => validateSubmission(p).ok;
  // 支払い方法: 無い（前の画面）は通す。知らない値・外側の paymentMethod は断る
  const { payment: _omitted, ...withoutPayment } = payload.webOrder;
  assert.equal(bad({ ...payload, webOrder: withoutPayment }), true);
  assert.equal(bad({ ...payload, webOrder: { ...payload.webOrder, payment: "card" } }), true);
  assert.equal(bad({ ...payload, webOrder: { ...payload.webOrder, payment: "cash" } }), false);
  assert.equal(bad({ ...payload, locale: "en" }), false);
  assert.equal(bad({ ...payload, consent: false }), false);
  assert.equal(bad({ ...payload, agreements: { terms: true } }), false);
  assert.equal(bad({ ...payload, agreements: { cancellation: true } }), false);
  assert.equal(bad({ ...payload, campaign: { tier: "tier1" } }), false);
  assert.equal(bad({ ...payload, campaign: { tier: "<x>", priceJpy: 6000 } }), false);
  assert.equal(bad({ ...payload, campaign: { tier: "tier1", priceJpy: 6000.5 } }), false);
  assert.equal(bad({ ...payload, paymentMethod: "bank_transfer" }), false);
  assert.equal(bad({ ...payload, estimateTotal: 1 }), false);
  assert.equal(bad({ ...payload, webOrder: { ...payload.webOrder, business: "" } }), false);
  assert.equal(bad({ ...payload, webOrder: { ...payload.webOrder, industry: "" } }), false);
  assert.equal(bad({ ...payload, webOrder: { ...payload.webOrder, template: "luxury" } }), false);
  assert.equal(bad({ ...payload, webOrder: { ...payload.webOrder, plan: "support" } }), false);
  assert.equal(bad({ ...payload, webOrder: { ...payload.webOrder, phone: "call me" } }), false);
  assert.equal(bad({ ...payload, webOrder: { ...payload.webOrder, message: "あ".repeat(webOrderLimits.message + 1) } }), false);
  assert.equal(bad({ ...payload, contact: { name: "", email: "sakura@example.com" } }), false);
});

test("受付状況の応答は形を検査し、違えば表示しない（null）", () => {
  const sample = {
    campaign: "start-2026",
    status: "open",
    hold_days: 7,
    tiers: [
      { id: "tier1", sort: 1, label_ja: "第1期", price_jpy: 6000, capacity: 5, confirmed: 3, pending: 1 },
      { id: "tier2", sort: 2, label_ja: "第2期", price_jpy: 12000, capacity: 5, confirmed: 0, pending: 0 },
      { id: "regular", sort: 3, label_ja: "通常価格", price_jpy: 19800, capacity: null, confirmed: 0, pending: 0 },
    ],
    current: { tier: "tier1", label_ja: "第1期", price_jpy: 6000 },
  };
  const s = parseCampaignStatus(sample);
  assert.ok(s);
  assert.deepEqual(campaignTotals(s), { confirmed: 3, pending: 1, capacity: 10 });
  assert.equal(campaignEnded(s), false);
  assert.equal(campaignEnded({ ...s, current: { tier: "regular", label: "通常価格", priceJpy: 19800 } }), true);
  // 値段の見せ方（2026-12-26）：主役は、いま申し込んだら払う値段。先着の段階なら、枠が埋まったあとの通常価格を添える
  assert.deepEqual(priceView(s), { label: "第1期", priceJpy: 6000, isRegular: false, regularAfter: 19800 });
  assert.deepEqual(priceView({ ...s, current: { tier: "tier2", label: "第2期", priceJpy: 12000 } }), { label: "第2期", priceJpy: 12000, isRegular: false, regularAfter: 19800 });
  assert.deepEqual(priceView({ ...s, current: { tier: "regular", label: "通常価格", priceJpy: 19800 } }), { label: "通常価格", priceJpy: 19800, isRegular: true, regularAfter: null });
  assert.deepEqual(priceView({ ...s, status: "paused", current: null }), { label: "通常価格", priceJpy: 19800, isRegular: true, regularAfter: null });
  assert.equal(priceView({ ...s, current: null, tiers: s.tiers.filter((x) => x.capacity != null) }), null);
  assert.equal(parseCampaignStatus(null), null);
  assert.equal(parseCampaignStatus({ ...sample, status: "maybe" }), null);
  assert.equal(parseCampaignStatus({ ...sample, tiers: [{ ...sample.tiers[0], confirmed: -1 }] }), null);
  assert.equal(parseCampaignStatus({ ...sample, tiers: [{ ...sample.tiers[0], confirmed: "3" }] }), null);
  assert.equal(parseCampaignStatus({ ...sample, current: { tier: "tier1" } }), null);
});

test("人数を画面に直書きしない（データベースの実数だけ）", () => {
  const files = [
    "../src/app/[locale]/business/web/page.tsx",
    "../src/app/[locale]/business/web/personal/page.tsx",
    "../src/components/business/WebCampaign.tsx",
    "../src/components/forms/WebOrderForm.tsx",
    "../src/data/webSales.ts",
  ];
  for (const f of files) {
    const src = read(f);
    assert.ok(!/\d+\s*\/\s*\d+\s*名|残りわずか|残り\s*\d+\s*名|あと\s*\d+\s*名/.test(src), `${f} に人数の直書き・あおり文句がある`);
  }
  // 読み込めないときは数字を出さない文言がある
  assert.match(webSalesCopy().status.error, /読み込めませんでした/);
});

test("文言: 確定した範囲だけを書き、未承認の数字・旧プラン・振込先を出さない", () => {
  const all = JSON.stringify([webSalesCopy(), webApplyCopy()]);
  assert.match(all, /修正 1 回/);
  assert.match(all, /通話・ビデオ通話・対面のいずれか/);
  // ページ数・写真の枚数・質問の期間は [提案]（docs/web-business/01 §1.2）のため書かない
  assert.ok(!/5 ?ページまで|20 ?枚|14 ?日間/.test(all), "未承認の範囲の数字がある");
  assert.ok(!/9,?800|テンプレート＋説明書|対面サポート付き/.test(all), "旧プランの文言がある");
  // 銀行振込は使えるが（0036）、口座は公開ページに出さない。後払いの日数も約束しない（期限は案内のメールで伝える）
  assert.ok(!/口座番号|[0-9０-９]{7}|支店|普通預金|当座/.test(all), "振込先がある");
  const pay = JSON.stringify([webApplyCopy().payment, webApplyCopy().done.next.bank_transfer, webApplyCopy().payment.notices.bank_transfer(7)]);
  assert.ok(!/[0-9０-９]+ ?日(以内|後)/.test(pay), "後払いの日数を約束している");
  assert.match(pay, /期限は、メールでご案内します/);
  // 販売ページも同じ：カードだけと読める文を残さない。後払いの人は制作を始めた後も未払いなので「お支払い前は無料」と書かない
  assert.ok(!/クレジットカードのみ|銀行振込はご利用いただけません|お支払い前はキャンセル無料|by credit card only/.test(all + JSON.stringify(webSalesEnNotice())), "カードだけと読める文がある");
  assert.match(webSalesCopy().faq.items.find((f) => /支払い方法/.test(f.q)).a, /銀行振込は後払いでき/);
  assert.ok(!/株式会社|合同会社|Inc\.|Ltd\.|LLC/.test(all));
});

test("文言: キャンセルの扱いは設計書の文言どおり・実績と感想は任意・お支払いはヒアリングのあと", () => {
  const doc = read("../../docs/web-business/02-pricing-campaign.md");
  const quoted = doc.match(/> (制作を始める前は、いつでも無料で取りやめられます。[^\n]+)/)?.[1];
  assert.ok(quoted);
  assert.equal(webApplyCopy().confirm.cancellation, quoted);
  assert.match(webSalesCopy().status.optional, /任意/);
  assert.match(webApplyCopy().confirm.optional, /価格や対応には影響しません/);
  assert.equal(webApplyCopy().payment.notices.card(7), "いまはお支払いは発生しません。ヒアリングで範囲を確認したあと、カードでお支払いいただきます（7 日以内）。");
  // 通信の失敗は「届いていない」と言い切らない。価格の変更は「枠が埋まった」と言わない
  assert.match(webApplyCopy().errors.generic, /送信を確認できませんでした/);
  assert.ok(!/届いていません/.test(webApplyCopy().errors.generic));
  assert.match(webApplyCopy().errors.priceChanged("第2期", "12,000円"), /価格が変わりました/);
});

test("申込フォームは日本語だけ・販売ページは利用規約と特商法の表示へリンクする", () => {
  const apply = read("../src/app/[locale]/business/web/apply/page.tsx");
  assert.match(apply, /return \[\{ locale: "ja" \}\];/);
  const page = read("../src/app/[locale]/business/web/personal/page.tsx");
  assert.match(page, /pagePaths\.webTerms/);
  assert.match(page, /pagePaths\.commerce/);
  // 2026-12-10 の整理: 販売ページは個人向け（/business/web/personal/）へ移し、/business/web/ は 2 択の入口にした
  assert.equal(webSalesPath, "/business/web/personal/");
  assert.equal(webIndexPath, "/business/web/");
  assert.equal(webApplyPath, "/business/web/apply/");
  const form = read("../src/components/forms/WebOrderForm.tsx");
  // 支払い方法を選ぶだけ。カードの入力・振込先の読み込みはここに置かない
  assert.ok(!/PaymentFields|CardPayment|bankLines|payment-config/.test(form), "申込フォームに決済の入力・振込先がある");
  assert.match(form, /webOrderPayments\.map/);
  // 停止中・枠が無いときは入力欄を出さない。完了画面に相談・お問い合わせへの案内。同意が足りない理由を出す
  assert.match(form, /if \(blocked && status\.state !== "loading"\) \{/);
  assert.match(form, /t\.done\.consult/);
  assert.match(form, /t\.errors\.terms/);
  assert.match(form, /t\.errors\.cancellation/);
});

test("URL の ?template= / ?from= は許可した値だけ読む", () => {
  assert.deepEqual(readApplyQuery("?template=classic&from=demo"), { template: "classic", from: "demo" });
  assert.deepEqual(readApplyQuery("?template=../../x&from=evil"), { template: null, from: null });
  assert.equal(applyHref("/ja/business/web/apply/", "modern", "sales"), "/ja/business/web/apply/?template=modern&from=sales");
  assert.equal(applyHref("/ja/business/web/apply/", "undecided"), "/ja/business/web/apply/");
});

test("管理画面: 申込の内容を整理して表示し、返信文は最初の連絡・支払いの案内・制作開始・フォロー", () => {
  const raw = { kind: "web_order", locale: "ja", payload, estimate: null, receiptNo: "SN-261210-ABCDE", receivedAt: "2026-12-10T00:00:00Z" };
  const { sections, facts } = describeSubmission(raw, "ja");
  const rows = sections[0].rows.map((r) => `${r.label}=${r.value}`);
  for (const want of ["デザイン=Natural", "事業者名・屋号=さくらピアノ教室", "業種=ピアノ教室", "写真や文章の用意=一部だけ用意できている", "公開の希望時期=3か月以内", "お支払い方法=銀行振込（後払いできます）"]) {
    assert.ok(rows.includes(want), `${want} / ${rows.join(" | ")}`);
  }
  assert.equal(sections.find((s) => s.title === "その他の項目"), undefined);
  assert.equal(facts.customer_name, "山本 さくら");
  assert.deepEqual(purposesByKind.web_order, ["first_reply", "payment_card", "payment_bank", "payment_thanks", "work_started", "follow_up"]);
  // 後払いの一文は、後払いで入金がまだのときだけ。振込先は書かない（振込先は「銀行振込の案内」だけ）
  const started = (extra) => buildReply({ kind: "web_order", purpose: "work_started", locale: "ja", facts: { ...facts, ...extra }, inputs: { deadline: "2027年1月20日(水) 18:00" } });
  assert.match(started({ pay_later: "1" }).body, /銀行振込の後払いで承ります/);
  assert.ok(!/後払い/.test(started({}).body));
  assert.deepEqual(started({ pay_later: "1" }).missing, []);
  const bank = buildReply({ kind: "web_order", purpose: "payment_bank", locale: "ja", facts, inputs: { confirmed_amount: "￥6,000", pay_by: "2027年2月3日(水) 18:00" } });
  assert.deepEqual(bank.missing, ["bank_account"], "振込先が未登録なら【要入力】が残り、送れない");
  // 後払いは入金の前に正式受付になる。質問フォームの文に「お支払いが済み」と書かない
  assert.ok(!/お支払いが済|お支払いの前/.test(read("../src/data/webQuestions.ts")));
  // 仮受付のままでは、銀行振込の案内と制作開始を出さない
  const composer = read("../src/admin/views/reply/ReplyComposer.tsx");
  assert.match(composer, /raw\.kind !== "web_order" \|\| \(\(webAccepted \|\| \(p !== "payment_bank" && p !== "work_started"\)\)/);
  // カードと振込の案内を同時に出さない。データベースでも、片方の未払いが残っている間はもう片方を断る
  assert.match(composer, /!\(p === "payment_bank" && openCard\) && !\(p === "payment_card" && openBank\)/);
  for (const name of ["open_card_link", "open_bank_notice"]) assert.ok(bankMigration.includes(`raise exception '${name}'`), name);
});

test("データベース: 振込は正式受付のあとだけ・価格の照合・定員のロックがマイグレーションにある", () => {
  // 2026-12-25（0036）: カードのみをやめ、銀行振込の請求は枠が正式受付・納品済みのときだけ作れる
  assert.ok(!/card_only'/.test(bankMigration));
  assert.match(bankMigration, /raise exception 'web_slot_not_accepted'/);
  assert.match(bankMigration, /raise exception 'web_price_mismatch'/);
  assert.match(bankMigration, /from public\.web_campaigns c where c\.id = private\.web_campaign_id\(\) for update/);
  assert.ok(!/口座番号|\b[0-9]{7}\b/.test(bankMigration), "移行に口座の形の数字がある");
  assert.match(migration, /raise exception 'web_price_mismatch'/);
  assert.match(migration, /from public\.web_campaigns c where c\.id = private\.web_campaign_id\(\) for update/);
  assert.match(migration, /'price_changed'/);
  // 公開の関数は集計だけ（個人情報の列を返さない）
  const status = migration.slice(migration.indexOf("create or replace function public.web_campaign_status()"), migration.indexOf("-- ── 期限切れ"));
  assert.ok(!/email|contact_name|receipt_no/.test(status));
});

test("表記: 「お客様」にそろえる・体験版の案内は標準の範囲を超える部分を別見積もりと明記する", () => {
  const all = JSON.stringify([webSalesCopy(), webApplyCopy()]) + read("../src/data/webTemplates.ts");
  assert.ok(!/お客さま/.test(all));
  assert.ok(!/2回目/.test(all));
  const engine = read("../../templates/core/template.js");
  assert.ok(!/ご希望に合わせて設計できます|shape booking forms, search/.test(engine), "独自の予約・検索の仕組みを約束する文言がある");
  assert.match(engine, /標準の範囲を超えるご要望は、内容をうかがって別にお見積もりします/);
  assert.match(engine, /quoted separately/);
});

// 2026-12-10（親 #26・分担1の調査 6章）: AI対応の打ち出し。言ってよいのは「無料の ChatGPT・Claude に変更案を作ってもらい、
// ご自身が GitHub の画面で反映する運用」まで。AI が直接書き込む・自動で更新・完全無料・ワンクリックで戻せる・プレビューは非公開・
// スマホアプリだけで更新、は書かない
test("文言: AI対応の打ち出しは、実際の手順の範囲だけを書く", () => {
  const t = webSalesCopy();
  const all = JSON.stringify([t, webApplyCopy(), webSalesEnNotice(), webEntryCopy("ja"), webEntryCopy("en"), companyCopy("ja"), companyCopy("en")]);
  // 2026-12-22 向山さんの依頼で見出しを「自分で思いどおりに直せる」約束に（docs/decisions/0024）
  assert.equal(t.hero.title, "自分のホームページを、自分のAIで、思いどおりに。");
  // 最初の画面の約束は3つ。相談は料金に込みの 1 回の範囲だけを書く
  assert.equal(t.promise.items.length, 3);
  assert.match(t.consult.scope, /アドバイス 1 回/);
  assert.ok(!/何度でも|無制限|いつでも相談|自由自在|必ず/.test(JSON.stringify([t.promise, t.consult, t.hero])), "相談・約束で言い過ぎている");
  assert.match(t.meta.title, /AI対応ホームページ制作パッケージ/);
  assert.equal(t.hero.titleParts.join(""), t.hero.title, "見出しの切れ目をつなげると題名と同じ");
  assert.equal(webSalesEnNotice().title, "AI-ready website package");
  assert.match(webSalesEnNotice().meta.title, new RegExp(`^${webSalesEnNotice().title}`));
  // 手順書と同じ流れ: AI の答えを確かめる段がある。検査に通らなければ公開されないことを書く
  assert.match(t.update.steps.join(""), /AI の答えを確かめます/);
  assert.match(t.update.steps.at(-1), /検査/);
  assert.match(t.update.steps.at(-1), /公開されず、前の表示のまま/);
  // AI は写真を GitHub に入れられない（手順書「写真を入れる・差し替える」）
  const freeAi = t.faq.items.find((f) => /無料の AI で足りますか/.test(f.q));
  assert.ok(freeAi && /写真は、ご自身で GitHub に入れてから/.test(freeAi.a));
  assert.match(t.update.lead, /変更案を作ってもらい、ご自身が GitHub の画面で反映する運用/);
  assert.match(t.update.recovery, /前の版に戻せます/);
  assert.match(t.update.caution.join(""), /勝手にホームページを公開することはありません/);
  assert.match(t.update.caution.join(""), /無料の AI だけで更新できるように作っています/);
  // 2026-12-25 向山さんの依頼: 有料の Claude なら貼り替えも要らない。ただし最初に GitHub とつなぐこと・公開のボタンはご自身、を必ず書く
  // （公式の案内 https://code.claude.com/docs/en/web-quickstart ：有料プランで使える・GitHub をつなぐのは最初の一度・Claude はブランチに push し、取り込みは人）
  assert.match(t.update.paid, /最初に一度 Claude と GitHub をつなげば/);
  assert.match(t.update.paid, /公開のボタンは、ご自身で押します/);
  // 2026-12-26: 直し方は「ひと目でわかる」の比べ表に（無料の AI／有料の Claude／更新サポート〈準備中〉）
  const ways = t.overview.ways;
  assert.equal(ways.length, 3);
  assert.equal(ways.filter((w) => w.easy).length, 1);
  assert.match(ways.find((w) => w.easy).effort, /頼むだけです。[^]*公開のボタンを押します/);
  assert.match(ways[0].effort, /GitHub の画面で貼り替えて保存/);
  assert.ok(ways.find((w) => w.soon) && /準備中/.test(ways.find((w) => w.soon).label), "更新サポートは準備中と書く");
  assert.match(ways.find((w) => w.soon).effort, /予定/);
  assert.ok(!/[0-9０-９][0-9,，]*\s*円/.test(JSON.stringify(t.overview)), "ひと目でわかる区画に値段の数字を持たない（データベースから読む）");
  assert.match(freeAi.a, /有料の Claude/);
  assert.match(freeAi.a, /ご負担/);
  // 月額の言い過ぎをしない：「STRAURA への」月額がないと書き、有料の AI の利用料は残す
  const monthly = t.faq.items.find((f) => /月額/.test(f.q));
  assert.match(monthly.a, /^STRAURA への月額はかかりません。/);
  assert.match(monthly.a, /有料の AI/);
  assert.ok(t.hero.badges.every((b) => !/^月額なし|買い切り・月額なし/.test(b)), "月額なしは STRAURA への、と狭く書く");
  assert.match(t.status.oneTimeNote.join(""), /STRAURA への月額/);
  assert.match(t.pricing.lead, /STRAURA への月額はありません/);
  assert.ok(![t.pricing.lead, t.status.oneTimeNote.join("")].some((x) => /(?<!STRAURA への)月額はありません/.test(x)), "月額なしは STRAURA への、と狭く書く");
  assert.ok(ways.find((w) => w.soon).effort.split("。").filter(Boolean).every((x) => /予定/.test(x)), "準備中のサービスは文ごとに予定の形で書く");
  // 2026-12-25 向山さんの依頼: アカウントの作成と、サービスどうしをつなぐ設定は料金に含まない。追加の見積もりもしない。
  // 相談（アドバイス）は最大 2 時間。使うサービスは、必ず使う 3 つ（GitHub・Cloudflare・Claude）と、場合により使う物
  const page = JSON.stringify([t.hero, t.promise, t.consult, t.overview, t.status.oneTimeIncludes, t.status.oneTimeNote, t.aiExamples, t.includes, t.contents, t.update, t.excludes, t.services, t.designs, t.flow, t.pricing, t.faq, t.cta]);
  assert.ok(!/見積/.test(page), "個人向けのページに見積もりの言葉がある");
  assert.ok(!/一緒に設定|画面共有/.test(page), "アカウントの設定を代わりにすると読める");
  assert.match(t.consult.scope, /最大 2 時間/);
  assert.ok(t.excludes.notIncluded.some((x) => /アカウントの作成と、サービスどうしをつなぐ設定/.test(x)));
  assert.deepEqual(t.services.required.map((x) => x.name), ["GitHub", "Cloudflare", "AI（Claude）"]);
  assert.match(t.services.required.find((x) => x.name === "AI（Claude）").body, /無料版で直せます/);
  assert.match(t.services.note, /パスワードはご自身で入力していただき、お預かりしません/);
  assert.match(t.services.note, /準備中/);
  // FAQ は短く（答えは 4 文まで。docs/decisions/0024）
  for (const f of t.faq.items) assert.ok(f.a.split("。").filter(Boolean).length <= 4, `答えが長い: ${f.q}`);
  // 「〇〇のような」は雰囲気を寄せるだけ。ほかのサイトを写す・何でも作れる、とは書かない
  assert.match(t.designs.arrange, /写すのではなく、雰囲気を寄せる/);
  assert.ok(!/どんなデザインでも|どんなサイトでも|そっくり|自由自在/.test(t.designs.arrange));
  for (const ng of [
    /自動で更新します|自動で直します|自動でサイトを更新します|AI が更新します/,
    /直接書き込みます|直接書き込めます|writes? (directly )?to GitHub for you/i,
    /Claude Code/,
    /完全無料|ずっと無料|永久無料|completely free|free forever/i,
    /ワンクリック|1 ?クリックで|one[- ]click/i,
    /失敗しない|誰でも簡単/,
    /プレビューは非公開|非公開のプレビュー|private preview/i,
    /スマホアプリだけ|アプリだけで更新/,
  ]) {
    assert.ok(!ng.test(all), `言わない表現がある: ${ng}`);
  }
  assert.ok(!/5 ?ページまで|20 ?枚|14 ?日|6 ?ページ目/.test(all), "[提案] の数字がある");
});

// 2026-12-10 の整理: 個人向けのページの AI の使用例は架空の例と明示し、AI の返事は実際の手順（変更案を作る → ご自身が GitHub で貼り替えて保存）どおりにする
test("個人向け: AI の使用例は架空と明示し、実際の手順どおり・数字を入れない", () => {
  const ex = webSalesCopy().aiExamples;
  assert.match(ex.note, /架空の例です/);
  // 写真はご自身で GitHub に入れてから AI に頼む手順。AI が写真を直接扱うと読める言い方をしない
  assert.ok(!/AI に頼んで[^。]*写真/.test(webSalesCopy().hero.lead), webSalesCopy().hero.lead);
  assert.ok(!/AI[^.]*photos?/i.test(JSON.stringify([webSalesEnNotice(), webEntryCopy("en")])));
  assert.ok(ex.items.length >= 4);
  for (const it of ex.items) {
    // 有料の Claude の例だけは「確認用のページ → ご自身が公開のボタン」の手順
    if (it.via) {
      assert.equal(it.via, "有料の Claude");
      assert.match(it.ai, /確認用のページ/);
      assert.match(it.ai, /公開のボタンを押してください/);
    } else {
      assert.match(it.ai, /貼り替えて保存/, `AI の返事が手順どおりでない: ${it.ai}`);
    }
    assert.ok(!/保存しました|反映しました|公開しました|更新しました/.test(it.ai), `AI が自分で反映したように読める: ${it.ai}`);
  }
  assert.ok(!/[0-9０-９]/.test(JSON.stringify(ex)), "AI の使用例に数字がある");
  // 「標準に含む」「追加のお見積もり」は送信しない表示のための選択と明記する
  assert.match(webSalesCopy().contents.lead, /送信されません/);
  assert.deepEqual([...webSalesCopy().contents.extra], ["予約", "カートと決済の仕組み", "会員", "多言語"]);
});

test("個人向け: 申込ボタンは最初の画面と最後の 2 か所だけ・事例は自社サイトと明記・お客様の声を出さない", () => {
  const page = read("../src/app/[locale]/business/web/personal/page.tsx");
  const japanese = page.slice(0, page.indexOf("function DesignList"));
  assert.equal((japanese.match(/applyHref\(apply/g) ?? []).length, 2);
  assert.match(webSalesCopy().works.lead, /自社サイトの事例/);
  assert.ok(!("testimonials" in webSalesCopy()) && !("voices" in webSalesCopy()));
  assert.ok(!/通常価格は暫定/.test(JSON.stringify(webSalesCopy())), "確定した料金を暫定と書いている");
});

// 2026-12-13（claude-hub Issue #177）: 入口に Web・AI 顧問と広告を足し、「作る」「作ったあと」の 2 つのまとまりにした
test("入口: 作る（個人向け・企業・事業者向け）と作ったあと（Web・AI 顧問・広告）の 4 枚で、日英は同じ構造", () => {
  const keys = (o) => (o && typeof o === "object" ? Object.keys(o).sort().map((k) => [k, keys(o[k])]) : typeof o);
  assert.deepEqual(keys(webEntryCopy("ja")), keys(webEntryCopy("en")));
  assert.deepEqual(Object.keys(webEntryCopy("ja").choices), ["personal", "company", "advisory", "ads"]);
  const page = read("../src/app/[locale]/business/web/page.tsx");
  assert.ok(!/HeroPrice|PriceTable|WebConsultForm|applyHref/.test(page), "入口に料金・フォームがある");
});

test("折り返しの区切りは 16 字以下（幅 375 の列で言葉の途中に折れない。2026-12-26）", () => {
  const t = webSales.webSalesCopy();
  const spaced = [...t.overview.gets.items, ...t.overview.cost.items, ...t.overview.yours.items, ...t.overview.ways.flatMap((w) => [w.effort, w.cost]), t.status.oneTimeNote.join("")];
  const plain = [t.overview.waysHeading, t.status.oneTimeIncludes, t.status.regularAfter("15,000円"), t.status.error, t.status.loading];
  const chunks = [...spaced.flatMap((x) => phraseChunks(x, true).flat()), ...plain.flatMap((x) => phraseChunks(x).flat())];
  for (const c of chunks) assert.ok([...c].length <= 16, `区切りが長い（${[...c].length}字）: ${c}`);
});
