// レッスン予約の入力の検査・照合用の正規化・メールの文面（サーバー側）。
// 画面側の同じ規則は frontend/src/lib/lessons/rules.ts（同じ値・同じ判定であることを単体テストで確かめる）
// テストから読めるように、相対 import を持たない

export const LESSON_RULES = {
  maxCandidates: 5,
  maxDaysAhead: 60, // 今日から何日先まで選べるか（[要決定] 運営者の確認待ち。仮に 60 日）
  // レッスン提供時間（2026-12-01 運営者の決定）: 選べる範囲も初期値も 10:00〜22:00
  defaultFrom: "10:00",
  defaultTo: "22:00",
  earliest: "10:00",
  latest: "22:00",
  stepMinutes: 30,
} as const;

export const INSTRUMENTS = ["violin", "viola", "cello", "bass", "piano", "other"] as const;
export type LessonInstrument = (typeof INSTRUMENTS)[number];

/** 照合用の氏名: 全角・半角をそろえ、空白（全角を含む）と中黒を除き、英字は小文字 */
export function nameKey(name: string): string {
  return name.normalize("NFKC").replace(/[\s　・･]/g, "").toLowerCase();
}

/** 照合用の電話番号: 数字だけ。+81（国番号）は先頭の 0 に置き換える。8〜15 桁でなければ null */
export function phoneDigits(phone: string): string | null {
  const s = phone.normalize("NFKC").trim();
  let d = s.replace(/\D/g, "");
  if (/^\+?81/.test(s.replace(/[\s-]/g, "")) && d.startsWith("81")) d = `0${d.slice(2)}`;
  return /^[0-9]{8,15}$/.test(d) ? d : null;
}

/** 電話番号の中 4 桁と一致するか（090-1234-5678 なら 1234。DB の private.phone_middle と同じ） */
export function phoneMatches(digits: string, four: string): boolean {
  return digits.length >= 8 && digits.slice(-8, -4) === four;
}

