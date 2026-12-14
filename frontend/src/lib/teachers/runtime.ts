// 掲載中の講師（public.published_teachers()）を、ページを開いたときにブラウザから読む（決定 0014）。
// 静的書き出しのため、web キャンペーンの受付状況（lib/webCampaign.ts）と同じく公開キーで RPC を呼ぶ。返るのは公開項目だけ。
// 読み込めないときは null を返し、画面は「読み込めませんでした」を出す（架空の講師・古い一覧を出さない）
import { supabaseRest } from "@/lib/orders/submit";
import { instrumentCategoryOf, type Audience, type GenderDisclosure, type Instrument, type LessonFormat, type Teacher } from "@/data/teachers";

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const s = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

const FORMATS: readonly string[] = ["in_person", "visiting", "online"];
const AUDIENCES: readonly string[] = ["beginner", "exam", "adult", "children"];
const GENDERS: readonly string[] = ["female", "male", "other", "undisclosed"];
const AGES: readonly string[] = ["10s", "20s", "30s", "40s", "50s", "60plus"];
const PHOTO_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/;

/** 写真の公開 URL（Supabase Storage の公開バケット teacher-photos）。形が違えば null */
export function teacherPhotoUrl(path: unknown): string | null {
  const api = supabaseRest();
  if (!api || typeof path !== "string" || !PHOTO_PATH.test(path)) return null;
  return `${api.url.replace(/\/rest\/v1$/, "")}/storage/v1/object/public/teacher-photos/${path}`;
}

function linkLabel(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/** データベースの応答 1 件を画面の型にする。必須の項目が欠けていれば null（その講師は出さない） */
export function parsePublishedTeacher(v: unknown, photoUrl: (p: unknown) => string | null = teacherPhotoUrl): Teacher | null {
  if (!isObj(v)) return null;
  const id = s(v.id);
  const name = s(v.display_name);
  const pref = s(v.prefecture_code);
  if (!/^[0-9a-f-]{36}$/.test(id) || !name || !/^\d{2}$/.test(pref)) return null;
  const list = <T extends string>(x: unknown, ok: (y: string) => boolean): T[] => (Array.isArray(x) ? (x.filter((y) => typeof y === "string" && ok(y)) as T[]) : []);
  const instruments = list<Instrument>(v.instruments, (y) => y in instrumentCategoryOf);
  const formats = list<LessonFormat>(v.formats, (y) => FORMATS.includes(y));
  const audiences = list<Audience>(v.audiences, (y) => AUDIENCES.includes(y));
  if (instruments.length === 0 || formats.length === 0) return null;
  const station = s(v.station);
  // 市区町村は先頭 2 桁が都道府県と同じ 5 桁のときだけ使う
  const muni = s(v.municipality_code);
  const minutes = typeof v.travel_minutes === "number" && [30, 60, 90].includes(v.travel_minutes) ? v.travel_minutes : null;
  const school = s(v.school);
  const department = s(v.department);
  const educationText = [school, department].filter(Boolean).join(" ");
  const intro = s(v.intro);
  // https のリンクだけ（データベースでも https 以外は保存できない）
  const links = list<string>(v.external_links, (y) => /^https:\/\/[^\s]+$/.test(y)).slice(0, 3);
  const gender = GENDERS.includes(s(v.gender)) ? (s(v.gender) as GenderDisclosure) : "undisclosed";
  const age = AGES.includes(s(v.age_group)) ? (s(v.age_group) as Teacher["ageGroup"]) : undefined;
  return {
    id,
    isDemo: false,
    displayName: { ja: name, en: name },
    nameKana: s(v.name_kana) || name,
    instruments,
    prefectureCode: pref,
    municipalityCode: /^\d{5}$/.test(muni) && muni.startsWith(pref) ? muni : null,
    station: station ? { ja: station, en: station } : null,
    travel: minutes ? { mode: "transit", minutes } : null,
    formats,
    audiences,
    gender,
    education: { ja: educationText, en: educationText, verified: v.verification === "page" || v.verification === "admin" },
    verification: v.verification === "page" || v.verification === "admin" ? v.verification : undefined,
    enrollment: v.enrollment === "student" || v.enrollment === "graduate" ? v.enrollment : undefined,
    ageGroup: age,
    intro: { ja: intro, en: intro },
    externalLinks: links.map((url) => ({ label: linkLabel(url), url })),
    photoUrl: photoUrl(v.photo),
  };
}

export function parsePublishedTeachers(v: unknown, photoUrl?: (p: unknown) => string | null): Teacher[] | null {
  if (!Array.isArray(v)) return null;
  return v.map((x) => parsePublishedTeacher(x, photoUrl)).filter((x): x is Teacher => x !== null);
}

/** 掲載中の講師を読む。未接続は "not_connected"、失敗は null */
export async function fetchPublishedTeachers(signal?: AbortSignal): Promise<Teacher[] | "not_connected" | null> {
  const api = supabaseRest();
  if (!api) return "not_connected";
  try {
    const res = await fetch(`${api.url}/rpc/published_teachers`, {
      method: "POST",
      headers: { apikey: api.key, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
      signal,
    });
    if (!res.ok) return null;
    return parsePublishedTeachers(await res.json());
  } catch {
    return null;
  }
}
