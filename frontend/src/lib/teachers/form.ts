"use client";
// 講師の公開プロフィールの入力（登録フォームと変更フォームで共通。決定 0014）。
// 送る形は受付関数の TeacherPublic（supabase/functions/_shared/teacher.ts）と同じ
import { useState } from "react";
import type { Audience, Instrument, LessonFormat } from "@/data/teachers";
import { isHttpsUrl, TEACHER_LINKS_MAX } from "./rules";
import { lessonPublic, type Visiting } from "./lesson";
export type { Visiting } from "./lesson";

export type Travel = "none" | "30" | "60" | "90";
export type AgeGroup = "undisclosed" | "10s" | "20s" | "30s" | "40s" | "50s" | "60plus";
export type Gender = "undisclosed" | "female" | "male" | "other";
export type Enrollment = "student" | "graduate";

export type TeacherPublicInput = {
  displayName: string;
  nameKana: string;
  instruments: Instrument[];
  prefectureCode: string;
  /** 市区町村（全国地方公共団体コードの 5 桁。任意。claude-hub #232 段階2） */
  municipalityCode: string | null;
  station: string | null;
  travelMinutes: number | null;
  formats: LessonFormat[];
  audiences: Audience[];
  ageGroup: AgeGroup;
  gender: Gender;
  education: { school: string; enrollment: Enrollment; department: string | null };
  intro: string;
  externalLinks: string[];
};

export type PublicErrorKey = "displayName" | "nameKana" | "instruments" | "prefecture" | "visiting" | "formats" | "audiences" | "school" | "enrollment" | "intro" | "links";

export const travels: readonly Travel[] = ["none", "30", "60", "90"];
export const ageGroups: readonly AgeGroup[] = ["undisclosed", "10s", "20s", "30s", "40s", "50s", "60plus"];
export const genders: readonly Gender[] = ["undisclosed", "female", "male", "other"];

export function useTeacherPublicFields() {
  const [displayName, setDisplayName] = useState("");
  const [nameKana, setNameKana] = useState("");
  const [instruments, setInstruments] = useState<Instrument[]>([]);
  const [prefecture, setPrefecture] = useState("");
  const [municipality, setMunicipality] = useState<string | null>(null);
  const [station, setStation] = useState("");
  const [travel, setTravel] = useState<Travel>("none");
  // 出張レッスンは「する／しない」で先に聞き、「する」のときだけ範囲を聞く（2026-12-13 運営者の決定・claude-hub #232 段階3）。
  // 形態のチェック（formats）は教室・オンラインだけを持ち、送るときに出張を足す
  const [visiting, setVisitingRaw] = useState<Visiting | null>(null);
  const [formats, setFormats] = useState<LessonFormat[]>([]);
  const [targets, setTargets] = useState<Audience[]>([]);
  const [ageGroup, setAgeGroup] = useState<AgeGroup>("undisclosed");
  const [gender, setGender] = useState<Gender>("undisclosed");
  const [school, setSchool] = useState("");
  const [enrollment, setEnrollment] = useState<Enrollment | null>(null);
  const [department, setDepartment] = useState("");
  const [intro, setIntro] = useState("");
  const [links, setLinks] = useState<string[]>(["", "", ""]);

  const filledLinks = links.map((l) => l.trim()).filter(Boolean);
  const errors: Partial<Record<PublicErrorKey, true>> = {};
  if (!displayName.trim()) errors.displayName = true;
  if (!nameKana.trim()) errors.nameKana = true;
  if (instruments.length === 0) errors.instruments = true;
  if (!prefecture) errors.prefecture = true;
  if (!visiting) errors.visiting = true;
  // 出張しないなら、教室かオンラインのどちらかが要る（出張だけの先生は、教室・オンラインを選ばなくてよい）
  if (lessonPublic(visiting, formats, travel).formatsMissing) errors.formats = true;
  if (targets.length === 0) errors.audiences = true;
  if (!school.trim()) errors.school = true;
  if (!enrollment) errors.enrollment = true;
  if (!intro.trim()) errors.intro = true;
  if (filledLinks.some((l) => !isHttpsUrl(l))) errors.links = true;

  // 「しない」に変えたら範囲は消す
  function setVisiting(v: Visiting) {
    setVisitingRaw(v);
    if (v === "no") setTravel("none");
  }

  function value(): TeacherPublicInput {
    return {
      displayName: displayName.trim(),
      nameKana: nameKana.trim(),
      instruments,
      prefectureCode: prefecture,
      // 都道府県と食い違う市区町村は送らない（受付でも拒否する）
      municipalityCode: municipality && municipality.startsWith(prefecture) ? municipality : null,
      station: station.trim() || null,
      travelMinutes: lessonPublic(visiting, formats, travel).travelMinutes,
      formats: lessonPublic(visiting, formats, travel).formats,
      audiences: targets,
      ageGroup,
      gender,
      education: { school: school.trim(), enrollment: enrollment ?? "graduate", department: department.trim() || null },
      intro: intro.trim(),
      externalLinks: [...new Set(filledLinks)],
    };
  }

  /** 保存済みの内容を入力欄に入れる（変更フォーム） */
  function load(p: TeacherPublicInput) {
    setDisplayName(p.displayName ?? "");
    setNameKana(p.nameKana ?? "");
    setInstruments([...(p.instruments ?? [])]);
    setPrefecture(p.prefectureCode ?? "");
    setMunicipality(typeof p.municipalityCode === "string" && /^\d{5}$/.test(p.municipalityCode) ? p.municipalityCode : null);
    setStation(p.station ?? "");
    setTravel(p.travelMinutes === 30 || p.travelMinutes === 60 || p.travelMinutes === 90 ? (String(p.travelMinutes) as Travel) : "none");
    setFormats([...(p.formats ?? [])].filter((f) => f !== "visiting"));
    setVisitingRaw((p.formats ?? []).includes("visiting") ? "yes" : "no");
    setTargets([...(p.audiences ?? [])]);
    setAgeGroup(ageGroups.includes(p.ageGroup) ? p.ageGroup : "undisclosed");
    setGender(genders.includes(p.gender) ? p.gender : "undisclosed");
    setSchool(p.education?.school ?? "");
    setEnrollment(p.education?.enrollment ?? null);
    setDepartment(p.education?.department ?? "");
    setIntro(p.intro ?? "");
    const l = [...(p.externalLinks ?? [])].slice(0, TEACHER_LINKS_MAX);
    setLinks([...l, ...Array(TEACHER_LINKS_MAX - l.length).fill("")]);
  }

  return {
    state: { displayName, nameKana, instruments, prefecture, municipality, station, travel, visiting, formats, targets, ageGroup, gender, school, enrollment, department, intro, links, filledLinks },
    set: { setDisplayName, setNameKana, setInstruments, setPrefecture, setMunicipality, setStation, setTravel, setVisiting, setFormats, setTargets, setAgeGroup, setGender, setSchool, setEnrollment, setDepartment, setIntro, setLinks },
    errors,
    hasErrors: Object.keys(errors).length > 0,
    value,
    load,
  };
}

export type TeacherPublicFieldsState = ReturnType<typeof useTeacherPublicFields>;
