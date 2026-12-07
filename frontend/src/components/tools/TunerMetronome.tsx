"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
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
import { midiFrequency, NOTE_NAMES } from "@/lib/tools/pitch";

type Copy = Dictionary["tools"]["tuner"];

const OCTAVES = [2, 3, 4, 5] as const;
type Mode = "open" | "chromatic";

// チューナー・メトロノーム（iOS アプリ AURA Tuner & Metronome のブラウザ版）。
// 「チューナー」は基準となる音を鳴らす機能（iOS 版と同じ名前）。マイクで音を聴き取る機能はない。
// 2026-12-07 運営者の指示:
// - マイクで聴き取るチューナーはなくす
// - 基準音とドローンを「チューナー」に統合する（「開放弦」= iOS 版と同じ C G D A B♭ E、「12の音」= 全音名 × オクターブ）
// - このページだけ Apple の最新 OS のような見た目（すりガラスの面・セグメント・丸いボタン）にする。
//   色はサイトのネイビーを主役にし、ゴールドは文字に使わない（コントラストの決まりはそのまま）
// - チューナーとメトロノームは排他再生（片方を開始すると、もう片方は停止）
// - アクセント・拍子選択なし。すべてのクリック音を等しくする。
export default function TunerMetronome({ copy }: { copy: Copy }) {
  const tone = useRef<ToneEngine | null>(null);
  const metro = useRef<MetronomeEngine | null>(null);
  const [supported, setSupported] = useState(true);
  const [failed, setFailed] = useState(false);

  const [reference, setReference] = useState<number>(442);
  const [mode, setMode] = useState<Mode>("open");
  const [pitch, setPitch] = useState<TunerPitchId>("A");
  const [note, setNote] = useState(9); // A
  const [octave, setOctave] = useState<number>(4);
  const [toneOn, setToneOn] = useState(false);

  const [bpm, setBpm] = useState(120);
  const [bpmText, setBpmText] = useState("120");
  const [metroOn, setMetroOn] = useState(false);
  const [beat, setBeat] = useState(false);

  // 楽譜リストのリンク（?bpm=80&ref=442）から開いたときは、そのテンポ・基準ピッチにする（2026-12-08）
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const b = Number(q.get("bpm"));
    if (b) {
      const v = clampBpm(b);
      setBpm(v);
      setBpmText(String(v));
    }
    const r = Number(q.get("ref"));
    if (r === 440 || r === 442) setReference(r);
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("AudioContext" in window || "webkitAudioContext" in window)) {
      setSupported(false);
      return;
    }
    tone.current = new ToneEngine();
    metro.current = new MetronomeEngine();
    let beatTimer: ReturnType<typeof setTimeout> | null = null;
    metro.current.onBeat = () => {
      setBeat(true);
      if (beatTimer) clearTimeout(beatTimer);
      beatTimer = setTimeout(() => setBeat(false), 110);
    };
    // 別のタブ・アプリに切り替えるとタイマーが間引かれ拍が乱れるため、メトロノームは止める
    const onHide = () => {
      if (document.visibilityState === "hidden") {
        metro.current?.stop();
        setMetroOn(false);
        setBeat(false);
      }
    };
    document.addEventListener("visibilitychange", onHide);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      tone.current?.stop();
      metro.current?.stop();
      if (beatTimer) clearTimeout(beatTimer);
    };
  }, []);

  function frequencyOf(m: Mode, p: TunerPitchId, n: number, o: number, ref: number) {
    return m === "open" ? tunerFrequency(p, ref) : midiFrequency((o + 1) * 12 + n, ref);
  }
  const freq = frequencyOf(mode, pitch, note, octave, reference);
  const label = mode === "open" ? (TUNER_PITCHES.find((p) => p.id === pitch)?.label ?? "A") : NOTE_NAMES[note];
  const labelOctave = mode === "open" ? null : octave;

  async function run(fn: () => Promise<void>) {
    try {
      setFailed(false);
      await fn();
    } catch {
      setFailed(true);
    }
  }

  /** 設定を変えたとき、鳴っていればその音に切り替える */
  function retune(next: Partial<{ mode: Mode; pitch: TunerPitchId; note: number; octave: number; reference: number }>) {
    const m = next.mode ?? mode;
    const p = next.pitch ?? pitch;
    const n = next.note ?? note;
    const o = next.octave ?? octave;
    const r = next.reference ?? reference;
    if (next.mode !== undefined) setMode(m);
    if (next.pitch !== undefined) setPitch(p);
    if (next.note !== undefined) setNote(n);
    if (next.octave !== undefined) setOctave(o);
    if (next.reference !== undefined) setReference(r);
    if (toneOn) void run(() => tone.current!.start(frequencyOf(m, p, n, o, r)));
  }

  function toggleTone() {
    if (toneOn) {
      tone.current?.stop();
      setToneOn(false);
      return;
    }
    // 排他制御：AudioContextの再開待ち中も、前の音が開始しないように停止する。
    metro.current?.stop();
    setMetroOn(false);
    setBeat(false);
    setToneOn(true);
    void run(async () => {
      await tone.current!.start(freq);
    });
  }

  function toggleMetro() {
    if (metroOn) {
      metro.current?.stop();
      setMetroOn(false);
      return;
    }
    // チューナーを即時ミュートし、同時に再生しない。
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
    return <p role="alert" className="rounded-[22px] border border-error bg-error-bg p-4 text-sm text-error">{copy.unsupported}</p>;
  }

  return (
    <div className="space-y-6">
      {failed && <p role="alert" className="rounded-[22px] border border-error bg-error-bg p-4 text-sm text-error">{copy.failed}</p>}

      <div className="grid gap-5 lg:grid-cols-2 lg:items-start">
        {/* チューナー（基準となる音を再生） */}
        <Glass labelledBy="tone-heading">
          <div className="flex items-center justify-between gap-3">
            <h2 id="tone-heading" className="text-[22px] font-bold tracking-tight text-navy">
              {copy.toneHeading}
            </h2>
            <Segmented
              label={copy.referenceLabel}
              size="sm"
              options={REFERENCE_HZ.map((hz) => ({ value: String(hz), label: `${hz} Hz` }))}
              value={String(reference)}
              onChange={(v) => retune({ reference: Number(v) })}
            />
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-muted">{copy.toneHelp}</p>

          {/* いま鳴らす音（大きく） */}
          <div className="mt-6 text-center" aria-live="polite">
            <p className="text-[64px] font-semibold leading-none tracking-tight text-navy">
              {label}
              {labelOctave !== null && <span className="ml-0.5 align-baseline text-[28px] font-medium text-muted">{labelOctave}</span>}
            </p>
            <p className="mt-2 text-[15px] tabular-nums text-muted">
              A = {reference} Hz ・ {freq.toFixed(2)} Hz
            </p>
          </div>

          <div className="mt-6">
            <Segmented
              label={copy.modeLabel}
              options={[
                { value: "open", label: copy.modeOpen },
                { value: "chromatic", label: copy.modeChromatic },
              ]}
              value={mode}
              onChange={(v) => retune({ mode: v as Mode })}
            />
          </div>

          {mode === "open" ? (
            <fieldset className="mt-5">
              <legend className="sr-only">{copy.pitchLabel}</legend>
              <div className="grid grid-cols-6 gap-2">
                {TUNER_PITCHES.map((p) => (
                  <NoteButton key={p.id} pressed={pitch === p.id} onClick={() => retune({ pitch: p.id })}>
                    {p.label}
                  </NoteButton>
                ))}
              </div>
            </fieldset>
          ) : (
            <>
              <fieldset className="mt-5">
                <legend className="sr-only">{copy.pitchLabel}</legend>
                <div className="grid grid-cols-6 gap-2">
                  {NOTE_NAMES.map((n, i) => (
                    <NoteButton key={n} pressed={note === i} onClick={() => retune({ note: i })}>
                      {n}
                    </NoteButton>
                  ))}
                </div>
              </fieldset>
              <div className="mt-4">
                <Segmented
                  label={copy.octaveLabel}
                  showLabel
                  options={OCTAVES.map((o) => ({ value: String(o), label: String(o) }))}
                  value={String(octave)}
                  onChange={(v) => retune({ octave: Number(v) })}
                />
              </div>
            </>
          )}

          <RoundPlay on={toneOn} onClick={toggleTone} playLabel={copy.playTone} stopLabel={copy.stop} />
        </Glass>

        {/* メトロノーム */}
        <Glass labelledBy="metronome-heading">
          <h2 id="metronome-heading" className="text-[22px] font-bold tracking-tight text-navy">
            {copy.metronomeHeading}
          </h2>

          <div className="mt-6 flex items-center justify-center gap-4">
            <CircleButton label={copy.slower} disabled={bpm <= BPM_MIN} onClick={() => applyBpm(bpm - 1)}>
              <path d="M5 12h14" />
            </CircleButton>
            <label className="flex flex-col items-center">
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
                className="w-36 rounded-2xl border border-transparent bg-transparent text-center text-[64px] font-semibold leading-none tracking-tight tabular-nums text-navy [appearance:textfield] hover:border-navy/20 focus-visible:border-navy/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-navy/15 [&::-webkit-inner-spin-button]:appearance-none"
              />
              <span aria-hidden="true" className="mt-1 text-[13px] font-semibold tracking-wide text-muted">
                BPM
              </span>
            </label>
            <CircleButton label={copy.faster} disabled={bpm >= BPM_MAX} onClick={() => applyBpm(bpm + 1)}>
              <path d="M12 5v14M5 12h14" />
            </CircleButton>
          </div>

          <label className="mt-6 block">
            <span className="sr-only">{copy.bpmLabel}</span>
            <input
              type="range"
              min={BPM_MIN}
              max={BPM_MAX}
              step={1}
              value={bpm}
              onChange={(e) => applyBpm(Number(e.target.value))}
              className="h-2 w-full cursor-pointer accent-navy"
            />
          </label>
          <div aria-hidden="true" className="mt-1 flex justify-between text-[11px] tabular-nums text-muted">
            <span>{BPM_MIN}</span>
            <span>{BPM_MAX}</span>
          </div>

          {/* 拍子・アクセント設定は設けない。クリック音と拍インジケーターは単一。 */}
          <div className="mt-7 flex h-5 items-center justify-center" aria-hidden="true">
            <span className={`h-4 w-4 rounded-full transition-[background-color,box-shadow] ${metroOn && beat ? "bg-navy shadow-[0_0_0_5px_rgb(var(--rgb-navy)/0.15)]" : "bg-navy/15"}`} />
          </div>

          <RoundPlay on={metroOn} onClick={toggleMetro} playLabel={copy.playClick} stopLabel={copy.stop} />
        </Glass>
      </div>

      <Glass>
        <h2 className="text-[15px] font-semibold text-navy">{copy.notesHeading}</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-[13px] leading-relaxed text-muted">
          {copy.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      </Glass>
    </div>
  );
}

