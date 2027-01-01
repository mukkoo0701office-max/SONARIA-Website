/*
 * STRAURA: 旧ホームページ（Jimdo Creator / www.mukkoo0701music.jp）に置く「サイト移行のお知らせ」ウィジェット
 * 正本: docs/legacy-site/MIGRATION_WIDGET.md
 *
 * 使い方（Jimdo の「ウィジェット/HTML」に貼る。Jimdo は保存時に独自タグを消すので div で書く）:
 *   <div data-straura-migration="top"><a href="https://straura.jp/ja/">新しいホームページ「STRAURA」はこちら</a></div>
 *   <script src="https://straura.jp/widgets/legacy-migration.js" defer></script>
 *
 * 属性:
 *   data-straura-migration = "top"（トップ用・大型） | "lesson"（旧レッスンページ用・小型） | "scores"（旧楽譜ページ用・小型）
 *   data-heading-level = 2〜4（見出しのレベル。省略時は 2）
 *   ※ Jimdo 以外では <straura-migration variant="top" heading-level="2"> とも書ける
 *
 * 見た目は STRAURA のトップ（HeroCarousel）に合わせる:
 *   写真＋ネイビーのグラデーション／ゴールドの小さな英字ラベル／明朝系の見出し／STRAURA のテキストロゴ（Georgia）／ピル型ボタン
 *
 * Jimdo のテーマ CSS に左右されないための設計:
 *   - Shadow DOM の中に描画する（外のセレクタは中に届かない）
 *   - 文字の設定はホストから継承させず、外から届かない .w に直接書く（外の `* { … !important }` にも負けない）
 *   - 寸法はすべて px（Jimdo が html の font-size を変えても崩れない）
 *   - タグの中に書いたリンクは、スクリプトが読めなかったときだけ表示される予備
 *
 * 文言・写真を直すときは、下の CONTENT だけを書き換える（main をマージすると straura.jp に反映され、旧サイトは貼り直し不要）。
 */
