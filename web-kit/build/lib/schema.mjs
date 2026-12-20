// content.js の「形」の決まりと、その検査。
// 決まりはこのファイルの SCHEMA にまとめてある。部品（セクション）を足すときは、ここと render.mjs の両方に書く。
import fs from "node:fs";
import path from "node:path";

export const MAX_PAGES = 5;
export const TEMPLATES = ["classic", "modern", "natural"];
// 配色はデザインごとに用意したものだけ。いまは各デザインに 1 つ（default）
export const PALETTES = { classic: ["default"], modern: ["default"], natural: ["default"] };
// ホームのいちばん上（hero）の型。"" はデザインごとの決まった形
//   split … 左に文・右に写真 / center … 中央寄せ＋丸く抜いた写真 / cover … 全幅の写真に大きな見出し
export const HERO_STYLES = ["split", "center", "cover"];
// 予定（events）の過ぎた分の扱い・時間割（timetable）の空き・作品（works）の種類・予約フォームの電話の欄
export const PAST_MODES = ["show", "hide"];
export const SLOT_STATUS = ["open", "few", "full"];
export const WORK_KINDS = ["audio", "video", "score", "text"];
export const PHONE_MODES = ["none", "optional", "required"];
// 構造化データ（JSON-LD）の @type。迷ったら LocalBusiness
export const BUSINESS_TYPES = [
  "LocalBusiness", "MusicSchool", "School", "EducationalOrganization", "HairSalon", "BeautySalon", "DaySpa", "HealthAndBeautyBusiness",
  "CafeOrCoffeeShop", "Restaurant", "Bakery", "Store", "ProfessionalService", "AccountingService", "LegalService",
  "MedicalClinic", "Dentist", "SportsActivityLocation", "ExerciseGym", "LodgingBusiness", "PerformingGroup", "Organization",
];

// ---------- 項目の種類 ----------
const S = (o = {}) => ({ kind: "string", ...o });          // 文字
const P = (o = {}) => ({ kind: "paragraphs", ...o });      // 文字、または段落ごとの文字の一覧
const N = (o = {}) => ({ kind: "number", ...o });          // 数字（0 以上の整数）
const IMG = (o = {}) => ({ kind: "image", ...o });         // 写真のファイル名（images/ の中）
const URL_ = (o = {}) => ({ kind: "url", ...o });          // https:// で始まる URL
const EMAIL = (o = {}) => ({ kind: "email", ...o });
const DATE = (o = {}) => ({ kind: "date", ...o });         // 2027-03-20 の形
const ENUM = (values, o = {}) => ({ kind: "enum", values, ...o });
const COLOR = (o = {}) => ({ kind: "color", ...o });       // #RRGGBB
const LINK = (o = {}) => ({ kind: "link", ...o });         // { label, page } か { label, url }
const OBJ = (fields, o = {}) => ({ kind: "object", fields, ...o });
const LIST = (item, o = {}) => ({ kind: "list", item, ...o });
const SLUG = (o = {}) => ({ kind: "slug", ...o });
const BOOL = (o = {}) => ({ kind: "boolean", ...o });       // true か false
const TIME = (o = {}) => ({ kind: "time", ...o });          // 15:00 の形

const req = { required: true };

