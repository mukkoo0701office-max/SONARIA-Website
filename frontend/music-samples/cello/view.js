/*
 * 3 チェロ奏者・講師 「昼と夜の二面型」
 * 型：二面切り替え（「弾く／教える」を押すと、色・写真・中身が入れ替わる）／ワイプ（境目の線が左右に走って面が替わる、520ms）
 * 比喩：同じ部屋の、夜と昼
 */
(() => {
  const { S, $, $$, br, esc } = T, C = S.design.colors, P = S.play, E = S.teach;
  const both = P && E, ev = T.byDate(T.items("events"));
  const day = (e) => { const d = T.date(e.date); return d.iso ? `<time datetime="${d.iso}"><b>${d.m}<i>月</i>${d.d}<i>日</i></b><span>${d.w}曜　${esc(e.time)}</span></time>` : `<time><span>${esc(e.date)}</span></time>`; };
  const face = (o, k, first) => o ? `<div class="face ${k}"${first ? "" : " inert"}>${T.img(o, { eager: true, mute: true })}<div class="fx"><${first ? "h1" : "h2"}>${br(o.title)}</${first ? "h1" : "h2"}><p>${br(o.lead)}</p></div></div>` : "";

  T.start(`
  <header class="bar">${T.name()}${both ? `<div class="sw" role="group" aria-label="表示する面"><button type="button" data-f="play" aria-pressed="true">${esc(P.label)}</button><button type="button" data-f="teach" aria-pressed="false">${esc(E.label)}</button></div>` : ""}<nav class="row np" aria-label="メニュー（演奏）">${T.nav(["events", "works", "intro", "cta"])}</nav><nav class="row nt" aria-label="メニュー（レッスン）">${T.nav(["services", "faq", "intro", "cta"])}</nav></header>
  <main id="main">
    <section class="top1" aria-label="${esc(S.site.name)}">${face(P, "play", true)}${face(E, "teach", !P)}
      ${both ? `<button type="button" class="flip" data-flip><span></span></button>` : ""}${T.sample()}</section>

    <div class="side" data-side="play">
      ${T.has("events") ? `<section id="events" class="events"><h2>${br(S.events.heading)}</h2><ul>${ev.map((e) => `<li>${day(e)}<div class="eb"><h3>${br(e.title)}</h3><p>${esc(e.place)}</p><p class="ed">${br(e.body)}</p></div><div class="ea"><p>${esc(e.price)}</p>${T.cal(e)}</div></li>`).join("")}</ul></section>` : ""}
      ${T.has("works") ? `<section id="works" class="works"><h2>${br(S.works.heading)}</h2><ul>${T.items("works").map((w) => `<li>${T.open({ ...w, meta: `${w.by}　${w.length}` }, `<b>${esc(w.title)}</b><span>${esc(w.by)}</span><em>${esc(w.length)}</em>`)}</li>`).join("")}</ul></section>` : ""}
    </div>
    <div class="side" data-side="teach">
      ${T.has("services") ? `<section id="services" class="serv"><h2>${br(S.services.heading)}</h2><div class="cs">${T.items("services").map((s) => `<article><h3>${br(s.title)}</h3><p class="wh">${esc(s.who)}</p><ol>${T.list(s.steps).map((x, i) => `<li><i>${i + 1}回目</i>${esc(x)}</li>`).join("")}</ol><p class="pr"><b>${esc(s.price)}</b><span>1回 ${esc(s.length)}</span></p></article>`).join("")}</div></section>` : ""}
      ${T.has("faq") ? `<section id="faq" class="faq"><h2>${br(S.faq.heading)}</h2><dl>${T.items("faq").map((q) => `<div><dt>${esc(q.title)}</dt><dd>${br(q.body)}</dd></div>`).join("")}</dl></section>` : ""}
    </div>

    ${T.has("intro") ? `<section id="intro" class="intro"><h2>${br(S.intro.heading)}</h2><div>${T.paras(S.intro.body)}</div></section>` : ""}
    ${T.has("cta") ? `<section id="cta" class="cta"><div><h2>${br(S.cta.heading)}</h2><p>${br(S.cta.body)}</p>${T.pick("kind", "用件", S.cta.kinds)}</div>${T.letter("letter", { heading: "連絡の文" })}</section>` : ""}
  </main>
  <footer>${T.big()}<div class="fl"><p>${T.info()}</p><nav aria-label="SNS">${T.sns()}</nav>${T.sample()}</div></footer>`, () => {
    const root = document.documentElement, tone = (k) => { const d = k === "teach"; root.dataset.face = k; root.style.setProperty("--base", d ? C.day : C.base); root.style.setProperty("--ink", d ? C.dayink : C.ink); };
    const write = () => { const k = T.picked("kind"), les = /レッスン/.test(T.untie(k)); T.write("letter", [`${S.site.name} さま`, " ", `${k}でご連絡しました。`, ...(les ? ["チェロの経験：", "通える曜日と時間：", "弾いてみたい曲："] : ["日にち：", "場所：", "お願いしたい内容："]), "お名前："], k); };
    const put = (k, move = true) => {
      tone(k); $$("[data-f]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.f === k)); $$(".face").forEach((f) => (f.inert = !f.classList.contains(k))); $$("[data-side]").forEach((s) => (s.hidden = s.dataset.side !== k));
      const f = $(".flip span"), o = k === "play" ? E : P; if (f) f.textContent = `「${o.label}」を見る`;
      const want = k === "teach" ? "体験レッスン" : "演奏の依頼", b = $$('[data-pick="kind"] button').find((x) => T.untie(x.value) === want); b?.click();
      if (move) { history.replaceState(null, "", k === "teach" ? "#teach" : "#play"); if (scrollY > innerHeight * .5) scrollTo({ top: 0, behavior: "instant" }); }
    };
    T.onPick(write);
    put(!P || location.hash === "#teach" || ["#services", "#faq"].includes(location.hash) ? "teach" : "play", false); write();
    $$("[data-f]").forEach((b) => b.addEventListener("click", () => put(b.dataset.f)));
    $(".flip")?.addEventListener("click", () => put(root.dataset.face === "play" ? "teach" : "play"));
  });
})();
