// 事業の数字のまとめ（functions/metrics-summary）の、認証の条件と期間の計算（Edge Function と Node のテストの両方から使う。Deno／Node 固有の API は使わない）
// 認証は GitHub Actions の OIDC トークン。署名は関数の側で GitHub の公開鍵で確かめ、ここでは署名の外の条件を見る

export const OIDC_ISSUER = "https://token.actions.githubusercontent.com";
export const METRICS_AUDIENCE = "straura-metrics";
export const MAX_PERIOD_DAYS = 62;

export type Claims = Record<string, unknown>;

// 発行元・宛先・期限・リポジトリ・ブランチ・ワークフロー・きっかけ。合わなければ理由を返す（null は合格）
export function checkClaims(c: Claims, now: number, repo: string, workflow: string, repoId: string, ownerId: string): string | null {
  if (c.iss !== OIDC_ISSUER) return "iss";
  const aud = Array.isArray(c.aud) ? c.aud : [c.aud];
  if (!aud.includes(METRICS_AUDIENCE)) return "aud";
  if (typeof c.exp !== "number" || c.exp <= now) return "exp";
  if (typeof c.nbf === "number" && c.nbf > now + 60) return "nbf";
  if (typeof c.iat === "number" && c.iat > now + 60) return "iat";
  if (!repo || c.repository !== repo) return "repository";
  if (!repoId || String(c.repository_id) !== repoId) return "repository_id";
  if (!ownerId || String(c.repository_owner_id) !== ownerId) return "repository_owner_id";
  if (c.ref !== "refs/heads/main") return "ref";
  if (c.workflow_ref !== `${repo}/${workflow}@refs/heads/main`) return "workflow_ref";
  if (c.event_name !== "schedule" && c.event_name !== "workflow_dispatch") return "event_name";
  return null;
}

// 期間（日本時間の日付。両端を含む）と、すぐ前の同じ長さの期間
export function periods(from: string, to: string): { cur: [string, string]; prev: [string, string]; days: number } | null {
  const ISO = /^\d{4}-\d{2}-\d{2}$/;
  if (!ISO.test(from) || !ISO.test(to)) return null;
  const a = Date.parse(`${from}T00:00:00Z`);
  const b = Date.parse(`${to}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return null;
  // 2026-02-30 のような存在しない日付を弾く（Date.parse は繰り上げてしまう）
  const d = (t: number) => new Date(t).toISOString().slice(0, 10);
  if (d(a) !== from || d(b) !== to) return null;
  const days = Math.round((b - a) / 86400_000) + 1;
  if (days > MAX_PERIOD_DAYS) return null;
  return { cur: [from, to], prev: [d(a - days * 86400_000), d(a - 86400_000)], days };
}
