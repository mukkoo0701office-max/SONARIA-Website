"use client";

import { CheckCards, FieldError, Opt, RadioCards, Req, TextField, inputClass, type FormLabels } from "@/components/forms/FormParts";
import TeacherPhotoField, { type PhotoValue } from "@/components/teachers/TeacherPhotoField";
import type { Dictionary } from "@/data/dictionaries/types";
import { musicSchools } from "@/data/musicSchools";
import { prefectures } from "@/data/prefectures";
import AreaPicker from "@/components/places/AreaPicker";
import type { PlacesData } from "@/lib/places/areas";
import { audiences, instrumentCategories, instrumentCategoryOf, type Instrument } from "@/data/teachers";
import { tr, type Locale } from "@/lib/i18n";
import { ageGroups, genders, travels, type PublicErrorKey, type TeacherPublicFieldsState } from "@/lib/teachers/form";
import { isHttpsUrl, TEACHER_INTRO_MAX, TEACHER_LINKS_MAX } from "@/lib/teachers/rules";

// 楽器はカテゴリ（ピアノ・弦・木管・金管）の順に並べる
const instrumentOrder = (Object.keys(instrumentCategoryOf) as Instrument[]).sort(
  (a, b) => instrumentCategories.indexOf(instrumentCategoryOf[a]) - instrumentCategories.indexOf(instrumentCategoryOf[b]),
);

type Props = {
  locale: Locale;
  dict: Dictionary;
  fields: TeacherPublicFieldsState;
  showErrors: boolean;
  photo: PhotoValue;
  onPhoto: (v: PhotoValue) => void;
  /** 変更フォームで、公開中の写真や確認中の写真の状態を出す */
  photoStatus?: string | null;
  currentPhotoUrl?: string | null;
};

