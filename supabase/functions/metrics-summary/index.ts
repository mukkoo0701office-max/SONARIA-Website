// 事業の数字のまとめ（件数と金額の集計だけ）を返す。claude-hub の定期報告（GPT が読み解く週1・月1の報告）から呼ぶ（2026-12-19 運営者の依頼）
// - 返すのは件数・金額・ページの道筋・GA4 の集計だけ。名前・メール・電話番号・住所・本文など、人を特定できるものは返さない
// - 認証: GitHub Actions の OIDC トークン（GitHub が署名した短い期限の証明書）。新しい秘密情報を増やさない
//     受け付けるのは、claude-hub の main ブランチの .github/workflows/straura-report.yml が、
//     定期実行（schedule）か手動実行（workflow_dispatch）で発行したトークンだけ（下の checkClaims）
//     METRICS_OIDC_REPO・METRICS_OIDC_WORKFLOW（Supabase の secrets。任意）で受け付ける先を変えられる
// - GA4 の鍵は管理画面の「アクセス」（functions/analytics）と同じ GA4_PROPERTY_ID・GA4_SERVICE_ACCOUNT_JSON を使う。未登録なら GA4 の欄は null
// - テストの印（is_test）の付いた行と、迷惑（spam）・ゴミ箱に入れた申込は数えない
import postgres from "npm:postgres@3.4.5";
import { checkClaims, type Claims, OIDC_ISSUER as ISSUER, periods } from "../_shared/metricsAuth.ts";

const dbUrl = Deno.env.get("SUPABASE_DB_URL");
const sql = dbUrl ? postgres(dbUrl, { max: 1, prepare: false, idle_timeout: 20 }) : null;
const propertyId = (Deno.env.get("GA4_PROPERTY_ID") ?? "").replace(/^properties\//, "").trim();
const saRaw = Deno.env.get("GA4_SERVICE_ACCOUNT_JSON") ?? "";

const REPO = (Deno.env.get("METRICS_OIDC_REPO") ?? "mukkoo0701office-max/claude-hub").trim();
// 名前に加えて、リポジトリと持ち主の番号も照らし合わせる（改名や削除のあとに別の人が同じ名前を取っても通さない）
const REPO_ID = (Deno.env.get("METRICS_OIDC_REPO_ID") ?? "1490486590").trim();
const OWNER_ID = (Deno.env.get("METRICS_OIDC_OWNER_ID") ?? "265386353").trim();
const WORKFLOW = (Deno.env.get("METRICS_OIDC_WORKFLOW") ?? ".github/workflows/straura-report.yml").trim();

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

// ── GitHub Actions の OIDC トークンを確かめる ──
const b64urlDecode = (s: string) => {
  const t = s.replace(/-/g, "+").replace(/_/g, "/");
  return Uint8Array.from(atob(t + "=".repeat((4 - (t.length % 4)) % 4)), (c) => c.charCodeAt(0));
};

type Jwk = JsonWebKey & { kid?: string };
let jwksCache: { keys: Jwk[]; at: number } | null = null;

// force（知らない鍵の番号が来たとき）の取り直しは5分に1回まで。でたらめな番号を連発されても GitHub へ何度も取りに行かない
async function jwks(force = false): Promise<Jwk[]> {
  const age = jwksCache ? Date.now() - jwksCache.at : Infinity;
  if (jwksCache && (force ? age < 300_000 : age < 3600_000)) return jwksCache.keys;
  const res = await fetch(`${ISSUER}/.well-known/jwks`, { signal: AbortSignal.timeout(5000) });
  if (!res.ok) throw new Error(`jwks_${res.status}`);
  const body = (await res.json()) as { keys?: Jwk[] };
  jwksCache = { keys: Array.isArray(body.keys) ? body.keys : [], at: Date.now() };
  return jwksCache.keys;
}

async function verifyOidc(token: string): Promise<string | null> {
  const parts = token.split(".");
  if (parts.length !== 3) return "format";
  let head: { alg?: string; kid?: string };
  let claims: Claims;
  try {
    head = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[0])));
    claims = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1])));
  } catch {
    return "format";
  }
  if (head.alg !== "RS256" || !head.kid) return "alg";
  let jwk = (await jwks()).find((k) => k.kid === head.kid);
  if (!jwk) jwk = (await jwks(true)).find((k) => k.kid === head.kid); // 鍵の入れ替わりに追いつく
  if (!jwk) return "kid";
  const key = await crypto.subtle.importKey("jwk", { kty: jwk.kty, n: jwk.n, e: jwk.e }, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["verify"]);
  const ok = await crypto.subtle.verify("RSASSA-PKCS1-v1_5", key, b64urlDecode(parts[2]), new TextEncoder().encode(`${parts[0]}.${parts[1]}`));
  if (!ok) return "signature";
  return checkClaims(claims, Math.floor(Date.now() / 1000), REPO, WORKFLOW, REPO_ID, OWNER_ID);
}

