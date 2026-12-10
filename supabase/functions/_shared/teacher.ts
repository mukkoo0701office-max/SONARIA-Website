// 講師ディレクトリの規則（純粋関数・import なし）。Edge Function（submit・teacher-edit・teacher-check）と Node のテストの両方から使う。
// 決定: docs/decisions/0014-teacher-auto-publish-20261210.md
// 値の並び・上限は frontend/src/data/teachers.ts・frontend/src/lib/teachers/rules.ts と同じにする（frontend/tests/teacherRuntime.test.mjs で確認）

export const TEACHER_INSTRUMENTS = ["piano", "violin", "viola", "cello", "doublebass", "flute", "oboe", "clarinet", "bassoon", "trumpet", "horn", "trombone", "tuba"] as const;
export const TEACHER_FORMATS = ["in_person", "visiting", "online"] as const;
export const TEACHER_AUDIENCES = ["beginner", "exam", "adult", "children"] as const;
export const TEACHER_AGE_GROUPS = ["undisclosed", "10s", "20s", "30s", "40s", "50s", "60plus"] as const;
export const TEACHER_GENDERS = ["undisclosed", "female", "male", "other"] as const;
export const TEACHER_ENROLLMENTS = ["student", "graduate"] as const;
export const TEACHER_TRAVEL = [30, 60, 90] as const;
export const TEACHER_LIMITS = { displayName: 60, nameKana: 60, station: 60, school: 100, department: 100, intro: 400, link: 300, links: 3, legalName: 100 } as const;

export type TeacherPublic = {
  displayName: string;
  nameKana: string;
  instruments: string[];
  prefectureCode: string;
  station: string | null;
  travelMinutes: number | null;
  formats: string[];
  audiences: string[];
  ageGroup: string;
  gender: string;
  education: { school: string; enrollment: "student" | "graduate"; department: string | null };
  intro: string;
  externalLinks: string[];
};

type Obj = Record<string, unknown>;
const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

/** https の URL だけ（ユーザー名・パスワード付き、空白を含むものは不可） */
export function isHttpsUrl(v: string): boolean {
  if (!v || /\s/.test(v) || v.length > TEACHER_LIMITS.link) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
}

function pickList(v: unknown, allowed: readonly string[], min: number, path: string, errors: string[]): string[] {
  if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || !allowed.includes(x)) || new Set(v).size !== v.length || v.length < min) {
    errors.push(`${path}: invalid`);
    return [];
  }
  return v as string[];
}

/** 公開プロフィールの検査と正規化（前後の空白を除き、空の任意項目は null） */
export function validateTeacherPublic(v: unknown, prefix = "public"): { ok: true; value: TeacherPublic } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  if (!isObj(v)) return { ok: false, errors: [`${prefix}: required`] };
  const text = (k: string, max: number, required: boolean): string | null => {
    const x = v[k];
    if (x !== undefined && x !== null && typeof x !== "string") {
      errors.push(`${prefix}.${k}: string`);
      return null;
    }
    const s = str(x);
    if (required && !s) errors.push(`${prefix}.${k}: required`);
    if (s.length > max) errors.push(`${prefix}.${k}: max ${max}`);
    return s || null;
  };
  const displayName = text("displayName", TEACHER_LIMITS.displayName, true) ?? "";
  const nameKana = text("nameKana", TEACHER_LIMITS.nameKana, true) ?? "";
  const station = text("station", TEACHER_LIMITS.station, false);
  const intro = text("intro", TEACHER_LIMITS.intro, true) ?? "";
  const instruments = pickList(v.instruments, TEACHER_INSTRUMENTS, 1, `${prefix}.instruments`, errors);
  const formats = pickList(v.formats, TEACHER_FORMATS, 1, `${prefix}.formats`, errors);
  const audiences = pickList(v.audiences, TEACHER_AUDIENCES, 1, `${prefix}.audiences`, errors);
  const prefectureCode = str(v.prefectureCode);
  if (!/^(0[1-9]|[1-3][0-9]|4[0-7])$/.test(prefectureCode)) errors.push(`${prefix}.prefectureCode: invalid`);
  const travel = v.travelMinutes;
  if (travel !== null && travel !== undefined && !(TEACHER_TRAVEL as readonly unknown[]).includes(travel)) errors.push(`${prefix}.travelMinutes: invalid`);
  const ageGroup = v.ageGroup === undefined ? "undisclosed" : str(v.ageGroup);
  if (!(TEACHER_AGE_GROUPS as readonly string[]).includes(ageGroup)) errors.push(`${prefix}.ageGroup: invalid`);
  const gender = v.gender === undefined ? "undisclosed" : str(v.gender);
  if (!(TEACHER_GENDERS as readonly string[]).includes(gender)) errors.push(`${prefix}.gender: invalid`);
  const edu = isObj(v.education) ? v.education : {};
  const school = str(edu.school);
  if (!school) errors.push(`${prefix}.education.school: required`);
  if (school.length > TEACHER_LIMITS.school) errors.push(`${prefix}.education.school: max ${TEACHER_LIMITS.school}`);
  const enrollment = str(edu.enrollment);
  if (!(TEACHER_ENROLLMENTS as readonly string[]).includes(enrollment)) errors.push(`${prefix}.education.enrollment: invalid`);
  if (edu.department !== undefined && edu.department !== null && typeof edu.department !== "string") errors.push(`${prefix}.education.department: string`);
  const department = str(edu.department);
  if (department.length > TEACHER_LIMITS.department) errors.push(`${prefix}.education.department: max ${TEACHER_LIMITS.department}`);
  // 卒業年は 2026-12-10 の運営者の指示で聞かない（送られても受け付けない）
  if ("gradYear" in edu) errors.push(`${prefix}.education.gradYear: not allowed`);
  const links = v.externalLinks === undefined ? [] : v.externalLinks;
  if (!Array.isArray(links) || links.length > TEACHER_LIMITS.links || links.some((l) => typeof l !== "string" || !isHttpsUrl(l.trim()))) {
    errors.push(`${prefix}.externalLinks: https only, max ${TEACHER_LIMITS.links}`);
  }
  const externalLinks = Array.isArray(links) ? [...new Set(links.map((l) => String(l).trim()))] : [];
  if (errors.length) return { ok: false, errors };
  return {
    ok: true,
    value: {
      displayName,
      nameKana,
      instruments,
      prefectureCode,
      station,
      travelMinutes: typeof travel === "number" ? travel : null,
      formats,
      audiences,
      ageGroup,
      gender,
      education: { school, enrollment: enrollment as "student" | "graduate", department: department || null },
      intro,
      externalLinks,
    },
  };
}

