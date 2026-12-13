// 講師本人による登録内容の変更（Edge Function teacher-edit。決定 0014）
import { submitEndpoint } from "@/lib/orders/submit";
import type { TeacherPublicInput } from "./form";

const PUBLISHABLE_KEY = (process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "").trim();

export type EditError = "invalid_email" | "invalid_code" | "invalid_token" | "rate_limited" | "mail_not_configured" | "not_connected" | "invalid" | "failed";
export type EditProfile = {
  status: "pending" | "published";
  public: TeacherPublicInput;
  pending: boolean;
  contentReview: "none" | "pending" | "needs_admin";
  verified: boolean;
  phone: string;
  photo: string | null;
  photoReview: "none" | "pending" | "approved" | "rejected" | "needs_admin";
};

async function call<T>(body: Record<string, unknown>): Promise<{ ok: true; data: T } | { ok: false; error: EditError }> {
  const submit = submitEndpoint();
  if (!submit) return { ok: false, error: "not_connected" };
  try {
    const res = await fetch(submit.replace(/\/submit$/, "/teacher-edit"), {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: PUBLISHABLE_KEY },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(20000),
    });
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    if (res.ok) return { ok: true, data: data as T };
    const e = String(data.error ?? "");
    if (res.status === 429) return { ok: false, error: "rate_limited" };
    if (["invalid_email", "invalid_code", "invalid_token", "mail_not_configured", "invalid"].includes(e)) return { ok: false, error: e as EditError };
    return { ok: false, error: "failed" };
  } catch {
    return { ok: false, error: "failed" };
  }
}

/** コードの依頼。登録の有無にかかわらず、成功なら同じ応答 */
export const requestEditCode = (email: string) => call<{ status: string }>({ action: "request_code", email });
export const verifyEditCode = (email: string, code: string) => call<{ token: string }>({ action: "verify_code", email, code });

export async function loadEditProfile(token: string): Promise<{ ok: true; data: EditProfile } | { ok: false; error: EditError }> {
  const r = await call<Record<string, unknown>>({ action: "get", token });
  if (!r.ok) return r;
  const d = r.data;
  return {
    ok: true,
    data: {
      status: d.status === "published" ? "published" : "pending",
      public: d.public as TeacherPublicInput,
      pending: d.pending === true,
      contentReview: (["none", "pending", "needs_admin"].includes(String(d.content_review)) ? d.content_review : "none") as EditProfile["contentReview"],
      verified: d.verified === true,
      phone: typeof d.phone === "string" ? d.phone : "",
      photo: typeof d.photo === "string" ? d.photo : null,
      photoReview: (["none", "pending", "approved", "rejected", "needs_admin"].includes(String(d.photo_review)) ? d.photo_review : "none") as EditProfile["photoReview"],
    },
  };
}

// photoRights: 新しい写真の権利の確認にチェックしたか（写真を送るときは必須。2026-12-13）
export const saveEditProfile = (token: string, pub: TeacherPublicInput, phone: string, photo: string | null, removePhoto: boolean, photoRights: boolean) =>
  call<{ status: string; reviewing: boolean }>({ action: "save", token, public: pub, phone, photo, removePhoto, ...(photo ? { photoRights } : {}) });
