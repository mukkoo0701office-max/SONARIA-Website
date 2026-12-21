"use client";

import { useState } from "react";
import AddToListButton from "@/components/tools/AddToListButton";
import { trackEvent } from "@/lib/analytics";
import { getDictionary } from "@/data/dictionaries";
import type { Locale } from "@/lib/i18n";
import { withBasePath } from "@/lib/paths";

type Props = {
  label: string;
  file: string; // public/ からのパス
  remote?: string | null; // リリースの添付ファイル。渡されたときはこちらから取得する（プレビュー環境）。カタログ全体をクライアントに読み込ませないため、判定はページ側で行う
  filename: string;
  pages: number;
  bytes: number;
  preview?: { file: string; width: number; height: number } | null;
  locale: Locale; // 辞書に関数を含むため、文言はこのコンポーネント内で取得する
  listItem?: { w: string; e: string; a: string }; // 楽譜リストに入れるときの ID（2026-12-08）
  listHref?: string;
  headingLevel?: 4 | 5; // ファイル名の見出しの階層。楽器違いの版がある作品は、楽器（h3）→版（h4）の下なので 5
};

function formatSize(bytes: number): string {
  return bytes >= 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

// 1 ファイル（1 パート）の表示。PDF は「プレビュー」を押すまで読み込まない（通信量と表示速度のため）。
// 1 ページ目の画像があれば先に表示する（幅・高さを指定してレイアウトのずれを防ぐ）
export default function PdfFile({ label, file, remote, filename, pages, bytes, preview, locale, listItem, listHref, headingLevel = 4 }: Props) {
  const t = getDictionary(locale).library.work;
  const sl = getDictionary(locale).shareList;
  const [open, setOpen] = useState(false);
  // プレビュー環境では PDF をサイトに含めず、リリースの添付ファイルから取得する。
  // 添付ファイルはブラウザ内表示ができない（必ずダウンロードになる）ため、そのときはプレビュー・ブラウザで開くを出さない
  const useRemote = Boolean(remote);
  const src = useRemote ? remote! : withBasePath(file);
  const frameId = `pdf-${file.replace(/[^a-z0-9]/gi, "-")}`;

  return (
    <li className="rounded-card border border-line bg-card p-[13px]">
      <div className="flex gap-3">
        {preview && (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            // 表示は 80px 幅なので、2 倍解像度の小さな画像（tools/og/thumbs.py が作る）を使う。なければ元の画像に戻す
            src={withBasePath(preview.file.replace(/\.jpg$/, "-thumb.jpg"))}
            onError={(e) => {
              const full = withBasePath(preview.file);
              if (!e.currentTarget.src.endsWith(full)) e.currentTarget.src = full;
            }}
            width={preview.width}
            height={preview.height}
            alt={t.previewAlt(label)}
            loading="lazy"
            decoding="async"
            // 横並び（flex）の中では、画像が行の高さまで縦に引き伸ばされる。self-start で本来の縦横比のまま上に揃える
            className="h-auto w-20 flex-none self-start rounded border border-line bg-white object-contain"
          />
        )}
        <div className="min-w-0 flex-1">
          {headingLevel === 5 ? <h5 className="text-sm font-bold">{label}</h5> : <h4 className="text-sm font-bold">{label}</h4>}
          <p className="mt-0.5 break-all text-xs text-muted">{filename}</p>
          <p className="mt-0.5 text-xs text-muted">
            {t.pages(pages)} ・ {formatSize(bytes)}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {!useRemote && (
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-controls={frameId}
              className="rounded-button border border-navy bg-card px-3 py-2 text-[12px] font-semibold text-navy hover:bg-subtle"
            >
              {open ? t.closePreview : t.preview}
            </button>
            )}
            {!useRemote && (
              <a href={src} target="_blank" rel="noopener" className="rounded-button border border-navy bg-card px-3 py-2 text-[12px] font-semibold text-navy hover:bg-subtle">
                {t.open}
              </a>
            )}
            {/* 2026-12-13 運営者の指示: ダウンロードは必ず別のタブで開く（今のページから離れない） */}
            <a href={src} target="_blank" rel="noopener" onClick={() => trackEvent("score_download", { item_id: listItem?.w, part: label })} className="rounded-button border border-navy bg-navy px-3 py-2 text-[12px] font-semibold text-white hover:brightness-95">
              {t.download}
            </a>
          </div>
          {useRemote && <p className="mt-1.5 text-[11px] text-muted">{t.remoteNote}</p>}
          {listItem && listHref && (
            // ダウンロードのボタンと間をあけ、別の行に置く（押し間違いを防ぐ）
            <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-line pt-2.5">
              <AddToListButton item={listItem} listHref={listHref} copy={{ add: sl.add, added: sl.added, viewList: sl.viewList }} />
            </div>
          )}
        </div>
      </div>
      {open && <iframe id={frameId} src={src} title={t.iframeTitle(label)} className="mt-3 h-[75vh] w-full rounded border border-line bg-white" />}
    </li>
  );
}
