import { test } from "node:test";
import assert from "node:assert/strict";
import { buildIcs, eventNotes, firstHrefIn, foldLine, listCalendars } from "../../supabase/functions/_shared/caldav.ts";

const ev = { uid: "sonaria-abc", kind: "tentative", summary: "【希望】山田 花子｜レッスン, 体験", starts_at: "2026-12-03T01:00:00Z", ends_at: "2026-12-03T11:00:00Z", request_id: "11111111-2222-3333-4444-555555555555" };

test("iCalendar: CRLF・UTC・エスケープ・【希望】は空き時間扱い", () => {
  const ics = buildIcs(ev, "https://example.com/site", new Date("2026-12-01T00:00:00Z"));
  assert.ok(ics.includes("\r\nDTSTART:20261203T010000Z\r\n"));
  assert.ok(ics.includes("DTEND:20261203T110000Z"));
  assert.ok(ics.includes("SUMMARY:【希望】山田 花子｜レッスン\\, 体験"));
  assert.ok(ics.includes("STATUS:TENTATIVE"));
  assert.ok(ics.includes("TRANSP:TRANSPARENT"));
  assert.ok(!/[^\r]\n/.test(ics), "改行はすべて CRLF");
});

test("メモと URL: 【希望】はその日（日本時間）を選んだ状態の申請、【確定】は予約", () => {
  const n = eventNotes(ev, "https://example.com/site");
  assert.equal(n.url, "https://example.com/site/admin/lessons/detail/?id=11111111-2222-3333-4444-555555555555&day=2026-12-03");
  assert.match(n.description, /この日で確定するか、再調整を依頼/);
  // 【提案中】（管理人が出した日程変更の候補。2026-12-24）: 時間を押さえない・生徒の返事待ち
  const offer = buildIcs({ ...ev, kind: "offer", summary: "【提案中】山田 花子｜日程変更の第1候補" }, "https://e.x");
  assert.match(offer, /STATUS:TENTATIVE/);
  assert.match(offer, /TRANSP:TRANSPARENT/);
  assert.match(eventNotes({ ...ev, kind: "offer" }, "https://e.x").description, /^生徒の返事待ち/);
  assert.ok(!eventNotes({ ...ev, kind: "offer" }, "https://e.x").url.includes("&day="));
  const c = eventNotes({ ...ev, kind: "confirmed" }, "https://e.x");
  assert.ok(!c.url.includes("&day="));
  assert.match(c.description, /実施済みにする/);
});

test("折り返し: 75 オクテットを超えない・UTF-8 の文字の途中で切らない", () => {
  const line = `DESCRIPTION:${"あ".repeat(60)}`;
  const parts = foldLine(line).split("\r\n");
  for (const p of parts) assert.ok(new TextEncoder().encode(p).length <= 75);
  assert.equal(parts.map((p, i) => (i ? p.slice(1) : p)).join(""), line);
});

test("WebDAV の応答: 接頭辞あり・なしの両方から href と表示名を読む", () => {
  assert.equal(firstHrefIn('<multistatus xmlns="DAV:"><response><propstat><prop><current-user-principal><href>/123/principal/</href></current-user-principal></prop></propstat></response></multistatus>', "current-user-principal"), "/123/principal/");
  assert.equal(firstHrefIn('<d:multistatus xmlns:d="DAV:"><d:response><d:propstat><d:prop><cal:calendar-home-set xmlns:cal="urn:ietf:params:xml:ns:caldav"><d:href>https://p01-caldav.icloud.com/123/calendars/</d:href></cal:calendar-home-set></d:prop></d:propstat></d:response></d:multistatus>', "calendar-home-set"), "https://p01-caldav.icloud.com/123/calendars/");
  const xml = `<multistatus xmlns="DAV:"><response><href>/123/calendars/</href><propstat><prop><resourcetype><collection/></resourcetype></prop></propstat></response>
  <response><href>/123/calendars/home/</href><propstat><prop><displayname>自宅</displayname><resourcetype><collection/><calendar xmlns="urn:ietf:params:xml:ns:caldav"/></resourcetype></prop></propstat></response>
  <response><href>/123/calendars/abc/</href><propstat><prop><displayname>STRAURA レッスン</displayname><resourcetype><collection/><C:calendar xmlns:C="urn:ietf:params:xml:ns:caldav"/></resourcetype></prop></propstat></response></multistatus>`;
  assert.deepEqual(listCalendars(xml), [
    { href: "/123/calendars/home/", name: "自宅" },
    { href: "/123/calendars/abc/", name: "STRAURA レッスン" },
  ]);
});
