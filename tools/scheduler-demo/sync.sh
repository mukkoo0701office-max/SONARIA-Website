#!/bin/sh
# シフト管理（スケジューラー）の体験版を、sonaria-scheduler から frontend/public/demo/shift/ に写す。
# 2026-12-13 運営者の決定（docs/decisions/0017）: 体験版を straura.jp の中に置き、業務DX のページから入れる。売る導線は作らない。
#
# 使い方: sh tools/scheduler-demo/sync.sh <sonaria-scheduler の clone の場所>
#
# - 写すのは index.html・css/・js/ だけ（tests・docs・supabase は写さない）
# - 写す前に、写し先のファイルを find -delete で消す（写し先のフォルダの中だけ。rm -rf は使わない）
# - 写した index.html に、次の 3 つを差し込む（体験版本体の js は書き換えない）
#     1. <meta name="robots" content="noindex">（元から入っていれば足さない）
#     2. STRAURA の GA4（frontend/src/data/analytics.ts の測定 ID。同意モードは components/analytics/GoogleAnalytics.tsx と同じ）
#     3. 画面の一番下の「業務DX のページへ戻る」「相談する」のリンク（体験版の言語切り替えに合わせて日英を切り替える）
set -eu

if [ "$#" -ne 1 ]; then
  echo "使い方: sh tools/scheduler-demo/sync.sh <sonaria-scheduler の clone の場所>" >&2
  exit 2
fi

SRC=$(cd "$1" && pwd)
ROOT=$(cd "$(dirname "$0")/../.." && pwd)
DEST="$ROOT/frontend/public/demo/shift"
ANALYTICS="$ROOT/frontend/src/data/analytics.ts"
GA_COMPONENT="$ROOT/frontend/src/components/analytics/GoogleAnalytics.tsx"

for f in "$SRC/index.html" "$SRC/css" "$SRC/js"; do
  if [ ! -e "$f" ]; then
    echo "見つかりません: $f（sonaria-scheduler の clone を指定してください）" >&2
    exit 1
  fi
done

# GA4 の測定 ID と、同意モードで Cookie を使わない地域の一覧を、サイト本体のファイルから読む（値をここに二重に持たない）
GA_ID=$(sed -n 's/.*ga4MeasurementId: *"\(G-[A-Z0-9]*\)".*/\1/p' "$ANALYTICS" | head -n 1)
REGIONS=$(sed -n 's/^const consentRegions = \(\[.*\]\);$/\1/p' "$GA_COMPONENT" | tr -d ' ')
if [ -z "$GA_ID" ] || [ -z "$REGIONS" ]; then
  echo "GA4 の測定 ID か同意モードの地域が読めません（$ANALYTICS・$GA_COMPONENT の書き方が変わった？）" >&2
  exit 1
fi

# 写し元の版（あれば）。index.html のコメントに残す
REV=$(git -C "$SRC" rev-parse --short HEAD 2>/dev/null || echo "unknown")

# 写し先を空にする（ファイルを消してから、空になったフォルダを消す。写し先の外には触れない）
mkdir -p "$DEST"
find "$DEST" -mindepth 1 -type f -delete
find "$DEST" -mindepth 1 -type d -empty -delete

cp "$SRC/index.html" "$DEST/index.html"
cp -R "$SRC/css" "$DEST/css"
cp -R "$SRC/js" "$DEST/js"
# 隠しファイル（.DS_Store など）は公開しない
find "$DEST" -name '.*' -type f -delete

TMP=$(mktemp -d)
HEAD_BLOCK="$TMP/head.html"
BODY_BLOCK="$TMP/body.html"

