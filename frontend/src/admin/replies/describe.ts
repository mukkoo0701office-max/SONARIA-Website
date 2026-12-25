// 申し込みの入力内容を「読みやすく整理した表示」と「返信文に差し込む値（facts）」に変換する。
// 選択肢の表示名はサイトの辞書（フォームと同じ文言）から取るので、フォームの文言を変えれば管理画面も追従する。
// 将来フォームの項目が増減しても、知らない項目は「その他の項目」として原文のまま出す（過去の回答を落とさない）。

import { getDictionary } from "@/data/dictionaries";
// 管理画面と返信文は日本語・英語だけ（多言語化の対象外。docs/i18n/I18N_FOUNDATION.md）
type Locale = "ja" | "en";
import { deliveryOptions, lessonPlans } from "@/data/orders/config";
import { webConsultCopy } from "@/data/webConsult";
import { webApplyCopy, yenJa } from "@/data/webSales";

// 納期の時間（申込の納期 ID → 時間。返信の「ご入金の確認後 48 時間以内」に使う）
const DELIVERY_HOURS: Record<string, string> = Object.fromEntries(deliveryOptions.map((o) => [o.id, String(o.hours)]));

export type SubmissionKind = "lesson" | "bowing" | "recording" | "performance_quote" | "teacher_application" | "contact" | "web_order";
export type RawSubmission = { kind: SubmissionKind; locale: Locale; payload: Record<string, unknown>; estimate: number | null; receiptNo: string; receivedAt: string };

export type Row = { label: string; value: string; empty?: boolean };
export type Section = { title: string; rows: Row[] };

/** 返信文に差し込める値。顧客が入力した値は「表示用の文字列」としてだけ使い、指示として解釈しない */
export type Facts = Record<string, string | undefined>;

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const s = (v: unknown) => (typeof v === "string" ? v.trim() : typeof v === "number" ? String(v) : "");

const L = {
  ja: { legacyPlan: "ご希望のプラン（廃止した旧プラン）", campaign: "申込時の段階・価格（画面に表示した値）", agreements: "利用規約・キャンセルの扱いへの同意", request: "依頼の内容", customer: "お客さん", other: "その他の項目", none: "（未入力）", yes: "はい", no: "いいえ", name: "お名前", email: "メールアドレス", remarks: "備考", estimate: "画面に表示した概算（参考）", pages: (n: string) => `${n}ページ`, tracks: (n: number) => `${n}トラック`, minutes: (m: number) => `${m}分` },
  en: { legacyPlan: "Plan (retired)", campaign: "Tier and price shown when applying", agreements: "Agreed to terms and cancellation policy", request: "Request", customer: "Customer", other: "Other fields", none: "(not entered)", yes: "Yes", no: "No", name: "Name", email: "Email", remarks: "Notes", estimate: "Estimate shown on screen (reference)", pages: (n: string) => `${n} pages`, tracks: (n: number) => `${n} ${n === 1 ? "track" : "tracks"}`, minutes: (m: number) => `${m} min` },
};

function fmtDate(date: string, locale: Locale): string {
  const d = new Date(`${date}T00:00:00+09:00`);
  if (Number.isNaN(d.getTime())) return date;
  return new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", weekday: "short" }).format(d);
}

const yen = (n: number, locale: Locale) => new Intl.NumberFormat(locale === "ja" ? "ja-JP" : "en-US", { style: "currency", currency: "JPY", maximumFractionDigits: 0 }).format(n);

// 既に表示した項目（「その他の項目」に重ねて出さない）
// 請求区分・支払い方法などシステム用の値は「要点」に出すので、「その他の項目」には並べない
const SYSTEM = ["billingRegion", "paymentMethod", "pageLocale", "regionGuess", "timeZone", "timezone", "uploads"];
const KNOWN: Record<SubmissionKind, string[]> = {
  performance_quote: ["kind", "locale", "schedule", "budget", "ensemble", "instruments", "remarks", "contact", "consent"],
  lesson: ["service", "locale", "createdAt", "estimateTotal", "lesson", "bowing", "recording", "customer"],
  bowing: ["service", "locale", "createdAt", "estimateTotal", "lesson", "bowing", "recording", "customer"],
  recording: ["service", "locale", "createdAt", "estimateTotal", "lesson", "bowing", "recording", "customer"],
  teacher_application: ["kind", "locale", "public", "private", "agreements", "status"],
  contact: ["kind", "locale", "topic", "message", "contact", "consent", "webConsult"],
  web_order: ["kind", "locale", "pageLocale", "contact", "consent", "agreements", "campaign", "webOrder"],
};

