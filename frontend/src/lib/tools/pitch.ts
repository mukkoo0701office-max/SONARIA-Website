// マイクで聴き取った音の高さを調べる（2026-12-07 追加: 練習ツールの拡張）。
// YIN 法（自己相関の差分を正規化し、最初に閾値を下回る周期を採る）の簡略版。音は端末の中だけで処理し、どこにも送らない

export const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"] as const;

/** 聴き取れる範囲（チェロの C2 ≒ 65 Hz からヴァイオリンの高音域まで） */
export const MIN_HZ = 60;
export const MAX_HZ = 2000;

/** 波形から基本周波数（Hz）を求める。音が小さい・はっきりしないときは null */
export function detectPitch(buf: Float32Array, sampleRate: number, minHz = MIN_HZ, maxHz = MAX_HZ): number | null {
  let rms = 0;
  for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
  rms = Math.sqrt(rms / buf.length);
  if (rms < 0.01) return null;

  const maxLag = Math.min(Math.floor(sampleRate / minHz), Math.floor(buf.length / 2));
  const minLag = Math.max(2, Math.floor(sampleRate / maxHz));
  const w = buf.length - maxLag;
  const d = new Float64Array(maxLag + 1);
  for (let tau = 1; tau <= maxLag; tau++) {
    let sum = 0;
    for (let i = 0; i < w; i++) {
      const diff = buf[i] - buf[i + tau];
      sum += diff * diff;
    }
    d[tau] = sum;
  }
  // 累積平均で正規化した差分（d'）
  const cm = new Float64Array(maxLag + 1);
  cm[0] = 1;
  let running = 0;
  for (let tau = 1; tau <= maxLag; tau++) {
    running += d[tau];
    cm[tau] = running === 0 ? 1 : (d[tau] * tau) / running;
  }
  let tau = -1;
  for (let t = minLag; t <= maxLag; t++) {
    if (cm[t] < 0.15) {
      while (t + 1 <= maxLag && cm[t + 1] < cm[t]) t++;
      tau = t;
      break;
    }
  }
  if (tau < 0) return null;
  // 前後の 3 点で放物線補間し、周期を小数まで求める
  const a = cm[tau - 1] ?? cm[tau];
  const b = cm[tau];
  const c = tau + 1 <= maxLag ? cm[tau + 1] : cm[tau];
  const denom = a - 2 * b + c;
  const shift = denom === 0 ? 0 : (a - c) / (2 * denom);
  const f = sampleRate / (tau + shift);
  return f >= minHz && f <= maxHz ? f : null;
}

/** 周波数をいちばん近い音名と、そこからのずれ（セント）にする。referenceHz は A4 の高さ（440 / 442） */
export function noteFromFrequency(freq: number, referenceHz: number): { name: string; octave: number; cents: number; midi: number } {
  const exact = 69 + 12 * Math.log2(freq / referenceHz);
  const midi = Math.round(exact);
  return { name: NOTE_NAMES[((midi % 12) + 12) % 12], octave: Math.floor(midi / 12) - 1, cents: (exact - midi) * 100, midi };
}

/** 音名（MIDI 番号）の周波数。ドローンで使う */
export function midiFrequency(midi: number, referenceHz: number): number {
  return referenceHz * Math.pow(2, (midi - 69) / 12);
}
