"use client";

import Link from "next/link";
import type { Dictionary } from "@/data/dictionaries/types";
import { workPageLocale, type WorkSummary } from "@/data/works";
import { tr, localizedPath, type Locale } from "@/lib/i18n";

type Props = {
  work: WorkSummary;
  locale: Locale;
  t: Dictionary["scores"];
  open: boolean;
  favorite: boolean;
  onToggleOpen: () => void;
  onToggleFavorite: () => void;
  headingLevel?: 2 | 3; // 上に h2 の見出しがある画面（トップ）では 3
};

// 検索結果の 1 曲（2026-12-06 運営者の指示で縦幅を詰めた）:
// - タグ（編成・曲種・PDF 数）と「詳細」ボタンをやめ、曲名と作曲家の 1 枚のカードにする
// - カード全体が作品ページへのリンク（曲名のリンクをカード全体に広げる）。お気に入りの星だけは別のボタン
// - 押せることが分かるよう、右端に「›」、マウスを乗せる・押すと枠と背景の色が変わる。キーボードのフォーカスはカード全体に出す
export default function WorkCard({ work, locale, t, open, favorite, onToggleOpen, onToggleFavorite, headingLevel = 2 }: Props) {
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const detailsId = `work-details-${work.id}`;
  const title = tr(work.title, locale);
  const href = work.slug ? localizedPath(workPageLocale(work, locale), `/scores/${work.slug}/`) : null;
  // カード全体を覆う透明な面（曲名のリンク・ボタンに付ける）
  const cover = "text-left after:absolute after:inset-0 after:rounded-card after:content-[''] focus-visible:outline-none";

  return (
    <article className="group relative my-2 rounded-card border border-line bg-card transition-colors hover:border-navy hover:bg-subtle active:bg-subtle has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-navy">
      <div className="flex min-h-[60px] items-center gap-3 py-2.5 pl-4 pr-2">
        <div className="min-w-0 flex-1">
          <Heading className="text-[15px] font-bold leading-snug">
            {href ? (
              <Link href={href} className={cover}>
                {title}
              </Link>
            ) : (
              // デモデータ（作品ページの無い見本）: カードを押すと説明を開く
              <button type="button" onClick={onToggleOpen} aria-expanded={open} aria-controls={detailsId} className={cover}>
                {title}
              </button>
            )}
          </Heading>
          <div className="mt-0.5 truncate text-xs text-muted">{tr(work.composer, locale)}</div>
        </div>
        {/* 仮: 保存はメモリ上のみ（再読み込みで消える）。永続化はプライバシー設計後。カードのリンクより手前に置く */}
        <button
          type="button"
          onClick={onToggleFavorite}
          aria-pressed={favorite}
          aria-label={`${t.favorite}: ${title}`}
          className={`relative z-10 grid h-11 w-11 flex-none place-items-center rounded-full text-xl hover:bg-card ${favorite ? "text-gold" : "text-icon-muted"}`}
        >
          <span aria-hidden="true">{favorite ? "★" : "☆"}</span>
        </button>
        <span aria-hidden="true" className="flex-none pr-1 text-xl leading-none text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-navy motion-reduce:transition-none motion-reduce:group-hover:translate-x-0">
          ›
        </span>
      </div>

      {open && !work.slug && (
        <div id={detailsId} className="relative z-10 mx-4 mb-3 rounded-button bg-paper p-[13px] text-[13px]">
          <strong>{t.details}</strong>
          <p className="my-2">{t.detailText}</p>
          {/* 権利確認（rights_status = approved）と実ファイルの接続まで、ダウンロードは無効にしておく */}
          <button type="button" disabled className="cursor-not-allowed rounded-button border border-line bg-card px-[13px] py-[9px] text-[13px] text-muted opacity-70">
            {t.download}
          </button>
        </div>
      )}
    </article>
  );
}
