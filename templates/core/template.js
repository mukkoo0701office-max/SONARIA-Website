/*
 * STRAURA ホームページテンプレート 共通エンジン（ビルド不要・依存ライブラリなし）
 *
 * - 内容はすべて content.js（window.SITE_CONTENT）、配色は assets/theme.css に置く。
 *   このファイルは「表示のしくみ」なので、ふだんの更新では編集しない。
 * - 表示モードは mode.js（window.SITE_MODE）で切り替える。
 *     demo: true  … STRAURA の体験版。フォームは送信せず、販売ページへ戻るバナーを出す
 *     demo: false … 正式版。バナーは出さない。フォームの送信先（content.js の forms）が未設定のあいだは送信できない
 *   バナーの表示は CSS で隠すのではなく、このモードで「作るかどうか」を決めている。
 * - フォームの動き（入力 → 確認 → 完了、候補日時の選び方、二重送信の防止）は STRAURA の申込フォームにそろえているが、
 *   送信先は STRAURA とは無関係。体験版はどこにも送らず、正式版は購入者が forms で決めた先（メールアプリ・フォームサービス）にだけ送る。
 * - ショップは決済をしない。注文を受け付け、お店が振込先などをメールで案内し、入金を確認してから発送・送付する。
 */
(function () {
  "use strict";

  var C = window.SITE_CONTENT;
  var MODE = window.SITE_MODE || { demo: false };
  var root = document.getElementById("site");
  if (!C || !root) return;

  // ---------- UI の文言（内容ではなく、部品の表示）。日本語・英語 ----------
  var STR = {
    ja: {
      menu: "メニュー", close: "閉じる", skip: "本文へ移動",
      required: "必須", optional: "任意",
      confirm: "入力内容を確認する", back: "修正する", send: "送信する", sendDemo: "送信する（デモ）",
      errSummary: "入力内容を確認してください。", errRequired: "入力してください。", errSelect: "選択してください。", errEmail: "メールアドレスの形式で入力してください。", errPhone: "電話番号を数字で入力してください。", errPostal: "郵便番号を「123-4567」の形で入力してください。",
      confirmHeading: "入力内容の確認", doneHeading: "送信が完了しました（デモ）",
      demoDone: "これは体験版のため、実際には送信・登録されていません。入力された内容はどこにも保存されません。",
      notConfigured: "このフォームの送信先はまだ設定されていません。設定方法は DEPLOY.md をご覧ください。",
      mailtoHeading: "メールアプリで送信してください",
      mailtoDone: function (to) { return "メールアプリが開き、入力内容が本文に入ります。内容を確認して送信してください。メールアプリが開かない場合は、" + to + " 宛てに直接お送りください。"; },
      again: "最初からやり直す",
      name: "お名前", email: "メールアドレス", phone: "電話番号", notes: "備考", message: "お問い合わせ内容", type: "お問い合わせの種類",
      postal: "郵便番号", address: "住所", delivery: "受け取り方法", payment: "お支払い方法",
      course: "コース", choose: "選択してください",
      candidates: "希望日時", times: "開始時刻",
      candidatesHelp: function (n) { return "カレンダーで日にちを選び、開始時刻を押してください。最大" + n + "つまで選べ、希望の順に並べ替えられます。"; },
      candidatesMax: function (n) { return "候補は" + n + "つまでです。入れ替えるときは、選んだ候補を削除してください。"; },
      errCandidates: "希望日時を1つ以上選んでください。", pickDateFirst: "先にカレンダーで日にちを選んでください。",
      selected: "選んだ候補", priority: function (n) { return "第" + n + "希望"; }, moveUp: "上へ", moveDown: "下へ", removeItem: "削除",
      notBooking: "この時点では、まだ予約は確定していません。折り返し、日程確定のご連絡をします。",
      prevMonth: "前の月", nextMonth: "次の月", selectedDate: "選択中の日付", noDate: "未選択", closed: "休み",
      week: ["日", "月", "火", "水", "木", "金", "土"],
      yen: function (n) { return n.toLocaleString("ja-JP") + "円"; },
      date: function (d) { return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日（" + STR.ja.week[d.getDay()] + "）"; },
      month: function (d) { return d.getFullYear() + "年" + (d.getMonth() + 1) + "月"; },
      addToCart: "カートに入れる", details: "詳しく見る", cart: "カート", cartEmpty: "カートは空です。", qty: "数量", remove: "削除", total: "合計", increase: "1つ増やす", decrease: "1つ減らす",
      subtotal: "小計", shipping: "送料", fee: "手数料", free: "無料", shippingFreeOver: function (n) { return n.toLocaleString("ja-JP") + "円以上のご注文で送料無料"; },
      digital: "ダウンロード", physical: "配送",
      checkout: "ご注文手続きへ", orderTitle: "ご注文手続き", continueShopping: "買い物を続ける", orderItems: "ご注文の商品", orderSend: "注文を送信する", orderSendDemo: "注文を送信する（デモ）",
      orderDoneHeading: "ご注文を受け付けました（デモ）", orderDoneProd: "ご注文を受け付けました", nextSteps: "このあとの流れ", receipt: "受付番号",
      noCard: "このショップでは、カード番号などのお支払い情報は入力しません。", added: "カートに追加しました",
      upcoming: "開催予定の公演", past: "終了した公演", ended: "終了", venue: "会場", ticket: "チケット", program: "プログラム", apply: "チケットを申し込む（デモ）", applyProd: "チケットを申し込む", ticketType: "券種", count: "枚数", sheets: function (n) { return n + "枚"; }, ticketHeading: "チケットの申し込み",
      demoBannerTitle: "このホームページは STRAURA の体験版です",
      demoBannerBody: "このデザインを使って、あなたのホームページを始めませんか？ 掲載している人物・教室・公演・商品はすべて架空です。",
      demoBannerButton: "デザインの比較へ戻る",
      demoTag: "体験版",
      consultButton: "このデザインでホームページを制作する", consultShort: "このデザインで申し込む", consultNote: "送信すると仮受付になります。お支払いはヒアリングのあとです。",
      aiLabel: "STRAURA のホームページ制作",
      aiHeading: "このデザインを、あなたのお店や事業に合わせて。",
      aiBody: ["STRAURA のホームページ制作では、この体験版のデザインをもとに、配色・レイアウト・文章・写真をあなたの事業に合わせて整えます。", "標準の範囲は、制作と公開の支援、修正 1 回、アドバイス 1 回です。予約や検索などの独自の機能、ページの追加など、標準の範囲を超えるご要望は、内容をうかがって別にお見積もりします。"],
      aiItems: [
        { icon: "palette", title: "配色・レイアウト", body: "ブランドの色や、見せたい順番に合わせて整えます。" },
        { icon: "text", title: "文章・写真", body: "お手持ちの写真と文章に差し替え、読みやすく編集します。" },
        { icon: "form", title: "予約・問い合わせフォーム", body: "受け付けたい内容に合わせて、項目と流れを設計します。" },
        { icon: "search", title: "検索・ウィジェット", body: "商品の検索やカレンダーなど、使いやすさまで調整します。" },
      ],
      aiNote: "※カスタマイズの内容によって、制作費用と納期は異なります。対応できる範囲は、ご相談のときに具体的にお伝えします。",
    },
    en: {
      menu: "Menu", close: "Close", skip: "Skip to content",
      required: "Required", optional: "Optional",
      confirm: "Review", back: "Edit", send: "Send", sendDemo: "Send (demo)",
      errSummary: "Please check the highlighted fields.", errRequired: "This field is required.", errSelect: "Please choose an option.", errEmail: "Please enter a valid email address.", errPhone: "Please enter a phone number using digits.", errPostal: "Please enter a valid postcode.",
      confirmHeading: "Review your details", doneHeading: "Sent (demo)",
      demoDone: "This is a demo, so nothing was actually sent or booked. What you entered is not stored anywhere.",
      notConfigured: "This form has not been connected yet. See DEPLOY.md to set it up.",
      mailtoHeading: "Please send it from your email app",
      mailtoDone: function (to) { return "Your email app will open with your details filled in. Please check them and press send. If it does not open, email " + to + " directly."; },
      again: "Start over",
      name: "Name", email: "Email", phone: "Phone", notes: "Notes", message: "Message", type: "Topic",
      postal: "Postcode", address: "Address", delivery: "Delivery", payment: "Payment method",
      course: "Course", choose: "Please choose",
      candidates: "Preferred dates and times", times: "Start time",
      candidatesHelp: function (n) { return "Pick a day on the calendar, then a start time. Choose up to " + n + " and put them in order of preference."; },
      candidatesMax: function (n) { return "You can choose up to " + n + ". Remove one to pick another."; },
      errCandidates: "Please choose at least one date and time.", pickDateFirst: "Pick a day on the calendar first.",
      selected: "Your choices", priority: function (n) { return "Choice " + n; }, moveUp: "Move up", moveDown: "Move down", removeItem: "Remove",
      notBooking: "This is not a confirmed booking yet. We will get back to you to confirm the date.",
      prevMonth: "Previous month", nextMonth: "Next month", selectedDate: "Selected date", noDate: "None", closed: "Closed",
      week: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      yen: function (n) { return "¥" + n.toLocaleString("en-US"); },
      date: function (d) { return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" }); },
      month: function (d) { return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }); },
      addToCart: "Add to cart", details: "Details", cart: "Cart", cartEmpty: "Your cart is empty.", qty: "Qty", remove: "Remove", total: "Total", increase: "Increase", decrease: "Decrease",
      subtotal: "Subtotal", shipping: "Shipping", fee: "Fee", free: "Free", shippingFreeOver: function (n) { return "Free shipping on orders over ¥" + n.toLocaleString("en-US"); },
      digital: "Download", physical: "Shipped",
      checkout: "Checkout", orderTitle: "Checkout", continueShopping: "Continue shopping", orderItems: "Your items", orderSend: "Place order", orderSendDemo: "Place order (demo)",
      orderDoneHeading: "Order received (demo)", orderDoneProd: "Order received", nextSteps: "What happens next", receipt: "Reference",
      noCard: "This shop never asks for card numbers or other payment details.", added: "Added to cart",
      upcoming: "Upcoming concerts", past: "Past concerts", ended: "Ended", venue: "Venue", ticket: "Tickets", program: "Programme", apply: "Request tickets (demo)", applyProd: "Request tickets", ticketType: "Ticket type", count: "Number of tickets", sheets: function (n) { return n + (n === 1 ? " ticket" : " tickets"); }, ticketHeading: "Ticket request",
      demoBannerTitle: "This website is a STRAURA template demo",
      demoBannerBody: "Start your own website with this design. All people, studios, concerts and products shown here are fictional.",
      demoBannerButton: "Back to the template comparison",
      demoTag: "Demo",
      consultButton: "Build my website in this design", consultShort: "Ask about this design", consultNote: "A request for a quote. There is no charge.",
      aiLabel: "Websites by STRAURA",
      aiHeading: "Make this design your own.",
      aiBody: ["Starting from this demo design, STRAURA adjusts the colours, layout, text and photos to suit your business.", "The standard service covers the build, help with publishing, one round of revisions and one advice session. Anything beyond that, such as custom booking or search features or extra pages, is quoted separately after we hear what you need."],
      aiItems: [
        { icon: "palette", title: "Colours and layout", body: "Matched to your brand and the order you want things seen." },
        { icon: "text", title: "Text and photos", body: "Your own photos and words, edited for easy reading." },
        { icon: "form", title: "Booking and contact forms", body: "Fields and steps designed around what you need to receive." },
        { icon: "search", title: "Search and widgets", body: "Product search, calendars and more, tuned for ease of use." },
      ],
      aiNote: "Cost and timing depend on the customisation. We will tell you clearly what is possible when we discuss your project.",
    },
  };
  var lang = C.lang === "en" ? "en" : "ja";
  var T = STR[lang];
  var page = document.body.getAttribute("data-page") || "home";
  var pages = [
    { id: "home", file: "index.html" },
    { id: "lessons", file: "lessons.html" },
    { id: "shop", file: "shop.html" },
    { id: "concerts", file: "concerts.html" },
    { id: "contact", file: "contact.html" },
  ];
  function fileOf(id) { for (var i = 0; i < pages.length; i++) if (pages[i].id === id) return pages[i].file; return "index.html"; }

  // ---------- 小さな部品 ----------
  // 文字はすべて textContent で入れる（content.js に HTML を書いても実行されない）
  function h(tag, attrs) {
    var el = document.createElement(tag);
    if (attrs) for (var k in attrs) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) continue;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    }
    for (var i = 2; i < arguments.length; i++) append(el, arguments[i]);
    return el;
  }
  function append(el, c) {
    if (c === null || c === undefined || c === false) return;
    if (Array.isArray(c)) { c.forEach(function (x) { append(el, x); }); return; }
    el.appendChild(typeof c === "string" || typeof c === "number" ? document.createTextNode(String(c)) : c);
  }
  var uid = 0;
  function id(prefix) { uid += 1; return prefix + "-" + uid; }
  function paragraphs(list) { return (Array.isArray(list) ? list : [list]).filter(Boolean).map(function (t) { return h("p", { text: t }); }); }
  function img(src, alt, w, hgt, eager) {
    if (!src) return null;
    return h("img", { src: src, alt: alt || "", width: w || null, height: hgt || null, loading: eager ? "eager" : "lazy", decoding: "async" });
  }
  function section(cls, heading, children, headingId) {
    var hid = headingId || id("h");
    return h("section", { class: "section " + (cls || ""), "aria-labelledby": heading ? hid : null },
      h("div", { class: "wrap" }, heading ? h("h2", { class: "section-title", id: hid, text: heading }) : null, children));
  }
  function button(label, cls, onclick, type) { return h("button", { type: type || "button", class: "btn " + (cls || ""), onclick: onclick, text: label }); }
  function linkButton(label, href, cls) { return h("a", { class: "btn " + (cls || ""), href: href, text: label }); }

  // 日付。"today+30" / "today-60" のように書くと、今日からの相対日付になる（体験版で「開催予定」と「終了」を常に両方見せるため）
  function parseDate(s) {
    var m = /^today([+-]\d+)$/.exec(String(s || ""));
    var d;
    if (m) { d = new Date(); d.setHours(0, 0, 0, 0); d.setDate(d.getDate() + parseInt(m[1], 10)); return d; }
    m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s || ""));
    if (m) return new Date(+m[1], +m[2] - 1, +m[3]);
    return null;
  }
  // 金額の表示。0 円は「無料」と出す（券種名に「無料」が入っていれば金額は省く）
  function money(n) { return n ? T.yen(n) : T.free; }
  function priceText(p) { return p.amount ? p.label + " " + T.yen(p.amount) : (/無料|free/i.test(p.label) ? p.label : p.label + " " + T.free); }
  function today() { var d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  function sameDay(a, b) { return a && b && a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate(); }

  // ブラウザの保存領域（使えない環境でも動くように try/catch で包む）
  var store = {
    get: function (k) { try { return JSON.parse(sessionStorage.getItem(k) || "null"); } catch (e) { return null; } },
    set: function (k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* 保存できなくても画面上は動く */ } },
  };

  // ---------- 送信（正式版だけ。STRAURA とは無関係に、購入者が content.js の forms で決めた先へ送る）----------
  /*
   * forms.method
   *   "none"   … 送信しない（初期値）。送信ボタンは押せない
   *   "mailto" … お客さまのメールアプリを開き、入力内容を本文に入れる（サーバーの設定がいらない）
   *   "post"   … フォームサービス（購入者が契約したもの）の受付 URL へ送る。送信後はサービス側の画面に移る
   * 体験版（demo: true）は、どの設定でも送信しない。
   */
  var FORMS = C.forms || { method: "none" };
  var formsReady = MODE.demo || (FORMS.method === "mailto" && !!FORMS.to) || (FORMS.method === "post" && !!FORMS.endpoint);
  function deliver(subject, rows) {
    if (MODE.demo) return "demo";
    var text = rows.map(function (r) { return r[0] + "：" + r[1]; }).join("\n");
    if (FORMS.method === "mailto" && FORMS.to) {
      // 宛先はメールアドレスに使える文字だけにする（設定ミスで別の指示が混ざらないように）
      window.location.href = "mailto:" + String(FORMS.to).replace(/[^\w.+@-]/g, "") + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(text);
      return "mailto";
    }
    if (FORMS.method === "post" && FORMS.endpoint) {
      var f = h("form", { method: "post", action: FORMS.endpoint, "accept-charset": "UTF-8", hidden: true });
      f.appendChild(h("input", { type: "hidden", name: "_subject", value: subject }));
      rows.forEach(function (r) { f.appendChild(h("input", { type: "hidden", name: r[0], value: r[1] })); });
      document.body.appendChild(f);
      f.submit();
      return "post";
    }
    return "none";
  }
  // 受付番号（お客さまとお店が、メールのやりとりで同じ注文・申し込みを指せるように）。端末の中で作るだけ
  function receiptNo() {
    var d = new Date();
    var p = function (n) { return (n < 10 ? "0" : "") + n; };
    return String(d.getFullYear()).slice(2) + p(d.getMonth() + 1) + p(d.getDate()) + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  // ---------- フォーム（必須チェック・確認画面・完了画面）----------
  /*
   * STRAURA の申込フォームと同じ流れ: 入力 → 確認 → 完了。エラーは項目の下と上部にまとめて出し、最初の誤りへ移動する。
   * fields: [{ name, label, type: text|email|tel|textarea|select|radio|custom, required, options, visible, rerender, hint, render, format }]
   *   required / visible / options は、値（values）を受け取る関数でもよい（例: 配送のときだけ住所を必須にする）
   *   rerender: true の項目を変えると、表示する項目を組み直す
   *   custom は render(api) で独自の部品（候補日時など）を作る。api.set(値) で値を入れる
   */
  function buildForm(opts) {
    var wrap = h("div", { class: "form-flow" });
    var values = opts.initial ? Object.assign({}, opts.initial) : {};
    var errors = {};
    var live = h("div", { class: "sr-only", "aria-live": "polite" });
    function val(x) { return typeof x === "function" ? x(values) : x; }
    function shown(f) { return !f.visible || f.visible(values); }

    function showForm(focusName) {
      wrap.innerHTML = "";
      var form = h("form", { class: "form", novalidate: true });
      var summary = h("div", { class: "form-summary", role: "alert", tabindex: "-1", hidden: true });
      form.appendChild(summary);
      opts.fields.forEach(function (f) {
        if (!shown(f)) return;
        var fid = id("f");
        var eid = fid + "-err";
        var hid = fid + "-hint";
        var req = !!val(f.required);
        var hasErr = !!errors[f.name];
        var group = f.type === "radio" || f.type === "custom";
        var describedby = [f.hint ? hid : null, hasErr ? eid : null].filter(Boolean).join(" ") || null;
        var label = h(group ? "p" : "label", { class: "label", for: group ? null : fid, id: fid + "-label" },
          f.label, " ", h("span", { class: req ? "badge-req" : "badge-opt", text: req ? T.required : T.optional }));
        var control;
        var common = { id: fid, name: f.name, "aria-invalid": hasErr ? "true" : null, "aria-describedby": describedby, required: req || null };
        var options = val(f.options) || [];
        if (f.type === "textarea") {
          control = h("textarea", Object.assign({ rows: 5 }, common));
          control.value = values[f.name] || "";
        } else if (f.type === "select") {
          control = h("select", common, h("option", { value: "", text: T.choose }), options.map(function (o) { return h("option", { value: o.value, text: o.label }); }));
          control.value = values[f.name] || "";
        } else if (f.type === "radio") {
          control = h("div", { class: "radio-group", role: "radiogroup", "aria-labelledby": fid + "-label", "aria-describedby": describedby },
            options.map(function (o, i) {
              var rid = fid + "-" + i;
              var input = h("input", { type: "radio", id: rid, name: f.name, value: o.value });
              if (values[f.name] === o.value) input.checked = true;
              return h("label", { class: "radio", for: rid }, input, h("span", null, h("span", { class: "radio-title", text: o.label }), o.note ? h("span", { class: "radio-note", text: o.note }) : null));
            }));
        } else if (f.type === "custom") {
          control = f.render({ value: values[f.name], set: function (v) { values[f.name] = v; }, labelId: fid + "-label", describedby: describedby });
        } else {
          control = h("input", Object.assign({ type: f.type || "text", autocomplete: f.autocomplete || null, inputmode: f.inputmode || null }, common));
          control.value = values[f.name] || "";
        }
        if (f.rerender) {
          control.addEventListener("change", function () { collect(form); delete errors[f.name]; showForm(f.name); });
        }
        form.appendChild(h("div", { class: "field" + (hasErr ? " has-error" : "") }, label, f.hint ? h("p", { class: "hint", id: hid, text: val(f.hint) }) : null, control, hasErr ? h("p", { class: "error", id: eid, text: errors[f.name] }) : null));
      });
      if (opts.beforeActions) append(form, opts.beforeActions(values));
      if (!formsReady) form.appendChild(h("p", { class: "notice", text: T.notConfigured }));
      form.appendChild(h("div", { class: "actions" }, opts.cancel || null, button(T.confirm, "btn-primary", null, "submit")));
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        collect(form);
        if (validate()) showConfirm();
        else {
          showForm();
          var s = wrap.querySelector(".form-summary");
          s.hidden = false;
          s.textContent = T.errSummary;
          var first = wrap.querySelector("[aria-invalid='true'], .has-error input, .has-error .cal-day:not([disabled]), .has-error button:not([disabled])");
          if (first) first.focus(); else s.focus();
        }
      });
      wrap.appendChild(form);
      if (focusName) {
        var el = form.querySelector("[name='" + focusName + "']:checked, [name='" + focusName + "']");
        if (el) el.focus();
      }
    }

    function collect(form) {
      opts.fields.forEach(function (f) {
        if (f.type === "custom" || !shown(f)) return;
        if (f.type === "radio") { var c = form.querySelector("input[name='" + f.name + "']:checked"); values[f.name] = c ? c.value : ""; }
        else { var el = form.querySelector("[name='" + f.name + "']"); values[f.name] = el ? el.value.trim() : ""; }
      });
    }

    function empty(v) { return v === undefined || v === null || v === "" || (Array.isArray(v) && v.length === 0); }
    function validate() {
      errors = {};
      opts.fields.forEach(function (f) {
        if (!shown(f)) return;
        var v = values[f.name];
        if (val(f.required) && empty(v)) errors[f.name] = f.requiredMessage || (f.type === "select" || f.type === "radio" ? T.errSelect : T.errRequired);
        else if (f.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.name] = T.errEmail;
        else if (f.type === "tel" && v && !/^[0-9０-９+\-‐ー()（） ]{8,}$/.test(v)) errors[f.name] = T.errPhone;
        else if (f.name === "postal" && v && lang === "ja" && !/^[0-9０-９]{3}[-‐ー−]?[0-9０-９]{4}$/.test(v)) errors[f.name] = T.errPostal;
        // 選択肢が変わって、前に選んだ値が今の選択肢に無いとき
        else if ((f.type === "radio" || f.type === "select") && v && !(val(f.options) || []).some(function (o) { return o.value === v; })) errors[f.name] = T.errSelect;
      });
      return Object.keys(errors).length === 0;
    }

    function display(f) {
      var v = values[f.name];
      if (f.format) return f.format(v, values);
      var options = val(f.options);
      if (options) { for (var i = 0; i < options.length; i++) if (options[i].value === v) return options[i].label; }
      return v || "—";
    }
    function rows() {
      var r = [];
      if (values._receipt) r.push([T.receipt, values._receipt]);
      opts.fields.forEach(function (f) { if (shown(f)) r.push([f.label, display(f)]); });
      if (opts.extraRows) r = r.concat(opts.extraRows(values));
      return r;
    }

    function showConfirm() {
      wrap.innerHTML = "";
      if (opts.receipt && !values._receipt) values._receipt = receiptNo();
      var heading = h("h3", { class: "step-title", tabindex: "-1", text: T.confirmHeading });
      var dl = h("dl", { class: "confirm" }, opts.fields.filter(shown).map(function (f) { return [h("dt", { text: f.label }), h("dd", { text: display(f) })]; }));
      var extra = opts.summary ? opts.summary(values) : null;
      var label = opts.sendLabel ? opts.sendLabel(MODE.demo) : (MODE.demo ? T.sendDemo : T.send);
      var sendBtn = button(label, "btn-primary", function () {
        if (!formsReady || sendBtn.disabled) return;
        sendBtn.disabled = true; // 連打による二重送信を防ぐ（STRAURA の申込フォームと同じ考え方）
        showDone(deliver(opts.subject + (values._receipt ? "（" + values._receipt + "）" : ""), rows()));
      });
      if (!formsReady) sendBtn.disabled = true;
      wrap.appendChild(h("div", { class: "confirm-box" }, heading, extra, dl, !formsReady ? h("p", { class: "notice", text: T.notConfigured }) : null,
        h("div", { class: "actions" }, button(T.back, "btn-ghost", function () { showForm(); }), sendBtn)));
      heading.focus();
    }

    function showDone(how) {
      // 体験版: どこにも送らない。入力内容はこの画面を離れると消える
      wrap.innerHTML = "";
      var title = how === "mailto" ? T.mailtoHeading : (MODE.demo ? (opts.doneHeading || T.doneHeading) : (opts.doneHeadingProd || T.send));
      var heading = h("h3", { class: "step-title", tabindex: "-1", text: title });
      wrap.appendChild(h("div", { class: "done-box", role: "status" }, heading,
        values._receipt ? h("p", { class: "receipt" }, T.receipt + "：", h("strong", { text: values._receipt })) : null,
        opts.doneText ? h("p", { text: opts.doneText }) : null,
        opts.done ? opts.done(values) : null,
        how === "mailto" ? h("p", { class: "notice", text: T.mailtoDone(FORMS.to) }) : null,
        MODE.demo ? h("p", { class: "notice", text: T.demoDone }) : null,
        button(T.again, "btn-ghost", function () { values = opts.initial ? Object.assign({}, opts.initial) : {}; errors = {}; showForm(); if (opts.onReset) opts.onReset(); })));
      live.textContent = title;
      heading.focus();
      if (opts.onDone) opts.onDone(values);
    }

    showForm();
    return h("div", null, wrap, live);
  }

  // ---------- カレンダー（日にちを選ぶ）----------
  function calendar(cfg, selected, onSelect) {
    var start = today(); start.setDate(start.getDate() + 1);
    var end = today(); end.setDate(end.getDate() + (cfg.daysAhead || 45));
    var closed = cfg.closedWeekdays || [];
    var view = new Date((selected || start).getFullYear(), (selected || start).getMonth(), 1);
    var box = h("div", { class: "calendar" });
    function render() {
      box.innerHTML = "";
      var prev = new Date(view.getFullYear(), view.getMonth() - 1, 1);
      var next = new Date(view.getFullYear(), view.getMonth() + 1, 1);
      var canPrev = new Date(view.getFullYear(), view.getMonth(), 0) >= start;
      var canNext = next <= end;
      var head = h("div", { class: "cal-head" },
        h("button", { type: "button", class: "cal-nav", "aria-label": T.prevMonth, disabled: !canPrev || null, onclick: function () { view = prev; render(); } }, "‹"),
        h("p", { class: "cal-month", "aria-live": "polite", text: T.month(view) }),
        h("button", { type: "button", class: "cal-nav", "aria-label": T.nextMonth, disabled: !canNext || null, onclick: function () { view = next; render(); } }, "›"));
      var grid = h("div", { class: "cal-grid" }, T.week.map(function (w, i) { return h("span", { class: "cal-dow" + (i === 0 ? " sun" : i === 6 ? " sat" : ""), "aria-hidden": "true", text: w }); }));
      for (var i = 0; i < view.getDay(); i++) grid.appendChild(h("span", { class: "cal-empty" }));
      var days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      for (var d = 1; d <= days; d++) {
        (function (date) {
          var isClosed = closed.indexOf(date.getDay()) >= 0;
          var off = date < start || date > end || isClosed;
          var isSel = sameDay(date, selected);
          grid.appendChild(h("button", {
            type: "button", class: "cal-day" + (isSel ? " is-selected" : "") + (isClosed ? " is-closed" : "") + (cfg.marked && cfg.marked(date) ? " is-marked" : ""),
            disabled: off || null, "aria-pressed": isSel ? "true" : "false",
            "aria-label": T.date(date) + (isClosed ? "（" + T.closed + "）" : ""),
            onclick: function () { selected = date; onSelect(date); },
          }, String(date.getDate())));
        })(new Date(view.getFullYear(), view.getMonth(), d));
      }
      box.appendChild(head);
      box.appendChild(grid);
    }
    render();
    return box;
  }

  // ---------- 候補日時（STRAURA のレッスン申込と同じ挙動: 日 → 開始時刻、最大 N 件、希望順に並べ替え）----------
  function candidatePicker(api, cfg) {
    var max = cfg.maxCandidates || 3;
    var list = (api.value || []).slice();
    var active = null;
    var box = h("div", { class: "candidates", role: "group", "aria-labelledby": api.labelId, "aria-describedby": api.describedby });
    function key(c) { return c.date + " " + c.time; }
    function has(date, time) { return list.some(function (c) { return c.date === date && c.time === time; }); }
    function isoDay(d) { return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
    function label(c) { return T.date(parseDate(c.date)) + " " + c.time; }
    function commit() { api.set(list.slice()); render(); }
    function render() {
      box.innerHTML = "";
      var cal = calendar({ daysAhead: cfg.daysAhead, closedWeekdays: cfg.closedWeekdays, marked: function (d) { return list.some(function (c) { return c.date === isoDay(d); }); } }, active, function (d) { active = d; render(); var b = box.querySelector(".cal-day.is-selected"); if (b) b.focus(); });
      box.appendChild(cal);
      var times = h("div", { class: "time-chips", role: "group", "aria-label": T.times });
      if (!active) times.appendChild(h("p", { class: "muted", text: T.pickDateFirst }));
      else {
        times.appendChild(h("p", { class: "time-day", text: T.date(active) }));
        times.appendChild(h("div", { class: "chips" }, (cfg.times || []).map(function (t) {
          var day = isoDay(active);
          var on = has(day, t);
          return h("button", { type: "button", class: "chip" + (on ? " is-on" : ""), "aria-pressed": on ? "true" : "false", disabled: !on && list.length >= max ? true : null,
            onclick: function () {
              if (on) list = list.filter(function (c) { return !(c.date === day && c.time === t); });
              else if (list.length < max) list.push({ date: day, time: t });
              commit();
              var b = box.querySelector(".chip[aria-pressed='true'], .chip"); if (b) b.focus();
            } }, t);
        })));
      }
      box.appendChild(times);
      if (list.length >= max) box.appendChild(h("p", { class: "muted", text: T.candidatesMax(max) }));
      if (list.length) {
        box.appendChild(h("p", { class: "label", text: T.selected }));
        box.appendChild(h("ol", { class: "cand-list" }, list.map(function (c, i) {
          return h("li", { class: "cand" },
            h("span", { class: "cand-rank", text: T.priority(i + 1) }),
            h("span", { class: "cand-label", text: label(c) }),
            h("button", { type: "button", class: "icon-btn", "aria-label": T.moveUp + "：" + label(c), disabled: i === 0 || null, onclick: function () { var x = list[i - 1]; list[i - 1] = list[i]; list[i] = x; commit(); } }, "↑"),
            h("button", { type: "button", class: "icon-btn", "aria-label": T.moveDown + "：" + label(c), disabled: i === list.length - 1 || null, onclick: function () { var x = list[i + 1]; list[i + 1] = list[i]; list[i] = x; commit(); } }, "↓"),
            h("button", { type: "button", class: "icon-btn", "aria-label": T.removeItem + "：" + label(c), onclick: function () { list.splice(i, 1); commit(); } }, "×"));
        })));
      }
      box.appendChild(h("p", { class: "note", text: T.notBooking }));
    }
    render();
    return box;
  }
  function formatCandidates(v) {
    return (v || []).map(function (c, i) { return T.priority(i + 1) + " " + T.date(parseDate(c.date)) + " " + c.time; }).join("\n") || "—";
  }

  // ---------- 共通の枠（ヘッダー・フッター・デモバナー）----------
  function header() {
    var navId = id("nav");
    var toggle = h("button", { type: "button", class: "nav-toggle", "aria-expanded": "false", "aria-controls": navId },
      h("span", { class: "nav-toggle-bars", "aria-hidden": "true" }), h("span", { class: "nav-toggle-label", text: T.menu }));
    var nav = h("nav", { class: "nav", id: navId, "aria-label": T.menu },
      h("ul", null, pages.map(function (p) {
        return h("li", null, h("a", { href: p.file, "aria-current": p.id === page ? "page" : null, text: C.nav[p.id] }));
      })));
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", open ? "false" : "true");
      document.body.classList.toggle("nav-open", !open);
      toggle.querySelector(".nav-toggle-label").textContent = open ? T.menu : T.close;
    });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && document.body.classList.contains("nav-open")) toggle.click(); });
    return h("header", { class: "site-header" },
      h("div", { class: "wrap header-inner" },
        h("a", { class: "brand", href: "index.html" }, h("span", { class: "brand-name", text: C.site.name }), C.site.nameSub ? h("span", { class: "brand-sub", text: C.site.nameSub }) : null),
        MODE.demo ? h("span", { class: "demo-tag", text: T.demoTag }) : null,
        toggle, nav));
  }

  function footer() {
    return h("footer", { class: "site-footer" },
      h("div", { class: "wrap footer-inner" },
        h("div", { class: "footer-about" }, h("p", { class: "footer-name", text: C.site.name }), C.site.footerNote ? h("p", { class: "footer-note", text: C.site.footerNote }) : null,
          C.site.contact ? h("dl", { class: "footer-contact" },
            C.site.contact.hours ? [h("dt", { text: C.contact.labels.hours }), h("dd", { text: C.site.contact.hours })] : null,
            C.site.contact.area ? [h("dt", { text: C.contact.labels.area }), h("dd", { text: C.site.contact.area })] : null) : null),
        h("ul", { class: "footer-nav" }, pages.map(function (p) { return h("li", null, h("a", { href: p.file, text: C.nav[p.id] })); })),
        (C.site.sns || []).length ? h("ul", { class: "footer-sns" }, C.site.sns.map(function (s) { return h("li", null, h("a", { href: s.url, rel: "noopener", text: s.label })); })) : null,
        h("p", { class: "copyright", text: "© " + new Date().getFullYear() + " " + C.site.name })));
  }

  // ---------- 体験版だけの部品（正式版 demo: false では要素そのものを作らない）----------
  function consultUrl() { return (MODE.consultUrl && (MODE.consultUrl[lang] || MODE.consultUrl.ja)) || null; }

  // 体験版のバナー（全ページの下部）。制作相談（見積もりの相談）と、比較ページへ戻る導線
  function demoBanner() {
    if (!MODE.demo) return null;
    var back = (MODE.backUrl && (MODE.backUrl[lang] || MODE.backUrl.ja)) || "#";
    var consult = consultUrl();
    return h("aside", { class: "demo-banner", "aria-label": T.demoBannerTitle },
      h("div", { class: "wrap demo-banner-inner" },
        h("div", null, h("p", { class: "demo-banner-title", text: T.demoBannerTitle }), h("p", { class: "demo-banner-body", text: T.demoBannerBody })),
        h("div", { class: "demo-banner-actions" },
          consult ? h("a", { class: "demo-banner-btn", href: consult, text: T.consultButton }) : null,
          h("a", { class: "demo-banner-link", href: back, text: T.demoBannerButton }))));
  }

  // スマホの画面下に出す控えめな固定ボタン。下部のバナーが見えているあいだは隠す（重ねて出さない）
  function stickyConsult() {
    var consult = consultUrl();
    if (!MODE.demo || !consult) return null;
    return h("div", { class: "demo-sticky", id: "demo-sticky" }, h("a", { href: consult }, h("span", { text: T.consultShort }), h("span", { class: "demo-sticky-note", text: T.demoTag })));
  }

  // 線画のアイコン（装飾。読み上げない）。決まった文字列だけを入れる
  var ICONS = {
    palette: '<path d="M12 3a9 9 0 1 0 0 18c1.1 0 1.6-.8 1.6-1.6 0-.9-.7-1.3-.7-2.1 0-.9.7-1.5 1.6-1.5H17a4 4 0 0 0 4-4C21 6.9 17 3 12 3Z"/><circle cx="7.5" cy="11" r="1"/><circle cx="10" cy="7" r="1"/><circle cx="15" cy="7.5" r="1"/>',
    text: '<path d="M4 6h16M4 11h16M4 16h10"/><rect x="15" y="14" width="5" height="5" rx="1"/>',
    form: '<rect x="4" y="3" width="16" height="18" rx="2"/><path d="M8 8h8M8 12h8M8 16h4"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  };
  function icon(name) {
    var span = h("span", { class: "ai-icon", "aria-hidden": "true" });
    span.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + (ICONS[name] || "") + "</svg>";
    return span;
  }

  // AI によるカスタマイズの案内（体験版のホームの下部）。何でも無制限にできると誤解させないよう、注記を必ず付ける
  function aiSection() {
    var consult = consultUrl();
    if (!MODE.demo || !consult) return null;
    return h("section", { class: "section demo-ai", "aria-labelledby": "demo-ai-title" },
      h("div", { class: "wrap" },
        h("div", { class: "demo-ai-box" },
          h("p", { class: "demo-ai-label", text: T.aiLabel }),
          h("h2", { class: "demo-ai-title", id: "demo-ai-title", text: T.aiHeading }),
          h("div", { class: "demo-ai-body" }, paragraphs(T.aiBody)),
          h("ul", { class: "demo-ai-items" }, T.aiItems.map(function (it) {
            return h("li", { class: "demo-ai-item" }, icon(it.icon), h("div", null, h("p", { class: "demo-ai-item-title", text: it.title }), h("p", { class: "demo-ai-item-body", text: it.body })));
          })),
          h("p", { class: "demo-ai-note", text: T.aiNote }),
          h("div", { class: "demo-ai-actions" }, h("a", { class: "btn btn-primary", href: consult, text: T.consultButton }), h("p", { class: "demo-ai-sub", text: T.consultNote })))));
  }

  function pageHead(p) {
    var x = C[p] && C[p].intro;
    if (!x) return null;
    return h("div", { class: "page-head" + (x.image ? " has-image" : "") },
      x.image ? h("div", { class: "page-head-media" }, img(x.image, x.alt, x.width, x.height, true)) : null,
      h("div", { class: "wrap page-head-text" }, h("h1", { class: "page-title", text: x.heading }), h("div", { class: "page-lead" }, paragraphs(x.body))));
  }

  // ---------- 各ページ ----------
  function homePage() {
    var x = C.home;
    var hero = h("section", { class: "hero", "aria-labelledby": "hero-title" },
      h("div", { class: "hero-media" }, img(x.hero.image, x.hero.alt, x.hero.width, x.hero.height, true)),
      h("div", { class: "hero-text" },
        x.hero.eyebrow ? h("p", { class: "eyebrow", text: x.hero.eyebrow }) : null,
        h("h1", { class: "hero-title", id: "hero-title", text: x.hero.title }),
        h("div", { class: "hero-sub" }, x.hero.lead ? h("p", { class: "hero-lead", text: x.hero.lead }) : null,
        h("div", { class: "hero-actions" }, linkButton(x.hero.primary.label, fileOf(x.hero.primary.page), "btn-primary"), x.hero.secondary ? linkButton(x.hero.secondary.label, fileOf(x.hero.secondary.page), "btn-ghost") : null))));
    var about = section("about", x.about.heading, h("div", { class: "about-grid" },
      h("div", { class: "about-media" }, img(x.about.image, x.about.alt, x.about.width, x.about.height)),
      h("div", { class: "about-text" }, paragraphs(x.about.body), x.about.signature ? h("p", { class: "signature", text: x.about.signature }) : null)));
    var acts = section("activities", x.activities.heading, h("ul", { class: "features" }, x.activities.items.map(function (a) {
      return h("li", { class: "feature" }, h("h3", { class: "feature-title", text: a.title }), h("p", { class: "feature-body", text: a.body }));
    })));
    var links = section("links", x.links.heading, h("ul", { class: "link-cards" }, x.links.items.map(function (l) {
      return h("li", null, h("a", { class: "link-card", href: fileOf(l.page) }, h("span", { class: "link-card-title", text: l.title }), h("span", { class: "link-card-body", text: l.body })));
    })));
    return [hero, about, acts, links, aiSection()];
  }

  function lessonsPage() {
    var x = C.lessons;
    var courses = section("courses", x.coursesHeading, h("ul", { class: "cards cards-3" }, x.courses.map(function (c) {
      return h("li", { class: "card course" },
        h("h3", { class: "card-title", text: c.name }),
        h("p", { class: "course-meta", text: c.target }),
        h("p", { text: c.body }),
        h("dl", { class: "spec" }, h("dt", { text: x.labels.length }), h("dd", { text: c.length }), h("dt", { text: x.labels.price }), h("dd", { class: "price", text: T.yen(c.price) + (c.priceNote ? " " + c.priceNote : "") })));
    })));
    var fees = section("fees", x.feesHeading, h("div", { class: "table-wrap" }, h("table", { class: "table" },
      h("thead", null, h("tr", null, h("th", { scope: "col", text: x.labels.course }), h("th", { scope: "col", text: x.labels.length }), h("th", { scope: "col", text: x.labels.price }))),
      h("tbody", null, x.courses.map(function (c) { return h("tr", null, h("th", { scope: "row", text: c.name }), h("td", { text: c.length }), h("td", { text: T.yen(c.price) + (c.priceNote ? " " + c.priceNote : "") })); })))),
      x.feesNote ? h("p", { class: "note", text: x.feesNote }) : null);
    var hours = section("hours", x.schedule.heading, [h("dl", { class: "hours" }, x.schedule.rows.map(function (r) { return [h("dt", { text: r.day }), h("dd", { text: r.time })]; })), x.schedule.note ? h("p", { class: "note", text: x.schedule.note }) : null]);
    var targets = section("targets", x.targets.heading, h("ul", { class: "check-list" }, x.targets.items.map(function (t) { return h("li", { text: t }); })));
    var trial = section("trial", x.trial.heading, h("div", { class: "callout" }, paragraphs(x.trial.body), x.trial.price !== undefined ? h("p", { class: "price-lg", text: money(x.trial.price) }) : null));

    var b = x.booking;
    var courseOpts = x.courses.map(function (c) { return { value: c.id, label: c.name }; });
    var form = buildForm({
      subject: C.site.name + "：" + b.heading,
      receipt: true,
      fields: [
        { name: "course", label: T.course, type: "select", required: true, options: courseOpts },
        { name: "candidates", label: T.candidates, type: "custom", required: true, requiredMessage: T.errCandidates, hint: T.candidatesHelp(b.maxCandidates || 3), render: function (api) { return candidatePicker(api, b); }, format: formatCandidates },
        { name: "name", label: T.name, type: "text", required: true, autocomplete: "name" },
        { name: "email", label: T.email, type: "email", required: true, autocomplete: "email" },
        { name: "phone", label: T.phone, type: "tel", required: false, autocomplete: "tel", inputmode: "tel" },
        { name: "notes", label: T.notes, type: "textarea", required: false },
      ],
      doneText: b.doneText,
    });
    var booking = section("booking", b.heading, [b.lead ? h("p", { class: "lead", text: b.lead }) : null, form], "booking");
    return [pageHead("lessons"), courses, fees, hours, targets, trial, booking];
  }

  // ショップ。決済はしない。注文を受け付け、お店がメールで振込先などを案内し、入金を確認してから発送・送付する（アナログな運用）
  function shopPage() {
    var x = C.shop;
    var o = x.order || {};
    var cartKey = "cart:" + C.site.name;
    var cart = store.get(cartKey) || {};
    var live = h("div", { class: "sr-only", "aria-live": "polite" });
    var cartBox = h("div", { class: "cart", id: "cart" });
    var main = h("div", { class: "wrap shop-grid" });
    function product(idv) { for (var i = 0; i < x.products.length; i++) if (x.products[i].id === idv) return x.products[i]; return null; }
    function lines() { return Object.keys(cart).filter(function (k) { return cart[k] > 0 && product(k); }).map(function (k) { return { p: product(k), qty: cart[k] }; }); }
    function subtotal() { return lines().reduce(function (s, l) { return s + l.p.price * l.qty; }, 0); }
    function hasPhysical() { return lines().some(function (l) { return l.p.type === "physical"; }); }
    function hasDigital() { return lines().some(function (l) { return l.p.type !== "physical"; }); }
    function save() { store.set(cartKey, cart); renderCart(); }
    function add(p) { cart[p.id] = Math.min(99, (cart[p.id] || 0) + 1); save(); live.textContent = T.added + "：" + p.name; }
    function typeTag(p) { return h("span", { class: "type-tag", text: p.type === "physical" ? T.physical : T.digital }); }
    function cover(p) {
      return h("div", { class: "cover tone-" + (p.cover && p.cover.tone || "a"), "aria-hidden": "true" },
        h("span", { class: "cover-cat", text: p.category }), h("span", { class: "cover-name", text: p.cover && p.cover.label || p.name }));
    }

    // 送料・手数料（配送のときだけ送料。一定額以上で無料。代金引換などの手数料は支払い方法ごと）
    function payment(v) { return (o.payments || []).filter(function (p) { return p.value === v.payment; })[0] || null; }
    function shippingFee(v) {
      if (!hasPhysical() || (o.delivery && v.delivery !== "ship")) return 0;
      var s = o.shipping || {};
      if (s.freeOver && subtotal() >= s.freeOver) return 0;
      return s.fee || 0;
    }
    function totals(v) {
      var sub = subtotal();
      var ship = shippingFee(v);
      var pay = payment(v);
      var fee = pay && pay.fee ? pay.fee : 0;
      return { sub: sub, ship: ship, fee: fee, total: sub + ship + fee };
    }
    function totalsTable(v) {
      var t = totals(v);
      var physical = hasPhysical() && (!o.delivery || v.delivery === "ship");
      return h("dl", { class: "totals" },
        h("dt", { text: T.subtotal }), h("dd", { text: T.yen(t.sub) }),
        physical ? [h("dt", { text: T.shipping }), h("dd", { text: t.ship ? T.yen(t.ship) : T.free })] : null,
        t.fee ? [h("dt", { text: T.fee }), h("dd", { text: T.yen(t.fee) })] : null,
        h("dt", { class: "totals-total", text: T.total }), h("dd", { class: "totals-total", text: T.yen(t.total) }));
    }
    function itemsList() {
      return h("ul", { class: "order-list" }, lines().map(function (l) {
        return h("li", null, h("span", null, l.p.name + " × " + l.qty, " ", typeTag(l.p)), h("span", { text: T.yen(l.p.price * l.qty) }));
      }));
    }

    function renderCart() {
      cartBox.innerHTML = "";
      var ls = lines();
      cartBox.appendChild(h("h2", { class: "cart-title", id: "cart-title" }, T.cart, " ", h("span", { class: "cart-count", text: "(" + ls.reduce(function (s, l) { return s + l.qty; }, 0) + ")" })));
      if (!ls.length) { cartBox.appendChild(h("p", { class: "muted", text: T.cartEmpty })); return; }
      cartBox.appendChild(h("ul", { class: "cart-list" }, ls.map(function (l) {
        var k = l.p.id;
        return h("li", { class: "cart-item" },
          h("p", { class: "cart-name", text: l.p.name }),
          h("div", { class: "qty", role: "group", "aria-label": T.qty + "：" + l.p.name },
            h("button", { type: "button", class: "qty-btn", "aria-label": T.decrease, onclick: function () { cart[k] = Math.max(0, cart[k] - 1); if (!cart[k]) delete cart[k]; save(); } }, "−"),
            h("span", { class: "qty-num", "aria-live": "polite", text: String(l.qty) }),
            h("button", { type: "button", class: "qty-btn", "aria-label": T.increase, disabled: l.qty >= 99 || null, onclick: function () { cart[k] = Math.min(99, cart[k] + 1); save(); } }, "+")),
          h("p", { class: "cart-line", text: T.yen(l.p.price * l.qty) }),
          h("button", { type: "button", class: "link-btn", onclick: function () { delete cart[k]; save(); }, text: T.remove }));
      })));
      cartBox.appendChild(h("p", { class: "cart-total" }, T.subtotal, h("strong", { text: T.yen(subtotal()) })));
      if (hasPhysical() && o.shipping && o.shipping.freeOver) cartBox.appendChild(h("p", { class: "muted", text: T.shippingFreeOver(o.shipping.freeOver) }));
      cartBox.appendChild(button(T.checkout, "btn-primary btn-block", showOrder));
    }

    // 注文手続き（入力 → 確認 → 受付）。カード番号などのお支払い情報は扱わない
    function showOrder() {
      var physical = hasPhysical();
      var digitalOnly = !physical;
      var deliveryOpts = o.delivery || null;
      var cancel = button(T.continueShopping, "btn-ghost", showProducts);
      var form = buildForm({
        subject: C.site.name + "：" + T.orderTitle,
        receipt: true,
        initial: { delivery: deliveryOpts && deliveryOpts.length === 1 ? deliveryOpts[0].value : "" },
        fields: [
          { name: "name", label: T.name, type: "text", required: true, autocomplete: "name" },
          { name: "email", label: T.email, type: "email", required: true, autocomplete: "email" },
          { name: "phone", label: T.phone, type: "tel", autocomplete: "tel", inputmode: "tel", required: function (v) { return physical || (payment(v) && payment(v).needsPhone); } },
          { name: "delivery", label: T.delivery, type: "radio", rerender: true, required: true, visible: function () { return physical && !!deliveryOpts; }, options: deliveryOpts || [] },
          { name: "postal", label: T.postal, type: "text", autocomplete: "postal-code", inputmode: "numeric", required: true, visible: function (v) { return physical && (!deliveryOpts || v.delivery === "ship"); } },
          { name: "address", label: T.address, type: "text", autocomplete: "street-address", required: true, visible: function (v) { return physical && (!deliveryOpts || v.delivery === "ship"); } },
          { name: "payment", label: T.payment, type: "radio", rerender: true, required: true,
            options: function (v) {
              // 支払い方法の条件: only: "ship"（配送のときだけ。代金引換など）／"pickup"（受け取りのときだけ。現金など）
              return (o.payments || []).filter(function (p) {
                if (!p.only) return true;
                if (digitalOnly) return false;
                return deliveryOpts ? v.delivery === p.only : p.only === "ship";
              });
            } },
          { name: "notes", label: T.notes, type: "textarea", required: false },
        ],
        summary: function (v) { return h("div", { class: "order-summary" }, h("p", { class: "label", text: T.orderItems }), itemsList(), totalsTable(v)); },
        extraRows: function (v) {
          var t = totals(v);
          return lines().map(function (l) { return [l.p.name, l.qty + " × " + T.yen(l.p.price)]; })
            .concat([[T.subtotal, T.yen(t.sub)], [T.shipping, T.yen(t.ship)], [T.fee, T.yen(t.fee)], [T.total, T.yen(t.total)]]);
        },
        sendLabel: function (demo) { return demo ? T.orderSendDemo : T.orderSend; },
        doneHeading: T.orderDoneHeading,
        doneHeadingProd: T.orderDoneProd,
        done: function (v) {
          var pay = payment(v);
          var steps = (pay && pay.steps ? pay.steps : []).slice();
          if (hasDigital() && o.digitalNote) steps.push(o.digitalNote);
          return [h("div", { class: "order-summary" }, itemsList(), totalsTable(v)),
            steps.length ? [h("p", { class: "label", text: T.nextSteps }), h("ol", { class: "steps" }, steps.map(function (s) { return h("li", { text: s }); }))] : null];
        },
        onDone: function () { cart = {}; store.set(cartKey, cart); },
        onReset: showProducts,
        cancel: cancel,
      });
      main.innerHTML = "";
      var heading = h("h2", { class: "section-title", tabindex: "-1", text: T.orderTitle });
      main.appendChild(h("div", { class: "order" }, heading,
        h("div", { class: "order-summary" }, h("p", { class: "label", text: T.orderItems }), itemsList()),
        o.notice ? h("p", { class: "notice", text: o.notice }) : null,
        h("p", { class: "muted", text: T.noCard }),
        form));
      main.classList.add("is-order");
      heading.focus();
      window.scrollTo(0, main.getBoundingClientRect().top + window.pageYOffset - 90);
    }

    var dialog = h("dialog", { class: "dialog", "aria-labelledby": "dlg-title" });
    function openDetail(p) {
      dialog.innerHTML = "";
      dialog.appendChild(h("div", { class: "dialog-inner" },
        h("button", { type: "button", class: "dialog-close", "aria-label": T.close, onclick: function () { dialog.close(); } }, "×"),
        cover(p),
        h("h2", { class: "dialog-title", id: "dlg-title", text: p.name }),
        h("p", null, typeTag(p)),
        h("p", { class: "price-lg", text: T.yen(p.price) }),
        paragraphs(p.detail || p.body),
        button(T.addToCart, "btn-primary btn-block", function () { add(p); dialog.close(); })));
      if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    }
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });

    function showProducts() {
      main.innerHTML = "";
      main.classList.remove("is-order");
      var grid = h("ul", { class: "products" }, x.products.map(function (p) {
        return h("li", { class: "product" }, cover(p),
          h("div", { class: "product-body" },
            h("p", { class: "product-cat" }, p.category, " ", typeTag(p)),
            h("h3", { class: "product-name", text: p.name }),
            h("p", { class: "product-desc", text: p.body }),
            h("p", { class: "price", text: T.yen(p.price) }),
            h("div", { class: "product-actions" }, button(T.addToCart, "btn-primary", function () { add(p); }), button(T.details, "btn-ghost", function () { openDetail(p); }))));
      }));
      main.appendChild(grid);
      main.appendChild(h("aside", { class: "cart-wrap", "aria-labelledby": "cart-title" }, cartBox));
      renderCart();
    }
    showProducts();
    var how = o.howTo ? section("shop-how", o.howTo.heading, h("ol", { class: "steps steps-cards" }, o.howTo.steps.map(function (s) { return h("li", { text: s }); }))) : null;
    return [pageHead("shop"), h("section", { class: "section shop", "aria-label": C.nav.shop }, main), how, dialog, live];
  }

  function concertsPage() {
    var x = C.concerts;
    var now = today();
    var items = x.items.map(function (c) { return Object.assign({}, c, { _date: parseDate(c.date) }); }).filter(function (c) { return c._date; });
    var upcoming = items.filter(function (c) { return c._date >= now; }).sort(function (a, b) { return a._date - b._date; });
    var past = items.filter(function (c) { return c._date < now; }).sort(function (a, b) { return b._date - a._date; });
    var dialog = h("dialog", { class: "dialog", "aria-labelledby": "tk-title" });
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    function openTicket(c) {
      dialog.innerHTML = "";
      var types = c.price.map(function (p, i) { return { value: String(i), label: priceText(p) }; });
      var counts = [1, 2, 3, 4, 5, 6].map(function (n) { return { value: String(n), label: T.sheets(n) }; });
      var form = buildForm({
        subject: C.site.name + "：" + T.ticketHeading + "（" + c.title + "）",
        receipt: true,
        doneHeading: T.ticketHeading + " — " + T.doneHeading,
        fields: [
          { name: "type", label: T.ticketType, type: "select", required: true, options: types },
          { name: "count", label: T.count, type: "select", required: true, options: counts },
          { name: "name", label: T.name, type: "text", required: true, autocomplete: "name" },
          { name: "email", label: T.email, type: "email", required: true, autocomplete: "email" },
        ],
        summary: function (v) {
          var p = c.price[+v.type];
          return p ? h("p", { class: "cart-total" }, T.total, h("strong", { text: money(p.amount * +v.count) })) : null;
        },
        doneText: x.doneText,
      });
      dialog.appendChild(h("div", { class: "dialog-inner" },
        h("button", { type: "button", class: "dialog-close", "aria-label": T.close, onclick: function () { dialog.close(); } }, "×"),
        h("h2", { class: "dialog-title", id: "tk-title", text: T.ticketHeading + (MODE.demo ? "（" + T.demoTag + "）" : "") }),
        h("p", { class: "muted", text: c.title + " ／ " + T.date(c._date) }),
        form));
      if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    }
    function card(c, isPast) {
      return h("li", { class: "concert" + (isPast ? " is-past" : "") },
        h("div", { class: "concert-media" }, img(c.image, c.alt, c.width, c.height), isPast ? h("span", { class: "ended", text: T.ended }) : null),
        h("div", { class: "concert-body" },
          // 日付は大きく見せる（演奏会の情報でいちばん大事なのは「いつ」）。読み上げ用には完全な日付を入れる
          h("p", { class: "concert-date" },
            h("span", { class: "cd", "aria-hidden": "true" }, h("span", { class: "cd-md", text: (c._date.getMonth() + 1) + "." + c._date.getDate() }), h("span", { class: "cd-dow", text: T.week[c._date.getDay()] })),
            h("time", { class: "cd-full", datetime: c._date.toISOString().slice(0, 10), text: T.date(c._date) }), c.time ? h("span", { class: "cd-time", text: c.time }) : null),
          h("h3", { class: "concert-title", text: c.title }),
          h("dl", { class: "spec" },
            h("dt", { text: T.venue }), h("dd", { text: c.venue }),
            h("dt", { text: T.ticket }), h("dd", { text: c.price.map(priceText).join(" ／ ") })),
          h("details", { class: "concert-detail" }, h("summary", { text: T.program }), paragraphs(c.body), c.program ? h("ul", { class: "program" }, c.program.map(function (p) { return h("li", { text: p }); })) : null),
          !isPast ? button(MODE.demo ? T.apply : T.applyProd, "btn-primary", function () { openTicket(c); }) : null));
    }
    var up = section("upcoming", T.upcoming, h("ul", { class: "concerts" }, upcoming.map(function (c) { return card(c, false); })));
    var pa = past.length ? section("past", T.past, h("ul", { class: "concerts concerts-past" }, past.map(function (c) { return card(c, true); }))) : null;
    return [pageHead("concerts"), up, pa, dialog];
  }

  function contactPage() {
    var x = C.contact;
    var form = buildForm({
      subject: C.site.name + "：" + C.nav.contact,
      fields: [
        { name: "name", label: T.name, type: "text", required: true, autocomplete: "name" },
        { name: "email", label: T.email, type: "email", required: true, autocomplete: "email" },
        { name: "type", label: T.type, type: "select", required: true, options: x.types.map(function (t) { return { value: t, label: t }; }) },
        { name: "message", label: T.message, type: "textarea", required: true },
      ],
      doneText: x.doneText,
    });
    var info = C.site.contact ? h("dl", { class: "contact-info" },
      C.site.contact.hours ? [h("dt", { text: x.labels.hours }), h("dd", { text: C.site.contact.hours })] : null,
      C.site.contact.area ? [h("dt", { text: x.labels.area }), h("dd", { text: C.site.contact.area })] : null) : null;
    return [pageHead("contact"), section("contact-form", x.formHeading, h("div", { class: "contact-grid" }, h("div", null, form), info))];
  }

  // ---------- 組み立て ----------
  var builders = { home: homePage, lessons: lessonsPage, shop: shopPage, concerts: concertsPage, contact: contactPage };
  document.documentElement.lang = lang;
  if (C.theme && C.theme.layout) document.body.classList.add("layout-" + C.theme.layout);
  if (MODE.demo) document.body.classList.add("is-demo");
  // ページ名とサイト名から title を作る（content.js を書き換えるだけで反映される）
  var pm = C.pages && C.pages[page];
  if (pm) {
    document.title = page === "home" ? C.site.name + (pm.title ? "｜" + pm.title : "") : pm.title + "｜" + C.site.name;
    var md = document.querySelector('meta[name="description"]');
    if (md && pm.description) md.setAttribute("content", pm.description);
  }
  root.innerHTML = "";
  append(root, [h("a", { class: "skip-link", href: "#main", text: T.skip }), header(), h("main", { id: "main", tabindex: "-1" }, (builders[page] || homePage)()), footer(), demoBanner(), stickyConsult()]);
  // 固定ボタンは、下部のバナーまたはホームの案内が見えている間は隠す
  var sticky = document.getElementById("demo-sticky");
  if (sticky && "IntersectionObserver" in window) {
    document.body.classList.add("has-sticky");
    var seen = {};
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { seen[e.target.className] = e.isIntersecting; });
      var hide = Object.keys(seen).some(function (k) { return seen[k]; });
      sticky.classList.toggle("is-hidden", hide);
    });
    [].forEach.call(document.querySelectorAll(".demo-banner, .demo-ai"), function (el) { io.observe(el); });
  }
})();
