/*
 * STRAURA: 旧ホームページ（Jimdo Creator / www.mukkoo0701music.jp）に置く「サイト移行のお知らせ」ウィジェット
 * 正本: docs/legacy-site/MIGRATION_WIDGET.md
 *
 * 使い方（Jimdo の「ウィジェット/HTML」に貼る）:
 *   <straura-migration variant="top"><a href="https://straura.jp/ja/">新しいホームページ「STRAURA」はこちら</a></straura-migration>
 *   <script src="https://straura.jp/widgets/legacy-migration.js" defer></script>
 *
 * 属性:
 *   variant = "top"（トップ用・大型） | "lesson"（旧レッスンページ用・小型） | "scores"（旧楽譜ページ用・小型）
 *   size    = "large" | "compact"（省略時は variant の既定。見た目の大きさだけを上書きする）
 *   heading-level = 2〜4（見出しのレベル。省略時は 2）
 *
 * Jimdo のテーマ CSS に左右されないための設計:
 *   - Shadow DOM の中に描画する（外の CSS セレクタは中に届かない）
 *   - :host に all: initial を当て、継承される文字色・書体・行間も断ち切る
 *   - 寸法は rem を使わず px で書く（Jimdo が html の font-size を変えても崩れない）
 *   - 中に書いたリンク（上の <a>）は、スクリプトが読めなかったときだけ表示される予備
 *
 * 文言を直すときは、下の CONTENT だけを書き換える（main をマージすると straura.jp に反映され、旧サイト側は貼り直し不要）。
 */