// ── データベースの集計（件数と金額だけ） ──
type Sql = NonNullable<typeof sql>;

async function dbBlock(db: Sql, from: string, to: string) {
  // 日本時間の from 0時 〜 to の翌日 0時（日本に夏時間は無いので +09:00 で固定）
  const s = new Date(`${from}T00:00:00+09:00`);
  const e = new Date(Date.parse(`${to}T00:00:00+09:00`) + 86400_000);
  const out: Record<string, unknown> = {};
  const errors: string[] = [];
  const run = async (name: string, f: () => Promise<unknown>) => {
    try {
      out[name] = await f();
    } catch (err) {
      errors.push(`${name}: ${err instanceof Error ? err.message.slice(0, 120) : "error"}`);
    }
  };

  // 申込・問い合わせの件数（種類ごと）。お問い合わせは topic（ホームページ制作の相談など）ごと
  await run("submissions", async () => {
    const rows = await db`
      select kind, coalesce(case when kind = 'contact' then payload->>'topic' end, '') as topic, count(*)::int as n
      from public.submissions
      where not is_test and status <> 'spam' and trashed_at is null and created_at >= ${s} and created_at < ${e}
      group by 1, 2 order by 1, 2`;
    return rows.map((r) => ({ kind: r.kind, topic: r.topic || null, n: r.n }));
  });

  // 入金（カード・振込）。支払いが確かめられた日で数え、通貨ごとに合計する
  await run("payments", async () => {
    const rows = await db`
      select s.kind, p.currency, count(*)::int as n,
             coalesce(sum(coalesce(p.received_amount, p.amount)), 0)::bigint as amount,
             coalesce(sum(p.refunded_amount), 0)::bigint as refunded
      from public.payments p join public.submissions s on s.id = p.submission_id
      where not s.is_test and p.paid_at >= ${s} and p.paid_at < ${e}
        and p.status in ('paid', 'underpaid', 'overpaid', 'partially_refunded', 'refunded', 'disputed')
      group by 1, 2 order by 1, 2`;
    return rows.map((r) => ({ kind: r.kind, currency: r.currency, n: r.n, amount: Number(r.amount), refunded: Number(r.refunded) }));
  });

  // レッスン：予約の申請・確定か実施済みのレッスン（開始日で数える。実施済みにした分が抜けていたので 2027-01-01 に足した）・新しい生徒・領収書（支払日で数える）
  await run("lessons", async () => {
    const [req] = await db`select count(*)::int as n from public.lesson_requests where not is_test and created_at >= ${s} and created_at < ${e}`;
    const [bk] = await db`
      select count(*)::int as n, coalesce(sum(b.booked_amount), 0)::bigint as amount
      from public.lesson_bookings b join public.students st on st.id = b.student_id
      where not st.is_test and b.status in ('booked', 'held') and b.starts_at >= ${s} and b.starts_at < ${e}`;
    const [stu] = await db`select count(*)::int as n from public.students where not is_test and created_at >= ${s} and created_at < ${e}`;
    const [rc] = await db`
      select count(*)::int as n, coalesce(sum(r.amount), 0)::bigint as amount
      from public.lesson_receipts r join public.students st on st.id = r.student_id
      where not st.is_test and r.voided_at is null and r.paid_on between ${from}::date and ${to}::date`;
    return { requests: req.n, booked: bk.n, booked_amount: Number(bk.amount), new_students: stu.n, receipts: rc.n, receipts_amount: Number(rc.amount) };
  });

  // 収益（決定 0042）。管理画面の「収益」と同じ数え方（private.revenue_rows）。レッスンは済んだ日、支払いは入金日で数える。
  // recorded_paid は、そのうち入金の記録がある分（レッスンは管理人が印を付けた分・領収書のある分だけ）
  await run("revenue", async () => {
    const rows = await db`
      select r.category, r.currency, count(*)::int as n, coalesce(sum(r.amount), 0)::bigint as amount,
             coalesce(sum(r.amount) filter (where r.paid), 0)::bigint as recorded_paid
      from private.revenue_rows() r
      where r.day between ${from}::date and ${to}::date
      group by 1, 2 order by 1, 2`;
    return rows.map((r) => ({ category: r.category, currency: r.currency, n: r.n, amount: Number(r.amount), recorded_paid: Number(r.recorded_paid) }));
  });

  // Web・AI 顧問：新しい申込（状態ごと）・期間中の入金
  await run("advisory", async () => {
    const created = await db`
      select status, count(*)::int as n from public.advisory_contracts
      where not is_test and created_at >= ${s} and created_at < ${e} group by 1 order by 1`;
    const [paid] = await db`
      select count(*)::int as n, coalesce(sum(i.amount_jpy), 0)::bigint as amount
      from public.advisory_invoices i join public.advisory_contracts c on c.id = i.contract_id
      where not c.is_test and i.status = 'paid' and i.paid_at >= ${s} and i.paid_at < ${e}`;
    return { new_by_status: Object.fromEntries(created.map((r) => [r.status, r.n])), paid: paid.n, paid_amount: Number(paid.amount) };
  });

  // ホームページ制作の申込枠（期間中に作られた枠を状態ごとに）
  await run("web_orders", async () => {
    const rows = await db`
      select status, count(*)::int as n, coalesce(sum(price_jpy), 0)::bigint as amount from public.web_campaign_slots
      where not is_test and created_at >= ${s} and created_at < ${e} group by 1 order by 1`;
    return Object.fromEntries(rows.map((r) => [r.status, { n: r.n, amount: Number(r.amount) }]));
  });

  // 講師：期間中の新しい申請
  await run("teachers_new", async () => {
    const [r] = await db`select count(*)::int as n from public.teacher_profiles where not is_test and created_at >= ${s} and created_at < ${e}`;
    return r.n;
  });

  return { data: out, errors };
}

