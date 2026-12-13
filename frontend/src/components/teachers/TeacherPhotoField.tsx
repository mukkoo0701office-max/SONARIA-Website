"use client";

import { useId, useRef, useState } from "react";
import { Opt } from "@/components/forms/FormParts";
import type { Dictionary } from "@/data/dictionaries/types";
import { squareJpeg, type PhotoError } from "@/lib/teachers/photo";

/**
 * keep: 今のまま / new: 新しい写真（描き直し済み。rights: 写真の権利の確認にチェックしたか） / remove: 公開中の写真を外す
 * 2026-12-13 運営者の決定: 写真は任意・1 枚。顔が写っていてよい。写真の権利のチェック欄を付ける
 */
export type PhotoValue = { kind: "keep" } | { kind: "new"; blob: Blob; preview: string; rights: boolean } | { kind: "remove" };

/** 新しい写真を選んだのに、写真の権利の確認にチェックしていない */
export const photoRightsMissing = (v: PhotoValue) => v.kind === "new" && !v.rights;

type Props = {
  id: string;
  dict: Dictionary;
  value: PhotoValue;
  onChange: (v: PhotoValue) => void;
  /** 公開中の写真（変更フォーム） */
  currentUrl?: string | null;
  /** 確認中・見送りなどの状態の説明（変更フォーム） */
  status?: string | null;
  /** 送信を試みたあと（未チェックの写真の権利を知らせる） */
  showErrors?: boolean;
};

// プロフィール写真（任意）。選んだ写真はこの端末の中で正方形に切り抜き、約 600px の JPEG に描き直す（位置情報などは消える）。
// 送信は申請・変更の送信のとき。公開は AI・管理人の確認のあと
export default function TeacherPhotoField({ id, dict, value, onChange, currentUrl, status, showErrors }: Props) {
  const t = dict.teacherRegister;
  const f = dict.forms;
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<PhotoError | null>(null);
  const helpId = useId();

  // 作ったプレビューの URL は、差し替え・取り消しのときに解放する
  const release = () => {
    if (value.kind === "new") URL.revokeObjectURL(value.preview);
  };

  async function pick(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError(null);
    const r = await squareJpeg(file);
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
    if (!r.ok) {
      setError(r.error);
      return;
    }
    release();
    onChange({ kind: "new", blob: r.blob, preview: URL.createObjectURL(r.blob), rights: false });
  }

  const shown = value.kind === "new" ? value.preview : value.kind === "remove" ? null : (currentUrl ?? null);

  return (
    <div className="min-w-0">
      <p className="text-[14px] font-bold" id={`${id}-label`}>
        {t.photo} <Opt t={f.optional} />
      </p>
      <p id={helpId} className="mt-1 text-[12px] leading-relaxed text-muted">
        {t.photoHelp}
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-4">
        <div className="grid h-24 w-24 flex-none place-items-center overflow-hidden rounded-full border border-line bg-subtle text-muted">
          {shown ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={shown} alt={t.photoPreviewAlt} width={96} height={96} className="h-24 w-24 object-cover" />
          ) : (
            <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <circle cx="12" cy="8" r="4" />
              <path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6" />
            </svg>
          )}
        </div>
        <div className="grid gap-2">
          <label
            htmlFor={id}
            className="tactile inline-flex min-h-[44px] cursor-pointer items-center justify-center rounded-button border border-navy bg-card px-4 text-[14px] font-semibold text-navy hover:bg-subtle has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy"
            aria-disabled={busy || undefined}
          >
            {busy ? t.photoProcessing : shown ? t.photoChange : t.photoChoose}
            <input
              ref={inputRef}
              id={id}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/heic,image/heif"
              className="sr-only"
              aria-describedby={helpId}
              disabled={busy}
              onChange={(e) => pick(e.target.files?.[0])}
            />
          </label>
          {(value.kind === "new" || (value.kind === "keep" && currentUrl)) && (
            <button
              type="button"
              onClick={() => {
                release();
                onChange(currentUrl ? { kind: "remove" } : { kind: "keep" });
              }}
              className="min-h-[44px] rounded-button px-2 text-left text-[13px] text-navy underline"
            >
              {t.photoRemove}
            </button>
          )}
          {value.kind === "remove" && (
            <button type="button" onClick={() => onChange({ kind: "keep" })} className="min-h-[44px] rounded-button px-2 text-left text-[13px] text-navy underline">
              {t.photoUndoRemove}
            </button>
          )}
        </div>
      </div>
      {value.kind === "new" && (
        <div className="mt-3">
          <label htmlFor={`${id}-rights`} className="flex min-h-[44px] cursor-pointer items-start gap-2 text-[14px] leading-relaxed">
            <input
              id={`${id}-rights`}
              type="checkbox"
              checked={value.rights}
              onChange={(e) => onChange({ ...value, rights: e.target.checked })}
              aria-invalid={showErrors && !value.rights ? true : undefined}
              aria-describedby={showErrors && !value.rights ? `${id}-rights-error` : undefined}
              className="mt-1 h-5 w-5 flex-none accent-navy"
            />
            <span>{t.photoRights}</span>
          </label>
          {showErrors && !value.rights && (
            <p id={`${id}-rights-error`} data-error="true" className="mt-1 text-[13px] font-bold text-ink">
              ⚠ {t.errors.photoRights}
            </p>
          )}
        </div>
      )}
      {status && <p className="mt-2 text-[12px] leading-relaxed text-muted">{status}</p>}
      {error && (
        <p role="alert" className="mt-2 text-[13px] font-bold text-ink">
          ⚠ {t.photoErrors[error]}
        </p>
      )}
    </div>
  );
}
