/*
 * 9 音楽祭 「番組表型」
 * 型：タイムテーブル（会場の列 × 時間の行）／お気に入りの印と自分の予定表（端末に保存）／重なりの知らせ
 * 比喩：日が沈んで、森の奥の舞台だけが明るい
 */
(() => {
  const { S, $, $$, br, esc } = T, H = S.hero, L = T.byDate(T.items("events")).filter((e) => T.date(e.date).iso && /^\d{1,2}:\d\d$/.test(e.time)), days = [...new Set(L.map((e) => e.date))], V = T.list(S.venues);
  L.forEach((e) => V.some((v) => v.name === e.place) || V.push({ name: e.place })); // 会場の一覧に無い場所は、列を足す
  const m = (t) => { const [h, x] = String(t).split(":").map(Number); return h * 60 + (x || 0); }, end = (e) => (e.end ? m(e.end) : m(e.time) + 60), key = (e) => `${days.indexOf(e.date)}|${e.time}|${e.title}`, KEY = `${S.design.template}:mine`;
  let mine = new Set(); try { mine = new Set(JSON.parse(localStorage.getItem(KEY) || "[]")); } catch {}
  const star = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3.2l2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 17l-5.4 2.9 1.1-6.1L3.2 9.6l6.1-.8z"/></svg>`;
  // 1日分の番組表。10分を1行として置く
  const table = (d) => {
    const l = L.filter((e) => e.date === d), a = Math.floor(Math.min(...l.map((e) => m(e.time))) / 60) * 60, z = Math.ceil(Math.max(...l.map(end)) / 60) * 60, hours = []; for (let h = a; h < z; h += 60) hours.push(h);
    const busy = (h) => l.some((e) => m(e.time) < h + 60 && end(e) > h); // 公演の無い時間は、低くたたむ
    const rows = hours.map((h) => (busy(h) ? "repeat(6,var(--q))" : "repeat(6,7px)")).join(" ");
    return `<div class="tb" style="--v:${V.length};grid-template-rows:auto ${rows}">${V.map((v, i) => `<p class="vn" style="grid-column:${i + 2}"><b>${esc(v.name)}</b><span>${esc(v.note)}</span></p>`).join("")}${hours.map((h, i) => `<p class="hr" style="grid-row:${i * 6 + 2}/span 6"><span>${h / 60}:00</span></p>`).join("")}${l.map((e) => {
      const i = L.indexOf(e), r = Math.round((m(e.time) - a) / 10) + 2, n = Math.max(3, Math.round((end(e) - m(e.time)) / 10));
      return `<article data-i="${i}" style="grid-column:${V.findIndex((v) => v.name === e.place) + 2};grid-row:${r}/span ${n}"><p class="tm">${esc(e.time)}<span>〜${esc(e.end)}</span><i>${esc(e.place)}</i></p><h3>${T.open({ ...e, meta: [e.kind, e.by, e.price].filter(Boolean).join("　") , kind: "" }, br(e.title), "tl")}</h3><p class="by">${esc(e.by)}</p><p class="pc">${esc(e.price)}</p><button type="button" class="st" data-s="${i}" aria-pressed="false" aria-label="${esc(e.title)}を予定に入れる">${star}</button></article>`;
    }).join("")}</div>`;
  };
  const dn = (d) => { const t = T.date(d); return `${t.m}月${t.d}日（${t.w}）`; };

  T.start(`
  <header class="bar">${T.name()}<nav class="row" aria-label="メニュー">${T.nav(["events", "services", "rules", "cta"])}</nav></header>
  <main id="main">
    <section class="top1"><div class="ph">${T.img(H, { eager: true, mute: true })}</div><div class="tt"><h1>${br(H.title)}</h1><div><p class="wd">${esc(H.dates || days.map((d, i) => { const t = T.date(d), p = i ? T.date(days[i - 1]) : {}; return `${t.y === p.y ? "" : `${t.y}年`}${t.m === p.m ? "" : `${t.m}月`}${t.d}日`; }).join("・"))}</p><p>${esc(H.place)}</p><p class="ld">${br(H.lead)}</p><p class="go">${T.button(H.button)}${T.sample()}</p></div></div></section>

    ${L.length ? `<section id="events" class="prog"><div class="ph2"><h2>${br(S.events.heading)}</h2><p>${br(S.events.lead)}</p></div>
      ${days.length > 1 ? `<div class="tabs" role="tablist" aria-label="日にち">${days.map((d, i) => `<button type="button" role="tab" id="dt${i}" aria-controls="dy${i}" aria-selected="${!i}" tabindex="${i ? -1 : 0}">${dn(d)}</button>`).join("")}</div>` : `<h3 class="one">${dn(days[0])}</h3>`}
      <div class="pw"><div>${days.map((d, i) => `<div id="dy${i}" ${days.length > 1 ? `role="tabpanel" aria-labelledby="dt${i}"` : ""}${i ? " hidden" : ""}>${table(d)}</div>`).join("")}</div>
      <aside class="my" aria-label="わたしの予定"><h3>わたしの予定</h3><div class="ml" aria-live="polite"></div></aside></div></section>` : ""}

    ${T.has("services") ? `<section id="services" class="join">${T.img(S.services)}<div><h2>${br(S.services.heading)}</h2><dl>${T.items("services").map((x) => `<div><dt>${esc(x.title)}</dt><dd>${br(x.body)}</dd></div>`).join("")}</dl></div></section>` : ""}

    ${T.has("rules") ? `<section id="rules" class="rules"><h2>${br(S.rules.heading)}</h2><dl>${T.items("rules").map((x) => `<div><dt>${esc(x.title)}</dt><dd>${br(x.body)}</dd></div>`).join("")}</dl></section>` : ""}

    ${T.has("cta") ? `<section id="cta" class="cta"><div><h2>${br(S.cta.heading)}</h2><p>${br(S.cta.body)}</p>${T.pick("count", "人数", S.cta.count)}</div>${T.letter("letter", { heading: "席の申し込み" })}</section>` : ""}
  </main>
  <footer>${T.big()}<div class="fl"><p>${T.info()}</p><nav aria-label="SNS">${T.sns()}</nav>${T.sample()}</div></footer>`, () => {
    const on = () => L.filter((e) => mine.has(key(e))), clash = (e, l) => l.filter((x) => x !== e && x.date === e.date && m(x.time) < end(e) && end(x) > m(e.time));
    const show = () => {
      const l = on();
      $$("[data-s]").forEach((b) => { const e = L[b.dataset.s], y = mine.has(key(e)); b.setAttribute("aria-pressed", y); const a = b.closest("article"); a.classList.toggle("on", y); a.classList.toggle("ng", y && clash(e, l).length > 0); });
      const box = $(".ml"); if (box) box.innerHTML = l.length ? days.filter((d) => l.some((e) => e.date === d)).map((d) => `<p class="dd">${dn(d)}</p><ul>${l.filter((e) => e.date === d).map((e) => { const c = clash(e, l)[0]; return `<li class="${c ? "ng" : ""}"><p>${esc(e.time)}〜${esc(e.end)}　${esc(e.place)}</p><b>${esc(e.title)}</b>${c ? `<p class="cl">「${esc(c.title)}」と時間が重なっています</p>` : ""}<p class="mb">${T.cal(e)}<button type="button" class="cal" data-x="${L.indexOf(e)}" aria-label="${esc(e.title)}を予定から外す">外す</button></p></li>`; }).join("")}</ul>`).join("") : `<p class="em">星を押すと、ここに並びます。</p>`;
      T.write("letter", [`${S.site.name} さま`, " ", "席を申し込みます。", l.length ? l.map((e) => `　${dn(e.date)}${e.time}　${e.title}（${e.price}）`).join("\n") : "聴きたい公演：", `人数：${T.picked("count")}`, "お名前："], "席の申し込み");
    };
    const flip = (i, say = true) => { const e = L[i], k = key(e), had = mine.has(k); had ? mine.delete(k) : mine.add(k); try { localStorage.setItem(KEY, JSON.stringify([...mine])); } catch {} show(); const c = !had && clash(e, on())[0]; if (say) T.say(had ? "予定から外しました。" : c ? `入れました。「${T.flat(c.title)}」と時間が重なっています。` : "わたしの予定に入れました。"); };
    $$("[data-s]").forEach((b) => b.addEventListener("click", () => flip(b.dataset.s)));
    document.addEventListener("click", (e) => { const b = e.target.closest?.("[data-x]"); if (b) { flip(b.dataset.x); const n = $(".ml .cal") || $("[data-s]"); n?.focus({ preventScroll: true }); } });
    const tabs = $$('[role="tab"]'), go = (i, f) => { tabs.forEach((t, k) => { t.setAttribute("aria-selected", k === i); t.tabIndex = k === i ? 0 : -1; $(`#dy${k}`).hidden = k !== i; }); if (f) tabs[i].focus(); };
    tabs.forEach((t, i) => { t.addEventListener("click", () => go(i)); t.addEventListener("keydown", (e) => { const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); go((i + d + tabs.length) % tabs.length, true); } }); });
    T.onPick(show); show();
  });
})();