/** 部品（セクション）の一覧。type の値と、それぞれの項目 */
export const SECTIONS = {
  hero: { label: "最初の大きな見出し", fields: { title: S(req), eyebrow: S(), lead: S(), image: IMG(), alt: S(), button: LINK(), button2: LINK() } },
  intro: { label: "紹介（写真と文章）", fields: { heading: S(req), body: P(req), image: IMG(), alt: S(), signature: S() } },
  services: { label: "サービス・特長の一覧", fields: { heading: S(req), lead: S(), items: LIST(OBJ({ title: S(req), body: S() }), { required: true, min: 1, max: 12 }) } },
  prices: { label: "料金表", fields: { heading: S(req), lead: S(), labels: OBJ({ name: S(), price: S() }), items: LIST(OBJ({ name: S(req), price: N(), priceText: S(), note: S() }), { required: true, min: 1, max: 30 }), note: S() } },
  hours: { label: "営業時間（business.hours を表示）", fields: { heading: S(req), note: S() } },
  access: { label: "アクセス（住所・営業時間・地図へのリンク）", fields: { heading: S(req), body: P(), mapUrl: URL_(), mapLabel: S(), image: IMG(), alt: S() } },
  faq: { label: "よくある質問", fields: { heading: S(req), items: LIST(OBJ({ q: S(req), a: P(req) }), { required: true, min: 1, max: 30 }) } },
  news: { label: "お知らせ", fields: { heading: S(req), items: LIST(OBJ({ date: DATE(req), title: S(req), body: P() }), { required: true, min: 1, max: 30 }) } },
  gallery: { label: "写真ギャラリー", fields: { heading: S(req), items: LIST(OBJ({ image: IMG(req), alt: S(req), caption: S() }), { required: true, min: 1, max: 20 }) } },
  staff: { label: "人の紹介（講師・職人・奏者・スタッフ）", fields: { heading: S(req), lead: S(), items: LIST(OBJ({ name: S(req), kana: S(), role: S(), tags: LIST(S(), { max: 6 }), body: P(), image: IMG(), alt: S() }), { required: true, min: 1, max: 12 }) } },
  highlights: { label: "特長・数字の見せ場", fields: { heading: S(req), lead: S(), items: LIST(OBJ({ value: S({ required: true, maxLen: 8 }), unit: S({ maxLen: 6 }), label: S(req), body: S() }), { required: true, min: 2, max: 4 }) } },
  history: { label: "経歴・あゆみ（年と出来事）", fields: { heading: S(req), items: LIST(OBJ({ year: S(req), text: S(req) }), { required: true, min: 1, max: 20 }), note: S() } },
  events: { label: "予定の一覧（公演・発表会・イベント）", fields: { heading: S(req), lead: S(), past: ENUM(PAST_MODES), pastHeading: S(), emptyText: S(), items: LIST(OBJ({ date: DATE(req), time: S(), title: S(req), place: S(), price: S(), body: P(), program: LIST(S(), { max: 12 }), button: LINK() }), { required: true, min: 1, max: 30 }), note: S() } },
  timetable: { label: "週の時間割", fields: { heading: S(req), lead: S(), days: LIST(S({ maxLen: 4 }), { required: true, min: 1, max: 7 }), slots: LIST(OBJ({ day: S(req), start: TIME(req), end: TIME(), label: S(req), note: S(), status: ENUM(SLOT_STATUS) }), { required: true, min: 1, max: 60 }), note: S() } },
  catalog: { label: "取り扱い・商品の一覧（カテゴリつき）", fields: { heading: S(req), lead: S(), groups: LIST(OBJ({ name: S(req), body: S(), items: LIST(OBJ({ name: S(req), tag: S({ maxLen: 10 }), body: S(), price: N(), priceText: S(), image: IMG(), alt: S() }), { required: true, min: 1, max: 20 }) }), { required: true, min: 1, max: 8 }), note: S(), button: LINK() } },
  works: { label: "作品・音源・動画の一覧（外のサイトへのリンク）", fields: { heading: S(req), lead: S(), items: LIST(OBJ({ kind: ENUM(WORK_KINDS), title: S(req), meta: S(), body: S(), url: URL_(req), linkLabel: S({ maxLen: 16 }) }), { required: true, min: 1, max: 20 }), note: S() } },
  flow: { label: "ご利用の流れ", fields: { heading: S(req), steps: LIST(S(), { required: true, min: 2, max: 6 }) } },
  cta: { label: "お問い合わせへの案内", fields: { heading: S(req), body: P(), button: LINK(req) } },
  text: { label: "文章だけの段落", fields: { heading: S(req), body: P(req) } },
  "contact-form": { label: "お問い合わせフォーム", fields: { heading: S(req), lead: S(), types: LIST(S(), { max: 10 }), doneText: S() } },
  "booking-form": { label: "予約・相談フォーム（候補の日時を 3 つまで）", fields: { heading: S(req), lead: S(), typeLabel: S(), types: LIST(S(), { max: 10 }), timeSlots: LIST(S(), { required: true, min: 1, max: 12 }), dateNote: S(), phone: ENUM(PHONE_MODES), messageLabel: S(), doneText: S() } },
};

