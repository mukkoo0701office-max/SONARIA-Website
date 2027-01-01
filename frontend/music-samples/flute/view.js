/*
 * 6 フルートの講師 「練習の時間割型」
 * 型：ステッパー（選んだ分数を、練習の順番に割り付ける）／進行バー（いま吹いている段が満ちていく）／拍の針（メトロノーム）
 * 比喩：川べりの部屋で、銀の管に息が通る朝
 */
(() => {
  const { S, $, $$, br, esc } = T, H = S.hero, P = S.practice || {}, plans = T.list(P.plans), mins = T.list(P.minutes), clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

  T.start(`
  <header class="bar">${T.name()}<nav class="row" aria-label="メニュー">${plans.length ? `<a href="#practice">${esc(P.nav)}</a>` : ""}${T.nav(["courses", "intro", "first", "events", "cta"])}</nav></header>
  <main id="main">
    <section class="top1"><div class="ph">${T.img(H, { eager: true, mute: true })}</div><div class="tt"><h1>${br(H.title)}</h1><div><p>${br(H.lead)}</p><p class="go">${T.button(H.button)}${T.sample()}</p></div></div></section>

    ${plans.length && mins.length ? `<section id="practice" class="prac"><div class="ask"><h2>${br(P.heading)}</h2><p>${br(P.lead)}</p>${T.pick("min", "使える時間", mins.map((m) => ({ value: m, label: `${m}分` })), { on: mins[Math.min(1, mins.length - 1)] })}${plans.length > 1 ? T.pick("plan", "直したい所", plans.map((p) => p.name)) : ""}
      <div class="beat"><button type="button" class="hit" aria-pressed="false"><span class="dot" aria-hidden="true"></span><b>拍を鳴らす</b></button><p class="bpm"><button type="button" data-t="-4" aria-label="遅くする">−</button><output aria-live="polite"><b></b> <span>拍／分</span></output><button type="button" data-t="4" aria-label="速くする">＋</button></p></div></div>
      <div class="day"><div class="dh"><p class="left"><b></b><span></span></p><button type="button" class="btn run">練習を始める</button></div><ol></ol></div></section>` : ""}

    ${T.has("courses") ? `<section id="courses" class="course"><div class="ch"><h2>${br(S.courses.heading)}</h2><p>${br(S.courses.lead)}</p></div><ul>${T.items("courses").map((c) => `<li><h3>${br(c.title)}</h3><div><p class="wh">${esc(c.who)}</p><p>${br(c.body)}</p></div><p class="pr"><b>${esc(c.price)}</b><span>1回 ${esc(c.length)}</span></p></li>`).join("")}</ul></section>` : ""}

    ${T.has("intro") ? `<section id="intro" class="intro"><h2>${br(S.intro.heading)}</h2><div>${T.paras(S.intro.body)}${S.intro.name ? `<p class="nm"><b>${esc(S.intro.name)}</b>${esc(S.intro.role)}</p>` : ""}</div></section>` : ""}

    ${T.has("first") ? `<section id="first" class="first">${T.img(S.first)}<div><h2>${br(S.first.heading)}</h2><dl>${T.items("first").map((x) => `<div><dt>${esc(x.title)}</dt><dd>${br(x.body)}</dd></div>`).join("")}</dl></div></section>` : ""}

    ${T.has("events") ? `<section id="events" class="events"><h2>${br(S.events.heading)}</h2><ul>${T.byDate(T.items("events")).map((e) => { const d = T.date(e.date); return `<li><time datetime="${d.iso}">${d.iso ? `<b>${d.m}<i>月</i>${d.d}<i>日</i></b><span>${d.w}曜　${esc(e.time)}</span>` : esc(e.date)}</time><div><h3>${br(e.title)}</h3><p class="ed">${br(e.body)}</p></div><p class="ep"><span>${esc(e.place)}</span><span>${esc(e.price)}</span>${T.cal(e)}</p></li>`; }).join("")}</ul></section>` : ""}

    ${T.has("cta") ? `<section id="cta" class="cta"><div><h2>${br(S.cta.heading)}</h2><p>${br(S.cta.body)}</p>${T.pick("age", "通う方", S.cta.ages)}${T.pick("has", "楽器", S.cta.has)}</div>${T.letter("letter", { heading: "体験の申し込み" })}</section>` : ""}
  </main>
  <footer>${T.big()}<div class="fl"><p>${T.info()}</p><nav aria-label="SNS">${T.sns()}</nav>${T.sample()}</div></footer>`, () => {
    // 申し込みの文
    const write = () => T.write("letter", [`${S.site.name} さま`, " ", "体験レッスンを申し込みます。", `通う方：${T.picked("age")}`, `楽器：${T.picked("has")}`, "希望の曜日と時間：", "吹いてみたい曲：", "お名前："], "体験レッスンの申し込み");
    if (!plans.length || !mins.length) { T.onPick(write); write(); return; }

    // 時間割：選んだ分数を share の割合で分け、1分ずつ端数を配る
    let steps = [], at = 0, left = 0, run = null, bpm = 60;
    const plan = () => plans.find((p) => p.name === T.picked("plan")) || plans[0], ol = $(".day ol"), btn = $(".run"), show = () => {
      $(".left b").textContent = clock(run || left < steps[at]?.sec ? left : steps.reduce((a, s) => a + s.sec, 0)); $(".left span").textContent = run || left < steps[at]?.sec ? `${at + 1}つ目：${steps[at].title}` : `${steps.length}つの練習`;
      $$("li", ol).forEach((l, i) => { l.classList.toggle("now", i === at && (!!run || left < steps[at].sec)); l.classList.toggle("done", i < at); l.style.setProperty("--p", i < at ? 1 : i > at ? 0 : 1 - left / steps[i].sec); });
    };
    const stop = () => { clearInterval(run); run = null; btn.textContent = left < steps[at]?.sec || at ? "続きから" : "練習を始める"; };
    const make = () => {
      if (run) stop();
      const p = plan(), m = +T.picked("min"), sum = p.steps.reduce((a, s) => a + s.share, 0), raw = p.steps.map((s) => (m * s.share) / sum), n = raw.map((x) => Math.max(1, Math.floor(x))); let rest = m - n.reduce((a, b) => a + b, 0);
      [...raw.keys()].sort((a, b) => (raw[b] % 1) - (raw[a] % 1)).forEach((i) => { if (rest > 0) { n[i]++; rest--; } });
      steps = p.steps.map((s, i) => ({ ...s, min: n[i], sec: n[i] * 60 })); at = 0; left = steps[0].sec; btn.textContent = "練習を始める";
      ol.innerHTML = steps.map((s) => `<li style="--n:${s.min}"><p class="mn"><b>${s.min}</b>分</p><div><h3>${esc(s.title)}</h3><p>${br(s.body)}</p></div></li>`).join(""); tempo(p.tempo || 60); show();
    };
    btn.addEventListener("click", () => {
      if (run) { stop(); show(); return; }
      if (at >= steps.length) make();
      btn.textContent = "ひと休み"; let end = Date.now() + left * 1000;
      run = setInterval(() => { left = Math.max(0, (end - Date.now()) / 1000); if (!left) { if (++at < steps.length) { left = steps[at].sec; end = Date.now() + left * 1000; ring(1320, .25); T.say(`次は「${steps[at].title}」です。`); } else { ring(1320, .4); at = 0; left = steps[0].sec; stop(); btn.textContent = "練習を始める"; T.say("きょうの練習は、おしまいです。"); } } show(); }, 250); show();
    });

    // 拍の音：少し先の拍まで予約して鳴らす（画面の動きが遅れても、拍はずれない）
    let ac = null, tick = null, next = 0, beat = 0; const hit = $(".hit"), dot = $(".dot");
    const ring = (f, len = .05, when) => { try { ac = ac || new AudioContext(); const t = when ?? ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.type = "triangle"; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.32, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + .02); } catch {} };
    const tempo = (n) => { bpm = Math.min(168, Math.max(40, n)); $(".bpm output b").textContent = bpm; dot.style.setProperty("--bt", `${60 / bpm}s`); };
    const beatOff = () => { clearInterval(tick); tick = null; hit.setAttribute("aria-pressed", false); $("b", hit).textContent = "拍を鳴らす"; };
    hit.addEventListener("click", async () => {
      if (tick) return beatOff();
      try { ac = ac || new AudioContext(); await ac.resume(); } catch { return T.say("このブラウザでは、拍の音を鳴らせません。"); }
      next = ac.currentTime + .06; beat = 0; hit.setAttribute("aria-pressed", true); $("b", hit).textContent = "拍を止める";
      tick = setInterval(() => { while (next < ac.currentTime + .12) { ring(beat++ % 4 ? 880 : 1320, .05, next); next += 60 / bpm; } }, 25);
    });
    document.addEventListener("visibilitychange", () => document.hidden && tick && beatOff());
    $$("[data-t]").forEach((b) => b.addEventListener("click", () => tempo(bpm + +b.dataset.t)));
    T.onPick((id) => (/min|plan/.test(id) ? make() : write()));
    make(); write();
  });
})();
