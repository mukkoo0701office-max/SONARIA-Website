// Apple カレンダー（iCloud CalDAV）への同期（docs/lessons/LESSON_BOOKING_DESIGN.md・docs/admin/ADMIN_UX_PLAN.md）
// - 正本は STRAURA のデータベース（calendar_events）。ここは「あるべき状態」を iCloud に写すだけ
// - 接続: Apple ID と App 用パスワード（appleid.apple.com で作る。通常のパスワードは使わない）
// - カレンダー: 「SONARIA レッスン」（無ければ自動で作る。名前は APPLE_CALDAV_CALENDAR で変えられる）
//   2026-12-09 サイト名を STRAURA に変えたが、既定のカレンダー名は変えない（変えると新しいカレンダーが作られ、既存の予定と分かれるため）
// - 予定の中身: タイトル（【希望】／【確定】＋氏名）・日時・メモ（次にやること）・URL（管理画面。【希望】はその日を選んだ状態）
//   名前以外の個人情報は入れない
// - 未設定なら何もしない（送ったことにしない。予定は「同期待ち」のまま）

type Sql = (strings: TemplateStringsArray, ...values: unknown[]) => Promise<unknown[]>;

// Node の単体テストからも読めるように、Deno が無い環境では空にする
const env = (k: string) => (globalThis as { Deno?: { env: { get(k: string): string | undefined } } }).Deno?.env.get(k) ?? "";
const user = env("APPLE_CALDAV_USER");
const password = env("APPLE_CALDAV_PASSWORD");
const calendarName = env("APPLE_CALDAV_CALENDAR") || "SONARIA レッスン";
const siteUrl = (env("PUBLIC_SITE_URL") || "https://mukkoo0701office-max.github.io/SONARIA-Website").replace(/\/$/, "");
const ROOT = "https://caldav.icloud.com/";

export const caldavConfigured = () => Boolean(user && password);

// ── iCalendar ─────────────────────────────────────────────

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
const utc = (d: Date) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** 75 オクテットごとに折り返す（UTF-8 の文字の途中では切らない） */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let size = 0;
  for (const ch of line) {
    const n = enc.encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      size = 0;
    }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export type CalItem = { uid: string; kind: string; summary: string; starts_at: string | Date; ends_at: string | Date; request_id: string | null };

/** 予定のメモと URL（次にやること） */
export function eventNotes(e: CalItem, base: string): { url: string | null; description: string } {
  const start = new Date(e.starts_at);
  const day = new Date(start.getTime() + 9 * 3600e3).toISOString().slice(0, 10);
  const url = e.request_id ? `${base}/admin/lessons/detail/?id=${e.request_id}${e.kind === "tentative" ? `&day=${day}` : ""}` : null;
  const description =
    e.kind === "tentative"
      ? ["【やること】この日で確定するか、再調整を依頼", url ? `▼ この日を選んで申請を開く\n${url}` : null].filter(Boolean).join("\n")
      : e.kind === "offer"
      ? ["生徒の返事待ち（候補を選ぶと【確定】の予定がここへ動きます）", url ? `▼ 予約と提案を開く\n${url}` : null].filter(Boolean).join("\n")
      : ["【やること】レッスンのあとに「実施済みにする」（取り消しもこの画面から）", url ? `▼ 予約を開く\n${url}` : null].filter(Boolean).join("\n");
  return { url, description };
}

export function buildIcs(e: CalItem, base: string, now = new Date()): string {
  const { url, description } = eventNotes(e, base);
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//STRAURA//Lessons//JA",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${e.uid}`,
    `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(new Date(e.starts_at))}`,
    `DTEND:${utc(new Date(e.ends_at))}`,
    `SUMMARY:${esc(e.summary)}`,
    `DESCRIPTION:${esc(description)}`,
    ...(url ? [`URL:${url}`] : []),
    `STATUS:${e.kind === "confirmed" ? "CONFIRMED" : "TENTATIVE"}`,
    // 【希望】【提案中】は時間を押さえない（空き時間のまま）。【確定】は予定あり
    `TRANSP:${e.kind === "confirmed" ? "OPAQUE" : "TRANSPARENT"}`,
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return lines.map(foldLine).join("\r\n") + "\r\n";
}

