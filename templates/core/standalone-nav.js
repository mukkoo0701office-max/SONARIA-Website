/*
 * 体験版だけの、下のアドレスバー（2026-12-14 運営者の指示）
 * iPhone でホーム画面に追加した STRAURA から体験版を開くと、単独のアプリとして開くため、戻るボタンもアドレスバーも無くなる。
 * 本サイトの StandaloneNavBar（frontend/src/components/layout/StandaloneNavBar.tsx。2026-12-11 に決めたデザイン）と
 * 同じ見た目・同じ動き（左に丸い「戻る」、右に住所・更新・共有の横長の丸。下へスクロールすると住所だけの小さな丸に縮む）を、
 * テンプレートの外の素の JavaScript で出す。
 * - 出すのは単独表示のときだけ（通常のブラウザでは何も出さない）。撮影用に ?standalone-preview=1 でも出す（体験版だけに入るファイル）
 * - 正式版（お客さまのサイト）には入れない（templates/build.mjs が体験版のときだけ読み込む）
 * - 色は STRAURA のトークン（ネイビー #182B45・カード白・枠 #E5E0D6・補足 #667085）。体験版のテーマの色は使わない
 */
(function () {
  "use strict";
  var MODE = window.SITE_MODE || {};
  if (!MODE.demo) return;

  var PREVIEW_KEY = "straura_demo_standalone_preview";
  var preview = false;
  try {
    if (/[?&]standalone-preview=1(&|$)/.test(location.search)) sessionStorage.setItem(PREVIEW_KEY, "1");
    preview = sessionStorage.getItem(PREVIEW_KEY) === "1";
  } catch (e) {
    preview = /[?&]standalone-preview=1(&|$)/.test(location.search);
  }
  var standalone = preview || (window.matchMedia && window.matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
  if (!standalone) return;

  var lang = document.documentElement.lang === "en" ? "en" : "ja";
  var T = {
    ja: { label: "ページの移動", back: "前のページへ戻る", home: "ホームページ制作のページへ", address: "アドレス・楽譜の検索", placeholder: "楽譜を検索、または URL を入力", share: "共有・ブラウザで開く", copied: "リンクをコピーしました", expand: "アドレスバーを表示", reload: "ページを更新" },
    en: { label: "Page navigation", back: "Go back", home: "Back to website production", address: "Address or score search", placeholder: "Search scores or enter a URL", share: "Share or open in browser", copied: "Link copied", expand: "Show address bar", reload: "Reload page" },
  }[lang];
  var backUrl = (MODE.backUrl && MODE.backUrl[lang]) || "../../" + lang + "/";

  // 同じサイトの中から来たときだけ「戻る」で履歴を戻る。最初のページ（STRAURA から開いた直後など）では販売ページへ移る
  var canGoBack = false;
  try {
    canGoBack = history.length > 1 && !!document.referrer && new URL(document.referrer).origin === location.origin;
  } catch (e) {
    canGoBack = false;
  }

  var KNOWN_TLDS = ["jp", "com", "net", "org", "io", "dev", "app", "co", "info", "me", "tv", "fm", "ai", "uk", "us", "de", "fr", "es", "it", "eu", "at", "ch", "nl", "be", "ca", "au", "kr", "cn", "tw", "edu", "gov", "biz", "page", "site", "online", "music", "art"];
  var HOST_LIKE = /^(localhost|(?:[a-z0-9-]+\.)+([a-z]{2,24}))(:\d{1,5})?([/?#][^\s]*)?$/i;
  // 本サイトの GitHub Pages の確認用は /SONARIA-Website の下。体験版の場所（/<basePath>/template-demo/）から読み取る
  var basePath = location.pathname.split("/template-demo/")[0] || "";

  function safeUrl(s, base) {
    try {
      return base ? new URL(s, base) : new URL(s);
    } catch (e) {
      return null;
    }
  }

  function parseAddress(raw) {
    var input = raw.trim();
    if (!input) return { kind: "none" };
    if (input.charAt(0) === "/" && input.slice(0, 2) !== "//" && !/\s/.test(input)) {
      var p = basePath && (input === basePath || input.indexOf(basePath + "/") === 0) ? input : basePath + input;
      var u = safeUrl(p, location.origin);
      if (u && u.origin === location.origin) return { kind: "internal", href: u.toString() };
    }
    var cand = null;
    if (/^https?:\/\//i.test(input) && !/\s/.test(input)) cand = safeUrl(input);
    else {
      var m = HOST_LIKE.exec(input);
      if (m && (m[1].toLowerCase() === "localhost" || KNOWN_TLDS.indexOf((m[2] || "").toLowerCase()) >= 0)) cand = safeUrl("https://" + input);
    }
    if (cand) {
      if (cand.host === location.host) return { kind: "internal", href: location.protocol + "//" + cand.host + cand.pathname + cand.search + cand.hash };
      return { kind: "external", href: cand.toString() };
    }
    var params = new URLSearchParams({ q: input });
    return { kind: "search", href: location.origin + basePath + "/" + lang + "/scores/?" + params.toString() };
  }

  function compact(href) {
    try {
      var u = new URL(href);
      var p = u.pathname.replace(/index\.html$/, "");
      return (u.host + p).replace(/\/$/, "");
    } catch (e) {
      return href;
    }
  }

  var css = [
    ".sn-spacer{height:calc(5.25rem + env(safe-area-inset-bottom))}",
    ".sn-nav{position:fixed;left:0;right:0;bottom:0;z-index:1000;pointer-events:none;padding:0 max(.75rem,env(safe-area-inset-right)) max(.75rem,env(safe-area-inset-bottom)) max(.75rem,env(safe-area-inset-left));font-family:system-ui,-apple-system,'Noto Sans JP',sans-serif}",
    ".sn-wrap{position:relative;margin:0 auto;width:100%;max-width:37.5rem}",
    ".sn-row{display:flex;align-items:center;gap:.5rem;transform-origin:bottom;transition:opacity .3s cubic-bezier(.32,.72,0,1),transform .3s cubic-bezier(.32,.72,0,1),visibility .3s}",
    ".sn-glass{border:1px solid rgba(229,224,214,.7);background:rgba(255,255,255,.8);box-shadow:0 8px 28px rgba(24,43,69,.16),0 1px 3px rgba(24,43,69,.1);-webkit-backdrop-filter:blur(24px) saturate(1.5);backdrop-filter:blur(24px) saturate(1.5)}",
    ".sn-btn{pointer-events:auto;display:inline-flex;align-items:center;justify-content:center;flex:none;width:44px;height:44px;border:0;border-radius:9999px;background:transparent;color:#182B45;cursor:pointer;padding:0}",
    ".sn-btn:hover{background:#F1F3F5}.sn-btn:focus-visible,.sn-pill:focus-visible,.sn-input:focus-visible{outline:2px solid #182B45;outline-offset:2px}",
    ".sn-btn:disabled{color:#9AA1AB;cursor:not-allowed;background:transparent}",
    ".sn-back{width:48px;height:48px}",
    ".sn-bar{pointer-events:auto;position:relative;display:flex;flex:1;min-width:0;align-items:center;gap:.25rem;height:48px;border-radius:9999px;padding:2px 2px 2px 4px}",
    ".sn-form{flex:1;min-width:0;margin:0}",
    // テンプレートの入力欄の見た目（枠・白地・高さ）を打ち消す
    ".sn-nav .sn-input{box-sizing:border-box;width:100%;height:40px;min-height:0;margin:0;border:0;border-radius:9999px;background:transparent;box-shadow:none;padding:0 .75rem;font-size:16px;color:#182B45;text-align:center;text-overflow:ellipsis;-webkit-appearance:none}",
    ".sn-nav .sn-input:focus{background:rgba(241,243,245,.8);text-align:left}",
    // 体験版のスマホの固定ボタン（このデザインで申し込む）をバーの上へずらす
    "html.sn-on .demo-sticky{bottom:calc(5.25rem + 8px + env(safe-area-inset-bottom,0px))}",
    ".sn-input::placeholder{color:#667085}",
    ".sn-toast{position:absolute;top:-2.75rem;right:.5rem;border-radius:9999px;background:#182B45;color:#fff;padding:.375rem .75rem;font-size:.875rem;box-shadow:0 4px 12px rgba(24,43,69,.2)}",
    ".sn-sr{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}",
    ".sn-pillwrap{position:absolute;left:0;right:0;bottom:0;display:flex;justify-content:center;pointer-events:none}",
    ".sn-pill{pointer-events:auto;position:relative;display:inline-flex;align-items:center;justify-content:center;height:36px;max-width:70%;border-radius:9999px;padding:0 1rem;font-size:.75rem;font-weight:500;color:#182B45;cursor:pointer;transform-origin:bottom;transition:opacity .3s cubic-bezier(.32,.72,0,1),transform .3s cubic-bezier(.32,.72,0,1),visibility .3s}",
    ".sn-pill span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}",
    ".sn-pill::before{content:'';position:absolute;top:-4px;bottom:-4px;left:0;right:0}",
    ".sn-collapsed .sn-row{visibility:hidden;opacity:0;transform:translateY(.5rem) scale(.5,.7)}",
    ".sn-nav:not(.sn-collapsed) .sn-pill{visibility:hidden;opacity:0;transform:translateY(-.25rem) scale(1.8,1.3)}",
    "@media (prefers-reduced-motion:reduce){.sn-row,.sn-pill{transition:none}}",
  ].join("");

  function focusVisible(el) {
    try {
      return el.matches(":focus-visible");
    } catch (e) {
      return true;
    }
  }

  function svg(paths, size) {
    return '<svg aria-hidden="true" viewBox="0 0 24 24" width="' + size + '" height="' + size + '" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + paths + "</svg>";
  }

  function mount() {
    document.documentElement.classList.add("sn-on");
    var style = document.createElement("style");
    style.textContent = css;
    document.head.appendChild(style);

    var spacer = document.createElement("div");
    spacer.className = "sn-spacer";
    spacer.setAttribute("aria-hidden", "true");

    var nav = document.createElement("nav");
    nav.className = "sn-nav";
    nav.setAttribute("aria-label", T.label);
    var backLabel = canGoBack ? T.back : T.home;
    nav.innerHTML =
      '<div class="sn-wrap">' +
      '<div class="sn-row">' +
      '<button type="button" class="sn-btn sn-back sn-glass" data-sn="back" aria-label="' + backLabel + '" title="' + backLabel + '">' + svg('<path stroke-width="2.2" d="M14.5 5.5L8 12l6.5 6.5"/>', 24) + "</button>" +
      '<div class="sn-bar sn-glass">' +
      '<form class="sn-form" role="search"><label for="sn-address" class="sn-sr">' + T.address + "</label>" +
      '<input id="sn-address" class="sn-input" type="text" enterkeyhint="go" autocapitalize="off" autocorrect="off" autocomplete="off" spellcheck="false" placeholder="' + T.placeholder + '"></form>' +
      '<button type="button" class="sn-btn" data-sn="reload" aria-label="' + T.reload + '" title="' + T.reload + '">' + svg('<path d="M19.5 12a7.5 7.5 0 1 1-2.2-5.3"/><path d="M19.5 4.5v4h-4"/>', 20) + "</button>" +
      '<button type="button" class="sn-btn" data-sn="share" aria-label="' + T.share + '" title="' + T.share + '">' + svg('<circle cx="18" cy="5.5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="18.5" r="2.5"/><path d="M8.2 10.8l7.6-4.1M8.2 13.2l7.6 4.1"/>', 20) + "</button>" +
      '<p class="sn-toast sn-sr" aria-live="polite"></p>' +
      "</div></div>" +
      '<div class="sn-pillwrap"><button type="button" class="sn-pill sn-glass" data-sn="expand" aria-label="' + T.expand + '" title="' + T.expand + '" aria-hidden="true" tabindex="-1"><span aria-hidden="true"></span></button></div>' +
      "</div>";

    document.body.appendChild(spacer);
    document.body.appendChild(nav);

    var row = nav.querySelector(".sn-row");
    var input = nav.querySelector(".sn-input");
    var pill = nav.querySelector(".sn-pill");
    var toast = nav.querySelector(".sn-toast");
    var address = compact(location.href);
    input.value = address;
    pill.querySelector("span").textContent = address;
    var editing = false;

    function setCollapsed(c) {
      nav.classList.toggle("sn-collapsed", c);
      // 隠れている側は読み上げ・Tab の対象から外す
      if (c) {
        row.setAttribute("aria-hidden", "true");
        row.setAttribute("inert", "");
        pill.removeAttribute("aria-hidden");
        pill.removeAttribute("tabindex");
      } else {
        row.removeAttribute("aria-hidden");
        row.removeAttribute("inert");
        pill.setAttribute("aria-hidden", "true");
        pill.setAttribute("tabindex", "-1");
      }
    }

    nav.addEventListener("click", function (e) {
      var b = e.target.closest("[data-sn]");
      if (!b) return;
      var k = b.getAttribute("data-sn");
      if (k === "back") {
        if (canGoBack) history.back();
        else location.assign(backUrl);
      } else if (k === "reload") {
        location.reload();
      } else if (k === "share") {
        share();
      } else if (k === "expand") {
        // キーボードで丸を押したときはアドレス欄へ、指で押したときは「戻る」へフォーカスを移す（本サイトと同じ）
        var keyboard = document.activeElement === pill && focusVisible(pill);
        setCollapsed(false);
        if (keyboard) input.focus({ preventScroll: true });
        else {
          var first = row.querySelector("button:not(:disabled)");
          if (first) first.focus({ preventScroll: true });
        }
      }
    });

    input.addEventListener("focus", function () {
      editing = true;
      setCollapsed(false);
      input.value = location.href;
      requestAnimationFrame(function () {
        input.setSelectionRange(0, input.value.length);
      });
    });
    input.addEventListener("blur", function () {
      editing = false;
      input.value = address;
    });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Escape") input.blur();
    });
    nav.querySelector(".sn-form").addEventListener("submit", function (e) {
      e.preventDefault();
      var v = input.value.trim();
      input.blur();
      if (!v) return;
      // 行き先の決め方は本サイトの parseAddressInput（frontend/src/lib/standaloneNav.ts）と同じ:
      // 「/」で始まるパスはサイト内、http(s) の URL とよく使う末尾のドメインは開く（ほかのサイトは別の窓）、それ以外は楽譜検索。
      // 末尾を絞るのは「Op.64」「K.525」などの作品番号を URL と取り違えないため
      var target = parseAddress(v);
      if (target.kind === "internal") location.assign(target.href);
      else if (target.kind === "external") window.open(target.href, "_blank", "noopener,noreferrer");
      else if (target.kind === "search") location.assign(target.href);
    });

    function share() {
      var u = new URL(location.href);
      u.hash = "";
      u.searchParams.delete("standalone-preview");
      var url = u.toString();
      if (typeof navigator.share === "function") {
        navigator.share({ url: url, title: document.title }).catch(function () {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(function () {
          toast.textContent = T.copied;
          toast.classList.remove("sn-sr");
          setTimeout(function () {
            toast.textContent = "";
            toast.classList.add("sn-sr");
          }, 2000);
        }, function () {
          window.prompt(T.share, url);
        });
      } else {
        window.prompt(T.share, url);
      }
    }

    // 下へスクロールすると縮め、上へ戻す・ページの最後まで来ると広げる（入力中は縮めない）
    var lastY = window.scrollY;
    var acc = 0;
    var frame = 0;
    window.addEventListener(
      "scroll",
      function () {
        if (frame) return;
        frame = requestAnimationFrame(function () {
          frame = 0;
          var y = window.scrollY;
          var atBottom = y + window.innerHeight >= document.documentElement.scrollHeight - 4;
          var d = y - lastY;
          lastY = y;
          var a = document.activeElement;
          if (editing || (a && row.contains(a) && focusVisible(a))) return;
          if (atBottom || y < 24) {
            acc = 0;
            setCollapsed(false);
            return;
          }
          acc = (d > 0) === (acc > 0) ? acc + d : d;
          if (acc > 24) setCollapsed(true);
          else if (acc < -24) setCollapsed(false);
        });
      },
      { passive: true }
    );
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();