const TIME = /^([01][0-9]|2[0-3]):([0-5][0-9])$/;
export function toMinutes(t: string): number {
  const m = TIME.exec(t);
  if (!m) return NaN;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** 時間帯の選択肢（10:00〜22:00 の 30 分刻み） */
export function timeOptions(): string[] {
  const out: string[] = [];
  for (let m = toMinutes(LESSON_RULES.earliest); m <= toMinutes(LESSON_RULES.latest); m += LESSON_RULES.stepMinutes) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return out;
}

export type Candidate = { day: string; from: string; to: string };

/** 日本時間の今日（YYYY-MM-DD） */
export function todayInTokyo(now: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Tokyo", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 希望日時の検査。問題があれば理由のキー、なければ null */
export function checkCandidates(list: unknown, today: string): string | null {
  if (!Array.isArray(list) || list.length < 1) return "no_candidates";
  if (list.length > LESSON_RULES.maxCandidates) return "too_many";
  const last = addDays(today, LESSON_RULES.maxDaysAhead);
  const seen = new Set<string>();
  const step = LESSON_RULES.stepMinutes;
  for (const c of list) {
    if (typeof c !== "object" || c === null) return "invalid";
    const { day, from, to } = c as Record<string, unknown>;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) return "invalid_day";
    if (day < today || day > last) return "out_of_range";
    if (seen.has(day)) return "duplicate_day";
    seen.add(day);
    if (typeof from !== "string" || typeof to !== "string") return "invalid_time";
    const f = toMinutes(from);
    const t = toMinutes(to);
    if (Number.isNaN(f) || Number.isNaN(t) || f % step || t % step) return "invalid_time";
    if (f < toMinutes(LESSON_RULES.earliest) || t > toMinutes(LESSON_RULES.latest) || f >= t) return "invalid_time";
  }
  return null;
}

/** 管理人が選べる開始時刻: レッスン時間が希望時間帯に収まる時刻（15 分刻み） */
export function startOptions(from: string, to: string, minutes: number, stepMinutes = 15): string[] {
  const out: string[] = [];
  const f = toMinutes(from);
  const t = toMinutes(to);
  for (let m = Math.ceil(f / stepMinutes) * stepMinutes; m + minutes <= t; m += stepMinutes) {
    out.push(`${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`);
  }
  return out;
}

// ── メールの文面（運営者の指示書 9 のひな形）───────────────────────
export type MailKind = "confirm" | "reschedule" | "message" | "cancel" | "move" | "offer";
export type MailInput = {
  kind: MailKind;
  locale: "ja" | "en";
  name: string;
  /** 確定: 例「2026年12月10日（木）」と「13:00〜14:00」 */
  dateLabel?: string;
  timeLabel?: string;
  lessonLabel?: string; // 例「ヴァイオリンレッスン（60分）」
  formUrl?: string; // 再調整: 予約フォームの URL
  message?: string; // その他の連絡: 管理人の文章
  /** 日時の変更: 変更前の日時（例「2026年12月10日（木） 13:00〜14:00」）。日程変更の提案では今の予約の日時 */
  oldLabel?: string;
  /** 取り消し: キャンセル料あり（1 回分として扱う） */
  charged?: boolean;
  /** 署名の下に付ける管理人の住所（2026-12-19 運営者の指示。管理画面の「自宅のレッスン場所」）。空なら付けない。
   *  確定・日時の変更・取り消しのメールだけに付く。自宅で確定するときは【レッスン場所】に入るので、呼ぶ側で空にする */
  footer?: string;
  /** 確定: レッスン場所（自宅の場所の文章、またはその他で管理人が打った場所。2026-12-19）。空なら書かない */
  placeLabel?: string;
  /** 確定: 料金（例「1,000円（初回）」「6,000円」）。空なら書かない（月額・回数券など） */
  priceLabel?: string;
  /** 確定・日時の変更: 生徒が自分で取り消し・日程の変更の依頼をするページの URL（予約ごとの合言葉つき。2026-12-21）。
   *  確定する前の確認では合言葉がまだ無いので、仮の文（LESSON_MANAGE_PLACEHOLDER）を入れ、送るときに URL に置き換える */
  manageUrl?: string;
  /** 日程変更の提案: 候補の日時（1 行に 1 件。「第1候補：…」。2026-12-24） */
  optionsLabel?: string;
  signature: string; // 管理画面の設定（未設定なら「STRAURA」）
  /** 管理画面「メールの設定」で保存した文例（日本語のメールだけ。2026-12-21）。無い種類は標準の文例 */
  templates?: Partial<Record<LessonTemplateKind, LessonMailTemplate>> | null;
};

// ── 生徒へのメールの文例（2026-12-21 運営者の指示で、管理画面「メールの設定」で直せるようにした）──
// 差し込み: {お名前} {日時} {レッスン内容} {レッスン場所} {料金} {変更前} {候補} {予約フォーム} {メッセージ} {キャンセル料} {変更・キャンセル} {署名}
// {変更・キャンセル} は、生徒が自分で取り消し・日程の変更の依頼をするページの URL（確定・日時の変更のお知らせ。2026-12-21）。
// 日程変更の提案（offer。2026-12-24）では、候補から選ぶ返事のページ（同じ URL）になる。{候補} は「第1候補：…」の並び
// 差し込む値が空の行は、行ごと外す（例: 料金の無い月額の生徒の【料金】の行）。
// 標準の文例は運営者が決めた文面（確定 2026-12-20）。frontend/src/admin/lessons/mailTemplates.ts と同じにそろえる（テストで確かめる）
export type LessonTemplateKind = "confirm" | "move" | "cancel" | "reschedule" | "offer";
export type LessonMailTemplate = { subject: string; body: string };
export const LESSON_MAIL_DEFAULTS: Record<LessonTemplateKind, LessonMailTemplate> = {
  confirm: {
    subject: "【STRAURA】レッスン日時確定のお知らせ",
    body: "{お名前}さま\n\nご希望の日程から、レッスンの日時が決まりましたのでお知らせします。\n\n【レッスン日時】{日時}\n【レッスン内容】{レッスン内容}\n【レッスン場所】{レッスン場所}\n【料金】{料金}\n\nご都合が悪くなった場合は、お早めにご連絡ください。\n日付けが当日となってからのキャンセルは、1回分として扱わせていただきます。\n\n日程の変更・キャンセルはこちらから：\n{変更・キャンセル}\n\nお会いできることを楽しみにしております！\n当日はどうぞよろしくお願いいたします。\n\n{署名}",
  },
  move: {
    subject: "【STRAURA】レッスン日時変更のお知らせ",
    body: "{お名前}さま\n\n以下のとおり、レッスンの日時を変更いたしました。\n\n【変更前】{変更前}\n【変更後】{日時}\n【レッスン内容】{レッスン内容}\n\n{メッセージ}\n\n日程の変更・キャンセルはこちらから：\n{変更・キャンセル}\n\n当日はどうぞよろしくお願いいたします。\n\n{署名}",
  },
  cancel: {
    subject: "【STRAURA】レッスン取り消しのお知らせ",
    body: "{お名前}さま\n\n{日時} のレッスンを取り消しました。\n{キャンセル料}\n\n{メッセージ}\n\n{署名}",
  },
  reschedule: {
    subject: "【STRAURA】レッスン日程の再調整について",
    body: "{お名前}さま\n\nレッスンのお申し込みありがとうございます。\n\nご希望いただいた日程を確認いたしましたが、あいにく今回の候補日時では調整が難しい状況です。\n\n恐れ入りますが、以下のページより、改めてご都合のよい日時をお知らせいただけますでしょうか。\n\n【日時のご希望はこちら】\n{予約フォーム}\n\nお手数をおかけしますが、どうぞよろしくお願いいたします。\n\n{署名}",
  },
  offer: {
    subject: "【STRAURA】レッスン日程変更のお願い",
    body: "{お名前}さま\n\nレッスンの日時を変更させていただきたく、ご連絡いたしました。\nご都合のよい日時を、下の候補からお選びください。\n\n【今のご予約】{変更前}\n\n【候補の日時】\n{候補}\n\n{メッセージ}\n\nお返事はこちらから：\n{変更・キャンセル}\n\n候補を選ぶと、その日時に決まります。どれも合わない場合は、同じページからご希望の日をお送りください。\n新しい日時が決まるまで、今のご予約はそのまま残ります。\n\nお手数をおかけしますが、どうぞよろしくお願いいたします。\n\n{署名}",
  },
};

/** 文例に値を差し込む。値が空の差し込みがある行は行ごと外し、空行が 3 つ以上続けば 2 つにする。
 *  外した行のすぐ上が「〜こちらから：」のようにコロンで終わる見出しの行なら、その行も外す（値の無い見出しだけが残らないように） */
export function fillLessonTemplate(text: string, values: Record<string, string>): string {
  const token = /\{([^{}\n]+)\}/g;
  const lines: string[] = [];
  for (const line of text.replace(/\r\n?/g, "\n").split("\n")) {
    const names = [...line.matchAll(token)].map((m) => m[1]);
    if (names.some((n) => Object.hasOwn(values, n) && !values[n].trim())) {
      if (lines.length && /[：:]\s*$/.test(lines[lines.length - 1])) lines.pop();
      continue;
    }
    lines.push(line);
  }
  return lines
    .join("\n")
    .replace(token, (all, n: string) => (Object.hasOwn(values, n) ? values[n].trim() : all))
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

// ── 生徒が自分で取り消し・日程の変更の依頼をするページ（2026-12-21）────────────
/** 合言葉の形（UUID）。形の違うものはデータベースに問い合わせない */
export const MANAGE_TOKEN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** 予約の管理ページの URL（例 https://straura.jp/ja/lessons/manage/?t=<合言葉>） */
export function lessonManageUrl(siteUrl: string, locale: "ja" | "en", token: string): string {
  return `${siteUrl.replace(/\/$/, "")}/${locale}/lessons/manage/?t=${token}`;
}

/** 確定する前の確認の文面に入れる仮の文。送るときに、管理人が直した文面の中でも本物の URL に置き換える */
export const LESSON_MANAGE_PLACEHOLDER = {
  ja: "（確定すると、ここに変更・キャンセルのリンクが入ります）",
  en: "(The link to change or cancel will be added here when the lesson is confirmed)",
} as const;

/** 日程変更の提案の確認の文面に入れる仮の文（管理画面に合言葉を出さないため。送るときに本物の URL に置き換える） */
export const LESSON_OFFER_PLACEHOLDER = {
  ja: "（送るときに、ここに返事のページのリンクが入ります）",
  en: "(The link to reply will be added here when you send this)",
} as const;

/** 仮の文を本物の URL に置き換える（日本語・英語のどちらの仮の文も） */
export function withManageLink(text: string, url: string): string {
  return [LESSON_MANAGE_PLACEHOLDER.ja, LESSON_MANAGE_PLACEHOLDER.en, LESSON_OFFER_PLACEHOLDER.ja, LESSON_OFFER_PLACEHOLDER.en].reduce((s, p) => s.split(p).join(url), text);
}

// ── 管理人からの日程変更の提案（2026-12-24）──────────────────────────
export type OfferOption = { day: string; start: string };

/** 候補の検査（1〜5 件・60 日以内・レッスン提供時間の中・同じ日時の重なりなし）。問題があれば理由のキー、なければ null。
 *  過ぎた時刻・今と同じ日時・ほかの予約との重なりは、データベース（private.lesson_offer_create）で確かめる */
export function checkOfferOptions(list: unknown, minutes: number, today: string): string | null {
  if (!Array.isArray(list) || list.length < 1 || list.length > LESSON_RULES.maxCandidates) return "offer_invalid";
  const last = addDays(today, LESSON_RULES.maxDaysAhead);
  const seen = new Set<string>();
  for (const o of list) {
    if (typeof o !== "object" || o === null) return "offer_invalid";
    const { day, start } = o as Record<string, unknown>;
    if (typeof day !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(Date.parse(`${day}T00:00:00Z`))) return "offer_invalid";
    if (typeof start !== "string" || Number.isNaN(toMinutes(start))) return "offer_invalid";
    if (day < today || day > last) return "offer_past";
    if (toMinutes(start) < toMinutes(LESSON_RULES.earliest) || toMinutes(start) + minutes > toMinutes(LESSON_RULES.latest)) return "out_of_hours";
    const key = `${day} ${start}`;
    if (seen.has(key)) return "offer_invalid";
    seen.add(key);
  }
  return null;
}

/** 候補の並び（第1候補から。1 行に 1 件） */
export function offerOptionsLabel(options: OfferOption[], minutes: number, locale: "ja" | "en"): string {
  return options
    .map((o, i) => {
      const s = new Date(`${o.day}T${o.start}:00+09:00`);
      const l = confirmLabels(s.toISOString(), new Date(s.getTime() + minutes * 60000).toISOString(), minutes, "other", locale);
      return `${locale === "ja" ? `第${i + 1}候補：` : `Choice ${i + 1}: `}${l.dateLabel} ${l.timeLabel}`;
    })
    .join("\n");
}

/** 初回のレッスンの料金（円・税込み）。データベースの private.lesson_first_price() と同じ額 */
export const LESSON_FIRST_PRICE = 1000;

/** 確定のメールの【料金】: 初回は「1,000円（初回）」、それ以外は 1 回の額。額が無い（月額・回数券）なら空 */
export function lessonPriceLabel(locale: "ja" | "en", first: boolean, amount: number | null | undefined): string {
  const yen = (n: number) => (locale === "ja" ? `${n.toLocaleString("ja-JP")}円` : `¥${n.toLocaleString("en-US")}`);
  if (first) return locale === "ja" ? `${yen(LESSON_FIRST_PRICE)}（初回）` : `${yen(LESSON_FIRST_PRICE)} (first lesson)`;
  return amount && amount > 0 ? yen(amount) : "";
}

// 「【見出し】値」の 1 行。値が複数行なら 2 行目からはそのまま下に続ける（運営者の文面の形。2026-12-20）
function labelLine(label: string, value: string): string {
  const v = value.trim();
  return v ? `${label}${v}` : "";
}

// 確定のメールは運営者が決めた文面（2026-12-20）。宛名は「〇〇さま」、署名は管理画面の設定をそのまま付ける
export function buildLessonMail(i: MailInput): { subject: string; body: string } {
  const foot = (i.footer ?? "").trim();
  const sig = `\n\n${i.signature.trim() || "STRAURA"}${foot && ["confirm", "move", "cancel"].includes(i.kind) ? `\n${foot}` : ""}`;
  const place = (i.placeLabel ?? "").trim();
  const price = (i.priceLabel ?? "").trim();
  const manage = (i.manageUrl ?? "").trim();
  if (i.locale === "en") {
    const hello = `Dear ${i.name},\n\n`;
    // 生徒が自分で取り消し・日程の変更の依頼をするページ（日本語の文例の {変更・キャンセル} と同じ）
    const manageEn = manage ? `\n\nTo change or cancel your lesson:\n${manage}` : "";
    if (i.kind === "confirm") {
      const lines = [labelLine("[Date and time] ", `${i.dateLabel} ${i.timeLabel}`), labelLine("[Lesson] ", i.lessonLabel ?? ""), labelLine("[Place] ", place), labelLine("[Fee] ", price)].filter(Boolean).join("\n");
      return { subject: "[STRAURA] Your lesson is confirmed", body: `${hello}We have set your lesson from the dates you suggested.\n\n${lines}\n\nIf anything comes up, please let us know as early as possible.\nCancellations made on the day of the lesson are counted as one lesson.${manageEn}\n\nWe look forward to seeing you.${sig}` };
    }
    if (i.kind === "reschedule") return { subject: "[STRAURA] About rescheduling your lesson", body: `${hello}Thank you for your lesson request.\nUnfortunately, we are unable to arrange a lesson on the dates you suggested.\n\nCould you please let us know other dates that suit you using the page below?\n\n[Send your preferred dates]\n${i.formUrl}\n\nWe apologise for the inconvenience.${sig}` };
    if (i.kind === "cancel") return { subject: "[STRAURA] Your lesson has been cancelled", body: `${hello}Your lesson on ${i.dateLabel} ${i.timeLabel} has been cancelled.${i.charged ? "\nAs this cancellation was made on the day of the lesson, it will be counted as one lesson." : ""}${i.message ? `\n\n${i.message}` : ""}${sig}` };
    if (i.kind === "move") return { subject: "[STRAURA] Your lesson time has changed", body: `${hello}Your lesson has been moved to the following date and time.\n\n[Before]\n${i.oldLabel}\n\n[New date and time]\n${i.dateLabel}\n${i.timeLabel}\n\n[Lesson]\n${i.lessonLabel}${i.message ? `\n\n${i.message}` : ""}${manageEn}\n\nWe look forward to seeing you.${sig}` };
    if (i.kind === "offer") {
      const note = i.message?.trim() ? `\n\n${i.message.trim()}` : "";
      return { subject: "[STRAURA] Could we move your lesson?", body: `${hello}We would like to change the date and time of your lesson.\nPlease choose the time that suits you best from the choices below.\n\n[Your current booking]\n${i.oldLabel}\n\n[Proposed times]\n${i.optionsLabel ?? ""}${note}${manage ? `\n\nPlease reply here:\n${manage}` : ""}\n\nWhen you choose a time, your lesson moves to it. If none of them suits you, you can send your own preferred dates from the same page.\nYour current booking stays in place until the new time is set.\n\nThank you for your understanding.${sig}` };
    }
    return { subject: "[STRAURA] Message about your lesson", body: `${hello}${i.message ?? ""}${sig}` };
  }
  // 日本語: 文例（保存したもの、無ければ標準）に差し込む。「その他の連絡」は管理人の文章そのまま
  if (i.kind === "message") return { subject: "【STRAURA】レッスンについてのご連絡", body: `${i.name}さま\n\n${i.message ?? ""}${sig}` };
  const tpl = i.templates?.[i.kind] ?? LESSON_MAIL_DEFAULTS[i.kind];
  const values: Record<string, string> = {
    お名前: i.name,
    日時: i.dateLabel && i.timeLabel ? `${i.dateLabel} ${i.timeLabel}` : "",
    レッスン内容: i.lessonLabel ?? "",
    レッスン場所: place,
    料金: price,
    変更前: i.oldLabel ?? "",
    候補: i.optionsLabel ?? "",
    予約フォーム: i.formUrl ?? "",
    メッセージ: i.message ?? "",
    キャンセル料: i.kind === "cancel" && i.charged ? "日付けが当日となってからのキャンセルのため、今回は1回分として扱わせていただきます。" : "",
    "変更・キャンセル": i.kind === "confirm" || i.kind === "move" || i.kind === "offer" ? manage : "",
    署名: sig.trim(),
  };
  // 件名・本文が空になったら標準の文例を使う（空のメールを生徒に送らない）
  return {
    subject: fillLessonTemplate(tpl.subject, values) || fillLessonTemplate(LESSON_MAIL_DEFAULTS[i.kind].subject, values),
    body: fillLessonTemplate(tpl.body, values) || fillLessonTemplate(LESSON_MAIL_DEFAULTS[i.kind].body, values),
  };
}

const INSTRUMENT_LABELS: Record<LessonInstrument, { ja: string; en: string }> = {
  violin: { ja: "ヴァイオリン", en: "Violin" },
  viola: { ja: "ヴィオラ", en: "Viola" },
  cello: { ja: "チェロ", en: "Cello" },
  bass: { ja: "コントラバス", en: "Double bass" },
  piano: { ja: "ピアノ", en: "Piano" },
  other: { ja: "", en: "" },
};

/** 確定メールの日時・内容の表示（日本時間） */
export function confirmLabels(startsAt: string, endsAt: string, minutes: number, instrument: string, locale: "ja" | "en") {
  const s = new Date(startsAt);
  const e = new Date(endsAt);
  const date = new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-US", { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric", weekday: locale === "ja" ? "short" : "long" }).format(s);
  const hm = (d: Date) => new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Tokyo", hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).format(d);
  const inst = INSTRUMENT_LABELS[(INSTRUMENTS as readonly string[]).includes(instrument) ? (instrument as LessonInstrument) : "other"][locale];
  return {
    dateLabel: locale === "ja" ? date.replace(/\((.)\)/, "（$1）") : date,
    timeLabel: `${hm(s)}〜${hm(e)}`.replace("〜", locale === "ja" ? "〜" : "–"),
    lessonLabel: locale === "ja" ? `${inst}レッスン（${minutes}分）` : `${inst ? `${inst} lesson` : "Lesson"} (${minutes} min)`,
  };
}

