// AURA Tuner & Metronome（管理人の iOS アプリ）のブラウザ版の音づくり。
// iOS 版（Swift・AVAudioEngine）の TunerEngine.swift・MetronomeEngine.swift と同じ式で音を作る（2026-12-07 移植）。
// 音の計算（純粋な関数）と、Web Audio API で鳴らす部分を分けている（計算はテストできる）

// ---- チューナー（基準音） ------------------------------------------------

/** 基準音の高さ（A = 440 Hz のとき）。iOS 版の TunerPitch と同じ（C G D A B♭ E） */
export const TUNER_PITCHES = [
  { id: "C", label: "C", freqAt440: 130.8128 },
  { id: "G", label: "G", freqAt440: 196.0 },
  { id: "D", label: "D", freqAt440: 293.6648 },
  { id: "A", label: "A", freqAt440: 440.0 },
  { id: "Bb", label: "B♭", freqAt440: 466.1638 },
  { id: "E", label: "E", freqAt440: 659.2551 },
] as const;
export type TunerPitchId = (typeof TUNER_PITCHES)[number]["id"];
export const REFERENCE_HZ = [440, 442] as const;

export function tunerFrequency(pitch: TunerPitchId, referenceHz: number): number {
  const p = TUNER_PITCHES.find((x) => x.id === pitch) ?? TUNER_PITCHES[3];
  return p.freqAt440 * (referenceHz / 440);
}

/** iOS 版の基準音の 1 周期分の波形（オーボエ＋クラリネットの倍音を混ぜ、tanh で軽く歪ませる。出力 0.75 倍） */
export function toneSample(phase: number): number {
  const oboe = Math.sin(phase) * 0.9 + Math.sin(phase * 2) * 0.35 + Math.sin(phase * 3) * 0.25;
  const clarinet = Math.sin(phase) * 0.8 + Math.sin(phase * 3) * 0.45 + Math.sin(phase * 5) * 0.3;
  const sample = Math.tanh((oboe * 0.55 + clarinet * 0.45) * 1.15);
  return sample * 0.75;
}

/**
 * 基準音の波形を倍音の係数（フーリエ係数）にする。周期的な波形なので、ブラウザの OscillatorNode（PeriodicWave）で
 * 継ぎ目なく、どの高さでも同じ音色で鳴らせる。tanh の歪みも 1 周期の中で完結するため、そのまま再現できる
 */
export function toneHarmonics(harmonics = 48, samples = 4096): { real: Float32Array; imag: Float32Array; peak: number } {
  const wave = new Float64Array(samples);
  let peak = 0;
  for (let i = 0; i < samples; i++) {
    wave[i] = toneSample((2 * Math.PI * i) / samples);
    peak = Math.max(peak, Math.abs(wave[i]));
  }
  const real = new Float32Array(harmonics + 1);
  const imag = new Float32Array(harmonics + 1);
  for (let k = 1; k <= harmonics; k++) {
    let re = 0;
    let im = 0;
    for (let i = 0; i < samples; i++) {
      const a = (2 * Math.PI * k * i) / samples;
      re += wave[i] * Math.cos(a);
      im += wave[i] * Math.sin(a);
    }
    real[k] = (2 * re) / samples;
    imag[k] = (2 * im) / samples;
  }
  return { real, imag, peak };
}

// ---- メトロノーム（クリック音） -------------------------------------------

export const BPM_MIN = 30;
export const BPM_MAX = 300;
export const clampBpm = (bpm: number) => Math.min(BPM_MAX, Math.max(BPM_MIN, Math.round(bpm)));

/**
 * iOS 版の 1 拍分のクリック音（Pre-Pulse＋Kick＋Click）。サンプリング周波数 44.1 kHz で作った音と同じ長さ（フレーム数）を、
 * 実際のサンプリング周波数に合わせて伸縮する。BPM 50 未満は Kick を低く、BPM が速いほど胴鳴り（body）を減らす。
 * ヘッドホンかどうかの補正（iOS 版）はブラウザでは判定できないため、スピーカー向けの値を使う
 */
export function clickSamples(bpm: number, sampleRate: number, random: () => number = Math.random): Float32Array {
  const scale = sampleRate / 44_100;
  const clickFrames = Math.round(1_800 * scale);
  const kickFrames = Math.round(420 * scale);
  const preFrames = Math.round(200 * scale);
  const preOffset = Math.round(300 * scale);

  const bpmNorm = Math.max(0, Math.min(1, (bpm - 40) / (200 - 40)));
  const bodyMix = 0.55 - bpmNorm * 0.25;
  const transMix = 1 - bodyMix;

  const clickInc = (2 * Math.PI * 3_400) / sampleRate;
  const kickInc = (2 * Math.PI * (bpm < 50 ? 110 : 130)) / sampleRate;
  const preInc = (2 * Math.PI * 160) / sampleRate;
  const clickGain = 0.38;
  const kickGain = 0.75;
  const preGain = 0.26;
  const noiseGain = 1.15;
  const outGain = 2.05;

  const out = new Float32Array(clickFrames);
  let clickPhase = 0;
  let kickPhase = 0;
  let prePhase = 0;
  for (let i = 0; i < clickFrames; i++) {
    const t = i / scale; // 44.1 kHz のときのフレーム番号（減衰の速さを iOS 版にそろえる）
    let sample = 0;
    const preIndex = i - preOffset;
    if (preIndex >= 0 && preIndex < preFrames) {
      sample += Math.sin(prePhase) * Math.exp(-(preIndex / scale) / 26) * preGain;
      prePhase += preInc;
    }
    if (i < kickFrames) {
      sample += Math.sin(kickPhase) * Math.exp(-t / 48) * kickGain;
      kickPhase += kickInc;
    }
    const clickEnv = Math.exp(-t / 140);
    const noise = (random() * 2 - 1) * noiseGain;
    sample += (noise + Math.sin(clickPhase) * clickGain) * clickEnv;
    clickPhase += clickInc;
    sample = sample * transMix + Math.tanh(sample * 1.55) * bodyMix;
    out[i] = Math.tanh(sample * outGain * 1.2);
  }
  return out;
}

