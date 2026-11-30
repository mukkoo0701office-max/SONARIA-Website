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
