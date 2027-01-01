"use client";

// 管理画面の共通部品。サイトのデザイントークン（navy・paper・card・line・muted・ink）に合わせる

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useAdmin } from "./AdminContext";
import { toneClass, type Tone } from "./theme";

/** 日付（YYYY-MM-DD）か日時の文字列を、この端末の日付 YYYY-MM-DD にする（UTC の日時でも日本時間の日になるように） */
function localDayOf(v: string) {
  if (!v.includes("T")) return v.slice(0, 10);
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return v.slice(0, 10);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const adminRoutes = {
  login: "/admin/",
  dashboard: "/admin/dashboard/",
  tour: "/admin/tour/",
  inquiries: "/admin/inquiries/",
  inquiry: (id: string) => `/admin/inquiries/detail/?id=${encodeURIComponent(id)}`,
  calendar: "/admin/calendar/",
  /** カレンダーのその日（YYYY-MM-DD。日時の文字列でも先頭の日付を使う）を開く */
  calendarDay: (date: string, view: "day" | "week" | "month" = "day") => `/admin/calendar/?date=${localDayOf(date)}&view=${view}`,
  students: "/admin/students/",
  // メールの設定（文例・署名・自宅の場所・領収書の発行者。めったに変えないので生徒管理とは別の画面。2026-12-21 運営者の指示）
  mail: "/admin/mail/",
  receipt: (id: string) => `/admin/students/receipt/?id=${encodeURIComponent(id)}`,
  lessons: "/admin/lessons/",
  teachers: "/admin/teachers/",
  /** 講師の申請をその人の画面で開く */
  teacher: (id: string) => `/admin/teachers/?id=${encodeURIComponent(id)}`,
  // 月ごとの収益（決定 0042）
  revenue: "/admin/revenue/",
  revenueMonth: (month: string) => `/admin/revenue/?m=${month}`,
  prices: "/admin/prices/",
  analytics: "/admin/analytics/",
  videos: "/admin/videos/",
  // 楽譜の作品ページの「役に立った」とコメント（決定 0033）
  reactions: "/admin/reactions/",
  advisory: "/admin/advisory/",
} as const;

export const inputClass = "w-full rounded-control border border-muted bg-card px-3 py-2 text-[14px] text-ink";
export const buttonPrimary = "rounded-button bg-navy px-4 py-2 text-[14px] font-semibold text-white hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-50";
export const buttonSecondary = "rounded-button border border-navy bg-card px-4 py-2 text-[14px] text-navy hover:bg-subtle disabled:cursor-not-allowed disabled:opacity-50";
export const buttonDanger = "rounded-button border border-[#8a1c1c] bg-card px-4 py-2 text-[14px] text-[#8a1c1c] hover:bg-[#fdeeee]";

export function PageTitle({ title, lead, actions }: { title: string; lead?: string; actions?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div>
        <h1 className="text-xl font-bold sm:text-2xl">{title}</h1>
        {lead && <p className="mt-1 max-w-3xl text-[13px] leading-relaxed text-muted">{lead}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function Card({ title, actions, children, className = "", id }: { title?: string; actions?: React.ReactNode; children: React.ReactNode; className?: string; id?: string }) {
  return (
    <section aria-labelledby={title && id ? id : undefined} className={`min-w-0 rounded-card border border-line bg-card p-4 sm:p-5 ${className}`}>
      {(title || actions) && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          {title && (
            <h2 id={id} className="text-[15px] font-bold">
              {title}
            </h2>
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: Tone; children: React.ReactNode }) {
  return <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[12px] font-semibold ${toneClass[tone]}`}>{children}</span>;
}

export function NotConnected({ children }: { children?: React.ReactNode }) {
  const { t } = useAdmin();
  return (
    <p className="flex items-start gap-2 rounded-control border border-dashed border-muted bg-paper p-3 text-[12px] leading-relaxed text-muted">
      <Badge tone="warn">{t.common.notConnected}</Badge>
      <span>{children}</span>
    </p>
  );
}

/** 指標のタイル（数値を主役にした小さなカード） */
export function StatTile({ label, value, sub, tone, href }: { label: string; value: string; sub?: React.ReactNode; tone?: Tone; href?: string }) {
  const body = (
    <>
      <p className="text-[12px] font-semibold text-muted">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums">{value}</p>
      {sub && <div className="mt-1 text-[12px] text-muted">{sub}</div>}
      {tone && tone !== "neutral" && <span className={`absolute right-3 top-3 h-2 w-2 rounded-full ${tone === "danger" ? "bg-[#dc3c3d]" : tone === "warn" ? "bg-[#f2a600]" : tone === "good" ? "bg-[#0aac23]" : "bg-[#257de0]"}`} aria-hidden="true" />}
    </>
  );
  const cls = "relative block min-w-0 rounded-card border border-line bg-card p-4";
  return href ? (
    <Link href={href} className={`${cls} hover:border-navy focus-visible:outline focus-visible:outline-2 focus-visible:outline-navy`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

/** 切り替えボタンの組（タブ・期間・表示形式） */
// badge: 未対応の件数（0 なら出さない。バッジが無い状態が望ましい）
export function Segmented<T extends string>({ value, options, onChange, label }: { value: T; options: { value: T; label: string; badge?: number }[]; onChange: (v: T) => void; label: string }) {
  return (
    <div role="group" aria-label={label} className="inline-flex flex-wrap rounded-full border border-line bg-paper p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          aria-pressed={value === o.value}
          onClick={() => onChange(o.value)}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-full px-3 py-1 text-[13px] ${value === o.value ? "bg-navy font-semibold text-white" : "text-ink hover:bg-subtle"}`}
        >
          {o.label}
          {!!o.badge && <CountBadge n={o.badge} />}
        </button>
      ))}
    </div>
  );
}

/** 読み込み中・エラー・空の表示 */
export function LoadState({ status, empty, onRetry, children }: { status: "loading" | "ready" | "error"; empty?: boolean; onRetry?: () => void; children: React.ReactNode }) {
  const { t } = useAdmin();
  if (status === "loading")
    return (
      <div role="status" className="grid gap-2 py-6" aria-label={t.common.loading}>
        <div className="h-4 w-1/3 animate-pulse rounded bg-subtle motion-reduce:animate-none" />
        <div className="h-4 w-2/3 animate-pulse rounded bg-subtle motion-reduce:animate-none" />
        <span className="sr-only">{t.common.loading}</span>
      </div>
    );
  if (status === "error")
    return (
      <div role="alert" className="rounded-control border border-[#f2a7a7] bg-[#fdeeee] p-3 text-[13px]">
        {t.common.error}
        {onRetry && (
          <button type="button" onClick={onRetry} className="ml-3 underline">
            {t.common.retry}
          </button>
        )}
      </div>
    );
  if (empty) return <p className="py-6 text-center text-[13px] text-muted">{t.common.empty}</p>;
  return <>{children}</>;
}

/** モーダル（ネイティブの dialog 要素。Esc で閉じる・フォーカスを閉じ込める） */
/**
 * 左右に払って前後へ移る（カレンダーアプリと同じ操作）。指での操作だけに反応し、
 * 縦のスクロールは邪魔しない（横の移動が縦の 1.5 倍以上・60px 以上のときだけ払ったとみなす）
 */
export function useHorizontalSwipe(onSwipe: (dir: -1 | 1) => void) {
  const st = useRef<{ x: number; y: number } | null>(null);
  return {
    onTouchStart: (e: React.TouchEvent) => {
      st.current = e.touches.length === 1 ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
    },
    onTouchEnd: (e: React.TouchEvent) => {
      const s = st.current;
      st.current = null;
      const p = e.changedTouches[0];
      if (!s || !p) return;
      const dx = p.clientX - s.x;
      const dy = p.clientY - s.y;
      // 左へ払う＝次へ、右へ払う＝前へ
      if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy) * 1.5) onSwipe(dx < 0 ? 1 : -1);
    },
    onTouchCancel: () => {
      st.current = null;
    },
  };
}