// ---- ブラウザで鳴らす ------------------------------------------------------

type Ctx = AudioContext;
let shared: Ctx | null = null;

/** 音を鳴らす AudioContext（ボタンを押したときに作る・再開する。ブラウザは操作なしの再生を止めるため） */
export async function audioContext(): Promise<Ctx> {
  if (!shared) {
    const C = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    shared = new C();
  }
  if (shared.state !== "running") await shared.resume();
  return shared;
}

export class ToneEngine {
  private generation = 0;
  private osc: OscillatorNode | null = null;
  private gain: GainNode | null = null;

  async start(freq: number) {
    const generation = ++this.generation;
    const ctx = await audioContext();
    // 別の機能へ切り替わる間にAudioContextの再開が完了しても再生しない。
    if (generation !== this.generation) return;
    if (!this.osc) {
      const { real, imag } = toneHarmonics();
      const wave = ctx.createPeriodicWave(real, imag, { disableNormalization: true });
      this.osc = ctx.createOscillator();
      this.osc.setPeriodicWave(wave);
      this.gain = ctx.createGain();
      this.gain.gain.value = 0;
      this.osc.connect(this.gain).connect(ctx.destination);
      // 正規化しない（disableNormalization）ので、iOS 版と同じ音量（最大 0.75）で鳴る
      this.osc.start();
    }
    this.osc.frequency.setValueAtTime(freq, ctx.currentTime);
    // 立ち上がり・止めるときのプツッという音を防ぐため、10 ms でフェードする
    this.gain!.gain.cancelScheduledValues(ctx.currentTime);
    this.gain!.gain.setTargetAtTime(1, ctx.currentTime, 0.01);
  }

  stop() {
    ++this.generation;
    if (!this.gain || !shared) return;
    // 排他切替時に残響が重ならないよう、すぐに消す。ただし音量をいきなり 0 にすると波形が途中で切れて
    // 「プツッ」と雑音が出るため、5 ms だけかけて下げる（耳には即時に聞こえる長さ）
    const g = this.gain.gain;
    const t = shared.currentTime;
    g.cancelScheduledValues(t);
    g.setValueAtTime(g.value, t);
    g.linearRampToValueAtTime(0, t + 0.005);
  }
}

export class MetronomeEngine {
  private generation = 0;
  private timer: ReturnType<typeof setInterval> | null = null;
  private nextTime = 0;
  private buffer: AudioBuffer | null = null;
  private scheduled = new Set<AudioBufferSourceNode>();
  private bpm = 120;
  /** クリックが鳴る時刻に呼ぶ。アクセント・拍子の区別は付けない。 */
  onBeat: (() => void) | null = null;

  /** 拍の音を先読みで予約する（25 ms ごとに 0.12 秒先まで）。タイマーの揺れに左右されず、正確な間隔で鳴る */
  async start(bpm: number) {
    const generation = ++this.generation;
    const ctx = await audioContext();
    if (generation !== this.generation) return;
    this.setBpm(bpm, ctx);
    if (this.timer) return;
    this.nextTime = ctx.currentTime + 0.05;
    this.timer = setInterval(() => {
      while (this.nextTime < ctx.currentTime + 0.12) {
        // すべての拍を同じ音色・同じ音量で鳴らす。
        const src = ctx.createBufferSource();
        src.buffer = this.buffer;
        this.scheduled.add(src);
        src.onended = () => this.scheduled.delete(src);
        src.connect(ctx.destination);
        src.start(this.nextTime);
        const delay = Math.max(0, (this.nextTime - ctx.currentTime) * 1000);
        setTimeout(() => {
          if (generation === this.generation) this.onBeat?.();
        }, delay);
        this.nextTime += 60 / this.bpm;
      }
    }, 25);
  }

  setBpm(bpm: number, ctx: Ctx | null = shared) {
    this.bpm = clampBpm(bpm);
    if (!ctx) return;
    const samples = clickSamples(this.bpm, ctx.sampleRate);
    const buf = ctx.createBuffer(1, samples.length, ctx.sampleRate);
    buf.getChannelData(0).set(samples);
    this.buffer = buf;
  }

  stop() {
    ++this.generation;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    // Web Audio先読み予約済みのクリックもキャンセルする。
    for (const source of this.scheduled) {
      try { source.stop(); } catch { /* 再生済みのソースは停止済み */ }
    }
    this.scheduled.clear();
  }
}