// ── WebDAV の応答（XML）を読む。名前空間の接頭辞は付く場合も付かない場合もある ──

const tag = (name: string) => `(?:[A-Za-z0-9_-]+:)?${name}`;
export function firstHrefIn(xml: string, prop: string): string | null {
  const m = new RegExp(`<${tag(prop)}[^>]*>\\s*<${tag("href")}[^>]*>([^<]+)</${tag("href")}>`, "i").exec(xml);
  return m ? m[1].trim() : null;
}
/** PROPFIND（Depth: 1）の応答から、カレンダーの一覧（href と表示名） */
export function listCalendars(xml: string): { href: string; name: string }[] {
  const out: { href: string; name: string }[] = [];
  const re = new RegExp(`<${tag("response")}[^>]*>([\\s\\S]*?)</${tag("response")}>`, "gi");
  for (const m of xml.matchAll(re)) {
    const block = m[1];
    if (!new RegExp(`<${tag("calendar")}(?:\\s[^>]*)?/?>`, "i").test(block)) continue;
    const href = new RegExp(`<${tag("href")}[^>]*>([^<]+)</${tag("href")}>`, "i").exec(block)?.[1]?.trim();
    const name = new RegExp(`<${tag("displayname")}[^>]*>([^<]*)</${tag("displayname")}>`, "i").exec(block)?.[1]?.trim() ?? "";
    if (href) out.push({ href, name: decodeXml(name) });
  }
  return out;
}
const decodeXml = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

// ── 通信 ──────────────────────────────────────────────

const auth = () => `Basic ${btoa(`${user}:${password}`)}`;
async function dav(method: string, url: string, body?: string, headers: Record<string, string> = {}) {
  return await fetch(url, {
    method,
    headers: { Authorization: auth(), ...(body ? { "Content-Type": method === "PUT" ? "text/calendar; charset=utf-8" : "application/xml; charset=utf-8" } : {}), ...headers },
    body,
    signal: AbortSignal.timeout(10000),
  });
}
const abs = (href: string, base: string) => new URL(href, base).toString();

/** カレンダーの場所を探す（無ければ作る）。見つけた場所はデータベースに覚える */
async function calendarUrl(sql: Sql): Promise<string> {
  const cached = (await sql`select value from private.settings where key = 'caldav_calendar_url'`) as { value: string }[];
  const owner = (await sql`select value from private.settings where key = 'caldav_calendar_owner'`) as { value: string }[];
  if (cached[0]?.value && owner[0]?.value === `${user}|${calendarName}`) return cached[0].value;

  const p1 = await dav("PROPFIND", ROOT, `<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:current-user-principal/></d:prop></d:propfind>`, { Depth: "0" });
  if (p1.status === 401) throw new Error("auth_failed: Apple ID か App 用パスワードが違います");
  const principal = firstHrefIn(await p1.text(), "current-user-principal");
  if (!principal) throw new Error(`discovery_failed: principal (${p1.status})`);
  const principalUrl = abs(principal, ROOT);
  const p2 = await dav("PROPFIND", principalUrl, `<?xml version="1.0"?><d:propfind xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:prop><c:calendar-home-set/></d:prop></d:propfind>`, { Depth: "0" });
  const home = firstHrefIn(await p2.text(), "calendar-home-set");
  if (!home) throw new Error(`discovery_failed: calendar-home-set (${p2.status})`);
  const homeUrl = abs(home, principalUrl);
  const p3 = await dav("PROPFIND", homeUrl, `<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:displayname/><d:resourcetype/></d:prop></d:propfind>`, { Depth: "1" });
  const found = listCalendars(await p3.text()).find((c) => c.name === calendarName);
  let url: string;
  if (found) url = abs(found.href, homeUrl);
  else {
    url = abs(`${crypto.randomUUID()}/`, homeUrl.endsWith("/") ? homeUrl : `${homeUrl}/`);
    const name = calendarName.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    const mk = await dav("MKCALENDAR", url, `<?xml version="1.0"?><c:mkcalendar xmlns:d="DAV:" xmlns:c="urn:ietf:params:xml:ns:caldav"><d:set><d:prop><d:displayname>${name}</d:displayname><c:supported-calendar-component-set><c:comp name="VEVENT"/></c:supported-calendar-component-set></d:prop></d:set></c:mkcalendar>`);
    if (!mk.ok) throw new Error(`mkcalendar_failed: ${mk.status}`);
  }
  await sql`insert into private.settings (key, value) values ('caldav_calendar_url', ${url}) on conflict (key) do update set value = excluded.value`;
  await sql`insert into private.settings (key, value) values ('caldav_calendar_owner', ${`${user}|${calendarName}`}) on conflict (key) do update set value = excluded.value`;
  return url;
}

