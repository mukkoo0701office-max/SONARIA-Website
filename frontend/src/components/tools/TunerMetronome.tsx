"use client";

import { useEffect, useRef, useState } from "react";
import Chip from "@/components/ui/Chip";
import type { Dictionary } from "@/data/dictionaries/types";
import {
  audioContext,
  BPM_MAX,
  BPM_MIN,
  clampBpm,
  MetronomeEngine,
  REFERENCE_HZ,
  ToneEngine,
  TUNER_PITCHES,
  tunerFrequency,
  type TunerPitchId,
} from "@/lib/tools/auraAudio";
import { detectPitch, midiFrequency, NOTE_NAMES, noteFromFrequency } from "@/lib/tools/pitch";

type Copy = Dictionary["tools"]["tuner"];

const OCTAVES = [2, 3, 4, 5] as const;
const BEATS = [1, 2, 3, 4, 5, 6] as const;
/** これ以内のずれ（セント）を「合っている」とする */
const IN_TUNE_CENTS = 5;

type Reading = { name: string; octave: number; cents: number; freq: number } | null;

// 練習ツール（iOS アプリ AURA Tuner & Metronome のブラウザ版に、2026-12-07 マイクのチューナー・ドローン・拍子を追加）。
// 音の組み合わせのルール:
// - 基準音とドローンは同時に鳴らさない（どちらも音程の基準のため）
// - メトロノームはドローンと一緒に鳴らせる（音階練習で使うため）。基準音とは同時に鳴らさない（iOS 版と同じ）
// - マイクで聴いているあいだは、すべての音を止める（スピーカーの音を拾わないため）
export default function TunerMetronome({ copy }: { copy: Copy }) {
  const tone = useRef<ToneEngine | null>(null);
  const drone = useRef<ToneEngine | null>(null);
  const metro = useRef<MetronomeEngine | null>(null);
  const mic = useRef<{ stream: MediaStream; raf: number } | null>(null);
  const [supported, setSupported] = useState(true);
  const [failed, setFailed] = useState(false);

  const [reference, setReference] = useState<number>(442);

  const [micOn, setMicOn] = useState(false);
  const [micError, setMicError] = useState<string | null>(null);
  const [reading, setReading] = useState<Reading>(null);

  const [pitch, setPitch] = useState<TunerPitchId>("A");
  const [toneOn, setToneOn] = useState(false);

  const [droneNote, setDroneNote] = useState(9); // A
  const [droneOctave, setDroneOctave] = useState<number>(4);
  const [droneOn, setDroneOn] = useState(false);

  const [bpm, setBpm] = useState(120);
  const [bpmText, setBpmText] = useState("120");
  const [beats, setBeats] = useState<number>(1);
  const [metroOn, setMetroOn] = useState(false);
  const [beat, setBeat] = useState<number | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !("AudioContext" in window || "webkitAudioContext" in window)) {
      setSupported(false);
      return;
    }
    tone.current = new ToneEngine();
    drone.current = new ToneEngine();
    metro.current = new MetronomeEngine();
    metro.current.onBeat = (b) => {
      setBeat(b);
      setTimeout(() => setBeat(null), 90);
    };
    // 別のタブ・アプリに切り替えるとタイマーが間引かれ拍が乱れるため、メトロノームとマイクは止める
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        metro.current?.stop();
        setMetroOn(false);
        stopMic();
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      tone.current?.stop();
      drone.current?.stop();
      metro.current?.stop();
      stopMic();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- 初回だけ作る
  }, []);

  const freq = tunerFrequency(pitch, reference);
  const droneMidi = (droneOctave + 1) * 12 + droneNote;

  async function run(fn: () => Promise<void>) {
    try {
      setFailed(false);
      await fn();
    } catch {
      setFailed(true);
    }
  }

  // ---- マイク ----
  function stopMic() {
    if (!mic.current) return;
    cancelAnimationFrame(mic.current.raf);
    mic.current.stream.getTracks().forEach((t) => t.stop());
    mic.current = null;
    setMicOn(false);
    setReading(null);
  }

  async function startMic() {
    setMicError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setMicError(copy.micUnsupported);
      return;
    }
    // スピーカーの音を拾わないよう、ほかの音はすべて止める
    tone.current?.stop();
    drone.current?.stop();
    metro.current?.stop();
    setToneOn(false);
    setDroneOn(false);
    setMetroOn(false);
    try {
      const ctx = await audioContext();
      // 楽器の音をそのまま聴くため、声向けの処理（エコー除去・雑音除去・自動音量）は切る
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } });
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 4096;
      source.connect(analyser);
      const buf = new Float32Array(analyser.fftSize);
      const recent: number[] = [];
      let last = 0;
      const tick = (t: number) => {
        // 計算が重いので 1 秒に約 15 回だけ調べる
        if (t - last > 66) {
          last = t;
          analyser.getFloatTimeDomainData(buf);
          const f = detectPitch(buf, ctx.sampleRate);
          if (f) {
            // 直近 5 回の中央値でちらつきを抑える
            recent.push(f);
            if (recent.length > 5) recent.shift();
            const med = [...recent].sort((a, b) => a - b)[Math.floor(recent.length / 2)];
            const n = noteFromFrequency(med, referenceRef.current);
            setReading({ name: n.name, octave: n.octave, cents: n.cents, freq: med });
          } else {
            recent.length = 0;
            setReading(null);
          }
        }
        if (mic.current) mic.current.raf = requestAnimationFrame(tick);
      };
      mic.current = { stream, raf: requestAnimationFrame(tick) };
      setMicOn(true);
    } catch {
      setMicError(copy.micDenied);
      stopMic();
    }
  }

  // マイクの判定で、いま選んでいる基準ピッチを使う（ループの中から最新の値を読むため）
  const referenceRef = useRef(reference);
  useEffect(() => {
    referenceRef.current = reference;
  }, [reference]);

  // ---- 基準音 ----
  function toggleTone() {
    if (toneOn) {
      tone.current?.stop();
      setToneOn(false);
      return;
    }
    stopMic();
    drone.current?.stop();
    metro.current?.stop();
    setDroneOn(false);
    setMetroOn(false);
    setToneOn(true);
    void run(() => tone.current!.start(freq));
  }

  function choosePitch(p: TunerPitchId) {
    setPitch(p);
    if (toneOn) void run(() => tone.current!.start(tunerFrequency(p, reference)));
  }

  function chooseReference(hz: number) {
    setReference(hz);
    if (toneOn) void run(() => tone.current!.start(tunerFrequency(pitch, hz)));
    if (droneOn) void run(() => drone.current!.start(midiFrequency(droneMidi, hz)));
  }

  // ---- ドローン ----
  function toggleDrone() {
    if (droneOn) {
      drone.current?.stop();
      setDroneOn(false);
      return;
    }
    stopMic();
    tone.current?.stop();
    setToneOn(false);
    setDroneOn(true);
    void run(() => drone.current!.start(midiFrequency(droneMidi, reference)));
  }

  function chooseDrone(note: number, octave: number) {
    setDroneNote(note);
    setDroneOctave(octave);
    if (droneOn) void run(() => drone.current!.start(midiFrequency((octave + 1) * 12 + note, reference)));
  }

  // ---- メトロノーム ----
  function toggleMetro() {
    if (metroOn) {
      metro.current?.stop();
      setMetroOn(false);
      return;
    }
    stopMic();
    tone.current?.stop();
    setToneOn(false);
    setMetroOn(true);
    metro.current!.beatsPerBar = beats;
    void run(() => metro.current!.start(bpm));
  }

  function applyBpm(next: number) {
    const v = clampBpm(next);
    setBpm(v);
    setBpmText(String(v));
    metro.current?.setBpm(v);
  }

  function chooseBeats(n: number) {
    setBeats(n);
    if (metro.current) metro.current.beatsPerBar = n;
  }

  if (!supported) {
    return <p role="alert" className="mt-8 rounded-card border border-error bg-error-bg p-4 text-sm text-error">{copy.unsupported}</p>;
  }

  const inTune = reading && Math.abs(reading.cents) <= IN_TUNE_CENTS;
  const sectionClass = "rounded-card border border-line bg-paper p-5 sm:p-6";

  return (
    <div className="mt-8 space-y-6">
      {failed && <p role="alert" className="rounded-card border border-error bg-error-bg p-4 text-sm text-error">{copy.failed}</p>}

      {/* 基準ピッチ（マイク・基準音・ドローンで共通） */}
      <fieldset>
        <legend className="text-sm font-semibold">{copy.referenceLabel}</legend>
        <div className="mt-2 grid grid-cols-2 gap-2 [&>button]:min-h-11">
          {REFERENCE_HZ.map((hz) => (
            <Chip key={hz} pressed={reference === hz} onClick={() => chooseReference(hz)}>
              A = {hz} Hz
            </Chip>
          ))}
        </div>
      </fieldset>

      {/* チューナー（マイク） */}
      <section aria-labelledby="mic-heading" className={sectionClass}>
        <h2 id="mic-heading" className="flex items-center gap-2 text-lg font-bold text-navy">
          <MicIcon />
          {copy.micHeading}
        </h2>
        <p className="mt-2 text-sm text-muted">{copy.micHelp}</p>
        {micError && <p role="alert" className="mt-4 rounded-card border border-error bg-error-bg p-3 text-sm text-error">{micError}</p>}

        {micOn && (
          <div className="mt-5 rounded-card border border-line bg-card p-5 text-center" aria-live="polite">
            {reading ? (
              <>
                <p className="text-5xl font-bold tabular-nums text-navy">
                  {reading.name}
                  <span className="align-sub text-2xl">{reading.octave}</span>
                </p>
                <p className="mt-1 text-sm tabular-nums text-muted">
                  {reading.freq.toFixed(1)} Hz ・ {reading.cents >= 0 ? "+" : "−"}
                  {Math.abs(reading.cents).toFixed(0)} cent
                </p>
                <CentsMeter cents={reading.cents} />
                <p className={`mt-2 text-sm font-semibold ${inTune ? "text-navy" : "text-ink"}`}>
                  {inTune ? copy.micInTune : reading.cents < 0 ? copy.micFlat : copy.micSharp}
                </p>
              </>
            ) : (
              <p className="py-6 text-sm text-muted">{copy.micWaiting}</p>
            )}
          </div>
        )}

        <PlayButton on={micOn} onClick={() => (micOn ? stopMic() : void startMic())} playLabel={copy.micStart} stopLabel={copy.stop} />
      </section>

      {/* 基準音（iOS 版と同じ C G D A B♭ E） */}
      <section aria-labelledby="tuner-heading" className={sectionClass}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="tuner-heading" className="flex items-center gap-2 text-lg font-bold text-navy">
            <TuningForkIcon />
            {copy.tunerHeading}
          </h2>
          <p className="text-sm tabular-nums text-muted" aria-live="polite">
            {TUNER_PITCHES.find((p) => p.id === pitch)?.label} = {freq.toFixed(2)} Hz
          </p>
        </div>
        <p className="mt-2 text-sm text-muted">{copy.tunerHelp}</p>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">{copy.pitchLabel}</legend>
          <div className="mt-2 grid grid-cols-6 gap-2 [&>button]:min-h-11 [&>button]:px-0">
            {TUNER_PITCHES.map((p) => (
              <Chip key={p.id} pressed={pitch === p.id} onClick={() => choosePitch(p.id)}>
                {p.label}
              </Chip>
            ))}
          </div>
        </fieldset>

        <PlayButton on={toneOn} onClick={toggleTone} playLabel={copy.playTone} stopLabel={copy.stop} />
      </section>

      {/* ドローン（12 の音 × オクターブ） */}
      <section aria-labelledby="drone-heading" className={sectionClass}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 id="drone-heading" className="flex items-center gap-2 text-lg font-bold text-navy">
            <DroneIcon />
            {copy.droneHeading}
          </h2>
          <p className="text-sm tabular-nums text-muted" aria-live="polite">
            {NOTE_NAMES[droneNote]}
            {droneOctave} = {midiFrequency(droneMidi, reference).toFixed(2)} Hz
          </p>
        </div>
        <p className="mt-2 text-sm text-muted">{copy.droneHelp}</p>

        <fieldset className="mt-5">
          <legend className="text-sm font-semibold">{copy.pitchLabel}</legend>
          <div className="mt-2 grid grid-cols-6 gap-2 [&>button]:min-h-11 [&>button]:px-0">
            {NOTE_NAMES.map((n, i) => (
              <Chip key={n} pressed={droneNote === i} onClick={() => chooseDrone(i, droneOctave)}>
                {n}
              </Chip>
            ))}
          </div>
        </fieldset>
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">{copy.octaveLabel}</legend>
          <div className="mt-2 grid grid-cols-4 gap-2 [&>button]:min-h-11">
            {OCTAVES.map((o) => (
              <Chip key={o} pressed={droneOctave === o} onClick={() => chooseDrone(droneNote, o)}>
                {o}
              </Chip>
            ))}
          </div>
        </fieldset>

        <PlayButton on={droneOn} onClick={toggleDrone} playLabel={copy.playDrone} stopLabel={copy.stop} />
      </section>

      {/* メトロノーム */}
      <section aria-labelledby="metronome-heading" className={sectionClass}>
        <h2 id="metronome-heading" className="flex items-center gap-2 text-lg font-bold text-navy">
          <MetronomeIcon />
          {copy.metronomeHeading}
        </h2>

        <div className="mt-5 flex items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => applyBpm(bpm - 1)}
            disabled={bpm <= BPM_MIN}
            aria-label={copy.slower}
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card text-xl text-navy hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-40"
          >
            −
          </button>
          <label className="flex items-baseline gap-2">
            <span className="sr-only">{copy.bpmLabel}</span>
            <input
              type="number"
              inputMode="numeric"
              min={BPM_MIN}
              max={BPM_MAX}
              value={bpmText}
              onChange={(e) => setBpmText(e.target.value)}
              onBlur={() => applyBpm(Number(bpmText) || bpm)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyBpm(Number(bpmText) || bpm);
              }}
              className="w-28 rounded-xl border border-muted bg-card py-1 text-center text-4xl font-bold tabular-nums text-navy [appearance:textfield] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy [&::-webkit-inner-spin-button]:appearance-none"
            />
            <span aria-hidden="true" className="text-sm font-semibold text-muted">BPM</span>
          </label>
          <button
            type="button"
            onClick={() => applyBpm(bpm + 1)}
            disabled={bpm >= BPM_MAX}
            aria-label={copy.faster}
            className="grid h-11 w-11 place-items-center rounded-full border border-line bg-card text-xl text-navy hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-40"
          >
            +
          </button>
        </div>

        <label className="mt-5 block">
          <span className="sr-only">{copy.bpmLabel}</span>
          <input
            type="range"
            min={BPM_MIN}
            max={BPM_MAX}
            step={1}
            value={bpm}
            onChange={(e) => applyBpm(Number(e.target.value))}
            className="w-full accent-navy"
          />
        </label>
        <div aria-hidden="true" className="flex justify-between text-xs tabular-nums text-muted">
          <span>{BPM_MIN}</span>
          <span>{BPM_MAX}</span>
        </div>

        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">{copy.beatsLabel}</legend>
          <div className="mt-2 grid grid-cols-6 gap-2 [&>button]:min-h-11 [&>button]:px-0">
            {BEATS.map((n) => (
              <Chip key={n} pressed={beats === n} onClick={() => chooseBeats(n)}>
                {n === 1 ? copy.beatsNone : n}
              </Chip>
            ))}
          </div>
        </fieldset>

        {/* 拍の表示（色が変わるだけ。動きは付けない）。小節の頭は少し大きい丸 */}
        <div className="mt-4 flex items-center justify-center gap-2" aria-hidden="true">
          {Array.from({ length: beats }, (_, i) => (
            <span
              key={i}
              className={`rounded-full border border-navy ${i === 0 && beats > 1 ? "h-4 w-4" : "h-3 w-3"} ${metroOn && beat === i ? "bg-navy" : "bg-card"}`}
            />
          ))}
        </div>

        <PlayButton on={metroOn} onClick={toggleMetro} playLabel={copy.playClick} stopLabel={copy.stop} />
      </section>

      <div className="text-sm text-muted">
        <h2 className="font-semibold text-ink">{copy.notesHeading}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5">
          {copy.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}

