// 講師登録フォームのレッスンの聞き方（react を使わない部分。テストから読む）
import type { LessonFormat } from "@/data/teachers";

export type Visiting = "yes" | "no";
type Travel = "none" | "30" | "60" | "90";

/**
 * 出張の「する／しない」と、教室・オンラインのチェックと、出張の範囲から、送る形態と範囲を作る（claude-hub #232 段階3）。
 * 出張しないときは範囲を送らない。formatsMissing: 出張しないのに教室もオンラインも選んでいない
 */
export function lessonPublic(visiting: Visiting | null, formats: readonly LessonFormat[], travel: Travel): { formats: LessonFormat[]; travelMinutes: number | null; formatsMissing: boolean } {
  const base = formats.filter((f) => f !== "visiting");
  return {
    formats: [...base, ...(visiting === "yes" ? (["visiting"] as LessonFormat[]) : [])],
    travelMinutes: visiting === "yes" && travel !== "none" ? Number(travel) : null,
    formatsMissing: visiting === "no" && base.length === 0,
  };
}