export const SCHEMA = OBJ({
  site: OBJ({
    name: S({ required: true, maxLen: 40 }),
    nameSub: S({ maxLen: 40 }),
    description: S({ required: true }),
    siteUrl: URL_(),
    lang: ENUM(["ja", "en"]),
    businessType: ENUM(BUSINESS_TYPES),
    ogImage: IMG(),
    favicon: IMG(),
    footerNote: S(),
    notice: S({ maxLen: 60 }),
    noindex: BOOL(),
  }, req),
  design: OBJ({
    template: ENUM(TEMPLATES, req),
    palette: ENUM(["default"]),
    accentColor: COLOR(),
    hero: ENUM(HERO_STYLES),
  }, req),
  business: OBJ({
    phone: S(),
    email: EMAIL(),
    address: OBJ({ region: S(), city: S(), street: S(), postalCode: S() }),
    hours: LIST(OBJ({ day: S(req), time: S(req) }), { max: 14 }),
    hoursNote: S(),
  }),
  sns: LIST(OBJ({ label: S(req), url: URL_(req) }), { max: 10 }),
  forms: OBJ({
    method: ENUM(["none", "mailto", "post"], req),
    to: EMAIL(),
    endpoint: URL_(),
  }, req),
  pages: LIST(OBJ({
    slug: SLUG(req),
    nav: S({ required: true, maxLen: 12 }),
    title: S({ required: true, maxLen: 40 }),
    description: S(req),
    intro: OBJ({ heading: S(req), lead: P(), image: IMG(), alt: S() }),
    toc: BOOL(),
    sections: LIST({ kind: "section" }, { required: true, min: 1, max: 15 }),
  }), { required: true, min: 1, max: MAX_PAGES }),
}, req);

// ---------- 検査 ----------
const KIND_WORD = {
  string: "文字（\" \" で囲む）", paragraphs: "文字、または文字の一覧（[ \"段落1\", \"段落2\" ]）", number: "数字", image: "写真のファイル名（例: \"images/photo.jpg\"）",
  url: "URL（例: \"https://example.jp/\"）", email: "メールアドレス", date: "日付（例: \"2027-03-20\"）", enum: "決められた値", color: "色（例: \"#7D6330\"）",
  link: "ボタン（例: { label: \"お問い合わせ\", page: \"contact\" }）", boolean: "true か false", time: "時刻（例: \"15:00\"）", object: "まとまり（{ }）", list: "一覧（[ ]）", slug: "ページの名前（半角の英小文字）",
};

function typeName(v) {
  if (v === null) return "null";
  if (Array.isArray(v)) return "一覧（[ ]）";
  if (typeof v === "object") return "まとまり（{ }）";
  if (typeof v === "number") return `数字 ${v}`;
  if (typeof v === "boolean") return String(v);
  return `"${String(v).slice(0, 30)}"`;
}

/**
 * @param {any} content content.js の中身
 * @param {{ root: string }} opts root はお客さまのリポジトリの直下（写真の存在確認に使う）
 * @returns {{ level: "error" | "warn", path: string, message: string, fix?: string }[]}
 */
