/*
 * 7 弦楽器工房 「図版と引き出し線型」
 * 型：ホットスポット図（部分を押すと、引き出し線が濃くなり、説明が入れ替わる）／レンジスライダー（身長から楽器の大きさ）／見積もりの足し算
 * 比喩：古い図鑑のページに、職人が指をさす
 */
(() => {
  const { S, $, $$, br, esc } = T, H = S.hero, Q = S.parts || {}, P = T.items("parts"), Z = S.size || {}, sizes = T.items("size"), day = (n) => (n ? `${n}日` : "その場で"), top = Math.max(1, ...sizes.map((s) => s.length || 1));

  T.start(`
  <header class="bar">${T.name()}<nav class="row" aria-label="メニュー">${P.length ? `<a href="#parts">${esc(Q.nav)}</a>` : ""}${T.nav(["size", "services", "intro", "cta"])}</nav></header>
  <main id="main">
    <section id="parts" class="top1${P.length ? "" : " only"}"><div class="tt"><h1>${br(H.title)}</h1><p>${br(H.lead)}</p>${T.sample()}
        ${P.length ? `<div class="card" aria-live="polite"></div>` : ""}</div>
      ${P.length ? `<div class="stage"><div class="fig"><img src="${esc(Q.image)}" alt="${esc(Q.alt)}" width="1100" height="2400" fetchpriority="high" draggable="false">${P.map((p, i) => `<i class="lead ${p.side}" data-i="${i}" style="--x:${+p.x}%;--y:${+p.y}%" aria-hidden="true"></i>`).join("")}</div><ul>${P.map((p, i) => `<li class="${p.side}" style="--y:${+p.y}%"><button type="button" data-p="${i}" aria-pressed="false"><b>${esc(p.name)}</b><span>${esc(p.sign)}</span></button></li>`).join("")}</ul></div>` : ""}</section>

    ${sizes.length ? `<section id="size" class="size"><div class="sh"><h2>${br(Z.heading)}</h2><div><p>${br(Z.lead)}</p><label for="cm">身長 <output for="cm"></output></label><input id="cm" type="range" min="${+Z.from}" max="${+Z.to}" value="${+Z.start}"></div></div><ol style="--c:${sizes.length}">${sizes.map((s) => `<li style="--s:${(s.length / top).toFixed(3)}"><img src="${esc(Q.image)}" alt="" width="1100" height="2400" loading="lazy" draggable="false"><b>${esc(s.size)}</b><span>${esc(s.length)}cm</span></li>`).join("")}</ol></section>` : ""}

    ${T.has("services") ? `<section id="services" class="shop"><div class="wall">${T.img(S.services)}</div><div class="sb"><h2>${br(S.services.heading)}</h2><dl>${T.items("services").map((x) => `<div><dt>${esc(x.title)}</dt><dd>${br(x.body)}</dd></div>`).join("")}</dl></div></section>` : ""}

    ${T.has("intro") ? `<section id="intro" class="intro">${T.img(S.intro)}<div><h2>${br(S.intro.heading)}</h2>${T.paras(S.intro.body)}</div></section>` : ""}

    ${T.has("cta") ? `<section id="cta" class="cta"><div><h2>${br(S.cta.heading)}</h2><p>${br(S.cta.body)}</p>${T.pick("what", "持って来る物", S.cta.what)}<p class="sum" aria-live="polite"></p></div>${T.letter("letter", { heading: "相談の文" })}</section>` : ""}
  </main>
  <footer>${T.big()}<div class="fl">${S.site.footerNote ? `<p>${esc(S.site.footerNote)}</p>` : ""}<p>${T.info()}</p><nav aria-label="SNS">${T.sns()}</nav>${T.sample()}</div></footer>`, () => {
    const bag = new Set(); let cur = -1;
    const write = () => {
      const l = [...bag].map((i) => P[i]), yen = l.reduce((a, p) => a + p.price, 0), days = Math.max(0, ...l.map((p) => p.days));
      T.write("letter", [`${S.site.name} さま`, " ", `${T.picked("what")}の修理について相談します。`, l.length ? `気になる所：\n${l.map((p) => `　${p.name}（${p.sign}）`).join("\n")}` : "気になる所：", l.length ? `目安：${T.yen(yen)}から・${day(days)}・仮` : "", "買った時期や、最後に点検した時期：", "持って行ける日：", "お名前："], "修理の相談");
      const s = $(".sum"); if (s) s.innerHTML = l.length ? `<b>${T.yen(yen)}〜</b><span>${esc(l.map((p) => p.name).join("・"))}　${day(days)}ほど・仮</span>` : `<span>図から修理を選ぶと、ここに合計の目安が出ます。</span>`;
    };
    // 図の部分を選ぶ
    const card = $(".card"), pick = (i) => {
      cur = i; const p = P[i], on = bag.has(i);
      $$("[data-p]").forEach((b, k) => b.setAttribute("aria-pressed", k === i)); $$(".lead").forEach((l, k) => l.classList.toggle("on", k === i));
      card.innerHTML = `<h2>${esc(p.name)}</h2><p class="sg">${esc(p.sign)}</p><p>${br(p.body)}</p><p class="yd"><b>${T.yen(p.price)}〜</b><span>${day(p.days)}・仮</span></p><button type="button" class="btn put" aria-pressed="${on}">${on ? "相談の文から外す" : "相談の文に入れる"}</button>`;
    };
    if (P.length) {
      $$("[data-p]").forEach((b) => b.addEventListener("click", () => { pick(+b.dataset.p); if (matchMedia("(max-width:1080px)").matches) card.scrollIntoView({ block: "nearest", behavior: T.still ? "instant" : "smooth" }); }));
      card.addEventListener("click", (e) => { if (!e.target.closest(".put")) return; const had = bag.has(cur); had ? bag.delete(cur) : bag.add(cur); pick(cur); write(); $(".put", card).focus({ preventScroll: true }); $$("[data-p]").forEach((b, k) => b.classList.toggle("in", bag.has(k))); T.say(had ? "相談の文から外しました。" : "相談の文に入れました。"); });
      pick(Math.max(0, P.findIndex((p) => p.name === "駒")));
    }
    // 身長から楽器の大きさ
    const cm = $("#cm"), fit = () => { const v = +cm.value, k = sizes.findIndex((s) => v < s.upto), i = k < 0 ? sizes.length - 1 : k; $(".size output").textContent = `${v}cm`; cm.setAttribute("aria-valuetext", `${v}センチ、${sizes[i].size}サイズ`); cm.style.setProperty("--f", `${((v - cm.min) / (cm.max - cm.min)) * 100}%`); $$(".size li").forEach((l, n) => l.classList.toggle("on", n === i)); const li = $(".size li.on"), ol = li?.parentNode; if (ol && ol.scrollWidth > ol.clientWidth + 2) ol.scrollTo({ left: li.offsetLeft - ol.clientWidth / 2 + li.offsetWidth / 2, behavior: "instant" }); };
    if (cm) { cm.addEventListener("input", fit); fit(); }
    T.onPick(write); write();
  });
})();
