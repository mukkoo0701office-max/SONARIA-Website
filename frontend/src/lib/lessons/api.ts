// レッスンの公開窓口（Edge Function lesson）への送信。照合の結果は返らない（常に「受け付けました」）
import { submitEndpoint, supabaseRest } from "@/lib/orders/submit";

export type LessonSendResult = "sent" | "not_connected" | "rate_limited" | "invalid" | "error";

// 同じ内容の再送（連打・通信エラー後の再試行）は同じ送信 ID にして、サーバー側で 1 件にまとめる
const keys = new Map<string, string>();
function keyFor(body: string): string {
  let k = keys.get(body);
  if (!k) {
    k = crypto.randomUUID();
    keys.set(body, k);
  }
  return k;
}

export async function sendLesson(payload: Record<string, unknown>): Promise<LessonSendResult> {
  const submit = submitEndpoint();
  const rest = supabaseRest();
  if (!submit || !rest) return "not_connected";
  const body = JSON.stringify(payload);
  try {
    const res = await fetch(submit.replace(/\/submit$/, "/lesson"), {
      method: "POST",
      headers: { "Content-Type": "application/json", apikey: rest.key, "Idempotency-Key": keyFor(body) },
      body,
    });
    if (res.ok) return "sent";
    if (res.status === 429) return "rate_limited";
    if (res.status === 400) return "invalid";
    return "error";
  } catch {
    return "error";
  }
}
