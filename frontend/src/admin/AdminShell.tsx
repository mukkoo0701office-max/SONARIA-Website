"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAdmin } from "./AdminContext";
import { badgeText, countBadges, type BadgeCounts } from "./badges";
import { adminAuth } from "./auth";
import { adminRoutes, useSheetDrag } from "./ui";
import StandaloneNavBar from "@/components/layout/StandaloneNavBar";
import { pagePaths } from "@/data/site";
import { withBasePath } from "@/lib/paths";

// 広告・PDF の保護・通知の設定は、本番でデータの入口が無く動かないので、メニューと画面から外した（2026-12-13 管理画面の整理）。
// 収益は、実際の予約と入金から数える画面に作り直して戻した（2027-01-01。決定 0042）
type Section = "dashboard" | "revenue" | "tour" | "inquiries" | "lessons" | "students" | "calendar" | "teachers" | "prices" | "advisory" | "analytics" | "videos" | "reactions" | "mail";
const sections: Section[] = ["dashboard", "revenue", "tour", "inquiries", "lessons", "students", "calendar", "teachers", "prices", "advisory", "analytics", "videos", "reactions", "mail"];
// 毎日使うもの（スマホは画面上のタブ、PC はサイドバーの上段。2026-12-12 運営者の指示で下から上へ移した）
// スマホのタブは 5 つ（ホーム・案件・カレンダー・生徒・その他）。生徒の情報は生徒の画面に集めるので、よく開く（2026-12-21 運営者の選びで「その他」から上へ）
const primary: Section[] = ["dashboard", "inquiries", "calendar", "students"];
// それ以外（スマホは「その他」、PC はサイドバーの下段）
// レッスン予約の一覧は「案件」に統合（予約申請の種類で絞り込む）。画面とリンクは残す
// 顧問・広告枠（Web・AI 顧問の契約と広告枠。docs/payments/ADVISORY_DESIGN.md）は料金の隣に置く
// メールの設定（文例・署名・自宅の場所）はめったに触らないので「その他」に置く（2026-12-21）
const secondary: Section[] = ["revenue", "mail", "prices", "advisory", "teachers", "analytics", "reactions", "videos", "tour"];

