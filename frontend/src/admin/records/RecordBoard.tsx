"use client";

// 型：自己ベスト（主役）＋カウントアップ＋実績解除（強弱記号バッジ）。2026-12-23 運営者の依頼「ワクワクする・モチベーションが上がるデザインに」。
// 見た目の一言：「客席が pp から fff へ育っていく記録の板」。紺の板に、最高記録を白で大きく、届いた段だけ金で灯す。
// 色は承認済みのネイビー・ゴールド・白だけ（ゴールドの文字はネイビーの上だけ。5.11:1）。
// 数字は GA4 の実数だけ。何日分から数えた最高かを必ず書き、記録に届いていない日もそのまま出す

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAdmin, useAdminData } from "../AdminContext";
import { fmtNumber, fmtShortDate } from "../i18n";
import { adminRoutes } from "../ui";
import { recordCopy } from "./copy";
import { CountUp, NoteConfetti } from "./motion";
import { dayRecord, dynamicsProgress, MIN_DAYS_FOR_NEW, mondayOf, shiftDay, weekRecord, type DailyTraffic, type RecordResult } from "./records";

const SEEN_KEY = "sonaria-admin-record-seen";

/** この端末でまだ祝っていない新記録なら true を返し、祝ったことにする（同じ日の記録は1回だけ） */
function firstSight(date: string): boolean {
  try {
    if (localStorage.getItem(SEEN_KEY) === date) return false;
    localStorage.setItem(SEEN_KEY, date);
  } catch {
    // 保存できない端末では、開くたびに祝う
  }
  return true;
}

function useRecordFormat() {
  const { locale } = useAdmin();
  const c = recordCopy[locale];
  const n = (v: number) => fmtNumber(Math.round(v), locale);
  return {
    c,
    n,
    people: (v: number) => `${n(v)}${c.people}`,
    date: (iso: string) => fmtShortDate(iso, locale),
    dateLong: (iso: string) => new Intl.DateTimeFormat(locale === "ja" ? "ja-JP" : "en-GB", { month: "long", day: "numeric", weekday: "short" }).format(new Date(`${iso}T00:00:00`)),
  };
}

function NewMark() {
  const { c } = useRecordFormat();
  return <span className="inline-flex items-center whitespace-nowrap rounded-full bg-gold px-3 py-1 text-[13px] font-bold text-navy">{c.isNew}</span>;
}

/**
 * 型：強弱記号バッジ。くさび（クレッシェンド）が左から金で埋まり、届いた記号が灯る。
 * くさびは、切り抜く箱と中身を逆向きに同じだけ動かして伸ばす（transform だけ。900ms）
 */