(function () {
  "use strict";
  if (!window.customElements || !Element.prototype.attachShadow) return; // 古いブラウザは予備のリンクのまま
  if (customElements.get("straura-migration")) return; // 同じページに複数貼っても二重定義しない

  var BASE = "https://straura.jp/ja";
  // 計測用（GA4 で旧サイトからの流入を見分ける）。utm_content に「どのウィジェットのどのボタンか」を入れる
  function track(url, variant, button) {
    return url + "?utm_source=mukkoo0701music&utm_medium=referral&utm_campaign=site_migration&utm_content=" + variant + "-" + button;
  }

  // 文言（固定の文字列だけ。利用者の入力や属性値は HTML に入れない）
  // [確定] 次の4点は必ず残す: 2027年8月末を目安の閉鎖と STRAURA への完全移行／レッスン／無料楽譜ライブラリ／新ホームページへの誘導
  var CONTENT = {
    top: {
      size: "large",
      label: "お知らせ",
      heading: "サイト移行のお知らせ",
      body: [
        "現在、このホームページの内容は順次、新しいホームページ「<strong>STRAURA（ストラウラ）</strong>」へ移行しています。",
        "レッスンのご案内、無料楽譜ライブラリ、各種サービスのお申し込みは、今後新ホームページ側へ順次集約してまいります。",
        "なお、現在のホームページは<strong>2027年8月末を目安に閉鎖</strong>し、新ホームページへ完全移行する予定です。今後はぜひ、新しいホームページをご利用ください。",
      ],
      buttons: [
        { text: "新ホームページを見る", href: BASE + "/", id: "home", primary: true },
        { text: "レッスンはこちら", href: BASE + "/lessons/", id: "lessons" },
        { text: "無料楽譜ライブラリはこちら", href: BASE + "/scores/", id: "scores" },
      ],
    },
    lesson: {
      size: "compact",
      label: "お知らせ",
      heading: "レッスンのお申し込みは新ホームページへ移行中です",
      body: [
        "予約や詳細のご案内は、今後 STRAURA 側へ順次集約してまいります。現在のサイトは<strong>2027年8月末を目安に閉鎖</strong>予定です。",
      ],
      buttons: [{ text: "新しいレッスンページを見る", href: BASE + "/lessons/", id: "lessons", primary: true }],
    },
    scores: {
      size: "compact",
      label: "お知らせ",
      heading: "無料楽譜ライブラリは新ホームページへ移行中です",
      body: [
        "今後は STRAURA にて、より探しやすい形で楽譜をご案内していきます。現在のサイトは<strong>2027年8月末を目安に閉鎖</strong>予定です。",
      ],
      buttons: [{ text: "新しい楽譜ライブラリを見る", href: BASE + "/scores/", id: "scores", primary: true }],
    },
  };

  // 色は STRAURA のデザイントークン（docs/SONARIA_UI_DESIGN_SYSTEM_v1.0.md）。ゴールドは白地の文字に使わず、線と点だけに使う
  var CSS = [
    // 外の CSS が `* { color: … !important }` のようにホスト要素そのものを狙っても、!important 同士なら
    // Shadow 側が勝つ。さらに文字の設定はホストから継承させず、外から届かない .box に直接書く
    ":host{all:initial !important;display:block !important;contain:content}",
    ":host([hidden]){display:none !important}",
    "*,*::before,*::after{box-sizing:border-box}",
    ".box{--navy:#182B45;--navy-hover:#22395B;--gold:#B79656;--bg:#FAF9F6;--card:#FFFFFF;--text:#2F3A4A;--border:#E5E0D6;",
    "font-family:system-ui,-apple-system,'Hiragino Sans','Hiragino Kaku Gothic ProN','Noto Sans JP','Yu Gothic UI',Meiryo,sans-serif;",
    "font-size:15px;font-weight:400;font-style:normal;line-height:1.85;color:var(--text);text-align:left;letter-spacing:0.02em;",
    "word-spacing:normal;text-transform:none;text-indent:0;white-space:normal;-webkit-text-size-adjust:100%;text-size-adjust:100%;",
    "position:relative;margin:24px auto;max-width:760px;background:var(--bg);border:1px solid var(--border);border-radius:16px;overflow:hidden}",
    // 上辺の細いゴールドの線（装飾）
    ".box::before{content:'';position:absolute;top:0;left:0;right:0;height:3px;background:var(--gold)}",
    ".inner{padding:28px 20px 24px}",
    ".label{display:inline-flex;align-items:center;gap:8px;margin:0 0 10px;font-size:12px;font-weight:600;letter-spacing:0.12em;color:var(--navy)}",
    ".label::before{content:'';width:6px;height:6px;border-radius:50%;background:var(--gold)}",
    ".heading{margin:0 0 14px;font-size:20px;line-height:1.5;font-weight:700;color:var(--navy);letter-spacing:0.03em}",
    ".body p{margin:0 0 12px}",
    ".body p:last-child{margin-bottom:0}",
    "strong{font-weight:700;color:var(--navy);white-space:nowrap}",
    ".actions{display:flex;flex-direction:column;gap:10px;margin:22px 0 0;padding:0;list-style:none}",
    ".actions li{margin:0;padding:0}",
    "a.btn{display:flex;align-items:center;justify-content:center;gap:8px;min-height:48px;padding:12px 16px;border-radius:12px;",
    "font:inherit;font-size:15px;font-weight:600;line-height:1.4;text-align:center;text-decoration:none;cursor:pointer;",
    "transition:background-color .15s ease,border-color .15s ease,color .15s ease}",
    "a.primary{background:var(--navy);color:#FFFFFF;border:1.5px solid var(--navy)}",
    "a.primary:hover{background:var(--navy-hover);border-color:var(--navy-hover)}",
    "a.secondary{background:var(--card);color:var(--navy);border:1.5px solid var(--navy)}",
    "a.secondary:hover{background:#EEF1F5}",
    // フォーカスリング: ネイビーの外枠＋白いすき間で、ボタンの色に関係なく見える
    "a.btn:focus{outline:none}",
    "a.btn:focus-visible{outline:3px solid var(--navy);outline-offset:3px;box-shadow:0 0 0 3px #FFFFFF}",
    ".arrow{width:16px;height:16px;flex:none}",
    // 小型版
    ":host([data-size=compact]) .box{max-width:680px;margin:16px auto}",
    ":host([data-size=compact]) .inner{padding:22px 18px 18px}",
    ":host([data-size=compact]) .label{margin-bottom:6px}",
    ":host([data-size=compact]) .heading{font-size:17px;margin-bottom:8px}",
    ":host([data-size=compact]) .body{font-size:14px;line-height:1.8}",
    ":host([data-size=compact]) .actions{margin-top:16px}",
    // 幅が広いとき: ボタンを横に並べ、主ボタンを先頭に
    "@media (min-width:600px){",
    ".inner{padding:36px 40px 32px}",
    ".heading{font-size:22px}",
    ".actions{flex-direction:row;flex-wrap:wrap}",
    ":host([data-size=compact]) .inner{padding:24px 28px 22px}",
    ":host([data-size=compact]) .heading{font-size:18px}",
    ":host([data-size=compact]) .actions{justify-content:flex-start}",
    "}",
    "@media (prefers-reduced-motion:reduce){a.btn{transition:none}}",
    // Windows のハイコントラストなど: 枠と文字を OS の色に任せる
    "@media (forced-colors:active){.box{border:1px solid CanvasText}a.btn{border:1.5px solid LinkText}.box::before,.label::before{background:CanvasText}}",
  ].join("");

  var ARROW = '<svg class="arrow" viewBox="0 0 16 16" aria-hidden="true" focusable="false"><path d="M3 8h9M8.5 4.5 12 8l-3.5 3.5" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var uid = 0;

  class StrauraMigration extends HTMLElement {
    connectedCallback() {
      if (this.shadowRoot) return;
      var variant = this.getAttribute("variant");
      if (!CONTENT.hasOwnProperty(variant)) variant = "top"; // 想定外の値はトップ用にする
      var c = CONTENT[variant];
      var size = this.getAttribute("size");
      if (size !== "large" && size !== "compact") size = c.size;
      var level = parseInt(this.getAttribute("heading-level"), 10);
      if (!(level >= 2 && level <= 4)) level = 2;
      this.setAttribute("data-size", size);

      var id = "straura-migration-heading-" + ++uid;
      var html = '<style>' + CSS + '</style>' +
        '<section class="box" aria-labelledby="' + id + '"><div class="inner">' +
        '<p class="label">' + c.label + '</p>' +
        '<h' + level + ' class="heading" id="' + id + '">' + c.heading + '</h' + level + '>' +
        '<div class="body"><p>' + c.body.join('</p><p>') + '</p></div>' +
        '<ul class="actions">';
      for (var i = 0; i < c.buttons.length; i++) {
        var b = c.buttons[i];
        html += '<li><a class="btn ' + (b.primary ? 'primary' : 'secondary') + '" href="' + track(b.href, variant, b.id) + '">' +
          '<span>' + b.text + '</span>' + ARROW + '</a></li>';
      }
      html += '</ul></div></section>';
      this.attachShadow({ mode: "open" }).innerHTML = html;
    }
  }

  customElements.define("straura-migration", StrauraMigration);
})();
