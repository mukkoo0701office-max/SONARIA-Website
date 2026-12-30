/*
 * 1 バイオリン奏者 「縦組みの肖像型」
 * 型：マスクリビール（幕のように肖像が現れる）／スタッガー（名前 → 添え名 → 次の公演、60ms ずつ）／点線のリーダー（曲名と時間を結ぶ、演奏会の冊子の組み方）
 * 比喩：開演前の舞台袖。赤い幕の前に、一挺だけ立っている
 */
(() => {
  const { S, $, $$, br, esc } = T, H = S.hero, ev = T.byDate(T.items("events")), next = ev.find((e) => T.date(e.date).iso && !T.date(e.date).past), rep = T.items("repertoire"), kinds = T.kinds("repertoire");
  const pieces = (l) => T.list(l).map((p) => `<li><i>${esc(p.by)}</i><span>${esc(p.title)}</span></li>`).join("");
  const day = (e) => { const d = T.date(e.date); return d.iso ? `<time datetime="${d.iso}"><b>${d.m}<s>/</s>${d.d}</b><i>${d.y}　${d.w}曜${e.time ? `　${esc(e.time)} 開演` : ""}</i></time>` : `<time><i>${esc(e.date)}</i></time>`; };

  T.start(`
  <header class="bar">${T.name()}<nav class="row" aria-label="メニュー">${T.nav(["events", "works", "intro", "repertoire", "cta"])}</nav></header>
  <main id="main">
    <section class="top1" aria-label="${esc(S.site.name)}">
      <div class="port">${T.img(H, { eager: true, mute: true })}</div>
      <h1><span>${T.list(String(H.title || S.site.name).split("\n")).map((l) => `<b>${esc(l)}</b>`).join("")}</span></h1>
      <p class="role"><b>${esc(H.role)}</b><i lang="en" translate="no">${esc(S.site.nameSub)}</i>${T.sample()}</p>
      ${next ? `<div class="next"><p>次の公演</p>${day(next)}<h2>${br(next.title)}</h2><p class="pl">${esc(next.place)}</p><p class="ac">${T.open({ ...next, body: [...T.list(next.body), T.list(next.program).map((p) => `${p.by}　${p.title}`).join("\n"), next.price] }, "<span>公演の案内を開く</span>", "btn")}${T.cal(next)}</p></div>` : ""}
    </section>

    ${T.has("events") ? `<section id="events" class="events"><h2 class="v">${br(S.events.heading)}</h2><ul>${ev.map((e) => `<li>${day(e)}<div><h3>${br(e.title)}</h3><p>${esc(e.place)}</p>${T.list(e.program).length ? `<ul class="pr">${pieces(e.program)}</ul>` : ""}</div><div class="tk"><p>${esc(e.price)}</p><p>${esc(e.status)}</p>${T.open(e, "<span>くわしく</span>", "btn line")}${T.cal(e)}</div></li>`).join("")}</ul></section>` : ""}

    ${T.has("works") ? `<section id="works" class="works">${S.works.image ? `<div class="wi">${T.img(S.works)}</div>` : ""}<div class="wl"><h2>${br(S.works.heading)}</h2><ol>${T.items("works").map((w) => `<li>${T.open({ ...w, meta: `${w.by}　${w.length}` }, `<span class="ld"><b>${esc(w.title)}</b><s aria-hidden="true"></s><em>${esc(w.length)}</em></span><i>${esc(w.by)}</i>`)}</li>`).join("")}</ol></div></section>` : ""}

    ${T.has("intro") ? `<section id="intro" class="intro"><div class="ip">${T.img(S.intro)}</div><div class="it"><h2>${br(S.intro.heading)}</h2>${T.paras(S.intro.body)}</div></section>` : ""}

    ${T.has("repertoire") ? `<section id="repertoire" class="rep"><div class="rh"><h2 class="v">${br(S.repertoire.heading)}</h2></div><div class="rb">${S.repertoire.lead ? `<p>${br(S.repertoire.lead)}</p>` : ""}${kinds.length > 1 ? T.pick("kind", "種類", ["すべて", ...kinds]) : ""}<ul>${rep.map((r, i) => `<li data-k="${esc(r.kind)}"><button type="button" aria-pressed="false" data-r="${i}"><span class="ld"><b>${esc(r.title)}</b><s aria-hidden="true"></s><em>${r.min ? `約${r.min}分` : ""}</em></span><i>${esc(r.by)}</i></button></li>`).join("")}</ul></div></section>` : ""}

    ${T.has("cta") ? `<section id="cta" class="cta"><div class="ci">${T.img(S.cta)}</div><div class="cb"><h2>${br(S.cta.heading)}</h2><p>${br(S.cta.body)}</p>${T.pick("use", "催しの種類", S.cta.kinds)}${T.pick("len", "演奏の長さ", S.cta.lengths, { on: S.cta.lengths[1] })}${T.letter("letter", { heading: "依頼の文" })}</div></section>` : ""}
  </main>
  <footer>${T.big()}<div class="fl">${S.site.footerNote ? `<p>${esc(S.site.footerNote)}</p>` : ""}<nav aria-label="SNS">${T.sns()}</nav><p>${T.info()}</p>${T.sample()}</div></footer>`, () => {
    const write = () => {
      const on = $$("[data-r][aria-pressed=true]").map((b) => rep[b.dataset.r]);
      T.write("letter", [`${S.site.name} さま`, "", `演奏のお願いでご連絡しました。`, `催し：${T.picked("use")}`, `長さ：${T.picked("len")}くらい`, on.length ? `お願いしたい曲：\n${on.map((r) => `　${r.by}　${r.title}`).join("\n")}` : "曲：相談して決めたいです", "日にち：", "会場："].map((x) => x || " "), "演奏のご依頼");
    };
    $$("[data-r]").forEach((b) => b.addEventListener("click", () => { b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true"); write(); T.say(b.getAttribute("aria-pressed") === "true" ? "依頼の文に入れました。" : "依頼の文から外しました。"); }));
    T.onPick((id) => { if (id === "kind") { const k = T.picked("kind"); $$("[data-k]").forEach((l) => (l.hidden = k !== "すべて" && l.dataset.k !== k)); } else write(); });
    write();
  });
})();
