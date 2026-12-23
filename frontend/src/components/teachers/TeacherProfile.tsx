"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import Tag from "@/components/ui/Tag";
import { getDictionary } from "@/data/dictionaries";
import { findPrefecture } from "@/data/prefectures";
import { pagePaths } from "@/data/site";
import type { Teacher } from "@/data/teachers";
import { tr, localizedPath, type Locale } from "@/lib/i18n";
import { useTeachers } from "@/lib/teachers/useTeachers";
import { usePlaces } from "@/lib/places/usePlaces";

// 講師の簡易プロフィール（承認済み B案）。
// 静的書き出しのため、URL は /teachers/profile/?id=... とし、id はマウント後に読む。
// 講師のデータはページを開いたときにデータベースから読む（決定 0014。lib/teachers/useTeachers.ts）。
// 中身がブラウザで決まるページのため、検索エンジンには載せない（profile/page.tsx の noindex）
export default function TeacherProfile({ locale }: { locale: Locale }) {
  const dict = getDictionary(locale);
  const t = dict.teacherProfile;
  const tt = dict.teachers;
  const { status, teachers, retry } = useTeachers();
  const places = usePlaces();
  const [id, setId] = useState<string | null>(null);

  useEffect(() => {
    setId(new URLSearchParams(window.location.search).get("id") ?? "");
  }, []);

  const searchHref = localizedPath(locale, pagePaths.teachers);
  const found: Teacher | undefined = id ? teachers.find((x) => x.id === id) : undefined;
  // デモ講師（プレビュー）は読み込みを待たずに出す。それ以外は読み込みが終わるまで待つ
  const teacher: Teacher | null | undefined = found ?? (id === null || status === "loading" ? undefined : null);

  if (teacher === undefined) {
    return (
      <p className="my-10 text-sm text-muted" aria-busy="true" role="status">
        {tt.loading}
      </p>
    );
  }

  if (teacher === null && status === "error") {
    return (
      <div className="my-10" role="alert">
        <p className="text-sm">{tt.loadError}</p>
        <button type="button" onClick={retry} className="tactile mt-3 rounded-button border border-navy bg-card px-4 py-2 text-[13px] font-semibold text-navy hover:bg-subtle">
          {tt.retry}
        </button>
      </div>
    );
  }

  if (teacher === null) {
    return (
      <div className="my-10">
        <p className="text-sm">{t.notFound}</p>
        <Link href={searchHref} className="mt-4 inline-block text-navy underline">
          {t.backToSearch}
        </Link>
      </div>
    );
  }

  const pref = findPrefecture(teacher.prefectureCode);
  // 市区町村は日本語のページだけ（データは日本語の名前しか持たない）
  const municipalityName = locale === "ja" && teacher.municipalityCode ? places?.byCode.get(teacher.municipalityCode)?.name ?? null : null;
  // https:// のリンクだけを表示する（仕様 §6）
  const safeLinks = teacher.externalLinks.filter((l) => l.url.startsWith("https://"));

  return (
    <article className="my-6">
      <nav aria-label={t.breadcrumbLabel} className="text-xs text-muted">
        <ol className="flex flex-wrap gap-1">
          <li>
            <Link href={localizedPath(locale, "/")} className="hover:underline">
              {dict.pages.home}
            </Link>
            <span aria-hidden="true"> / </span>
          </li>
          <li>
            <Link href={searchHref} className="hover:underline">
              {dict.pages.teachers}
            </Link>
            <span aria-hidden="true"> / </span>
          </li>
          <li aria-current="page">{tr(teacher.displayName, locale)}</li>
        </ol>
      </nav>

      {teacher.isDemo && (
        <p role="note" className="mt-4 rounded-button border border-dashed border-gold bg-card p-3 text-[13px] leading-relaxed">
          {tt.demoNotice}
        </p>
      )}

      <div className="mt-5 flex items-center gap-4">
        {teacher.photoUrl && (
          // 確認を通った写真だけ（公開バケットの URL。lib/teachers/runtime.ts）
          // eslint-disable-next-line @next/next/no-img-element
          <img src={teacher.photoUrl} alt={t.photoAlt(tr(teacher.displayName, locale))} width={96} height={96} loading="lazy" className="h-24 w-24 flex-none rounded-full border border-line object-cover" />
        )}
        <h1 className="text-2xl leading-snug text-navy">{tr(teacher.displayName, locale)}</h1>
      </div>

      <dl className="mt-6 grid gap-5 rounded-card border border-line bg-card p-[17px] text-[13px]">
        <div>
          <dt className="mb-1.5 font-semibold">{t.instruments}</dt>
          <dd className="flex flex-wrap gap-1.5">
            {teacher.instruments.map((i) => (
              <Tag key={i}>{tt.instruments[i]}</Tag>
            ))}
          </dd>
        </div>
        <div>
          <dt className="mb-1.5 font-semibold">{t.area}</dt>
          <dd>
            {pref ? tr(pref, locale) : ""}
            {municipalityName ? ` ${municipalityName}` : ""}
            {teacher.station ? ` · ${tt.nearestStation(tr(teacher.station, locale))}` : ""}
            {teacher.travel && <span className="block text-muted">{tt.travel(teacher.travel.minutes)}</span>}
          </dd>
        </div>
        <div>
          <dt className="mb-1.5 font-semibold">{t.formats}</dt>
          <dd className="flex flex-wrap gap-1.5">
            {teacher.formats.map((f) => (
              <Tag key={f}>{tt.formats[f]}</Tag>
            ))}
          </dd>
        </div>
        <div>
          <dt className="mb-1.5 font-semibold">{t.audiences}</dt>
          <dd className="flex flex-wrap gap-1.5">
            {teacher.audiences.map((a) => (
              <Tag key={a}>{tt.audiences[a]}</Tag>
            ))}
          </dd>
        </div>
        <div>
          <dt className="mb-1.5 font-semibold">{t.education}</dt>
          <dd>
            {tr(teacher.education, locale)}
            {teacher.enrollment && <span>{` ${dict.teacherRegister.enrollmentOptions[teacher.enrollment]}`}</span>}
            {/* AI の照合（公開ページに記載がある）と管理人の確認は分けて、事実だけを書く（決定 0014） */}
            {/* 掲載するのは在籍・卒業を確かめた講師だけ（2026-12-13）。AI の照合は「確認済み」とは書かず、記載があることだけを書く */}
            {teacher.verification && <span className="mt-1 block text-muted">{teacher.verification === "page" ? t.verifiedPage : t.verifiedAdmin}</span>}
          </dd>
        </div>
        {teacher.ageGroup && (
          <div>
            <dt className="mb-1.5 font-semibold">{t.ageGroup}</dt>
            <dd>{dict.teacherRegister.ageGroupOptions[teacher.ageGroup]}</dd>
          </div>
        )}
        <div>
          <dt className="mb-1.5 font-semibold">{t.intro}</dt>
          <dd className="leading-relaxed">{tr(teacher.intro, locale)}</dd>
        </div>
      </dl>

      <section className="mt-6" aria-labelledby="external-links-heading">
        <h2 id="external-links-heading" className="text-base font-bold">
          {t.externalLinks}
        </h2>
        {safeLinks.length > 0 ? (
          <>
            <p className="mt-1 text-xs text-muted">{t.externalNote}</p>
            <ul className="mt-3 grid gap-2">
              {safeLinks.map((link) => (
                <li key={link.url}>
                  <a
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-button border border-line bg-card px-4 py-2.5 text-[13px] text-navy hover:bg-paper"
                  >
                    {link.label}
                    <span className="text-[11px] text-muted">· {dict.common.externalSite}</span>
                  </a>
                </li>
              ))}
            </ul>
          </>
        ) : (
          // 外部リンクがないときはボタンを出さない（押せないボタンを置かない）
          <p className="mt-2 text-[13px] text-muted">{t.noExternalLinks}</p>
        )}
      </section>

      <Link href={searchHref} className="mt-8 inline-block text-[13px] text-navy underline">
        {t.backToSearch}
      </Link>
    </article>
  );
}