(function () {
  "use strict";
  if (!window.customElements || !Element.prototype.attachShadow) return; // 古いブラウザは予備のリンクのまま
  // 同じページに何度貼っても、すでに置いたものには二度描画しない（mount の data-straura-mounted で判定）

  var SITE = "https://straura.jp/ja";
  // 写真はこのスクリプトと同じ場所の img/ から読む（本番は https://straura.jp/widgets/img/。確認用ページではリポジトリ内のファイル）
  var IMG = (function () {
    try { return new URL("img/", document.currentScript.src).href; } catch (e) { return "https://straura.jp/widgets/img/"; }
  })();
  // 計測用（GA4 で旧サイトからの流入を見分ける）。utm_content に「どのウィジェットのどのリンクか」を入れる
  function track(path, variant, id) {
    return SITE + path + "?utm_source=mukkoo0701music&utm_medium=referral&utm_campaign=site_migration&utm_content=" + variant + "-" + id;
  }

  // 文言（固定の文字列だけ。利用者の入力や属性値は HTML に入れない）
  // [確定] 次の4点は必ず残す: 2027年8月末を目安の閉鎖と STRAURA への完全移行／レッスン／無料楽譜ライブラリ／新ホームページへの誘導
  var CONTENT = {
    top: {
      image: "hero.webp", w: 1280, h: 720,
      eyebrow: "SITE RENEWAL",
      heading: "サイト移行のお知らせ",
      lead: "現在、このホームページの内容は順次、新しいホームページ「STRAURA（ストラウラ）」へ移行しています。",
      body: [
        "レッスンのご案内、無料楽譜ライブラリ、各種サービスのお申し込みは、今後新ホームページ側へ順次集約してまいります。",
        // 2026-12-13 ホームページ制作の告知（claude-hub #256 の作業台7 の案・STRAURA 責任者の採用）。移行案内は 2027年8月まで残るので値段は書かない
        "STRAURA では、個人の講師や楽器店などのホームページ制作も承っております。",
      ],
      timeline: [
        { when: "現在", what: "各ページを順次 STRAURA へ移行中" },
        { when: "2027年8月末（目安）", what: "現在のホームページを閉鎖し、STRAURA へ完全移行", end: true },
      ],
      closing: "今後はぜひ、新しいホームページをご利用ください。",
      primary: { text: "新ホームページを見る", path: "/", id: "home" },
      cards: [
        { image: "lessons.webp", title: "レッスン", desc: "ヴァイオリン・弦楽器のレッスンのご案内とお申し込み", text: "レッスンはこちら", path: "/lessons/", id: "lessons" },
        { image: "scores.webp", title: "無料楽譜ライブラリ", desc: "弦楽器の無料楽譜を、より探しやすく", text: "無料楽譜ライブラリはこちら", path: "/scores/", id: "scores" },
      ],
    },
    lesson: {
      image: "lessons.webp", w: 720, h: 480,
      eyebrow: "LESSONS",
      heading: "レッスンのお申し込みは新ホームページへ移行中です",
      body: ["予約や詳細のご案内は、今後 STRAURA 側へ順次集約してまいります。"],
      note: ["2027年8月末を目安に、", "現サイトは閉鎖予定です"],
      primary: { text: "新しいレッスンページを見る", path: "/lessons/", id: "lessons" },
    },
    scores: {
      image: "scores.webp", w: 720, h: 480,
      eyebrow: "FREE SCORE LIBRARY",
      heading: "無料楽譜ライブラリは新ホームページへ移行中です",
      body: ["今後は STRAURA にて、より探しやすい形で楽譜をご案内していきます。"],
      note: ["2027年8月末を目安に、", "現サイトは閉鎖予定です"],
      primary: { text: "新しい楽譜ライブラリを見る", path: "/scores/", id: "scores" },
    },
  };

  // 色は STRAURA のデザイントークン（docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md）。
  // ゴールドの文字はネイビー地（写真の暗い部分）の上だけ。白地では線・点・アイコンにだけ使う
  var CSS = [
    ":host{all:initial !important;display:block !important;contain:content;container:straura/inline-size !important}",
    ":host([hidden]){display:none !important}",
    "*,*::before,*::after{box-sizing:border-box}",
    ".w{--navy:#182B45;--navy-2:#22395B;--gold:#B79656;--paper:#FAF9F6;--card:#FFFFFF;--ink:#2F3A4A;--muted:#5B6474;--line:#E5E0D6;--subtle:#F3F1EC;",
    "--serif:Georgia,'Hiragino Mincho ProN','Yu Mincho','YuMincho','Noto Serif JP',serif;",
    "font-family:system-ui,-apple-system,'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic UI',Meiryo,sans-serif;",
    "font-size:15px;font-weight:400;font-style:normal;line-height:1.85;color:var(--ink);text-align:left;letter-spacing:0.02em;",
    "word-spacing:normal;text-transform:none;text-indent:0;white-space:normal;-webkit-text-size-adjust:100%;text-size-adjust:100%;",
    "margin:24px auto;max-width:880px;background:var(--card);border:1px solid var(--line);border-radius:17px;overflow:hidden;",
    "box-shadow:0 1px 2px rgba(24,43,69,.04),0 12px 32px -18px rgba(24,43,69,.28)}",
    "p,h2,h3,h4,ol,ul,li{margin:0;padding:0}",
    "img{display:block;max-width:none;border:0}",
    "strong{font-weight:700;color:var(--navy);white-space:nowrap}",

    // ── 写真の見出し（トップのメインビジュアルと同じ作り）
    ".hero{position:relative;background:var(--navy);color:#FFFFFF;overflow:hidden}",
    ".hero img{width:100%;height:100%;object-fit:cover;position:absolute;inset:0}",
    ".shade{position:absolute;inset:0;background:linear-gradient(to top,rgba(24,43,69,.95) 0%,rgba(24,43,69,.72) 45%,rgba(24,43,69,.5) 75%,rgba(24,43,69,.7) 100%)}",
    ".hero-in{position:relative;display:flex;flex-direction:column;justify-content:flex-end;min-height:280px;padding:24px 22px 24px}",
    ".brand{display:flex;flex-wrap:wrap;align-items:baseline;gap:4px 10px;margin-bottom:auto;padding-bottom:28px}",
    ".logo{font-family:var(--serif);font-size:20px;line-height:1;letter-spacing:.08em;color:#FFFFFF}",
    ".tag{font-size:9px;letter-spacing:.22em;color:var(--gold);white-space:nowrap}",
    ".eyebrow{font-size:11px;font-weight:700;letter-spacing:.25em;color:var(--gold);text-shadow:0 1px 6px rgba(24,43,69,.6)}",
    ".heading{margin-top:6px;font-family:var(--serif);font-weight:600;font-size:24px;line-height:1.35;letter-spacing:.03em;color:#FFFFFF}",
    ".lead{margin-top:8px;font-size:14px;line-height:1.75;color:rgba(255,255,255,.92)}",

    // ── 本文
    ".body{padding:24px 22px 26px}",
    ".text p+p{margin-top:10px}",

    // 移行のスケジュール（縦の線と点）
    ".timeline{list-style:none;margin-top:20px;padding:16px 18px;background:var(--paper);border:1px solid var(--line);border-radius:12px}",
    ".timeline li{position:relative;padding-left:24px}",
    ".timeline li+li{margin-top:12px}",
    ".timeline li::before{content:'';position:absolute;left:2px;top:7px;width:11px;height:11px;border-radius:50%;background:var(--card);border:2px solid var(--gold)}",
    ".timeline li.end::before{background:var(--navy);border-color:var(--navy)}",
    ".timeline li:not(:last-child)::after{content:'';position:absolute;left:7px;top:20px;bottom:-12px;width:1px;background:var(--gold);opacity:.6}",
    ".when{display:block;font-size:12px;font-weight:700;letter-spacing:.06em;color:var(--navy)}",
    ".what{display:block;font-size:14px;line-height:1.7}",
    ".end .what{font-weight:700;color:var(--navy)}",
    ".closing{margin-top:16px;font-size:14px;color:var(--muted)}",

    // 主ボタン（ネイビーのピル型）
    ".cta{display:flex;align-items:center;justify-content:center;gap:10px;margin-top:18px;min-height:52px;padding:14px 18px;border-radius:999px;",
    "background:var(--navy);color:#FFFFFF;font-size:15px;font-weight:700;letter-spacing:.03em;line-height:1.4;text-align:center;text-decoration:none;",
    "transition:background-color .15s ease}",
    ".cta:hover{background:var(--navy-2)}",

    // サービスのカード（写真つき）
    ".cards{display:grid;grid-template-columns:1fr;gap:12px;margin-top:16px;list-style:none}",
    ".card{display:flex;align-items:stretch;min-height:104px;height:100%;background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;text-decoration:none;color:var(--ink);",
    "transition:border-color .15s ease,box-shadow .15s ease}",
    ".card:hover{border-color:var(--navy);box-shadow:0 8px 20px -14px rgba(24,43,69,.5)}",
    ".thumb{position:relative;flex:none;width:88px;overflow:hidden;background:var(--subtle)}",
    ".thumb img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;transition:transform .4s ease}",
    ".card:hover .thumb img{transform:scale(1.05)}",
    ".card-in{display:flex;flex-direction:column;justify-content:center;gap:2px;padding:12px 12px 12px 14px;min-width:0}",
    ".card-title{font-family:var(--serif);font-size:17px;font-weight:600;line-height:1.4;color:var(--navy)}",
    ".card-desc{font-size:12.5px;line-height:1.6;color:var(--muted)}",
    ".card-go{display:block;margin-top:4px;font-size:13px;line-height:1.5;font-weight:700;color:var(--navy)}",
    ".card-go .arrow{display:inline-block;vertical-align:-2px;margin-left:6px}",
    ".nw{display:inline-block}",
    ".card:hover .card-go span{text-decoration:underline;text-underline-offset:3px}",
    ".arrow{width:15px;height:15px;flex:none}",

    // ── 小型版（写真を上／PC では左に置く）
    ".w.compact{max-width:760px;margin:20px auto}",
    ".compact .hero-in{min-height:150px;padding:18px 20px 16px}",
    ".compact .brand{padding-bottom:16px}",
    ".compact .heading{font-size:19px;line-height:1.45;color:var(--navy);margin-top:4px}",
    ".compact .body{padding:18px 20px 20px}",
    ".compact .text{margin-top:8px}",
    ".label{display:flex;align-items:center;gap:8px;font-size:11px;font-weight:700;letter-spacing:.2em;color:var(--navy)}",
    ".label::before{content:'';width:18px;height:1px;background:var(--gold)}",
    ".note{display:flex;align-items:flex-start;gap:8px;margin-top:12px;padding:10px 12px;background:var(--paper);border:1px solid var(--line);border-radius:10px;font-size:13px;line-height:1.6;color:var(--navy);font-weight:600}",
    ".note svg{flex:none;width:16px;height:16px;margin-top:2px;color:var(--gold)}",
    ".compact .cta{margin-top:16px;min-height:48px;font-size:14.5px}",
    ".more{display:inline-block;margin-top:12px;padding:6px 2px;font-size:13.5px;font-weight:700;color:var(--navy);text-decoration:underline;text-underline-offset:3px}",
    ".more:hover{text-decoration-thickness:2px}",

    // フォーカスリング: ネイビーの外枠＋白いすき間（写真の上でも白地でも見える）
    "a:focus{outline:none}",
    "a:focus-visible{outline:3px solid var(--navy);outline-offset:3px;box-shadow:0 0 0 3px #FFFFFF}",

    // ── 幅が広いとき（モバイルファースト。ここで上書き）
    // 画面の幅ではなく「置かれた場所の幅」で切り替える（container query）。旧サイトは PC でも本文の幅が約 570px しかないため
    "@container straura (min-width:600px){",
    ".hero-in{min-height:300px;padding:28px 36px 30px;max-width:76%}",
    ".shade{background:linear-gradient(to right,rgba(24,43,69,.94) 0%,rgba(24,43,69,.78) 50%,rgba(24,43,69,.25) 80%,rgba(24,43,69,.05) 100%)}",
    ".heading{font-size:28px}",
    ".lead{font-size:15px}",
    ".body{padding:28px 36px 32px}",
    ".cta{display:inline-flex;min-width:300px}",
    "}",
    "@container straura (min-width:760px){",
    ".hero-in{min-height:320px;padding:30px 44px 34px;max-width:64%}",
    ".heading{font-size:32px}",
    ".body{padding:30px 44px 34px}",
    ".cards{grid-template-columns:1fr 1fr;gap:14px}",
    "}",
    // スマホ（幅 305px 前後）では見出し・ボタンの文字が折り返さないよう小さめにし、少し広ければ戻す
    "@container straura (min-width:360px){.heading{font-size:26px;letter-spacing:.04em}.cta{padding:14px 26px;letter-spacing:.06em}.compact .cta{font-size:15px}}",
    "@container straura (min-width:420px){.thumb{width:116px}}",
    // 小型版: 写真を左、本文を右に
    "@container straura (min-width:540px){",
    ".w.compact{display:grid;grid-template-columns:38% 1fr}",
    ".compact .hero-in{max-width:none;height:100%;min-height:240px;padding:18px 20px 16px}",
    ".compact .shade{background:linear-gradient(to top,rgba(24,43,69,.88) 0%,rgba(24,43,69,.3) 50%,rgba(24,43,69,.25) 75%,rgba(24,43,69,.6) 100%)}",
    ".compact .body{padding:24px 28px;display:flex;flex-direction:column;justify-content:center}",
    ".compact .heading{font-size:19px}",
    ".compact .cta{display:inline-flex;align-self:flex-start;min-width:0}",
    "}",
    "@media (prefers-reduced-motion:reduce){*{transition:none !important}.card:hover .thumb img{transform:none}}",
    // Windows のハイコントラストなど: 枠・文字を OS の色に任せる
    "@media (forced-colors:active){.w,.card,.timeline,.note{border:1px solid CanvasText}.cta{border:2px solid LinkText}.shade{display:none}}",
  ].join("");

  var ARROW = '<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var CALENDAR = '<svg viewBox="0 0 16 16" aria-hidden="true" focusable="false"><rect x="2" y="3" width="12" height="11" rx="2" fill="none" stroke="currentColor" stroke-width="1.4"/><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/></svg>';
  // 写真は装飾（意味は文字で伝える）なので alt="" にする
  function img(name, w, h, eager) {
    return '<img src="' + IMG + name + '" width="' + w + '" height="' + h + '" alt="" ' + (eager ? '' : 'loading="lazy" ') + 'decoding="async">';
  }
  // ロゴ原本が来るまでのテキストロゴ（サイトのヘッダーと同じ Georgia）。読み上げは見出しの文章に任せる
  var BRAND = '<p class="brand" aria-hidden="true"><span class="logo">STRAURA</span><span class="tag">STRINGS × AURA</span></p>';
  var uid = 0;

  function renderTop(c, level, id) {
    var h = '<section class="w" aria-labelledby="' + id + '">' +
      '<div class="hero">' + img(c.image, c.w, c.h, true) + '<div class="shade" aria-hidden="true"></div>' +
      '<div class="hero-in">' + BRAND +
      '<p class="eyebrow" aria-hidden="true">' + c.eyebrow + '</p>' +
      '<h' + level + ' class="heading" id="' + id + '">' + c.heading + '</h' + level + '>' +
      '<p class="lead">' + c.lead + '</p></div></div>' +
      '<div class="body"><div class="text"><p>' + c.body.join('</p><p>') + '</p></div>' +
      '<ol class="timeline" aria-label="移行の予定">';
    for (var i = 0; i < c.timeline.length; i++) {
      var t = c.timeline[i];
      h += '<li' + (t.end ? ' class="end"' : '') + '><span class="when">' + t.when + '</span><span class="what">' + t.what + '</span></li>';
    }
    h += '</ol><p class="closing">' + c.closing + '</p>' +
      '<a class="cta" href="' + track(c.primary.path, "top", c.primary.id) + '"><span>' + c.primary.text + '</span>' + ARROW + '</a>' +
      '<ul class="cards">';
    for (var j = 0; j < c.cards.length; j++) {
      var k = c.cards[j];
      h += '<li><a class="card" href="' + track(k.path, "top", k.id) + '">' +
        '<span class="thumb">' + img(k.image, 720, 480, false) + '</span>' +
        '<span class="card-in"><span class="card-title">' + k.title + '</span><span class="card-desc">' + k.desc + '</span>' +
        '<span class="card-go"><span>' + k.text + '</span>' + ARROW + '</span></span></a></li>';
    }
    return h + '</ul></div></section>';
  }

  // 旧サイトの楽譜の記事で、STRAURA に同じ曲がある場合（work = { w: 作品 ID, t: 作曲家「曲名」 }）は、
  // 曲名の入った一文を足し、主ボタンをその作品のページへの案内にする。楽譜ライブラリの入口へのリンクも残す
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (ch) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]; });
  }
  function renderCompact(c, variant, level, id, work) {
    var body = c.body.slice();
    var primary = c.primary;
    var more = "";
    if (work) {
      body.push("この記事の曲（" + esc(work.t) + "）は、STRAURA の楽譜ページでご覧いただけます。");
      primary = { text: "この曲の楽譜を見る", path: "/scores/" + encodeURIComponent(work.w) + "/", id: "work" };
      more = '<a class="more" href="' + track(c.primary.path, variant, c.primary.id) + '">楽譜ライブラリの入口へ</a>';
    }
    return '<section class="w compact" aria-labelledby="' + id + '">' +
      '<div class="hero">' + img(c.image, c.w, c.h, false) + '<div class="shade" aria-hidden="true"></div>' +
      '<div class="hero-in">' + BRAND + '<p class="eyebrow" aria-hidden="true">' + c.eyebrow + '</p></div></div>' +
      '<div class="body"><p class="label">お知らせ</p>' +
      '<h' + level + ' class="heading" id="' + id + '">' + c.heading + '</h' + level + '>' +
      '<div class="text"><p>' + body.join('</p><p>') + '</p></div>' +
      '<p class="note">' + CALENDAR + '<span><span class="nw">' + c.note.join('</span><span class="nw">') + '</span></span></p>' +
      '<a class="cta" href="' + track(primary.path, variant, primary.id) + '"><span>' + primary.text + '</span>' + ARROW + '</a>' +
      more +
      '</div></section>';
  }

  // 要素の中身を Shadow DOM のウィジェットに置き換える（予備のリンクは表示されなくなる）
  function mount(el, variant, levelAttr, work) {
    if (el.shadowRoot || el.getAttribute("data-straura-mounted")) return;
    if (!Object.prototype.hasOwnProperty.call(CONTENT, variant)) variant = "top"; // 想定外の値はトップ用にする
    var level = parseInt(levelAttr, 10);
    if (!(level >= 2 && level <= 4)) level = 2;
    var id = "straura-migration-heading-" + ++uid;
    var c = CONTENT[variant];
    var html = variant === "top" ? renderTop(c, level, id) : renderCompact(c, variant, level, id, variant === "scores" ? work : null);
    el.setAttribute("data-straura-mounted", "1");
    el.attachShadow({ mode: "open" }).innerHTML = "<style>" + CSS + "</style>" + html;
  }

  // 書き方1: <straura-migration variant="top">（Jimdo 以外のサイト向け）
  if (!customElements.get("straura-migration")) {
    customElements.define("straura-migration", class extends HTMLElement {
      connectedCallback() { mount(this, this.getAttribute("variant"), this.getAttribute("heading-level")); }
    });
  }

  // 書き方2: <div data-straura-migration="top">（Jimdo 用）
  // Jimdo の「ウィジェット/HTML」は保存時に知らないタグ（straura-migration）を消すため、普通の div で置けるようにする
  function scan() {
    var list = document.querySelectorAll("div[data-straura-migration]");
    for (var i = 0; i < list.length; i++) {
      // data-legacy-path：旧サイトの記事のパスを指定して、曲ごとの案内を手で置く・確認用ページで見るため
      var lp = list[i].getAttribute("data-legacy-path");
      var work = lp && Object.prototype.hasOwnProperty.call(WORK_MAP, lp) ? WORK_MAP[lp] : null;
      mount(list[i], list[i].getAttribute("data-straura-migration"), list[i].getAttribute("data-heading-level"), work);
    }
  }

  // ── 旧サイトの「無料楽譜ライブラリ」配下のページに自動で置く（2026-12-10 運営者の依頼）
  // 旧サイトの楽譜ページはブログ記事の形で約170ページあり、1ページずつ手で置くのは現実的でないため、
  // Jimdo の「ヘッダー編集（ホームページ全体）」にこのスクリプトを1行だけ入れ、下の一覧のページでだけ記事タイトルの下に置く。
  // 一覧は 2026-12-10 に旧サイトの無料楽譜ライブラリ（/imslp/弦楽/ヴァイオリン/無料楽譜ライブラリ/）から辿れる記事を集めたもの
  // （運指運弓サービスの記事は楽譜ページではないので除いた）。追加・削除はこの配列を書き換える
  var AUTO_PLACE = { variant: "scores", paths: ["/2013/01/21/モーツァルト-アイネ-クライネ-ナハトムジーク/", "/2013/02/24/モーツァルト-ディヴェルティメント-k136/", "/2013/02/24/モーツァルト-ディヴェルティメント-k137/", "/2013/03/02/j-s-バッハ-無伴奏チェロ組曲/", "/2014/06/03/ボロディン-弦楽四重奏no-2/", "/2014/06/04/ハイドン-弦楽四重奏op76no3-皇帝/", "/2014/06/13/j-s-bach-ヴァイオリン協奏曲no-1/", "/2014/07/23/ウォーロック-カプリオール組曲/", "/2014/10/02/ハイドン-弦楽四重奏-ひばり/", "/2014/10/08/モーツァルト-弦楽四重奏kv465-不協和音/", "/2015/04/05/ラヴェル-弦楽四重奏/", "/2015/05/19/モーツァルト-二台のヴァイオリンの為の二重奏曲op-70/", "/2015/05/19/弦楽オーケストラ-楽譜倉庫/", "/2015/05/19/弦楽二重奏曲-楽譜倉庫/", "/2015/05/20/ルクレール-二台のヴァイオリンの為のソナタ/", "/2015/05/22/ザイツ-ヴァイオリン協奏曲no-5/", "/2015/05/22/シベリウス-ヴァイオリン協奏曲/", "/2015/05/22/チャイコフスキー-ヴァイオリン協奏曲/", "/2015/05/22/ドヴォルザーク-ヴァイオリン協奏曲/", "/2015/05/22/メンデルスゾーン-ヴァイオリン協奏曲/", "/2015/05/22/モーツァルト-ヴァイオリン協奏曲/", "/2015/05/22/ヴァイオリン協奏曲-無料楽譜倉庫/", "/2015/05/24/ブラームス-ヴァイオリン協奏曲-op-77/", "/2015/05/24/ベートーヴェン-ヴァイオリンとチェロの二重奏曲/", "/2015/06/30/モーツァルト-ヴァイオリンとヴィオラの為の二重奏曲-kv-423-kv-424/", "/2015/11/30/弦楽四重奏-楽譜倉庫/", "/2015/12/13/モーツァルト-前奏曲とフーガk-404a-弦楽三重奏-vn-va-vc/", "/2015/12/13/弦楽三重奏-楽譜倉庫/", "/2016/01/14/エルガー-愛の挨拶/", "/2016/01/14/クライスラー-コレルリ主題による変奏曲/", "/2016/01/14/クライスラー-序奏とアレグロ/", "/2016/01/14/サンサーンス-ハバネラ/", "/2016/01/14/サンサーンス-序奏とロンドカプリチオーソ/", "/2016/01/14/ドヴォルザーク-ユーモレスクop101-7/", "/2016/01/14/ドヴォルザーク-４つのロマンティックな小品/", "/2016/01/14/マスネ-タイスの瞑想曲/", "/2016/01/14/ヴァイオリン-コンサートピース楽譜倉庫/", "/2016/01/14/ヴィエニアフスキー-スケルツォタランテラ/", "/2016/01/14/ヴィエニアフスキー-レゲンデ-伝説曲-op17/", "/2016/01/14/ヴィエニアフスキー-華麗なるポロネーズ第1番op4/", "/2016/01/14/ヴィエニアフスキー-華麗なるポロネーズ第2番op21/", "/2016/01/15/クライスラー-中国の太鼓/", "/2016/01/15/サラサーテ-ツィゴイネルワイゼン/", "/2016/01/15/ベートーヴェン-ロマンス-op-50/", "/2016/01/18/シューベルト-弦楽三重奏-d-471/", "/2016/01/18/シューベルト-弦楽三重奏曲変ロ長調d-581/", "/2016/01/18/ドホナーニ-弦楽三重奏の為のセレナーデ-ハ長調op-10/", "/2016/01/18/ベートーヴェン-弦楽三重奏のためのセレナーデ-ニ長調op-8/", "/2016/01/18/ベートーヴェン-弦楽三重奏曲変ホ長調op-3/", "/2016/01/18/ルーセル-弦楽三重奏曲op-58/", "/2016/07/21/ベートーヴェン-弦楽四重奏第1番op18-1/", "/2016/07/21/ベートーヴェン-弦楽四重奏第2番op18-2/", "/2016/07/21/ベートーヴェン-弦楽四重奏第3番op18-3/", "/2016/07/21/ベートーヴェン-弦楽四重奏第4番op18-4/", "/2016/07/21/ベートーヴェン-弦楽四重奏第5番op18-5/", "/2016/07/21/ベートーヴェン-弦楽四重奏第6番op18-6/", "/2016/07/21/ベートーヴェン-弦楽四重奏第7番op59-1/", "/2016/07/21/ベートーヴェン-弦楽四重奏第8番op59-2/", "/2016/07/21/ベートーヴェン-弦楽四重奏第9番op59-3/", "/2016/08/19/クライスラー-rondino-on-a-theme-of-beethoven/", "/2016/08/19/クライスラー-おもちゃの兵隊の行進曲/", "/2016/08/19/クライスラー-プルチネッラ/", "/2016/08/19/クライスラー-愛の喜び/", "/2016/08/19/クライスラー-美しきロスマリン/", "/2016/08/20/イザイ-無伴奏ヴァイオリンソナタ/", "/2016/08/21/クライスラー-シチリアーノとリゴードン/", "/2016/08/21/クライスラー-ロマンス/", "/2016/09/02/カイザー-ヴァイオリン練習曲1巻-2巻-3巻/", "/2016/09/02/シベリウス-アンダンテフェスティーヴォ/", "/2016/09/02/ブラームス-ヴァイオリンソナタ第１番-雨の歌/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第9番-クロイツェル-op-47/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第１番op-12-1/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第１０番op-96/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第２番op-12-2/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第３番op-12-3/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第４番op-23/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第５番-春-op-24/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第６番op-30-1/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第７番op-30-2/", "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第８番op-30-3/", "/2016/09/02/ヴィエニアフスキー-ヴァイオリン協奏曲第2番/", "/2016/09/02/ヴィエニアフスキー-ヴァイオリン協奏曲第１番/", "/2016/09/02/ヴィタリ-シャコンヌ/", "/2016/09/07/グラズノフ-ヴァイオリン協奏曲op-82/", "/2016/09/07/パガニーニ-ヴァイオリン協奏曲第１番op-6/", "/2016/09/07/ブルッフ-ヴァイオリン協奏曲第1番op-26/", "/2016/09/07/プロコフィエフ-ヴァイオリン協奏曲第１番op-19/", "/2016/09/07/ラロ-スペイン交響曲op-21/", "/2016/09/07/ローデ-24のカプリス/", "/2016/11/01/エルガー-チェロ協奏曲op-85/", "/2016/11/01/シューベルト-アルペジオーネソナタ-vc版/", "/2016/11/01/シューベルト-アルペジオーネソナタ-viola版/", "/2016/11/01/シューマン-おとぎの絵本op-113/", "/2016/11/01/シューマン-チェロ協奏曲op129/", "/2016/11/01/チャイコフスキー-ロココの主題による変奏曲op-33/", "/2016/11/01/フォーレ-エレジー/", "/2016/11/01/フォーレ-シシリエンヌ/", "/2016/11/01/ポッパー-チェロ協奏曲第１-2-3-5番/", "/2016/11/01/ラフマニノフ-ヴォカリーズop-34/", "/2016/11/02/ショパン-スケルツォ-no-1-op-20/", "/2016/11/02/ショパン-スケルツォ-no-2-op-31/", "/2016/11/02/ショパン-スケルツォ-no-3-op-39/", "/2016/11/02/ショパン-スケルツォ-no-4-op-54/", "/2016/11/02/ショパン-バラード第1番op-23/", "/2016/11/02/ショパン-バラード第2番op-38/", "/2016/11/02/ショパン-バラード第3番op-47/", "/2016/11/02/ショパン-バラード第4番op-52/", "/2016/11/02/チェロ楽曲-無料楽譜倉庫/", "/2016/11/02/ピアノ楽曲-無料楽譜倉庫/", "/2016/11/02/ヴィオラ楽曲-無料楽譜倉庫/", "/2016/11/04/シューマン-ピアノ三重奏第１番op-63/", "/2016/11/04/シューマン-ピアノ三重奏第２番op-80/", "/2016/11/04/シューマン-ピアノ三重奏第３番op-110/", "/2016/11/04/チャイコフスキー-ピアノ三重奏op-50-偉大な芸術家の思い出/", "/2016/11/04/フォーレ-ピアノ三重奏op-120/", "/2016/11/04/フォーレ-ピアノ四重奏第１番op-15/", "/2016/11/04/ブラームス-ピアノ三重奏第１番op-8/", "/2016/11/04/ブラームス-ピアノ三重奏第２番op-87/", "/2016/11/04/ブラームス-ピアノ三重奏第３番op-101/", "/2016/11/04/ブラームス-ピアノ四重奏第１番op-25/", "/2016/11/04/ブラームス-ピアノ四重奏第２番op-26/", "/2016/11/04/ブラームス-ピアノ四重奏第３番op-60/", "/2016/11/04/メンデルスゾーン-ピアノ三重奏第１番op-49/", "/2016/11/04/メンデルスゾーン-ピアノ三重奏第２番op-66/", "/2016/11/10/アレンスキー-ピアノ三重奏第１番op-32/", "/2016/11/10/アレンスキー-ピアノ三重奏第２番op-73/", "/2016/11/21/クロイツェル-42の奇想曲/", "/2016/11/21/ルクレール-２台のヴァイオリンの為のソナタ-op-3/", "/2016/12/14/クライスラー-愛の悲しみ/", "/2017/05/27/モーツァルト-12のやさしい二重奏曲kv487-forvn-va/", "/2017/06/10/クライスラー-シンコペーション/", "/2017/06/10/ドヴォルザーク-スラブ舞曲ホ短調-op46-2/", "/2017/06/10/ドヴォルザーク-スラブ舞曲ホ短調op72-2/", "/2017/06/10/バルトーク-ヴァイオリン協奏曲第２番/", "/2017/06/17/クライスラー-ウィーン風小行進曲/", "/2017/06/17/サラサーテ-序奏とタランテラop-43/", "/2017/06/17/パガニーニ-カンタービレニ長調-op-17/", "/2017/06/27/ザイツ-ヴァイオリン協奏曲第２番/", "/2017/06/27/ザイツ-ヴァイオリン協奏曲第２番/70833174/", "/2017/06/27/ベリオ-ヴァイオリン協奏曲第９番/", "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第１番op-12/", "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第２番op-13/", "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第３番op-44-no-1/", "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第４番op-44-no-2/", "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第５番op-44-no-3/", "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第６番op-80/", "/2017/08/03/サラサーテ-サパテアード/", "/2017/09/03/ショパン-ピアノ三重奏曲op8/", "/2017/09/03/ヴィヴァルディ-４つのヴァイオリン為の協奏曲no-10-rv580/", "/2019/01/01/シューベルト-ピアノ三重奏曲-d929/", "/2019/01/01/ドビュッシー-ピアノ三重奏曲/", "/2019/01/01/ドビュッシー-ピアノ三重奏曲/76135674/", "/2019/07/16/j-s-バッハ-ヴァイオリン協奏曲第２番/", "/2019/07/16/mgj-ヴィヴァルディ-ヴァイオリン協奏曲ト短調/", "/2019/07/16/エルガー-朝の歌/", "/2019/07/16/グノー-アヴェマリア/", "/2019/07/16/ゴルターマン-チェロ協奏曲第１番-第６番/", "/2019/07/16/サラサーテ-カルメンファンタジー/", "/2019/07/16/サン-サーンス-ヴァイオリン協奏曲第３番/", "/2019/07/16/シューマン-ロマンス/", "/2019/07/16/パガニーニ-ヴェニスの謝肉祭/", "/2019/07/16/フォーレ-チェロソナタ第１番第２番/", "/2019/07/16/ブルッフ-コルニドライ/", "/2019/07/16/モンティ-チャルダッシュ/", "/2025/09/16/アッコーライ作曲ヴァイオリン協奏曲第1番-無料楽譜/", "/2025/09/16/アレンスキー作曲-ピアノ三重奏曲第1番-第2番-無料楽譜/", "/2025/09/16/サン-サーンス作曲-死の舞踏-無料楽譜/", "/2025/09/16/セブシック作曲-op-1-book1-book4/", "/2025/09/16/ドント作曲-24の練習曲-奇想曲-無料楽譜/", "/2025/09/16/パガニーニ作曲-ラカンパネラ-クライスラー編曲-無料楽譜/", "/2025/09/16/モーツァルト作曲-ヴァイオリンと管弦楽のためのロンド-無料楽譜/", "/2026/11/12/ブラームス-ヴァイオリンソナタ第２番-op-100/", "/2026/11/12/ブラームス-ヴァイオリンソナタ第３番op-108/"] };

  // <legacy-score-map> この区切りの中は tools/legacy-links/build_score_map.py が書く。手で直さない
  var WORK_MAP = {"/2013/01/21/モーツァルト-アイネ-クライネ-ナハトムジーク/": {"t": "モーツァルト「セレナード第13番 ト長調《アイネ・クライネ・ナハトムジーク》」", "w": "mozart-eine-kleine-nachtmusik"}, "/2013/02/24/モーツァルト-ディヴェルティメント-k136/": {"t": "モーツァルト「ディヴェルティメント ニ長調」", "w": "mozart-divertimento-k136"}, "/2013/02/24/モーツァルト-ディヴェルティメント-k137/": {"t": "モーツァルト「ディヴェルティメント 変ロ長調」", "w": "mozart-divertimento-k137"}, "/2013/03/02/j-s-バッハ-無伴奏チェロ組曲/": {"t": "J.S.バッハ「無伴奏チェロ組曲」", "w": "bach-cello-suites"}, "/2014/06/03/ボロディン-弦楽四重奏no-2/": {"t": "ボロディン「弦楽四重奏曲第2番 ニ長調」", "w": "borodin-string-quartet-2"}, "/2014/06/04/ハイドン-弦楽四重奏op76no3-皇帝/": {"t": "ハイドン「弦楽四重奏曲 ハ長調《皇帝》」", "w": "haydn-string-quartet-emperor"}, "/2014/06/13/j-s-bach-ヴァイオリン協奏曲no-1/": {"t": "J.S.バッハ「ヴァイオリン協奏曲第1番 イ短調」", "w": "bach-violin-concerto-1"}, "/2014/07/23/ウォーロック-カプリオール組曲/": {"t": "ウォーロック「カプリオール組曲」", "w": "warlock-capriol-suite"}, "/2014/10/02/ハイドン-弦楽四重奏-ひばり/": {"t": "ハイドン「弦楽四重奏曲 ニ長調《ひばり》」", "w": "haydn-string-quartet-lark"}, "/2014/10/08/モーツァルト-弦楽四重奏kv465-不協和音/": {"t": "モーツァルト「弦楽四重奏曲第19番 ハ長調《不協和音》」", "w": "mozart-string-quartet-dissonance"}, "/2015/04/05/ラヴェル-弦楽四重奏/": {"t": "ラヴェル「弦楽四重奏曲 ヘ長調」", "w": "ravel-string-quartet"}, "/2015/05/19/モーツァルト-二台のヴァイオリンの為の二重奏曲op-70/": {"t": "モーツァルト「2つのヴァイオリンのための二重奏曲 Op.70（第1〜3番）」", "w": "mozart-violin-duos-op70"}, "/2015/05/20/ルクレール-二台のヴァイオリンの為のソナタ/": {"t": "ルクレール「2つのヴァイオリンのためのソナタ Op.12（第1・3・5番）」", "w": "leclair-sonatas-two-violins-op12"}, "/2015/05/22/ザイツ-ヴァイオリン協奏曲no-5/": {"t": "ザイツ「生徒のための協奏曲第5番 ニ長調」", "w": "seitz-student-concerto-5"}, "/2015/05/22/シベリウス-ヴァイオリン協奏曲/": {"t": "シベリウス「ヴァイオリン協奏曲 ニ短調」", "w": "sibelius-violin-concerto"}, "/2015/05/22/チャイコフスキー-ヴァイオリン協奏曲/": {"t": "チャイコフスキー「ヴァイオリン協奏曲 ニ長調」", "w": "tchaikovsky-violin-concerto"}, "/2015/05/22/ドヴォルザーク-ヴァイオリン協奏曲/": {"t": "ドヴォルザーク「ヴァイオリン協奏曲 イ短調」", "w": "dvorak-violin-concerto"}, "/2015/05/22/メンデルスゾーン-ヴァイオリン協奏曲/": {"t": "メンデルスゾーン「ヴァイオリン協奏曲 ホ短調」", "w": "mendelssohn-violin-concerto"}, "/2015/05/22/モーツァルト-ヴァイオリン協奏曲/": {"t": "モーツァルト「ヴァイオリン協奏曲（第3〜5番）」", "w": "mozart-violin-concertos-3-5"}, "/2015/05/24/ブラームス-ヴァイオリン協奏曲-op-77/": {"t": "ブラームス「ヴァイオリン協奏曲 ニ長調」", "w": "brahms-violin-concerto"}, "/2015/05/24/ベートーヴェン-ヴァイオリンとチェロの二重奏曲/": {"t": "ベートーヴェン「ヴァイオリンとチェロのための二重奏曲」", "w": "beethoven-duo-violin-cello"}, "/2015/06/30/モーツァルト-ヴァイオリンとヴィオラの為の二重奏曲-kv-423-kv-424/": {"t": "モーツァルト「ヴァイオリンとヴィオラのための二重奏曲」", "w": "mozart-duos-violin-viola"}, "/2015/12/13/モーツァルト-前奏曲とフーガk-404a-弦楽三重奏-vn-va-vc/": {"t": "モーツァルト「6つの前奏曲とフーガ（弦楽三重奏）」", "w": "mozart-preludes-and-fugues-k404a"}, "/2016/01/14/エルガー-愛の挨拶/": {"t": "エルガー「愛の挨拶」", "w": "elgar-salut-damour"}, "/2016/01/14/クライスラー-コレルリ主題による変奏曲/": {"t": "クライスラー「コレッリの主題による変奏曲」", "w": "kreisler-variations-corelli"}, "/2016/01/14/クライスラー-序奏とアレグロ/": {"t": "クライスラー「前奏曲とアレグロ（プニャーニの様式による）」", "w": "kreisler-praeludium-and-allegro"}, "/2016/01/14/サンサーンス-ハバネラ/": {"t": "サン＝サーンス「ハバネラ」", "w": "saint-saens-havanaise"}, "/2016/01/14/サンサーンス-序奏とロンドカプリチオーソ/": {"t": "サン＝サーンス「序奏とロンド・カプリチオーソ」", "w": "saint-saens-introduction-and-rondo-capriccioso"}, "/2016/01/14/ドヴォルザーク-ユーモレスクop101-7/": {"t": "ドヴォルザーク「ユーモレスク 変ト長調」", "w": "dvorak-humoresque"}, "/2016/01/14/ドヴォルザーク-４つのロマンティックな小品/": {"t": "ドヴォルザーク「4つのロマンティックな小品」", "w": "dvorak-four-romantic-pieces"}, "/2016/01/14/マスネ-タイスの瞑想曲/": {"t": "マスネ「タイスの瞑想曲」", "w": "massenet-meditation-thais"}, "/2016/01/14/ヴィエニアフスキー-スケルツォタランテラ/": {"t": "ヴィエニアフスキー「スケルツォ・タランテラ」", "w": "wieniawski-scherzo-tarantelle"}, "/2016/01/14/ヴィエニアフスキー-レゲンデ-伝説曲-op17/": {"t": "ヴィエニアフスキー「伝説曲（レジェンド）」", "w": "wieniawski-legende"}, "/2016/01/14/ヴィエニアフスキー-華麗なるポロネーズ第1番op4/": {"t": "ヴィエニアフスキー「華麗なるポロネーズ第1番 ニ長調」", "w": "wieniawski-polonaise-1"}, "/2016/01/14/ヴィエニアフスキー-華麗なるポロネーズ第2番op21/": {"t": "ヴィエニアフスキー「華麗なるポロネーズ第2番 イ長調」", "w": "wieniawski-polonaise-2"}, "/2016/01/15/クライスラー-中国の太鼓/": {"t": "クライスラー「中国の太鼓」", "w": "kreisler-tambourin-chinois"}, "/2016/01/15/サラサーテ-ツィゴイネルワイゼン/": {"t": "サラサーテ「ツィゴイネルワイゼン」", "w": "sarasate-zigeunerweisen"}, "/2016/01/15/ベートーヴェン-ロマンス-op-50/": {"t": "ベートーヴェン「ロマンス第2番 ヘ長調」", "w": "beethoven-romance-2"}, "/2016/01/18/シューベルト-弦楽三重奏-d-471/": {"t": "シューベルト「弦楽三重奏曲 変ロ長調（単一楽章）」", "w": "schubert-string-trio-d471"}, "/2016/01/18/シューベルト-弦楽三重奏曲変ロ長調d-581/": {"t": "シューベルト「弦楽三重奏曲 変ロ長調」", "w": "schubert-string-trio-d581"}, "/2016/01/18/ドホナーニ-弦楽三重奏の為のセレナーデ-ハ長調op-10/": {"t": "ドホナーニ「弦楽三重奏のためのセレナード ハ長調」", "w": "dohnanyi-serenade-op10"}, "/2016/01/18/ベートーヴェン-弦楽三重奏のためのセレナーデ-ニ長調op-8/": {"t": "ベートーヴェン「弦楽三重奏のためのセレナード ニ長調」", "w": "beethoven-serenade-op8"}, "/2016/01/18/ベートーヴェン-弦楽三重奏曲変ホ長調op-3/": {"t": "ベートーヴェン「弦楽三重奏曲 変ホ長調」", "w": "beethoven-string-trio-op3"}, "/2016/01/18/ルーセル-弦楽三重奏曲op-58/": {"t": "ルーセル「弦楽三重奏曲」", "w": "roussel-string-trio"}, "/2016/07/21/ベートーヴェン-弦楽四重奏第1番op18-1/": {"t": "ベートーヴェン「弦楽四重奏曲第1番 ヘ長調」", "w": "beethoven-string-quartet-1"}, "/2016/07/21/ベートーヴェン-弦楽四重奏第2番op18-2/": {"t": "ベートーヴェン「弦楽四重奏曲第2番 ト長調」", "w": "beethoven-string-quartet-2"}, "/2016/07/21/ベートーヴェン-弦楽四重奏第3番op18-3/": {"t": "ベートーヴェン「弦楽四重奏曲第3番 ニ長調」", "w": "beethoven-string-quartet-3"}, "/2016/07/21/ベートーヴェン-弦楽四重奏第4番op18-4/": {"t": "ベートーヴェン「弦楽四重奏曲第4番 ハ短調」", "w": "beethoven-string-quartet-4"}, "/2016/07/21/ベートーヴェン-弦楽四重奏第5番op18-5/": {"t": "ベートーヴェン「弦楽四重奏曲第5番 イ長調」", "w": "beethoven-string-quartet-5"}, "/2016/07/21/ベートーヴェン-弦楽四重奏第6番op18-6/": {"t": "ベートーヴェン「弦楽四重奏曲第6番 変ロ長調」", "w": "beethoven-string-quartet-6"}, "/2016/07/21/ベートーヴェン-弦楽四重奏第7番op59-1/": {"t": "ベートーヴェン「弦楽四重奏曲第7番 ヘ長調《ラズモフスキー第1番》」", "w": "beethoven-string-quartet-7"}, "/2016/07/21/ベートーヴェン-弦楽四重奏第8番op59-2/": {"t": "ベートーヴェン「弦楽四重奏曲第8番 ホ短調《ラズモフスキー第2番》」", "w": "beethoven-string-quartet-8"}, "/2016/07/21/ベートーヴェン-弦楽四重奏第9番op59-3/": {"t": "ベートーヴェン「弦楽四重奏曲第9番 ハ長調《ラズモフスキー第3番》」", "w": "beethoven-string-quartet-9"}, "/2016/08/19/クライスラー-rondino-on-a-theme-of-beethoven/": {"t": "クライスラー「ベートーヴェンの主題によるロンディーノ」", "w": "kreisler-rondino-beethoven"}, "/2016/08/19/クライスラー-おもちゃの兵隊の行進曲/": {"t": "クライスラー「おもちゃの兵隊の行進曲」", "w": "kreisler-march-of-the-toy-soldiers"}, "/2016/08/19/クライスラー-プルチネッラ/": {"t": "クライスラー「ポリシネル」", "w": "kreisler-pulcinella"}, "/2016/08/19/クライスラー-愛の喜び/": {"t": "クライスラー「愛の喜び」", "w": "kreisler-liebesfreud"}, "/2016/08/19/クライスラー-美しきロスマリン/": {"t": "クライスラー「美しきロスマリン」", "w": "kreisler-schon-rosmarin"}, "/2016/08/20/イザイ-無伴奏ヴァイオリンソナタ/": {"t": "イザイ「無伴奏ヴァイオリン・ソナタ（全6曲）」", "w": "ysaye-six-sonatas"}, "/2016/08/21/クライスラー-シチリアーノとリゴードン/": {"t": "クライスラー「シチリアーノとリゴードン（フランクールの様式による）」", "w": "kreisler-sicilienne-et-rigaudon"}, "/2016/08/21/クライスラー-ロマンス/": {"t": "クライスラー「ロマンス」", "w": "kreisler-romance"}, "/2016/09/02/カイザー-ヴァイオリン練習曲1巻-2巻-3巻/": {"t": "カイザー「36の練習曲（第1〜3巻）」", "w": "kayser-36-etudes"}, "/2016/09/02/シベリウス-アンダンテフェスティーヴォ/": {"t": "シベリウス「アンダンテ・フェスティーヴォ」", "w": "sibelius-andante-festivo"}, "/2016/09/02/ブラームス-ヴァイオリンソナタ第１番-雨の歌/": {"t": "ブラームス「ヴァイオリン・ソナタ第1番 ト長調《雨の歌》」", "w": "brahms-violin-sonata-1"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第9番-クロイツェル-op-47/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第9番 イ長調《クロイツェル》」", "w": "beethoven-violin-sonata-9"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第１番op-12-1/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第1番 ニ長調」", "w": "beethoven-violin-sonata-1"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第１０番op-96/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第10番 ト長調」", "w": "beethoven-violin-sonata-10"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第２番op-12-2/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第2番 イ長調」", "w": "beethoven-violin-sonata-2"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第３番op-12-3/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第3番 変ホ長調」", "w": "beethoven-violin-sonata-3"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第４番op-23/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第4番 イ短調」", "w": "beethoven-violin-sonata-4"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第５番-春-op-24/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第5番 ヘ長調《春》」", "w": "beethoven-violin-sonata-5"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第６番op-30-1/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第6番 イ長調」", "w": "beethoven-violin-sonata-6"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第７番op-30-2/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第7番 ハ短調」", "w": "beethoven-violin-sonata-7"}, "/2016/09/02/ベートーヴェン-ヴァイオリンソナタ第８番op-30-3/": {"t": "ベートーヴェン「ヴァイオリン・ソナタ第8番 ト長調」", "w": "beethoven-violin-sonata-8"}, "/2016/09/02/ヴィエニアフスキー-ヴァイオリン協奏曲第2番/": {"t": "ヴィエニアフスキー「ヴァイオリン協奏曲第2番 ニ短調」", "w": "wieniawski-violin-concerto-2"}, "/2016/09/02/ヴィエニアフスキー-ヴァイオリン協奏曲第１番/": {"t": "ヴィエニアフスキー「ヴァイオリン協奏曲第1番 嬰ヘ短調」", "w": "wieniawski-violin-concerto-1"}, "/2016/09/02/ヴィタリ-シャコンヌ/": {"t": "ヴィターリ「シャコンヌ ト短調」", "w": "vitali-chaconne"}, "/2016/09/07/グラズノフ-ヴァイオリン協奏曲op-82/": {"t": "グラズノフ「ヴァイオリン協奏曲 イ短調」", "w": "glazunov-violin-concerto"}, "/2016/09/07/パガニーニ-ヴァイオリン協奏曲第１番op-6/": {"t": "パガニーニ「ヴァイオリン協奏曲第1番 ニ長調」", "w": "paganini-violin-concerto-1"}, "/2016/09/07/ブルッフ-ヴァイオリン協奏曲第1番op-26/": {"t": "ブルッフ「ヴァイオリン協奏曲第1番 ト短調」", "w": "bruch-violin-concerto-1"}, "/2016/09/07/プロコフィエフ-ヴァイオリン協奏曲第１番op-19/": {"t": "プロコフィエフ「ヴァイオリン協奏曲第1番 ニ長調」", "w": "prokofiev-violin-concerto-1"}, "/2016/09/07/ラロ-スペイン交響曲op-21/": {"t": "ラロ「スペイン交響曲」", "w": "lalo-symphonie-espagnole"}, "/2016/09/07/ローデ-24のカプリス/": {"t": "ローデ「24のカプリス」", "w": "rode-24-caprices"}, "/2016/11/01/エルガー-チェロ協奏曲op-85/": {"t": "エルガー「チェロ協奏曲 ホ短調」", "w": "elgar-cello-concerto"}, "/2016/11/01/シューベルト-アルペジオーネソナタ-vc版/": {"t": "シューベルト「アルペジオーネ・ソナタ イ短調（チェロ版）」", "w": "schubert-arpeggione-sonata-cello"}, "/2016/11/01/シューベルト-アルペジオーネソナタ-viola版/": {"t": "シューベルト「アルペジオーネ・ソナタ イ短調（ヴィオラ版）」", "w": "schubert-arpeggione-sonata-viola"}, "/2016/11/01/シューマン-おとぎの絵本op-113/": {"t": "シューマン「おとぎの絵本」", "w": "schumann-marchenbilder"}, "/2016/11/01/シューマン-チェロ協奏曲op129/": {"t": "シューマン「チェロ協奏曲 イ短調」", "w": "schumann-cello-concerto"}, "/2016/11/01/チャイコフスキー-ロココの主題による変奏曲op-33/": {"t": "チャイコフスキー「ロココの主題による変奏曲」", "w": "tchaikovsky-rococo-variations"}, "/2016/11/01/フォーレ-エレジー/": {"t": "フォーレ「エレジー」", "w": "faure-elegie"}, "/2016/11/01/フォーレ-シシリエンヌ/": {"t": "フォーレ「シシリエンヌ」", "w": "faure-sicilienne"}, "/2016/11/01/ポッパー-チェロ協奏曲第１-2-3-5番/": {"t": "ポッパー「チェロ協奏曲（第1・2・3・5番）」", "w": "popper-cello-concertos"}, "/2016/11/01/ラフマニノフ-ヴォカリーズop-34/": {"t": "ラフマニノフ「ヴォカリーズ」", "w": "rachmaninoff-vocalise"}, "/2016/11/02/ショパン-スケルツォ-no-1-op-20/": {"t": "ショパン「スケルツォ第1番 ロ短調」", "w": "chopin-scherzo-1"}, "/2016/11/02/ショパン-スケルツォ-no-2-op-31/": {"t": "ショパン「スケルツォ第2番 変ロ短調」", "w": "chopin-scherzo-2"}, "/2016/11/02/ショパン-スケルツォ-no-3-op-39/": {"t": "ショパン「スケルツォ第3番 嬰ハ短調」", "w": "chopin-scherzo-3"}, "/2016/11/02/ショパン-スケルツォ-no-4-op-54/": {"t": "ショパン「スケルツォ第4番 ホ長調」", "w": "chopin-scherzo-4"}, "/2016/11/02/ショパン-バラード第1番op-23/": {"t": "ショパン「バラード第1番 ト短調」", "w": "chopin-ballade-1"}, "/2016/11/02/ショパン-バラード第2番op-38/": {"t": "ショパン「バラード第2番 ヘ長調」", "w": "chopin-ballade-2"}, "/2016/11/02/ショパン-バラード第3番op-47/": {"t": "ショパン「バラード第3番 変イ長調」", "w": "chopin-ballade-3"}, "/2016/11/02/ショパン-バラード第4番op-52/": {"t": "ショパン「バラード第4番 ヘ短調」", "w": "chopin-ballade-4"}, "/2016/11/04/シューマン-ピアノ三重奏第１番op-63/": {"t": "シューマン「ピアノ三重奏曲第1番 ニ短調」", "w": "schumann-piano-trio-1"}, "/2016/11/04/シューマン-ピアノ三重奏第２番op-80/": {"t": "シューマン「ピアノ三重奏曲第2番 ヘ長調」", "w": "schumann-piano-trio-2"}, "/2016/11/04/シューマン-ピアノ三重奏第３番op-110/": {"t": "シューマン「ピアノ三重奏曲第3番 ト短調」", "w": "schumann-piano-trio-3"}, "/2016/11/04/チャイコフスキー-ピアノ三重奏op-50-偉大な芸術家の思い出/": {"t": "チャイコフスキー「ピアノ三重奏曲 イ短調《偉大な芸術家の思い出に》」", "w": "tchaikovsky-piano-trio"}, "/2016/11/04/フォーレ-ピアノ三重奏op-120/": {"t": "フォーレ「ピアノ三重奏曲 ニ短調」", "w": "faure-piano-trio"}, "/2016/11/04/フォーレ-ピアノ四重奏第１番op-15/": {"t": "フォーレ「ピアノ四重奏曲第1番 ハ短調」", "w": "faure-piano-quartet-1"}, "/2016/11/04/ブラームス-ピアノ三重奏第１番op-8/": {"t": "ブラームス「ピアノ三重奏曲第1番 ロ長調」", "w": "brahms-piano-trio-1"}, "/2016/11/04/ブラームス-ピアノ三重奏第２番op-87/": {"t": "ブラームス「ピアノ三重奏曲第2番 ハ長調」", "w": "brahms-piano-trio-2"}, "/2016/11/04/ブラームス-ピアノ三重奏第３番op-101/": {"t": "ブラームス「ピアノ三重奏曲第3番 ハ短調」", "w": "brahms-piano-trio-3"}, "/2016/11/04/ブラームス-ピアノ四重奏第１番op-25/": {"t": "ブラームス「ピアノ四重奏曲第1番 ト短調」", "w": "brahms-piano-quartet-1"}, "/2016/11/04/ブラームス-ピアノ四重奏第３番op-60/": {"t": "ブラームス「ピアノ四重奏曲第3番 ハ短調」", "w": "brahms-piano-quartet-3"}, "/2016/11/04/メンデルスゾーン-ピアノ三重奏第１番op-49/": {"t": "メンデルスゾーン「ピアノ三重奏曲第1番 ニ短調」", "w": "mendelssohn-piano-trio-1"}, "/2016/11/04/メンデルスゾーン-ピアノ三重奏第２番op-66/": {"t": "メンデルスゾーン「ピアノ三重奏曲第2番 ハ短調」", "w": "mendelssohn-piano-trio-2"}, "/2016/11/10/アレンスキー-ピアノ三重奏第１番op-32/": {"t": "アレンスキー「ピアノ三重奏曲第1番 ニ短調」", "w": "arensky-piano-trio-1"}, "/2016/11/10/アレンスキー-ピアノ三重奏第２番op-73/": {"t": "アレンスキー「ピアノ三重奏曲第2番 ヘ短調」", "w": "arensky-piano-trio-2"}, "/2016/11/21/クロイツェル-42の奇想曲/": {"t": "クロイツェル「42の練習曲（奇想曲）」", "w": "kreutzer-42-etudes"}, "/2016/11/21/ルクレール-２台のヴァイオリンの為のソナタ-op-3/": {"t": "ルクレール「2つのヴァイオリンのためのソナタ Op.3（全6曲）」", "w": "leclair-sonatas-two-violins-op3"}, "/2016/12/14/クライスラー-愛の悲しみ/": {"t": "クライスラー「愛の悲しみ」", "w": "kreisler-liebesleid"}, "/2017/05/27/モーツァルト-12のやさしい二重奏曲kv487-forvn-va/": {"t": "モーツァルト「12の二重奏曲（ヴァイオリンとヴィオラ版）」", "w": "mozart-12-duos-k487"}, "/2017/06/10/クライスラー-シンコペーション/": {"t": "クライスラー「シンコペーション」", "w": "kreisler-syncopation"}, "/2017/06/10/ドヴォルザーク-スラブ舞曲ホ短調-op46-2/": {"t": "ドヴォルザーク「スラヴ舞曲 ホ短調 Op.46-2」", "w": "dvorak-slavonic-dance-op46-2"}, "/2017/06/10/ドヴォルザーク-スラブ舞曲ホ短調op72-2/": {"t": "ドヴォルザーク「スラヴ舞曲 ホ短調 Op.72-2」", "w": "dvorak-slavonic-dance-op72-2"}, "/2017/06/10/バルトーク-ヴァイオリン協奏曲第２番/": {"t": "バルトーク「ヴァイオリン協奏曲第2番」", "w": "bartok-violin-concerto-2"}, "/2017/06/17/クライスラー-ウィーン風小行進曲/": {"t": "クライスラー「ウィーン風小行進曲」", "w": "kreisler-marche-miniature-viennoise"}, "/2017/06/17/サラサーテ-序奏とタランテラop-43/": {"t": "サラサーテ「序奏とタランテラ」", "w": "sarasate-introduction-and-tarantella"}, "/2017/06/17/パガニーニ-カンタービレニ長調-op-17/": {"t": "パガニーニ「カンタービレ ニ長調」", "w": "paganini-cantabile"}, "/2017/06/27/ザイツ-ヴァイオリン協奏曲第２番/": {"t": "ザイツ「生徒のための協奏曲第2番 ト長調」", "w": "seitz-student-concerto-2"}, "/2017/06/27/ベリオ-ヴァイオリン協奏曲第９番/": {"t": "ベリオ「ヴァイオリン協奏曲第9番 イ短調」", "w": "beriot-violin-concerto-9"}, "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第１番op-12/": {"t": "メンデルスゾーン「弦楽四重奏曲第1番 変ホ長調」", "w": "mendelssohn-string-quartet-1"}, "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第２番op-13/": {"t": "メンデルスゾーン「弦楽四重奏曲第2番 イ短調」", "w": "mendelssohn-string-quartet-2"}, "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第３番op-44-no-1/": {"t": "メンデルスゾーン「弦楽四重奏曲第3番 ニ長調」", "w": "mendelssohn-string-quartet-3"}, "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第４番op-44-no-2/": {"t": "メンデルスゾーン「弦楽四重奏曲第4番 ホ短調」", "w": "mendelssohn-string-quartet-4"}, "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第５番op-44-no-3/": {"t": "メンデルスゾーン「弦楽四重奏曲第5番 変ホ長調」", "w": "mendelssohn-string-quartet-5"}, "/2017/06/27/メンデルスゾーン-弦楽四重奏曲第６番op-80/": {"t": "メンデルスゾーン「弦楽四重奏曲第6番 ヘ短調」", "w": "mendelssohn-string-quartet-6"}, "/2017/08/03/サラサーテ-サパテアード/": {"t": "サラサーテ「サパテアード」", "w": "sarasate-zapateado"}, "/2017/09/03/ショパン-ピアノ三重奏曲op8/": {"t": "ショパン「ピアノ三重奏曲 ト短調」", "w": "chopin-piano-trio"}, "/2017/09/03/ヴィヴァルディ-４つのヴァイオリン為の協奏曲no-10-rv580/": {"t": "ヴィヴァルディ「4つのヴァイオリンのための協奏曲 ロ短調」", "w": "vivaldi-concerto-four-violins-rv580"}, "/2019/01/01/シューベルト-ピアノ三重奏曲-d929/": {"t": "シューベルト「ピアノ三重奏曲第2番 変ホ長調」", "w": "schubert-piano-trio-2"}, "/2019/07/16/j-s-バッハ-ヴァイオリン協奏曲第２番/": {"t": "J.S.バッハ「ヴァイオリン協奏曲第2番 ホ長調」", "w": "bach-violin-concerto-2"}, "/2019/07/16/mgj-ヴィヴァルディ-ヴァイオリン協奏曲ト短調/": {"t": "ヴィヴァルディ「ヴァイオリン協奏曲 ト短調」", "w": "vivaldi-violin-concerto-g-minor"}, "/2019/07/16/エルガー-朝の歌/": {"t": "エルガー「朝の歌」", "w": "elgar-chanson-de-matin"}, "/2019/07/16/グノー-アヴェマリア/": {"t": "グノー「アヴェ・マリア（バッハの前奏曲による）」", "w": "gounod-ave-maria"}, "/2019/07/16/ゴルターマン-チェロ協奏曲第１番-第６番/": {"t": "ゴルターマン「チェロ協奏曲（第1〜6番）」", "w": "goltermann-cello-concertos"}, "/2019/07/16/サラサーテ-カルメンファンタジー/": {"t": "サラサーテ「カルメン幻想曲」", "w": "sarasate-carmen-fantasy"}, "/2019/07/16/サン-サーンス-ヴァイオリン協奏曲第３番/": {"t": "サン＝サーンス「ヴァイオリン協奏曲第3番 ロ短調」", "w": "saint-saens-violin-concerto-3"}, "/2019/07/16/シューマン-ロマンス/": {"t": "シューマン「3つのロマンス」", "w": "schumann-three-romances"}, "/2019/07/16/パガニーニ-ヴェニスの謝肉祭/": {"t": "パガニーニ「ヴェネツィアの謝肉祭」", "w": "paganini-carnival-of-venice"}, "/2019/07/16/フォーレ-チェロソナタ第１番第２番/": {"t": "フォーレ「チェロ・ソナタ第1番・第2番」", "w": "faure-cello-sonatas"}, "/2019/07/16/ブルッフ-コルニドライ/": {"t": "ブルッフ「コル・ニドライ」", "w": "bruch-kol-nidrei"}, "/2019/07/16/モンティ-チャルダッシュ/": {"t": "モンティ「チャールダーシュ」", "w": "monti-csardas"}, "/2025/09/16/アッコーライ作曲ヴァイオリン協奏曲第1番-無料楽譜/": {"t": "アコーレイ「ヴァイオリン協奏曲第1番 イ短調」", "w": "accolay-violin-concerto-1"}, "/2025/09/16/アレンスキー作曲-ピアノ三重奏曲第1番-第2番-無料楽譜/": {"t": "アレンスキー「ピアノ三重奏曲第1番・第2番」", "w": "arensky-piano-trios"}, "/2025/09/16/サン-サーンス作曲-死の舞踏-無料楽譜/": {"t": "サン＝サーンス「死の舞踏」", "w": "saint-saens-danse-macabre"}, "/2025/09/16/セブシック作曲-op-1-book1-book4/": {"t": "セヴシック「ヴァイオリン技巧の教本 Op.1（第1〜4巻）・Op.2・Op.3」", "w": "sevcik-violin-studies"}, "/2025/09/16/ドント作曲-24の練習曲-奇想曲-無料楽譜/": {"t": "ドント「24の練習曲と奇想曲」", "w": "dont-24-etudes"}, "/2025/09/16/パガニーニ作曲-ラカンパネラ-クライスラー編曲-無料楽譜/": {"t": "パガニーニ「ラ・カンパネッラ（クライスラー編）」", "w": "paganini-kreisler-la-campanella"}, "/2025/09/16/モーツァルト作曲-ヴァイオリンと管弦楽のためのロンド-無料楽譜/": {"t": "モーツァルト「ヴァイオリンと管弦楽のためのロンド ハ長調」", "w": "mozart-rondo-k373"}, "/2026/11/12/ブラームス-ヴァイオリンソナタ第２番-op-100/": {"t": "ブラームス「ヴァイオリン・ソナタ第2番 イ長調」", "w": "brahms-violin-sonata-2"}, "/2026/11/12/ブラームス-ヴァイオリンソナタ第３番op-108/": {"t": "ブラームス「ヴァイオリン・ソナタ第3番 ニ短調」", "w": "brahms-violin-sonata-3"}};
  // </legacy-score-map>

  function autoPlace() {
    // Jimdo の編集画面の中では置かない（編集中の DOM に要素を足さない）
    if (/(^|\.)jimdo\.com$/.test(location.hostname)) return;
    // すでに手で置いてあるページには足さない
    if (document.querySelector("[data-straura-migration], straura-migration")) return;
    var path;
    try { path = decodeURIComponent(location.pathname); } catch (e) { return; }
    if (path.charAt(path.length - 1) !== "/") path += "/";
    if (AUTO_PLACE.paths.indexOf(path) < 0) return;
    var el = document.createElement("div");
    el.setAttribute("data-straura-migration", AUTO_PLACE.variant);
    // ブログ記事: 日付とタイトルの直後（本文の前）。見つからなければ本文エリアの先頭
    var header = document.querySelector(".j-blog .j-blog-post--header");
    if (header && header.parentNode) header.parentNode.insertBefore(el, header.nextSibling);
    else {
      var area = document.getElementById("content_area");
      if (!area) return;
      area.insertBefore(el, area.firstChild);
    }
    // STRAURA に同じ曲があれば、その作品のページへ直接案内する（対応表は WORK_MAP。無ければ今までどおり入口へ）
    mount(el, AUTO_PLACE.variant, null, Object.prototype.hasOwnProperty.call(WORK_MAP, path) ? WORK_MAP[path] : null);
  }

  function start() { scan(); autoPlace(); }
  start();
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start);
})();
