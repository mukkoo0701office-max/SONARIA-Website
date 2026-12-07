// 音名と周波数（基準音の「12の音」で使う）。
// 2026-12-07 運営者の指示でマイクのチューナーはなくした（音の高さの判定は削除）

export const NOTE_NAMES = ["C", "C♯", "D", "E♭", "E", "F", "F♯", "G", "G♯", "A", "B♭", "B"] as const;

/** MIDI 番号の周波数。referenceHz は A4 の高さ（440 / 442） */
export function midiFrequency(midi: number, referenceHz: number): number {
  return referenceHz * Math.pow(2, (midi - 69) / 12);
}