type Claimed = CalItem & { id: string; desired: "present" | "absent"; remote_href: string | null };

/** 同期待ちの予定を iCloud に写す（予約の操作のあと・ホームを開いたときに呼ぶ）。失敗しても呼び出し元は止めない */
export async function syncCalendar(sql: Sql, limit = 20): Promise<{ configured: boolean; calendar?: string; synced: number; failed: number; error?: string }> {
  if (!caldavConfigured()) return { configured: false, synced: 0, failed: 0 };
  let cal: string;
  try {
    cal = await calendarUrl(sql);
  } catch (e) {
    return { configured: true, synced: 0, failed: 0, error: e instanceof Error ? e.message : "unknown" };
  }
  let synced = 0;
  let failed = 0;
  // 消えた行の予定を消す
  const stones = (await sql`select * from private.claim_calendar_tombstones(${limit}::int)`) as { id: string; remote_href: string }[];
  for (const t of stones) {
    try {
      const r = await dav("DELETE", abs(t.remote_href, cal));
      const ok = r.ok || r.status === 404 || r.status === 410;
      await sql`select private.finish_calendar_tombstone(${t.id}::uuid, ${ok}, ${ok ? "" : `http_${r.status}`})`;
      ok ? synced++ : failed++;
    } catch (e) {
      await sql`select private.finish_calendar_tombstone(${t.id}::uuid, false, ${e instanceof Error ? e.message : "unknown"})`;
      failed++;
    }
  }
  const rows = (await sql`select * from private.claim_calendar_sync(${limit}::int)`) as Claimed[];
  for (const e of rows) {
    try {
      if (e.desired === "absent") {
        if (e.remote_href) {
          const r = await dav("DELETE", abs(e.remote_href, cal));
          if (!(r.ok || r.status === 404 || r.status === 410)) throw new Error(`http_${r.status}`);
        }
        await sql`select private.finish_calendar_sync(${e.id}::uuid, true, ${""}, ${""}, ${""})`;
      } else {
        const href = e.remote_href ?? new URL(`${encodeURIComponent(e.uid)}.ics`, cal).pathname;
        const r = await dav("PUT", abs(href, cal), buildIcs(e, siteUrl));
        if (r.status === 404 || r.status === 410) {
          // カレンダーが iCloud 側で消された: 次の同期で探し直す（無ければ作り直す）
          await sql`delete from private.settings where key in ('caldav_calendar_url', 'caldav_calendar_owner')`;
        }
        if (!r.ok) throw new Error(`http_${r.status}`);
        await sql`select private.finish_calendar_sync(${e.id}::uuid, true, ${href}, ${r.headers.get("etag") ?? ""}, ${""})`;
      }
      synced++;
    } catch (err) {
      await sql`select private.finish_calendar_sync(${e.id}::uuid, false, ${""}, ${""}, ${err instanceof Error ? err.message : "unknown"})`;
      failed++;
    }
  }
  return { configured: true, calendar: calendarName, synced, failed };
}
