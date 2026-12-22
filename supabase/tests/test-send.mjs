// テスト送信（運営者の指示で Claude が GitHub Actions から実行する。docs/testing/TEST_SEND.md）
// 本番の公開窓口に、本物のフォームと同じ形で送る。合言葉（TEST_SUBMIT_TOKEN）を付けるので「テスト」の印が付き、
// 管理画面・Apple カレンダーの予定・通知メールの件名に【テスト】が付く。結果（受付番号・管理画面のリンク）を表示する
//
// 環境変数:
//   FUNCTIONS_URL   https://<project>.supabase.co/functions/v1
//   ANON_KEY        公開キー（NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY）
//   TEST_TOKEN      合言葉（GitHub Secrets の TEST_SUBMIT_TOKEN）
//   ORIGIN          許可された送信元（https://mukkoo0701office-max.github.io）
//   TEST_EMAIL      テストの生徒・申込者のメールアドレス（運営者のアドレス。GitHub Secrets の ADMIN_NOTIFY_EMAIL）
//   STRIPE_KEY      テストの鍵（sk_test_…）。カード払いを支払いまで完了させるときだけ
//   SCENARIO        register / request / request-unmatched / forms / bowing-card / status
//   NAME            テストの生徒の氏名（【テスト】は自動で付ける）。既定「山田 花子」
//   PHONE           テストの生徒の電話番号。既定 090-0000-1234
//   DAYS            希望日（例「12/8 10-20, 12/10 12-18」）。省略時は 3・5・7 日後の 10〜20 時
//   SUMMARY_FILE    結果を書き出す先（GitHub の実行結果の画面に出す）
import { appendFileSync } from "node:fs";

const env = process.env;
for (const k of ["FUNCTIONS_URL", "ANON_KEY", "TEST_TOKEN", "ORIGIN", "SCENARIO"]) if (!env[k]) throw new Error(`${k} is not set`);
const base = env.FUNCTIONS_URL.replace(/\/$/, "");
const email = env.TEST_EMAIL || "test-student@example.com";
const name = `【テスト】${(env.NAME || "山田 花子").replace(/^【テスト】/, "")}`;
const phone = env.PHONE || "090-0000-1234";
const lines = [];
const out = (s = "") => {
  console.log(s);
  lines.push(s);
};

