/*
 * 音楽家向けのひな形10個で共通の部品です。ふだんは直しません（直すのは content.js だけ）。
 * content.js の内容（window.SITE）を読み、色・写真・日付・詳細の小窓・横送りをまとめて受け持ちます。
 */
(() => {
  // 「第3番」「1,000円・仮」「2〜4文」「ソナタ」のような短いまとまりは、途中で行を変えない（見えない印でつなぐ）
  const TIE = "\u2060", tie = (v) => typeof v === "string" ? (/^(images\/|https?:|#)/.test(v) ? v : v.replace(/第\d+(?:番|楽章|組曲|回|ポジション)(?:より)?|[\d,]+円(?:・仮)?|\d+(?:〜\d+)?(?:か月|時間|小節|楽章|[曲分回歳席人年月日本文枚拍])|「[^」\n]{2,9}」|『[^』\n]{2,9}』|[ァ-ヴー]{3,9}/g, (m) => [...m].join(TIE))) : Array.isArray(v) ? v.map(tie) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, tie(x)])) : v;
  const untie = (v) => String(v).replaceAll(TIE, "");
  const S = tie(window.SITE);
  const T = (window.T = { S }), store = [];
  const root = document.documentElement;
  T.$ = (q, r = document) => r.querySelector(q);
  T.$$ = (q, r = document) => [...r.querySelectorAll(q)];
  T.still = matchMedia("(prefers-reduced-motion: reduce)").matches; // 動きを減らす設定

  // 文字を安全に表示する。改行（\n）は <br> に
  T.esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  T.br = (v) => T.esc(Array.isArray(v) ? v.join("\n") : v).replace(/\n/g, "<br>");
  T.list = (v) => (Array.isArray(v) ? v.filter((x) => x && (typeof x !== "object" || Object.values(x).some(Boolean))) : v ? [v] : []);
  T.items = (key) => T.list(S[key]?.items);
  T.paras = (v) => T.list(v).map((p) => `<p>${T.br(p)}</p>`).join("");
  const safe = (u) => (/^(https?:|mailto:|tel:|#|\.|\/|[\w-]+(\/|\.))/i.test(u || "") && !/^javascript:/i.test(u) ? u : "");

  // 色。地の色から、上に乗せる文字の色を自動で決める
  const lum = (h) => {
    const n = (h || "#888").replace("#", "");
    const f = n.length === 3 ? [...n].map((c) => c + c).join("") : n;
    return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0);
  };
  T.ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  T.on = (bg) => { // 白か濃い色か、読みやすい方
    const dark = S.design.textOnLight || "#15171c";
    return T.ratio(bg, "#ffffff") >= 4.5 || T.ratio(bg, "#ffffff") >= T.ratio(bg, dark) ? "#ffffff" : dark;
  };
  for (const [k, v] of Object.entries(S.design.colors)) {
    if (!v) continue;
    root.style.setProperty(`--${k}`, v);
    root.style.setProperty(`--on-${k}`, T.on(v));
  }

  // 写真。無いとき・読めないときは、題名を組んだ色の面に替わる
  const blank = (o, mute) => `<span class="blank${mute ? " mute" : ""}"${mute ? ' aria-hidden="true"' : ""} style="--c:${T.esc(o.color || "var(--main)")};--t:${o.color ? T.on(o.color) : "var(--on-main)"}"><b>${T.esc(o.title || S.site.name)}</b></span>`;
  // mute：上に題名が重なる所では、色の面だけにする
  T.img = (o, { eager = false, cls = "", mute = false } = {}) =>
    safe(o?.image)
      ? `<img class="${cls}" src="${T.esc(o.image)}" alt="${T.esc(o.alt)}" width="1600" height="900" ${eager ? 'fetchpriority="high"' : 'loading="lazy"'} decoding="async" draggable="false"${o.focus ? ` style="object-position:${T.esc(o.focus)}"` : ""} data-blank="${T.esc(blank(o, mute))}">`
      : blank(o || {}, mute);
  document.addEventListener("error", (e) => { const i = e.target; if (i.dataset?.blank) i.outerHTML = i.dataset.blank; }, true);

  // 日付
  T.date = (v) => {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v || "");
    if (!m) return { y: "", m: "", d: "", w: "", iso: "", text: v || "", past: false };
    const t = new Date(+m[1], m[2] - 1, +m[3]), now = new Date(), two = (n) => String(+n).padStart(2, "0");
    return { y: +m[1], m: +m[2], d: +m[3], w: "日月火水木金土"[t.getDay()], day: t.getDay(), iso: `${m[1]}-${two(m[2])}-${two(m[3])}`, text: `${+m[1]}年${+m[2]}月${+m[3]}日`, past: t < new Date(now.getFullYear(), now.getMonth(), now.getDate()) };
  };

  // 見本のあいだだけ：日付が古くなったら、曜日はそのままで4週間ずつ先へずらす。予定は「過ぎた物が無い」まで、お知らせは「きょうより先にならない」まで
  if (S.site.sample) {
    const day = 864e5, two = (n) => String(n).padStart(2, "0"), utc = (v) => { const d = T.date(v); return Date.UTC(d.y, d.m - 1, d.d); }, now = new Date(), today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
    const move = (key, base, round) => {
      const l = T.items(key).filter((e) => T.date(e.date).iso), n = l.length ? round((today - base(...l.map((e) => utc(e.date)))) / (28 * day)) : 0;
      if (n > 0) l.forEach((e) => { const t = new Date(utc(e.date) + n * 28 * day); e.date = `${t.getUTCFullYear()}-${two(t.getUTCMonth() + 1)}-${two(t.getUTCDate())}`; });
    };
    move("events", Math.min, Math.ceil); move("news", Math.max, Math.floor);
  }

  // 日付の順（同じ日は時刻の順）に並べる。過ぎたもの・日付の無いものは後ろ
  T.byDate = (list) => { const k = (e) => { const d = T.date(e.date); return `${d.past ? 1 : 0}${d.iso || "9999"} ${String(e.time || "").padStart(5, "0")}`; }; return [...list].sort((a, b) => k(a).localeCompare(k(b))); };

  // 押したときの行き先。url があればそこへ、無ければ詳しい内容の小窓を開く
  T.open = (o, inner, cls = "") => {
    const u = safe(o.url);
    if (u) return `<a class="${cls}" href="${T.esc(u)}"${/^https?:/.test(u) ? ' target="_blank" rel="noopener"' : ""}>${inner}</a>`;
    // 開いても題名しか無いものは、押せない表示にする（見本のあいだは案内文が出る）
    if (!S.site.sample && ![o.body, o.lead, o.image, o.note, o.place, o.meta, o.date].some((x) => T.list(x).length)) return /\bbtn\b/.test(cls) ? "" : `<div class="${cls}">${inner}</div>`;
    store.push(o);
    return `<button type="button" class="${cls}" data-more="${store.length - 1}">${inner}</button>`;
  };
  // 行き先の無いボタンは、見本のあいだだけ説明つきで出し、公開後は出さない
  const NOTE = "ここに行き先（ページ・申込フォーム・メールなど）をつなぎます。";
  T.button = (b, cls = "btn") => (b?.label && (safe(b.url) || S.site.sample) ? T.open({ title: b.label, note: NOTE, ...b }, `<span>${T.esc(b.label)}</span>`, cls) : "");
  T.contact = (cls = "btn") => {
    const b = S.cta?.button; if (!b?.label) return "";
    return T.button({ ...b, url: b.url || (S.business.email ? `mailto:${S.business.email}` : "") }, cls);
  };
  const dlg = document.createElement("dialog");
  dlg.className = "more"; dlg.setAttribute("aria-labelledby", "more-t");
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-more]");
    if (b) {
      const o = store[b.dataset.more], d = T.date(o.date);
      dlg.innerHTML = `<form method="dialog"><button class="more-x" aria-label="閉じる"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19"/></svg></button></form>
        ${o.image ? `<div class="more-i">${T.img(o, { eager: true })}</div>` : ""}
        <div class="more-b"><h2 id="more-t">${T.br(o.title)}</h2>
        ${[o.kind, o.meta, d.iso && `${d.text}（${d.w}）${o.time ? ` ${o.time}${o.end ? `〜${o.end}` : ""}` : ""}`, o.place, o.status].filter(Boolean).length ? `<p class="more-m">${[o.kind, o.meta, d.iso && `${d.text}（${d.w}）${o.time ? ` ${o.time}${o.end ? `〜${o.end}` : ""}` : ""}`, o.place, o.status].filter(Boolean).map((x) => `<span>${T.esc(x)}</span>`).join("")}</p>` : ""}
        ${T.paras(o.body || o.lead || (o.note ? "" : S.site.sample ? "ここに詳しい説明が入ります。" : ""))}${o.note ? `<p class="more-n">${T.esc(o.note)}</p>` : ""}</div>`;
      dlg.showModal();
    } else if (e.target === dlg) dlg.close();
  });

  // 節があるときだけ描く。中身が空なら丸ごと消える
  T.has = (key) => { const s = S[key]; return !!s && (Array.isArray(s.items) ? T.items(key).length > 0 : !!(s.heading || s.title || T.list(s.body).length)); };
  T.nav = (keys = ["works", "events", "services", "intro", "news", "cta"]) =>
    keys.filter((k) => T.has(k) && (S[k].nav || S[k].heading)).map((k) => `<a href="#${k}">${T.esc((S[k].nav || S[k].heading).replace(/\n/g, ""))}</a>`).join("");
  T.sample = () => (S.site.sample ? `<span class="sample">${T.esc(S.site.sample)}</span>` : "");
  T.sns = () => T.list(S.sns).filter((s) => safe(s.url) || S.site.sample).map((s) => T.open({ title: s.label, note: NOTE, url: s.url }, T.esc(s.label), "sns")).join("");
  T.info = () => {
    const b = S.business, a = b.address || {};
    return [
      [a.postalCode && `〒${a.postalCode}`, [a.region, a.city, a.street].filter(Boolean).join("")].filter(Boolean).join(" "),
      b.phone, b.email, T.list(b.hours).map((h) => `${h.day} ${h.time}`).join("／"), b.hoursNote,
    ].filter(Boolean).map((x) => `<span>${T.esc(x)}</span>`).join("");
  };
  T.head = (key, cls = "") => (S[key].heading ? `<div class="head ${cls}"><h2>${T.br(S[key].heading)}</h2>${S[key].lead ? `<p>${T.br(S[key].lead)}</p>` : ""}</div>` : "");
  T.kinds = (key) => [...new Set(T.items(key).map((i) => i.kind).filter(Boolean))];

  // 横送り：指・つかんで引く・矢印ボタン・左右の矢印キー
  T.rail = (el, { onChange } = {}) => {
    if (!el) return {};
    const kids = () => [...el.children].filter((c) => !c.hidden);
    let cur = 0, tick;
    const mid = (c) => c.offsetLeft + c.offsetWidth / 2;
    const near = () => { const x = el.scrollLeft + el.clientWidth / 2; return kids().reduce((b, c, i, a) => (Math.abs(mid(c) - x) < Math.abs(mid(a[b]) - x) ? i : b), 0); };
    const go = (i, smooth = true) => {
      const k = kids(); if (!k.length) return;
      i = (i + k.length) % k.length;
      el.scrollTo({ left: getComputedStyle(k[i]).scrollSnapAlign.includes("start") ? k[i].offsetLeft - parseFloat(getComputedStyle(el).scrollPaddingLeft || 0) : mid(k[i]) - el.clientWidth / 2, behavior: smooth && !T.still ? "smooth" : "instant" });
    };
    const page = (d) => el.scrollBy({ left: d * el.clientWidth * 0.8, behavior: T.still ? "instant" : "smooth" });
    el.addEventListener("scroll", () => { cancelAnimationFrame(tick); tick = requestAnimationFrame(() => { const n = near(); if (n !== cur) { cur = n; onChange?.(n); } }); }, { passive: true });
    el.tabIndex = 0;
    el.addEventListener("keydown", (e) => { if (e.target === el && /^Arrow(Left|Right)$/.test(e.key)) { e.preventDefault(); onChange ? go(cur + (e.key === "ArrowRight" ? 1 : -1)) : page(e.key === "ArrowRight" ? 1 : -1); } });
    // マウスでつかんで引く（指の操作はブラウザに任せる）
    let sx = null, sl = 0, moved = false;
    el.addEventListener("pointerdown", (e) => { if (e.pointerType === "mouse" && e.button === 0) { sx = e.clientX; sl = el.scrollLeft; moved = false; } });
    addEventListener("pointermove", (e) => { if (sx === null) return; if (!moved && Math.abs(e.clientX - sx) > 6) { moved = true; el.style.scrollSnapType = "none"; el.classList.add("grab"); } if (moved) el.scrollLeft = sl - (e.clientX - sx); });
    el.addEventListener("dragstart", (e) => e.preventDefault());
    addEventListener("pointercancel", () => { sx = null; el.classList.remove("grab"); el.style.scrollSnapType = ""; });
    addEventListener("pointerup", (e) => {
      if (sx === null) return; const dx = e.clientX - sx; sx = null; if (!moved) return;
      el.classList.remove("grab"); if (onChange) { const n = near(); go(n === cur && Math.abs(dx) > 40 ? cur - Math.sign(dx) : n); }
      setTimeout(() => { el.style.scrollSnapType = ""; moved = false; }, 420);
    });
    el.addEventListener("click", (e) => { if (moved) { e.preventDefault(); e.stopPropagation(); } }, true);
    return { go, page, get cur() { return cur; }, set cur(v) { cur = v; } };
  };
  T.arrows = (label = "") => `<span class="arrows"><button type="button" data-go="-1" aria-label="${label}前へ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 4l-8 8 8 8"/></svg></button><button type="button" data-go="1" aria-label="${label}次へ"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4l8 8-8 8"/></svg></button></span>`;

  // ===== 演奏する人・教える人のための部品 =====
  T.yen = (n) => `${Number(n || 0).toLocaleString("ja-JP")}円`;
  T.min = (n) => (n >= 60 ? `${Math.floor(n / 60)}時間${n % 60 ? `${n % 60}分` : ""}` : `${n}分`);
  T.flat = (v) => String(v || "").replace(/\n/g, "");
  // 公演をスマホ・パソコンのカレンダーに入れる（.ics のファイルを、その場で作って渡す）
  T.cal = (e, label = "カレンダーに入れる", cls = "cal") =>
    T.date(e.date).iso ? `<button type="button" class="${cls}" data-cal="${store.push(e) - 1}" aria-label="${T.esc(T.flat(e.title))}を${label}">${label}</button>` : "";
  const ics = (e) => {
    const two = (n) => String(n).padStart(2, "0"), d = T.date(e.date);
    const day = (n) => { const x = new Date(d.y, d.m - 1, d.d + n); return `${x.getFullYear()}${two(x.getMonth() + 1)}${two(x.getDate())}`; };
    const at = (v, plus = 0) => { const [h, m] = v.split(":").map(Number), k = h + plus; return `;TZID=Asia/Tokyo:${day(Math.floor(k / 24))}T${two(k % 24)}${two(m || 0)}00`; };
    const q = (v) => untie(T.list(v).join("\n")).replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");
    const when = e.time ? [`DTSTART${at(e.time)}`, `DTEND${e.end ? at(e.end) : at(e.time, 2)}`] : [`DTSTART;VALUE=DATE:${day(0)}`, `DTEND;VALUE=DATE:${day(1)}`];
    const id = [...T.flat(e.title)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//site//ja", "BEGIN:VTIMEZONE", "TZID:Asia/Tokyo", "BEGIN:STANDARD", "DTSTART:19700101T000000", "TZOFFSETFROM:+0900", "TZOFFSETTO:+0900", "END:STANDARD", "END:VTIMEZONE", "BEGIN:VEVENT",
      `UID:${d.iso}-${id}@site`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, "")}`, ...when, `SUMMARY:${q(T.flat(e.title))}`, `LOCATION:${q(e.place)}`, `DESCRIPTION:${q(e.body)}`, "END:VEVENT", "END:VCALENDAR"].join("\r\n");
  };
  // 画面の下に短い知らせを出す
  let sayT;
  T.say = (t) => {
    let n = T.$(".say");
    if (!n) { n = document.createElement("p"); n.className = "say"; n.setAttribute("role", "status"); document.body.append(n); }
    n.textContent = t; n.classList.add("on"); clearTimeout(sayT); sayT = setTimeout(() => n.classList.remove("on"), 3600);
  };
  document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-cal]"); if (!b) return;
    const o = store[b.dataset.cal], a = document.createElement("a"), u = URL.createObjectURL(new Blob([ics(o)], { type: "text/calendar" }));
    a.href = u; a.download = `${T.date(o.date).iso}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
    T.say("カレンダー用のファイルを保存しました。開くと予定に入ります。");
  });
  // 選ぶボタンの組（1つだけ／いくつでも）。変わるたびに fn(組の名前) を呼ぶ
  T.pick = (id, label, list, { many = false, on = many ? [] : list[0]?.value ?? list[0], cls = "" } = {}) =>
    `<fieldset class="pick ${cls}" data-pick="${id}"${many ? " data-many" : ""}><legend>${T.esc(label)}</legend><div>${list.map((o) => {
      const v = String(o.value ?? o), t = o.label ?? o;
      return `<button type="button" value="${T.esc(v)}" aria-pressed="${many ? on.includes(v) : v === String(on)}">${T.esc(t)}</button>`;
    }).join("")}</div></fieldset>`;
  T.untie = untie;
  T.picked = (id) => {
    const f = T.$(`[data-pick="${id}"]`), v = f ? T.$$("button", f).filter((b) => b.getAttribute("aria-pressed") === "true").map((b) => b.value) : [];
    return f && "many" in f.dataset ? v : v[0] || "";
  };
  T.onPick = (fn) => document.addEventListener("click", (e) => {
    const b = e.target.closest?.("[data-pick] button"); if (!b) return;
    const f = b.closest("[data-pick]");
    if ("many" in f.dataset) b.setAttribute("aria-pressed", b.getAttribute("aria-pressed") !== "true");
    else T.$$("button", f).forEach((x) => x.setAttribute("aria-pressed", x === b));
    fn(f.dataset.pick);
  });
  // 選んだ内容から、申し込み・依頼の文を組み立てて見せる。送るのは、コピーかメール（どこにも自動では送らない）
  T.letter = (id, { heading = "申し込みの文", hint = "選ぶと、ここに文ができます。" } = {}) =>
    `<div class="letter" id="${id}"><h3>${T.esc(heading)}</h3><pre aria-live="polite">${T.esc(hint)}</pre><p class="lb"><button type="button" class="btn copy">この文をコピーする</button>${S.business.email ? `<a class="btn mail" href="mailto:${T.esc(S.business.email)}">メールで送る</a>` : ""}</p>${S.site.sample ? `<p class="ln">見本なので、どこにも送信されません。公開するときに、受け取るメールやフォームにつなぎます。</p>` : ""}</div>`;
  T.write = (id, lines, subject = "") => {
    const b = document.getElementById(id); if (!b) return;
    const t = untie(lines.filter(Boolean).join("\n")), m = T.$(".mail", b); T.$("pre", b).textContent = t;
    if (m) m.href = `mailto:${S.business.email}?subject=${encodeURIComponent(untie(subject))}&body=${encodeURIComponent(t)}`;
  };
  document.addEventListener("click", async (e) => {
    const b = e.target.closest?.(".copy"); if (!b) return;
    const pre = T.$("pre", b.closest(".letter")); let ok = true;
    try { await navigator.clipboard.writeText(pre.textContent); } catch {
      const r = document.createRange(); r.selectNodeContents(pre); const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      try { ok = document.execCommand("copy"); } catch { ok = false; }
    }
    T.say(ok ? "コピーしました。メールやメッセージに貼り付けられます。" : "文を選んだ状態にしました。長押しか右クリックでコピーしてください。");
  });
  // 画面に入ったら1回だけ .in を付ける（見せ場の動き用）
  T.seen = (els, m = "0px 0px -18% 0px") => {
    const o = new IntersectionObserver((l) => l.forEach((x) => { if (x.isIntersecting) { x.target.classList.add("in"); o.unobserve(x.target); } }), { rootMargin: m });
    els.forEach((x) => x && o.observe(x));
  };

  // 文字の量に合わせて大きさを決めるための数（全角＝1、半角＝0.6）
  const wide = (s) => [...untie(s)].reduce((n, c) => n + (c.charCodeAt(0) < 256 ? 0.6 : 1), 0);
  T.fit = (v) => { const l = String(v || "").split("\n"); return `--l:${l.length};--k:${Math.max(1, ...l.map(wide)).toFixed(1)}`; };
  T.big = () => `<p class="big" aria-hidden="true" translate="no" style="${T.fit(S.site.name)}">${T.esc(S.site.name)}</p>`;
  T.name = () => `<a class="name" href="#top" style="${T.fit(S.site.name)}"><b translate="no">${T.esc(S.site.name)}</b>${S.site.nameSub ? `<i translate="no">${T.esc(S.site.nameSub)}</i>` : ""}</a>`;
  // 多いときは最初の n 件だけ出し、残りは押すと開く
  T.fold = (rows, n = 3) => `<ul>${rows.slice(0, n).join("")}</ul>${rows.length > n ? `<details class="fold"><summary>ほかの${rows.length - n}件を見る</summary><ul>${rows.slice(n).join("")}</ul></details>` : ""}`;

  // ページの題名・説明
  document.title = untie([S.site.name, S.site.nameSub].filter(Boolean).join("｜"));
  const meta = (n, v, p = "name") => { if (!v) return; const m = T.$(`meta[${p}="${n}"]`) || document.createElement("meta"); m.setAttribute(p, n); m.content = untie(v); document.head.append(m); };
  meta("description", S.site.description); meta("og:title", document.title, "property"); meta("og:image", S.site.ogImage, "property"); meta("theme-color", S.design.colors.base);
  if (S.site.noindex) meta("robots", "noindex");
  root.lang = S.site.lang || "ja";

  T.start = (html, after) => {
    const app = T.$("#top"); app.innerHTML = html;
    document.body.append(dlg); app.setAttribute("tabindex", "-1");
    T.$$("main > div", app).forEach((d) => d.children.length || d.remove()); // 中身が全部空の段は消す
    T.$$(".fl > *", app).forEach((d) => d.textContent.trim() || d.remove());
    T.$$(".bar nav a", app).forEach((a) => document.getElementById(a.hash.slice(1)) || a.remove()); // 行き先の無いメニューは出さない
    after?.(); root.classList.add("ready");
    if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  };
})();