export function validateContent(content, { root }) {
  const issues = [];
  const err = (p, message, fix) => issues.push({ level: "error", path: p, message, fix });
  const warn = (p, message, fix) => issues.push({ level: "warn", path: p, message, fix });
  const slugs = Array.isArray(content?.pages) ? content.pages.map((pg) => pg && pg.slug).filter((s) => typeof s === "string") : [];
  const empty = (v) => v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0);

  function check(spec, v, p, name) {
    const label = name ? `「${name}」` : "content.js";
    if (empty(v)) {
      if (spec.required) err(p, `${label}が空です。`, `${label}は必ず書く項目です。${KIND_WORD[spec.kind] || ""}で書いてください。`);
      return;
    }
    switch (spec.kind) {
      case "string":
        if (typeof v !== "string") return err(p, `${label}は文字で書いてください。今は ${typeName(v)} になっています。`, "文字は \" \" で囲みます。");
        if (spec.maxLen && [...v].length > spec.maxLen) warn(p, `${label}が ${[...v].length} 文字あり、長めです（目安 ${spec.maxLen} 文字まで）。`, "スマホで折り返しが増えるため、短くできないか検討してください。");
        return;
      case "paragraphs":
        if (typeof v === "string") return;
        if (!Array.isArray(v) || v.some((x) => typeof x !== "string")) err(p, `${label}は文字か、文字の一覧で書いてください。`, "例: \"1つの段落\" または [ \"段落1\", \"段落2\" ]");
        return;
      case "number":
        if (typeof v === "string" && /\d/.test(v)) return err(p, `${label}は数字だけで書いてください。今は ${typeName(v)} になっています。`, "カンマ・「円」・\" \" を付けずに、5000 のように書きます。数字以外を見せたいときは priceText に書きます。");
        if (typeof v !== "number" || !Number.isInteger(v) || v < 0) err(p, `${label}は 0 以上の整数で書いてください。`, "例: 5000");
        return;
      case "image": {
        if (typeof v !== "string") return err(p, `${label}は写真のファイル名を文字で書いてください。`, "例: \"images/shop.jpg\"");
        if (!/^images\/[\w.\-/]+$/.test(v) || v.includes("..")) return err(p, `${label}の写真は images/ の中のファイルを「images/ファイル名」で書いてください。今は "${v}" です。`, "ファイル名は半角の英数字・ハイフン・下線にします（例: \"images/shop-front.jpg\"）。");
        if (!/\.(jpe?g|png|webp|gif|svg|ico)$/i.test(v)) err(p, `${label}の写真の形式が対応していません（"${v}"）。`, "jpg・png・webp・gif・svg のどれかにしてください。");
        const file = path.join(root, v);
        if (!fs.existsSync(file)) return err(p, `${label}の写真 "${v}" が見つかりません。`, `images フォルダに ${path.basename(v)} を入れるか、ファイル名の綴りを直してください（大文字・小文字も区別されます）。`);
        const size = fs.statSync(file).size;
        if (size > 2 * 1024 * 1024) warn(p, `写真 "${v}" が ${(size / 1024 / 1024).toFixed(1)}MB あり、大きすぎます。`, "表示が遅くなるため、横 1600px 程度・500KB 以下に縮めてください。");
        return;
      }
      case "url":
        if (typeof v !== "string" || !/^https:\/\/[^\s"'<>]+\.[^\s"'<>]+$/.test(v)) err(p, `${label}の URL の形が正しくありません（${typeName(v)}）。`, "https:// から始まる URL を、空白を入れずに書いてください（例: \"https://example.jp/\"）。");
        return;
      case "email":
        if (typeof v !== "string" || !/^[\w.+-]+@[\w-]+(\.[\w-]+)+$/.test(v)) err(p, `${label}のメールアドレスの形が正しくありません（${typeName(v)}）。`, "例: \"info@example.jp\"。全角の文字や空白が入っていないか確認してください。");
        return;
      case "date":
        if (typeof v !== "string" || !realDate(v)) err(p, `${label}の日付の形が正しくありません（${typeName(v)}）。`, "年-月-日 を半角で、\"2027-03-20\" のように書いてください。その月にある日付か（2月30日などになっていないか）も確認してください。");
        return;
      case "boolean":
        if (typeof v !== "boolean") err(p, `${label}は true か false で書いてください。今は ${typeName(v)} になっています。`, "\" \" で囲まずに、true（する）か false（しない）と書きます。");
        return;
      case "time": {
        const m = typeof v === "string" ? /^(\d{1,2}):(\d{2})$/.exec(v) : null;
        if (!m || +m[1] > 24 || +m[2] > 59) err(p, `${label}の時刻の形が正しくありません（${typeName(v)}）。`, "半角で \"15:00\" のように、時:分 で書いてください。");
        return;
      }
      case "color":
        if (typeof v !== "string" || !/^#[0-9A-Fa-f]{6}$/.test(v)) err(p, `${label}の色の形が正しくありません（${typeName(v)}）。`, "# と 6 けたの英数字で、\"#7D6330\" のように書いてください。");
        return;
      case "enum":
        if (!spec.values.includes(v)) err(p, `${label}に使えない値 ${typeName(v)} が書かれています。`, `次のどれかにしてください: ${spec.values.map((x) => `"${x}"`).join(" / ")}`);
        return;
      case "slug":
        if (typeof v !== "string" || !/^[a-z0-9][a-z0-9-]*$/.test(v)) err(p, `${label}は半角の英小文字・数字・ハイフンで書いてください（今は ${typeName(v)}）。`, "例: \"home\"、\"menu\"、\"access\"。ページの URL の一部になります。");
        return;
      case "link": {
        if (typeof v !== "object" || Array.isArray(v)) return err(p, `${label}は { label: "…", page: "…" } の形で書いてください。`, "page には移動先のページの slug を、外部のサイトへ移動するときは url を書きます。");
        unknownKeys(v, ["label", "page", "url"], p);
        if (empty(v.label)) err(`${p}.label`, `${label}のボタンの文字（label）が空です。`, "例: label: \"お問い合わせ\"");
        else if (typeof v.label !== "string") err(`${p}.label`, `${label}のボタンの文字（label）は文字で書いてください。`);
        if (empty(v.page) && empty(v.url)) err(p, `${label}に移動先がありません。`, "page: \"contact\" のようにページの slug を書くか、url: \"https://…\" を書いてください。");
        else if (!empty(v.page) && !empty(v.url)) err(p, `${label}に page と url の両方が書かれています。`, "どちらか一方だけにしてください。");
        else if (!empty(v.page)) {
          const target = String(v.page).split("#")[0];
          if (!slugs.includes(target)) err(`${p}.page`, `${label}の移動先のページ "${v.page}" がありません。`, `pages にあるページの slug（${slugs.map((s) => `"${s}"`).join(" / ")}）のどれかにしてください。`);
        } else if (typeof v.url !== "string" || !/^(https:\/\/[^\s"'<>]+|mailto:[^\s"'<>]+|tel:[0-9+\-]+)$/.test(v.url)) err(`${p}.url`, `${label}の url の形が正しくありません。`, "https://・mailto:・tel: のどれかで始めてください。");
        return;
      }
      case "object": {
        if (typeof v !== "object" || Array.isArray(v)) return err(p, `${label}は { } のまとまりで書いてください。今は ${typeName(v)} です。`);
        unknownKeys(v, Object.keys(spec.fields), p);
        for (const [k, s] of Object.entries(spec.fields)) check(s, v[k], p ? `${p}.${k}` : k, k);
        return;
      }
      case "list": {
        if (!Array.isArray(v)) return err(p, `${label}は [ ] の一覧で書いてください。今は ${typeName(v)} です。`);
        if (spec.min && v.length < spec.min) err(p, `${label}には ${spec.min} 個以上が必要です（今は ${v.length} 個）。`);
        if (spec.max && v.length > spec.max) err(p, `${label}は ${spec.max} 個までです（今は ${v.length} 個）。`, p === "pages" ? `標準のページ数は ${MAX_PAGES} ページまでです。6 ページ目からは追加の見積もりになります。` : "減らしてください。");
        v.forEach((x, idx) => check(spec.item, x, `${p}[${idx}]`, `${name} の ${idx + 1} 番目`));
        return;
      }
      case "section": {
        if (!v || typeof v !== "object" || Array.isArray(v)) return err(p, `${label}は { type: "…", … } のまとまりで書いてください。`);
        const def = SECTIONS[v.type];
        if (!def) return err(`${p}.type`, `${label}の部品の種類 ${typeName(v.type)} がありません。`, `type は次のどれかにしてください: ${Object.keys(SECTIONS).map((x) => `"${x}"`).join(" / ")}`);
        unknownKeys(v, ["type", ...Object.keys(def.fields)], p);
        for (const [k, s] of Object.entries(def.fields)) check(s, v[k], `${p}.${k}`, k);
        return;
      }
      default:
        return;
    }
  }

  function unknownKeys(obj, allowed, p) {
    for (const k of Object.keys(obj)) {
      if (!allowed.includes(k)) warn(p ? `${p}.${k}` : k, `「${k}」は使われない項目です。表示されません。`, `綴りの間違いでないか確認してください。ここで使える項目: ${allowed.join(", ")}`);
    }
  }

  check(SCHEMA, content, "", "");
  if (issues.some((x) => x.level === "error" && x.path === "")) return issues;

  // ---------- 項目どうしの関係の検査 ----------
  const pages = Array.isArray(content.pages) ? content.pages : [];
  const seen = new Map();
  pages.forEach((pg, idx) => {
    if (!pg || typeof pg.slug !== "string") return;
    if (seen.has(pg.slug)) err(`pages[${idx}].slug`, `ページの slug "${pg.slug}" が ${seen.get(pg.slug) + 1} 番目のページと重なっています。`, "ページごとに違う slug にしてください。");
    seen.set(pg.slug, idx);
    if (["images", "assets", "build", "dist"].includes(pg.slug)) err(`pages[${idx}].slug`, `"${pg.slug}" はページの slug に使えません（フォルダの名前と重なります）。`, "別の名前にしてください。");
    const secs = Array.isArray(pg.sections) ? pg.sections : [];
    // 写真に代替テキスト（alt）を付ける。目の不自由な方の読み上げと検索エンジンのため
    const altCheck = (o, base) => { if (o && o.image && empty(o.alt)) err(`${base}.alt`, `写真 "${o.image}" の説明（alt）がありません。`, "写真に何が写っているかを短く書いてください（例: alt: \"窓から光が入る待合室\"）。"); };
    altCheck(pg.intro, `pages[${idx}].intro`);
    secs.forEach((s, j) => {
      const base = `pages[${idx}].sections[${j}]`;
      if (!s || typeof s !== "object") return;
      altCheck(s, base);
      if (s.type === "staff" && Array.isArray(s.items)) s.items.forEach((it, k) => altCheck(it, `${base}.items[${k}]`));
      if (s.type === "catalog" && Array.isArray(s.groups)) s.groups.forEach((g, gi) => {
        if (g && Array.isArray(g.items)) g.items.forEach((it, k) => altCheck(it, `${base}.groups[${gi}].items[${k}]`));
      });
      if (s.type === "timetable" && Array.isArray(s.days) && Array.isArray(s.slots)) s.slots.forEach((sl, k) => {
        if (!sl || typeof sl !== "object") return;
        if (typeof sl.day === "string" && !s.days.includes(sl.day)) err(`${base}.slots[${k}].day`, `時間割の ${k + 1} 番目の曜日 "${sl.day}" が、days の一覧にありません。`, `days に書いた曜日（${s.days.map((d) => `"${d}"`).join(" / ")}）のどれかにするか、days に "${sl.day}" を足してください。`);
        if (typeof sl.start === "string" && typeof sl.end === "string" && toMinutes(sl.end) <= toMinutes(sl.start)) err(`${base}.slots[${k}].end`, `時間割の ${k + 1} 番目の終わりの時刻（${sl.end}）が、始まり（${sl.start}）より前になっています。`, "end は start よりあとの時刻にしてください。");
      });
      if (s.type === "works" && Array.isArray(s.items)) s.items.forEach((it, k) => {
        if (it && typeof it.url === "string" && /^https:\/\/(bit\.ly|t\.co|tinyurl\.com|goo\.gl|ow\.ly)\//.test(it.url)) warn(`${base}.items[${k}].url`, "短縮 URL が書かれています。", "見た人が行き先を確かめられるよう、もとの長い URL を書いてください。");
      });
      if (s.type === "hero" && idx !== 0) warn(`${base}.type`, "hero（最初の大きな見出し）はホーム（1 番目のページ）で使う部品です。", "ほかのページでは intro（ページの見出し）を使ってください。");
      if (s.type === "hero" && j !== 0) err(`${base}.type`, "hero はページのいちばん上（sections の 1 番目）に置いてください。", "見出しの順番（h1 → h2）が崩れるためです。");
      if (s.type === "prices" && Array.isArray(s.items)) s.items.forEach((it, k) => {
        if (it && empty(it.price) && empty(it.priceText)) err(`${base}.items[${k}]`, `料金表の ${k + 1} 番目に料金がありません。`, "price: 5000 のように数字で書くか、priceText: \"お見積もり\" のように文字で書いてください。");
      });
      if (s.type === "hours" && (!content.business || empty(content.business.hours))) err(`${base}`, "営業時間の部品がありますが、business.hours が空です。", "business.hours に { day: \"月〜金\", time: \"10:00〜19:00\" } の形で書いてください。");
    });
    const hasHero = secs[0] && secs[0].type === "hero";
    if (hasHero && pg.intro) warn(`pages[${idx}].intro`, "hero と intro の両方があります。intro は表示しません。", "どちらか一方にしてください。");
    if (typeof pg.description === "string" && pg.description) {
      const n = [...pg.description].length;
      if (n < 30 || n > 160) warn(`pages[${idx}].description`, `ページの説明文が ${n} 文字です（目安 50〜120 文字）。`, "検索結果に出る文章です。何のページかが分かる 1〜2 文にしてください。");
    }
  });
  if (pages[0] && Array.isArray(pages[0].sections) && pages[0].sections[0] && pages[0].sections[0].type !== "hero") warn("pages[0].sections[0]", "ホーム（1 番目のページ）のいちばん上が hero ではありません。", "ホームは hero から始めると、最初の画面で何のお店かが伝わります。");
  const FORM_TYPES = ["contact-form", "booking-form"];
  const formSections = pages.flatMap((pg, idx) => (Array.isArray(pg?.sections) ? pg.sections : []).map((s, j) => ({ s, idx, p: `pages[${idx}].sections[${j}]` }))).filter((x) => x.s && FORM_TYPES.includes(x.s.type));
  // 同じ種類のフォームは、サイトに 1 つ（お問い合わせ 1 つ＋予約 1 つは置ける）。同じページには 1 つだけ
  for (const t of FORM_TYPES) {
    const same = formSections.filter((x) => x.s.type === t);
    if (same.length > 1) warn(same[1].p, `${t === "contact-form" ? "お問い合わせフォーム" : "予約・相談フォーム"}が 2 つ以上あります。`, "標準では、同じ種類のフォームはサイトに 1 つです。");
  }
  formSections.forEach((x, i) => {
    const first = formSections.findIndex((y) => y.idx === x.idx && y.s.type === x.s.type);
    if (first !== i) err(x.p, "同じページに、同じ種類のフォームが 2 つあります。", "どちらか一方を消してください（入力欄の名前が重なり、正しく送れなくなります）。");
  });

  const f = content.forms || {};
  if (f.method === "none" && formSections.length) warn("forms.method", "フォームの送信先が \"none\"（送信しない）のままです。公開しても、お問い合わせが届きません。", "受け取り方を決めて、method を \"post\"（フォームサービス）か \"mailto\"（メールアプリ）に変えてください。");
  if (f.method === "mailto" && empty(f.to)) err("forms.to", "method が \"mailto\" ですが、受け取るメールアドレス（to）が空です。", "to: \"info@example.jp\" のように書いてください。");
  if (f.method === "post" && empty(f.endpoint)) err("forms.endpoint", "method が \"post\" ですが、送信先の URL（endpoint）が空です。", "契約したフォームサービスの受付 URL（https:// で始まる）を書いてください。");

  const d = content.design || {};
  if (d.palette && d.template && PALETTES[d.template] && !PALETTES[d.template].includes(d.palette)) err("design.palette", `デザイン "${d.template}" に配色 "${d.palette}" はありません。`, `次のどれかにしてください: ${PALETTES[d.template].join(" / ")}`);
  if (d.accentColor && /^#[0-9A-Fa-f]{6}$/.test(d.accentColor)) {
    // 差し替えた色は、ボタンの白い文字・本文の背景の上の文字として読める濃さが必要（WCAG の 4.5:1）
    // 比べる相手: 白（ボタンの文字）と、選んだデザインの背景色・薄い面の色（見出し・リンクの下地）
    const backs = ["#FFFFFF", ...themeBackgrounds(d.template)];
    const worst = Math.min(...backs.map((b) => contrast(d.accentColor, b)));
    if (worst < 4.5) err("design.accentColor", `差し替えた色 ${d.accentColor} が明るすぎます（背景や白い文字とのコントラストが ${worst.toFixed(2)}:1。4.5:1 以上が必要）。`, "もう少し濃い色にしてください。ボタンの文字やリンクが読みにくくなるためです。");
  }

  const site = content.site || {};
  if (site.noindex === true) warn("site.noindex", "noindex が true です。このホームページは検索エンジンに載りません。", "公開の準備ができたら、noindex: false に変えてください（見本・準備中のあいだは true のままでかまいません）。");
  if (empty(site.siteUrl)) warn("site.siteUrl", "サイトの URL（siteUrl）が空です。sitemap.xml を作らず、SNS で共有したときの写真（og:image）も出ません。", "公開する URL が決まったら siteUrl: \"https://example.jp/\" のように書いてください。");
  else if (typeof site.siteUrl === "string" && /pages\.dev/.test(site.siteUrl)) warn("site.siteUrl", "siteUrl が Cloudflare の仮の URL（pages.dev）になっています。", "独自ドメインを使うときは、そのドメインの URL に書き換えてください。");
  return issues;
}

const toMinutes = (t) => { const m = /^(\d{1,2}):(\d{2})$/.exec(t); return m ? +m[1] * 60 + +m[2] : NaN; };

// 実在する日付か（"2027-02-30" のような日付は、組み立て直すと別の日になるので通さない）
function realDate(v) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

// デザインの theme.css から、背景（--bg）と薄い面（--surface-alt）の色を読む
function themeBackgrounds(template) {
  if (!TEMPLATES.includes(template)) return [];
  const file = new URL(`../themes/${template}.css`, import.meta.url);
  const css = fs.readFileSync(file, "utf8");
  return ["--bg", "--surface-alt"].map((v) => (new RegExp(`${v}:\\s*(#[0-9A-Fa-f]{6})`).exec(css) || [])[1]).filter(Boolean);
}

// ---------- 色のコントラスト（WCAG 2.1 の計算式）----------
function lum(hex) {
  const n = parseInt(hex.slice(1), 16);
  const ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
}
export function contrast(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}