{
  echo "  <!-- STRAURA: ここから tools/scheduler-demo/sync.sh が差し込む（写し元 sonaria-scheduler $REV。直接編集しない） -->"
  if ! grep -q '<meta name="robots" content="noindex' "$DEST/index.html"; then
    echo '  <meta name="robots" content="noindex">'
  fi
  # GA4 は別ファイル straura-ga.js に置く（CI の「確認用のビルドの HTML に測定 ID が無いこと」の検査に合わせる。読み込むのは本番のドメインだけ）
  cat > "$DEST/straura-ga.js" <<EOF
// GA4（サイト本体の components/analytics/GoogleAnalytics.tsx と同じ同意モード）。
// サイト本体は本番ビルドだけで計測するので、ここも本番のドメイン（straura.jp）でだけ読み込む。確認用ドメイン・手元のファイルでは計測しない
(function () {
  if (!/^(www\\.)?straura\\.jp\$/.test(location.hostname)) return;
  var id = '$GA_ID';
  var s = document.createElement('script');
  s.async = true;
  s.src = 'https://www.googletagmanager.com/gtag/js?id=' + id;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); }
  window.gtag = gtag;
  gtag('consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied', wait_for_update: 500, region: $REGIONS });
  gtag('consent', 'default', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
  gtag('js', new Date());
  gtag('config', id);
})();
EOF
  echo '  <script src="straura-ga.js"></script>'
  cat <<EOF
  <style>
    /* 業務DX のページへ戻るリンク。色・角丸は体験版の css/app.css の変数と .btn を使う */
    .straura-back { max-width: 1100px; margin: 0 auto; padding: 16px 16px 48px; border-top: 1px solid var(--line); }
    .straura-back ul { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px 12px; }
    .straura-back .btn { text-decoration: none; }
  </style>
  <!-- STRAURA: ここまで -->
EOF
} > "$HEAD_BLOCK"

cat > "$BODY_BLOCK" <<'EOF'
  <!-- STRAURA: ここから tools/scheduler-demo/sync.sh が差し込む（直接編集しない） -->
  <footer class="straura-back" data-straura-back>
    <ul>
      <li><a class="btn" data-straura-link="back" href="../../ja/business/dx/">STRAURA の業務DX のページへ戻る</a></li>
      <li><a class="btn" data-straura-link="consult" href="../../ja/business/dx/#business-consult">相談する</a></li>
    </ul>
  </footer>
  <script>
    // 体験版の言語（js/app.js が html の lang を書き換える）に合わせて、戻るリンクの文言と行き先を日英で切り替える。
    // 行き先は相対パス（GitHub Pages の確認用の /SONARIA-Website の下でも動くように）
    (function () {
      var copy = {
        ja: { back: 'STRAURA の業務DX のページへ戻る', consult: '相談する', path: '../../ja/business/dx/' },
        en: { back: 'Back to STRAURA Business automation', consult: 'Get in touch', path: '../../en/business/dx/' }
      };
      function apply() {
        var c = document.documentElement.lang === 'en' ? copy.en : copy.ja;
        var back = document.querySelector('[data-straura-link="back"]');
        var consult = document.querySelector('[data-straura-link="consult"]');
        if (!back || !consult) return;
        back.textContent = c.back;
        back.setAttribute('href', c.path);
        consult.textContent = c.consult;
        consult.setAttribute('href', c.path + '#business-consult');
      }
      apply();
      if (window.MutationObserver) new MutationObserver(apply).observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });
    })();
  </script>
  <!-- STRAURA: ここまで -->
EOF

# </head> の直前と </body> の直前に差し込む
awk -v head="$HEAD_BLOCK" -v body="$BODY_BLOCK" '
  /<\/head>/ && !h { while ((getline line < head) > 0) print line; h = 1 }
  /<\/body>/ && !b { while ((getline line < body) > 0) print line; b = 1 }
  { print }
  END { if (!h || !b) { print "index.html に </head> か </body> がありません" > "/dev/stderr"; exit 1 } }
' "$DEST/index.html" > "$TMP/index.html"
mv "$TMP/index.html" "$DEST/index.html"
rm -f "$HEAD_BLOCK" "$BODY_BLOCK"
rmdir "$TMP"

echo "写しました: $SRC（$REV）→ $DEST"
