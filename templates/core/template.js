/*
 * SONARIA ホームページテンプレート 共通エンジン（ビルド不要・依存ライブラリなし）
 *
 * - 内容はすべて content.js（window.SITE_CONTENT）、配色は assets/theme.css に置く。
 *   このファイルは「表示のしくみ」なので、ふだんの更新では編集しない。
 * - 表示モードは mode.js（window.SITE_MODE）で切り替える。
 *     demo: true  … SONARIA の体験版。フォームは送信せず、販売ページへ戻るバナーを出す
 *     demo: false … 正式版。バナーは出さない。フォームの送信先が未設定のあいだは送信できない
 *   バナーの表示は CSS で隠すのではなく、このモードで「作るかどうか」を決めている。
 * - 入力された個人情報は、どのモードでも外部へ送らない（送信先の接続は正式版の設定で行う）。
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
      errSummary: "入力内容を確認してください。", errRequired: "入力してください。", errSelect: "選択してください。", errEmail: "メールアドレスの形式で入力してください。", errDate: "カレンダーから希望日を選んでください。",
      confirmHeading: "入力内容の確認", doneHeading: "送信が完了しました（デモ）",
      demoDone: "これは体験版のため、実際には送信・登録されていません。入力された内容はどこにも保存されません。",
      notConfigured: "このフォームの送信先はまだ設定されていません。設定方法は DEPLOY.md をご覧ください。",
      again: "最初からやり直す",
      name: "お名前", email: "メールアドレス", notes: "備考", message: "お問い合わせ内容", type: "お問い合わせの種類",
      course: "コース", dateLabel: "希望日", time: "希望の時間帯", choose: "選択してください",
      prevMonth: "前の月", nextMonth: "次の月", selectedDate: "選択中の日付", noDate: "未選択", closed: "休み",
      week: ["日", "月", "火", "水", "木", "金", "土"],
      yen: function (n) { return n.toLocaleString("ja-JP") + "円"; },
      date: function (d) { return d.getFullYear() + "年" + (d.getMonth() + 1) + "月" + d.getDate() + "日（" + STR.ja.week[d.getDay()] + "）"; },
      month: function (d) { return d.getFullYear() + "年" + (d.getMonth() + 1) + "月"; },
      addToCart: "カートに入れる", details: "詳しく見る", cart: "カート", cartEmpty: "カートは空です。", qty: "数量", remove: "削除", total: "合計", increase: "1つ増やす", decrease: "1つ減らす",
      checkout: "購入手続きへ進む（デモ）", orderHeading: "ご注文内容（デモ）", orderEnd: "体験版はここまでです。実際の購入・決済は行われません。カード番号などのお支払い情報も入力しません。", clearCart: "カートを空にする", added: "カートに追加しました",
      upcoming: "開催予定の公演", past: "終了した公演", ended: "終了", venue: "会場", ticket: "チケット", program: "プログラム", apply: "チケットを申し込む（デモ）", ticketType: "券種", count: "枚数", sheets: function (n) { return n + "枚"; }, ticketHeading: "チケットの申し込み（デモ）",
      demoBannerTitle: "このホームページは SONARIA の体験版です",
      demoBannerBody: "このデザインを使って、あなたのホームページを始めませんか？ 掲載している人物・教室・公演・商品はすべて架空です。",
      demoBannerButton: "テンプレート販売ページへ戻る",
      demoTag: "体験版", free: "無料",
    },
    en: {
      menu: "Menu", close: "Close", skip: "Skip to content",
      required: "Required", optional: "Optional",
      confirm: "Review", back: "Edit", send: "Send", sendDemo: "Send (demo)",
      errSummary: "Please check the highlighted fields.", errRequired: "This field is required.", errSelect: "Please choose an option.", errEmail: "Please enter a valid email address.", errDate: "Please pick a date on the calendar.",
      confirmHeading: "Review your details", doneHeading: "Sent (demo)",
      demoDone: "This is a demo, so nothing was actually sent or booked. What you entered is not stored anywhere.",
      notConfigured: "This form has not been connected yet. See DEPLOY.md to set it up.",
      again: "Start over",
      name: "Name", email: "Email", notes: "Notes", message: "Message", type: "Topic",
      course: "Course", dateLabel: "Preferred date", time: "Preferred time", choose: "Please choose",
      prevMonth: "Previous month", nextMonth: "Next month", selectedDate: "Selected date", noDate: "None", closed: "Closed",
      week: ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
      yen: function (n) { return "¥" + n.toLocaleString("en-US"); },
      date: function (d) { return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long", year: "numeric" }); },
      month: function (d) { return d.toLocaleDateString("en-GB", { month: "long", year: "numeric" }); },
      addToCart: "Add to cart", details: "Details", cart: "Cart", cartEmpty: "Your cart is empty.", qty: "Qty", remove: "Remove", total: "Total", increase: "Increase", decrease: "Decrease",
      checkout: "Checkout (demo)", orderHeading: "Your order (demo)", orderEnd: "The demo ends here. No purchase or payment takes place, and no card details are requested.", clearCart: "Empty cart", added: "Added to cart",
      upcoming: "Upcoming concerts", past: "Past concerts", ended: "Ended", venue: "Venue", ticket: "Tickets", program: "Programme", apply: "Request tickets (demo)", ticketType: "Ticket type", count: "Number of tickets", sheets: function (n) { return n + (n === 1 ? " ticket" : " tickets"); }, ticketHeading: "Ticket request (demo)",
      demoBannerTitle: "This website is a SONARIA template demo",
      demoBannerBody: "Start your own website with this design. All people, studios, concerts and products shown here are fictional.",
      demoBannerButton: "Back to the template page",
      demoTag: "Demo", free: "Free",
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

  // ---------- フォーム（必須チェック・確認画面・完了画面）----------
  /*
   * fields: [{ name, label, type: text|email|textarea|select|radio|custom, required, options, render }]
   * custom は render(api) で独自の入力部品（カレンダーなど）を作る。api.set(値) で値を入れる
   */
  function buildForm(opts) {
    var wrap = h("div", { class: "form-flow" });
    var values = {};
    var errors = {};
    var live = h("div", { class: "sr-only", "aria-live": "polite" });
    var formsReady = MODE.demo; // 正式版では送信先の設定が済むまで送信できない
    // TODO: 正式版の送信先（フォームサービス等）への接続は「導入支援・正式版の設定」で行う（DEPLOY.md）

    function showForm() {
      wrap.innerHTML = "";
      var form = h("form", { class: "form", novalidate: true });
      var summary = h("div", { class: "form-summary", role: "alert", tabindex: "-1", hidden: true });
      form.appendChild(summary);
      opts.fields.forEach(function (f) {
        var fid = id("f");
        var eid = fid + "-err";
        var hasErr = !!errors[f.name];
        var label = h(f.type === "radio" || f.type === "custom" ? "p" : "label", { class: "label", for: f.type === "radio" || f.type === "custom" ? null : fid, id: fid + "-label" },
          f.label, " ", h("span", { class: f.required ? "badge-req" : "badge-opt", text: f.required ? T.required : T.optional }));
        var control;
        var common = { id: fid, name: f.name, "aria-invalid": hasErr ? "true" : null, "aria-describedby": hasErr ? eid : null, required: f.required || null };
        if (f.type === "textarea") {
          control = h("textarea", Object.assign({ rows: 5 }, common));
          control.value = values[f.name] || "";
        } else if (f.type === "select") {
          control = h("select", common, h("option", { value: "", text: T.choose }), f.options.map(function (o) { return h("option", { value: o.value, text: o.label }); }));
          control.value = values[f.name] || "";
        } else if (f.type === "radio") {
          control = h("div", { class: "radio-group", role: "radiogroup", "aria-labelledby": fid + "-label", "aria-describedby": hasErr ? eid : null },
            f.options.map(function (o, i) {
              var rid = fid + "-" + i;
              var input = h("input", { type: "radio", id: rid, name: f.name, value: o.value });
              if (values[f.name] === o.value) input.checked = true;
              return h("label", { class: "radio", for: rid }, input, h("span", { text: o.label }));
            }));
        } else if (f.type === "custom") {
          control = f.render({ value: values[f.name], set: function (v) { values[f.name] = v; }, labelId: fid + "-label", errorId: hasErr ? eid : null });
        } else {
          control = h("input", Object.assign({ type: f.type || "text", autocomplete: f.autocomplete || null }, common));
          control.value = values[f.name] || "";
        }
        var field = h("div", { class: "field" + (hasErr ? " has-error" : "") }, label, control, hasErr ? h("p", { class: "error", id: eid, text: errors[f.name] }) : null);
        form.appendChild(field);
      });
      if (!formsReady) form.appendChild(h("p", { class: "notice", text: T.notConfigured }));
      form.appendChild(h("div", { class: "actions" }, button(T.confirm, "btn-primary", null, "submit")));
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
    }

    function collect(form) {
      opts.fields.forEach(function (f) {
        if (f.type === "custom") return;
        if (f.type === "radio") { var c = form.querySelector("input[name='" + f.name + "']:checked"); values[f.name] = c ? c.value : ""; }
        else { var el = form.querySelector("[name='" + f.name + "']"); values[f.name] = el ? el.value.trim() : ""; }
      });
    }

    function validate() {
      errors = {};
      opts.fields.forEach(function (f) {
        var v = values[f.name];
        if (f.required && (v === undefined || v === null || v === "")) errors[f.name] = f.type === "custom" ? (f.requiredMessage || T.errSelect) : f.type === "select" || f.type === "radio" ? T.errSelect : T.errRequired;
        else if (f.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) errors[f.name] = T.errEmail;
      });
      return Object.keys(errors).length === 0;
    }

    function display(f) {
      var v = values[f.name];
      if (f.format) return f.format(v, values);
      if (f.options) { for (var i = 0; i < f.options.length; i++) if (f.options[i].value === v) return f.options[i].label; }
      return v || "—";
    }

    function showConfirm() {
      wrap.innerHTML = "";
      var heading = h("h3", { class: "step-title", tabindex: "-1", text: T.confirmHeading });
      var dl = h("dl", { class: "confirm" }, opts.fields.map(function (f) { return [h("dt", { text: f.label }), h("dd", { text: display(f) })]; }));
      var extra = opts.summary ? opts.summary(values) : null;
      var sendBtn = button(MODE.demo ? T.sendDemo : T.send, "btn-primary", function () { if (formsReady) showDone(); });
      if (!formsReady) sendBtn.disabled = true;
      wrap.appendChild(h("div", { class: "confirm-box" }, heading, dl, extra, !formsReady ? h("p", { class: "notice", text: T.notConfigured }) : null,
        h("div", { class: "actions" }, button(T.back, "btn-ghost", showForm), sendBtn)));
      heading.focus();
    }

    function showDone() {
      // 体験版: どこにも送らない。入力内容はこの画面を離れると消える
      wrap.innerHTML = "";
      var heading = h("h3", { class: "step-title", tabindex: "-1", text: opts.doneHeading || T.doneHeading });
      wrap.appendChild(h("div", { class: "done-box", role: "status" }, heading, h("p", { text: opts.doneText || "" }), h("p", { class: "notice", text: T.demoDone }),
        button(T.again, "btn-ghost", function () { values = {}; errors = {}; showForm(); if (opts.onReset) opts.onReset(); })));
      live.textContent = T.doneHeading;
      heading.focus();
    }

    showForm();
    return h("div", null, wrap, live);
  }

  // ---------- カレンダー（予約の希望日）----------
  function calendar(api, cfg) {
    var start = today(); start.setDate(start.getDate() + 1);
    var end = today(); end.setDate(end.getDate() + (cfg.daysAhead || 45));
    var closed = cfg.closedWeekdays || [];
    var selected = api.value ? new Date(api.value) : null;
    var view = new Date((selected || start).getFullYear(), (selected || start).getMonth(), 1);
    var box = h("div", { class: "calendar", role: "group", "aria-labelledby": api.labelId, "aria-describedby": api.errorId });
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
          var off = date < start || date > end || closed.indexOf(date.getDay()) >= 0;
          var isSel = sameDay(date, selected);
          grid.appendChild(h("button", {
            type: "button", class: "cal-day" + (isSel ? " is-selected" : "") + (closed.indexOf(date.getDay()) >= 0 ? " is-closed" : ""),
            disabled: off || null, "aria-pressed": isSel ? "true" : "false",
            "aria-label": T.date(date) + (closed.indexOf(date.getDay()) >= 0 ? "（" + T.closed + "）" : ""),
            onclick: function () { selected = date; api.set(date.toISOString()); render(); var b = box.querySelector(".is-selected"); if (b) b.focus(); },
          }, String(date.getDate())));
        })(new Date(view.getFullYear(), view.getMonth(), d));
      }
      box.appendChild(head);
      box.appendChild(grid);
      box.appendChild(h("p", { class: "cal-selected" }, T.selectedDate + "：", h("strong", { text: selected ? T.date(selected) : T.noDate })));
    }
    render();
    return box;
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
        h("div", null, h("p", { class: "footer-name", text: C.site.name }), C.site.footerNote ? h("p", { class: "footer-note", text: C.site.footerNote }) : null),
        h("ul", { class: "footer-nav" }, pages.map(function (p) { return h("li", null, h("a", { href: p.file, text: C.nav[p.id] })); })),
        (C.site.sns || []).length ? h("ul", { class: "footer-sns" }, C.site.sns.map(function (s) { return h("li", null, h("a", { href: s.url, rel: "noopener", text: s.label })); })) : null,
        h("p", { class: "copyright", text: "© " + new Date().getFullYear() + " " + C.site.name })));
  }

  // 体験版だけで作るバナー。正式版（demo: false）では要素そのものを作らない
  function demoBanner() {
    if (!MODE.demo) return null;
    var back = (MODE.backUrl && (MODE.backUrl[lang] || MODE.backUrl.ja)) || "#";
    return h("aside", { class: "demo-banner", "aria-label": T.demoBannerTitle },
      h("div", { class: "wrap demo-banner-inner" },
        h("div", null, h("p", { class: "demo-banner-title", text: T.demoBannerTitle }), h("p", { class: "demo-banner-body", text: T.demoBannerBody })),
        h("a", { class: "demo-banner-btn", href: back, text: T.demoBannerButton })));
  }

  function pageHead(p) {
    var x = C[p] && C[p].intro;
    if (!x) return null;
    return h("div", { class: "page-head" + (x.image ? " has-image" : "") },
      x.image ? h("div", { class: "page-head-media" }, img(x.image, x.alt, x.width, x.height, true)) : null,
      h("div", { class: "wrap page-head-text" }, h("p", { class: "eyebrow", text: C.nav[p] }), h("h1", { class: "page-title", text: x.heading }), paragraphs(x.body)));
  }

  // ---------- 各ページ ----------
  function homePage() {
    var x = C.home;
    var hero = h("section", { class: "hero", "aria-labelledby": "hero-title" },
      h("div", { class: "hero-media" }, img(x.hero.image, x.hero.alt, x.hero.width, x.hero.height, true)),
      h("div", { class: "hero-text" },
        x.hero.eyebrow ? h("p", { class: "eyebrow", text: x.hero.eyebrow }) : null,
        h("h1", { class: "hero-title", id: "hero-title", text: x.hero.title }),
        x.hero.lead ? h("p", { class: "hero-lead", text: x.hero.lead }) : null,
        h("div", { class: "hero-actions" }, linkButton(x.hero.primary.label, fileOf(x.hero.primary.page), "btn-primary"), x.hero.secondary ? linkButton(x.hero.secondary.label, fileOf(x.hero.secondary.page), "btn-ghost") : null)));
    var about = section("about", x.about.heading, h("div", { class: "about-grid" },
      h("div", { class: "about-media" }, img(x.about.image, x.about.alt, x.about.width, x.about.height)),
      h("div", { class: "about-text" }, paragraphs(x.about.body), x.about.signature ? h("p", { class: "signature", text: x.about.signature }) : null)));
    var acts = section("activities", x.activities.heading, h("ul", { class: "cards cards-3" }, x.activities.items.map(function (a) {
      return h("li", { class: "card" }, h("h3", { class: "card-title", text: a.title }), h("p", { text: a.body }));
    })));
    var links = section("links", x.links.heading, h("ul", { class: "link-cards" }, x.links.items.map(function (l) {
      return h("li", null, h("a", { class: "link-card", href: fileOf(l.page) }, h("span", { class: "link-card-title", text: l.title }), h("span", { class: "link-card-body", text: l.body }), h("span", { class: "link-card-arrow", "aria-hidden": "true", text: "→" })));
    })));
    return [hero, about, acts, links];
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
      fields: [
        { name: "course", label: T.course, type: "select", required: true, options: courseOpts },
        { name: "date", label: T.dateLabel, type: "custom", required: true, requiredMessage: T.errDate, render: function (api) { return calendar(api, b); }, format: function (v) { return v ? T.date(new Date(v)) : "—"; } },
        { name: "time", label: T.time, type: "radio", required: true, options: b.slots.map(function (s) { return { value: s, label: s }; }) },
        { name: "name", label: T.name, type: "text", required: true, autocomplete: "name" },
        { name: "email", label: T.email, type: "email", required: true, autocomplete: "email" },
        { name: "notes", label: T.notes, type: "textarea", required: false },
      ],
      doneText: b.doneText,
    });
    var booking = section("booking", b.heading, [b.lead ? h("p", { class: "lead", text: b.lead }) : null, form], "booking");
    return [pageHead("lessons"), courses, fees, hours, targets, trial, booking];
  }

  function shopPage() {
    var x = C.shop;
    var cart = store.get("cart:" + C.site.name) || {};
    var live = h("div", { class: "sr-only", "aria-live": "polite" });
    var cartBox = h("div", { class: "cart", id: "cart" });
    function product(idv) { for (var i = 0; i < x.products.length; i++) if (x.products[i].id === idv) return x.products[i]; return null; }
    function save() { store.set("cart:" + C.site.name, cart); renderCart(); }
    function add(p) { cart[p.id] = (cart[p.id] || 0) + 1; save(); live.textContent = T.added + "：" + p.name; }
    function cover(p) {
      return h("div", { class: "cover tone-" + (p.cover && p.cover.tone || "a"), "aria-hidden": "true" },
        h("span", { class: "cover-cat", text: p.category }), h("span", { class: "cover-name", text: p.cover && p.cover.label || p.name }));
    }
    function renderCart() {
      cartBox.innerHTML = "";
      var ids = Object.keys(cart).filter(function (k) { return cart[k] > 0 && product(k); });
      var total = 0;
      cartBox.appendChild(h("h2", { class: "cart-title", id: "cart-title" }, T.cart, " ", h("span", { class: "cart-count", text: "(" + ids.reduce(function (s, k) { return s + cart[k]; }, 0) + ")" })));
      if (!ids.length) { cartBox.appendChild(h("p", { class: "muted", text: T.cartEmpty })); return; }
      cartBox.appendChild(h("ul", { class: "cart-list" }, ids.map(function (k) {
        var p = product(k);
        var line = p.price * cart[k];
        total += line;
        return h("li", { class: "cart-item" },
          h("p", { class: "cart-name", text: p.name }),
          h("div", { class: "qty", role: "group", "aria-label": T.qty + "：" + p.name },
            h("button", { type: "button", class: "qty-btn", "aria-label": T.decrease, onclick: function () { cart[k] = Math.max(0, cart[k] - 1); if (!cart[k]) delete cart[k]; save(); } }, "−"),
            h("span", { class: "qty-num", "aria-live": "polite", text: String(cart[k]) }),
            h("button", { type: "button", class: "qty-btn", "aria-label": T.increase, onclick: function () { cart[k] = Math.min(99, cart[k] + 1); save(); } }, "+")),
          h("p", { class: "cart-line", text: T.yen(line) }),
          h("button", { type: "button", class: "link-btn", onclick: function () { delete cart[k]; save(); }, text: T.remove }));
      })));
      cartBox.appendChild(h("p", { class: "cart-total" }, T.total, h("strong", { text: T.yen(total) })));
      cartBox.appendChild(button(T.checkout, "btn-primary btn-block", function () { checkout(ids, total); }));
    }
    function checkout(ids, total) {
      // 体験版: 決済画面は作らない。カード番号などの入力欄も置かない
      cartBox.innerHTML = "";
      var heading = h("h2", { class: "cart-title", tabindex: "-1", text: T.orderHeading });
      cartBox.appendChild(heading);
      cartBox.appendChild(h("ul", { class: "order-list" }, ids.map(function (k) { var p = product(k); return h("li", null, h("span", { text: p.name + " × " + cart[k] }), h("span", { text: T.yen(p.price * cart[k]) })); })));
      cartBox.appendChild(h("p", { class: "cart-total" }, T.total, h("strong", { text: T.yen(total) })));
      cartBox.appendChild(h("p", { class: "notice", role: "status", text: T.orderEnd }));
      cartBox.appendChild(button(T.clearCart, "btn-ghost btn-block", function () { cart = {}; save(); }));
      heading.focus();
    }
    var dialog = h("dialog", { class: "dialog", "aria-labelledby": "dlg-title" });
    function openDetail(p) {
      dialog.innerHTML = "";
      dialog.appendChild(h("div", { class: "dialog-inner" },
        h("button", { type: "button", class: "dialog-close", "aria-label": T.close, onclick: function () { dialog.close(); } }, "×"),
        cover(p),
        h("h2", { class: "dialog-title", id: "dlg-title", text: p.name }),
        h("p", { class: "price-lg", text: T.yen(p.price) }),
        paragraphs(p.detail || p.body),
        button(T.addToCart, "btn-primary btn-block", function () { add(p); dialog.close(); })));
      if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    }
    dialog.addEventListener("click", function (e) { if (e.target === dialog) dialog.close(); });
    var grid = h("ul", { class: "products" }, x.products.map(function (p) {
      return h("li", { class: "product" }, cover(p),
        h("div", { class: "product-body" },
          h("p", { class: "product-cat", text: p.category }),
          h("h3", { class: "product-name", text: p.name }),
          h("p", { class: "product-desc", text: p.body }),
          h("p", { class: "price", text: T.yen(p.price) }),
          h("div", { class: "product-actions" }, button(T.addToCart, "btn-primary", function () { add(p); }), button(T.details, "btn-ghost", function () { openDetail(p); }))));
    }));
    renderCart();
    var layout = h("section", { class: "section shop", "aria-label": C.nav.shop }, h("div", { class: "wrap shop-grid" }, grid, h("aside", { class: "cart-wrap", "aria-labelledby": "cart-title" }, cartBox)));
    return [pageHead("shop"), layout, dialog, live];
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
        h("h2", { class: "dialog-title", id: "tk-title", text: T.ticketHeading }),
        h("p", { class: "muted", text: c.title + " ／ " + T.date(c._date) }),
        form));
      if (dialog.showModal) dialog.showModal(); else dialog.setAttribute("open", "");
    }
    function card(c, isPast) {
      return h("li", { class: "concert" + (isPast ? " is-past" : "") },
        h("div", { class: "concert-media" }, img(c.image, c.alt, c.width, c.height), isPast ? h("span", { class: "ended", text: T.ended }) : null),
        h("div", { class: "concert-body" },
          h("p", { class: "concert-date" }, h("time", { datetime: c._date.toISOString().slice(0, 10), text: T.date(c._date) }), c.time ? " " + c.time : ""),
          h("h3", { class: "concert-title", text: c.title }),
          h("dl", { class: "spec" },
            h("dt", { text: T.venue }), h("dd", { text: c.venue }),
            h("dt", { text: T.ticket }), h("dd", { text: c.price.map(priceText).join(" ／ ") })),
          h("details", { class: "concert-detail" }, h("summary", { text: T.program }), paragraphs(c.body), c.program ? h("ul", { class: "program" }, c.program.map(function (p) { return h("li", { text: p }); })) : null),
          !isPast ? button(T.apply, "btn-primary", function () { openTicket(c); }) : null));
    }
    var up = section("upcoming", T.upcoming, h("ul", { class: "concerts" }, upcoming.map(function (c) { return card(c, false); })));
    var pa = past.length ? section("past", T.past, h("ul", { class: "concerts concerts-past" }, past.map(function (c) { return card(c, true); }))) : null;
    return [pageHead("concerts"), up, pa, dialog];
  }

  function contactPage() {
    var x = C.contact;
    var form = buildForm({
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
  append(root, [h("a", { class: "skip-link", href: "#main", text: T.skip }), header(), h("main", { id: "main", tabindex: "-1" }, (builders[page] || homePage)()), footer(), demoBanner()]);
})();
