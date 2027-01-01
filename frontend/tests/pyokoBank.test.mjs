// ぴょこシンセの「貯めた音」を音源ファイルにする部分（tools/pyoko-synth/bank.js）の保護テスト。docs/decisions/0046
// 音そのもの（音程・つなぎ目）は自動撮影（scripts/screenshots.mjs）の実物のブラウザで確かめる。ここではファイルの組み立てと、鍵盤の割り当てを見る
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const html = readFileSync(new URL("../public/play/pyoko-synth/index.html", import.meta.url), "utf8");
const part = (name) => readFileSync(new URL(`../../tools/pyoko-synth/${name}`, import.meta.url), "utf8");
const app = html.slice(html.indexOf("const $=i=>document"), html.indexOf("/* ---------- 鍵盤 ---------- */")).replace(/^function undoBtns.*$/m, "function undoBtns(){}");
const box = { matchMedia: () => ({ matches: false }), localStorage: { getItem: () => null, setItem() {} }, navigator: {}, document: { getElementById: () => null }, Blob, TextEncoder, setTimeout, clearTimeout, Float32Array, Int16Array, Int8Array, Uint8Array, Uint32Array, ArrayBuffer, DataView };
box.window = box;
vm.createContext(box);
vm.runInContext(app, box);
vm.runInContext(part("bank.js"), box);
const run = (code, vars = {}) => vm.runInContext(code, Object.assign(box, vars));
const bytes = async (blob) => new DataView(await blob.arrayBuffer());
const text = (v, at, n) => String.fromCharCode(...new Uint8Array(v.buffer, at, n)).replace(/\0.*$/s, "");
// RIFF の箱を名前ごとに並べる
const riff = (v, at = 12, end = v.byteLength, out = {}) => {
  while (at < end) {
    const id = text(v, at, 4);
    const size = v.getUint32(at + 4, true);
    if (id === "LIST") riff(v, at + 12, at + 8 + size, out);
    else out[id] = { at: at + 8, size };
    at += 8 + size + (size & 1);
  }
  assert.equal(at, end, "箱の長さが合わない");
  return out;
};
const wave = (n, f) => Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin((2 * Math.PI * f * i) / 48000));

test("写しに入っている書き出しの部品は、tools/pyoko-synth の元と同じ", () => {
  for (const name of ["bank.js", "bank-ui.js", "bank.css"]) assert.ok(html.includes(part(name)), `${name} を直したら sync.py をもう一度動かす`);
  assert.ok(html.includes("C=BANK_CTX||new(window.AudioContext||webkitAudioContext)("), "書き出しが、画面の音と同じ作りを使っていない");
  assert.ok(html.includes('<button id="fav" aria-label="この音を貯める">貯める</button>'));
});

test("どの鍵盤も、ちょうど1つの音に割り当たる（3鍵ごと・6鍵ごと・12鍵ごと）", () => {
  for (const step of [3, 6, 12]) {
    const hit = new Array(128).fill(0);
    const roots = run("BK.roots(ST)", { ST: step });
    roots.forEach((root, i) => {
      const [lo, hi] = run("BK.span(RS,I0,ST)", { RS: roots, I0: i, ST: step });
      assert.ok(root >= lo && root <= hi, `${root}`);
      for (let n = lo; n <= hi; n++) hit[n]++;
    });
    assert.ok(hit.every((n) => n === 1), `${step}`);
  }
});

test("くり返しの長さは、音の高さとゆれの速さの両方にそろう", () => {
  const list = run("PRESETS");
  for (const p of list) {
    const pl = run("BK.plan(PP,{a4:440,step:12,echo:true,split:true})", { PP: p });
    for (const j of pl.jobs) {
      assert.ok(j.frames > 0 && j.frames < 48000 * 24, p.name);
      if (!j.L) continue;
      assert.equal(j.L % 128, 0);
      const T = j.L / 48000;
      const main = 440 * 2 ** ((j.note - 69) / 12);
      // いちばん大事な「弾いた高さ」の音のずれは、4 セントより小さい（人の耳ではわからない）
      if (pl.p.slots.some((s) => s.on && s.wave !== "noise" && !s.oct && !s.semi && !s.fine && s.uni === 1)) assert.ok(Math.abs(1200 * Math.log2(Math.round(main * T) / T / main)) < 4, `${p.name} ${j.note}`);
      if (pl.p.fx.ch.on) assert.ok(Math.round(0.7 * T) >= 1, `${p.name} コーラスのゆれが1回も入らない`);
    }
  }
});