/** すりガラスの面（backdrop-filter が使えないブラウザでは、ほぼ不透明な白にする） */
function Glass({ children, labelledBy }: { children: ReactNode; labelledBy?: string }) {
  return (
    <section
      aria-labelledby={labelledBy}
      className="rounded-[30px] border border-white/80 bg-white/90 p-5 shadow-[0_16px_48px_-22px_rgb(var(--rgb-navy)/0.32),inset_0_1px_0_rgb(255_255_255/0.85)] supports-[backdrop-filter:blur(0)]:bg-white/65 supports-[backdrop-filter:blur(0)]:backdrop-blur-2xl supports-[backdrop-filter:blur(0)]:backdrop-saturate-150 sm:p-7"
    >
      {children}
    </section>
  );
}

/** iOS のセグメント（ラジオボタンの組。選んだ項目は白い面が浮く） */
function Segmented({
  label,
  options,
  value,
  onChange,
  size = "md",
  showLabel = false,
}: {
  label: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (v: string) => void;
  size?: "sm" | "md";
  showLabel?: boolean;
}) {
  return (
    <fieldset className={size === "sm" ? "shrink-0" : "w-full"}>
      <legend className={showLabel ? "mb-2 text-[13px] font-semibold text-muted" : "sr-only"}>{label}</legend>
      <div className={`flex rounded-full bg-navy/[0.07] p-1 ${size === "sm" ? "" : "w-full"}`}>
        {options.map((o) => {
          const selected = o.value === value;
          return (
            <label
              key={o.value}
              className={`relative flex flex-1 cursor-pointer items-center justify-center whitespace-nowrap rounded-full text-center font-semibold transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-navy ${
                size === "sm" ? "min-h-8 px-3 text-[12px]" : "min-h-10 px-2 text-[14px]"
              } ${selected ? "bg-white text-navy shadow-[0_2px_8px_rgb(var(--rgb-navy)/0.15)]" : "text-muted hover:text-navy"}`}
            >
              <input type="radio" className="sr-only" name={label} value={o.value} checked={selected} onChange={() => onChange(o.value)} />
              {o.label}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** 音名の丸いボタン */
function NoteButton({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      className={`aspect-square min-h-11 rounded-full text-[16px] font-semibold transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy ${
        pressed ? "bg-navy text-white shadow-[0_6px_16px_-4px_rgb(var(--rgb-navy)/0.5)]" : "bg-white/80 text-navy shadow-[inset_0_0_0_1px_rgb(var(--rgb-navy)/0.12)] hover:bg-white"
      }`}
    >
      {children}
    </button>
  );
}

function CircleButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-white/80 text-navy shadow-[inset_0_0_0_1px_rgb(var(--rgb-navy)/0.12)] hover:bg-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy disabled:opacity-40"
    >
      <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 fill-none stroke-current" strokeWidth="2.2" strokeLinecap="round">
        {children}
      </svg>
    </button>
  );
}

/** 大きな丸い再生ボタン（下に文字） */
function RoundPlay({ on, onClick, playLabel, stopLabel }: { on: boolean; onClick: () => void; playLabel: string; stopLabel: string }) {
  return (
    <div className="mt-7 flex justify-center">
      <button
        type="button"
        onClick={onClick}
        aria-pressed={on}
        className="group flex flex-col items-center gap-2 rounded-3xl p-1 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
      >
        <span
          className={`grid h-[72px] w-[72px] place-items-center rounded-full transition-[filter,box-shadow] group-hover:brightness-110 ${
            on ? "bg-white text-navy shadow-[inset_0_0_0_2px_rgb(var(--rgb-navy)),0_8px_24px_-8px_rgb(var(--rgb-navy)/0.4)]" : "bg-navy text-white shadow-[0_10px_28px_-8px_rgb(var(--rgb-navy)/0.6)]"
          }`}
        >
          {on ? (
            <svg aria-hidden="true" viewBox="0 0 24 24" className="h-7 w-7 fill-current">
              <rect x="6" y="6" width="12" height="12" rx="2.5" />
            </svg>
          ) : (
            <svg aria-hidden="true" viewBox="0 0 24 24" className="ml-1 h-8 w-8 fill-current">
              <path d="M7 4.5v15a1 1 0 0 0 1.5.86l12-7.5a1 1 0 0 0 0-1.72l-12-7.5A1 1 0 0 0 7 4.5Z" />
            </svg>
          )}
        </span>
        <span className="text-[13px] font-semibold text-navy">{on ? stopLabel : playLabel}</span>
      </button>
    </div>
  );
}