// いまの在庫（期間によらない数）
async function stockBlock(db: Sql) {
  const out: Record<string, unknown> = {};
  const errors: string[] = [];
  try {
    const t = await db`select status, count(*)::int as n from public.teacher_profiles where not is_test group by 1 order by 1`;
    out.teachers_by_status = Object.fromEntries(t.map((r) => [r.status, r.n]));
  } catch (err) {
    errors.push(`teachers_by_status: ${err instanceof Error ? err.message.slice(0, 120) : "error"}`);
  }
  try {
    const a = await db`select status, count(*)::int as n from public.advisory_contracts where not is_test group by 1 order by 1`;
    out.advisory_by_status = Object.fromEntries(a.map((r) => [r.status, r.n]));
  } catch (err) {
    errors.push(`advisory_by_status: ${err instanceof Error ? err.message.slice(0, 120) : "error"}`);
  }
  try {
    // 対応中（終わっていない・ゴミ箱やしまった箱に入れていない）申込を、種類と状態ごとに
    const o = await db`
      select kind, status, count(*)::int as n from public.submissions
      where not is_test and trashed_at is null and archived_at is null
        and status in ('new', 'scheduling', 'quoted', 'awaiting_payment', 'paid', 'booked', 'in_progress', 'submitted', 'under_review', 'changes_requested')
      group by 1, 2 order by 1, 2`;
    out.open_submissions = o.map((r) => ({ kind: r.kind, status: r.status, n: r.n }));
  } catch (err) {
    errors.push(`open_submissions: ${err instanceof Error ? err.message.slice(0, 120) : "error"}`);
  }
  return { data: out, errors };
}

// ── GA4（読み取りのみ。functions/analytics と同じやり方） ──
type ServiceAccount = { client_email: string; private_key: string };
let gaToken: { token: string; exp: number } | null = null;

const b64url = (data: ArrayBuffer | string) => {
  const bytes = typeof data === "string" ? new TextEncoder().encode(data) : new Uint8Array(data);
  let s = "";
  for (const x of bytes) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function gaAccessToken(sa: ServiceAccount): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  if (gaToken && gaToken.exp > now + 60) return gaToken.token;
  const pem = sa.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const key = await crypto.subtle.importKey("pkcs8", der, { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]);
  const head = b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: "https://www.googleapis.com/auth/analytics.readonly", aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 }));
  const sig = b64url(await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(`${head}.${claim}`)));
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${claim}.${sig}` }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) throw new Error(`token_${res.status}`);
  const t = (await res.json()) as { access_token: string; expires_in: number };
  gaToken = { token: t.access_token, exp: now + Math.min(t.expires_in, 3000) };
  return t.access_token;
}

type GaRow = { dimensionValues?: { value: string }[]; metricValues: { value: string }[] };

async function report(sa: ServiceAccount, body: unknown): Promise<GaRow[]> {
  const res = await fetch(`https://analyticsdata.googleapis.com/v1beta/properties/${propertyId}:runReport`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await gaAccessToken(sa)}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!res.ok) throw new Error(`ga4_${res.status}`);
  return ((await res.json()) as { rows?: GaRow[] }).rows ?? [];
}

