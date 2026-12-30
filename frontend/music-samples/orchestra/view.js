/*
 * 8 アマチュアオーケストラ 「座席図型」
 * 型：座席マップ（パートを選ぶと席が光る）／タイポグラフィック・ヒーロー（一行の大きな見出しと舞台の写真）／日めくりの練習表
 * 比喩：開場前の舞台に、自分の椅子がひとつ空いている
 */
(() => {
  const { S, $, $$, br, esc } = T, H = S.hero, Z = S.seats || {}, P = T.items("seats"), E = T.byDate(T.items("events"));
  // 座席図の場所：[内側から何列目か, 左の角度, 右の角度]（指揮者から見て、180 が左、0 が右）
  const R = [130, 184, 238, 292, 346, 398, 450], AT = { "1vn": [[0, 1, 2, 3], 182, 135], "2vn": [[0, 1, 2, 3], 135, 90], va: [[0, 1, 2, 3], 90, 46], vc: [[0, 1, 2, 3], 46, -2], cb: [[4, 5], 36, 14], fl: [[4], 118, 100], ob: [[4], 82, 68], cl: [[5], 116, 98], fg: [[5], 82, 72], hr: [[4, 5], 154, 130], tp: [[6], 112, 97], tb: [[6], 88, 73], tu: [[6], 63, 63], timp: [[6], 124, 124], perc: [[6], 152, 134], harp: [[4], 172, 168] };
  const seat = (p) => {
    const a = AT[p.place]; if (!a) return "";
    const n = +p.seats || 0, sum = a[0].reduce((s, r) => s + R[r], 0); let left = n; const pos = [];
    a[0].forEach((r, i) => { const k = i === a[0].length - 1 ? left : Math.min(left, Math.max(1, Math.round((n * R[r]) / sum))); left -= k; const pad = i < 4 && r < 4 ? (Math.asin(19 / R[r]) * 180) / Math.PI : 0, hi = a[1] - pad, lo = a[2] + pad; // となりのパートの席と重ならないように、両端を空ける
      for (let j = 0; j < k; j++) { const t = ((k === 1 ? (hi + lo) / 2 : hi + ((lo - hi) * j) / (k - 1)) * Math.PI) / 180; pos.push([500 + R[r] * Math.cos(t), 492 - R[r] * Math.sin(t), 90 - (t * 180) / Math.PI]); } });
    const free = +p.open || 0; // 空いている席は、そのパートの後ろの席から数える
    return pos.map(([x, y, g], i) => `<rect class="${i >= pos.length - free ? "free" : ""}" x="-15" y="-15" width="30" height="30" rx="6" transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${g.toFixed(1)})"/>`).join("");
  };

  T.start(`
  <header class="bar">${T.name()}<nav class="row" aria-label="メニュー">${T.nav(["seats", "events", "rules", "cta"])}</nav></header>
  <main id="main">
    <section class="top1"><h1 style="${T.fit(H.title)}">${br(H.title)}</h1><div class="ph">${T.img(H, { eager: true, mute: true })}</div><div class="tt"><p>${br(H.lead)}</p>${T.button(H.button)}${T.sample()}</div></section>

    ${P.length ? `<section id="seats" class="seats"><div class="sh"><h2>${br(Z.heading)}</h2><p>${br(Z.lead)}</p></div>
      <div class="map"><svg viewBox="0 0 1000 540" aria-hidden="true"><path class="fl0" d="M20 492A480 480 0 0 1 980 492"/><rect class="pd" x="462" y="478" width="76" height="40"/>${P.map((p, i) => `<g data-g="${i}">${seat(p)}</g>`).join("")}</svg></div>
      <div class="side"><div class="pn" aria-live="polite"></div></div>
      <ul class="pt">${P.map((p, i) => `<li><button type="button" data-p="${i}" aria-pressed="false"><b>${esc(p.name)}</b><span>${+p.open ? `${+p.open}席` : "満席"}</span></button></li>`).join("")}</ul></section>` : ""}

    ${E.length ? `<section id="events" class="events"><h2>${br(S.events.heading)}</h2><ul>${E.map((e, i) => { const d = T.date(e.date); return `<li class="${e.open ? "" : "hon"}"><time datetime="${d.iso}">${d.iso ? `<b>${d.m}/${d.d}</b><span>${d.w}曜　${esc(e.time)}〜${esc(e.end)}</span>` : esc(e.date)}</time><div><p class="kd">${esc(e.kind)}</p><h3>${br(e.title)}</h3><p class="pl">${esc(e.place)}</p><p>${br(e.body)}</p></div><p class="ac">${e.open ? `<button type="button" class="btn see" data-e="${i}" aria-pressed="false">この日に見学する</button>` : ""}${T.cal(e)}</p></li>`; }).join("")}</ul></section>` : ""}

    ${T.has("rules") ? `<section id="rules" class="rules">${T.img(S.rules)}<div><h2>${br(S.rules.heading)}</h2><dl>${T.items("rules").map((x) => `<div><dt>${esc(x.title)}</dt><dd>${br(x.body)}</dd></div>`).join("")}</dl></div></section>` : ""}

    ${T.has("cta") ? `<section id="cta" class="cta"><div><h2>${br(S.cta.heading)}</h2><p>${br(S.cta.body)}</p>${T.pick("how", "当日", S.cta.how)}</div>${T.letter("letter", { heading: "見学の申し込み" })}</section>` : ""}
  </main>
  <footer>${T.big()}<div class="fl"><p>${T.info()}</p><nav aria-label="SNS">${T.sns()}</nav>${T.sample()}</div></footer>`, () => {
    let part = -1, on = -1;
    const write = () => { const p = P[part], e = E[on], d = e && T.date(e.date), full = p && !+p.open; T.write("letter", [`${S.site.name} さま`, " ", full ? `${p.name}の席が空いたら、知らせてください。` : "練習の見学を申し込みます。", p && !full ? `希望の席：${p.name}` : "", full ? "" : `見学する日：${e ? `${d.m}月${d.d}日（${d.w}）${e.time}〜` : ""}`, `当日：${T.picked("how")}`, "楽器の経験：", "お名前："], full ? "空席のお知らせの希望" : "練習の見学"); };
    const pick = (i, say) => {
      part = i; const p = P[i], n = +p.open || 0;
      $$("[data-p]").forEach((b, k) => b.setAttribute("aria-pressed", k === i)); $$("[data-g]").forEach((g, k) => g.classList.toggle("on", k === i)); $(".map svg").classList.add("sel");
      $(".pn").innerHTML = `<h3>${esc(p.name)}</h3><p class="nn">${n ? `あと<b>${n}</b>席` : "いまは満席"}</p><p>${br(p.body)}</p>${$("#cta") ? `<a class="btn" href="#${n && $("#events") ? "events" : "cta"}">${n ? "見学の日を選ぶ" : "空いたら知らせてもらう"}</a>` : ""}`; write();
    };
    $$("[data-p]").forEach((b) => b.addEventListener("click", () => pick(+b.dataset.p)));
    $$("[data-g]").forEach((g) => g.addEventListener("click", () => pick(+g.dataset.g)));
    if (P.length) pick(Math.max(0, P.findIndex((p) => p.place === "va" && +p.open)));
    $$(".see").forEach((b) => b.addEventListener("click", () => { on = on === +b.dataset.e ? -1 : +b.dataset.e; $$(".see").forEach((x) => { const y = +x.dataset.e === on; x.setAttribute("aria-pressed", y); x.textContent = y ? "この日で申し込む" : "この日に見学する"; }); write(); T.say(on < 0 ? "見学の日を外しました。" : "見学の申し込みの文に入れました。"); }));
    T.onPick(write); write();
  });
})();
