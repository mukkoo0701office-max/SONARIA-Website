// 返信を送る前の点検（画面に依存しない純粋な関数。tests/replyGuard.test.mjs）。
// 2026-12-01 監査（S1・S2）: 本文を手で直した・部品を外した・下書きを開き直した、のどれでも点検を弱めない。
// 見るのは「組み立ての材料」ではなく「実際に送る件名と本文」:
//   1. 【要入力: …】／[TODO: …] が残っていないこと
//   2. 支払いの案内なら、金額・期限・振込先（カードなら決済リンク）の値があり、その値が本文にそのまま書かれていること
//   3. 期限（納期）を入れたなら、その日時が本文にそのまま書かれていること（入力欄と本文の食い違いを防ぐ。案件に記録するのは入力欄の値）

export type GuardPurpose = string;
/** 本文に書かれているべき値（返信の言語で整形済み） */
export type GuardValues = {
  confirmed_amount?: string;
  pay_by?: string;
  payment_link?: string;
  deadline?: string;
  /** 振込先の口座番号（本文に含まれているかで振込先の有無を見る） */
  bank_number?: string;
};
export type GuardIssue = { kind: "placeholder" } | { kind: "missing"; key: keyof GuardValues } | { kind: "mismatch"; key: keyof GuardValues };

const PLACEHOLDER = /【要入力:|\[TODO:/;

const REQUIRED: Record<string, (keyof GuardValues)[]> = {
  payment_bank: ["confirmed_amount", "pay_by", "bank_number"],
  payment_card: ["confirmed_amount", "pay_by", "payment_link"],
  work_started: ["deadline"],
};
// 期限（納期）を入れたとき、本文と食い違ってはいけない目的（案件に記録する目的と同じ）
const DEADLINE_RECORDED = new Set(["quote", "payment_bank", "payment_card", "work_started"]);

// 空白・全角の違いでは食い違いにしない
const squash = (s: string) => s.normalize("NFKC").replace(/\s+/g, "");

export function checkReply(purpose: GuardPurpose, mail: { subject: string; body: string }, values: GuardValues): GuardIssue[] {
  const issues: GuardIssue[] = [];
  if (PLACEHOLDER.test(mail.subject) || PLACEHOLDER.test(mail.body)) issues.push({ kind: "placeholder" });
  const body = squash(mail.body);
  const need = new Set<keyof GuardValues>(REQUIRED[purpose] ?? []);
  if (values.deadline && DEADLINE_RECORDED.has(purpose)) need.add("deadline");
  for (const key of need) {
    const v = values[key]?.trim();
    if (!v) issues.push({ kind: "missing", key });
    else if (!body.includes(squash(v))) issues.push({ kind: "mismatch", key });
  }
  return issues;
}

/** 期限の入力値（YYYY-MM-DDTHH:mm または YYYY-MM-DD）を、案件に記録する日付と時刻に分ける */
export function splitWhen(v: string | undefined): { date?: string; time?: string } {
  if (!v) return {};
  const m = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}))?/.exec(v);
  return m ? { date: m[1], time: m[2] } : {};
}

/** 案件に記録した日付と時刻から、入力欄の値を作る（時刻が無ければ fallback の時刻） */
export function joinWhen(date: string | undefined, time: string | undefined, fallback: string): string {
  return date ? `${date}T${time && /^\d{2}:\d{2}$/.test(time) ? time : fallback}` : "";
}