/**
 * 下から出るシートを下に引いて閉じる（iOS のシートと同じ操作）。
 * つまみと見出しの部分だけで反応させ、本文のスクロールとは取り合わない。
 * 80px 以上、または速く下に払ったら閉じる。足りなければ元の位置に戻す
 */
export function useSheetDrag(onClose: () => void) {
  const sheet = useRef<HTMLElement | null>(null);
  const st = useRef<{ y: number; t: number; dy: number; id: number } | null>(null);
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === "mouse" || !sheet.current) return;
    // 見出しの中のボタン（閉じる）は通常どおり押せるようにする
    if ((e.target as HTMLElement).closest("button,a,input,select,textarea")) return;
    st.current = { y: e.clientY, t: e.timeStamp, dy: 0, id: e.pointerId };
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // 取れなくても動かせる
    }
    sheet.current.style.transition = "none";
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const s = st.current;
    if (!s || s.id !== e.pointerId || !sheet.current) return;
    s.dy = Math.max(0, e.clientY - s.y);
    sheet.current.style.transform = s.dy ? `translateY(${s.dy}px)` : "";
  };
  const end = (e: React.PointerEvent) => {
    const s = st.current;
    st.current = null;
    const el = sheet.current;
    if (!s || !el) return;
    const v = s.dy / Math.max(1, e.timeStamp - s.t);
    el.style.transition = "";
    el.style.transform = "";
    if (s.dy > 80 || (s.dy > 24 && v > 0.6)) onClose();
  };
  return { sheet, handlers: { onPointerDown, onPointerMove, onPointerUp: end, onPointerCancel: end } };
}

