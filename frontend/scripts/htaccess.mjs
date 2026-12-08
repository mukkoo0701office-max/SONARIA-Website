// さくら（Apache）用の .htaccess を、言語の登録表（src/lib/i18n.ts）の「公開中の言語」から作る。
// トップページ（/）だけを言語別ページへ振り分ける: 1. 本人が選んだ言語（Cookie）→ 2. ブラウザの第一言語 → 3. 英語。
// 言語の付いた URL（/ja/... など）は振り分けない（明示された URL の言語を優先し、検索エンジンの巡回を妨げない）
export function buildHtaccess(published, { cookie = "sonaria_lang", fallback = "en" } = {}) {
  const lines = [
    "# STRAURA: さくらのレンタルサーバ（Apache）用",
    "# このファイルはビルド時に自動生成（frontend/scripts/htaccess.mjs）。直接編集しない",
    "# docs/decisions/0001-phase1-static-site.md / docs/i18n/I18N_FOUNDATION.md",
    "",
    "DirectoryIndex index.html",
    "ErrorDocument 404 /404.html",
    "",
    "<IfModule mod_rewrite.c>",
    "  RewriteEngine On",
    "",
    "  # 0. 旧「管理人について」（/xx/profile/）は「STRAURAについて」に統合した（2026-12-05 運営者の指示）。恒久的な転送",
    "  RewriteRule ^([a-z]{2})/profile/?$ /$1/about/#curator [R=301,L,NE]",
    "",
    "  # 1. 本人が選んだ言語（Cookie）を最優先",
  ];
  for (const l of published) {
    lines.push(`  RewriteCond %{HTTP_COOKIE} (^|;\\s*)${cookie}=${l}(;|$)`, `  RewriteRule ^$ /${l}/ [R=302,L]`);
  }
  lines.push("", "  # 2. ブラウザの第一言語が公開中の言語ならその言語へ");
  for (const l of published) {
    if (l === fallback) continue;
    lines.push(`  RewriteCond %{HTTP:Accept-Language} ^${l} [NC]`, `  RewriteRule ^$ /${l}/ [R=302,L]`);
  }
  lines.push("", `  # 3. それ以外は ${fallback}`, `  RewriteRule ^$ /${fallback}/ [R=302,L]`, "</IfModule>", "");
  lines.push(
    "<IfModule mod_headers.c>",
    "  # 振り分け結果が Cookie と言語設定で変わることをキャッシュに伝える",
    "  <If \"%{REQUEST_URI} == '/'\">",
    '    Header append Vary "Accept-Language, Cookie"',
    "  </If>",
    "",
    "  # 基本的な防御（2026-12-08）。画面の動きは変えない",
    "  # - ファイルの種類の推測をさせない（偽装したファイルをスクリプトとして実行させない）",
    '  Header always set X-Content-Type-Options "nosniff"',
    "  # - ほかのサイトの枠（iframe）の中に表示させない（クリックをだます攻撃を防ぐ）",
    '  Header always set X-Frame-Options "SAMEORIGIN"',
    "  # - 外部サイトへ移るとき、閲覧していたページの URL（検索条件など）を渡しすぎない",
    '  Header always set Referrer-Policy "strict-origin-when-cross-origin"',
    "  # - 使わない端末の機能（カメラ・マイク・位置情報）をページから使えないようにする",
    '  Header always set Permissions-Policy "camera=(), microphone=(), geolocation=()"',
    "  # - 一度 HTTPS で来たブラウザには、以後 HTTPS だけで接続させる（HTTP で届いた応答ではブラウザが無視する）",
    '  Header always set Strict-Transport-Security "max-age=31536000"',
    "",
    "  # 表示速度: ファイル名に版が入る Next.js の静的ファイルは 1 年キャッシュする（中身が変わると名前が変わる）",
    "  <If \"%{REQUEST_URI} =~ m#^/_next/static/#\">",
    '    Header set Cache-Control "public, max-age=31536000, immutable"',
    "  </If>",
    "</IfModule>",
    "",
  );
  return lines.join("\n");
}
