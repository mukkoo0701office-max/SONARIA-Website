// 講師の写真: ブラウザで正方形に切り抜いて約 600px の JPEG に描き直し（位置情報などの付加情報は消える）、
// 署名付き URL（Edge Function teacher-photo-url）で非公開のバケットへ送る。公開されるのは AI・管理人の確認を通ったあと（決定 0014）
import { submitEndpoint } from "@/lib/orders/submit";
import { TEACHER_PHOTO_MAX_BYTES, TEACHER_PHOTO_SIDE } from "./rules";

export type PhotoError = "not_image" | "too_large_source" | "decode_failed" | "too_large" | "rate_limited" | "not_connected" | "failed";

const PUBLISHABLE_KEY = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").trim();
/** 元の画像の上限（端末の写真をそのまま選べるよう大きめ。描き直したあとの上限は 512 KiB） */
const MAX_SOURCE_BYTES = 25 * 1024 * 1024;

/** 中央を正方形に切り抜き、TEACHER_PHOTO_SIDE px 以下の JPEG にする */
export async function squareJpeg(file: File): Promise<{ ok: true; blob: Blob } | { ok: false; error: PhotoError }> {
  if (!/^image\/(jpeg|png|webp|heic|heif|gif)$/i.test(file.type)) return { ok: false, error: "not_image" };
  if (file.size > MAX_SOURCE_BYTES) return { ok: false, error: "too_large_source" };
  let bitmap: ImageBitmap;
  try {
    // 端末の向き（Exif の Orientation）を反映して読む
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    return { ok: false, error: "decode_failed" };
  }
  const side = Math.min(bitmap.width, bitmap.height);
  const out = Math.min(TEACHER_PHOTO_SIDE, side);
  const canvas = document.createElement("canvas");
  canvas.width = out;
  canvas.height = out;
  const ctx = canvas.getContext("2d");
  if (!ctx) return { ok: false, error: "decode_failed" };
  ctx.fillStyle = "#ffffff"; // 透過のある画像は白地にする
  ctx.fillRect(0, 0, out, out);
  ctx.drawImage(bitmap, (bitmap.width - side) / 2, (bitmap.height - side) / 2, side, side, 0, 0, out, out);
  bitmap.close();
  for (const q of [0.85, 0.75, 0.6]) {
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", q));
    if (blob && blob.size <= TEACHER_PHOTO_MAX_BYTES) return { ok: true, blob };
  }
  return { ok: false, error: "too_large" };
}

/** 描き直した写真を送り、保存先のパスを返す（申請・変更の送信に添える） */
export async function uploadTeacherPhoto(blob: Blob): Promise<{ ok: true; path: string } | { ok: false; error: PhotoError }> {
  const submit = submitEndpoint();
  if (!submit) return { ok: false, error: "not_connected" };
  try {
    const res = await fetch(submit.replace(/\/submit$/, "/teacher-photo-url"), {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: PUBLISHABLE_KEY },
      body: JSON.stringify({ type: "image/jpeg", size: blob.size }),
      signal: AbortSignal.timeout(15000),
    });
    if (res.status === 429) return { ok: false, error: "rate_limited" };
    if (!res.ok) return { ok: false, error: "failed" };
    const { path, uploadUrl } = (await res.json()) as { path?: string; uploadUrl?: string };
    if (!path || !uploadUrl) return { ok: false, error: "failed" };
    const form = new FormData();
    form.append("cacheControl", "3600");
    form.append("", blob, "photo.jpg");
    const put = await fetch(uploadUrl, { method: "PUT", headers: { "x-upsert": "false", apikey: PUBLISHABLE_KEY }, body: form, signal: AbortSignal.timeout(60000) });
    if (put.status === 413) return { ok: false, error: "too_large" };
    if (!put.ok) return { ok: false, error: "failed" };
    return { ok: true, path };
  } catch {
    return { ok: false, error: "failed" };
  }
}
