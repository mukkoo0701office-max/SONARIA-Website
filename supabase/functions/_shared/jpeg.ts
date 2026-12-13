// 講師の写真（JPEG）の検査と、付加情報（Exif の位置情報・撮影機器・コメントなど）の除去（純粋関数・import なし）。
// 画面でも canvas で描き直して付加情報を消しているが、画面を通さずに送られた場合に備えて、サーバーでも消してから公開する。
// 残すもの: 画像の復元に必要な部分（量子化表・ハフマン表・フレーム・スキャン）と JFIF（APP0）、Adobe（APP14。色の解釈に使う）
// 消すもの: APP1〜APP13・APP15（Exif・XMP・ICC など）とコメント（COM）

export const MAX_PHOTO_SIDE = 2000;

export type JpegResult = { ok: true; bytes: Uint8Array; width: number; height: number } | { ok: false; error: string };

export function sanitizeJpeg(src: Uint8Array): JpegResult {
  if (src.length < 4 || src[0] !== 0xff || src[1] !== 0xd8) return { ok: false, error: "not_jpeg" };
  const out: number[] = [0xff, 0xd8];
  const parts: Uint8Array[] = [];
  let i = 2;
  let width = 0;
  let height = 0;
  for (;;) {
    if (i >= src.length) return { ok: false, error: "truncated" };
    if (src[i] !== 0xff) return { ok: false, error: "bad_marker" };
    // 詰め物の 0xFF を飛ばす
    while (i < src.length && src[i] === 0xff) i++;
    if (i >= src.length) return { ok: false, error: "truncated" };
    const marker = src[i];
    i++;
    if (marker === 0xd9) return { ok: false, error: "no_scan" }; // スキャンの前に終わった
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue; // 長さを持たないマーカー
    if (i + 2 > src.length) return { ok: false, error: "truncated" };
    const len = (src[i] << 8) | src[i + 1];
    if (len < 2 || i + len > src.length) return { ok: false, error: "bad_length" };
    const segStart = i - 2; // 0xFF とマーカーの位置
    const segEnd = i + len;
    // フレームの開始（SOF0〜SOF15。DHT=C4・JPG=C8・DAC=CC を除く）から縦横を読む
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      if (len < 7) return { ok: false, error: "bad_sof" };
      height = (src[i + 3] << 8) | src[i + 4];
      width = (src[i + 5] << 8) | src[i + 6];
    }
    const drop = (marker >= 0xe1 && marker <= 0xed) || marker === 0xef || marker === 0xfe;
    if (!drop) parts.push(src.subarray(segStart, segEnd).slice(0));
    if (marker === 0xda) {
      // スキャンの開始: 以降の画像データ（終端まで）はそのまま写す
      parts.push(src.subarray(segEnd).slice(0));
      break;
    }
    i = segEnd;
  }
  if (!width || !height) return { ok: false, error: "no_size" };
  if (width > MAX_PHOTO_SIDE || height > MAX_PHOTO_SIDE) return { ok: false, error: "too_big" };
  const total = out.length + parts.reduce((n, p) => n + p.length, 0);
  const bytes = new Uint8Array(total);
  bytes.set(out, 0);
  let off = out.length;
  for (const p of parts) {
    bytes.set(p, off);
    off += p.length;
  }
  return { ok: true, bytes, width, height };
}
