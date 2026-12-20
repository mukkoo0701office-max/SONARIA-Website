// content.js の中身から、ページごとの完成した HTML を作る（事前描画）。
// 見た目は STRAURA の 3 テンプレート（base.css と各 theme.css）のクラス名をそのまま使う。
// 正式版だけを作る。体験版のバナー・制作の案内・固定ボタンは作らない。
// ブラウザの JavaScript（assets/site.js）は、メニューの開閉とフォームの確認・送信だけを受け持つ。
import path from "node:path";
import { imageSize } from "./image-size.mjs";

// ---------- 部品の表示に使う文言（内容ではなく、部品の決まり文句）----------
const STR = {
  ja: {
    menu: "メニュー", skip: "本文へ移動", required: "必須", optional: "任意",
    name: "お名前", email: "メールアドレス", type: "お問い合わせの種類", message: "お問い合わせ内容", choose: "選択してください",
    send: "送信する", notConfigured: "このフォームの送信先はまだ設定されていません。いまは送信できません。",
    honeypot: "この欄は空のままにしてください",
    hours: "営業時間", address: "所在地", phone: "電話", mail: "メール", map: "地図を見る",
    priceName: "内容", price: "料金", yen: (n) => `${n.toLocaleString("ja-JP")}円`, free: "無料",
    notFoundTitle: "ページが見つかりません", notFoundBody: "お探しのページは移動したか、削除された可能性があります。", backHome: "ホームへ戻る",
    date: (s) => { const [y, m, d] = s.split("-").map(Number); return `${y}年${m}月${d}日`; },
    locale: "ja_JP",
    top: "ページの先頭へ", toc: "このページの内容", external: "（外部のサイトへ移動します）",
    dows: ["日", "月", "火", "水", "木", "金", "土"], dowFull: (d) => `${d}曜日`,
    evTime: "時間", evPlace: "会場", evPrice: "料金", evProgram: "プログラム", evEnded: "終了",
    evPast: "これまでの予定", evEmpty: "いま決まっている予定はありません。決まりしだい、ここでお知らせします。",
    slot: { open: "空きあり", few: "残りわずか", full: "満席" }, slotTo: "〜",
    workKind: { audio: "音源", video: "動画", score: "楽譜", text: "記事" }, workLink: { audio: "聴く", video: "見る", score: "開く", text: "読む" },
    bookType: "ご希望の内容", cand: (n) => `第${n}希望`, candDate: "日付", candTime: "時間帯", tel: "電話番号", bookMessage: "ご相談の内容・ご質問",
    candHint: "ご都合のよい日時を、3 つまで選べます。日時は、こちらからのお返事で確定します。",
  },
  en: {
    menu: "Menu", skip: "Skip to content", required: "Required", optional: "Optional",
    name: "Name", email: "Email", type: "Topic", message: "Message", choose: "Please choose",
    send: "Send", notConfigured: "This form has not been connected yet, so it cannot be sent.",
    honeypot: "Leave this field empty",
    hours: "Opening hours", address: "Address", phone: "Phone", mail: "Email", map: "View map",
    priceName: "Item", price: "Price", yen: (n) => `¥${n.toLocaleString("en-US")}`, free: "Free",
    notFoundTitle: "Page not found", notFoundBody: "The page may have moved or been removed.", backHome: "Back to home",
    date: (s) => new Date(`${s}T00:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }),
    locale: "en_GB",
    top: "Back to top", toc: "On this page", external: " (opens an external site)",
    dows: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"], dowFull: (d) => d,
    evTime: "Time", evPlace: "Venue", evPrice: "Tickets", evProgram: "Programme", evEnded: "Past",
    evPast: "Past events", evEmpty: "There are no upcoming dates at the moment.",
    slot: { open: "Available", few: "Few left", full: "Full" }, slotTo: "–",
    workKind: { audio: "Audio", video: "Video", score: "Score", text: "Article" }, workLink: { audio: "Listen", video: "Watch", score: "Open", text: "Read" },
    bookType: "What would you like?", cand: (n) => ["First choice", "Second choice", "Third choice"][n - 1], candDate: "Date", candTime: "Time", tel: "Phone", bookMessage: "Message",
    candHint: "Choose up to three dates. We will confirm the date in our reply.",
  },
};

export function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).filter(Boolean);
const toMin = (t) => { const [h, m] = String(t).split(":").map(Number); return h * 60 + m; };
const paras = (v) => list(v).map((t) => `<p>${esc(t)}</p>`).join("");

/** ページの出力先。1 番目のページ（ホーム）はサイトの直下、ほかは slug のフォルダ */
export function pageFile(pages, pg) {
  return pg === pages[0] ? "index.html" : `${pg.slug}/index.html`;
}
export function pagePath(pages, pg) {
  return pg === pages[0] ? "/" : `/${pg.slug}/`;
}

/**
 * @param {any} content
 * @param {{ root: string, today?: string }} opts today は組み立てた日（テストで固定するときに渡す）
 * @returns {{ files: Map<string, string>, images: Set<string> }} files は dist/ からの相対パス → HTML
 */
/** その日の日付（日本時間）を 2027-03-20 の形で返す。予定（events）を「これから」と「これまで」に分けるのに使う */
export function todayString(now = new Date()) {
  return new Date(now.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

export function renderSite(content, { root, today = todayString() }) {
  const lang = content.site.lang === "en" ? "en" : "ja";
  const T = STR[lang];
  const pages = content.pages;
  const site = content.site;
  const biz = content.business || {};
  const forms = content.forms || { method: "none" };
  const siteUrl = site.siteUrl ? site.siteUrl.replace(/\/+$/, "") : "";
  const images = new Set();
  const files = new Map();
  const year = new Date().getFullYear();

  const bySlug = new Map(pages.map((p) => [p.slug, p]));
  const addressText = [biz.address?.postalCode ? (lang === "ja" ? `〒${biz.address.postalCode}` : biz.address.postalCode) : "", biz.address?.region, biz.address?.city, biz.address?.street].filter(Boolean).join(lang === "ja" ? " " : ", ");

  // 住所の表示。郵便番号・都道府県・市区町村・番地のまとまりの中では折り返さない
  const addressHtml = [biz.address?.postalCode ? (lang === "ja" ? `〒${biz.address.postalCode}` : biz.address.postalCode) : "", biz.address?.region, biz.address?.city, biz.address?.street].filter(Boolean).map((x) => `<span class="kit-nb">${esc(x)}</span>`).join(lang === "ja" ? " " : ", ");

  for (const pg of pages) {
    const depth = pg === pages[0] ? "" : "../";
    // ページからの相対パス（Cloudflare Pages でも、手元でファイルを開いても同じように動く）
    const href = (target) => {
      const [slug, frag] = String(target).split("#");
      const to = bySlug.get(slug);
      const base = to === pages[0] ? (depth || "./") : `${depth}${to.slug}/`;
      return frag ? `${base}#${frag}` : base;
    };
    const asset = (rel) => `${depth}${rel}`;
    const linkHref = (l) => (l.page ? href(l.page) : l.url);
    const linkAttrs = (l) => (l.url && /^https:/.test(l.url) ? ' rel="noopener"' : "");
    const img = (src, alt, { eager = false, cls = "" } = {}) => {
      if (!src) return "";
      images.add(src);
      const size = imageSize(path.join(root, src));
      const wh = size ? ` width="${size.width}" height="${size.height}"` : "";
      return `<img src="${esc(asset(src))}" alt="${esc(alt)}"${wh}${cls ? ` class="${cls}"` : ""} loading="${eager ? "eager" : "lazy"}" decoding="async"${eager ? ' fetchpriority="high"' : ""}>`;
    };
    // 部品の id。同じ種類の 1 つ目は種類の名前（例: faq）、2 つ目からは faq-2 のように番号を付ける
    const idCount = new Map();
    const sectionId = (type) => { const n = (idCount.get(type) || 0) + 1; idCount.set(type, n); return n === 1 ? type : `${type}-${n}`; };
    let headingNo = 0;
    const tocItems = [];
    // inner は、部品の id を使うとき（一覧の中の見出しへの移動など）だけ関数で渡す
    const section = (cls, heading, inner, type, { reveal = false } = {}) => {
      const hid = `h-${++headingNo}`;
      const sid = sectionId(type);
      tocItems.push({ id: sid, heading });
      return `<section class="section ${cls}" id="${sid}" aria-labelledby="${hid}"${reveal ? " data-reveal" : ""}><div class="wrap"><h2 class="section-title" id="${hid}">${esc(heading)}</h2>${typeof inner === "function" ? inner(sid) : inner}</div></section>`;
    };
    const leadP = (s) => (s.lead ? `<p class="lead">${esc(s.lead)}</p>` : "");
    const noteP = (s) => (s.note ? `<p class="note kit-after-note">${esc(s.note)}</p>` : "");
    const priceOf = (it) => (it.priceText ? it.priceText : it.price === undefined || it.price === null || it.price === "" ? "" : it.price === 0 ? T.free : T.yen(it.price));
    const button = (l, cls = "btn-primary") => `<a class="btn ${cls}" href="${esc(linkHref(l))}"${linkAttrs(l)}>${esc(l.label)}</a>`;
    // 日付を大きく見せる部品（予定の一覧）。読み上げには「2027年3月20日 土曜日」を渡す
    const bigDate = (d) => {
      const [y, m, day] = d.split("-").map(Number);
      const dow = T.dows[new Date(Date.UTC(y, m - 1, day)).getUTCDay()];
      return `<time class="kit-event-date" datetime="${esc(d)}"><span class="sr-only">${esc(T.date(d))} ${esc(T.dowFull(dow))}</span><span class="kit-event-year" aria-hidden="true">${y}</span><span class="kit-event-md" aria-hidden="true">${m}<span class="kit-event-dot">.</span>${day}</span><span class="kit-event-dow" aria-hidden="true">${esc(dow)}</span></time>`;
    };
    // フォームの共通部分（送信先・迷惑な自動送信よけ・送信ボタン）。送信のしくみは content.js の forms のまま
    const formShell = (s, sid, prefix, fields) => {
      const m = forms.method;
      const ready = (m === "mailto" && forms.to) || (m === "post" && forms.endpoint);
      // JavaScript が動かない環境でも送れるように、フォームそのものに送信先を入れておく
      //   post   … フォームサービスの受付 URL へ、そのまま送る
      //   mailto … ブラウザのメールの機能で送る（JavaScript があれば、件名と本文を整えてメールアプリを開く）
      const action = m === "post" && forms.endpoint ? ` action="${esc(forms.endpoint)}" method="post" accept-charset="UTF-8"` : m === "mailto" && forms.to ? ` action="mailto:${esc(forms.to)}" method="post" enctype="text/plain"` : "";
      return `<div class="form-flow"><form class="form" id="${sid}-body" data-kit-form data-method="${esc(m)}"${m === "mailto" && forms.to ? ` data-to="${esc(forms.to)}"` : ""} data-subject="${esc(`${site.name}：${s.heading}`)}"${s.doneText ? ` data-done="${esc(s.doneText)}"` : ""}${action}>`
        + `<div class="form-summary" role="alert" tabindex="-1" hidden></div>`
        + fields
        // 迷惑な自動送信よけ（人には見えない欄。入力されていたら送らない）
        + `<div class="sr-only" aria-hidden="true"><label for="${prefix}-gotcha">${T.honeypot}</label><input type="text" id="${prefix}-gotcha" name="_gotcha" tabindex="-1" autocomplete="off"></div>`
        + (m === "post" ? `<input type="hidden" name="_subject" value="${esc(`${site.name}：${s.heading}`)}">` : "")
        + (ready ? "" : `<p class="notice">${T.notConfigured}</p>`)
        + `<div class="actions"><button type="submit" class="btn btn-primary"${ready ? "" : " disabled"}>${T.send}</button></div>`
        + `</form></div>`;
    };
    // フォームの横に連絡先を添える。同じページにアクセスの部品があるときは、そちらに出るので添えない
    const formAside = (form) => (pg.sections.some((x) => x.type === "access") || !contactInfo() ? `<div class="kit-form-solo">${form}</div>` : `<div class="contact-grid"><div>${form}</div>${contactInfo()}</div>`);
    const field = (id, label, required, control) => `<div class="field"><label class="label" for="${id}">${esc(label)} <span class="${required ? "badge-req" : "badge-opt"}">${required ? T.required : T.optional}</span></label>${control}</div>`;
    const heroBody = (s, p) => `${s.eyebrow ? `<p class="${p}eyebrow">${esc(s.eyebrow)}</p>` : ""}<h1 class="${p}hero-title" id="hero-title">${esc(s.title)}</h1>${s.lead ? `<p class="${p}hero-lead">${esc(s.lead)}</p>` : ""}${s.button || s.button2 ? `<div class="${p}hero-actions">${s.button ? button(s.button) : ""}${s.button2 ? button(s.button2, "btn-ghost") : ""}</div>` : ""}`;
    const heroStyle = content.design.hero || "";
    const hoursDl = () => list(biz.hours).map((r) => `<dt>${esc(r.day)}</dt><dd>${esc(r.time)}</dd>`).join("");
    const contactInfo = () => {
      const rows = [];
      if (list(biz.hours).length) rows.push(`<dt>${T.hours}</dt><dd>${list(biz.hours).map((r) => `${esc(r.day)} ${esc(r.time)}`).join("<br>")}${biz.hoursNote ? `<br>${esc(biz.hoursNote)}` : ""}</dd>`);
      if (addressText) rows.push(`<dt>${T.address}</dt><dd>${addressHtml}</dd>`);
      if (biz.phone) rows.push(`<dt>${T.phone}</dt><dd><a href="tel:${esc(biz.phone.replace(/[^\d+]/g, ""))}">${esc(biz.phone)}</a></dd>`);
      if (biz.email) rows.push(`<dt>${T.mail}</dt><dd><a href="mailto:${esc(biz.email)}">${esc(biz.email)}</a></dd>`);
      return rows.length ? `<dl class="contact-info">${rows.join("")}</dl>` : "";
    };

    // ---------- 部品（セクション）ごとの HTML ----------
    const R = {
      hero: (s) => (heroStyle
        // design.hero で型を選んだとき（split・center・cover）。デザインごとの決まった形（下の行）とは別のクラスで組む
        ? `<section class="kit-hero kit-hero-${esc(heroStyle)}${s.image ? " has-image" : ""}" aria-labelledby="hero-title">${s.image ? `<div class="kit-hero-media">${img(s.image, s.alt, { eager: true })}</div>` : ""}<div class="kit-hero-text">${heroBody(s, "kit-")}</div></section>`
        : `<section class="hero" aria-labelledby="hero-title">${s.image ? `<div class="hero-media">${img(s.image, s.alt, { eager: true })}</div>` : ""}<div class="hero-text">${s.eyebrow ? `<p class="eyebrow">${esc(s.eyebrow)}</p>` : ""}<h1 class="hero-title" id="hero-title">${esc(s.title)}</h1><div class="hero-sub">${s.lead ? `<p class="hero-lead">${esc(s.lead)}</p>` : ""}${s.button || s.button2 ? `<div class="hero-actions">${s.button ? `<a class="btn btn-primary" href="${esc(linkHref(s.button))}"${linkAttrs(s.button)}>${esc(s.button.label)}</a>` : ""}${s.button2 ? `<a class="btn btn-ghost" href="${esc(linkHref(s.button2))}"${linkAttrs(s.button2)}>${esc(s.button2.label)}</a>` : ""}</div>` : ""}</div></div></section>`),
      intro: (s) => section("about", s.heading, s.image
        ? `<div class="about-grid"><div class="about-media">${img(s.image, s.alt)}</div><div class="about-text">${paras(s.body)}${s.signature ? `<p class="signature">${esc(s.signature)}</p>` : ""}</div></div>`
        : `<div class="about-text">${paras(s.body)}${s.signature ? `<p class="signature">${esc(s.signature)}</p>` : ""}</div>`, "intro"),
      services: (s) => section("activities", s.heading, `${s.lead ? `<p class="lead">${esc(s.lead)}</p>` : ""}<ul class="features">${s.items.map((it) => `<li class="feature"><h3 class="feature-title">${esc(it.title)}</h3>${it.body ? `<p class="feature-body">${esc(it.body)}</p>` : ""}</li>`).join("")}</ul>`, "services"),
      prices: (s) => section("fees", s.heading, `${s.lead ? `<p class="lead">${esc(s.lead)}</p>` : ""}<div class="table-wrap"><table class="table"><thead><tr><th scope="col">${esc(s.labels?.name || T.priceName)}</th><th scope="col">${esc(s.labels?.price || T.price)}</th></tr></thead><tbody>${s.items.map((it) => `<tr><th scope="row">${esc(it.name)}${it.note ? `<span class="kit-price-note">${esc(it.note)}</span>` : ""}</th><td>${esc(it.priceText || (it.price === 0 ? T.free : T.yen(it.price)))}</td></tr>`).join("")}</tbody></table></div>${s.note ? `<p class="note">${esc(s.note)}</p>` : ""}`, "prices"),
      hours: (s) => section("kit-hours", s.heading, `<dl class="hours">${hoursDl()}</dl>${biz.hoursNote ? `<p class="note">${esc(biz.hoursNote)}</p>` : ""}${s.note ? `<p class="note">${esc(s.note)}</p>` : ""}`, "hours"),
      access: (s) => {
        const text = `${paras(s.body)}${contactInfo()}${s.mapUrl ? `<p class="kit-map"><a class="btn btn-ghost" href="${esc(s.mapUrl)}" rel="noopener">${esc(s.mapLabel || T.map)}</a></p>` : ""}`;
        return section("access", s.heading, s.image ? `<div class="about-grid"><div class="about-media">${img(s.image, s.alt)}</div><div class="about-text kit-stack">${text}</div></div>` : `<div class="kit-stack kit-narrow">${text}</div>`, "access");
      },
      faq: (s) => section("faq", s.heading, `<div class="kit-faq">${s.items.map((it) => `<details class="concert-detail kit-faq-item"><summary>${esc(it.q)}</summary><div class="kit-faq-a">${paras(it.a)}</div></details>`).join("")}</div>`, "faq"),
      news: (s) => section("news", s.heading, `<ul class="kit-news">${s.items.slice().sort((a, b) => (a.date < b.date ? 1 : -1)).map((it) => `<li class="kit-news-item"><time class="kit-news-date" datetime="${esc(it.date)}">${esc(T.date(it.date))}</time><div><h3 class="kit-news-title">${esc(it.title)}</h3>${it.body ? `<div class="kit-news-body">${paras(it.body)}</div>` : ""}</div></li>`).join("")}</ul>`, "news"),
      gallery: (s) => section("gallery", s.heading, `<ul class="kit-gallery">${s.items.map((it) => `<li><figure class="kit-figure">${img(it.image, it.alt)}${it.caption ? `<figcaption class="note">${esc(it.caption)}</figcaption>` : ""}</figure></li>`).join("")}</ul>`, "gallery"),
      // 人の紹介。写真は任意。人数が少ないとき（1〜2 人）は横に広いカードにする
      staff: (s) => section("staff", s.heading, `${leadP(s)}<ul class="kit-people kit-people-${s.items.length <= 2 ? "wide" : "grid"}${s.items.some((it) => it.image) ? "" : " no-photo"}">${s.items.map((it) => `<li class="kit-person${it.image ? " has-photo" : ""}">${it.image ? `<div class="kit-person-photo">${img(it.image, it.alt)}</div>` : ""}<div class="kit-person-text">${it.role ? `<p class="kit-person-role">${esc(it.role)}</p>` : ""}<h3 class="kit-person-name">${esc(it.name)}${it.kana ? `<span class="kit-person-kana">${esc(it.kana)}</span>` : ""}</h3>${list(it.tags).length ? `<ul class="kit-tags">${list(it.tags).map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}${it.body ? `<div class="kit-person-body">${paras(it.body)}</div>` : ""}</div></li>`).join("")}</ul>`, "staff"),
      // 特長・数字の見せ場（2〜4 点）。数字は事実だけを書く（レッスンの時間・駅からの分数など）
      highlights: (s) => section("kit-highlights-section", s.heading, `${leadP(s)}<ul class="kit-highlights" style="--cols: ${s.items.length}">${s.items.map((it) => `<li class="kit-highlight"><p class="kit-highlight-value"><span class="kit-highlight-num">${esc(it.value)}</span>${it.unit ? `<span class="kit-highlight-unit">${esc(it.unit)}</span>` : ""}</p><h3 class="kit-highlight-label">${esc(it.label)}</h3>${it.body ? `<p class="kit-highlight-body">${esc(it.body)}</p>` : ""}</li>`).join("")}</ul>`, "highlights", { reveal: true }),
      history: (s) => section("history", s.heading, `<dl class="kit-history">${s.items.map((it) => `<div class="kit-history-row"><dt>${esc(it.year)}</dt><dd>${esc(it.text)}</dd></div>`).join("")}</dl>${noteP(s)}`, "history"),
      // 予定の一覧。組み立てた日より前の予定は「これまで」に回す（開いた日でも site.js が同じ分け方をし直す）
      events: (s) => {
        const item = (it, past) => `<li class="kit-event${past ? " is-past" : ""}" data-date="${esc(it.date)}">${bigDate(it.date)}<div class="kit-event-body"><h3 class="kit-event-title">${esc(it.title)}<span class="kit-event-ended"${past ? "" : " hidden"}>${T.evEnded}</span></h3>${it.time || it.place || it.price ? `<dl class="kit-event-meta">${it.time ? `<div><dt>${T.evTime}</dt><dd>${esc(it.time)}</dd></div>` : ""}${it.place ? `<div><dt>${T.evPlace}</dt><dd>${esc(it.place)}</dd></div>` : ""}${it.price ? `<div><dt>${T.evPrice}</dt><dd>${esc(it.price)}</dd></div>` : ""}</dl>` : ""}${it.body ? `<div class="kit-event-text">${paras(it.body)}</div>` : ""}${list(it.program).length ? `<details class="concert-detail kit-event-program"><summary>${T.evProgram}</summary><ul class="program">${list(it.program).map((x) => `<li>${esc(x)}</li>`).join("")}</ul></details>` : ""}${it.button ? `<p class="kit-event-action">${button(it.button, "btn-ghost")}</p>` : ""}</div></li>`;
        const sorted = s.items.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
        const coming = sorted.filter((it) => it.date >= today);
        const past = sorted.filter((it) => it.date < today).reverse();
        const mode = s.past === "hide" ? "hide" : "show";
        return section("kit-events-section", s.heading, `${leadP(s)}<div class="kit-events-wrap" data-kit-events data-past="${mode}"><p class="kit-events-empty"${coming.length ? " hidden" : ""}>${esc(s.emptyText || T.evEmpty)}</p><ul class="kit-events kit-events-coming">${coming.map((it) => item(it, false)).join("")}</ul>${mode === "show" ? `<div class="kit-events-past"${past.length ? "" : " hidden"}><h2 class="kit-subtitle">${esc(s.pastHeading || T.evPast)}</h2><ul class="kit-events">${past.map((it) => item(it, true)).join("")}</ul></div>` : ""}</div>${noteP(s)}`, "events", { reveal: true });
      },
      // 週の時間割。曜日ごとの列に、始まりの時刻の早い順で並べる。空きは色だけでなく文字でも示す
      timetable: (s) => section("kit-timetable-section", s.heading, `${leadP(s)}<div class="kit-timetable" style="--days: ${s.days.length}">${s.days.map((d) => {
        const slots = s.slots.filter((x) => x.day === d).sort((a, b) => toMin(a.start) - toMin(b.start));
        return `<div class="kit-day"><h3 class="kit-day-name">${esc(d)}</h3>${slots.length ? `<ul class="kit-slots">${slots.map((x) => `<li class="kit-slot${x.status ? ` is-${esc(x.status)}` : ""}"><span class="kit-slot-time">${esc(x.start)}${x.end ? `${T.slotTo}${esc(x.end)}` : ""}</span><span class="kit-slot-label">${esc(x.label)}</span>${x.note ? `<span class="kit-slot-note">${esc(x.note)}</span>` : ""}${x.status ? `<span class="kit-slot-status">${T.slot[x.status]}</span>` : ""}</li>`).join("")}</ul>` : `<p class="kit-day-none" aria-hidden="true">—</p>`}</div>`;
      }).join("")}</div>${noteP(s)}`, "timetable"),
      // 取り扱い・商品の一覧。カテゴリごとにまとめる。カート・決済は作らず、問い合わせへ進む
      catalog: (s) => section("kit-catalog-section", s.heading, (sid) => `${leadP(s)}${s.groups.length > 1 ? `<ul class="kit-chips" aria-label="${esc(s.heading)}">${s.groups.map((g, gi) => `<li><a class="kit-chip" href="#${sid}-g${gi + 1}">${esc(g.name)}</a></li>`).join("")}</ul>` : ""}<div class="kit-catalog">${s.groups.map((g, gi) => `<div class="kit-catalog-group" id="${sid}-g${gi + 1}"><div class="kit-catalog-head"><h3 class="kit-catalog-name">${esc(g.name)}</h3>${g.body ? `<p class="kit-catalog-lead">${esc(g.body)}</p>` : ""}</div><ul class="kit-catalog-items">${g.items.map((it) => `<li class="kit-catalog-item${it.image ? " has-photo" : ""}">${it.image ? `<div class="kit-catalog-photo">${img(it.image, it.alt)}</div>` : ""}<div class="kit-catalog-text"><h4 class="kit-catalog-title">${esc(it.name)}${it.tag ? `<span class="kit-tag">${esc(it.tag)}</span>` : ""}</h4>${it.body ? `<p class="kit-catalog-body">${esc(it.body)}</p>` : ""}</div>${priceOf(it) ? `<p class="kit-catalog-price">${esc(priceOf(it))}</p>` : ""}</li>`).join("")}</ul></div>`).join("")}</div>${noteP(s)}${s.button ? `<p class="kit-cta-action">${button(s.button)}</p>` : ""}`, "catalog"),
      // 作品・音源・動画の一覧。外のサイトへのリンクだけを置く（埋め込み・外部への通信はしない）
      works: (s) => section("kit-works-section", s.heading, `${leadP(s)}<ol class="kit-works">${s.items.map((it) => { const k = it.kind || "audio"; return `<li class="kit-work"><div class="kit-work-text"><p class="kit-work-kind">${T.workKind[k]}${it.meta ? `<span class="kit-work-meta">${esc(it.meta)}</span>` : ""}</p><h3 class="kit-work-title">${esc(it.title)}</h3>${it.body ? `<p class="kit-work-body">${esc(it.body)}</p>` : ""}</div><p class="kit-work-action"><a class="btn btn-ghost" href="${esc(it.url)}" rel="noopener">${esc(it.linkLabel || T.workLink[k])}<span class="sr-only">：${esc(it.title)}${T.external}</span></a></p></li>`; }).join("")}</ol>${noteP(s)}`, "works"),
      flow: (s) => section("flow", s.heading, `<ol class="steps steps-cards" style="--steps: ${s.steps.length === 6 ? 3 : s.steps.length}">${s.steps.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>`, "flow"),
      cta: (s) => section("trial", s.heading, `<div class="callout">${paras(s.body)}<p class="kit-cta-action"><a class="btn btn-primary" href="${esc(linkHref(s.button))}"${linkAttrs(s.button)}>${esc(s.button.label)}</a></p></div>`, "cta"),
      text: (s) => section("text", s.heading, `<div class="kit-prose">${paras(s.body)}</div>`, "text"),
      "contact-form": (s) => section("contact-form", s.heading, (sid) => {
        const types = list(s.types);
        const form = formShell(s, sid, "f",
          field("f-name", T.name, true, `<input type="text" id="f-name" name="name" autocomplete="name" required>`)
          + field("f-email", T.email, true, `<input type="email" id="f-email" name="email" autocomplete="email" spellcheck="false" required>`)
          + (types.length ? field("f-type", T.type, true, `<select id="f-type" name="type" required><option value="">${T.choose}</option>${types.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("")}</select>`) : "")
          + field("f-message", T.message, true, `<textarea id="f-message" name="message" rows="6" required></textarea>`));
        return `${leadP(s)}${formAside(form)}`;
      }, "contact-form"),
      // 予約・相談フォーム。候補の日時を 3 つまで選ぶ（第 1 希望だけ必須）。日時は返事で確定する
      "booking-form": (s) => section("contact-form kit-booking", s.heading, (sid) => {
        const types = list(s.types);
        const phone = s.phone || "none";
        const cand = (n) => `<fieldset class="field kit-cand"><legend class="label">${esc(T.cand(n))} <span class="${n === 1 ? "badge-req" : "badge-opt"}">${n === 1 ? T.required : T.optional}</span></legend><div class="kit-cand-row"><div class="kit-cand-cell"><label class="kit-sublabel" for="b-date${n}">${T.candDate}</label><input type="date" id="b-date${n}" name="date${n}" min="${esc(today)}" data-kit-date${n === 1 ? " required" : ""}></div><div class="kit-cand-cell"><label class="kit-sublabel" for="b-time${n}">${T.candTime}</label><select id="b-time${n}" name="time${n}"${n === 1 ? " required" : ""}><option value="">${T.choose}</option>${s.timeSlots.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("")}</select></div></div></fieldset>`;
        const form = formShell(s, sid, "b",
          (types.length ? field("b-type", s.typeLabel || T.bookType, true, `<select id="b-type" name="type" required><option value="">${T.choose}</option>${types.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("")}</select>`) : "")
          + `<div class="kit-cands"><p class="hint">${esc(s.dateNote || T.candHint)}</p>${[1, 2, 3].map(cand).join("")}</div>`
          + field("b-name", T.name, true, `<input type="text" id="b-name" name="name" autocomplete="name" required>`)
          + field("b-email", T.email, true, `<input type="email" id="b-email" name="email" autocomplete="email" spellcheck="false" required>`)
          + (phone !== "none" ? field("b-tel", T.tel, phone === "required", `<input type="tel" id="b-tel" name="tel" autocomplete="tel" inputmode="tel"${phone === "required" ? " required" : ""}>`) : "")
          + field("b-message", s.messageLabel || T.bookMessage, false, `<textarea id="b-message" name="message" rows="5"></textarea>`));
        return `${leadP(s)}${formAside(form)}`;
      }, "booking-form"),
    };

    const secs = pg.sections;
    const hasHero = secs[0] && secs[0].type === "hero";
    let head = "";
    if (!hasHero) {
      const x = pg.intro || { heading: pg.title };
      head = `<div class="page-head${x.image ? " has-image" : ""}">${x.image ? `<div class="page-head-media">${img(x.image, x.alt, { eager: true })}</div>` : ""}<div class="wrap page-head-text"><h1 class="page-title">${esc(x.heading)}</h1>${x.lead ? `<div class="page-lead">${paras(x.lead)}</div>` : ""}</div></div>`;
    }
    const rendered = secs.map((s) => R[s.type](s));
    // ページ内の移動（pages の toc: true）。見出しが 2 つ以上あるときだけ出す
    const toc = pg.toc === true && tocItems.length > 1 ? `<nav class="kit-toc" aria-label="${T.toc}"><div class="wrap"><ul class="kit-chips">${tocItems.map((x) => `<li><a class="kit-chip" href="#${x.id}">${esc(x.heading)}</a></li>`).join("")}</ul></div></nav>` : "";
    const body = (hasHero ? [rendered[0], toc, ...rendered.slice(1)] : [head, toc, ...rendered]).filter(Boolean).join("\n");
    files.set(pageFile(pages, pg), layout({ pg, body, depth, href, asset, img }));
  }

  // 見つからないページ（Cloudflare Pages は 404.html があると、無い URL でこれを返す。無いと全部ホームを返してしまう）
  {
    const depth = "/";
    files.set("404.html", layout({
      pg: { slug: "404", title: T.notFoundTitle, description: T.notFoundBody, notFound: true },
      body: `<div class="page-head"><div class="wrap page-head-text"><h1 class="page-title">${T.notFoundTitle}</h1><div class="page-lead"><p>${T.notFoundBody}</p></div><p class="kit-cta-action"><a class="btn btn-primary" href="/">${T.backHome}</a></p></div></div>`,
      depth, href: (slug) => (bySlug.get(slug) === pages[0] ? "/" : `/${slug}/`), asset: (rel) => `/${rel}`,
    }));
  }

  function layout({ pg, body, depth, href, asset }) {
    const isHome = pg === pages[0];
    const title = isHome ? `${site.name}｜${pg.title}` : `${pg.title}｜${site.name}`;
    const url = siteUrl && !pg.notFound ? `${siteUrl}${pagePath(pages, pg)}` : "";
    // SNS で共有したときの写真: site.ogImage → ホームの hero の写真の順に使う（URL が決まっていないと出せない）
    const homeHero = pages[0].sections[0]?.type === "hero" ? pages[0].sections[0].image : "";
    const og = site.ogImage || homeHero;
    if (og) images.add(og);
    if (site.favicon) images.add(site.favicon);
    const meta = [
      `<meta charset="utf-8">`,
      `<meta name="viewport" content="width=device-width, initial-scale=1">`,
      `<title>${esc(title)}</title>`,
      `<meta name="description" content="${esc(pg.description)}">`,
      pg.notFound || site.noindex === true ? `<meta name="robots" content="noindex">` : "",
      url ? `<link rel="canonical" href="${esc(url)}">` : "",
      `<meta property="og:type" content="${isHome ? "website" : "article"}">`,
      `<meta property="og:site_name" content="${esc(site.name)}">`,
      `<meta property="og:title" content="${esc(title)}">`,
      `<meta property="og:description" content="${esc(pg.description)}">`,
      `<meta property="og:locale" content="${T.locale}">`,
      url ? `<meta property="og:url" content="${esc(url)}">` : "",
      og && siteUrl ? `<meta property="og:image" content="${esc(`${siteUrl}/${og}`)}">` : "",
      `<meta name="twitter:card" content="${og && siteUrl ? "summary_large_image" : "summary"}">`,
      site.favicon ? `<link rel="icon" href="${esc(asset(site.favicon))}">` : "",
      `<link rel="stylesheet" href="${asset("assets/base.css")}">`,
      `<link rel="stylesheet" href="${asset("assets/theme.css")}">`,
      `<link rel="stylesheet" href="${asset("assets/kit.css")}">`,
      `<script src="${asset("assets/site.js")}" defer></script>`,
      isHome ? `<script type="application/ld+json">${jsonLd(og)}</script>` : "",
    ].filter(Boolean).join("\n");
    const nav = pages.map((p) => `<li><a href="${esc(href(p.slug))}"${p === pg ? ' aria-current="page"' : ""}>${esc(p.nav)}</a></li>`).join("");
    const footNav = pages.map((p) => `<li><a href="${esc(href(p.slug))}">${esc(p.nav)}</a></li>`).join("");
    const sns = list(content.sns);
    const footContact = [
      list(biz.hours).length ? `<dt>${T.hours}</dt><dd>${list(biz.hours).map((r) => `${esc(r.day)} ${esc(r.time)}`).join("<br>")}</dd>` : "",
      addressText ? `<dt>${T.address}</dt><dd>${addressHtml}</dd>` : "",
      biz.phone ? `<dt>${T.phone}</dt><dd><a href="tel:${esc(biz.phone.replace(/[^\d+]/g, ""))}">${esc(biz.phone)}</a></dd>` : "",
      biz.email ? `<dt>${T.mail}</dt><dd><a href="mailto:${esc(biz.email)}">${esc(biz.email)}</a></dd>` : "",
    ].join("");
    return `<!doctype html>
<html lang="${lang}">
<head>
${meta}
</head>
<body class="layout-${esc(content.design.template)}" data-page="${esc(pg.slug)}">
<a class="skip-link" href="#main">${T.skip}</a>
${site.notice ? `<p class="kit-notice"><span class="wrap">${esc(site.notice)}</span></p>\n` : ""}<header class="site-header"><div class="wrap header-inner"><a class="brand" href="${esc(href(pages[0].slug))}"><span class="brand-name">${esc(site.name)}</span>${site.nameSub ? `<span class="brand-sub">${esc(site.nameSub)}</span>` : ""}</a><button type="button" class="nav-toggle" aria-expanded="false" aria-controls="site-nav"><span class="nav-toggle-bars" aria-hidden="true"></span><span class="nav-toggle-label">${T.menu}</span></button><nav class="nav" id="site-nav" aria-label="${T.menu}"><ul>${nav}</ul></nav></div></header>
<main id="main" tabindex="-1">
${body}
</main>
<footer class="site-footer"><div class="wrap footer-inner"><div class="footer-about"><p class="footer-name">${esc(site.name)}</p>${site.footerNote ? `<p class="footer-note">${esc(site.footerNote)}</p>` : ""}${footContact ? `<dl class="footer-contact">${footContact}</dl>` : ""}</div><ul class="footer-nav">${footNav}</ul>${sns.length ? `<ul class="footer-sns">${sns.map((x) => `<li><a href="${esc(x.url)}" rel="noopener">${esc(x.label)}</a></li>`).join("")}</ul>` : ""}<p class="copyright"><span>© ${year} ${esc(site.name)}</span><a class="kit-top" href="#main">${T.top}</a></p></div></footer>
</body>
</html>
`;
  }

  // 事業者の情報（構造化データ）。検索エンジンが、店名・住所・連絡先を読み取れるようにする
  function jsonLd(og) {
    const data = {
      "@context": "https://schema.org",
      "@type": site.businessType || "LocalBusiness",
      name: site.name,
      description: site.description,
    };
    if (siteUrl) data.url = `${siteUrl}/`;
    if (og && siteUrl) data.image = `${siteUrl}/${og}`;
    if (biz.phone) data.telephone = biz.phone;
    if (biz.email) data.email = biz.email;
    const a = biz.address || {};
    if (a.region || a.city || a.street || a.postalCode) {
      data.address = { "@type": "PostalAddress", addressCountry: lang === "ja" ? "JP" : undefined, addressRegion: a.region || undefined, addressLocality: a.city || undefined, streetAddress: a.street || undefined, postalCode: a.postalCode || undefined };
    }
    const sns = list(content.sns).map((x) => x.url);
    if (sns.length) data.sameAs = sns;
    // </script> で終わらないように < を文字コードで書く
    return JSON.stringify(data).replace(/</g, "\\u003c");
  }

  return { files, images };
}

/** sitemap.xml と robots.txt（サイトの URL が決まっているときだけ sitemap を作る） */
export function renderSeoFiles(content) {
  const siteUrl = content.site.siteUrl ? content.site.siteUrl.replace(/\/+$/, "") : "";
  const out = new Map();
  // noindex（検索に載せない）のときは sitemap を作らない。robots.txt では止めない（止めると noindex の指定が読まれないため）
  const indexable = content.site.noindex !== true;
  if (siteUrl && indexable) {
    const urls = content.pages.map((pg) => `  <url><loc>${esc(`${siteUrl}${pagePath(content.pages, pg)}`)}</loc></url>`).join("\n");
    out.set("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  }
  out.set("robots.txt", `User-agent: *\nAllow: /\n${siteUrl && indexable ? `\nSitemap: ${siteUrl}/sitemap.xml\n` : ""}`);
  return out;
}