/** 確認・プレビュー用のダイアログ。スマホでは下から出るシート（つまみ付き・下に引いて閉じる）、広い画面では中央に出す */
export function Modal({ open, title, onClose, children }: { open: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { t } = useAdmin();
  const { sheet, handlers } = useSheetDrag(onClose);
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    sheet.current = d;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open, sheet]);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="admin-modal-title" className="admin-sheet w-[min(640px,92vw)] rounded-card border border-line bg-card p-0 text-ink backdrop:bg-ink/40">
      <div {...handlers} className="admin-sheet-grip border-b border-line px-5 pb-3 pt-3">
        <div aria-hidden="true" className="mx-auto mb-2 h-1 w-10 rounded-full bg-line sm:hidden" />
        <div className="flex items-center justify-between">
          <h2 id="admin-modal-title" className="text-[15px] font-bold">
            {title}
          </h2>
          <button type="button" onClick={onClose} className="rounded-button px-2 py-1 text-[13px] hover:bg-subtle">
            {t.common.close}
          </button>
        </div>
      </div>
      <div className="max-h-[75vh] overflow-y-auto overscroll-contain p-5 max-sm:max-h-[78dvh] max-sm:pb-[calc(20px+env(safe-area-inset-bottom))]">{children}</div>
    </dialog>
  );
}