test("SoundFont 2：貯めた音の数だけ音色が並び、番号・高さ・くり返しの位置が正しい", async () => {
  const z = (note, key, loop) => ({ note, key, layer: "dry", chs: [wave(4864, 375), wave(4864, 375)], loop, rel: 0.3 });
  const blob = run("(()=>{const f=BK.sf2();f.add('01 Hajiku oto 345',{zones:ZA,gain:1});f.add('02 Kane',{zones:ZB,gain:.5});return f.done('t')})()", { ZA: [z(60, [0, 61], [2400, 4800]), z(63, [62, 127], [2400, 4800])], ZB: [z(72, [0, 127], null)] });
  const v = await bytes(blob);
  assert.equal(text(v, 0, 4) + text(v, 8, 4), "RIFFsfbk");
  assert.equal(v.getUint32(4, true), v.byteLength - 8);
  const c = riff(v);
  for (const [id, width] of Object.entries({ phdr: 38, pbag: 4, pmod: 10, pgen: 4, inst: 22, ibag: 4, imod: 10, igen: 4, shdr: 46 })) assert.equal(c[id].size % width, 0, id);
  assert.equal(c.phdr.size / 38, 3);
  assert.deepEqual([0, 1].map((i) => [text(v, c.phdr.at + 38 * i, 20), v.getUint16(c.phdr.at + 38 * i + 20, true)]), [["01 Hajiku oto 345", 0], ["02 Kane", 1]]);
  assert.equal(c.shdr.size / 46, 7); // 左右 3 組と、終わりの印
  const s = c.shdr.at;
  assert.deepEqual([20, 24, 28, 32, 36].map((o) => v.getUint32(s + o, true)), [0, 4864, 2400, 4800, 48000]);
  assert.equal(v.getUint8(s + 40), 60);
  assert.deepEqual([v.getUint16(s + 42, true), v.getUint16(s + 44, true)], [1, 4]); // 左は右の番号を指す
  assert.equal(v.getUint32(s + 46 + 20, true), 4864 + 46, "音と音の間に 46 点のすき間が要る");
  assert.equal(c.smpl.size, 6 * (4864 + 46) * 2);
});

test("WAV は 24bit で、元の高さとくり返しの位置が入る", async () => {
  const v = await bytes(run("BK.wav(Z0,1)", { Z0: { note: 57, key: [54, 59], chs: [wave(4864, 375)], loop: [2400, 4800], rel: 0.3 } }));
  const c = riff(v);
  assert.deepEqual([v.getUint16(c["fmt "].at, true), v.getUint16(c["fmt "].at + 2, true), v.getUint32(c["fmt "].at + 4, true), v.getUint16(c["fmt "].at + 14, true)], [1, 1, 48000, 24]);
  assert.equal(c.data.size, 4864 * 3);
  assert.equal(v.getUint32(c.smpl.at + 12, true), 57);
  assert.deepEqual([v.getUint32(c.smpl.at + 28, true), v.getUint32(c.smpl.at + 44, true), v.getUint32(c.smpl.at + 48, true)], [1, 2400, 4799]);
});

test("SFZ と ZIP：中の WAV の場所・高さ・くり返しが合い、ZIP の目次が中身を指す", async () => {
  const sfz = run("BK.sfz('01 Kane',[{file:'wav/a_060.wav',key:[0,61],note:60,loop:[2400,4800],rel:.3},{file:'wav/a_063.wav',key:[62,127],note:63,loop:null,rel:.3}])");
  assert.match(sfz, /<region> sample=wav\/a_060\.wav lokey=0 hikey=61 pitch_keycenter=60 loop_mode=loop_continuous loop_start=2400 loop_end=4799 /);
  assert.match(sfz, /<region> sample=wav\/a_063\.wav lokey=62 hikey=127 pitch_keycenter=63 loop_mode=no_loop /);
  const v = await bytes(await run("(async()=>{const z=BK.zip();await z.add('a/123.txt',new Blob(['123456789']));await z.add('はじめに読む.txt',new Blob(['x']));return z.done()})()"));
  const end = v.byteLength - 22;
  assert.equal(v.getUint32(end, true), 0x06054b50);
  assert.equal(v.getUint16(end + 10, true), 2);
  let at = v.getUint32(end + 16, true);
  const names = [];
  for (let i = 0; i < 2; i++) {
    assert.equal(v.getUint32(at, true), 0x02014b50);
    const n = v.getUint16(at + 28, true);
    const name = new TextDecoder().decode(new Uint8Array(v.buffer, at + 46, n));
    const local = v.getUint32(at + 42, true);
    assert.equal(v.getUint32(local, true), 0x04034b50);
    assert.equal(v.getUint32(local + 14, true), v.getUint32(at + 16, true));
    if (!i) assert.equal(v.getUint32(at + 16, true), 0xcbf43926); // 「123456789」の CRC-32 の決まった答え
    names.push(name);
    at += 46 + n;
  }
  assert.equal(at, end);
  assert.deepEqual(names, ["a/123.txt", "はじめに読む.txt"]);
});

test("つなぎ目：くり返しの前と後が同じ波なら、形を変えない", () => {
  const a = wave(12000, 375); // 375Hz は 128 点で 1 周期
  const [y] = run("BK.seam([A0],2560,5120)", { A0: a });
  assert.equal(y.length, 2560 + 5120 + 64);
  for (let i = 0; i < y.length; i++) assert.ok(Math.abs(y[i] - a[i]) < 1e-4, `${i}`);
});

test("名前は、どのソフトでも文字化けしないローマ字になる", () => {
  const all = [...run("PRESETS").map((p) => p.name), "はじく音 345", "ひろがる音 512", "うたう音 100", "のびる音 999", "かねの音 663", "ひくい音 553", "ちょっとキラッ", "🐸", ""];
  for (const name of all) assert.match(run("BK.roman(NM)", { NM: name }), /^[A-Za-z0-9][A-Za-z0-9 _-]*$/, name);
  assert.equal(run("BK.label('はじく音 345',0,3)"), "01 Hajiku oto 345");
  assert.equal(run("BK.roman('ちょっとキラッ')"), "Chottokira");
});

test("使い方は、主なソフトの分がある", () => {
  for (const name of ["Logic Pro", "GarageBand", "Studio One", "FL Studio", "Ableton Live", "Cubase", "MuseScore"]) assert.ok(html.includes(`'${name}'`), name);
});
