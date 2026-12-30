/*
 * 5 声楽家 「対訳を読む型」
 * 型：対訳スポットライト（行に触れると、歌詞と訳が一緒に浮かび、ほかの行は静かになる）／縦組みの見出し／索引（言葉で曲をしぼる）
 * 比喩：歌う前、水をひと口飲んで、詩を読み返す時間
 */
(() => {
  const { S, $, $$, br, esc } = T, H = S.hero, P = T.items("poem"), R = T.items("repertoire"), langs = [...new Set(R.map((r) => r.lang).filter(Boolean))];

  T.start(`
  <header class="bar">${T.name()}<nav class="row" aria-label="メニュー">${T.nav(["poem", "repertoire", "events", "lesson", "intro", "cta"])}</nav></header>
  <main id="main">
    <section class="top1"><div class="ph">${T.img(H, { eager: true, mute: true })}</div><h1>${br(H.title)}</h1><div class="tt"><p class="rl">${esc(H.role)}</p><p>${br(H.lead)}</p>${T.sample()}</div></section>

    ${P.length ? `<section id="poem" class="poem"><div class="ph2"><h2>${br(S.poem.heading)}</h2><p>${br(S.poem.lead)}</p>${P.length > 1 ? `<div class="tabs" role="tablist" aria-label="曲を選ぶ">${P.map((p, i) => `<button type="button" role="tab" id="tab${i}" aria-controls="po${i}" aria-selected="${i === 0}" tabindex="${i ? -1 : 0}"><b>${esc(p.title)}</b><i>${esc(p.by)}</i></button>`).join("")}</div>` : ""}</div>
      <div class="pp">${P.map((p, i) => `<article id="po${i}" role="tabpanel" aria-labelledby="tab${i}"${i ? " hidden" : ""}><h3>${esc(p.title)}</h3><p class="po">${esc(p.by)}　${esc(p.poet)}</p><ol>${T.list(p.lines).map(([a, b]) => `<li tabindex="0"><p lang="${esc(p.lang)}" translate="no">${esc(a)}</p><p>${esc(b)}</p></li>`).join("")}</ol>${p.note ? `<p class="no">${br(p.note)}</p>` : ""}</article>`).join("")}</div></section>` : ""}

    ${R.length ? `<section id="repertoire" class="rep"><h2 class="v">${br(S.repertoire.heading)}</h2><div><p>${br(S.repertoire.lead)}</p>${langs.length > 1 ? T.pick("lang", "歌う言葉", ["すべて", ...langs]) : ""}<ul>${R.map((r, i) => `<li data-l="${esc(r.lang)}"><button type="button" data-r="${i}" aria-pressed="false"><i>${esc(r.kind)}</i><b>${esc(r.title)}</b><span>${esc(r.by)}</span></button></li>`).join("")}</ul></div></section>` : ""}

    ${T.has("events") ? `<section id="events" class="events"><h2 class="v">${br(S.events.heading)}</h2><ul>${T.byDate(T.items("events")).map((e) => { const d = T.date(e.date); return `<li><time datetime="${d.iso}">${d.iso ? `<b>${d.m}月${d.d}日</b><span>${d.w}曜　${esc(e.time)}</span>` : esc(e.date)}</time><h3>${br(e.title)}</h3><p>${esc(e.place)}</p><p class="ed">${br(e.body)}</p><p class="ep"><span>${esc(e.price)}</span>${T.cal(e)}</p></li>`; }).join("")}</ul></section>` : ""}

    <div class="two">
      ${T.has("intro") ? `<section id="intro" class="intro">${T.img(S.intro)}<div><h2>${br(S.intro.heading)}</h2>${T.paras(S.intro.body)}</div></section>` : ""}
      ${T.has("lesson") ? `<section id="lesson" class="lesson"><h2>${br(S.lesson.heading)}</h2>${T.paras(S.lesson.body)}<dl>${T.items("lesson").map((x) => `<div><dt>${esc(x.title)}</dt><dd>${br(x.body)}</dd></div>`).join("")}</dl></section>` : ""}
    </div>

    ${T.has("cta") ? `<section id="cta" class="cta"><div><h2>${br(S.cta.heading)}</h2>${S.cta.body ? `<p>${br(S.cta.body)}</p>` : ""}${T.pick("kind", "お願いの種類", S.cta.kinds)}</div>${T.letter("letter", { heading: "お願いの文" })}</section>` : ""}
  </main>
  <footer><p class="fn" lang="en" translate="no" style="${T.fit(S.site.nameSub || S.site.name)}">${esc(S.site.nameSub || S.site.name)}</p><div class="fl">${S.site.footerNote ? `<p>${esc(S.site.footerNote)}</p>` : ""}<p>${T.info()}</p><nav aria-label="SNS">${T.sns()}</nav>${T.sample()}</div></footer>`, () => {
    const tabs = $$('[role="tab"]'), go = (i, f) => { tabs.forEach((t, k) => { t.setAttribute("aria-selected", k === i); t.tabIndex = k === i ? 0 : -1; $(`#po${k}`).hidden = k !== i; }); if (f) tabs[i].focus(); };
    tabs.forEach((t, i) => { t.addEventListener("click", () => go(i)); t.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (d) { e.preventDefault(); go((i + d + tabs.length) % tabs.length, true); } }); });
    // 指で触れた行を浮かび上がらせる（もう一度触れると戻る）
    $$(".pp li").forEach((l) => l.addEventListener("click", () => { const on = l.classList.contains("on"); $$(".pp li.on").forEach((x) => x.classList.remove("on")); l.classList.toggle("on", !on); l.parentNode.classList.toggle("lit", !on); }));
    const write = () => { const k = T.picked("kind"), on = $$("[data-r][aria-pressed=true]").map((b) => R[b.dataset.r]); T.write("letter", [`${S.site.name} さま`, " ", `${k}のお願いでご連絡しました。`, on.length ? `歌っていただきたい曲：\n${on.map((r) => `　${r.by}　${r.title}`).join("\n")}` : T.untie(k) === "レッスン" ? "歌の経験：" : "曲：相談して決めたいです", T.untie(k) === "レッスン" ? "通える曜日と時間：" : "日にちと場所：", "お名前："], k); };
    $$("[data-r]").forEach((b) => b.addEventListener("click", () => { const on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on); write(); T.say(on ? "お願いの文に入れました。" : "お願いの文から外しました。"); }));
    T.onPick((id) => { if (id === "lang") { const v = T.picked("lang"); $$("[data-l]").forEach((l) => (l.hidden = v !== "すべて" && l.dataset.l !== v)); } else write(); });
    write();
  });
})();
