// マイクの音の高さの判定
import { test } from "node:test";
import assert from "node:assert/strict";
import { detectPitch, midiFrequency, noteFromFrequency } from "../src/lib/tools/pitch.ts";

function wave(freq, sr, n, harmonics = [1]) {
  const b = new Float32Array(n);
  for (let i = 0; i < n; i++) for (let h = 0; h < harmonics.length; h++) b[i] += harmonics[h] * Math.sin((2 * Math.PI * freq * (h + 1) * i) / sr) * 0.3;
  return b;
}

test("正弦波・倍音を含む波の高さを当てる", () => {
  for (const f of [65.41, 196, 440, 659.26, 1318.5]) {
    const got = detectPitch(wave(f, 48000, 4096), 48000);
    assert.ok(got && Math.abs(got - f) / f < 0.003, `${f} → ${got}`);
  }
  // ヴァイオリンの G 線のように倍音が強い音（基音より第2倍音が大きい）
  const g = detectPitch(wave(196, 44100, 4096, [0.5, 1, 0.6, 0.4]), 44100);
  assert.ok(g && Math.abs(g - 196) < 1, `G3 → ${g}`);
});

test("無音は判定しない", () => {
  assert.equal(detectPitch(new Float32Array(4096), 48000), null);
});

test("音名とセント", () => {
  assert.deepEqual({ ...noteFromFrequency(442, 442), cents: Math.round(noteFromFrequency(442, 442).cents) }, { name: "A", octave: 4, cents: 0, midi: 69 });
  assert.equal(Math.round(noteFromFrequency(440, 442).cents), -8);
  const c = noteFromFrequency(130.81, 440);
  assert.equal(c.name + c.octave, "C3");
  assert.ok(Math.abs(midiFrequency(60, 440) - 261.63) < 0.01);
});
