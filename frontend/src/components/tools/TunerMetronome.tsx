"use client";

import { useEffect, useRef, useState } from "react";
import Chip from "@/components/ui/Chip";
import type { Dictionary } from "@/data/dictionaries/types";
import {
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

type Copy = Dictionary["tools"]["tuner"];

// チューナー（基準音）とメトロノーム。iOS 版と同じく、どちらかを鳴らすともう一方は止まる。
// 音はボタンを押してから作る（ブラウザは操作なしの再生を許さないため）。設定はこの画面の中だけで持つ
export default function TunerMetronome({ copy }: { copy: Copy }) {
  const tone = useRef<ToneEngine | null>(null);
  const metro = useRef<MetronomeEngine | null>(null);
  const [supported, setSupported] = useState(true);
  const [failed, setFailed] = useState(false);

  const [pitch, setPitch] = useState<TunerPitchId>("A");
  const [reference, setReference] = useState<number>(442);
  const [toneOn, setToneOn] = useState(false);

  const [bpm, setBpm] = useState(120);
  const [bpmText, setBpmText] = useState("120");
  const [metroOn, setMetroOn] = useState(false);
  const [beat, setBeat] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined" || !("AudioContext" in window || "webkitAudioContext" in window)) {
      setSupported(false);
      return;
    }
    tone.current = new ToneEngine();
    metro.current = new MetronomeEngine();
    metro.current.onBeat = () => {
      setBeat(true);
      setTimeout(() => setBeat(false), 90);
    };
    // 別のタブ・アプリに切り替えるとタイマーが間引かれ拍が乱れるため、メトロノームは止める
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        metro.current?.stop();
        setMetroOn(false);
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      tone.current?.stop();
      metro.current?.stop();
    };
  }, []);

  const freq = tunerFrequency(pitch, reference);

  async function run(fn: () => Promise<void>) {
    try {
      setFailed(false);
      await fn();
    } catch {
      setFailed(true);
    }
  }

  function toggleTone() {
    if (toneOn) {
      tone.current?.stop();
      setToneOn(false);
      return;
    }
    metro.current?.stop();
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
  }

  function toggleMetro() {
    if (metroOn) {
      metro.current?.stop();
      setMetroOn(false);
      return;
    }
    tone.current?.stop();
    setToneOn(false);
    setMetroOn(true);
    void run(() => metro.current!.start(bpm));
  }

  function applyBpm(next: number) {
    const v = clampBpm(next);
    setBpm(v);
    setBpmText(String(v));
    metro.current?.setBpm(v);
  }

  if (!supported) {
    return <p role="alert" className="mt-8 rounded-card border border-error bg-error-bg p-4 text-sm text-error">{copy.unsupported}</p>;
  }

  return (
    <div className="mt-8 space-y-6">
      {failed && <p role="alert" className="rounded-card border border-error bg-error-bg p-4 text-sm text-error">{copy.failed}</p>}

      {/* チューナー（基準音） */}
      <section aria-labelledby="tuner-heading" className="rounded-card border border-line bg-paper p-5 sm:p-6">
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

        <fieldset className="mt-4">
          <legend className="text-sm font-semibold">{copy.referenceLabel}</legend>
          <div className="mt-2 grid grid-cols-2 gap-2 [&>button]:min-h-11">
            {REFERENCE_HZ.map((hz) => (
              <Chip key={hz} pressed={reference === hz} onClick={() => chooseReference(hz)}>
                A = {hz} Hz
              </Chip>
            ))}
          </div>
        </fieldset>

        <PlayButton on={toneOn} onClick={toggleTone} playLabel={copy.playTone} stopLabel={copy.stop} />
      </section>

      {/* メトロノーム */}
      <section aria-labelledby="metronome-heading" className="rounded-card border border-line bg-paper p-5 sm:p-6">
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

        <div className="mt-2 flex justify-center" aria-hidden="true">
          {/* 拍の表示（色が変わるだけ。動きは付けない） */}
          <span className={`h-3 w-3 rounded-full border border-navy ${metroOn && beat ? "bg-navy" : "bg-card"}`} />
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

function MetronomeIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="1.8" strokeLinejoin="round" strokeLinecap="round">
      <path d="M9 3h6l4 18H5zM12 17l5-9M7.5 15h9" />
    </svg>
  );
}