function Dynamics({ days }: { days: DailyTraffic[] }) {
  const { c, n, people, date } = useRecordFormat();
  const { steps, next, fill } = dynamicsProgress(days);
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  const latest = [...steps].reverse().find((s) => s.reachedOn);
  const hidden = (1 - (grown ? fill : 0)) * 100;
  const wedge = "transition-transform duration-[900ms] ease-[cubic-bezier(0.23,1,0.32,1)]";
  return (
    <div className="min-w-0">
      <h3 className="text-[14px] font-bold">{c.dynamicsTitle}</h3>
      <p className="mt-0.5 text-[12px] text-white/75">{c.dynamicsNote}</p>
      <div aria-hidden="true" className="relative mt-4 h-9 overflow-hidden">
        <svg viewBox="0 0 700 36" preserveAspectRatio="none" className="absolute inset-0 h-full w-full text-white">
          <polygon points="0,18 700,1 700,35" fill="currentColor" opacity="0.14" />
        </svg>
        <div className={`absolute inset-0 overflow-hidden ${wedge}`} style={{ transform: `translateX(-${hidden}%)` }}>
          <svg viewBox="0 0 700 36" preserveAspectRatio="none" className={`h-full w-full text-gold ${wedge}`} style={{ transform: `translateX(${hidden}%)` }}>
            <polygon points="0,18 700,1 700,35" fill="currentColor" />
          </svg>
        </div>
      </div>
      <ol className="mt-3 grid grid-cols-7">
        {steps.map((s) => (
          <li key={s.mark} data-reached={s.reachedOn ? "" : undefined} className="flex min-w-0 flex-col items-center gap-1">
            <span
              translate="no"
              className={`flex h-9 w-9 items-center justify-center rounded-full pb-0.5 font-brand text-[16px] font-bold italic sm:h-11 sm:w-11 sm:text-[19px] ${
                s.reachedOn ? "bg-gold text-navy" : s.at === next?.at ? "border-2 border-gold text-white" : "border border-white/40 text-white/70"
              }`}
            >
              {s.mark}
            </span>
            <span className={`whitespace-nowrap text-[11px] tabular-nums ${s.reachedOn ? "text-white" : "text-white/75"}`}>{n(s.at)}</span>
            <span className="sr-only">{s.reachedOn ? c.reached(date(s.reachedOn)) : c.notReached}</span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[15px] font-bold">{next ? c.next(next.mark, people(next.at), people(next.gap)) : c.allDone}</p>
      {latest?.reachedOn && <p className="mt-1 text-[12px] text-white/75">{c.latest(latest.mark, date(latest.reachedOn))}</p>}
    </div>
  );
}

function SubRecord({ label, record, when, pace }: { label: string; record: RecordResult; when: string; pace: string }) {
  const { n } = useRecordFormat();
  return (
    <div className="min-w-0">
      <dt className="text-[13px] text-white/80">{label}</dt>
      <dd>
        <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span className="text-[30px] font-bold leading-tight">
            <CountUp value={record.best.value} format={n} />
          </span>
          {record.isNew && <NewMark />}
        </p>
        <p className="mt-0.5 text-[13px] text-white/80">{when}</p>
        <p className="mt-0.5 text-[13px] text-white/80">{pace}</p>
      </dd>
    </div>
  );
}

/** 「アクセス」のいちばん上に置く記録の板 */
export function RecordBoard({ days }: { days: DailyTraffic[] }) {
  const { c, n, people, date, dateLong } = useRecordFormat();
  const today = days[days.length - 1].date;
  const visitors = dayRecord(days, "visitors");
  const pv = dayRecord(days, "pageviews");
  const week = weekRecord(days);
  // 祝うのは主役（1日の訪問者）の新記録だけ。見せ場はページに1つ
  const newDate = visitors?.isNew ? visitors.best.date : null;
  const [run, setRun] = useState(0);
  useEffect(() => {
    if (newDate && firstSight(newDate)) setRun((r) => r + 1);
  }, [newDate]);
  // 最高の日の国の内訳（上位3つ）。機械による自動のアクセスで増えた日かどうかを見分けるため。読めなければ出さない
  const bestDate = visitors?.best.date;
  const countries = useAdminData(async (r) => (bestDate ? (await r.trafficBreakdown("country", bestDate, bestDate).catch(() => [])).slice(0, 3) : []), [bestDate]);
  if (!visitors || !pv || !week) return null;
  const short = MIN_DAYS_FOR_NEW + 1 - days.length;

  return (
    <section aria-labelledby="an-record" className="relative mt-4 min-w-0 overflow-hidden rounded-card bg-navy p-5 text-white sm:p-7">
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h2 id="an-record" className="text-[17px] font-bold">
          {c.title}
        </h2>
        <p className="text-[12px] text-white/75">{c.since(date(days[0].date), days.length)}</p>
      </div>

      <div className="mt-5 grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] lg:items-end">
        <div className="min-w-0">
          <p className="text-[14px] text-white/80">{c.dayVisitors}</p>
          <p className="mt-1 flex flex-wrap items-end gap-x-3 gap-y-2">
            <span className="text-[76px] font-bold leading-[0.95] tracking-[-0.03em] sm:text-[104px]">
              <CountUp value={visitors.best.value} format={n} />
            </span>
            {c.people && <span className="pb-1.5 text-[20px] font-bold sm:pb-3">{c.people}</span>}
            {visitors.isNew && (
              <span className="pb-2 sm:pb-4">
                <NewMark />
              </span>
            )}
          </p>
          <p className="mt-3 text-[15px] font-bold">{dateLong(visitors.best.date)}</p>
          {visitors.isNew && visitors.before && (
            <p className="mt-1 text-[13px] text-white/80">{c.beat(people(visitors.before.value), date(visitors.before.date), people(visitors.best.value - visitors.before.value))}</p>
          )}
          <p className="mt-1 text-[13px] text-white/80">{visitors.gap > 0 ? c.todayGap(people(visitors.now), people(visitors.gap)) : visitors.best.date === today ? `${c.todayBest}${c.people ? "。" : ". "}${c.settling}` : c.todayTie}</p>
          {/* 読み込み中は同じ高さを空けておく */}
          {countries.data === undefined ? <p aria-hidden="true" className="mt-1 text-[13px]">&nbsp;</p> : countries.data.length > 0 && <p className="mt-1 text-[13px] text-white/80">{c.byCountry(countries.data.map((x) => c.countryItem(c.countries[x.label] ?? x.label, n(x.value))).join(c.people ? "・" : ", "))}</p>}
          {short > 0 && <p className="mt-1 text-[13px] text-white/80">{c.young(short)}</p>}
          {newDate && (
            <button type="button" onClick={() => setRun((r) => r + 1)} className="mt-2 min-h-[44px] text-[13px] font-semibold text-white underline underline-offset-4 focus-visible:outline focus-visible:outline-2 focus-visible:outline-white motion-reduce:hidden">
              {c.replay}
            </button>
          )}
        </div>
        <Dynamics days={days} />
      </div>

      <dl className="mt-7 grid gap-5 border-t border-white/20 pt-5 sm:grid-cols-2">
        <SubRecord label={c.dayPv} record={pv} when={dateLong(pv.best.date)} pace={pv.gap > 0 ? c.todayGap(n(pv.now), n(pv.gap)) : pv.best.date === today ? c.todayBest : c.todayTie} />
        <SubRecord label={c.weekPv} record={week} when={c.weekRange(date(week.best.date), date(shiftDay(week.best.date, 6)))} pace={week.gap > 0 ? c.weekGap(n(week.now), n(week.gap)) : week.best.date === mondayOf(today) ? c.weekBest : c.weekTie} />
      </dl>
      <p className="mt-5 text-[12px] leading-relaxed text-white/75">{c.note}</p>
      <NoteConfetti run={run} />
    </section>
  );
}

/** 読み込み中の板（あとから割り込んで画面がずれないように、同じ場所を先に取る） */
export function RecordBoardLoading() {
  const { c } = useRecordFormat();
  return (
    <div role="status" className="mt-4 h-[860px] rounded-card bg-navy p-5 text-[13px] text-white/75 sm:h-[760px] sm:p-7 lg:h-[540px]">
      {c.loading}
    </div>
  );
}

/** ホームに置く記録の帯。1日の最高と、今日の位置（棒は記録に対する今日の割合） */
export function RecordStrip({ days }: { days: DailyTraffic[] }) {
  const { c, people, date } = useRecordFormat();
  const r = dayRecord(days, "visitors");
  if (!r) return null;
  return (
    <Link href={adminRoutes.analytics} className="mt-4 block min-w-0 rounded-card bg-navy px-5 py-4 text-white hover:brightness-110 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy">
      <span className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <span className="min-w-0">
          <span className="block text-[13px] text-white/80">{c.strip}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="text-[34px] font-bold leading-tight">{people(r.best.value)}</span>
            <span className="text-[13px] text-white/80">{date(r.best.date)}</span>
            {r.isNew && <NewMark />}
          </span>
        </span>
        <span className="text-[13px] text-white/80">{r.gap > 0 ? c.todayGap(people(r.now), people(r.gap)) : r.best.date === days[days.length - 1].date ? c.todayBest : c.todayTie}</span>
      </span>
      <span aria-hidden="true" className="mt-3 block h-1.5 overflow-hidden rounded-full bg-white/15">
        <span className="block h-full rounded-full bg-gold" style={{ width: `${(r.now / r.best.value) * 100}%` }} />
      </span>
    </Link>
  );
}