/** −50〜+50 セントのずれを示す目盛り。真ん中が合っている位置 */
function CentsMeter({ cents }: { cents: number }) {
  const pos = 50 + Math.max(-50, Math.min(50, cents));
  return (
    <div className="relative mx-auto mt-4 h-8 max-w-xs" aria-hidden="true">
      <div className="absolute inset-x-0 top-1/2 h-px bg-line" />
      {[0, 25, 50, 75, 100].map((x) => (
        <div key={x} className={`absolute top-1/2 w-px -translate-y-1/2 ${x === 50 ? "h-6 bg-navy" : "h-3 bg-muted"}`} style={{ left: `${x}%` }} />
      ))}
      <div className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-navy shadow" style={{ left: `${pos}%` }} />
    </div>
  );
}

function PlayButton({ on, onClick, playLabel, stopLabel }: { on: boolean; onClick: () => void; playLabel: string; stopLabel: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={on}
      className={
        on
          ? "mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-button border border-navy bg-card text-sm font-semibold text-navy hover:bg-paper focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
          : "mt-5 flex min-h-12 w-full items-center justify-center gap-2 rounded-button border border-navy bg-navy text-sm font-semibold text-white transition-[filter] hover:brightness-95 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
      }
    >
      {on ? (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 fill-current"><rect x="3" y="3" width="10" height="10" rx="1.5" /></svg>
      ) : (
        <svg aria-hidden="true" viewBox="0 0 16 16" className="h-4 w-4 fill-current"><path d="M4 2.5v11l9.5-5.5z" /></svg>
      )}
      {on ? stopLabel : playLabel}
    </button>
  );
}

function TuningForkIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
      <path d="M9 3v7a3 3 0 0 0 6 0V3M12 13v8" />
    </svg>
  );
}

function MicIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
      <rect x="9" y="3" width="6" height="11" rx="3" />
      <path d="M5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />
    </svg>
  );
}

function DroneIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinecap="round">
      <path d="M3 12h2M7 8v8M11 5v14M15 8v8M19 11v2" />
    </svg>
  );
}

function MetronomeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d="M9 3h6l4 18H5zM12 17l5-9M7.5 15h9" />
    </svg>
  );
}
