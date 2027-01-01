/* =====================================================================
   貯めた音を、音楽制作ソフトの音源ファイルに書き出す（STRAURA で足した部分。tools/pyoko-synth/bank.js）
   ・音は、画面で鳴らすのと同じ audio()・noteOn() を、録音用の場所（OfflineAudioContext）で動かして作る。式を二重に持たない
   ・素の音と、ひびき（ディレイ・リバーブ）を別の層に分けて取る。鍵盤を離したとき、素の音はすぐ止まり、ひびきだけが残る
   ・のばす音は、くり返しの長さ L に、音の高さ・ゆれの速さ・ざらざらの周期を全部そろえてから鳴らす。つなぎ目の前と後が同じ波になる
   ・最後の音量おさえ（コンプレッサー）は通さない。和音のつぶれ方は、使う側のソフトで決められるように残す
   ===================================================================== */
var BANK_CTX = null; /* audio() が、これがあれば録音用の場所として使う（sync.py が差し替える） */
const BK = (() => {
  const SR = 48000, LO = 24, HI = 108, HEAD = 144; /* HEAD：noteOn が音を出し始めるまでの 0.003 秒 */
  const q128 = x => Math.max(1, Math.round(x / 128)) * 128;

  /* ---------- 音色の読み取り ---------- */
  const tidy = p => { const q = JSON.parse(JSON.stringify(p)); q.slots = q.slots.slice(0, 8).map(slot); while (q.slots.length < 8) q.slots.push(OFF()); const f = fxD(); for (const k in f) Object.assign(f[k], (q.fx || {})[k]); q.fx = f; q.lfo = Object.assign(lfoD(), q.lfo || {}); return q };
  /* modTo・heard は、いま画面にある音色（S.patch）を見る。別の音色を調べる間だけ入れ替える */
  const within = (p, a4, fn) => { const k = [S.patch, S.a4]; S.patch = p; if (a4) S.a4 = a4; try { return fn() } finally { S.patch = k[0]; S.a4 = k[1] } };

  /* 鳴り方：のばせる音か、落ち着くまで何秒か、離してから何秒で消えるか */
  function timing(p) {
    return within(p, 0, () => {
      const all = p.slots.map((s, i) => ({ s, i, m: modTo(i) })).filter(x => x.s.on && heard(x.s) && x.s.vol > 0), car = all.filter(x => x.m < 0), mod = all.filter(x => x.m >= 0);
      const sum = f => car.reduce((t, x) => t + f(x.s), 0), D = s => Math.max(.01, s.d), A = s => Math.max(.002, s.a), R = s => Math.max(.02, s.r);
      const sus = sum(s => s.vol * s.s), loop = sus > .004 * Math.max(1e-9, sum(s => s.vol));
      const left = (s, t) => (1 - s.s) * Math.exp(-Math.max(0, t - A(s)) / (D(s) / 3));
      let lead = Math.max(.12, ...all.map(x => A(x.s) + .03));
      while (lead < 10 && (sum(s => s.vol * left(s, lead)) > .03 * sus || car.some(x => x.s.ft !== 'off' && Math.abs(x.s.fe) * left(x.s, lead) > 30) || mod.some(x => x.s.mdep * x.s.vol * left(x.s, lead) > .008))) lead += .02;
      const one = Math.min(12, Math.max(.1, ...car.map(x => A(x.s) + D(x.s) / 3 * Math.log(6000))));
      /* 離してから 30 デシベル下がるまでの時間（複数の音のもとをまとめて） */
      const e = (s, t) => s.vol * Math.max(s.s, loop ? 0 : .3) * Math.exp(-4 * t / R(s)), e0 = sum(s => e(s, 0)) || 1;
      let t30 = .01; while (t30 < 8 && sum(s => e(s, t30)) / e0 > .0316) t30 += .005;
      const F = p.fx, rv = F.rv.on && F.rv.mix > 0, dl = F.dl.on && F.dl.mix > 0, fb = clamp(F.dl.fb, 0, .85);
      const echo = (db) => F.dl.time * (1 + (fb > .02 ? Math.log(db) / Math.log(fb) : 0));
      const w30 = Math.max(rv ? .67 * F.rv.size : 0, dl ? echo(.0316) : 0) + t30;
      return { loop, lead, one, t30, w30, wet: rv || dl, wlead: Math.min(10, lead + Math.max(rv ? .6 * F.rv.size : 0, dl ? echo(.06) : 0)), wone: Math.min(14, one + Math.max(rv ? F.rv.size : 0, dl ? echo(.003) : 0)), noise: all.some(x => x.s.wave === 'noise') }
    })
  }
  /* ゆれの速さ：音にかかっているものだけ */
  function rates(p) { const L = p.lfo, r = []; if (L.on && (L.pitch || L.amp || L.flt || L.pan)) r.push(L.rate); if (p.fx.ch.on && p.fx.ch.mix > 0) r.push(.7); return r }
  /* 音のもとの高さ（ヘルツ）。noteOn と同じ計算 */
  const cents = (s, k, n) => s.fine + (n > 1 ? s.det * (k / (n - 1) * 2 - 1) : 0);
  const count = s => clamp(Math.round(s.uni), 1, 5);

  /* くり返しの長さ L を選ぶ：高さと速さのずれがいちばん小さく、なるべく短いもの */
  function loopLen(p, note, a4, t) {
    return within(p, a4, () => {
      const fs = []; p.slots.forEach(s => { if (!s.on || !heard(s) || !(s.vol > 0) || s.wave === 'noise') return; const n = count(s), f = hz(note + s.oct * 12 + s.semi); for (let k = 0; k < n; k++) { const x = f * Math.pow(2, cents(s, k, n) / 1200); if (x < SR / 2) fs.push([x, s.vol / n]) } });
      const W = fs.reduce((a, x) => a + x[1], 0) || 1, rs = rates(p), slow = rs.length ? 1 / Math.min(...rs) : 0;
      const min = t.noise ? 2.6 : .5, max = clamp(slow * 1.1, 6, 12); let best = 1e99, L = q128(min * SR);
      for (let n = q128(min * SR); n <= max * SR; n += 128) {
        const T = n / SR; let c = .35 * T;
        for (const r of rs) { const k = Math.round(r * T); if (!k) { c += 1e6; continue } c += Math.pow((k / T - r) / r / .03, 2) }
        for (const [f, v] of fs) { const k = Math.round(f * T); if (!k) { c += 1e3; continue } const d = k / T - f; c += v / W * (Math.pow(d / .1, 2) + Math.pow(1731 * d / f / .8, 2)); if (c > best) break }
        if (c < best) { best = c; L = n }
      }
      return L
    })
  }

  /* ---------- 1つの鍵盤の音を作る ---------- */
  /* ゆれ（ビブラート）は「セント」でかかるので、ならすと少しだけ高くなる。そのぶんを先に引いておく */
  function lift(shape, c) { if (!c) return 1; let t = 0; const N = 720; for (let i = 0; i < N; i++) { const x = (i + .5) / N, w = shape === 'tri' ? 1 - 4 * Math.abs(x - .5) : shape === 'sq' ? (x < .5 ? 1 : -1) : shape === 'saw' ? 2 * x - 1 : Math.sin(2 * Math.PI * x); t += Math.pow(2, c * w / 1200) } return t / N }
  function white(n) { const a = new Float32Array(n); let m = 0; for (let i = 0; i < n; i++) m += a[i] = Math.random() * 2 - 1; m /= n; for (let i = 0; i < n; i++) a[i] -= m; return a }
  async function render(p, note, o) {
    const { a4, frames, L, wet, memo } = o, N = wet ? 4 : 2, AC = window.OfflineAudioContext || window.webkitOfflineAudioContext, ctx = new AC(N, frames + HEAD, SR);
    /* 画面で鳴っている音の部品を脇に置き、録音用の部品に入れ替える。途中で待たないので、弾いている音とは混ざらない */
    const keep = { C, G, voices, noiseBuf, rvSize, patch: S.patch, a4: S.a4 };
    try {
      C = null; G = {}; voices = []; S.patch = p; S.a4 = a4; pwCache.clear(); rvSize = memo.rv ? p.fx.rv.size : 0; BANK_CTX = ctx;
      audio();
      if (memo.rv) G.rv.buffer = memo.rv; else memo.rv = G.rv.buffer; /* 余韻の型は、全部の鍵盤で同じものを使う */
      const T = L / SR, near = f => L ? Math.round(f * T) / T : f;
      if (p.slots.some(s => s.on && s.wave === 'noise')) { const n = L || SR * 3; noiseBuf = ctx.createBuffer(1, n, SR); noiseBuf.getChannelData(0).set(white(n)) }
      G.chL.frequency.value = near(.7);
      G.lfo.frequency.cancelScheduledValues(0); G.lfo.frequency.setValueAtTime(near(p.lfo.rate), 0);
      G.pre.disconnect(G.lim); G.dlW.disconnect(); G.rvW.disconnect(); G.an.disconnect();
      const mg = ctx.createChannelMerger(N), tap = (src, at) => { const g = ctx.createGain(), sp = ctx.createChannelSplitter(2); g.channelCount = 2; g.channelCountMode = 'explicit'; src.forEach(x => x.connect(g)); g.connect(sp); sp.connect(mg, 0, at); sp.connect(mg, 1, at + 1) };
      tap([G.pre], 0); if (wet) tap([G.dlW, G.rvW], 2);
      mg.connect(ctx.destination);
      const v = noteOn(note), up = lift(p.lfo.shape, lfoAmt().p);
      if (L) v.parts.forEach(q => { const s = q.s; if (s.wave === 'noise') { q.srcs.forEach(b => { b.loopStart = 0; b.loopEnd = T }); return }
        const f = hz(note + s.oct * 12 + s.semi), n = q.srcs.length; q.srcs.forEach((x, k) => { x.detune.value = 0; x.frequency.value = near(f * Math.pow(2, cents(s, k, n) / 1200)) / up }) });
    } finally { ({ C, G, voices, noiseBuf, rvSize } = keep); S.patch = keep.patch; S.a4 = keep.a4; BANK_CTX = null; pwCache.clear() }
    const b = await ctx.startRendering(), ch = i => b.getChannelData(i).slice(HEAD);
    return { dry: [ch(0), ch(1)], wet: wet ? [ch(2), ch(3)] : null }
  }

  /* くり返しの所を整える。L にそろえた音は前と後が同じ波なので、重ねても音が痩せない。落ち着ききっていない残りだけが、なめらかにつながる */
  function seam(chs, lead, L) {
    const end = lead + L, X = Math.floor(Math.min(L, lead) * .45), tail = 64;
    return chs.map(a => { const y = new Float32Array(end + tail); y.set(a.subarray(0, end)); for (let i = 0; i < X; i++) { const w = (i + 1) / X; y[end - X + i] = a[end - X + i] * (1 - w) + a[lead - X + i] * w } for (let i = 0; i < tail; i++) y[end + i] = y[lead + i]; return y })
  }
  /* のばさない音：聞こえなくなった後ろを切り、最後をなめらかに消す */
  function trim(chs) {
    let pk = 0; chs.forEach(a => { for (let i = 0; i < a.length; i++) { const x = Math.abs(a[i]); if (x > pk) pk = x } });
    let n = 0; chs.forEach(a => { let i = a.length - 1; while (i > n && Math.abs(a[i]) < pk * .00025) i--; n = Math.max(n, i) });
    n = Math.min(chs[0].length, Math.max(n + 480, 2400)); const fade = Math.min(1440, n >> 1);
    return chs.map(a => { const y = a.slice(0, n); for (let i = 0; i < fade; i++) y[n - 1 - i] *= i / fade; return y })
  }
  const same = (a, b) => { for (let i = 0; i < a.length; i++) if (Math.abs(a[i] - b[i]) > 1e-6) return false; return true };
  const peak = a => { let m = 0; for (let i = 0; i < a.length; i++) { const x = Math.abs(a[i]); if (x > m) m = x } return m };
  /* いちばん大きい 0.4 秒の、ならした大きさ（2乗） */
  function loud(chs) { const n = chs[0].length, w = Math.min(n, 19200), h = 4800; let m = 0; for (let s = 0; s + w <= n; s += h) { let t = 0; for (const a of chs) for (let i = s; i < s + w; i += 2) t += a[i] * a[i]; m = Math.max(m, t / (w / 2) / chs.length) } return m }

  /* ---------- 1つの音色を、鍵盤ごとに全部取る ---------- */
  const roots = st => { const r = []; for (let n = LO; n <= HI; n += st) r.push(n); return r };
  const span = (rs, i, st) => [i ? rs[i] - Math.floor((st - 1) / 2) : 0, i < rs.length - 1 ? rs[i + 1] - Math.floor((st - 1) / 2) - 1 : 127];
  /* o：{a4, step（何鍵ごとに取るか）, echo（ひびきを入れるか）, split（ひびきを別の層にするか）} */
  function plan(p0, o, skip = 1) {
    const p = tidy(p0), t = timing(p), wet = t.wet && o.echo, rs = roots(o.step), ws = roots(o.step * 2), split = wet && o.split;
    const jobs = rs.map((n, i) => { if (i % skip) return null; const w = wet && (!split || ws.includes(n)), L = t.loop ? loopLen(p, n, o.a4, t) : 0;
      const lead = Math.round((w && !split ? t.wlead : t.lead) * SR), wl = Math.round(t.wlead * SR);
      return { note: n, key: span(rs, i, o.step), wkey: w && split ? span(ws, ws.indexOf(n), o.step * 2) : null, wet: w, L, lead, wl, frames: L ? Math.max(lead, w ? wl : 0) + L : Math.round((w ? t.wone : t.one) * SR) } }).filter(Boolean);
    /* ファイルに入る点の数（おおよその重さの計算用。のばさない音は、切り詰める前の長さの 8 割とみる）。左右が同じ音は 1 つぶんだけ入る */
    const wide = p.slots.some(s => s.on && s.pan) || (p.lfo.on && p.lfo.pan > 0), mix = wet && !split, one = x => Math.round(x * SR * .8);
    const size = jobs.reduce((a, j) => a + (j.L ? j.lead + j.L : one(mix ? t.wone : t.one)) * (wide || mix ? 2 : 1) + (j.wkey ? 2 * (j.L ? j.wl + j.L : one(t.wone)) : 0), 0) * rs.length / jobs.length;
    return { p, t, split, jobs, size }
  }
  async function sample(p0, o, tick) {
    const { p, t, split, jobs } = plan(p0, o), memo = {}, out = []; let pk = 0, rms = 0;
    for (const j of jobs) {
      let top = 0; /* 素の音とひびきは、鳴るときに足される。山の高さも足して数える */
      const r = await render(p, j.note, { a4: o.a4, frames: j.frames, L: j.L, wet: j.wet, memo }), put = (chs, lead, key, layer, rel) => {
        let a = j.L ? seam(chs, lead, j.L) : trim(chs); if (layer !== 'wet' && same(a[0], a[1])) a = [a[0]];
        out.push({ note: j.note, key, layer, both: split && a.length < 2, chs: a, loop: j.L ? [lead, lead + j.L] : null, rel }); top += Math.max(...a.map(peak)); return j.note >= 36 && j.note <= 84 ? loud(a) : 0 };
      if (j.wet && !split) { r.dry.forEach((a, c) => { const w = r.wet[c]; for (let i = 0; i < a.length; i++) a[i] += w[i] }); rms = Math.max(rms, put(r.dry, j.lead, j.key, 'mix', t.t30 * .5 + t.w30 * .5)) }
      else { let e = put(j.wkey && j.L ? r.dry.map(a => a.subarray(0, j.lead + j.L)) : r.dry, j.lead, j.key, 'dry', t.t30); if (j.wkey) e += put(r.wet, j.wl, j.wkey, 'wet', t.w30); rms = Math.max(rms, e) }
      pk = Math.max(pk, top); if (tick) await tick()
    }
    /* 音量：音色どうしの大きさをそろえ（-18 デシベル）、1音では絶対に割れない高さ（-1 デシベル）で止める */
    const gain = Math.min(.126 / Math.sqrt(rms || 1e-12), .891 / (pk || 1e-6));
    return { zones: out, gain }
  }

  /* ---------- 名前：音楽制作ソフトで文字化けしないように、ローマ字にする ---------- */
  const KANA = 'あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda ぢji づzu でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo ぁa ぃi ぅu ぇe ぉo ゔvu'.split(' ').reduce((m, x) => (m[x[0]] = x.slice(1), m), {});
  const KANJI = { 音: 'oto', 鍵盤: 'kenban', 弦: 'gen', 笛: 'fue', 教会: 'kyokai', 明: 'aka', 水辺: 'mizube', 水: 'mizu', 鈴: 'suzu', 鐘: 'kane', 実験: 'jikken', 新: 'atara', 低: 'hiku', 高: 'taka', 太: 'futo', 細: 'hoso', 暗: 'kura', 光: 'hikari', 夜: 'yoru', 朝: 'asa', 夕: 'yu', 空: 'sora', 海: 'umi', 川: 'kawa', 星: 'hoshi', 月: 'tsuki', 風: 'kaze', 雨: 'ame', 雪: 'yuki', 森: 'mori', 花: 'hana', 夢: 'yume', 春: 'haru', 夏: 'natsu', 秋: 'aki', 冬: 'fuyu', 金: 'kin', 銀: 'gin', 歌: 'uta', 声: 'koe', 響: 'hibiki', 静: 'shizu', 氷: 'kori', 火: 'hi', 石: 'ishi', 鳥: 'tori', 虫: 'mushi', 雲: 'kumo', 波: 'nami', 泡: 'awa', 青: 'ao', 赤: 'aka', 白: 'shiro', 黒: 'kuro', 太鼓: 'taiko', 琴: 'koto', 小: 'chiisa', 大: 'oki', 神: 'kami', 宇宙: 'uchu', 電気: 'denki', 読: 'yo', 込: 'ko', 色: 'iro' };
  function roman(s) {
    s = String(s).normalize('NFKC').replace(/[ァ-ヴ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60)).replace(/ー/g, '');
    for (const k of Object.keys(KANJI).sort((a, b) => b.length - a.length)) s = s.split(k).join(' ' + KANJI[k] + ' ');
    s = s.replace(/([きしちにひみりぎじびぴ])([ゃゅょ])/g, (_, a, b) => { const r = KANA[a].slice(0, -1), v = { ゃ: 'a', ゅ: 'u', ょ: 'o' }[b]; return /(sh|ch|j)$/.test(r) ? r + v : r + 'y' + v });
    s = s.replace(/[ぁ-ゔ]/g, c => c === 'っ' ? '\u0001' : KANA[c] || '').replace(/\u0001(\w)/g, (_, c) => (c === 'c' ? 't' : c) + c).replace(/\u0001/g, '');
    s = s.replace(/[^A-Za-z0-9 _-]/g, ' ').replace(/\s+/g, ' ').trim();
    return s ? s[0].toUpperCase() + s.slice(1) : 'Pyoko'
  }
  const label = (name, i, n) => (n > 1 ? String(i + 1).padStart(2, '0') + ' ' : '') + roman(name);

  /* ---------- SoundFont 2（1つのファイルに、貯めた音が全部入る） ---------- */
  const ascii = (s, n) => { const a = new Uint8Array(n); for (let i = 0; i < Math.min(n - 1, s.length); i++) a[i] = s.charCodeAt(i) & 127; return a };
  const chunk = (id, parts) => { let n = 0; parts.forEach(p => n += p.byteLength !== undefined ? p.byteLength : p.size); const h = new DataView(new ArrayBuffer(8)); for (let i = 0; i < 4; i++) h.setUint8(i, id.charCodeAt(i)); h.setUint32(4, n, true); return [h.buffer, ...parts, ...(n & 1 ? [new Uint8Array(1)] : [])] };
  const sizeOf = parts => parts.reduce((a, p) => a + (p.byteLength !== undefined ? p.byteLength : p.size), 0);
  const four = s => Uint8Array.from(s, c => c.charCodeAt(0));
  const tc = s => clamp(Math.round(1200 * Math.log2(Math.max(.001, s))), -12000, 8000);
  function table(rows, width, fill) { const b = new ArrayBuffer(rows.length * width), v = new DataView(b), u = new Uint8Array(b); rows.forEach((r, i) => fill(v, u, i * width, r)); return b }
  function sf2() {
    const data = [], shdr = [], phdr = [], pbag = [], pgen = [], inst = [], ibag = [], igen = [], imod = []; let at = 0;
    const gen = (list, op, x) => list.push([op, x & 0xffff]), pair = (a, b) => a | b << 8;
    return {
      add(name, { zones, gain }) {
        const k = inst.length; phdr.push([name, k % 128, Math.floor(k / 128), pbag.length]); pbag.push([pgen.length, 0]); gen(pgen, 41, k);
        inst.push([name, ibag.length]);
        /* 全体の決まり：強弱は画面の鍵盤に近い、ゆるやかなカーブ。強弱で音色が暗くなる初期設定は切る */
        ibag.push([igen.length, imod.length]); imod.push([0x0502, 48, 400, 0, 0], [0x0102, 8, 0, 0, 0]); gen(igen, 54, 0);
        zones.forEach(z => {
          const two = z.chs.length > 1, first = shdr.length;
          z.chs.forEach((a, c) => {
            const d = new Int16Array(a.length + 46); for (let i = 0; i < a.length; i++) d[i] = clamp(Math.round(a[i] * gain * 32767), -32767, 32767);
            data.push(new Blob([d.buffer])); /* すぐ Blob に渡して、手元の記憶を空ける */
            shdr.push([`${z.layer === 'wet' ? 'W' : 'D'}${String(z.note).padStart(3, '0')}${two ? 'LR'[c] : ''} ${name}`, at, at + a.length, at + (z.loop ? z.loop[0] : 8), at + (z.loop ? z.loop[1] : a.length - 8), z.note, two ? first + 1 - c : 0, two ? (c ? 2 : 4) : 1]);
            at += a.length + 46;
            /* both：左右が同じ素の音は、1つの波を左と右の両方で使う。ひびきの層（左右べつ）との大きさの釣り合いが、ソフトの「まん中」の決め方で変わらない */
            (z.both ? [-500, 500] : two ? [c ? 500 : -500] : [0]).forEach(pan => { ibag.push([igen.length, imod.length]); gen(igen, 43, pair(z.key[0], z.key[1])); if (pan) gen(igen, 17, pan); gen(igen, 38, tc(z.rel * 100 / 30)); gen(igen, 54, z.loop ? 1 : 0); gen(igen, 58, z.note); gen(igen, 53, first + c) })
          })
        })
      },
      done(title) {
        const P = [...phdr, ['EOP', 0, 0, pbag.length]], I = [...inst, ['EOI', ibag.length]], PB = [...pbag, [pgen.length, 0]], IB = [...ibag, [igen.length, imod.length]], H = [...shdr, ['EOS', 0, 0, 0, 0, 0, 0, 0]];
        if (igen.length > 65000 || shdr.length > 65000) throw new Error('音が多すぎる');
        const g = l => table([...l, [0, 0]], 4, (v, u, o, r) => { v.setUint16(o, r[0], true); v.setUint16(o + 2, r[1], true) }), m = l => table([...l, [0, 0, 0, 0, 0]], 10, (v, u, o, r) => r.forEach((x, i) => v.setUint16(o + i * 2, x & 0xffff, true))), bag = l => table(l, 4, (v, u, o, r) => { v.setUint16(o, r[0], true); v.setUint16(o + 2, r[1], true) });
        const text = (id, s) => chunk(id, [ascii(s, (s.length + 2) & ~1)]), ver = new Uint8Array([2, 0, 1, 0]);
        const info = chunk('LIST', [four('INFO'), ...chunk('ifil', [ver]), ...text('isng', 'EMU8000'), ...text('INAM', title), ...text('ISFT', 'Pyoko Synth')]);
        const sdta = chunk('LIST', [four('sdta'), ...chunk('smpl', data)]);
        const pdta = chunk('LIST', [four('pdta'),
          ...chunk('phdr', [table(P, 38, (v, u, o, r) => { u.set(ascii(r[0], 20), o); v.setUint16(o + 20, r[1], true); v.setUint16(o + 22, r[2], true); v.setUint16(o + 24, r[3], true) })]), ...chunk('pbag', [bag(PB)]), ...chunk('pmod', [m([])]), ...chunk('pgen', [g(pgen)]),
          ...chunk('inst', [table(I, 22, (v, u, o, r) => { u.set(ascii(r[0], 20), o); v.setUint16(o + 20, r[1], true) })]), ...chunk('ibag', [bag(IB)]), ...chunk('imod', [m(imod)]), ...chunk('igen', [g(igen)]),
          ...chunk('shdr', [table(H, 46, (v, u, o, r) => { u.set(ascii(r[0], 20), o); [1, 2, 3, 4].forEach((k, i) => v.setUint32(o + 20 + i * 4, r[k], true)); v.setUint32(o + 36, r[0] === 'EOS' ? 0 : SR, true); v.setUint8(o + 40, r[5]); v.setInt8(o + 41, 0); v.setUint16(o + 42, r[6], true); v.setUint16(o + 44, r[7], true) })])]);
        return new Blob(chunk('RIFF', [four('sfbk'), ...info, ...sdta, ...pdta]), { type: 'application/octet-stream' })
      }
    }
  }

  /* ---------- SFZ と WAV（24bit。元の高さとくり返しの位置も入れる）を ZIP に ---------- */
  function wav(z, gain) {
    const n = z.chs[0].length, c = z.chs.length, body = new Uint8Array(n * c * 3); let o = 0;
    for (let i = 0; i < n; i++) for (let k = 0; k < c; k++) { const x = clamp(Math.round(z.chs[k][i] * gain * 8388607), -8388607, 8388607); body[o++] = x & 255; body[o++] = x >> 8 & 255; body[o++] = x >> 16 & 255 }
    const f = new DataView(new ArrayBuffer(16)); f.setUint16(0, 1, true); f.setUint16(2, c, true); f.setUint32(4, SR, true); f.setUint32(8, SR * c * 3, true); f.setUint16(12, c * 3, true); f.setUint16(14, 24, true);
    const s = new DataView(new ArrayBuffer(z.loop ? 60 : 36)); s.setUint32(8, Math.round(1e9 / SR), true); s.setUint32(12, z.note, true); if (z.loop) { s.setUint32(28, 1, true); s.setUint32(44, z.loop[0], true); s.setUint32(48, z.loop[1] - 1, true) }
    const i = new Int8Array([z.note, 0, 0, z.key[0], z.key[1], 1, 127]);
    return new Blob(chunk('RIFF', [four('WAVE'), ...chunk('fmt ', [f.buffer]), ...chunk('smpl', [s.buffer]), ...chunk('inst', [i.buffer]), ...chunk('data', [body])]))
  }
  const sfz = (name, zones) => `// ${name}  (Pyoko Synth)\r\n<global> amp_velcurve_1=0.25 amp_velcurve_64=0.54 amp_velcurve_127=1\r\n` + zones.map(z => `<region> sample=${z.file} lokey=${z.key[0]} hikey=${z.key[1]} pitch_keycenter=${z.note} ${z.loop ? `loop_mode=loop_continuous loop_start=${z.loop[0]} loop_end=${z.loop[1] - 1}` : 'loop_mode=no_loop'} ampeg_release=${(z.rel * 2.6).toFixed(3)}`).join('\r\n') + '\r\n';
  let crcT = null; function crc(buf, c = 0) { if (!crcT) { crcT = new Uint32Array(256); for (let n = 0; n < 256; n++) { let x = n; for (let k = 0; k < 8; k++) x = x & 1 ? 0xEDB88320 ^ x >>> 1 : x >>> 1; crcT[n] = x } } c = ~c; for (let i = 0; i < buf.length; i++) c = crcT[(c ^ buf[i]) & 255] ^ c >>> 8; return ~c >>> 0 }
  function zip() {
    const parts = [], dir = []; let at = 0; const now = new Date(), time = now.getHours() << 11 | now.getMinutes() << 5 | now.getSeconds() >> 1, day = now.getFullYear() - 1980 << 9 | now.getMonth() + 1 << 5 | now.getDate(), enc = new TextEncoder();
    const head = (sig, f, extra) => { const b = new DataView(new ArrayBuffer(sig === 0x04034b50 ? 30 : 46)); let o = 0; const w = (x, n) => { n === 4 ? b.setUint32(o, x, true) : b.setUint16(o, x, true); o += n }; w(sig, 4); if (sig !== 0x04034b50) w(20, 2); w(20, 2); w(0x800, 2); w(0, 2); w(time, 2); w(day, 2); w(f.crc, 4); w(f.size, 4); w(f.size, 4); w(f.name.length, 2); w(0, 2); if (extra) { w(0, 2); w(0, 2); w(0, 2); w(0, 4); w(f.at, 4) } return b.buffer };
    return {
      async add(name, blob) { const f = { name: enc.encode(name), size: blob.size, crc: crc(new Uint8Array(await blob.arrayBuffer())), at }; parts.push(head(0x04034b50, f), f.name, blob); dir.push(f); at += 30 + f.name.length + f.size },
      done() { const cd = dir.flatMap(f => [head(0x02014b50, f, 1), f.name]), n = sizeOf(cd), e = new DataView(new ArrayBuffer(22)); if (at + n > 4e9) throw new Error('大きすぎる'); e.setUint32(0, 0x06054b50, true); e.setUint16(8, dir.length, true); e.setUint16(10, dir.length, true); e.setUint32(12, n, true); e.setUint32(16, at, true); return new Blob([...parts, ...cd, e.buffer], { type: 'application/zip' }) }
    }
  }
  const README = names => '\ufeffぴょこシンセの音\r\n\r\n' + names.map(n => '・' + n).join('\r\n') + '\r\n\r\n.sfz … SFZ を読めるソフト（無料の sforzando など）で開くと、そのまま鍵盤で弾けます。\r\nwav フォルダ … 鍵盤ごとの音です。元の高さと、くり返しの位置が入っています。サンプラーに並べて使えます。\r\nファイル名の最後の数字は、鍵盤の番号（60 がまん中のド）です。\r\n';

  /* ---------- まとめて書き出す ---------- */
  /* o：{kind:'sf2'|'zip', a4, step, echo}。tick(進み 0〜1, いま何音目か) が false を返したら、やめる */
  const opt = o => ({ a4: o.a4, step: o.step, echo: o.echo, split: o.kind === 'sf2' });
  /* おおよその重さ。鍵盤を間引いて見積もり、同じ音の答えは覚えておく（一覧を開くたびに計算しない） */
  const seen = new WeakMap();
  const bytes = (list, o) => list.reduce((a, p) => { const k = [o.kind, o.a4, o.step, o.echo].join(), m = seen.get(p) || {}; if (!(k in m)) { m[k] = plan(p, opt(o), 7).size * (o.kind === 'sf2' ? 2 : 3); seen.set(p, m) } return a + m[k] }, 0);
  async function build(list, o, tick) {
    const sf = o.kind === 'sf2' ? sf2() : null, z = sf ? null : zip(), names = [], n = roots(o.step).length;
    for (let i = 0; i < list.length; i++) {
      const name = label(list[i].name, i, list.length); let k = 0;
      const r = await sample(list[i], opt(o), async () => { k++; if (tick && tick((i + k / n) / list.length, i) === false) throw new Error('stop'); await new Promise(f => setTimeout(f, 0)) });
      if (sf) { sf.add(name, r); continue }
      const dir = name.replace(/ /g, '-'); names.push(`${dir}  ${list[i].name}`);
      for (const x of r.zones) { x.file = `wav/${dir}_${String(x.note).padStart(3, '0')}.wav`; await z.add(`${dir}/${x.file}`, wav(x, r.gain)); x.chs = null }
      await z.add(`${dir}/${dir}.sfz`, new Blob([sfz(name, r.zones)]))
    }
    if (z) await z.add('はじめに読む.txt', new Blob([README(names)]));
    const d = new Date(), ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    const base = list.length > 1 ? `pyoko-${list.length}sounds-${ymd}` : `pyoko-${roman(list[0].name).replace(/ /g, '-')}`;
    return { blob: sf ? sf.done(`Pyoko Synth ${ymd}`) : z.done(), name: base + (sf ? '.sf2' : '.zip') }
  }
  return { SR, build, bytes, plan, sample, render, timing, loopLen, roman, label, sf2, wav, sfz, zip, tidy, roots, span, seam }
})();
