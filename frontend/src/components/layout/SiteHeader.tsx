"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { getDictionary } from "@/data/dictionaries";
import { currentGroup, navGroupHref, navGroups, navItemHref, type NavGroupKey } from "@/data/navigation";
import { pagePaths } from "@/data/site";
import { localizedPath, stripLocale, type Locale } from "@/lib/i18n";
import LanguageSwitcher from "./LanguageSwitcher";
import HeaderScoreSearch from "./HeaderScoreSearch";
import type { PartialLocalePaths } from "@/lib/localeSwitch";
import { brand } from "@/data/brand";

// 画面上部に固定するヘッダー（2026-12-07 運営者の指示で作り直し）:
// - 1 段目: ロゴ・楽譜検索・言語
// - 2 段目: アイコン付きのメニューを 5 つ（スマホでも常に表示。ハンバーガーメニューはやめた）。2026-12-23 に紺の帯をやめ、白地に細い線にした（docs/decisions/0026）
//   「STRAURA Open」「音楽サービス」「Web・AI」はまとまり、「STRAURAとは」「お問い合わせ」は直接のリンク
// 2026-12-13 claude-hub Issue #261（向山さんの YES）:
// - まとまりの見出しの文字はそのページへのリンク（行き先は data/navigation.ts の navGroupHref）。横の ▼ ボタンで下の一覧を開閉する。
//   1 つのボタンに 2 つの役目を持たせない。PC（マウス）は見出しにカーソルを乗せても一覧が開く
// - まとまりの中のページでは、ヘッダーの下に横並びの小さなメニュー（サブナビ）を出す（本文にかぶせない）
// - 楽譜の検索欄をヘッダーに置く（PC は右側、スマホは虫眼鏡で開く）。楽譜検索のページ（/scores/）では同じ欄が並ぶので出さない
// まとまりと中身は src/data/navigation.ts
export default function SiteHeader({ locale, partial = {} }: { locale: Locale; partial?: PartialLocalePaths }) {
  const dict = getDictionary(locale);
  const t = dict.header;
  const pathname = usePathname();
  const current = stripLocale(pathname);
  const [open, setOpen] = useState<NavGroupKey | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const panelId = useId();
  const searchPanelId = useId();
  const headerRef = useRef<HTMLElement>(null);
  const hoverTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openedByHover = useRef(false);
  const activeGroup = currentGroup(current);
  // 楽譜検索のページそのもの（作品ページなど /scores/ の下のページでは出す）
  const onScoresTop = current.replace(/\/?$/, "/") === pagePaths.scores;

  // ページを移動したら一覧・検索欄を閉じる
  useEffect(() => {
    setOpen(null);
    setSearchOpen(false);
  }, [pathname]);

  // Esc・ヘッダーの外を押したら閉じる（Esc のときはフォーカスを開いた ▼ ボタンに戻す）
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const btn = document.getElementById(`nav-toggle-${open}`);
      setOpen(null);
      btn?.focus();
    };
    const onPointer = (event: PointerEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) setOpen(null);
    };
    document.addEventListener("keydown", onKeyDown);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  // PC（マウスで指せる端末）だけ、見出しにカーソルを乗せたら開く。タッチの端末では ▼ だけで開閉する
  function canHover() {
    return typeof window !== "undefined" && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  }
  function hoverOpen(key: NavGroupKey) {
    if (!canHover()) return;
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    hoverTimer.current = setTimeout(() => {
      openedByHover.current = true;
      setOpen(key);
    }, 120);
  }
  function hoverLeave() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    if (!openedByHover.current) return;
    // 見出しから下の一覧へカーソルを動かすあいだに閉じないよう、少し待つ
    hoverTimer.current = setTimeout(() => {
      openedByHover.current = false;
      setOpen(null);
    }, 250);
  }
  // PC: カーソルが「STRAURAとは」「お問い合わせ」へ移ったら、カーソルで開いた一覧はすぐ閉じる
  function hoverAway() {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    if (!openedByHover.current) return;
    openedByHover.current = false;
    setOpen(null);
  }
  function toggle(key: NavGroupKey) {
    if (hoverTimer.current) clearTimeout(hoverTimer.current);
    openedByHover.current = false;
    setOpen((prev) => (prev === key ? null : key));
  }

  const openGroup = navGroups.find((g) => g.key === open);
  const subnavGroup = navGroups.find((g) => g.key === activeGroup);
  // タブの下線（選択中は深い青）は li に付け、見出しのリンクと ▼ ボタンをまとめて 1 つのタブに見せる
  const cellClass = (selected: boolean) => `flex h-full flex-1 flex-col border-b-[3px] sm:flex-row ${selected ? "border-navy" : "border-transparent"}`;
  const linkBase = "flex min-h-[44px] flex-1 flex-col items-center justify-center gap-1 px-0.5 pt-1.5 text-[11px] leading-tight sm:flex-row sm:gap-2 sm:pb-1 sm:text-[13px] lg:text-[14px]";
  const linkClass = (selected: boolean) => `${linkBase} ${selected ? "font-semibold text-navy" : "text-muted hover:text-navy"}`;

  return (
    <>
      {/* スマホで楽譜の検索欄・コメントを書く欄に打っている間（data-score-typing。components/scores/ScoreSearch、components/library/ScoreComments）は、画面に留めない */}
      <header ref={headerRef} className="sticky top-0 z-40 bg-card max-sm:[html[data-score-typing]_&]:relative" onMouseLeave={hoverLeave}>
        <div className="mx-auto flex max-w-wide items-center justify-between gap-3 px-4 py-2.5 lg:px-6 lg:py-3">
          {/* 仮: ロゴ原本が来るまでテキストのロゴ（似た画像を作って代用しない） */}
          <Link href={localizedPath(locale, "/")} aria-label={t.homeLinkLabel} className="block shrink-0">
            <span className="block font-brand text-[24px] leading-none tracking-[0.06em] text-navy lg:text-[28px]">{brand.name}</span>
            {/* ロゴの一部として扱う（ロゴ内の文字はコントラスト基準の対象外）。読み上げは aria-label に任せる */}
            <span className="mt-1 block text-[9px] tracking-[0.2em] text-gold lg:text-[10px]" aria-hidden="true">
              {dict.common.tagline}
            </span>
          </Link>

          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            {!onScoresTop && (
              <>
                {/* PC: ヘッダーの右側に小さな検索欄 */}
                <div className="hidden w-[22rem] lg:block">
                  <HeaderScoreSearch locale={locale} id="header-score-q" />
                </div>
                {/* スマホ・タブレット: 虫眼鏡で、ヘッダーのすぐ下に幅いっぱいの検索欄を開く */}
                <button
                  type="button"
                  aria-expanded={searchOpen}
                  aria-controls={searchPanelId}
                  aria-label={searchOpen ? t.searchClose : t.searchOpen}
                  onClick={() => setSearchOpen((v) => !v)}
                  className="inline-flex h-11 w-11 items-center justify-center rounded-button text-navy hover:bg-subtle lg:hidden"
                >
                  {searchOpen ? (
                    <span aria-hidden="true" className="text-[22px] leading-none">
                      ×
                    </span>
                  ) : (
                    <Icon name="search" />
                  )}
                </button>
              </>
            )}
            <LanguageSwitcher locale={locale} label={dict.common.languageLabel} partial={partial} />
          </div>
        </div>

        {!onScoresTop && (
          <div id={searchPanelId} hidden={!searchOpen} className="border-t border-line px-4 pb-3 pt-2 lg:hidden">
            {searchOpen && <HeaderScoreSearch locale={locale} id="header-score-q-mobile" autoFocus onDone={() => setSearchOpen(false)} />}
          </div>
        )}

        <nav aria-label={t.mainNavLabel} className="border-b border-line bg-card">
          {/* 2026-12-14 幅 320px で「音楽サービ／ス」と1字だけ折れたため、5等分の grid をやめ、
              ラベルの長さに応じて幅を分ける flex にした。日本語の語は途中で折らない（break-keep）。
              余裕がある幅では flex-1 で今までどおり5等分に見える */}
          <ul className="mx-auto flex max-w-wide px-1 lg:px-6">
            {navGroups.map((g) => {
              const label = t.groups[g.key].label;
              const href = navGroupHref(g.key, locale);
              const isHead = stripLocale(href) === current;
              return (
                <li key={g.key} className={cellClass(open === g.key || (!open && activeGroup === g.key))} onMouseEnter={() => hoverOpen(g.key)}>
                  <Link href={href} aria-current={isHead ? "page" : undefined} className={linkClass(open === g.key || activeGroup === g.key)}>
                    <Icon name={g.key} />
                    <span className="break-keep text-center">{label}</span>
                  </Link>
                  <button
                    id={`nav-toggle-${g.key}`}
                    type="button"
                    aria-expanded={open === g.key}
                    aria-controls={panelId}
                    aria-label={t.groupMenu(label)}
                    onClick={() => toggle(g.key)}
                    className="flex h-11 w-full flex-none items-center justify-center text-[11px] text-muted hover:bg-paper hover:text-navy sm:h-auto sm:w-11"
                  >
                    <span aria-hidden="true">{open === g.key ? "▲" : "▼"}</span>
                  </button>
                </li>
              );
            })}
            {(["about", "contact"] as const).map((key) => {
              const isCurrent = current.startsWith(pagePaths[key]);
              return (
                <li key={key} className={cellClass(!open && isCurrent)} onMouseEnter={hoverAway}>
                  <Link href={localizedPath(locale, pagePaths[key])} aria-current={isCurrent ? "page" : undefined} className={`${linkClass(isCurrent)} sm:pb-1`}>
                    <Icon name={key} />
                    <span className="break-keep text-center">{t[key]}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* まとまりのページ一覧（▼ を押すか、PC で見出しにカーソルを乗せると、タブの下に開く） */}
        <div id={panelId} hidden={!openGroup} className="absolute inset-x-0 top-full max-h-[calc(100dvh-130px)] overflow-y-auto border-b border-line bg-card shadow-lg">
          {openGroup && (
            <div className="mx-auto max-w-wide px-4 py-4 lg:px-6 lg:py-6">
              {/* 2026-12-07 運営者の指示: どのまとまりを開いても箱の大きさをそろえる。
                  項目の高さを固定し（説明は1行）、一覧の高さを最も多いまとまり（4項目）に合わせる */}
              <p className="line-clamp-2 min-h-10 text-[13px] text-muted">{t.groups[openGroup.key].lead}</p>
              <ul className="mt-2 grid min-h-[calc(4*4.5rem+3*0.25rem)] content-start gap-1 sm:min-h-[calc(2*4.5rem+0.25rem)] sm:grid-cols-2 lg:min-h-0 lg:grid-cols-4 lg:gap-3">
                {openGroup.items.map((item) => {
                  const href = navItemHref(item, locale);
                  const isCurrent = stripLocale(href) !== "/" && current.startsWith(stripLocale(href));
                  return (
                    <li key={item}>
                      <Link
                        href={href}
                        aria-current={isCurrent ? "page" : undefined}
                        onClick={() => setOpen(null)}
                        className="flex h-[4.5rem] items-center justify-between gap-3 rounded-card border border-line px-4 hover:border-navy hover:bg-subtle"
                      >
                        <span className="min-w-0">
                          <span className={`block text-[15px] ${isCurrent ? "font-bold text-navy" : "font-semibold text-ink"}`}>{t.items[item].label}</span>
                          <span className="mt-0.5 block truncate text-xs text-muted">{t.items[item].desc}</span>
                        </span>
                        <span aria-hidden="true" className="text-lg text-muted">
                          ›
                        </span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </div>
      </header>

      {/* サブナビ: まとまりの中のページでは、そのまとまりのページを横並びで出す（固定しない。本文にかぶせない）。
          スマホで入りきらないときは横にスクロールする */}
      {subnavGroup && (
        <nav aria-label={t.subnavLabel(t.groups[subnavGroup.key].label)} className="border-b border-line bg-card">
          <ul className="mx-auto flex max-w-wide gap-1.5 overflow-x-auto whitespace-nowrap px-4 py-2 lg:px-6">
            {subnavGroup.items.map((item) => {
              const href = navItemHref(item, locale);
              const path = stripLocale(href);
              // 「Web・AI事業のご案内」（/business/）はほかの項目の上の階層なので、完全に一致したときだけ選択中にする
              const isCurrent = path === "/" ? false : item === "webIndex" ? current === path : current.startsWith(path);
              return (
                <li key={item} className="flex-none">
                  <Link
                    href={href}
                    aria-current={isCurrent ? "page" : undefined}
                    className={`inline-flex h-9 items-center rounded-full border px-3.5 text-[13px] ${isCurrent ? "border-navy bg-navy font-semibold text-white" : "border-line text-ink hover:border-navy hover:bg-subtle"}`}
                  >
                    {t.items[item].label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      )}
    </>
  );
}

// メニューのアイコン（線のアイコン。色は文字色に合わせる）。意味は横の文字で伝えるため読み上げない
function Icon({ name }: { name: NavGroupKey | "about" | "contact" | "search" }) {
  const paths: Record<typeof name, ReactNode> = {
    // 開いた楽譜（無料の楽譜ライブラリ・講師検索）
    open: (
      <>
        <path d="M3 5.5C5.5 4.5 8.5 4.5 12 6c3.5-1.5 6.5-1.5 9-.5V19c-2.5-1-5.5-1-9 .5-3.5-1.5-6.5-1.5-9-.5z" />
        <path d="M12 6v13.5" />
      </>
    ),
    // 音符（音楽サービス）
    music: (
      <>
        <path d="M9 18V5l11-2v13" />
        <circle cx="6.5" cy="18" r="2.5" />
        <circle cx="17.5" cy="16" r="2.5" />
      </>
    ),
    // 画面（Web・AI）
    web: (
      <>
        <rect x="3" y="4" width="18" height="12" rx="2" />
        <path d="M8 20h8M12 16v4" />
      </>
    ),
    about: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 11v5M12 7.5v.5" />
      </>
    ),
    contact: (
      <>
        <rect x="3" y="5" width="18" height="14" rx="2" />
        <path d="m3.5 6.5 8.5 6.5 8.5-6.5" />
      </>
    ),
    search: (
      <>
        <circle cx="10.5" cy="10.5" r="6.5" />
        <path d="m15.5 15.5 5 5" />
      </>
    ),
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
      {paths[name]}
    </svg>
  );
}
