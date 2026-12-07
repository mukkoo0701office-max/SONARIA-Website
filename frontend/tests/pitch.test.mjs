// 基準音（12の音）の周波数
import { test } from "node:test";
import assert from "node:assert/strict";
import { midiFrequency, NOTE_NAMES } from "../src/lib/tools/pitch.ts";

test("MIDI 番号の周波数", () => {
  assert.ok(Math.abs(midiFrequency(69, 442) - 442) < 1e-9);
  assert.ok(Math.abs(midiFrequency(60, 440) - 261.63) < 0.01);
  assert.ok(Math.abs(midiFrequency(55, 440) - 196) < 0.01); // G3（ヴァイオリンの G 線）
  assert.equal(NOTE_NAMES.length, 12);
});