// 講師の公開プロフィールの入力欄（登録フォームと変更フォームで共通）。料金の項目は作らない（CLAUDE.md）
export default function TeacherPublicFields({ locale, dict, fields, showErrors, photo, onPhoto, photoStatus, currentPhotoUrl }: Props) {
  const t = dict.teacherRegister;
  const tt = dict.teachers;
  const f = dict.forms;
  const { state: s, set, errors } = fields;
  const labels: FormLabels = { required: f.required, optional: f.optional };
  const errorText: Record<PublicErrorKey, string> = {
    displayName: t.errors.displayName,
    nameKana: t.errors.nameKana,
    instruments: t.errors.instruments,
    prefecture: t.errors.prefecture,
    visiting: t.errors.visiting,
    formats: t.errors.formats,
    audiences: t.errors.audiences,
    school: t.errors.school,
    enrollment: t.errors.enrollment,
    intro: t.errors.intro,
    links: t.errors.links,
  };
  const err = (k: PublicErrorKey) => showErrors && errors[k] && errorText[k];

  // 並び（2026-12-13 運営者の決定・claude-hub #232 段階3）: 必須の項目を先に、任意の項目を後ろにまとめる。
  // 学歴は 大学名 → 専攻 → 在学・卒業（2択のタップ）。レッスンは 出張する／しない を先に聞き、「する」のときだけ範囲を聞く。
  // 登録フォームと変更フォーム（/teachers/edit/）は、この部品を共有するので同じ並びになる
  return (
    <section className="grid min-w-0 gap-5 rounded-card border border-line bg-card p-5 sm:p-6">
      <div>
        <h2 className="text-lg font-bold">{t.publicHeading}</h2>
        <p className="mt-1 text-[13px] text-muted">{t.publicHelp}</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="tr-display" label={t.displayName} value={s.displayName} onChange={set.setDisplayName} required labels={labels} error={err("displayName")} placeholder={t.displayNamePlaceholder} maxLength={60} />
        <TextField id="tr-kana" label={t.nameKana} value={s.nameKana} onChange={set.setNameKana} required labels={labels} error={err("nameKana")} placeholder={t.nameKanaPlaceholder} maxLength={60} />
      </div>

      <CheckCards
        name="tr-instruments"
        legend={t.instruments}
        help={t.instrumentsHelp}
        options={instrumentOrder.map((i) => ({ value: i, label: tt.instruments[i] }))}
        values={s.instruments}
        onChange={set.setInstruments}
        labels={labels}
        required
        error={err("instruments")}
        columns="grid-cols-2 sm:grid-cols-4 lg:grid-cols-5"
      />

      {/* 学歴: 大学名 → 専攻 → 在学・卒業 */}
      <div className="grid gap-4 sm:grid-cols-2">
        {/* 大学名: 候補（音楽大学・音楽学部）から選ぶか、そのまま入力する。候補にない学校もそのまま送れる */}
        <TextField id="tr-school" label={t.school} value={s.school} onChange={set.setSchool} required labels={labels} error={err("school")} placeholder={t.schoolPlaceholder} help={t.schoolHelp} maxLength={100} list="tr-school-list" />
        <datalist id="tr-school-list">
          {musicSchools.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        <TextField id="tr-dept" label={t.department} value={s.department} onChange={set.setDepartment} labels={labels} placeholder={t.departmentPlaceholder} maxLength={100} />
      </div>
      <RadioCards
        name="tr-enrollment"
        legend={t.enrollment}
        options={(["student", "graduate"] as const).map((v) => ({ value: v, label: t.enrollmentOptions[v] }))}
        value={s.enrollment}
        onChange={set.setEnrollment}
        labels={labels}
        required
        error={err("enrollment")}
        columns="grid-cols-2 sm:max-w-md"
      />

      {/* 地域は講師検索と同じ部品（都道府県 → 市区町村の予測入力。claude-hub #232 段階2）。市区町村は任意 */}
      <AreaPicker
        locale={locale}
        idPrefix="tr-area"
        value={{ pref: s.prefecture, muni: s.municipality }}
        onChange={(v) => {
          set.setPrefecture(v.pref);
          set.setMunicipality(v.muni);
        }}
        allLabel={t.prefectureSelect}
        requiredMark={<Req t={f.required} />}
        optionalMark={<Opt t={f.optional} />}
        prefError={err("prefecture")}
        labelClassName="text-[14px] font-bold"
        fieldClassName={`${inputClass} mt-2`}
      />

      {/* レッスン: 出張する／しない を先に。「する」のときだけ範囲 */}
      <RadioCards
        name="tr-visiting"
        legend={t.visiting}
        options={(["yes", "no"] as const).map((v) => ({ value: v, label: t.visitingOptions[v] }))}
        value={s.visiting}
        onChange={set.setVisiting}
        labels={labels}
        required
        error={err("visiting")}
        columns="grid-cols-2 sm:max-w-md"
      />
      {s.visiting === "yes" && (
        <div className="min-w-0 sm:max-w-md">
          <label htmlFor="tr-travel" className="text-[14px] font-bold">
            {t.travel} <Opt t={f.optional} />
          </label>
          <select id="tr-travel" value={s.travel} onChange={(e) => set.setTravel(e.target.value as typeof s.travel)} className={`${inputClass} mt-2`}>
            {travels.map((v) => (
              <option key={v} value={v}>
                {t.travelOptions[v]}
              </option>
            ))}
          </select>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-2">
        <CheckCards
          name="tr-formats"
          legend={t.formatsOther}
          help={t.formatsOtherHelp}
          options={(["in_person", "online"] as const).map((v) => ({ value: v, label: t.formatsOtherOptions[v] }))}
          values={s.formats}
          onChange={set.setFormats}
          labels={labels}
          required={s.visiting !== "yes"}
          error={err("formats")}
          columns="grid-cols-2"
        />
        <CheckCards name="tr-audiences" legend={t.audiences} options={audiences.map((v) => ({ value: v, label: tt.audiences[v] }))} values={s.targets} onChange={set.setTargets} labels={labels} required error={err("audiences")} columns="grid-cols-2" />
      </div>

      <div className="min-w-0">
        <label htmlFor="tr-intro" className="text-[14px] font-bold">
          {t.intro} <Req t={f.required} />
        </label>
        <p className="mt-1 text-[12px] text-muted">{t.introHelp(TEACHER_INTRO_MAX)}</p>
        <textarea
          id="tr-intro"
          rows={4}
          maxLength={TEACHER_INTRO_MAX}
          value={s.intro}
          onChange={(e) => set.setIntro(e.target.value)}
          placeholder={t.introPlaceholder}
          aria-invalid={!!err("intro")}
          aria-describedby={err("intro") ? "err-tr-intro" : undefined}
          className={`${inputClass} mt-2`}
        />
        <p className="mt-1 text-right text-[12px] tabular-nums text-muted" aria-live="polite">
          {s.intro.length} / {TEACHER_INTRO_MAX}
        </p>
        <FieldError id="err-tr-intro" text={err("intro")} />
      </div>

      {/* ここから任意の項目 */}
      <div className="border-t border-line pt-5">
        <h3 className="text-[15px] font-bold">{t.optionalHeading}</h3>
        <p className="mt-1 text-[13px] text-muted">{t.optionalHelp}</p>
      </div>
      <TeacherPhotoField id="tr-photo" dict={dict} value={photo} onChange={onPhoto} status={photoStatus} currentUrl={currentPhotoUrl} showErrors={showErrors} />

      <div className="grid gap-4 sm:grid-cols-2">
        <TextField id="tr-station" label={t.station} value={s.station} onChange={set.setStation} labels={labels} placeholder={t.stationPlaceholder} maxLength={60} />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="min-w-0">
          <label htmlFor="tr-age" className="text-[14px] font-bold">
            {t.ageGroup} <Opt t={f.optional} />
          </label>
          <select id="tr-age" value={s.ageGroup} onChange={(e) => set.setAgeGroup(e.target.value as typeof s.ageGroup)} className={`${inputClass} mt-2`}>
            {ageGroups.map((v) => (
              <option key={v} value={v}>
                {t.ageGroupOptions[v]}
              </option>
            ))}
          </select>
        </div>
        <div className="min-w-0">
          <label htmlFor="tr-gender" className="text-[14px] font-bold">
            {t.gender} <Opt t={f.optional} />
          </label>
          <select id="tr-gender" value={s.gender} onChange={(e) => set.setGender(e.target.value as typeof s.gender)} className={`${inputClass} mt-2`}>
            {genders.map((v) => (
              <option key={v} value={v}>
                {t.genderOptions[v]}
              </option>
            ))}
          </select>
        </div>
      </div>

      <fieldset className="min-w-0" data-error={!!err("links") || undefined}>
        <legend className="text-[14px] font-bold">
          {t.links} <Opt t={f.optional} />
        </legend>
        <p className="mt-1 text-[12px] text-muted">{t.linksHelp}</p>
        <div className="mt-2 grid gap-2 sm:grid-cols-3">
          {s.links.slice(0, TEACHER_LINKS_MAX).map((l, i) => (
            <div key={i}>
              <label htmlFor={`tr-link-${i}`} className="sr-only">
                {t.linkLabel(i + 1)}
              </label>
              <input
                id={`tr-link-${i}`}
                type="url"
                inputMode="url"
                value={l}
                maxLength={300}
                placeholder="https://"
                aria-invalid={!!err("links") && !!l.trim() && !isHttpsUrl(l.trim())}
                onChange={(e) => set.setLinks((prev) => prev.map((v, j) => (j === i ? e.target.value : v)))}
                className={inputClass}
              />
            </div>
          ))}
        </div>
        <FieldError id="err-tr-links" text={err("links")} />
      </fieldset>
      <p className="rounded-button bg-paper p-3 text-[12px] leading-relaxed text-muted">{t.aiNote}</p>
    </section>
  );
}

/** 確認画面の行（公開プロフィール） */
export function publicRows(fields: TeacherPublicFieldsState, dict: Dictionary, locale: Locale, photoLabel: string, places: PlacesData | null = null): [string, string][] {
  const t = dict.teacherRegister;
  const tt = dict.teachers;
  const s = fields.state;
  const join = (xs: string[]) => xs.join(locale === "ja" ? "、" : ", ");
  return [
    // フォームと同じ順（必須が先、任意が後ろ。学歴は 大学名 → 専攻 → 在学・卒業）
    [t.displayName, s.displayName.trim()],
    [t.nameKana, s.nameKana.trim()],
    [t.instruments, join(s.instruments.map((i) => tt.instruments[i]))],
    [t.school, [s.school.trim(), s.department.trim(), s.enrollment ? t.enrollmentOptions[s.enrollment] : ""].filter(Boolean).join(" / ")],
    [t.prefecture, tr(prefectures.find((p) => p.code === s.prefecture), locale)],
    [dict.areaPicker.municipality, (s.municipality && places?.byCode.get(s.municipality)?.name) || "—"],
    [t.visiting, s.visiting ? t.visitingOptions[s.visiting] : "—"],
    ...(s.visiting === "yes" ? ([[t.travel, t.travelOptions[s.travel]]] as [string, string][]) : []),
    [t.formatsOther, join((["in_person", "online"] as const).filter((v) => s.formats.includes(v)).map((v) => t.formatsOtherOptions[v])) || "—"],
    [t.audiences, join(s.targets.map((v) => tt.audiences[v]))],
    [t.intro, s.intro.trim()],
    [t.photo, photoLabel],
    [t.station, s.station.trim() || "—"],
    [t.ageGroup, t.ageGroupOptions[s.ageGroup]],
    [t.gender, t.genderOptions[s.gender]],
    [t.links, s.filledLinks.join("\n") || "—"],
  ];
}