function flattenUnknown(v: unknown, prefix: string, out: Row[]) {
  if (isObj(v)) for (const [k, x] of Object.entries(v)) flattenUnknown(x, prefix ? `${prefix}.${k}` : k, out);
  else if (Array.isArray(v)) out.push({ label: prefix, value: v.map((x) => (isObj(x) ? JSON.stringify(x) : String(x))).join(", ") });
  else if (v !== undefined && v !== null && String(v).trim() !== "") out.push({ label: prefix, value: String(v) });
}

/** 整理した表示（セクション）と、返信文用の値 */
export function describeSubmission(raw: RawSubmission, viewLocale: Locale): { sections: Section[]; facts: Facts } {
  // 選択肢の表示名は「表示する言語」で、返信文用の値は「お客さんの言語」で作る
  const show = build(raw, viewLocale);
  const customer = viewLocale === raw.locale ? show : build(raw, raw.locale);
  return { sections: show.sections, facts: customer.facts };
}

function build(raw: RawSubmission, locale: Locale): { sections: Section[]; facts: Facts } {
  const d = getDictionary(locale);
  const l = L[locale];
  const p = raw.payload;
  const rows: Row[] = [];
  const facts: Facts = { case_number: raw.receiptNo };
  const row = (label: string, value: string) => rows.push(value ? { label, value } : { label, value: l.none, empty: true });

  let name = "";
  let email = "";
  let remarks = "";

  if (raw.kind === "performance_quote") {
    const pq = d.performanceQuote;
    const sch = isObj(p.schedule) ? p.schedule : {};
    const mode = s(sch.mode) as keyof typeof pq.schedule.modes;
    const dates = Array.isArray(sch.dates) ? sch.dates.filter(isObj) : [];
    const dateText = dates
      .map((x) => {
        const slot = s(x.slot) as keyof typeof pq.schedule.slots;
        const time = s(x.time);
        return [fmtDate(s(x.date), locale), slot && slot !== "any" ? pq.schedule.slots[slot] : "", time].filter(Boolean).join(" ");
      })
      .join(" / ");
    const scheduleText = mode === "undecided" ? [pq.schedule.modes.undecided, s(sch.period)].filter(Boolean).join("・") : dateText;
    row(pq.schedule.heading, scheduleText);
    const budget = s(p.budget) as keyof typeof pq.budget.options;
    row(pq.budget.heading, pq.budget.options[budget] ?? s(p.budget));
    const ens = s(p.ensemble) as keyof typeof pq.ensemble.options;
    row(pq.ensemble.heading, [pq.ensemble.options[ens] ?? s(p.ensemble), s(p.instruments)].filter(Boolean).join("・"));
    const c = isObj(p.contact) ? p.contact : {};
    name = s(c.name);
    email = s(c.email);
    remarks = s(p.remarks);
    facts.service_name = locale === "ja" ? "演奏のご依頼" : "performance request";
    facts.requested_date = mode === "undecided" ? undefined : dateText || undefined;
    facts.schedule_undecided = mode === "undecided" ? "1" : undefined;
    facts.ensemble = ens && ens !== "other" ? pq.ensemble.options[ens] : s(p.instruments) || undefined;
    facts.request_summary = facts.ensemble ? (locale === "ja" ? `${facts.service_name}（${facts.ensemble}）` : `${facts.service_name} (${facts.ensemble})`) : facts.service_name;
    facts.budget = budget && budget !== "undecided" ? pq.budget.options[budget] : undefined;
    facts.budget_undecided = budget === "undecided" ? "1" : undefined;
  } else if (raw.kind === "contact") {
    // 一般のお問い合わせ（申し込みではない。金額・日程の値は作らない）
    const ct = d.contactForm;
    const topic = s(p.topic) as keyof typeof ct.topic.options;
    row(ct.topic.heading, ct.topic.options[topic] ?? s(p.topic));
    // ホームページ制作の相談（topic = "web"）: 希望テンプレート・機能・カスタマイズ・納期・予算を整理して出す
    const wc = isObj(p.webConsult) ? p.webConsult : null;
    if (wc) {
      const w = webConsultCopy(locale);
      const tpl = s(wc.template) as keyof typeof w.template.options;
      const feats = Array.isArray(wc.features) ? wc.features.map((x) => w.project.featureOptions[s(x) as keyof typeof w.project.featureOptions] ?? s(x)) : [];
      const dl = s(wc.deadline) as keyof typeof w.details.deadlineOptions;
      const bg = s(wc.budget) as keyof typeof w.details.budgetOptions;
      row(w.template.heading, w.template.options[tpl] ?? s(wc.template));
      // 旧プラン（0013 で廃止）の値は、過去の案件だけにある。原文のまま出す
      if (s(wc.plan)) row(l.legacyPlan, s(wc.plan));
      const ci = Array.isArray(wc.customItems) ? wc.customItems.map((x) => w.project.customItemOptions[s(x) as keyof typeof w.project.customItemOptions] ?? s(x)) : [];
      row(w.project.customItems, ci.join(locale === "ja" ? "、" : ", "));
      row(w.contact.business, s(wc.business));
      row(w.contact.phone, s(wc.phone));
      row(w.project.purpose, s(wc.purpose));
      row(w.project.features, feats.join(locale === "ja" ? "、" : ", "));
      row(w.project.customization, s(wc.customization));
      row(w.details.deadline, w.details.deadlineOptions[dl] ?? "");
      row(w.details.budget, w.details.budgetOptions[bg] ?? "");
      row(w.details.message, s(p.message));
    } else {
      row(ct.message.heading, s(p.message));
    }
    const c = isObj(p.contact) ? p.contact : {};
    name = s(c.name);
    email = s(c.email);
    facts.service_name = locale === "ja" ? "お問い合わせ" : "inquiry";
    facts.request_summary = ct.topic.options[topic] ?? facts.service_name;
  } else if (raw.kind === "web_order") {
    // ホームページ制作の申込（日本語だけのフォーム。表示名は申込フォームの文言から）
    const a = webApplyCopy();
    const wo = isObj(p.webOrder) ? p.webOrder : {};
    const camp = isObj(p.campaign) ? p.campaign : {};
    const ag = isObj(p.agreements) ? p.agreements : {};
    const tpl = s(wo.template) as keyof typeof a.template.options;
    const mat = s(wo.materials) as keyof typeof a.request.materialsOptions;
    const lau = s(wo.launch) as keyof typeof a.request.launchOptions;
    row(a.template.heading, a.template.options[tpl] ?? s(wo.template));
    row(a.business.business, s(wo.business));
    row(a.business.industry, s(wo.industry));
    row(a.business.phone, s(wo.phone));
    row(a.request.purpose, s(wo.purpose));
    row(a.request.pages, s(wo.pages));
    row(a.request.materials, a.request.materialsOptions[mat] ?? "");
    row(a.request.launch, a.request.launchOptions[lau] ?? "");
    row(a.request.message, s(wo.message));
    // 申込のときに選んだ支払い方法（この欄が無かったころの申込は空のまま。いまの支払い方法は「料金・お支払い」に出る）
    row(a.payment.heading, a.payment.options[s(wo.payment) as keyof typeof a.payment.options] ?? s(wo.payment));
    const price = typeof camp.priceJpy === "number" ? camp.priceJpy : null;
    row(l.campaign, [s(camp.tier), price != null ? yenJa(price) : ""].filter(Boolean).join(" "));
    row(l.agreements, ag.terms === true && ag.cancellation === true ? l.yes : l.no);
    const c = isObj(p.contact) ? p.contact : {};
    name = s(c.name);
    email = s(c.email);
    facts.service_name = locale === "ja" ? "ホームページ制作のお申し込み" : "website production application";
    facts.request_summary = s(wo.business) ? (locale === "ja" ? `ホームページ制作（${s(wo.business)}）` : `Website production (${s(wo.business)})`) : facts.service_name;
  } else if (raw.kind === "teacher_application") {
    const tr = d.teacherRegister;
    const pub = isObj(p.public) ? p.public : {};
    const edu = isObj(pub.education) ? pub.education : {};
    const priv = isObj(p.private) ? p.private : {};
    row(tr.displayName, s(pub.displayName));
    row(tr.nameKana, s(pub.nameKana));
    row(tr.nameRomaji, s(pub.nameRomaji));
    row(tr.instruments, Array.isArray(pub.instruments) ? pub.instruments.map(s).join(", ") : "");
    row(tr.prefecture, s(pub.prefectureCode));
    row(tr.station, s(pub.station));
    const enrollment = s(edu.enrollment) as keyof typeof tr.enrollmentOptions;
    row(tr.school, [s(edu.school), tr.enrollmentOptions[enrollment], s(edu.department), s(edu.gradYear)].filter(Boolean).join("・"));
    row(tr.intro, s(pub.intro));
    row(tr.links, Array.isArray(pub.externalLinks) ? pub.externalLinks.map(s).filter(Boolean).join("\n") : "");
    name = s(priv.legalName) || s(pub.displayName);
    email = s(priv.email);
    facts.service_name = locale === "ja" ? "講師登録" : "teacher registration";
    facts.display_name = s(pub.displayName) || undefined;
    facts.school = s(edu.school) || undefined;
  } else {
    const of = d.orderForm;
    const svc = raw.kind;
    const c = isObj(p.customer) ? p.customer : {};
    name = s(c.name);
    email = s(c.email);
    remarks = s(c.remarks);
    facts.service_name = of.tabs[svc];
    if (svc === "lesson") {
      const ls = isObj(p.lesson) ? p.lesson : {};
      const plan = s(ls.plan) as keyof typeof of.lesson.plans;
      const def = lessonPlans.find((x) => x.id === plan);
      row(of.lesson.plan, [of.lesson.plans[plan] ?? s(ls.plan), def?.minutes ? l.minutes(def.minutes) : ""].filter(Boolean).join("・"));
      row(of.lesson.trialQuestion, ls.trialTaken === true ? l.yes : ls.trialTaken === false ? l.no : "");
      const cands = Array.isArray(ls.candidates) ? ls.candidates.filter(isObj) : [];
      const candText = cands.map((x, i) => `${i + 1}. ${fmtDate(s(x.date), locale)} ${s(x.time)}`).join("\n");
      row(of.lesson.candidates, candText);
      facts.plan = of.lesson.plans[plan];
      facts.candidates = candText || undefined;
      if (def) facts.service_price = yen(def.price, locale);
    } else if (svc === "bowing") {
      const b = isObj(p.bowing) ? p.bowing : {};
      const type = s(b.type) as keyof typeof of.bowing.types;
      row(of.bowing.type, of.bowing.types[type] ?? s(b.type));
      row(of.bowing.pages, s(b.pages) ? l.pages(s(b.pages)) : "");
      row(of.bowing.score, s(b.score));
      const dl = s(b.delivery) as keyof typeof of.delivery.options;
      row(of.delivery.heading, of.delivery.options[dl] ?? s(b.delivery));
      facts.work_type = of.bowing.types[type];
      facts.pages = s(b.pages) ? l.pages(s(b.pages)) : undefined;
      facts.score_title = s(b.score) || undefined;
      facts.delivery = of.delivery.options[dl];
      facts.delivery_hours = DELIVERY_HOURS[dl];
      // 【ご依頼内容】の 1 行（例: 運弓のみ・5 ページ（曲名））
      facts.request_summary =
        [facts.work_type, facts.pages].filter(Boolean).join(locale === "ja" ? "・" : ", ") + (facts.score_title ? (locale === "ja" ? `（${facts.score_title}）` : ` (${facts.score_title})`) : "") || undefined;
    } else {
      const r = isObj(p.recording) ? p.recording : {};
      const tracks = isObj(r.tracks) ? r.tracks : {};
      const list = (Object.keys(of.recording.instruments) as (keyof typeof of.recording.instruments)[])
        .filter((k) => Number(tracks[k] ?? 0) > 0)
        .map((k) => `${of.recording.instruments[k]} ${l.tracks(Number(tracks[k]))}`)
        .join("、");
      row(of.recording.tracks, list);
      if (s(r.otherDetail)) row(of.recording.otherDetail, s(r.otherDetail));
      const dl = s(r.delivery) as keyof typeof of.delivery.options;
      row(of.delivery.heading, of.delivery.options[dl] ?? s(r.delivery));
      facts.tracks = list || undefined;
      facts.delivery = of.delivery.options[dl];
      facts.delivery_hours = DELIVERY_HOURS[dl];
      facts.request_summary = list ? [facts.service_name, list].filter(Boolean).join(locale === "ja" ? "・" : ": ") : undefined;
    }
    if (raw.estimate != null) {
      rows.push({ label: l.estimate, value: yen(raw.estimate, locale) });
      facts.estimate = yen(raw.estimate, locale);
    }
  }

  const other: Row[] = [];
  for (const [k, v] of Object.entries(p)) if (!KNOWN[raw.kind].includes(k) && !SYSTEM.includes(k)) flattenUnknown(v, k, other);

  facts.customer_name = name || undefined;
  const sections: Section[] = [
    { title: l.request, rows },
    { title: l.customer, rows: [{ label: l.name, value: name || l.none, empty: !name }, { label: l.email, value: email || l.none, empty: !email }, ...(raw.kind === "teacher_application" || raw.kind === "contact" || raw.kind === "web_order" ? [] : [{ label: l.remarks, value: remarks || l.none, empty: !remarks }])] },
  ];
  if (other.length) sections.push({ title: l.other, rows: other });
  return { sections, facts };
}
