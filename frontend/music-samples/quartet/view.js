/*
 * 4 弦楽四重奏団 「演奏会の冊子型」
 * 型：見開き（左に曲の一覧、右に組み上がっていく冊子）／合計の砂時計バー（選んだ曲の長さが、持ち時間を満たしていく）
 * 比喩：開演前の席で開く、二つ折りのプログラム
 */
(() => {
  const { S, $, $$, br, esc } = T, H = S.hero, R = S.repertoire, rep = T.items("repertoire"), moods = [...new Set(rep.map((r) => r.mood).filter(Boolean))], M = T.items("members");

  T.start(`
  <header class="bar">${T.name()}<nav class="row" aria-label="メニュー">${T.nav(["members", "repertoire", "events", "cta"])}</nav></header>
  <main id="main">
    <section class="top1"><div class="ph">${T.img(H, { eager: true, mute: true })}</div>
      <div class="tt"><p class="en" lang="en" translate="no">${esc(S.site.nameSub)}</p><h1>${br(H.title)}</h1><p>${br(H.lead)}</p>${T.sample()}</div></section>

    ${M.length ? `<section id="members" class="mem"><h2>${br(S.members.heading)}</h2><div class="mi">${T.img(S.members)}</div><ul>${M.map((m) => `<li><p>${esc(m.part)}</p><h3>${esc(m.name)}</h3><p class="mb">${br(m.body)}</p></li>`).join("")}</ul></section>` : ""}

    ${rep.length ? `<section id="repertoire" class="rep">
      <div class="ls"><h2>${br(R.heading)}</h2><p>${br(R.lead)}</p>
        ${moods.length > 1 ? T.pick("mood", "場面でしぼる", ["すべて", ...moods]) : ""}
        <ul>${rep.map((r, i) => `<li data-m="${esc(r.mood)}"><button type="button" data-r="${i}" aria-pressed="false"><span>${esc(r.by)}</span><b>${esc(r.title)}</b><em>${r.min}分</em></button></li>`).join("")}</ul></div>
      <div class="bk"><div class="pg"><p class="en" lang="en" translate="no">Programme</p><h3>${esc(S.site.name)}</h3><ol class="pl" aria-live="polite"></ol>
        <div class="tm">${T.pick("lim", "持ち時間", R.limits.map((n) => ({ value: n, label: `${n}分` })), { on: R.limits[1] })}<p class="br"><i></i></p><p class="su"><b></b><span></span></p></div></div></div></section>` : ""}

    ${T.has("events") ? `<section id="events" class="events"><h2>${br(S.events.heading)}</h2><ul>${T.byDate(T.items("events")).map((e) => { const d = T.date(e.date); return `<li><time datetime="${d.iso}">${d.iso ? `<b>${d.d}</b><span>${d.y}年${d.m}月<br>${d.w}曜　${esc(e.time)}</span>` : esc(e.date)}</time><h3>${br(e.title)}</h3><p>${esc(e.place)}</p><p class="ed">${br(e.body)}</p><p class="ep">${esc(e.price)}</p>${T.cal(e)}</li>`; }).join("")}</ul></section>` : ""}

    ${T.has("cta") ? `<section id="cta" class="cta"><div><h2>${br(S.cta.heading)}</h2><p>${br(S.cta.body)}</p>${T.pick("place", "場所", S.cta.places)}</div>${T.letter("letter", { heading: "出演のお願い" })}</section>` : ""}
  </main>
  <footer><p class="fb" lang="en" translate="no" aria-hidden="true" style="${T.fit(S.site.nameSub || S.site.name)}">${esc(S.site.nameSub || S.site.name)}</p><div class="fl">${S.site.footerNote ? `<p>${esc(S.site.footerNote)}</p>` : ""}<p>${T.info()}</p><nav aria-label="SNS">${T.sns()}</nav>${T.sample()}</div></footer>`, () => {
    let list = [];
    const draw = () => {
      const sum = list.reduce((n, i) => n + rep[i].min, 0), lim = +T.picked("lim"), over = sum > lim;
      const pl = $(".pl"); if (!pl) return;
      pl.innerHTML = list.length ? list.map((i, k) => `<li><span>${esc(rep[i].by)}</span><b>${esc(rep[i].title)}</b><em>${rep[i].min}分</em><p>${k ? `<button type="button" data-up="${k}" aria-label="${esc(rep[i].title)}を一つ上へ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 15l7-7 7 7"/></svg></button>` : ""}<button type="button" data-out="${k}" aria-label="${esc(rep[i].title)}を外す"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></p></li>`).join("") : `<li class="no">左の一覧から曲を選ぶと、ここに並びます。</li>`;
      $(".br i").style.transform = `scaleX(${Math.min(1, sum / lim)})`; $(".br").classList.toggle("over", over);
      $(".su b").textContent = T.min(sum); $(".su span").textContent = !sum ? "まだ選んでいません" : over ? `持ち時間を${sum - lim}分こえています` : sum > 40 && lim - sum < 15 ? "ちょうどよい長さです" : `あと${lim - sum}分入ります（曲間のお話や休憩も、この中に入ります）`;
      $$("[data-r]").forEach((b) => b.setAttribute("aria-pressed", list.includes(+b.dataset.r)));
      T.write("letter", [`${S.site.name} のみなさま`, " ", "演奏のお願いでご連絡しました。", `場所：${T.picked("place")}`, `持ち時間：${lim}分`, list.length ? `お願いしたい曲（合計 約${T.min(sum)}）：\n${list.map((i) => `　${rep[i].by}　${rep[i].title}`).join("\n")}` : "曲：相談して決めたいです", "日にち：", "お名前："], "演奏のお願い");
    };
    $$("[data-r]").forEach((b) => b.addEventListener("click", () => { const i = +b.dataset.r; list = list.includes(i) ? list.filter((x) => x !== i) : [...list, i]; draw(); }));
    $(".pl")?.addEventListener("click", (e) => { const u = e.target.closest("[data-up]"), o = e.target.closest("[data-out]"); if (u) { const k = +u.dataset.up; [list[k - 1], list[k]] = [list[k], list[k - 1]]; } else if (o) list.splice(+o.dataset.out, 1); else return; draw(); });
    T.onPick((id) => { if (id === "mood") { const m = T.picked("mood"); $$("[data-m]").forEach((l) => (l.hidden = m !== "すべて" && l.dataset.m !== m)); } else draw(); });
    if (S.site.sample) list = [0, 7].filter((i) => rep[i]); // 見本のあいだは、2曲入れた状態で見せる
    draw(); if (!rep.length) T.write("letter", [`${S.site.name} のみなさま`, " ", "演奏のお願いでご連絡しました。", "日にち：", "場所："]);
  });
})();
