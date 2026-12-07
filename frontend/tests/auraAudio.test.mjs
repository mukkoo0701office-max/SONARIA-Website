// チューナー・メトロノーム（iOS 版 AURA Tuner & Metronome の移植）の音の計算
import { test } from "node:test";
import assert from "node:assert/strict";
import { clampBpm, clickSamples, MetronomeEngine, toneHarmonics, toneSample, tunerFrequency } from "../src/lib/tools/auraAudio.ts";

test("チューナーの基準周波数は iOS 版と同じ（A=442 は 440 の比で上げる）", () => {
  assert.equal(tunerFrequency("A", 440), 440);
  assert.ok(Math.abs(tunerFrequency("A", 442) - 442) < 1e-9);
  assert.ok(Math.abs(tunerFrequency("C", 442) - 130.8128 * (442 / 440)) < 1e-9);
  assert.ok(Math.abs(tunerFrequency("Bb", 440) - 466.1638) < 1e-9);
});

test("倍音の係数から作り直した波形が元の波形と一致する（音色が変わらない）", () => {
  const { real, imag, peak } = toneHarmonics();
  assert.ok(peak <= 0.75 + 1e-9);
  for (const phase of [0.1, 1, 2.5, 4, 6]) {
    let v = 0;
    for (let k = 1; k < real.length; k++) v += real[k] * Math.cos(k * phase) + imag[k] * Math.sin(k * phase);
    assert.ok(Math.abs(v - toneSample(phase)) < 0.01, `phase ${phase}`);
  }
});

test("クリック音の長さはサンプリング周波数に合わせて伸縮し、音割れしない", () => {
  const rnd = () => 0.5;
  assert.equal(clickSamples(120, 44_100, rnd).length, 1_800);
  assert.equal(clickSamples(120, 48_000, rnd).length, Math.round(1_800 * 48_000 / 44_100));
  for (const bpm of [30, 49, 120, 300]) {
    const s = clickSamples(bpm, 48_000);
    assert.ok(s.every((x) => Number.isFinite(x) && Math.abs(x) <= 1));
  }
});

test("テンポは 30〜300 の整数にそろえる", () => {
  assert.equal(clampBpm(10), 30);
  assert.equal(clampBpm(999), 300);
  assert.equal(clampBpm(120.6), 121);
});

test("メトロノームは全拍同じ音で再生し、停止時に先読み予約もキャンセルする", async () => {
  const oldWindow = globalThis.window;
  const oldInterval = globalThis.setInterval;
  const oldClearInterval = globalThis.clearInterval;
  let tick;
  const scheduled = [];
  let gainNodes = 0;
  class FakeAudioContext {
    state = "running";
    currentTime = 0;
    sampleRate = 44100;
    destination = {};
    createBuffer(_channels, size) {
      const data = new Float32Array(size);
      return { getChannelData: () => data };
    }
    createBufferSource() {
      const source = {
        buffer: null,
        playbackRate: { value: 1 },
        started: false,
        stopped: false,
        onended: null,
        connect: () => {},
        start() { this.started = true; },
        stop() { this.stopped = true; },
      };
      scheduled.push(source);
      return source;
    }
    createGain() { gainNodes++; throw new Error("Accent gain must not be used"); }
  }
  globalThis.window = { AudioContext: FakeAudioContext };
  globalThis.setInterval = (fn) => { tick = fn; return 1; };
  globalThis.clearInterval = () => {};
  try {
    const metro = new MetronomeEngine();
    await metro.start(300);
    tick();
    assert.ok(scheduled.length > 0, "clicks should be scheduled");
    assert.ok(scheduled.every((s) => s.playbackRate.value === 1));
    assert.equal(gainNodes, 0, "accent volume processing must not exist");
    metro.stop();
    assert.ok(scheduled.every((s) => s.stopped), "scheduled clicks must be cancelled");
  } finally {
    globalThis.window = oldWindow;
    globalThis.setInterval = oldInterval;
    globalThis.clearInterval = oldClearInterval;
  }
});
