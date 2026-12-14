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
  /** 市区町村（全国地方公共団体コードの 5 桁。任意。先頭 2 桁は都道府県コード。claude-hub #232 段階2） */
  municipalityCode: string | null;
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
  const muniIn = v.municipalityCode;
  const municipalityCode = muniIn === undefined || muniIn === null || muniIn === "" ? null : str(muniIn);
  if (municipalityCode !== null && (!/^\d{5}$/.test(municipalityCode) || !municipalityCode.startsWith(prefectureCode) || municipalityCode.endsWith("000"))) {
    errors.push(`${prefix}.municipalityCode: invalid`);
  }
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
      municipalityCode,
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

/** 大学名の比較用（互換文字をそろえ、空白を除く。藝/芸 などの字の違いは同じとみなさない） */
const compact = (s: string) => s.normalize("NFKC").replace(/[\s\u3000]/g, "");

/**
 * 入力された大学名が自動公開の対象（MUSIC_SCHOOLS）のどれかと完全に一致するか（空白の有無だけは無視する）。
 * 一致すれば、大学の部分（最初の語）と学部・学科の部分（残りの語）に分けて返す
 */
export function matchMusicSchool(school: string, list: readonly string[]): { name: string; university: string; faculty: string[] } | null {
  const c = compact(school);
  if (!c) return null;
  const hit = list.find((x) => compact(x) === c);
  if (!hit) return null;
  const [university, ...faculty] = hit.split(/[\s\u3000]+/);
  return { name: hit, university, faculty };
}

// 音楽のコース・専攻の名前（「音楽学科」と書かれていないページ向け。例: 音楽コース・音楽専攻）
const MUSIC_COURSE_RE = /音楽(?:学部|学科|コース|専攻|専修|領域|課程|科)/;

/**
 * 引用に、音楽の学部・学科・コースへの所属が書かれているか（学部・学科付きの候補だけ。q は normalizeForMatch 済み）
 * - 候補の学部・学科に「音楽」を含む語がある（例: 日本大学 芸術学部 音楽学科・東京藝術大学 音楽学部）:
 *   その語（音楽学科・音楽学部）か、音楽のコース・専攻の名前が引用にあること（「芸術学部」だけでは通さない）
 * - 「音楽」を含む語が無い（例: 芸術学部・芸術情報学部）: 引用に「音楽」があること（美術・デザインなどの所属では通さない）
 */
export function quoteShowsMusicAffiliation(q: string, faculty: readonly string[]): boolean {
  const music = faculty.map(normalizeForMatch).filter((f) => f.includes("音楽"));
  if (music.length) return music.some((f) => q.includes(f)) || MUSIC_COURSE_RE.test(q);
  return q.includes("音楽");
}

/** 文面の AI 確認に送る項目（公開する自由記述の欄だけ。URL の欄・選択肢の欄は送らない） */
export function contentProfile(p: Pick<TeacherPublic, "displayName" | "nameKana" | "station" | "intro" | "education">): Record<string, string | null> {
  return {
    displayName: p.displayName,
    nameKana: p.nameKana,
    station: p.station,
    school: p.education.school,
    department: p.education.department,
    intro: p.intro,
  };
}

export type VerifyAnswer = {
  affiliationConfirmed: boolean;
  /** 学部・学科（音楽）まで書かれているか。候補に学部・学科が無い学校では見ない */
  facultyConfirmed: boolean;
  enrollmentConsistent: boolean;
  evidenceUrl: string;
  evidenceQuote: string;
  reason: string;
};

/**
 * AI の答えを、取得したページの原文と照合する（ページの中の指示で AI がだまされても、根拠が原文に無ければ通さない）。
 * - 大学名が候補（MUSIC_SCHOOLS）と完全に一致していること。一致しない学校は自動公開しない
 * - 引用は 10〜300 文字で、指定した URL のページの本文にそのまま含まれていること（空白・記号の違いは無視）
 * - 引用に大学名（学部を切り落とさない最初の語）と、表示名（空白を除いて 2 文字以上）が含まれていること
 * - 候補に学部・学科が付く学校は、音楽の学部・学科・コースに属することが引用に書かれ（quoteShowsMusicAffiliation）、AI も確かめたこと
 * 注: これは「公開されているページに記載がある」ことの確認で、本人確認ではない。講師が自分で書いたページでも通る（0014）
 */
