/*
 * 10 編曲と録音 「注文票型」
 * 型：見積もりシミュレーター（選ぶたびに合計が数え直される）／伝票レイアウト（罫線と右寄せの数字）／水平タイムライン（届くまで）
 * 比喩：机の上に、朱色の鉛筆と、まっ白な紙
 */
(() => {
  const { S, $, $$, br, esc } = T, H = S.hero, O = S.order || {}, G = { ens: T.list(O.ensembles), src: T.list(O.sources), del: T.list(O.delivers), sp: T.list(O.speeds) }, lens = T.list(O.lengths), names = (l) => l.map((x) => x.name), ok = G.ens.length && lens.length;

  T.start(`
  <header class="bar">${T.name()}<nav class="row" aria-label="メニュー">${ok ? `<a href="#order">${esc(O.nav)}</a>` : ""}${T.nav(["works", "flow", "faq", "cta"])}</nav></header>
  <main id="main">
    <section class="top1"><div class="tt"><h1 style="${T.fit(H.title)}">${br(H.title)}</h1><div><p>${br(H.lead)}</p><p class="go">${T.button(H.button)}${T.sample()}</p></div></div><div class="ph">${T.img(H, { eager: true })}</div></section>

    ${ok ? `<section id="order" class="order"><div class="desk">${T.img(O)}</div><div class="slip"><div class="fm"><h2>${br(O.heading)}</h2><p>${br(O.lead)}</p>
        ${T.pick("ens", "編成", names(G.ens), { on: (G.ens[3] || G.ens[0]).name })}
        ${T.pick("len", "長さ", lens.map((n) => ({ value: n, label: `${n}分` })), { on: O.start || lens[0] })}
        ${G.src.length ? T.pick("src", "元になるもの", names(G.src)) : ""}
        ${G.del.length ? T.pick("del", "受け取るもの（いくつでも）", names(G.del), { many: true, on: [G.del[0].name] }) : ""}
        ${G.sp.length > 1 ? T.pick("sp", "いつまでに", names(G.sp)) : ""}</div>
      <div class="bill"><table><caption>見積もりの目安</caption><tbody></tbody></table><p class="tot"><span>合計</span><b></b></p><p class="dy" aria-live="polite"></p>${$("#cta") || S.cta ? `<a class="btn" href="#cta">この内容で文を作る</a>` : ""}</div></div></section>` : ""}

    ${T.has("works") ? `<section id="works" class="works"><h2>${br(S.works.heading)}</h2><ul>${T.items("works").map((w) => `<li>${T.open({ ...w, meta: [w.by, w.length].filter(Boolean).join("　") }, `<i>${esc(w.kind)}</i><b>${esc(w.title)}</b><span>${esc(w.by)}</span><em>${esc(w.length)}</em>`)}</li>`).join("")}</ul></section>` : ""}

    ${T.has("flow") ? `<section id="flow" class="flow"><h2>${br(S.flow.heading)}</h2><ol style="--c:${T.items("flow").length}">${T.items("flow").map((x) => `<li><h3>${br(x.title)}</h3><p>${br(x.body)}</p></li>`).join("")}</ol></section>` : ""}

    ${T.has("faq") ? `<section id="faq" class="faq"><h2>${br(S.faq.heading)}</h2><dl>${T.items("faq").map((x) => `<div><dt>${esc(x.title)}</dt><dd>${br(x.body)}</dd></div>`).join("")}</dl></section>` : ""}

    ${T.has("cta") ? `<section id="cta" class="cta"><div><h2>${br(S.cta.heading)}</h2><p>${br(S.cta.body)}</p></div>${T.letter("letter", { heading: "注文の文" })}</section>` : ""}
  </main>
  <footer>${T.big()}<div class="fl">${S.site.footerNote ? `<p>${esc(S.site.footerNote)}</p>` : ""}<p>${T.info()}</p><nav aria-label="SNS">${T.sns()}</nav>${T.sample()}</div></footer>`, () => {
    if (!ok) return T.write("letter", [`${S.site.name} さま`, " ", "編曲・録音を頼みたいです。", "曲の名前：", "編成：", "使う日：", "お名前："], "編曲の注文");
    const by = (k) => G[k].find((x) => x.name === T.picked(k)) || {}; let shown = 0, raf;
    const sum = () => {
      const e = by("ens"), n = +T.picked("len"), s = by("src"), d = T.picked("del") ? G.del.filter((x) => T.picked("del").includes(x.name)) : [], p = by("sp"), rate = p.rate || 1;
      const base = e.perMin * n + (s.price || 0) + d.reduce((a, x) => a + (x.price || 0), 0), all = Math.round((base * rate) / 100) * 100, days = Math.max(1, Math.ceil(((e.days || 0) + (s.days || 0) + d.reduce((a, x) => a + (x.days || 0), 0) + Math.max(0, n - 3)) * (p.days || 1)));
      const rows = [[`${e.name}　${n}分`, e.perMin * n], ...(s.price ? [[s.name, s.price]] : []), ...d.map((x) => [x.name, x.price]), ...(all - base > 0 ? [[p.name, all - base]] : [])];
      $(".bill tbody").innerHTML = rows.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${b ? T.yen(b) : "込み"}</td></tr>`).join(""); $(".dy").textContent = `お渡しまで およそ${days}日・金額と日数は仮`;
      const out = $(".tot b"), from = shown, t0 = performance.now(); shown = all; cancelAnimationFrame(raf);
      if (T.still || !from) out.textContent = T.yen(all); else { const step = (t) => { const k = Math.min(1, (t - t0) / 380), v = from + (all - from) * (1 - (1 - k) ** 3); out.textContent = T.yen(k < 1 ? Math.round(v / 100) * 100 : all); if (k < 1) raf = requestAnimationFrame(step); }; raf = requestAnimationFrame(step); }
      T.write("letter", [`${S.site.name} さま`, " ", "編曲を注文したいです。", `編成：${e.name}`, `長さ：およそ${n}分`, s.name && `元になるもの：${s.name}`, d.length ? `受け取るもの：${d.map((x) => x.name).join("、")}` : "", p.name && `いつまでに：${p.name}`, `画面の目安：${T.yen(all)}・${days}日・仮`, "曲の名前と作った人：", "弾く人の経験：", "使う日：", "お名前："], "編曲の注文");
    };
    T.onPick(sum); sum();
  });
})();
