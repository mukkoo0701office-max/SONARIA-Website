// 講師登録・変更のフォームの規則（受付関数の supabase/functions/_shared/teacher.ts と同じ。frontend/tests/teacherRuntime.test.mjs で確認）
export const TEACHER_INTRO_MAX = 400;
export const TEACHER_LINKS_MAX = 3;
export const TEACHER_PHOTO_MAX_BYTES = 524288;
/** 写真は約 600px の正方形にする（決定 0014） */
export const TEACHER_PHOTO_SIDE = 600;

/** 外部リンクは https のみ（ユーザー名・パスワード付き・空白入りは不可） */
export function isHttpsUrl(v: string): boolean {
  if (!v || /\s/.test(v) || v.length > 300) return false;
  try {
    const u = new URL(v);
    return u.protocol === "https:" && !!u.hostname && !u.username && !u.password;
  } catch {
    return false;
  }
}

/** 国内の電話番号を数字だけに直す。対応しない形は null（受付関数の normalizeJpPhone と同じ） */
export function normalizeJpPhone(input: string): string | null {
  if (typeof input !== "string") return null;
  let s = input.normalize("NFKC").trim();
  if (s.length > 30) return null;
  if (!/^[0-9+\-‐－ー()（）\s.]+$/.test(s)) return null;
  s = s.replace(/[\-‐－ー()（）\s.]/g, "");
  if (s.startsWith("+81")) s = "0" + s.slice(3).replace(/^0/, "");
  if (!/^[0-9]+$/.test(s)) return null;
  if (/^0[5789]0[0-9]{8}$/.test(s)) return /^0(50|70|80|90)/.test(s) ? s : null;
  if (/^0[1-9][0-9]{8}$/.test(s) && !/^0(120|800|570|990|20|50|60|70|80|90)/.test(s)) return s;
  return null;
}