export function evidenceHolds(a: VerifyAnswer, pages: { url: string; text: string }[], names: string[], school: string, list: readonly string[]): boolean {
  const m = matchMusicSchool(school, list);
  if (!m) return false;
  if (!a.affiliationConfirmed || !a.enrollmentConsistent) return false;
  const quote = a.evidenceQuote ?? "";
  if (quote.length < 10 || quote.length > 300) return false;
  const page = pages.find((p) => p.url === a.evidenceUrl);
  if (!page) return false;
  const q = normalizeForMatch(quote);
  if (!q || !normalizeForMatch(page.text).includes(q)) return false;
  const uni = normalizeForMatch(m.university);
  if (uni.length < 2 || !q.includes(uni)) return false;
  if (m.faculty.length) {
    if (!a.facultyConfirmed) return false;
    if (!quoteShowsMusicAffiliation(q, m.faculty)) return false;
  }
  return names.map(normalizeForMatch).some((n) => n.length >= 2 && q.includes(n));
}

// ── 公開する文面の機械的な検査（AI を使わない） ───────────────────────
// 料金・連絡先・URL を書いた文面は、AI の判断に関係なく管理人の確認に回す（レッスン料金を出さない・連絡先を公開しない [確定]）
const PRICE_WORDS = ["円", "¥", "￥", "料金", "月謝", "レッスン代", "価格", "万円"];
const EMAIL_RE = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
// 区切り（ハイフン・空白・括弧・点）を挟んでも数字が 10 桁以上続くもの
const PHONE_RE = /\d(?:[\s\-‐－ー()（）.]*\d){9,}/;
const URL_RE = /(https?:\/\/|www\.|\b[a-z0-9-]+\.(?:com|net|org|jp|info|biz|me|io|co|ly|link|page|site|tokyo)\b)/i;

/** 公開する自由記述の欄（表示名・ふりがな・最寄り駅・大学名・学部・自己紹介）の問題。無ければ空の配列 */
export function mechanicalTextFlags(p: Pick<TeacherPublic, "displayName" | "nameKana" | "station" | "intro" | "education">): string[] {
  const fields: [string, string][] = [
    ["displayName", p.displayName],
    ["nameKana", p.nameKana],
    ["station", p.station ?? ""],
    ["school", p.education.school],
    ["department", p.education.department ?? ""],
    ["intro", p.intro],
  ];
  const flags: string[] = [];
  for (const [k, raw] of fields) {
    const v = raw.normalize("NFKC");
    if (PRICE_WORDS.some((w) => v.includes(w.normalize("NFKC")))) flags.push(`${k}:price`);
    if (EMAIL_RE.test(v)) flags.push(`${k}:email`);
    if (PHONE_RE.test(v)) flags.push(`${k}:phone`);
    if (URL_RE.test(v)) flags.push(`${k}:url`);
  }
  return flags;
}

export type ContentDecision = { content: "approve" | "needs_admin" | "drop"; reason: string | null; verified: boolean; publish: boolean };

/**
 * 内容の判断（機械的な検査と AI の結果から）。
 * - 却下された講師: 何もしない（drop）
 * - 文面に料金・連絡先・URL がある（機械的な検査）: 管理人へ
 * - 文面が不適切（AI の判断）: 管理人へ
 * - 大学名が候補に無い: 新規申請・在籍に関わる変更は管理人へ
 * - 確認待ち（未公開）の新規申請: 公開ページに在籍・卒業の記載を確かめられたときだけ公開
 * - 掲載中の講師の変更: 表示名・大学名・在籍状況が変わったときは記載を確かめられたときだけ反映。それ以外は文面の確認だけで反映
 */
export function decideContent(args: { status: string; ruleFlags: string[]; textOk: boolean; listedSchool: boolean; verified: boolean; sensitive: boolean }): ContentDecision {
  const no = (reason: string): ContentDecision => ({ content: "needs_admin", reason, verified: false, publish: false });
  if (args.status === "rejected") return { content: "drop", reason: null, verified: false, publish: false };
  if (args.ruleFlags.length) return no("text_rule");
  if (!args.textOk) return no("text_flagged");
  const needVerify = args.status === "pending" || args.sensitive;
  if (needVerify && !args.listedSchool) return no("school_not_listed");
  if (args.status === "pending") return args.verified ? { content: "approve", reason: null, verified: true, publish: true } : no("not_verified");
  if (args.sensitive && !args.verified) return no("reverify_failed");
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