// タブのアイコン（装飾。名前は文字で出す）
function TabIcon({ s }: { s: Section | "more" }) {
  const common = { width: 22, height: 22, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  if (s === "dashboard") return <svg {...common}><path d="M3 11.5 12 4l9 7.5" /><path d="M5.5 10v9.5h13V10" /></svg>;
  if (s === "inquiries") return <svg {...common}><path d="M3.5 13.5 6 5.5h12l2.5 8" /><path d="M3.5 13.5v5h17v-5h-5.5a3 3 0 0 1-6 0z" /></svg>;
  if (s === "calendar") return <svg {...common}><rect x="3.5" y="5" width="17" height="15" rx="2" /><path d="M3.5 9.5h17M8 3v4M16 3v4" /></svg>;
  if (s === "students") return <svg {...common}><circle cx="12" cy="8.5" r="3.5" /><path d="M5 20c.8-3.6 3.6-5.5 7-5.5s6.2 1.9 7 5.5" /></svg>;
  return <svg {...common}><circle cx="5.5" cy="12" r="1.4" /><circle cx="12" cy="12" r="1.4" /><circle cx="18.5" cy="12" r="1.4" /></svg>;
}

// ホーム画面から開いたときの下のアドレスバー（公開サイトと同じ部品）で、「戻る」の行き先にするトップ。
// 毎回同じものを渡す（作り直すと履歴の数え直しが毎回走るため、部品の外で 1 度だけ作る）
const adminHome = {
  href: withBasePath(adminRoutes.dashboard),
  isHome: (path: string) => path.endsWith(adminRoutes.dashboard),
};

// 管理画面の共通レイアウト。セッションが無ければログイン画面へ戻す。
// 注: これは画面の出し分けで、アクセス制御ではない。本当の制御はサーバー側（管理者 API がセッションを検証）で行う
export default function AdminShell({ children }: { children: React.ReactNode }) {
  const { t, locale, setLocale, session, ready, refreshSession, repo } = useAdmin();
  const pathname = usePathname();
  // 未対応の件数（バッジ）。ページを移ったとき・画面に戻ったとき・1 分ごとに数え直す
  const [badges, setBadges] = useState<BadgeCounts | null>(null);
  useEffect(() => {
    if (!repo) return;
    let alive = true;
    const load = () => repo.listNextActions("ja").then((list) => alive && setBadges(countBadges(list)), () => undefined);
    void load();
    const iv = window.setInterval(load, 60000);
    const onVis = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      window.clearInterval(iv);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [repo, pathname]);
  const countOf = (sec: Section | "more"): number => {
    if (!badges) return 0;
    if (sec === "dashboard" || sec === "inquiries" || sec === "calendar" || sec === "students" || sec === "teachers" || sec === "advisory" || sec === "reactions" || sec === "more") return badges[sec];
    return 0;
  };
  // 件数のバッジ（0 なら出さない）。読み上げでは「（3 件）」
  const badge = (sec: Section | "more", cls = "") => {
    const n = countOf(sec);
    if (!n) return null;
    return (
      <span className={`${cls.includes("absolute") ? "" : "relative "}inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#b42318] px-1.5 text-[11px] font-bold leading-[20px] text-white tabular-nums ${cls}`}>
        <span aria-hidden="true">{badgeText(n)}</span>
        <span className="sr-only">{t.badgeCount(n)}</span>
      </span>
    );
  };
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const moreDrag = useSheetDrag(() => setMenuOpen(false));

  useEffect(() => {
    // ログイン後に、開こうとしていたページ（通知メールのリンクなど）へ戻れるようにする
    if (ready && !session) {
      const here = window.location.pathname.replace(/^.*?(\/admin\/)/, "/admin/") + window.location.search;
      router.replace(`${adminRoutes.login}?next=${encodeURIComponent(here)}`);
    }
  }, [ready, session, router]);

  useEffect(() => setMenuOpen(false), [pathname]);

  // 戻るボタン用: このタブで管理画面の中を何ページ見たか（通知メールから直接開いたときは 1）
  useEffect(() => {
    try {
      sessionStorage.setItem("admin:depth", String(Number(sessionStorage.getItem("admin:depth") ?? "0") + 1));
    } catch {
      // 保存できない環境では、戻るボタンは一覧へのリンクとして動く
    }
  }, [pathname]);

  // スマホ: 下にスクロールしたら上のバーのうちロゴの列だけを隠し、少しでも上に戻したら出す（Safari・X などと同じ）。
  // タブの列は隠さず、いつでも 1 タップで移れるようにする。PC 幅・キーボード操作中（バーの中にフォーカス）は隠さない
  const [headerHidden, setHeaderHidden] = useState(false);
  const headerRef = useRef<HTMLElement>(null);
  // 隠すときに上へずらす量（ロゴの列の高さ）
  const brandRowRef = useRef<HTMLDivElement>(null);
  const [brandRowHeight, setBrandRowHeight] = useState(0);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 1023.98px)");
    let last = window.scrollY;
    let ticking = false;
    const onScroll = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(() => {
        ticking = false;
        const y = window.scrollY;
        const dy = y - last;
        if (!mq.matches || y < 64 || headerRef.current?.contains(document.activeElement)) setHeaderHidden(false);
        else if (dy > 6) setHeaderHidden(true);
        else if (dy < -6) setHeaderHidden(false);
        if (Math.abs(dy) > 6 || y < 64) last = y;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);
  useEffect(() => setHeaderHidden(false), [pathname]);
  // PC 幅のサイドバーをヘッダーの下に止めるため、ヘッダーの高さを CSS 変数にする
  const [headerHeight, setHeaderHeight] = useState(64);
  useEffect(() => {
    const el = headerRef.current;
    const row = brandRowRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const ro = new ResizeObserver(() => {
      setHeaderHeight(el.offsetHeight);
      if (row) setBrandRowHeight(row.offsetHeight);
    });
    ro.observe(el);
    if (row) ro.observe(row);
    return () => ro.disconnect();
    // ログインの確認が済むまでヘッダーは出ないので、出たときに測り直す
  }, [ready, session]);

  // 「その他」を Esc で閉じる
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setMenuOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  if (!ready || !session) {
    return (
      <div role="status" className="grid min-h-dvh place-items-center text-[13px] text-muted">
        {t.common.loading}
      </div>
    );
  }

  // 予約申請の画面は「案件」の中として扱う
  const found = sections.find((s) => pathname?.includes(`/admin/${s}`)) ?? "dashboard";
  const current: Section = found === "lessons" ? "inquiries" : found;

  async function logout() {
    await adminAuth.logout();
    await refreshSession();
    router.replace(adminRoutes.login);
  }

  const item = (sec: Section, icon: boolean) => (
    <li key={sec}>
      <Link
        href={adminRoutes[sec]}
        aria-current={current === sec ? "page" : undefined}
        className={`flex items-center justify-between gap-2 rounded-control px-3 py-2 text-[14px] ${current === sec ? "bg-navy/10 font-semibold text-navy" : "text-ink hover:bg-subtle"}`}
      >
        <span className={`flex min-w-0 items-center gap-3 ${icon ? "" : "pl-[34px]"}`}>
          {icon && <span className={`flex-none ${current === sec ? "" : "text-muted"}`}><TabIcon s={sec} /></span>}
          {t.nav[sec]}
        </span>
        {badge(sec)}
      </Link>
    </li>
  );
  // PC のサイドバー: 毎日使うもの → 区切り → その他
  const nav = (
    <nav aria-label={t.menu}>
      <ul className="grid gap-0.5">{primary.map((s) => item(s, true))}</ul>
      <p className="mx-3 mb-2 mt-4 border-t border-line">
        <span className="sr-only">{t.more}</span>
      </p>
      <ul className="grid gap-0.5">{secondary.map((s) => item(s, false))}</ul>
    </nav>
  );
  const inSecondary = secondary.includes(current);

  return (
    <div className="min-h-dvh bg-page print:bg-white">
      {session.kind === "demo" && (
        <div role="note" className="print:hidden border-b border-[#f5cf7a] bg-[#fff8e6] px-4 py-2 text-[12px] leading-relaxed text-[#6b4a00]">
          <span className="mr-2 rounded-full border border-[#f5cf7a] bg-card px-2 py-0.5 font-bold">{t.common.demo}</span>
          {t.demoBanner}
        </div>
      )}
      <header
        ref={headerRef}
        onFocusCapture={() => setHeaderHidden(false)}
        data-admin-header=""
        data-hidden={headerHidden ? "true" : undefined}
        style={headerHidden ? { transform: `translateY(-${brandRowHeight}px)` } : undefined}
        className="print:hidden sticky top-0 z-30 border-b border-line bg-card/95 backdrop-blur transition-transform duration-200 motion-reduce:transition-none"
      >
        <div ref={brandRowRef} className="mx-auto flex max-w-[1400px] items-center justify-between gap-2 px-3 py-3 sm:gap-3 sm:px-4 lg:max-w-none lg:px-7">
          <div className="flex min-w-0 items-center gap-2 sm:gap-3">
            {/* 仮: ロゴの原本が来るまでテキストのロゴ（CLAUDE.md） */}
            <Link href={adminRoutes.dashboard} className="font-brand text-lg tracking-[0.12em] text-navy">
              STRAURA <span className="ml-1 hidden align-middle font-sans text-[12px] tracking-normal text-muted sm:inline">{t.brand.replace("STRAURA ", "")}</span>
            </Link>
          </div>
          <div className="flex flex-none items-center gap-1.5 sm:gap-2">
            <button type="button" onClick={() => setLocale(locale === "ja" ? "en" : "ja")} className="whitespace-nowrap rounded-control border border-line px-2.5 py-1.5 text-[13px] hover:bg-subtle sm:px-3" lang={locale === "ja" ? "en" : "ja"}>
              {t.langSwitch}
            </button>
            <button type="button" onClick={logout} className="whitespace-nowrap rounded-control border border-navy px-2.5 py-1.5 text-[13px] text-navy hover:bg-subtle sm:px-3">
              {t.logout}
            </button>
          </div>
        </div>
        {/* スマホ: ロゴの下のタブ（どのページからでも 1 タップ。2026-12-12 運営者の指示で画面の下から上へ移した） */}
        <nav aria-label={t.menu} className="border-t border-line lg:hidden">
          <ul className="mx-auto grid max-w-[560px] grid-cols-5">
            {primary.map((sec) => (
              <li key={sec}>
                <Link
                  href={adminRoutes[sec]}
                  aria-current={current === sec ? "page" : undefined}
                  className={`relative flex min-h-[52px] flex-col items-center justify-center gap-0.5 text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy ${current === sec ? "font-semibold text-navy" : "text-muted"}`}
                >
                  <span className="relative">
                    <TabIcon s={sec} />
                    {badge(sec, "absolute -right-3 -top-1.5 ring-2 ring-card")}
                  </span>
                  {t.nav[sec]}
                </Link>
              </li>
            ))}
            <li>
              <button
                type="button"
                aria-expanded={menuOpen}
                aria-controls="admin-more"
                onClick={() => setMenuOpen((o) => !o)}
                className={`flex min-h-[52px] w-full flex-col items-center justify-center gap-0.5 text-[11px] focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-navy ${inSecondary || menuOpen ? "font-semibold text-navy" : "text-muted"}`}
              >
                <span className="relative">
                  <TabIcon s="more" />
                  {badge("more", "absolute -right-3 -top-1.5 ring-2 ring-card")}
                </span>
                {t.more}
              </button>
            </li>
          </ul>
        </nav>
      </header>
      {/* PC: 左に淡い面のメニュー、右に白い地の本文（2026-12-24）。メニューの面は、本文が短くても画面の下まで続ける */}
      <div className="lg:grid lg:grid-cols-[232px_minmax(0,1fr)] print:block" style={{ minHeight: `calc(100dvh - ${headerHeight}px)` }}>
        <aside className="hidden border-r border-line bg-paper lg:block print:!hidden">
          <div className="sticky overflow-y-auto px-4 py-6" style={{ top: headerHeight, maxHeight: `calc(100dvh - ${headerHeight}px)` }}>{nav}</div>
        </aside>
        <main id="admin-main" className="min-w-0 px-4 pb-6 pt-5 lg:mx-auto lg:w-full lg:max-w-[1208px] lg:px-12 lg:pb-12 lg:pt-8 print:max-w-none print:p-0">
          {children}
        </main>
      </div>

      {/* ホーム画面から開いたときだけ、公開サイトと同じ下のアドレスバー（戻る・アドレス・更新・共有）を出す */}
      <div className="print:hidden">
        <StandaloneNavBar copy={t.standaloneNav} locale={locale} scoresPath={pagePaths.scores} home={adminHome} />
      </div>

      {/* スマホ: 「その他」のシート */}
      {menuOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button type="button" aria-label={t.common.close} className="absolute inset-0 bg-ink/30" onClick={() => setMenuOpen(false)} />
          <div
            id="admin-more"
            ref={(el) => {
              moreDrag.sheet.current = el;
            }}
            role="dialog"
            aria-modal="true"
            aria-label={t.moreTitle}
            className="admin-more-sheet absolute inset-x-0 bottom-0 max-h-[80dvh] overflow-y-auto rounded-t-[20px] bg-card px-4 pb-[calc(16px+env(safe-area-inset-bottom))] shadow-lg"
          >
            <div {...moreDrag.handlers} className="admin-sheet-grip -mx-4 px-5 pb-2 pt-3">
              <div aria-hidden="true" className="mx-auto mb-3 h-1 w-10 rounded-full bg-line" />
              <p className="text-[13px] font-semibold text-muted">{t.moreTitle}</p>
            </div>
            <ul className="grid grid-cols-2 gap-2">
              {secondary.map((sec) => (
                <li key={sec}>
                  <Link
                    href={adminRoutes[sec]}
                    aria-current={current === sec ? "page" : undefined}
                    className={`flex min-h-[48px] items-center justify-between gap-2 rounded-control border px-3 text-[14px] ${current === sec ? "border-navy bg-navy font-semibold text-white" : "border-line text-ink"}`}
                  >
                    <span>{t.nav[sec]}</span>
                    {badge(sec)}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </div>
  );
}
