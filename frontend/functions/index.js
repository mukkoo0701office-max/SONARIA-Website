// Cloudflare Pages Functions: トップページ（/）だけを言語別ページへ振り分ける（2026-12-08）。
// ほかの URL には動かない（このファイルは / にだけ当たる）ので、静的ファイルの配信は無料のまま。
// さくら用 .htaccess と同じ順: 1. 本人が選んだ言語（Cookie）→ 2. ブラウザの第一言語 → 3. 英語
import { pickLocale } from "../scripts/cloudflare.mjs";
import { locales, LOCALE_COOKIE } from "../src/lib/i18n.ts";

export function onRequest({ request }) {
  const lang = pickLocale(request.headers.get("Cookie"), request.headers.get("Accept-Language"), locales, { cookie: LOCALE_COOKIE });
  const url = new URL(request.url);
  url.pathname = `/${lang}/`;
  return new Response(null, {
    status: 302,
    headers: { Location: url.toString(), Vary: "Accept-Language, Cookie", "Cache-Control": "private, no-store" },
  });
}
