"use client";

import CardImage from "./CardImage";
import { homeCardPhotos } from "@/data/images";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import TeacherRegisterCta from "@/components/teachers/TeacherRegisterCta";
import { getDictionary } from "@/data/dictionaries";
import { prefectures } from "@/data/prefectures";
import { pagePaths } from "@/data/site";
import { instrumentCategories, type InstrumentCategory, type LessonFormat } from "@/data/teachers";
import TeacherHowItWorks from "@/components/teachers/TeacherHowItWorks";
import { tr, localizedPath, type Locale } from "@/lib/i18n";
import { buildTeacherQuery } from "@/lib/teacherQuery";
import { useTeachers } from "@/lib/teachers/useTeachers";

// トップページの講師簡易検索（トップページ改修指示書 §4）。
// 詳しい条件（性別・対象・キーワード等）は講師検索ページで指定する。
// 2026-12-03: 公開中の講師が 0 人のあいだは、必ず 0 件になる検索フォームを出さず「準備中」の案内に置き換える。
// あわせて、検索 → 簡易プロフィール → 講師本人へ直接連絡、という流れ（承認済み B案）を 3 ステップで示す。
export default function TeacherQuickSearch({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.homeTeacherSearch;
  const router = useRouter();
  // 掲載中の講師はページを開いたときに読む（決定 0014）。読み込み中・読めなかったときは検索フォームを出す（講師検索のページで結果を見られる）
  const { status, teachers } = useTeachers();
  const noneYet = status === "ready" || status === "offline" ? teachers.length === 0 : false;

  const [category, setCategory] = useState<"all" | InstrumentCategory>("all");
  const [pref, setPref] = useState("all");
  const [format, setFormat] = useState<"any" | "in_person" | "online">("any");
  const [visiting, setVisiting] = useState(false);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const formats: LessonFormat[] = [];
    if (format !== "any") formats.push(format);
    if (visiting) formats.push("visiting");
    const query = buildTeacherQuery({ category, pref, formats });
    router.push(`${localizedPath(locale, pagePaths.teachers)}${query}`);
  }

  const fieldClass = "w-full rounded-control border border-muted bg-card p-[13px] text-ink";

  return (
    <div className="overflow-hidden rounded-card border border-line bg-card lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,5fr)]">
      <CardImage photo={homeCardPhotos.teachers} alt={dict.images.homeCardTeachers} />
      <div className="p-6 sm:p-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="teacher-search-heading" className="text-xl font-bold sm:text-2xl">
            {t.heading}
          </h2>
          <p className="mt-1 text-sm text-muted">{t.lead}</p>
        </div>
        {!noneYet && (
          <Link href={localizedPath(locale, pagePaths.teachers)} className="text-[13px] text-navy underline">
            {t.detailLink}
          </Link>
        )}
      </div>

      {noneYet ? (
        <div role="status" className="mt-6 rounded-control border border-line bg-paper p-5">
          <p className="text-[15px] font-bold">{t.noneYetHeading}</p>
          <p className="mt-2 text-[13px] leading-relaxed">{t.noneYetBody}</p>
          <p className="mt-3 text-[13px] leading-relaxed">
            {dict.teachers.lessonFallback.text}{" "}
            <Link href={localizedPath(locale, pagePaths.lessons)} className="font-semibold text-navy underline">
              {dict.teachers.lessonFallback.link}
            </Link>
          </p>
        </div>
      ) : (
        <>
        <form onSubmit={handleSubmit} className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_auto_auto] lg:items-end">
          <div className="grid gap-[7px]">
            <label htmlFor="quick-category" className="text-[13px] font-semibold">
              {t.instrument}
            </label>
            <select
              id="quick-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as "all" | InstrumentCategory)}
              className={fieldClass}
            >
              <option value="all">{dict.teachers.categoryAll}</option>
              {instrumentCategories.map((c) => (
                <option key={c} value={c}>
                  {dict.teachers.categories[c]}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-[7px]">
            <label htmlFor="quick-pref" className="text-[13px] font-semibold">
              {t.region}
            </label>
            <select id="quick-pref" value={pref} onChange={(e) => setPref(e.target.value)} className={fieldClass}>
              <option value="all">{dict.teachers.prefectureAll}</option>
              {prefectures.map((p) => (
                <option key={p.code} value={p.code}>
                  {tr(p, locale)}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-[7px]">
            <label htmlFor="quick-format" className="text-[13px] font-semibold">
              {t.format}
            </label>
            <select
              id="quick-format"
              value={format}
              onChange={(e) => setFormat(e.target.value as "any" | "in_person" | "online")}
              className={fieldClass}
            >
              <option value="any">{t.formatAny}</option>
              <option value="in_person">{t.formatInPerson}</option>
              <option value="online">{t.formatOnline}</option>
            </select>
          </div>

          <label className="flex min-h-[50px] cursor-pointer items-center gap-2 text-[13px]">
            <input
              type="checkbox"
              checked={visiting}
              onChange={(e) => setVisiting(e.target.checked)}
              className="h-5 w-5 accent-navy"
            />
            {t.visiting}
          </label>

          <button
            type="submit"
            className="tactile min-h-[50px] rounded-button border border-navy bg-navy px-6 text-[14px] font-semibold text-white sm:col-span-2 lg:col-span-1"
          >
            {t.submit}
          </button>
        </form>
          <TeacherHowItWorks locale={locale} compact />
        </>
      )}

      <p className="mt-4 text-xs text-muted">{t.freeNote}</p>
      {/* 講師登録の案内（PR #24 §2） */}
      <div className="mt-4">
        <TeacherRegisterCta locale={locale} compact />
      </div>
      </div>
    </div>
  );
}