// ── 管理人への通知（新規登録・予約申請）。個人情報は載せず、その申請の管理画面へのリンクと、やることを書く ──
export type LessonNotify =
  | { kind: "register"; url: string; at: Date }
  | { kind: "request"; url: string; at: Date; requestNo: string; matched: boolean; days: number };

export function buildLessonNotifyMail(n: LessonNotify): { subject: string; text: string } {
  const jst = new Date(n.at.getTime() + 9 * 3600 * 1000).toISOString().replace("T", " ").slice(0, 16);
  const foot = ["", "※ このメールには個人情報を載せていません。内容は上の管理画面で確認してください。"];
  if (n.kind === "register") {
    return {
      subject: "[STRAURA] 新規生徒の登録申請が届きました",
      text: [
        "レッスンの新規生徒の登録申請が届きました。",
        `受付日時: ${jst}（日本時間）`,
        "",
        "▼ この申請を開く（管理画面）",
        n.url,
        "",
        "【やること】",
        "1. 上のリンクを開き、氏名・連絡先・楽器・備考を確認する",
        "2. 契約（プラン・単価または月額・標準のレッスン時間・開始日）を入れる",
        "3.「承認して生徒番号を発行」を押す（生徒番号 ST-xxxx が付き、予約できるようになる）",
        "4. 承認したことを生徒に連絡する（承認のお知らせメールは未対応のため、今は手動）",
        "   受け付けない場合は「却下」を押す",
        ...foot,
      ].join("\n"),
    };
  }
  return {
    subject: `[STRAURA] レッスンの予約申請が届きました（${n.requestNo}${n.matched ? "" : "・未照合"}）`,
    text: [
      `レッスンの予約申請が届きました（希望日 ${n.days} 日）。`,
      `申請番号: ${n.requestNo}`,
      `受付日時: ${jst}（日本時間）`,
      n.matched ? "照合: 登録済みの生徒と一致しました" : "照合: 一致しませんでした（未照合。氏名か電話番号の 4 桁が登録と違います）",
      "",
      "▼ この申請を開く（管理画面）",
      n.url,
      "",
      "【やること】",
      ...(n.matched
        ? [
            "1. 上のリンクを開き、カレンダーで青い日（希望日）を押して希望時間帯を確認する",
            "2. 開始時刻を選ぶ（重なる予約があれば警告が出る）",
            "3.「確定する」→ メールの文面を確認・修正 →「送信して実行」",
            "   都合が合わなければ「再調整を依頼」、それ以外の連絡は「その他の連絡」",
          ]
        : [
            "1. 上のリンクを開き、入力された氏名と 4 桁を確認する",
            "2. 本人と確認できたら「この生徒につなぐ」→ 通常の予約申請として回答する",
            "3. 心当たりがなければ、そのままにする（Apple カレンダーにも入っていません）",
          ]),
      ...foot,
    ].join("\n"),
  };
}