async function send(fn, body) {
  const res = await fetch(`${base}/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}`, Origin: env.ORIGIN, "Idempotency-Key": crypto.randomUUID(), "x-sonaria-test": env.TEST_TOKEN },
    body: JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${fn} ${res.status}: ${JSON.stringify(json)}`);
  if (fn !== "lesson" || body.action !== "test_summary") {
    if (!json.test) throw new Error(`${fn}: テストの印が付きませんでした（Supabase の TEST_SUBMIT_TOKEN が未設定か、合言葉が違います）`);
  }
  return json;
}

// 日本時間の n 日後
const jstDay = (n) => new Date(Date.now() + 9 * 3600e3 + n * 86400e3).toISOString().slice(0, 10);

/** 「12/8 10-20, 12/10 12:30-18」→ [{ day, from, to }] */
function parseDays(s) {
  if (!s || !s.trim()) return [3, 5, 7].map((n) => ({ day: jstDay(n), from: "10:00", to: "20:00" }));
  const year = Number(jstDay(0).slice(0, 4));
  const hm = (t) => (t.includes(":") ? t.padStart(5, "0") : `${t.padStart(2, "0")}:00`);
  return s.split(/[,、]/).map((part) => {
    const m = /(\d{1,2})\/(\d{1,2})\s*(?:(\d{1,2}(?::\d{2})?)\s*[-〜~]\s*(\d{1,2}(?::\d{2})?))?/.exec(part.trim());
    if (!m) throw new Error(`希望日の形が違います: ${part}`);
    let day = `${year}-${m[1].padStart(2, "0")}-${m[2].padStart(2, "0")}`;
    if (day < jstDay(0)) day = `${year + 1}${day.slice(4)}`; // 過ぎた月日は翌年
    return { day, from: m[3] ? hm(m[3]) : "10:00", to: m[4] ? hm(m[4]) : "20:00" };
  });
}

const scenarios = {
  async register() {
    // 登録には希望日が要る（2026-12-22 受付でも必須）
    const days = parseDays(env.DAYS);
    const r = await send("lesson", { action: "register", locale: "ja", name, email, phone, instrument: "violin", note: "テスト送信（Claude）", consent: true, candidates: days });
    out(`### 生徒登録（${name}・電話 ${phone}）`);
    out(`- 希望日: ${days.map((x) => `${x.day} ${x.from}〜${x.to}`).join(" ／ ")}`);
    out(`- 管理画面: ${r.test.adminUrl}`);
    out(`- 次にやること: 契約を入れて「承認して生徒番号を発行」（テストの番号は TS-xxxx）`);
  },
  async request(digits) {
    // 確認コードは電話番号の中 4 桁（090-0000-1234 なら 0000。2026-12-01 運営者の決定）
    const d = digits ?? phone.replace(/\D/g, "").slice(-8, -4);
    const days = parseDays(env.DAYS);
    const r = await send("lesson", { action: "request", locale: "ja", name, digits: d, candidates: days });
    out(`### 予約申請 ${r.test.requestNo}（${name}・4 桁 ${d}）${r.test.matched ? "" : " — 未照合"}`);
    out(`- 希望日: ${days.map((x) => `${x.day} ${x.from}〜${x.to}`).join(" ／ ")}`);
    out(`- 管理画面: ${r.test.adminUrl}`);
    out(r.test.matched ? "- 次にやること: 青い日を押す → 開始時刻 → 「確定する」または「再調整を依頼」" : "- 未照合です（生徒が未承認、または 4 桁の違い）。承認済みなら「この生徒につなぐ」");
  },
  // 照合できない申請は作られず、画面には「氏名または電話番号の確認コードが正しくありません」と出る（2026-12-01）
  async "request-unmatched"() {
    const res = await fetch(`${base}/lesson`, {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: env.ANON_KEY, Authorization: `Bearer ${env.ANON_KEY}`, Origin: env.ORIGIN, "Idempotency-Key": crypto.randomUUID(), "x-sonaria-test": env.TEST_TOKEN },
      body: JSON.stringify({ action: "request", locale: "ja", name, digits: "9999", candidates: parseDays(env.DAYS) }),
    });
    const json = await res.json().catch(() => ({}));
    out(`### 照合できない予約申請（4 桁 9999）`);
    out(res.status === 400 && json.error === "no_match" ? "- 申請は作られず、照合できないことを返しました（期待どおり）" : `- 想定外の応答: ${res.status} ${JSON.stringify(json)}`);
  },
  async forms() {
    out("### 全フォーム（1 件ずつ）");
    const forms = [
      ["レッスンの申込", { service: "lesson", locale: "ja", estimateTotal: 6000, lesson: { trialTaken: true, plan: "single", candidates: [{ date: jstDay(4), slot: "evening" }] }, customer: { name, email, remarks: "テスト送信（Claude）" } }],
      ["運指・運弓（銀行振込）", { service: "bowing", locale: "ja", pageLocale: "ja", billingRegion: "jp", paymentMethod: "bank_transfer", estimateTotal: 5000, bowing: { type: "bowing", pages: 5, score: "テスト曲", delivery: "threePlus" }, customer: { name, email, remarks: "テスト送信（Claude）" } }],
      ["録音（その他の楽器を含む・見積もり）", { service: "recording", locale: "ja", billingRegion: "jp", paymentMethod: "bank_transfer", estimateTotal: 1, recording: { tracks: { violin: 1, viola: 0, cello: 0, other: 1 }, otherDetail: "フルート", delivery: "threePlus" }, customer: { name, email, remarks: "テスト送信（Claude）" } }],
      ["演奏依頼（見積もり）", { kind: "performance_quote", locale: "ja", schedule: { mode: "undecided", dates: [], period: "spring" }, budget: "100k_200k", ensemble: "quartet", contact: { name, email }, consent: true }],
      ["講師登録", { kind: "teacher_application", locale: "ja", public: { displayName: name, nameKana: "てすと", instruments: ["violin"], prefectureCode: "13", formats: ["online"], audiences: ["beginner"], education: { school: "テスト大学", enrollment: "graduate" }, intro: "テスト送信（Claude）", externalLinks: [] }, private: { legalName: name, email, phone: "090-0000-0000" }, agreements: { eligibility: true, publish: true, privacy: true } }],
    ];
    for (const [label, body] of forms) {
      const r = await send("submit", body);
      const pay = r.payment?.mode && r.payment.mode !== "none" ? `（支払い: ${r.payment.mode === "bank_transfer" ? "振込先を表示" : r.payment.mode}）` : "";
      out(`- ${label}: ${r.receipt}${pay} — ${r.test.adminUrl}`);
    }
  },
  async "bowing-card"() {
    if (!/^(sk|rk)_test_/.test(env.STRIPE_KEY ?? "")) throw new Error("カード払いのテストは Stripe のテストの鍵（sk_test_）のときだけ実行します");
    const r = await send("submit", { service: "bowing", locale: "ja", pageLocale: "ja", billingRegion: "jp", paymentMethod: "card", estimateTotal: 5000, bowing: { type: "bowing", pages: 5, score: "テスト曲", delivery: "threePlus" }, customer: { name, email, remarks: "テスト送信（Claude）" } });
    out(`### 運指・運弓（カード払い）${r.receipt}`);
    if (r.payment?.mode !== "card_intent") {
      out(`- 決済を開始できませんでした（${r.payment?.mode}）。管理画面「料金」→「決済の設定チェック」を確認`);
      return;
    }
    // 画面の Stripe.js がする確定を、テスト用のカードで行う（お金は動かない）。入金の記録は Stripe の Webhook で本番に届く
    const pi = r.payment.clientSecret.split("_secret_")[0];
    const res = await fetch(`https://api.stripe.com/v1/payment_intents/${pi}/confirm`, {
      method: "POST",
      headers: { Authorization: `Bearer ${env.STRIPE_KEY}`, "Content-Type": "application/x-www-form-urlencoded", "Stripe-Version": "2026-09-30.endive" },
      body: new URLSearchParams({ payment_method: "pm_card_visa", return_url: "https://example.com/return" }),
    });
    const j = await res.json();
    out(`- テストカードでの支払い: ${j.status ?? j.error?.message}`);
    out(`- 管理画面: ${r.test.adminUrl}（数秒〜数分で「入金済み」になれば成功）`);
  },
  async status() {
    const r = await send("lesson", { action: "test_summary" });
    const s = r.summary;
    out("### テストデータの状態");
    out(`- 生徒: ${s.students.length ? s.students.map((x) => `${x.name}（${x.no ?? "未承認"}・${x.status}）`).join(" ／ ") : "なし"}`);
    for (const q of s.requests) {
      out(`- 予約申請 ${q.no}: ${q.status}${q.booking ? `／確定 ${q.booking.starts_at}〜${q.booking.ends_at}（${q.booking.status}・¥${q.booking.amount}）` : ""} — ${r.adminBase}lessons/detail/?id=${q.id}`);
      for (const e of q.calendar ?? []) out(`  - 予定: ${e.summary} ${e.starts_at} → ${e.desired === "present" ? "あるべき" : "消すべき"}（${e.sync}）`);
      for (const m of q.mails ?? []) out(`  - メール: ${m.subject} → ${m.status}${m.error ? `（${m.error}）` : ""}`);
    }
    for (const x of s.submissions) out(`- 申込 ${x.receipt}（${x.kind}）: ${x.status}${x.payments ? `／支払い ${x.payments.map((p) => `${p.method}:${p.status}`).join(", ")}` : ""} — ${r.adminBase}inquiries/detail/?id=${x.id}`);
  },
};

const fn = scenarios[env.SCENARIO];
if (!fn) throw new Error(`SCENARIO が違います: ${env.SCENARIO}（${Object.keys(scenarios).join(" / ")}）`);
try {
  await fn();
  out("");
  out("テストデータは、管理画面「料金」の「テストデータを削除」で消せます。");
} finally {
  if (env.SUMMARY_FILE) appendFileSync(env.SUMMARY_FILE, `${lines.join("\n")}\n`);
}
