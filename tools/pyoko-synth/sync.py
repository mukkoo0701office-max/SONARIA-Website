#!/usr/bin/env python3
"""ぴょこシンセ（向山有輝のシンセサイザー）を frontend/public/play/pyoko-synth/ に写す。

2027-01-01 運営者の指示（docs/decisions/0043）: 管理人のページの「発明品」に載せ、サイトの中で使えるようにする。
元の置き場は Claude のページで、そちらは書き換えない。写しは直接編集しない。

使い方: python3 -I tools/pyoko-synth/sync.py <index.html を置いたフォルダ> --version "<版の番号>（<更新日時>）" [--fonts <書体のフォルダ>]

差し替えるもの・差し込むものは、ぴょこミニマルの写し（tools/pyoko-minimal/sync.py）と同じ。音の作りは変えない。
サイトだけの機能として、貯めた音を音源ファイルで落とす画面を足す（bank.css・bank.js・bank-ui.js。docs/decisions/0046）。元のページには無い。
アプリは画面の高さを使い切る作りなので、「戻る」の帯のぶんだけ高さを詰める（head.html）。
--fonts は、Google の配信元に届かない場所で使う。npm の @fontsource/zen-maru-gothic の files フォルダを渡すと、そこから使う字だけを取り出す
（fonttools と brotli が要る）
"""
import argparse
import importlib.util
import re
import shutil
from pathlib import Path

HERE = Path(__file__).resolve().parent
spec = importlib.util.spec_from_file_location("pyoko_sync", HERE.parent / "pyoko-minimal/sync.py")
base = importlib.util.module_from_spec(spec)
spec.loader.exec_module(base)
DEST = base.FRONT / "public/play/pyoko-synth"
DESCRIPTION = "音を重ねて音色を作る、ブラウザで鳴らせるシンセサイザー。1押しで新しい音が生まれ、つまみで好きに直せます。登録なし・無料。"


def local_fonts(html, dest, files):
    """分割して配られている書体から、使う字だけを集めて、太さごとに 1 つのファイルにする"""
    import tempfile

    from fontTools import merge, subset
    from fontTools.ttLib import TTFont

    code = re.sub(r"/\*.*?\*/", "", html, flags=re.S)
    need = {ord(c) for c in code if ord(c) > 0x7F} | set(range(0x20, 0x7F))
    for w in base.WEIGHTS:
        left, parts = set(need), []
        with tempfile.TemporaryDirectory() as tmp:
            for f in sorted(files.glob(f"zen-maru-gothic-*-{w}-normal*.woff2")):
                font = TTFont(f)
                hit = left & set(font.getBestCmap())
                if not hit:
                    continue
                opt = subset.Options(layout_features=[], notdef_outline=True)
                sub = subset.Subsetter(opt)
                sub.populate(unicodes=hit)
                sub.subset(font)
                font.flavor = None
                out = Path(tmp) / f"{len(parts)}.ttf"
                font.save(out)
                parts.append(str(out))
                left -= hit
            merged = merge.Merger().merge(parts)
        merged.flavor = "woff2"
        merged.save(dest / f"zen-maru-gothic-{w}.woff2")
        print(f"  太さ {w}: 書体に無い字 {''.join(sorted(map(chr, left))) or 'なし'}")


