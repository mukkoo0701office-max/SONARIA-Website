/*
 * 2 ピアノの講師 「鍵盤の帯と空き枠型」
 * 型：フルブリードの帯（鍵盤が画面の幅いっぱいに横たわる）／空き枠ピッカー（曜日×時間を選ぶと申し込みの文ができる）／比例する時間の棒（45分の中身を長さで見せる）
 * 比喩：朝いちばん、ふたを開けたばかりのピアノ
 */
(() => {
  const { S, $, $$, br, esc } = T, L = S.slots, F = S.fee, H = S.hero;
  const NAME = { open: "空き", few: "隔週で空き", full: "空きなし" };
  const count = T.list(L?.rows).flatMap((r) => r.state).filter((s) => s === "open" || s === "few").length;
  const cell = (r, d, i) => { const s = r.state[i]; return !s ? `<td class="no"><span>休み</span></td>` : `<td>${s === "full" ? `<span class="full">${NAME.full}</span>` : `<button type="button" class="${s}" data-day="${esc(d)}" data-time="${esc(r.time)}" aria-pressed="false" aria-label="${esc(d)}曜 ${esc(r.time)} ${NAME[s]}"><i aria-hidden="true"></i>${NAME[s]}</button>`}</td>`; };
  const sum = T.list(S.lesson?.items).reduce((n, x) => n + x.min, 0);

  T.start(`
  <header class="bar">${T.name()}<nav class="row" aria-label="メニュー">${T.nav(["slots", "lesson", "intro", "events", "faq", "cta"])}</nav></header>
  <main id="main">
    <section class="top1">
      <div class="tx"><h1>${br(H.title)}</h1><div class="sd"><p>${br(H.lead)}</p>${T.button(H.button)}${count ? `<p class="ct">いま空いている枠は<b>${count}</b>です</p>` : ""}${T.sample()}</div></div>
      <div class="kb">${T.img(H, { eager: true })}</div>
    </section>

    ${T.list(L?.rows).length ? `<section id="slots" class="slots"><div class="sh"><h2>${br(L.heading)}</h2><p>${br(L.lead)}</p></div>
      <div class="sg"><div class="tb"><div class="dt" role="group" aria-label="曜日を選ぶ">${L.days.map((d, i) => `<button type="button" data-d="${i}" aria-pressed="${i === 0}">${esc(d)}</button>`).join("")}</div>
        <table data-show="0"><thead><tr><td></td>${L.days.map((d) => `<th scope="col">${esc(d)}</th>`).join("")}</tr></thead><tbody>${L.rows.map((r) => `<tr><th scope="row">${esc(r.time)}</th>${L.days.map((d, i) => cell(r, d, i)).join("")}</tr>`).join("")}</tbody></table></div>
        ${F ? `<div class="fee" id="fee"><h3>${br(F.heading)}</h3>${T.pick("who", "通う人", F.who)}${T.pick("len", "1回の長さ", F.lengths.map((x) => x.label), { on: F.lengths[0].label })}${T.pick("cnt", "月の回数", F.times.map((n) => ({ value: n, label: `${n}回` })), { on: F.times[Math.min(1, F.times.length - 1)] })}<p class="sm" aria-live="polite"><span></span><b></b></p><p class="nt">${esc(F.note)}</p></div>` : ""}</div></section>` : ""}

    ${T.has("lesson") ? `<section id="lesson" class="lesson"><h2>${br(S.lesson.heading)}</h2>${S.lesson.lead ? `<p class="ll">${br(S.lesson.lead)}</p>` : ""}<ol>${T.items("lesson").map((x) => `<li style="--n:${x.min / sum}"><b>${x.min}<i>分</i></b><h3>${br(x.title)}</h3><p>${br(x.body)}</p></li>`).join("")}</ol></section>` : ""}

    ${T.has("intro") ? `<section id="intro" class="intro"><div class="it"><h2>${br(S.intro.heading)}</h2>${T.paras(S.intro.body)}${S.intro.name ? `<p class="nm"><b>${esc(S.intro.name)}</b>${esc(S.intro.role)}</p>` : ""}</div><div class="ip">${T.img(S.intro)}</div></section>` : ""}

    ${T.has("events") ? `<section id="events" class="events">${S.events.image ? `<div class="ei">${T.img(S.events)}</div>` : ""}<div class="el"><h2>${br(S.events.heading)}</h2><ul>${T.byDate(T.items("events")).map((e) => { const d = T.date(e.date); return `<li><time datetime="${d.iso}">${d.iso ? `<b>${d.m}.${d.d}</b><i>${d.w}曜　${esc(e.time)}</i>` : esc(e.date)}</time><div>${T.open(e, `<b>${br(e.title)}</b><span>${esc(e.place)}</span>`, "ev")}${T.cal(e)}</div></li>`; }).join("")}</ul></div></section>` : ""}

    ${T.has("faq") ? `<section id="faq" class="faq"><h2>${br(S.faq.heading)}</h2><div>${T.items("faq").map((q) => `<details><summary>${esc(q.title)}</summary><p>${br(q.body)}</p></details>`).join("")}</div></section>` : ""}

    ${T.has("cta") ? `<section id="cta" class="cta"><div><h2>${br(S.cta.heading)}</h2><p>${br(S.cta.body)}</p><p class="wh"></p></div>${T.letter("letter", { heading: "体験の申し込み" })}</section>` : ""}
  </main>
  <footer><div class="felt" aria-hidden="true"></div><div class="fl"><p class="fn">${esc(S.site.name)}</p><p>${T.info()}</p><nav aria-label="SNS">${T.sns()}</nav>${S.site.footerNote ? `<p>${esc(S.site.footerNote)}</p>` : ""}${T.sample()}</div></footer>`, () => {
    let at = null;
    const write = () => {
      if (F && $("#fee")) { const l = F.lengths.find((x) => x.label === T.picked("len")), n = +T.picked("cnt"); $(".sm span").textContent = `${l.label} × 月${n}回`; $(".sm b").textContent = T.yen(l.price * n); }
      T.write("letter", [`${S.site.name} さま`, " ", "体験レッスンを申し込みたいです。", `通いたい時間：${at ? `${at.day}曜 ${at.time}` : "これから相談したいです"}`, F && `通う人：${T.picked("who")}`, F && `希望の長さと回数：${T.picked("len")}・月${T.picked("cnt")}回`, "お名前：", "ピアノの経験：", "弾いてみたい曲："], "体験レッスンの申し込み");
    };
    $$("[data-day]").forEach((b) => b.addEventListener("click", () => {
      const was = b.getAttribute("aria-pressed") === "true"; $$("[data-day]").forEach((x) => x.setAttribute("aria-pressed", "false"));
      at = was ? null : { day: b.dataset.day, time: b.dataset.time }; if (at) { b.setAttribute("aria-pressed", "true"); T.say(`${at.day}曜 ${at.time} を選びました。下の申し込みの文に入っています。`); } write();
    }));
    // スマホでは、曜日を1つずつ見せる
    const tb = $("table"), show = (i) => { tb.dataset.show = i; $$("tr", tb).forEach((r) => [...r.children].forEach((c, k) => c.classList.toggle("now", k === 0 || k === i + 1))); $$(".dt button").forEach((b, k) => b.setAttribute("aria-pressed", k === i)); };
    if (tb) { show(0); $$(".dt button").forEach((b, i) => b.addEventListener("click", () => show(i))); }
    T.onPick(write); write();
  });
})();
