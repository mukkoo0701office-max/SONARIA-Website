// Cloudflare Pages 用の設定（2026-12-08 運営者の決定: さくらをやめて Cloudflare で配信する。docs/decisions/0008）。
// さくら用の .htaccess（scripts/htaccess.mjs）と同じ働きを、Cloudflare の書き方で作る。
// - _headers: 防御のヘッダー・キャッシュ・確認用ドメイン（*.pages.dev）を検索に載せない
// - _redirects: 旧 URL からの恒久的な転送
// - トップページ（/）の言語の振り分けは functions/index.js（pickLocale を使う）

/** トップページの振り分け先: 1. 本人が選んだ言語（Cookie）→ 2. ブラウザの第一言語 → 3. fallback */
export function pickLocale(cookieHeader, acceptLanguage, published, { cookie = "sonaria_lang", fallback = "en" } = {}) {
  const m = new RegExp(`(?:^|;\\s*)${cookie}=([a-z]{2})(?:;|$)`).exec(cookieHeader || "");
  if (m && published.includes(m[1])) return m[1];
  // .htaccess と同じく「第一言語」だけを見る（例: "de-DE,de;q=0.9,en;q=0.8" → de）
  const first = (acceptLanguage || "").trim().slice(0, 2).toLowerCase();
  if (published.includes(first)) return first;
  return fallback;
}

export function buildHeaders() {
  return [
    "# STRAURA: Cloudflare Pages 用（frontend/scripts/cloudflare.mjs で自動生成。直接編集しない）",
    "/*",
    "  X-Content-Type-Options: nosniff",
    "  X-Frame-Options: SAMEORIGIN",
    "  Referrer-Policy: strict-origin-when-cross-origin",
    "  Permissions-Policy: camera=(), microphone=(), geolocation=()",
    "  Strict-Transport-Security: max-age=31536000",
    "",
    "# ファイル名に版が入る Next.js の静的ファイルは 1 年キャッシュする（中身が変わると名前が変わる）",
    "/_next/static/*",
    "  Cache-Control: public, max-age=31536000, immutable",
    "",
    "# 旧サイト（Jimdo）に貼る移行ウィジェット。ファイル名は固定なので、文言を直したら 1 時間以内に旧サイトへ反映されるよう短めにする",
    "/widgets/*",
    "  Cache-Control: public, max-age=3600",
    "",
    "# 対象別の見本サイト（架空の内容）は検索に載せない（各ページの noindex に加えて、写真などのファイルにも付ける）",
    "/sample-site/*",
    "  X-Robots-Tag: noindex",
    "",
    "# 確認用のドメイン（*.pages.dev）は、独自ドメインで公開した後も検索に載せない（重複ページを作らない）",
    "https://:project.pages.dev/*",
    "  X-Robots-Tag: noindex",
    "",
  ].join("\n");
}

export function buildRedirects(published) {
  const lines = [
    "# STRAURA: Cloudflare Pages 用（frontend/scripts/cloudflare.mjs で自動生成。直接編集しない）",
    "# 旧「管理人について」（/xx/profile/）は「STRAURAについて」に統合した（2026-12-05 運営者の指示）",
  ];
  for (const l of published) lines.push(`/${l}/profile/ /${l}/about/#curator 301`, `/${l}/profile /${l}/about/#curator 301`);
  // ホームページ制作の整理（2026-12-10）: 旧「デザインの比較」は個人向けの #designs、旧「制作の相談」は企業・事業者向けの #estimate に統合した（日本語・英語だけ）
  lines.push("# 旧ホームページ制作のページ（2026-12-10 に個人向け・企業・事業者向けへ統合）");
  for (const l of ["ja", "en"].filter((x) => published.includes(x))) {
    lines.push(
      `/${l}/business/web/templates/ /${l}/business/web/personal/#designs 301`,
      `/${l}/business/web/templates /${l}/business/web/personal/#designs 301`,
      `/${l}/business/web/consult/ /${l}/business/web/company/#estimate 301`,
      `/${l}/business/web/consult /${l}/business/web/company/#estimate 301`,
    );
  }
  return lines.join("\n") + "\n";
}
