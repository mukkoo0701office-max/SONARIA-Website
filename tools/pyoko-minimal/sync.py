#!/usr/bin/env python3
"""ぴょこミニマル（向山有輝の音のお楽しみアプリ）を frontend/public/play/pyoko-minimal/ に写す。

2026-12-30 運営者の指示（docs/decisions/0039）: 管理人のページの「発明品」から、サイトの中で遊べるようにする。
元の置き場は Claude のページで、そちらは書き換えない。写しは直接編集しない。

使い方: python3 -I tools/pyoko-minimal/sync.py <index.html を置いたフォルダ> --version "<版の番号> <更新日時>" [--with-env-audio]

音の作りや画面の動きは変えない。サイトで開くために、次だけを差し替える:
  1. 題・説明・検索よけ（noindex）・アイコン
  2. 書体。Google の配信元から読まず、アプリで使う文字だけの Zen Maru Gothic を同じフォルダに置く
  3. いちばん上に「STRAURA に戻る」の帯（言語は ?from=<言語>）と、そのぶんの高さの調整
  4. STRAURA のアクセス解析（本番のドメインでだけ読み込む。/demo/shift/ と同じ形）
  5. 録音の環境音（env-river.mp3・env-sea.mp3）は、出どころと使ってよい条件が分かるまで入れない。
     アプリに元からある、計算で作った波の音に替わる。分かったら --with-env-audio を付けて写し直す
"""
import argparse
import re
import shutil
import sys
import urllib.parse
import urllib.request
from pathlib import Path

HERE = Path(__file__).resolve().parent
FRONT = HERE.parents[1] / "frontend"
DEST = FRONT / "public/play/pyoko-minimal"
WEIGHTS = (500, 700, 900)
ENV_AUDIO = {"river": "env-river.mp3", "wave": "env-sea.mp3"}
DESCRIPTION = "ボタン1つで曲が生まれる、音のお楽しみアプリ。夜の水辺で5匹のカエルが跳ねて音を鳴らします。登録なし・無料。"


def stop(message):
    sys.exit(f"止めました: {message}")


def swap(text, pattern, repl, name):
    """必ず 1 か所だけ差し替える。元の書き方が変わっていたら、黙って進めずに止まる"""
    text, n = re.subn(pattern, lambda _: repl, text, flags=re.S)
    if n != 1:
        stop(f"{name} が {n} か所あります（1 か所のはず）。元のアプリの書き方が変わったので、sync.py を直してください")
    return text


def fetch(url):
    # 新しいブラウザとして頼むと woff2 が返る
    req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Safari/537.36"})
    with urllib.request.urlopen(req, timeout=60) as res:
        return res.read()


def build_fonts(html):
    code = re.sub(r"/\*.*?\*/", "", html, flags=re.S)
    chars = "".join(sorted({c for c in code if ord(c) > 0x7F} | {chr(c) for c in range(0x20, 0x7F)}))
    for w in WEIGHTS:
        css = fetch(f"https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@{w}&text={urllib.parse.quote(chars, safe='')}").decode()
        urls = re.findall(r"url\((https://fonts\.gstatic\.com/[^)]+)\) format\('woff2'\)", css)
        if len(urls) != 1:
            stop(f"太さ {w} の書体が 1 つにまとまって返りませんでした（{len(urls)} 個）")
        data = fetch(urls[0])
        if data[:4] != b"wOF2":
            stop(f"太さ {w} の書体が woff2 ではありません")
        (DEST / f"zen-maru-gothic-{w}.woff2").write_bytes(data)


def ga_script():
    """測定 ID と同意モードの地域は、サイト本体のファイルから読む（値を二重に持たない）"""
    gid = re.search(r'ga4MeasurementId: *"(G-[A-Z0-9]+)"', (FRONT / "src/data/analytics.ts").read_text("utf-8"))
    regions = re.search(r"^const consentRegions = (\[.*\]);$", (FRONT / "src/components/analytics/GoogleAnalytics.tsx").read_text("utf-8"), re.M)
    if not gid or not regions:
        stop("アクセス解析の測定 ID か地域の一覧が読めません")
    return (HERE / "straura-ga.template.js").read_text("utf-8").replace("__GA_ID__", gid[1]).replace("__REGIONS__", regions[1].replace(" ", ""))


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src", type=Path)
    ap.add_argument("--version", required=True, help="写した版（元のページの版の番号と更新日時）")
    ap.add_argument("--with-env-audio", action="store_true", help="録音の環境音も写す（使ってよいと分かったときだけ）")
    a = ap.parse_args()

    html = (a.src / "index.html").read_text("utf-8")
    if "--" in a.version or ">" in a.version:
        stop("--version に -- と > は使えません")

    faces = "".join(
        f'@font-face{{font-family:"Zen Maru Gothic";font-weight:{w};font-display:swap;src:url("zen-maru-gothic-{w}.woff2") format("woff2")}}\n' for w in WEIGHTS
    )
    head = (HERE / "head.html").read_text("utf-8").replace("__VERSION__", a.version).replace("__DESCRIPTION__", DESCRIPTION).replace("/*__FACES__*/\n", faces)
    html = swap(html, r"<title>[^<]*</title>\n", "<title>ぴょこミニマル | STRAURA</title>\n", "題")
    html = swap(html, r'<meta name="claude:search"[^>]*>\n', "", "Claude 用の説明")
    html = swap(html, r'<link rel="preconnect" href="https://fonts\.googleapis\.com">\n<link rel="preconnect" href="https://fonts\.gstatic\.com" crossorigin>\n<link href="https://fonts\.googleapis\.com/[^>]*>\n', "", "書体の読み込み")
    html = swap(html, r"</head>\n", head + "</head>\n", "</head>")
    html = swap(html, r"<body>\n", "<body>\n" + (HERE / "bar.html").read_text("utf-8"), "<body>")
    # 高さの調整が効く相手がいるか（いなければ画面が崩れる）
    for need in ('<div class="wrap">', '<div class="tray">', "html,body{height:100%", ".wrap{height:100%"):
        if need not in html:
            stop(f"{need} が見つかりません。head.html の高さの調整を見直してください")
    html = html.replace("向山さんの", "作者の")  # 作り方のメモの呼び方だけ

    DEST.mkdir(parents=True, exist_ok=True)
    for f in DEST.iterdir():
        f.unlink()  # 写し先のファイルだけ
    build_fonts(html)
    for kind, name in ENV_AUDIO.items():
        if a.with_env_audio:
            shutil.copyfile(a.src / name, DEST / name)
        else:
            html = swap(html, rf"{kind}:\{{f:'{re.escape(name)}',", f"{kind}:{{bad:true,f:'{name}',", f"環境音 {name}")
    if re.search(r"""(?:src|href)=["']https?://|url\(["']?https?://""", html):
        stop("外のサイトから読み込む物が残っています")
    (DEST / "index.html").write_text(html, "utf-8")
    (DEST / "straura-ga.js").write_text(ga_script(), "utf-8")
    shutil.copyfile(HERE / "OFL-ZenMaruGothic.txt", DEST / "OFL-ZenMaruGothic.txt")
    print(f"写しました（{a.version}）→ {DEST}")
    for f in sorted(DEST.iterdir()):
        print(f"  {f.name} {f.stat().st_size:,} B")


main()
