# ぴょこメトロの写し

`frontend/public/play/pyoko-metro/`（公開 URL は `/play/pyoko-metro/`）は、運営者が Claude のページで作っている裏拍メトロノーム「ぴょこメトロ」を写したものです。写しは直接編集しません。

## 新しい版に差し替える

1. 元のページ（運営者の claude.ai の成果物「ぴょこメトロ」）の `index.html` を読み出し、1 つのフォルダに置く。版の番号と更新日時も控える。元のページは書き換えない
2. `python3 -I tools/pyoko-metro/sync.py <そのフォルダ> --version "<版の番号>（<更新日時>）"`
   - Google の書体の配信元に届かない場所では、`npm pack @fontsource/zen-maru-gothic` を展開し、`--fonts <展開した先>/package/files` を付ける（`fonttools` と `brotli` が要る）
3. 差分を見て、プレビューで音・画面・戻るリンクを確かめる。画面が大きく変わったら、バナーの画像（`frontend/public/images/site/invention-pyoko-metro*`）も作り直す（`assets/photos/build_inventions.py`）

「戻る」の帯・アクセス解析・書体の部品は、`tools/pyoko-minimal/` のものを使います。書体は Zen Maru Gothic（SIL Open Font License 1.1）。決定の記録は `docs/decisions/0040-pyoko-metro-20261231.md`。