/** 表（横にはみ出す場合は表だけスクロール） */
export function Table({ head, children, caption }: { head: React.ReactNode; children: React.ReactNode; caption?: string }) {
  return (
    <div className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
      <table className="w-full min-w-[560px] border-collapse text-left text-[13px]">
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead className="border-b border-line text-[12px] text-muted">{head}</thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Field({ label, htmlFor, children, hint }: { label: string; htmlFor: string; children: React.ReactNode; hint?: string }) {
  return (
    <div className="grid min-w-0 gap-1">
      <label htmlFor={htmlFor} className="text-[12px] font-semibold text-muted">
        {label}
      </label>
      {children}
      {hint && <p className="text-[11px] text-muted">{hint}</p>}
    </div>
  );
}

/** 期限までの日数（負なら超過） */
export function daysUntil(iso: string | undefined, today = new Date()): number | null {
  if (!iso) return null;
  const d = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso);
  const t0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const d0 = new Date(d.getFullYear(), d.getMonth(), d.getDate());
  return Math.round((d0.getTime() - t0.getTime()) / 86_400_000);
}

/** 戻るボタン。管理画面の中から来たときはブラウザの「戻る」と同じ（絞り込み・スクロール位置が戻る）。
 *  通知メールなどから直接開いたときは、一覧（fallback）へ移る */
export function BackButton({ fallback, label }: { fallback: string; label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      onClick={() => {
        let depth = 0;
        try {
          depth = Number(sessionStorage.getItem("admin:depth") ?? "0");
        } catch {
          depth = 0;
        }
        if (depth > 1 && window.history.length > 1) router.back();
        else router.push(fallback);
      }}
      className="inline-flex min-h-[44px] items-center gap-1 rounded-full border border-line bg-card pl-2.5 pr-4 text-[14px] font-semibold text-navy hover:bg-subtle focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
    >
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m15 5-7 7 7 7" />
      </svg>
      {label}
    </button>
  );
}

/** 一覧のスクロール位置を覚えて、戻ってきたときに戻す（データの読み込みが終わってから） */
export function useScrollRestore(ready: boolean) {
  useEffect(() => {
    const key = `admin:scroll:${window.location.pathname}`;
    if (ready) {
      try {
        const y = Number(sessionStorage.getItem(key) ?? "0");
        if (y > 0) requestAnimationFrame(() => window.scrollTo(0, y));
      } catch {
        // 保存できない環境では何もしない
      }
    }
    let t: number | undefined;
    const onScroll = () => {
      window.clearTimeout(t);
      t = window.setTimeout(() => {
        try {
          sessionStorage.setItem(key, String(Math.round(window.scrollY)));
        } catch {
          // 同上
        }
      }, 150);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.clearTimeout(t);
    };
  }, [ready]);
}

/** 詳細画面の下に固定する操作のバー（その案件で次にやる操作だけを置く）。
 *  画面の下端に貼り付く。ホーム画面から開いたときは、下のアドレスバーの上（--admin-bottom）に置く */
export function ActionBar({ children, label }: { children: React.ReactNode; label: string }) {
  return (
    <div
      role="region"
      aria-label={label}
      className="sticky bottom-[var(--admin-bottom)] z-30 -mx-4 mt-4 flex flex-wrap items-center gap-2 border-t border-line bg-card/95 px-4 py-3 backdrop-blur lg:bottom-[calc(0.75rem+var(--admin-bottom))] lg:mx-0 lg:rounded-card lg:border lg:shadow-sm"
    >
      {children}
    </div>
  );
}

/** id の要素（見出し）の入ったカードまでスクロールし、中の最初の入力欄にフォーカスする */
export function jumpTo(id: string, focusSelector?: string) {
  const el = document.getElementById(id);
  const box = el?.closest("section") ?? el;
  if (!box) return;
  const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  box.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  const target = focusSelector ? (document.querySelector(focusSelector) as HTMLElement | null) : null;
  window.setTimeout(() => target?.focus({ preventScroll: true }), reduce ? 0 : 350);
}

/** 未対応の件数のバッジ（赤。0 なら出さない） */
export function CountBadge({ n, className = "" }: { n: number; className?: string }) {
  const { t } = useAdmin();
  if (!n) return null;
  return (
    <span className={`relative inline-flex min-w-[20px] items-center justify-center rounded-full bg-[#b42318] px-1.5 text-[11px] font-bold leading-[20px] text-white tabular-nums ${className}`}>
      <span aria-hidden="true">{n > 99 ? "99+" : n}</span>
      <span className="sr-only">{t.badgeCount(n)}</span>
    </span>
  );
}