async function gaBlock(cur: [string, string], prev: [string, string]) {
  let sa: ServiceAccount | null = null;
  try {
    const p = JSON.parse(saRaw) as Partial<ServiceAccount>;
    if (p.client_email && p.private_key) sa = { client_email: p.client_email, private_key: p.private_key };
  } catch {
    sa = null;
  }
  if (!sa || !/^\d+$/.test(propertyId)) return { data: null, errors: ["ga4: not_configured"] };
  const range = (r: [string, string]) => [{ startDate: r[0], endDate: r[1] }];
  const num = (r: GaRow | undefined, i: number) => (r ? Number(r.metricValues[i].value) : 0);
  const dim = (r: GaRow) => r.dimensionValues?.[0]?.value || "(not set)";
  try {
    const [tc, tp, pages, sources, devices, countries, events] = await Promise.all([
      report(sa, { dateRanges: range(cur), metrics: [{ name: "totalUsers" }, { name: "screenPageViews" }, { name: "sessions" }] }),
      report(sa, { dateRanges: range(prev), metrics: [{ name: "totalUsers" }, { name: "screenPageViews" }, { name: "sessions" }] }),
      report(sa, { dateRanges: range(cur), dimensions: [{ name: "pagePath" }], metrics: [{ name: "screenPageViews" }, { name: "totalUsers" }], orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }], limit: 15 }),
      report(sa, { dateRanges: range(cur), dimensions: [{ name: "sessionSource" }], metrics: [{ name: "totalUsers" }], orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }], limit: 8 }),
      report(sa, { dateRanges: range(cur), dimensions: [{ name: "deviceCategory" }], metrics: [{ name: "totalUsers" }], limit: 5 }),
      report(sa, { dateRanges: range(cur), dimensions: [{ name: "country" }], metrics: [{ name: "totalUsers" }], orderBys: [{ metric: { metricName: "totalUsers" }, desc: true }], limit: 6 }),
      // 楽譜のダウンロード（score_download）と販売ページの流れ（sales_<段>_<商品>）
      report(sa, {
        dateRanges: range(cur),
        dimensions: [{ name: "eventName" }],
        metrics: [{ name: "totalUsers" }, { name: "eventCount" }],
        dimensionFilter: {
          orGroup: {
            expressions: [
              { filter: { fieldName: "eventName", stringFilter: { matchType: "EXACT", value: "score_download" } } },
              { filter: { fieldName: "eventName", stringFilter: { matchType: "BEGINS_WITH", value: "sales_" } } },
            ],
          },
        },
        limit: 60,
      }),
    ]);
    return {
      data: {
        current: { visitors: num(tc[0], 0), pageviews: num(tc[0], 1), sessions: num(tc[0], 2) },
        previous: { visitors: num(tp[0], 0), pageviews: num(tp[0], 1), sessions: num(tp[0], 2) },
        top_pages: pages.map((r) => ({ path: dim(r), pageviews: num(r, 0), visitors: num(r, 1) })),
        sources: sources.map((r) => ({ source: dim(r), visitors: num(r, 0) })),
        devices: devices.map((r) => ({ device: dim(r), visitors: num(r, 0) })),
        countries: countries.map((r) => ({ country: dim(r), visitors: num(r, 0) })),
        events: events.map((r) => ({ event: dim(r), users: num(r, 0), count: num(r, 1) })),
      },
      errors: [] as string[],
    };
  } catch (err) {
    return { data: null, errors: [`ga4: ${err instanceof Error ? err.message.slice(0, 120) : "error"}`] };
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "method_not_allowed" });
  const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  let why: string | null;
  try {
    why = token ? await verifyOidc(token) : "missing";
  } catch {
    why = "verify_error";
  }
  // 理由は返さない（どこで弾いたかを外に教えない）。関数のログにだけ残す
  if (why) {
    console.warn(`metrics-summary: rejected (${why})`);
    return json(401, { error: "unauthorized" });
  }
  if (!sql) return json(503, { error: "not_configured" });

  let b: Record<string, unknown>;
  try {
    b = await req.json();
  } catch {
    return json(400, { error: "invalid" });
  }
  const p = periods(String(b.from ?? ""), String(b.to ?? ""));
  if (!p) return json(400, { error: "invalid_period" });
  // 比べる期間を指定できる（月の報告で前の月と比べるため）。無ければ、すぐ前の同じ長さの期間
  if (b.prev_from !== undefined || b.prev_to !== undefined) {
    const q = periods(String(b.prev_from ?? ""), String(b.prev_to ?? ""));
    if (!q) return json(400, { error: "invalid_period" });
    p.prev = q.cur;
  }

  const [cur, prev, stock, ga] = await Promise.all([dbBlock(sql, ...p.cur), dbBlock(sql, ...p.prev), stockBlock(sql), gaBlock(p.cur, p.prev)]);
  return json(200, {
    period: { from: p.cur[0], to: p.cur[1], days: p.days, timezone: "Asia/Tokyo" },
    previous_period: { from: p.prev[0], to: p.prev[1] },
    current: cur.data,
    previous: prev.data,
    stock: stock.data,
    ga4: ga.data,
    errors: [...cur.errors, ...prev.errors.map((x) => `previous ${x}`), ...stock.errors, ...ga.errors],
  });
});