/**
 * 国内の電話番号を数字だけに直す。対応しない形は null。
 * - 携帯 070/080/090・IP 電話 050: 11 桁
 * - 固定電話: 0 から始まる 10 桁（フリーダイヤル 0120・0800、ナビダイヤル 0570、0990 は個人の連絡先として受け付けない）
 * - +81 で始まる国際表記は 0 に置き換える
 */
export function normalizeJpPhone(input: string): string | null {
  if (typeof input !== "string") return null;
  let s = input.normalize("NFKC").trim();
  if (s.length > 30) return null;
  if (!/^[0-9+\-‐－ー()（）\s.]+$/.test(s)) return null;
  s = s.replace(/[\-‐－ー()（）\s.]/g, "");
  if (s.startsWith("+81")) s = "0" + s.slice(3).replace(/^0/, "");
  if (!/^[0-9]+$/.test(s)) return null;
  if (/^0[5789]0[0-9]{8}$/.test(s)) return /^0(50|70|80|90)/.test(s) ? s : null;
  // 10 桁で 020・050〜090 から始まるものは携帯・IP 電話の桁が足りない番号
  if (/^0[1-9][0-9]{8}$/.test(s) && !/^0(120|800|570|990|20|50|60|70|80|90)/.test(s)) return s;
  return null;
}

/** 在籍・卒業の確認に関わる項目（表示名・大学名・在籍状況）が変わったか（データベースの private.teacher_sensitive_changed と同じ） */
export function sensitiveChanged(a: TeacherPublic, b: TeacherPublic): boolean {
  return a.displayName !== b.displayName || a.education.school !== b.education.school || a.education.enrollment !== b.education.enrollment;
}

// ── 写真 ─────────────────────────────────────────────
export const PHOTO_UPLOAD_BUCKET = "teacher-photo-uploads";
export const PHOTO_PUBLIC_BUCKET = "teacher-photos";
/** 1 枚の上限（バケットの file_size_limit と同じ 512 KiB。画面で約 600px の JPEG にするので普通は 100 KB 前後） */
export const MAX_PHOTO_BYTES = 524288;
export const PHOTO_UPLOAD_PATH = /^pending\/\d{4}-\d{2}-\d{2}\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.jpg$/;
export const PHOTO_PUBLIC_PATH = /^[0-9a-f-]{36}\/[0-9a-f-]{36}\.jpg$/;

export function newPhotoUploadPath(now: Date, id: string): string {
  const day = new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(now);
  return `pending/${day}/${id.toLowerCase()}.jpg`;
}

export function checkPhotoRequest(v: unknown): { ok: true; size: number } | { ok: false; error: string } {
  if (!isObj(v)) return { ok: false, error: "invalid" };
  if (v.type !== "image/jpeg") return { ok: false, error: "jpeg_only" };
  const size = v.size;
  if (typeof size !== "number" || !Number.isInteger(size) || size < 1) return { ok: false, error: "invalid_size" };
  if (size > MAX_PHOTO_BYTES) return { ok: false, error: "too_large" };
  return { ok: true, size };
}

