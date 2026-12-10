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
  },
};

export function esc(s) {
  return String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
const list = (v) => (Array.isArray(v) ? v : v ? [v] : []).filter(Boolean);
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
 * @param {{ root: string }} opts
 * @returns {{ files: Map<string, string>, images: Set<string> }} files は dist/ からの相対パス → HTML
 */
export function renderSite(content, { root }) {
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
    const usedIds = new Set();
    const sectionId = (type) => { if (usedIds.has(type)) return null; usedIds.add(type); return type; };
    let headingNo = 0;
    const section = (cls, heading, inner, type) => {
      const hid = `h-${++headingNo}`;
      const sid = sectionId(type);
      return `<section class="section ${cls}"${sid ? ` id="${sid}"` : ""} aria-labelledby="${hid}"><div class="wrap"><h2 class="section-title" id="${hid}">${esc(heading)}</h2>${inner}</div></section>`;
    };
    const hoursDl = () => list(biz.hours).map((r) => `<dt>${esc(r.day)}</dt><dd>${esc(r.time)}</dd>`).join("");
    const contactInfo = () => {
      const rows = [];
      if (list(biz.hours).length) rows.push(`<dt>${T.hours}</dt><dd>${list(biz.hours).map((r) => `${esc(r.day)} ${esc(r.time)}`).join("<br>")}${biz.hoursNote ? `<br>${esc(biz.hoursNote)}` : ""}</dd>`);
      if (addressText) rows.push(`<dt>${T.address}</dt><dd>${esc(addressText)}</dd>`);
      if (biz.phone) rows.push(`<dt>${T.phone}</dt><dd><a href="tel:${esc(biz.phone.replace(/[^\d+]/g, ""))}">${esc(biz.phone)}</a></dd>`);
      if (biz.email) rows.push(`<dt>${T.mail}</dt><dd><a href="mailto:${esc(biz.email)}">${esc(biz.email)}</a></dd>`);
      return rows.length ? `<dl class="contact-info">${rows.join("")}</dl>` : "";
    };

    // ---------- 部品（セクション）ごとの HTML ----------
    const R = {
      hero: (s) => `<section class="hero" aria-labelledby="hero-title">${s.image ? `<div class="hero-media">${img(s.image, s.alt, { eager: true })}</div>` : ""}<div class="hero-text">${s.eyebrow ? `<p class="eyebrow">${esc(s.eyebrow)}</p>` : ""}<h1 class="hero-title" id="hero-title">${esc(s.title)}</h1><div class="hero-sub">${s.lead ? `<p class="hero-lead">${esc(s.lead)}</p>` : ""}${s.button || s.button2 ? `<div class="hero-actions">${s.button ? `<a class="btn btn-primary" href="${esc(linkHref(s.button))}"${linkAttrs(s.button)}>${esc(s.button.label)}</a>` : ""}${s.button2 ? `<a class="btn btn-ghost" href="${esc(linkHref(s.button2))}"${linkAttrs(s.button2)}>${esc(s.button2.label)}</a>` : ""}</div>` : ""}</div></div></section>`,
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
      staff: (s) => section("staff", s.heading, `<ul class="cards cards-3">${s.items.map((it) => `<li class="card kit-staff">${it.image ? img(it.image, it.alt, { cls: "kit-staff-photo" }) : ""}<h3 class="card-title">${esc(it.name)}</h3>${it.role ? `<p class="course-meta">${esc(it.role)}</p>` : ""}${paras(it.body)}</li>`).join("")}</ul>`, "staff"),
      flow: (s) => section("flow", s.heading, `<ol class="steps steps-cards" style="--steps: ${Math.min(s.steps.length, 4)}">${s.steps.map((t) => `<li>${esc(t)}</li>`).join("")}</ol>`, "flow"),
      cta: (s) => section("trial", s.heading, `<div class="callout">${paras(s.body)}<p class="kit-cta-action"><a class="btn btn-primary" href="${esc(linkHref(s.button))}"${linkAttrs(s.button)}>${esc(s.button.label)}</a></p></div>`, "cta"),
      text: (s) => section("text", s.heading, `<div class="kit-prose">${paras(s.body)}</div>`, "text"),
      "contact-form": (s) => {
        const m = forms.method;
        const ready = (m === "mailto" && forms.to) || (m === "post" && forms.endpoint);
        // JavaScript が動かない環境でも送れるように、フォームそのものに送信先を入れておく
        //   post   … フォームサービスの受付 URL へ、そのまま送る
        //   mailto … ブラウザのメールの機能で送る（JavaScript があれば、件名と本文を整えてメールアプリを開く）
        const action = m === "post" && forms.endpoint ? ` action="${esc(forms.endpoint)}" method="post" accept-charset="UTF-8"` : m === "mailto" && forms.to ? ` action="mailto:${esc(forms.to)}" method="post" enctype="text/plain"` : "";
        const field = (id, label, required, control) => `<div class="field"><label class="label" for="${id}">${esc(label)} <span class="${required ? "badge-req" : "badge-opt"}">${required ? T.required : T.optional}</span></label>${control}</div>`;
        const types = list(s.types);
        const form = `<div class="form-flow"><form class="form" id="contact-form-body" data-kit-form data-method="${esc(m)}"${m === "mailto" && forms.to ? ` data-to="${esc(forms.to)}"` : ""} data-subject="${esc(`${site.name}：${s.heading}`)}"${s.doneText ? ` data-done="${esc(s.doneText)}"` : ""}${action}>`
          + `<div class="form-summary" role="alert" tabindex="-1" hidden></div>`
          + field("f-name", T.name, true, `<input type="text" id="f-name" name="name" autocomplete="name" required>`)
          + field("f-email", T.email, true, `<input type="email" id="f-email" name="email" autocomplete="email" required>`)
          + (types.length ? field("f-type", T.type, true, `<select id="f-type" name="type" required><option value="">${T.choose}</option>${types.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join("")}</select>`) : "")
          + field("f-message", T.message, true, `<textarea id="f-message" name="message" rows="6" required></textarea>`)
          // 迷惑な自動送信よけ（人には見えない欄。入力されていたら送らない）
          + `<div class="sr-only" aria-hidden="true"><label for="f-gotcha">${T.honeypot}</label><input type="text" id="f-gotcha" name="_gotcha" tabindex="-1" autocomplete="off"></div>`
          + (m === "post" ? `<input type="hidden" name="_subject" value="${esc(`${site.name}：${s.heading}`)}">` : "")
          + (ready ? "" : `<p class="notice">${T.notConfigured}</p>`)
          + `<div class="actions"><button type="submit" class="btn btn-primary"${ready ? "" : " disabled"}>${T.send}</button></div>`
          + `</form></div>`;
        return section("contact-form", s.heading, `${s.lead ? `<p class="lead">${esc(s.lead)}</p>` : ""}<div class="contact-grid"><div>${form}</div>${contactInfo()}</div>`, "contact-form");
      },
    };

    const secs = pg.sections;
    const hasHero = secs[0] && secs[0].type === "hero";
    let head = "";
    if (!hasHero) {
      const x = pg.intro || { heading: pg.title };
      head = `<div class="page-head${x.image ? " has-image" : ""}">${x.image ? `<div class="page-head-media">${img(x.image, x.alt, { eager: true })}</div>` : ""}<div class="wrap page-head-text"><h1 class="page-title">${esc(x.heading)}</h1>${x.lead ? `<div class="page-lead">${paras(x.lead)}</div>` : ""}</div></div>`;
    }
    const body = head + secs.map((s) => R[s.type](s)).join("\n");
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
      pg.notFound ? `<meta name="robots" content="noindex">` : "",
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
      addressText ? `<dt>${T.address}</dt><dd>${esc(addressText)}</dd>` : "",
    ].join("");
    return `<!doctype html>
<html lang="${lang}">
<head>
${meta}
</head>
<body class="layout-${esc(content.design.template)}" data-page="${esc(pg.slug)}">
<a class="skip-link" href="#main">${T.skip}</a>
<header class="site-header"><div class="wrap header-inner"><a class="brand" href="${esc(href(pages[0].slug))}"><span class="brand-name">${esc(site.name)}</span>${site.nameSub ? `<span class="brand-sub">${esc(site.nameSub)}</span>` : ""}</a><button type="button" class="nav-toggle" aria-expanded="false" aria-controls="site-nav"><span class="nav-toggle-bars" aria-hidden="true"></span><span class="nav-toggle-label">${T.menu}</span></button><nav class="nav" id="site-nav" aria-label="${T.menu}"><ul>${nav}</ul></nav></div></header>
<main id="main" tabindex="-1">
${body}
</main>
<footer class="site-footer"><div class="wrap footer-inner"><div class="footer-about"><p class="footer-name">${esc(site.name)}</p>${site.footerNote ? `<p class="footer-note">${esc(site.footerNote)}</p>` : ""}${footContact ? `<dl class="footer-contact">${footContact}</dl>` : ""}</div><ul class="footer-nav">${footNav}</ul>${sns.length ? `<ul class="footer-sns">${sns.map((x) => `<li><a href="${esc(x.url)}" rel="noopener">${esc(x.label)}</a></li>`).join("")}</ul>` : ""}<p class="copyright">© ${year} ${esc(site.name)}</p></div></footer>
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
  if (siteUrl) {
    const urls = content.pages.map((pg) => `  <url><loc>${esc(`${siteUrl}${pagePath(content.pages, pg)}`)}</loc></url>`).join("\n");
    out.set("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`);
  }
  out.set("robots.txt", `User-agent: *\nAllow: /\n${siteUrl ? `\nSitemap: ${siteUrl}/sitemap.xml\n` : ""}`);
  return out;
}
