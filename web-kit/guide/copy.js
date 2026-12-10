/*
 * プロンプトの「コピー」ボタン（ガイドの中だけで使う。外部のファイルは読まない）
 * ボタンが動かない環境でも、枠の中の文字は長押し・ドラッグで選んでコピーできる。
 */
(function () {
  "use strict";
  function fallback(text) {
    var ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }
  function done(btn, ok) {
    var label = btn.getAttribute("data-label") || btn.textContent;
    btn.setAttribute("data-label", label);
    btn.textContent = ok ? "コピーしました" : "長押しで選んでコピーしてください";
    setTimeout(function () { btn.textContent = label; }, 2500);
  }
  document.addEventListener("click", function (ev) {
    var btn = ev.target.closest ? ev.target.closest(".copy-btn") : null;
    if (!btn) return;
    var pre = document.getElementById(btn.getAttribute("aria-controls"));
    if (!pre) return;
    var text = pre.textContent;
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(text).then(function () { done(btn, true); }, function () { done(btn, fallback(text)); });
    } else {
      done(btn, fallback(text));
    }
  });
})();