def add_bank(html):
    """貯めた音を音源ファイルで落とす機能を足す。元の書き方が変わっていたら止まる"""
    for old, new, name in (
        # 書き出しのとき、画面の音と同じ audio() を、録音用の場所で動かす
        ("C=new(window.AudioContext||webkitAudioContext)({latencyHint:'interactive'});", "C=BANK_CTX||new(window.AudioContext||webkitAudioContext)({latencyHint:'interactive'});", "音の出口を作る所"),
        ('<button id="fav" aria-label="この音を残す">残す</button>', '<button id="fav" aria-label="この音を貯める">貯める</button>', "「残す」のボタン"),
        ("<h3>じぶんの音色</h3>", "<h3>貯めた音</h3>", "音色の一覧の見出し"),
        ("<h3>いまの音色をしまう</h3>", "<h3>名前をつけて貯める（同じ名前は上書き）</h3>", "「しまう」の見出し"),
        ('<button id="sv">しまう</button>', '<button id="sv">貯める</button>', "「しまう」のボタン"),
        ("<h3>しまった音色をけす</h3>", "<h3>貯めた音をけす</h3>", "「けす」の見出し"),
        ("音律の切り替え・録音と WAV の書き出し・共有リンク", "音律の切り替え・演奏の録音・共有リンク", "まだ入っていないものの一覧"),
    ):
        html = base.swap(html, re.escape(old), new, name)
    # bank.js が、元のアプリの部品をこの名前と形で使っている。変わっていたら、書き出した音が画面の音と違ってしまう
    for need in (
        "function audio(){if(C){", "function noteOn(note,vel=1){audio();const t=C.currentTime+.003;", "let C=null,G={},voices=[],pwCache=new Map(),noiseBuf=null;", "let rvSize=0;",
        "G.pre.connect(G.lim);", "G.dlW.connect(G.lim);", "G.rvW.connect(G.lim);", "G.chL.frequency.value=.7;", "if(rvSize!==f.rv.size)", "G.lfo.frequency.setTargetAtTime(L.rate,t,.03);",
        "o.frequency.value=f;o.detune.value=s.fine+(n>1?s.det*(k/(n-1)*2-1):0);", "env.gain.setTargetAtTime(e.s,t+e.a,e.d/3);", "p.env.gain.setTargetAtTime(0,t,e.r/4)", "b.loop=true;",
        "const slot=", "const OFF=", "const fxD=", "const lfoD=", "const lfoAmt=", "const heard=", "function modTo(i)", "const hz=", "function setPatch(p,keepKeys)", "function openSheet(html,title)", "let back=null;",
    ):
        if need not in html:
            base.stop(f"{need} が見つかりません。元のアプリの音の作りが変わったので、bank.js を見直してください")
    part = lambda f: (HERE / f).read_text("utf-8")
    add = "<!-- STRAURA: ここから tools/pyoko-synth/ の bank.css・bank.js・bank-ui.js -->\n<style>\n" + part("bank.css") + "</style>\n<script>\n" + part("bank.js") + "</script>\n<script>\n" + part("bank-ui.js") + "</script>\n<!-- STRAURA: ここまで -->\n"
    return base.swap(html, r"</body>\n", add + "</body>\n", "</body>")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("src", type=Path)
    ap.add_argument("--version", required=True, help="写した版（元のページの版の番号と更新日時）")
    ap.add_argument("--fonts", type=Path)
    a = ap.parse_args()
    if "--" in a.version or ">" in a.version:
        base.stop("--version に -- と > は使えません")

    html = (a.src / "index.html").read_text("utf-8")
    faces = "".join(
        f'@font-face{{font-family:"Zen Maru Gothic";font-weight:{w};font-display:swap;src:url("zen-maru-gothic-{w}.woff2") format("woff2")}}\n' for w in base.WEIGHTS
    )
    head = (HERE / "head.html").read_text("utf-8").replace("__VERSION__", a.version).replace("__DESCRIPTION__", DESCRIPTION).replace("/*__FACES__*/\n", faces)
    html = base.swap(html, r"<title>[^<]*</title>\n", "<title>ぴょこシンセ | STRAURA</title>\n", "題")
    html = base.swap(html, r'<meta name="claude:search"[^>]*>\n', "", "Claude 用の説明")
    html = base.swap(html, r'<link rel="preconnect" href="https://fonts\.googleapis\.com">\n<link rel="preconnect" href="https://fonts\.gstatic\.com" crossorigin>\n<link href="https://fonts\.googleapis\.com/[^>]*>\n', "", "書体の読み込み")
    html = base.swap(html, r"</head>\n", head + "</head>\n", "</head>")
    html = base.swap(html, r"<body>\n", "<body>\n" + (base.HERE / "bar.html").read_text("utf-8"), "<body>")
    html = add_bank(html)
    # 高さの調整が効く相手がいるか（いなければ画面が崩れる）
    for need in (
        '<div class="app">',
        "html,body{margin:0;height:100%}",
        ".app{height:100dvh;",
        '<div id="keys"',
        "--line:",
        "--mut:",
        "--amb:",
        # head.html が、帯を除いた高さから取り直している数字。元の数字が変わったら head.html も合わせる
        "#scope{display:block;width:100%;height:clamp(34px,6dvh,64px);",
        "height:clamp(196px,31dvh,280px);",
        "#keys{position:relative;height:clamp(78px,14dvh,124px);",
        "#scope{height:clamp(50px,8dvh,84px)}.pages{height:clamp(220px,30dvh,340px)}",
        "#keys{height:clamp(110px,17dvh,160px)}",
        "@media(max-height:680px) and (max-width:859px)",
    ):
        if need not in html:
            base.stop(f"{need} が見つかりません。head.html の高さの調整を見直してください")
    # 設定と音色は、この鍵で見る人の端末の中だけに残る。鍵が変わったら、決定の記録と README の説明も直す
    if "const KEY='pyoko-synth-v1';" not in html:
        base.stop("保存の鍵（pyoko-synth-v1）が見つかりません")
    if re.search(r"""(?:src|href)=["']https?://|url\(["']?https?://""", html):
        base.stop("外のサイトから読み込む物が残っています")

    DEST.mkdir(parents=True, exist_ok=True)
    for f in DEST.iterdir():
        f.unlink()  # 写し先のファイルだけ
    if a.fonts:
        local_fonts(html, DEST, a.fonts)
    else:
        base.build_fonts(html, DEST)
    (DEST / "index.html").write_text(html, "utf-8")
    (DEST / "straura-ga.js").write_text(base.ga_script(), "utf-8")
    shutil.copyfile(base.HERE / "OFL-ZenMaruGothic.txt", DEST / "OFL-ZenMaruGothic.txt")
    print(f"写しました（{a.version}）→ {DEST}")
    for f in sorted(DEST.iterdir()):
        print(f"  {f.name} {f.stat().st_size:,} B")


main()
