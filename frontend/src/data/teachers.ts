// 講師ディレクトリのデータ型と、表示確認用のデモデータ。
// 仕様: docs/SONARIA_TEACHER_DIRECTORY_UI_SPEC_v1.0.md（承認済み B案）
//
// 重要: 掲載中の講師は、2026-12-10 からデータベース（Supabase の public.published_teachers()）からページを開いたときに読む
// （決定 docs/decisions/0014-teacher-auto-publish-20261210.md。読み込みは src/lib/teachers/runtime.ts）。このファイルには講師を書かない。
// デモデータは表示確認用の架空データで、プレビュー（GitHub Pages）のビルドでだけ使う。
// 本番ビルドには含めない（仕様 §7「No sample teacher cards on production」）。

export type InstrumentCategory = "piano" | "strings" | "woodwind" | "brass";
export type Instrument =
  | "piano"
  | "violin"
  | "viola"
  | "cello"
  | "doublebass"
  | "flute"
  | "oboe"
  | "clarinet"
  | "bassoon"
  | "trumpet"
  | "horn"
  | "trombone"
  | "tuba";
export type LessonFormat = "in_person" | "visiting" | "online";
export type Audience = "beginner" | "exam" | "adult" | "children";
// 性別は本人の任意の自己申告。undisclosed は性別の絞り込みに含めない（仕様 §3-4, §9）
export type GenderDisclosure = "female" | "male" | "other" | "undisclosed";

export const instrumentCategories: readonly InstrumentCategory[] = ["piano", "strings", "woodwind", "brass"];
export const lessonFormats: readonly LessonFormat[] = ["in_person", "visiting", "online"];
export const audiences: readonly Audience[] = ["beginner", "exam", "adult", "children"];

export const instrumentCategoryOf: Record<Instrument, InstrumentCategory> = {
  piano: "piano",
  violin: "strings",
  viola: "strings",
  cello: "strings",
  doublebass: "strings",
  flute: "woodwind",
  oboe: "woodwind",
  clarinet: "woodwind",
  bassoon: "woodwind",
  trumpet: "brass",
  horn: "brass",
  trombone: "brass",
  tuba: "brass",
};

export type ExternalLink = { label: string; url: string };

export type Teacher = {
  id: string;
  isDemo: boolean;
  displayName: { ja: string; en: string };
  nameKana: string;
  nameRomaji?: string; // 2026-12-01 運営者決定: 登録フォームでは聞かない（英語の並べ替えは無ければ英語の表示名）
  instruments: readonly Instrument[];
  prefectureCode: string;
  /** 市区町村（全国地方公共団体コードの 5 桁。任意。講師検索の近い順の並べ替えに使う。claude-hub #232 段階2） */
  municipalityCode?: string | null;
  station: { ja: string; en: string } | null;
  // 対応範囲。将来「最寄り駅から公共交通機関で約○分圏内」を扱うための項目
  travel: { mode: "transit"; minutes: number } | null;
  formats: readonly LessonFormat[];
  audiences: readonly Audience[];
  gender: GenderDisclosure;
  // 学歴は確認前は自己申告として表示する（確認済みと誤解させない）
  education: { ja: string; en: string; verified: boolean };
  // 在籍・卒業の記載の種類（データベースの講師だけ。決定 0014）
  // page: 公開されているページに記載がある（AI が原文と照合。本人確認ではない）／admin: 管理人が確認した／undefined: 自己申告
  verification?: "page" | "admin";
  // 在籍状況（データベースの講師だけ。表示名は辞書から）
  enrollment?: "student" | "graduate";
  // 年代（公開を選んだ講師だけ）
  ageGroup?: "10s" | "20s" | "30s" | "40s" | "50s" | "60plus";
  intro: { ja: string; en: string };
  // https:// のみ。空なら外部リンクのボタン自体を出さない
  externalLinks: readonly ExternalLink[];
  // 確認を通った写真の URL（無ければ汎用のアイコン）
  photoUrl?: string | null;
};

// 表示確認用のデモデータ（src/data/teachers.demo.ts）。
// プレビューのビルドでだけ読み込む。条件はビルド時に定数（next.config.ts の env）になるため、
// 本番ビルドではこの require 自体が消え、デモデータはバンドルに含まれない（CI で確認している）。
export const demoTeachers: readonly Teacher[] =
  process.env.NEXT_PUBLIC_PREVIEW === "1"
    ? // eslint-disable-next-line @typescript-eslint/no-require-imports
      (require("./teachers.demo") as { demoTeachers: readonly Teacher[] }).demoTeachers
    : [];
export const showsDemoTeachers = demoTeachers.length > 0;
