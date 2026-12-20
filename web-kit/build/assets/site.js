/*
 * ブラウザで動く小さな仕組み（ホームページの中身は HTML に書き出し済み。ここは動きだけ）
 * - スマホのメニューの開閉
 * - 予定の一覧（events）を、開いた日で「これから」と「これまで」に分け直す
 * - 見せ場の部品を、スクロールで静かに出す（動きを減らす設定のときは動かさない）
 * - お問い合わせフォーム・予約フォームの入力チェックと送信
 *     post   … フォームサービスの受付 URL へ送る（content.js の forms.endpoint）
 *     mailto … お客さまのメールアプリを開き、入力内容を本文に入れる（content.js の forms.to）
 *     none   … 送信しない（送信先を決めるまでボタンは押せない）
 * このファイルは content.js を読まない。ふだんの更新では編集しない。
 */
(function () {
  "use strict";
  var lang = document.documentElement.lang === "en" ? "en" : "ja";
  var T = {
    ja: {
      menu: "メニュー", close: "閉じる",
      summary: "入力内容を確認してください。", required: "入力してください。", select: "選択してください。", email: "メールアドレスの形式で入力してください。",
      past: "今日からあとの日付を選んでください。", pair: "日付と時間帯の両方を選んでください。",
      mailtoHeading: "メールアプリで送信してください",
      mailtoBody: function (to) { return "メールアプリが開き、入力内容が本文に入ります。内容を確認して送信してください。開かない場合は " + to + " へ直接お送りください。"; },
      again: "フォームに戻る",
    },
    en: {
      menu: "Menu", close: "Close",
      summary: "Please check the highlighted fields.", required: "This field is required.", select: "Please choose an option.", email: "Please enter a valid email address.",
      past: "Please choose today or a later date.", pair: "Please choose both a date and a time.",
      mailtoHeading: "Please send it from your email app",
      mailtoBody: function (to) { return "Your email app will open with your message filled in. Please check it and press send. If it does not open, email " + to + " directly."; },
      again: "Back to the form",
    },
  }[lang];

  // ---------- メニュー ----------
  var toggle = document.querySelector(".nav-toggle");
  if (toggle) {
    toggle.addEventListener("click", function () {
      var open = toggle.getAttribute("aria-expanded") === "true";
      toggle.setAttribute("aria-expanded", open ? "false" : "true");
      document.body.classList.toggle("nav-open", !open);
      var label = toggle.querySelector(".nav-toggle-label");
      if (label) label.textContent = open ? T.menu : T.close;
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("nav-open")) { toggle.click(); toggle.focus(); }
    });
  }

  // 今日の日付（見ている人の端末の日付）を 2027-03-20 の形で
  function pad(n) { return n < 10 ? "0" + n : String(n); }
  var now = new Date();
  var today = now.getFullYear() + "-" + pad(now.getMonth() + 1) + "-" + pad(now.getDate());

  // ---------- 予定の一覧: 過ぎた予定を「これまで」へ回す（組み立てた日から日がたっても、古い予定が先頭に残らない）----------
  [].forEach.call(document.querySelectorAll("[data-kit-events]"), function (wrap) {
    var coming = wrap.querySelector(".kit-events-coming");
    var pastBox = wrap.querySelector(".kit-events-past");
    var pastList = pastBox ? pastBox.querySelector(".kit-events") : null;
    if (!coming) return;
    [].slice.call(coming.children).forEach(function (li) {
      if (!(li.getAttribute("data-date") < today)) return;
      if (!pastList) { coming.removeChild(li); return; }
      li.classList.add("is-past");
      var ended = li.querySelector(".kit-event-ended");
      if (ended) ended.hidden = false;
      pastList.insertBefore(li, pastList.firstChild);
      pastBox.hidden = false;
    });
    var empty = wrap.querySelector(".kit-events-empty");
    if (empty && !coming.children.length) empty.hidden = false;
  });

  // ---------- スクロールで現れる動き ----------
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var targets = document.querySelectorAll("[data-reveal]");
  if (targets.length && !reduce && "IntersectionObserver" in window) {
    document.documentElement.classList.add("kit-js");
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("is-in"); io.unobserve(en.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    [].forEach.call(targets, function (el) { io.observe(el); });
  }

  // ---------- フォーム ----------
  [].forEach.call(document.querySelectorAll("form[data-kit-form]"), function (form) {
    // JavaScript が動くときは、ブラウザの標準のチェックではなく、下の日本語のチェックを使う
    form.noValidate = true;
    var method = form.getAttribute("data-method");
    var summary = form.querySelector(".form-summary");
    var button = form.querySelector("button[type='submit']");
    // 送信後にブラウザの「戻る」で戻ったとき、押せないままにしない
    window.addEventListener("pageshow", function () { if (method === "post") button.disabled = false; });

    function clear(field) {
      var wrap = field.closest(".field");
      if (!wrap) return;
      wrap.classList.remove("has-error");
      field.removeAttribute("aria-invalid");
      field.removeAttribute("aria-describedby");
      [].forEach.call(wrap.querySelectorAll(".error"), function (old) { old.parentNode.removeChild(old); });
    }
    function mark(field, message) {
      var wrap = field.closest(".field");
      wrap.classList.add("has-error");
      var p = document.createElement("p");
      p.className = "error";
      p.id = field.id + "-err";
      p.textContent = message;
      // 1 つのまとまりに欄が 2 つあるとき（予約の候補の日付と時間帯）は、その欄のすぐ下に出す
      (field.closest(".kit-cand-cell") || wrap).appendChild(p);
      field.setAttribute("aria-invalid", "true");
      field.setAttribute("aria-describedby", p.id);
    }
    // 予約フォームの日付は、今日からあとだけ選べるようにする
    [].forEach.call(form.querySelectorAll("[data-kit-date]"), function (d) { d.min = today; });
    function validate() {
      var first = null;
      var fields = form.querySelectorAll(".field input, .field select, .field textarea");
      // 先に前回の印をすべて消す（1 つのまとまりに欄が 2 つあるとき、あとの欄が先の欄の印を消さないように）
      [].forEach.call(fields, clear);
      [].forEach.call(fields, function (f) {
        var v = (f.value || "").trim();
        var msg = "";
        if (f.required && !v) msg = f.tagName === "SELECT" ? T.select : T.required;
        else if (f.type === "email" && v && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) msg = T.email;
        else if (f.hasAttribute("data-kit-date") && v && v < today) msg = T.past;
        else if (f.hasAttribute("data-kit-date") && !f.required) {
          // 第 2・第 3 希望は任意。日付と時間帯の片方だけが入っているときに知らせる
          var mate = f.closest(".field").querySelector("select");
          if (mate && !!v !== !!mate.value) msg = T.pair;
        }
        if (msg) { mark(f, msg); if (!first) first = f; }
      });
      return first;
    }

    form.addEventListener("submit", function (e) {
      var first = validate();
      if (first) {
        e.preventDefault();
        summary.hidden = false;
        summary.textContent = T.summary;
        first.focus();
        return;
      }
      summary.hidden = true;
      var trap = form.querySelector("[name='_gotcha']");
      if (trap && trap.value) { e.preventDefault(); return; } // 自動送信と見なして送らない
      if (method === "post") {
        // 二重送信を防ぐ。送信そのものはブラウザに任せる（フォームサービスの画面へ移る）
        if (button.disabled) { e.preventDefault(); return; }
        button.disabled = true;
        return;
      }
      e.preventDefault();
      if (method !== "mailto") return;
      var to = String(form.getAttribute("data-to") || "").replace(/[^\w.+@-]/g, "");
      var lines = [];
      [].forEach.call(form.querySelectorAll(".field"), function (wrap) {
        var label = wrap.querySelector(".label");
        var fs = wrap.querySelectorAll("input, select, textarea");
        if (!label || !fs.length) return;
        var name = label.childNodes[0] ? label.childNodes[0].textContent.trim() : fs[0].name;
        var vals = [].map.call(fs, function (f) { return f.value.trim(); }).filter(Boolean);
        if (!vals.length) return; // 書かれていない任意の欄は、本文に入れない
        lines.push(name + "：" + vals.join(" "));
      });
      window.location.href = "mailto:" + to + "?subject=" + encodeURIComponent(form.getAttribute("data-subject") || "") + "&body=" + encodeURIComponent(lines.join("\n"));
      var box = document.createElement("div");
      box.className = "done-box";
      box.setAttribute("role", "status");
      var h = document.createElement("h3");
      h.className = "step-title";
      h.tabIndex = -1;
      h.textContent = T.mailtoHeading;
      box.appendChild(h);
      var done = form.getAttribute("data-done");
      if (done) { var d = document.createElement("p"); d.textContent = done; box.appendChild(d); }
      var p = document.createElement("p");
      p.className = "notice";
      p.textContent = T.mailtoBody(to);
      box.appendChild(p);
      var back = document.createElement("button");
      back.type = "button";
      back.className = "btn btn-ghost";
      back.textContent = T.again;
      back.addEventListener("click", function () { box.parentNode.removeChild(box); form.hidden = false; form.querySelector("input, select, textarea").focus(); });
      box.appendChild(back);
      form.hidden = true;
      form.parentNode.insertBefore(box, form.nextSibling);
      h.focus();
    });
  });
})();
