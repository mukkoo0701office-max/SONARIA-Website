// テスト送信の合言葉（運営者の指示で Claude が GitHub Actions から送るテスト）。
// ヘッダー x-sonaria-test が Supabase の秘密の設定 TEST_SUBMIT_TOKEN と一致したときだけ、その送信をテストとして扱う。
// 合言葉が未設定・短すぎる場合は、どの送信もテストにしない
const token = Deno.env.get("TEST_SUBMIT_TOKEN") ?? "";

export function isTestRequest(req: Request): boolean {
  const given = req.headers.get("x-sonaria-test") ?? "";
  if (token.length < 24 || given.length !== token.length) return false;
  // 時間差で推測されないよう、全文字を比べる
  let diff = 0;
  for (let i = 0; i < token.length; i++) diff |= token.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/** テストの送信の回数制限（通常より緩める。合言葉を知る人だけなので） */
export const TEST_MAX_PER_HOUR = 200;

// 管理画面の「ツアー（体験）」からの送信: ログイン中の管理人のトークン＋ x-sonaria-test: admin のときもテストとして扱う
// （合言葉はブラウザに置けないため。管理人かどうかは Supabase Auth と public.admins で確かめる）
const supabaseUrl = (Deno.env.get("SUPABASE_URL") ?? "").replace(/\/$/, "");
const anonKey = Deno.env.get("SUPABASE_ANON_KEY") ?? "";
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown[]>;

/** テストの送信か。"denied" は「管理人として送ろうとしたが管理人ではない」（一般の送信として扱わずに断る） */
export async function testMode(req: Request, sql: Sql): Promise<boolean | "denied"> {
  if (isTestRequest(req)) return true;
  if ((req.headers.get("x-sonaria-test") ?? "") !== "admin") return false;
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  if (!token || !supabaseUrl) return "denied";
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/user`, { headers: { Authorization: `Bearer ${token}`, apikey: anonKey }, signal: AbortSignal.timeout(5000) });
    if (!res.ok) return "denied";
    const u = (await res.json()) as { id?: string };
    if (typeof u.id !== "string" || !UUID_RE.test(u.id)) return "denied";
    const rows = await sql`select 1 from public.admins where user_id = ${u.id}::uuid`;
    return rows.length ? true : "denied";
  } catch {
    return "denied";
  }
}