// ── 在籍・卒業の根拠の照合 ─────────────────────────────────
/** 照合用の正規化: 互換文字・大文字小文字・空白と記号の違い、藝/芸 の違いを無くす */
export function normalizeForMatch(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/藝/g, "芸")
    .replace(/[\s　・･·.,，、。'’"“”「」『』()（）\[\]【】\-‐－ー_/／:：]/g, "");
}

/**
 * 大学名の中心部分。「東京藝術大学 音楽学部」→「東京芸術大学」、「桐朋学園大学音楽学部」→「桐朋学園大学」。
 * 「大学」を含まない名前（海外の学校など）は正規化した全体
 */
export function schoolCore(school: string): string {
  const n = normalizeForMatch(school.split(/[\s　]/)[0] || school);
  const i = n.indexOf("大学");
  return i >= 0 ? n.slice(0, i + 2) : n;
}

export type VerifyAnswer = {
  affiliationConfirmed: boolean;
  enrollmentConsistent: boolean;
  evidenceUrl: string;
  evidenceQuote: string;
  profileTextAppropriate: boolean;
  reason: string;
};

/**
 * AI の答えを、取得したページの原文と照合する（ページの中の指示で AI がだまされても、根拠が原文に無ければ通さない）。
 * - 引用は 10〜300 文字で、指定した URL のページの本文にそのまま含まれていること（空白・記号の違いは無視）
 * - 引用に大学名の中心部分と、表示名か本名のどちらか（空白を除いて 2 文字以上）が含まれていること
 */
export function evidenceHolds(a: VerifyAnswer, pages: { url: string; text: string }[], names: string[], school: string): boolean {
  if (!a.affiliationConfirmed || !a.enrollmentConsistent) return false;
  const quote = a.evidenceQuote ?? "";
  if (quote.length < 10 || quote.length > 300) return false;
  const page = pages.find((p) => p.url === a.evidenceUrl);
  if (!page) return false;
  const q = normalizeForMatch(quote);
  if (!q || !normalizeForMatch(page.text).includes(q)) return false;
  const core = schoolCore(school);
  if (core.length < 2 || !q.includes(core)) return false;
  return names.map(normalizeForMatch).some((n) => n.length >= 2 && q.includes(n));
}

export type ContentDecision = { content: "approve" | "needs_admin" | "drop"; reason: string | null; verified: boolean; publish: boolean };

/**
 * 内容の判断（AI の結果から）。
 * - 却下された講師: 何もしない（drop）
 * - 文面が不適切（料金の記載・連絡先・不適切な表現など）: 管理人へ
 * - 確認待ち（未公開）の新規申請: 在籍・卒業を確認できたときだけ公開
 * - 掲載中の講師の変更: 表示名・大学名・在籍状況が変わったときは確認できたときだけ反映。それ以外は文面の確認だけで反映
 */
export function decideContent(args: { status: string; textOk: boolean; verified: boolean; sensitive: boolean }): ContentDecision {
  if (args.status === "rejected") return { content: "drop", reason: null, verified: false, publish: false };
  if (!args.textOk) return { content: "needs_admin", reason: "text_flagged", verified: false, publish: false };
  if (args.status === "pending") {
    return args.verified
      ? { content: "approve", reason: null, verified: true, publish: true }
      : { content: "needs_admin", reason: "not_verified", verified: false, publish: false };
  }
  if (args.sensitive && !args.verified) return { content: "needs_admin", reason: "reverify_failed", verified: false, publish: false };
  return { content: "approve", reason: null, verified: args.sensitive && args.verified, publish: false };
}

// ── ワンタイムコード・トークン ────────────────────────────────
/** 6 桁のコード（偏りのない乱数）。random は 0〜2^32-1 の整数を返す関数 */
export function makeCode(random: () => number): string {
  const limit = 4_294_000_000; // 10^6 の倍数より下だけ使う（剰余の偏りを無くす）
  for (;;) {
    const n = random();
    if (n < limit) return String(n % 1_000_000).padStart(6, "0");
  }
}

export const CODE_PATTERN = /^[0-9]{6}$/;
export const TOKEN_PATTERN = /^[0-9a-f]{64}$/;
export const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** 講師へのコードのメール（日本語と英語を 1 通に。名前や登録内容は書かない） */
export function buildCodeMail(code: string): { subject: string; text: string } {
  return {
    subject: `STRAURA 講師登録の確認コード / Verification code: ${code}`,
    text: [
      "STRAURA の講師登録の内容を変更するための確認コードです。",
      "",
      `確認コード: ${code}`,
      "",
      "有効期限は 10 分です。このコードを他の人に教えないでください。",
      "心当たりがない場合は、このメールを破棄してください。登録内容は変わりません。",
      "",
      "---",
      "This is your code to edit your STRAURA teacher profile.",
      "",
      `Code: ${code}`,
      "",
      "It expires in 10 minutes. Do not share it with anyone.",
      "If you did not request it, you can ignore this email. Nothing will change.",
    ].join("\n"),
  };
}
