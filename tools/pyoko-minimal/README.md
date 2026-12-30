# ぴょこミニマルの写し

`frontend/public/play/pyoko-minimal/`（公開 URL は `/play/pyoko-minimal/`）は、運営者が Claude のページで作っている「ぴょこミニマル」を写したものです。写しは直接編集しません。

## 新しい版に差し替える

1. 元のページ（場所は、非公開の司令塔 claude-hub の `knowledge/release-log.md` に控えてある）の `index.html` を読み出し、1 つのフォルダに置く。版の番号と更新日時も控える。元のページは書き換えない
2. `python3 -I tools/pyoko-minimal/sync.py <そのフォルダ> --version "<版の番号>（<更新日時>）"`
3. 差分を見て、プレビューで音・画面・戻るリンクを確かめる。画面が大きく変わったら、バナーの画像（`frontend/public/images/site/invention-pyoko-*`）も撮り直す

元の書き方が変わって差し込む場所が見つからないときは、スクリプトが理由を出して止まります。

## 録音の環境音

元のアプリには、せせらぎと波の録音（`env-river.mp3`・`env-sea.mp3`）があります。出どころと使ってよい条件が分からないため、写しには入れていません（アプリに元からある、計算で作った波の音が鳴ります）。使ってよいと分かったら、2 つの mp3 を同じフォルダに置き、`--with-env-audio` を付けて写し直します。

書体は Zen Maru Gothic（SIL Open Font License 1.1）。使う文字だけにして、使用条件の文と一緒に置いています。決定の記録は `docs/decisions/0039-curator-inventions-20261230.md`。
