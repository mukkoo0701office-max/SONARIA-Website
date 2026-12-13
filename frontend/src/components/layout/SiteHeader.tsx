"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState, type PointerEvent as ReactPointerEvent, type ReactNode } from "react";
import { getDictionary } from "@/data/dictionaries";
import { currentGroup, groupHref, navGroups, navItemHref, type NavGroupKey } from "@/data/navigation";
import { pagePaths } from "@/data/site";
import { localizedPath, stripLocale, type Locale } from "@/lib/i18n";
import HeaderScoreSearch from "./HeaderScoreSearch";
import LanguageSwitcher from "./LanguageSwitcher";
import type { PartialLocalePaths } from "@/lib/localeSwitch";
import { brand } from "@/data/brand";

// 画面上部に固定するヘッダー（2026-12-07 運営者の指示で作り直し）:
// - 1 段目: ロゴ・楽譜検索（PC は検索欄、スマホは虫眼鏡で開く。2026-12-13 claude-hub #261）・言語
// - 2 段目: ネイビーの帯にアイコン付きのメニューを 5 つ（スマホでも常に表示。ハンバーガーメニューはやめた）
//   「STRAURA Open」「音楽サービス」「Web・AI」はまとまり。見出しの文字はまとまりのページへのリンク、横の ▼ で下に一覧が開く
//   （2026-12-13 向山さんの YES。PC はマウスを乗せても開く）。まとまりの中のページでは、ヘッダーの下にサブナビを出す。
//   「STRAURAとは」「お問い合わせ」は直接のリンク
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
  const activeGroup = currentGroup(current);
  // 楽譜検索のページでは、ページの検索欄と同じものが2つ並ぶのでヘッダーの検索を出さない
  const showSearch = current !== pagePaths.scores;

  // ページを移動したら一覧と検索欄を閉じる
  useEffect(() => {
    setOpen(null);
    setSearchOpen(false);
  }, [pathname]);

  // Esc・ヘッダーの外を押したら閉じる（Esc のときはフォーカスを開いた ▼ ボタンに戻す）
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      const btn = document.getElementById(`nav-tab-${open}`);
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

  // スマホの検索欄は Esc で閉じ、虫眼鏡のボタンにフォーカスを戻す
  useEffect(() => {
    if (!searchOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      // 候補の一覧が開いているときの Esc は、まず一覧を閉じる（検索欄の部品が preventDefault する）
      if (event.key !== "Escape" || open || event.defaultPrevented) return;
      setSearchOpen(false);
      document.getElementById("header-search-toggle")?.focus();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [searchOpen, open]);

  // PC: マウスを見出しに乗せたら一覧を開き、ヘッダーから外れたら閉じる（タッチ・ペンでは開かない。▼ で開閉する）。
  // 通りすがりで開かないよう、少しとどまったときだけ開く。乗せて開いた直後に ▼ を押しても閉じない（押した人は開いていてほしい）
  const hoverTimer = useRef<number | null>(null);
  const openedByHover = useRef<NavGroupKey | null>(null);
  useEffect(() => () => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
  }, []);
  const hoverOpen = (key: NavGroupKey | null) => (event: ReactPointerEvent) => {
    if (event.pointerType !== "mouse") return;
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    hoverTimer.current = window.setTimeout(
      () => {
        openedByHover.current = key;
        setOpen(key);
      },
      key ? 120 : 0,
    );
  };
  const toggleGroup = (key: NavGroupKey) => {
    if (hoverTimer.current) window.clearTimeout(hoverTimer.current);
    setSearchOpen(false);
    if (open === key && openedByHover.current === key) {
      openedByHover.current = null;
      return;
    }
    openedByHover.current = null;
    setOpen((prev) => (prev === key ? null : key));
  };

  const openGroup = navGroups.find((g) => g.key === open);
  // 2026-12-13（claude-hub #261）: 見出しの文字はそのまとまりのページへのリンク、▼ は一覧を開閉するボタン。1つのボタンに2つの役目を持たせない
  const cellBase = "relative flex min-h-[54px] border-b-[3px] sm:items-stretch sm:justify-center";
  const cellClass = (selected: boolean) => `${cellBase} ${selected ? "border-gold" : "border-transparent"}`;
  const linkClass = (selected: boolean) =>
    `flex w-full flex-col items-center justify-center gap-1 px-0.5 pb-1 pt-1.5 sm:w-auto text-[11px] leading-tight sm:flex-row sm:gap-2 sm:text-[13px] lg:text-[14px] ${selected ? "text-white" : "text-white/85 hover:text-white"}`;

  return (
    <>
      <header ref={headerRef} className="sticky top-0 z-40 bg-card" onPointerLeave={hoverOpen(null)}>
        <div className="mx-auto flex max-w-wide items-center justify-between gap-3 px-4 py-2.5 lg:px-6 lg:py-3">
          {/* 仮: ロゴ原本が来るまでテキストのロゴ（似た画像を作って代用しない） */}
          <Link href={localizedPath(locale, "/")} aria-label={t.homeLinkLabel} className="block shrink-0">
            <span className="block font-brand text-[24px] leading-none tracking-[0.06em] text-navy lg:text-[28px]">{brand.name}</span>
            {/* ロゴの一部として扱う（ロゴ内の文字はコントラスト基準の対象外）。読み上げは aria-label に任せる */}
            <span className="mt-1 block text-[9px] tracking-[0.2em] text-gold lg:text-[10px]" aria-hidden="true">
              {dict.common.tagline}
            </span>
          </Link>

          <div className="flex min-w-0 flex-1 items-center justify-end gap-1 sm:gap-2">
            {showSearch && (
              <>
                {/* PC・タブレット: ヘッダーの右側に小さな検索欄（2026-12-13 claude-hub #261） */}
                <div role="search" aria-label={t.search} className="hidden w-full max-w-[22rem] md:block">
                  <HeaderScoreSearch locale={locale} id="header-score-q" />
                </div>
                {/* スマホ: 虫眼鏡のボタンで、ヘッダーのすぐ下に幅いっぱいの検索欄を開く */}
                <button
                  id="header-search-toggle"
                  type="button"
                  aria-expanded={searchOpen}
                  aria-controls={searchPanelId}
                  aria-label={searchOpen ? t.searchClose : t.searchOpen}
                  onClick={() => {
                    setOpen(null);
                    setSearchOpen((v) => !v);
                  }}
                  className="inline-flex h-11 w-11 flex-none items-center justify-center rounded-button text-navy hover:bg-subtle md:hidden"
                >
                  <Icon name={searchOpen ? "close" : "search"} />
                </button>
              </>
            )}
            <LanguageSwitcher locale={locale} label={dict.common.languageLabel} partial={partial} />
          </div>
        </div>

        {showSearch && searchOpen && (
          <div id={searchPanelId} role="search" aria-label={t.search} className="border-t border-line bg-card px-4 py-2.5 md:hidden">
            <HeaderScoreSearch locale={locale} id="header-score-q-mobile" autoFocus />
          </div>
        )}

        <nav aria-label={t.mainNavLabel} className="bg-navy">
          <ul className="mx-auto grid max-w-wide grid-cols-5 px-1 lg:px-6">
            {navGroups.map((g) => {
              const label = t.groups[g.key].label;
              const href = groupHref(g.key, locale);
              const isPage = current === stripLocale(href);
              const selected = open === g.key || (!open && activeGroup === g.key);
              return (
                <li key={g.key} className={cellClass(selected)} onPointerEnter={hoverOpen(g.key)}>
                  <Link href={href} aria-current={isPage ? "page" : undefined} className={linkClass(selected)}>
                    <Icon name={g.key} />
                    <span className="text-center">{label}</span>
                  </Link>
                  <button
                    id={`nav-tab-${g.key}`}
                    type="button"
                    aria-expanded={open === g.key}
                    aria-controls={panelId}
                    aria-label={open === g.key ? t.groupMenuClose(label) : t.groupMenuOpen(label)}
                    onClick={() => toggleGroup(g.key)}
                    // スマホ: セルの右上の角に小さく置く（見出しの文字とアイコンは中央のまま）。sm 以上: 文字の横に並べる
                    className="absolute right-0 top-0 flex h-6 w-6 items-center justify-center rounded text-[10px] text-white/85 hover:bg-white/10 hover:text-white sm:static sm:h-auto sm:w-8 sm:flex-none"
                  >
                    <span aria-hidden="true">{open === g.key ? "▲" : "▼"}</span>
                  </button>
                </li>
              );
            })}
            {(["about", "contact"] as const).map((key) => {
              const isCurrent = current.startsWith(pagePaths[key]);
              return (
                <li key={key} className={cellClass(!open && isCurrent)} onPointerEnter={hoverOpen(null)}>
                  <Link href={localizedPath(locale, pagePaths[key])} aria-current={isCurrent ? "page" : undefined} className={linkClass(!open && isCurrent)}>
                    <Icon name={key} />
                    <span className="text-center">{t[key]}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        {/* まとまりのページ一覧（▼ を押すか、PC でマウスを乗せると見出しの下に開く） */}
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
      {activeGroup && <SubNav locale={locale} group={activeGroup} current={current} />}
    </>
  );
}

// 2026-12-13（claude-hub #261）: まとまりの中のページにいるときに、ページ上部へ出す横並びの小さなメニュー（サブナビ）。
// ヘッダーの下に置き、スクロールで一緒に固定はしない（本文にかぶせない）。スマホで入りきらなければ横にスクロールする
function SubNav({ locale, group, current }: { locale: Locale; group: NavGroupKey; current: string }) {
  const t = getDictionary(locale).header;
  const g = navGroups.find((x) => x.key === group);
  if (!g) return null;
  const links = [
    { key: `group-${group}`, href: groupHref(group, locale), label: t.groups[group].label },
    ...g.items.map((item) => ({ key: item, href: navItemHref(item, locale), label: t.items[item].label })),
  ];
  // 今いるページ: パスがいちばん長く一致するもの（/business/ と /business/web/ のように重なるため）
  let best = -1;
  links.forEach((l, i) => {
    const p = stripLocale(l.href);
    const hit = p === "/" ? current === "/" : current.startsWith(p);
    if (hit && (best < 0 || p.length > stripLocale(links[best].href).length)) best = i;
  });
  return (
    <nav aria-label={t.subNavLabel(t.groups[group].label)} className="border-b border-line bg-card">
      <ul className="mx-auto flex max-w-wide gap-1 overflow-x-auto whitespace-nowrap px-3 py-1.5 lg:px-5">
        {links.map((l, i) => (
          <li key={l.key} className="flex-none">
            <Link
              href={l.href}
              aria-current={i === best ? "page" : undefined}
              className={`inline-flex min-h-10 items-center rounded-full px-3.5 text-[13px] ${i === best ? "bg-navy font-semibold text-white" : "text-ink hover:bg-subtle"}`}
            >
              {l.label}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// メニューのアイコン（線のアイコン。色は文字色に合わせる）。意味は横の文字で伝えるため読み上げない
function Icon({ name }: { name: NavGroupKey | "about" | "contact" | "search" | "close" }) {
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
    close: <path d="M6 6l12 12M18 6 6 18" />,
  };
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" className="flex-none">
      {paths[name]}
    </svg>
  );
}
