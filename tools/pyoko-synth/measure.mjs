// 貯めた音の書き出しを、実物のブラウザ（chromium か webkit）で測る。手で動かす道具で、自動チェックでは使わない（docs/decisions/0046）
// 使い方: playwright を入れたフォルダにこのファイルを写し（ここからは frontend/node_modules が見えない）、frontend/public を配るサーバーを立ててから  node measure.mjs <chromium|webkit> <出力先> <アプリの URL>
// 出るもの: 画面の写真、作った音源（three.sf2）、同じ鍵盤を画面の作りのまま鳴らした音（ref_*.f32。48kHz・左右・32bit 小数）、くり返しのずれ（log.txt）
import * as pw from "playwright";
import { writeFileSync } from "node:fs";
const [name, out, url = "http://localhost:4174/play/pyoko-synth/"] = process.argv.slice(2);
const b = await pw[name].launch();
const log = (...a) => { console.log(...a); lines.push(a.join(" ")) };
const lines = [];
for (const [w, h, touch] of [[320, 640, true], [390, 844, true], [844, 390, true], [1280, 900, false]]) {
  const c = await b.newContext({ viewport: { width: w, height: h }, hasTouch: touch, ...(name === "firefox" ? {} : { isMobile: touch }), deviceScaleFactor: 2, locale: "ja-JP", acceptDownloads: true });
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", (e) => log("ERR", w, e.message)); p.on("console", (m) => m.type() === "error" && log("console", m.text()));
  try {
    await p.goto(url, { waitUntil: "networkidle" });
    await p.locator("#st-stock").click(); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/w${w}-0-empty.png` }); await p.locator("#shx").click();
    for (let i = 0; i < 5; i++) { await p.locator("#rand").click(); await p.locator("#fav").click() }
    await p.waitForTimeout(300); await p.screenshot({ path: `${out}/w${w}-1.png` });
    await p.locator("#st-stock").click(); await p.waitForTimeout(1600); await p.screenshot({ path: `${out}/w${w}-2-list.png` });
    await p.locator("[data-more]").nth(1).click(); await p.locator("#bk-d2 summary").click(); await p.locator("#bk-d1 summary").click(); await p.waitForTimeout(200); await p.screenshot({ path: `${out}/w${w}-3-more.png` });
    await p.locator("#bk-d2").scrollIntoViewIfNeeded(); await p.locator("#sheet > div").evaluate((e) => (e.scrollTop = 1e6)); await p.screenshot({ path: `${out}/w${w}-4-bottom.png` });
  } catch (e) { log("FAIL", w, e.message.split("\n")[0]); await p.screenshot({ path: `${out}/w${w}-fail.png` }) }
  await c.close();
}
const c = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2, locale: "ja-JP", acceptDownloads: true });
const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", (e) => log("ERR", e.message));
await p.goto(url, { waitUntil: "networkidle" });
await p.evaluate(() => { for (const i of [2, 9, 8]) S.user.push(JSON.parse(JSON.stringify(PRESETS[i]))) });
await p.locator("#st-stock").click();
const t = Date.now(); await p.locator('[data-do="all"]').click();
await p.waitForTimeout(1500); await p.screenshot({ path: `${out}/making.png` });
await p.locator("#bk-foot a[download]").waitFor({ timeout: 400000 });
log("3音・きれい", (Date.now() - t) / 1000, "秒", await p.locator("#bk-foot").innerText());
await p.screenshot({ path: `${out}/done.png` });
await p.locator('[data-do="again"]').click(); await p.locator("#bk-d2 summary").click(); await p.locator('[data-set="step"][data-v="6"]').click();
const t2 = Date.now(); await p.locator('[data-do="all"]').click(); await p.locator("#bk-foot a[download]").waitFor({ timeout: 400000 }); log("3音・かるい", (Date.now() - t2) / 1000, "秒");
const dl = p.waitForEvent("download", { timeout: 60000 }); await p.locator("#bk-foot a[download]").first().click(); await (await dl).saveAs(`${out}/three.sf2`);
// 画面の音（同じ部品を、録音用の場所でそのまま鳴らす。音量おさえは通さない）
for (const id of [2, 9, 8]) for (const note of [48, 61, 76]) {
  const s = await p.evaluate(async ([id, note]) => {
    const keep = [C, G, voices, rvSize, S.patch, S.a4, S.vol], oc = new OfflineAudioContext(2, 6 * 48000, 48000);
    C = null; G = {}; voices = []; rvSize = 0; pwCache.clear(); S.patch = BK.tidy(PRESETS[id]); S.a4 = 440; BANK_CTX = oc; audio();
    G.lfo.frequency.cancelScheduledValues(0); G.lfo.frequency.setValueAtTime(S.patch.lfo.rate, 0);
    G.pre.disconnect(G.lim); G.dlW.disconnect(); G.rvW.disconnect(); [G.pre, G.dlW, G.rvW].forEach((x) => x.connect(oc.destination)); noteOn(note);
    [C, G, voices, rvSize, S.patch, S.a4, S.vol] = keep; BANK_CTX = null; pwCache.clear();
    const r = await oc.startRendering(), o = new Float32Array(r.length * 2); for (let c = 0; c < 2; c++) { const d = r.getChannelData(c); for (let i = 0; i < d.length; i++) o[i * 2 + c] = d[i] }
    let x = ""; const u = new Uint8Array(o.buffer); for (let i = 0; i < u.length; i += 32768) x += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(x);
  }, [id, note]);
  writeFileSync(`${out}/ref_${id}_${note}.f32`, Buffer.from(s, "base64"));
}
// くり返しのずれ（つなぐ前の、そのままの波が L だけ後と同じか）
const per = await p.evaluate(async () => {
  const res = []; for (const i of [0, 2, 3, 5, 8, 11, 14, 15, 16]) { const P0 = BK.tidy(PRESETS[i]), t = BK.timing(P0); if (!t.loop) continue; for (const n of [36, 60, 84]) { const L = BK.loopLen(P0, n, 440, t), s = Math.round(t.wlead * 48000), r = await BK.render(P0, n, { a4: 440, frames: s + 2 * L, L, wet: t.wet, memo: {} }); const a = r.dry[0]; let e = 0, m = 0; for (let k = s; k < s + L; k++) { e += (a[k] - a[k + L]) ** 2; m += a[k] ** 2 } res.push(`${P0.name} ${n} ${(10 * Math.log10(e / m)).toFixed(0)}dB`) } } return res;
});
log("くり返しのずれ：" + per.join("、"));
await b.close(); writeFileSync(`${out}/log.txt`, lines.join("\n"));
