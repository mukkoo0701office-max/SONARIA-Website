# ぴょこシンセの写し

`frontend/public/play/pyoko-synth/`（公開 URL は `/play/pyoko-synth/`）は、運営者が Claude のページで作っているシンセサイザー「ぴょこシンセ」を写したものです。写しは直接編集しません。

## 新しい版に差し替える

1. 元のページ（運営者の claude.ai の成果物「ぴょこシンセ」）の `index.html` を読み出し、1 つのフォルダに置く。版の番号と更新日時も控える。元のページは書き換えない
2. `python3 -I tools/pyoko-synth/sync.py <そのフォルダ> --version "<版の番号>（<更新日時>）"`
   - Google の書体の配信元に届かない場所では、`npm pack @fontsource/zen-maru-gothic` を展開し、`--fonts <展開した先>/package/files` を付ける（`fonttools` と `brotli` が要る）
3. 差分を見て、プレビューで音・画面・戻るリンクを確かめる。画面が大きく変わったら、バナーの画像（`frontend/public/images/site/invention-pyoko-synth*`）も作り直す（`assets/photos/build_inventions.py`）

## 高さの調整

アプリは画面の高さを使い切る作りなので、「戻る」の帯のぶんだけ高さを詰めています（`head.html`）。波形・つまみの段・鍵盤の高さは、元の CSS と同じ割合を、帯を除いた高さから取り直します。元の数字が変わると `sync.py` が止まるので、`head.html` の数字を元に合わせてください。差し替えたら、スマホの幅（390×760・360×620）とパソコンの幅（1280×800）で、鍵盤が全部見えることを確かめます。

## 貯めた音を音源ファイルで落とす（サイトだけの機能）

元のページには無い部分です（`docs/decisions/0046-pyoko-synth-stock-20270101.md`）。直すときは、写しではなく次の 3 つを直して、`sync.py` をもう一度動かします。

- `bank.js`：鍵盤ごとに音を作り、SoundFont 2・SFZ・WAV・ZIP に組む。音は、元のアプリの `audio()` と `noteOn()` をそのまま使う
- `bank-ui.js`・`bank.css`：「貯めた音」の入口・一覧・落とすボタン・使い方

元のアプリの音の作りが変わると、`sync.py` が止まります。そのときは `bank.js` が使っている部品（`add_bank` の一覧）を見直してください。ファイルの組み立ては `frontend/tests/pyokoBank.test.mjs`、実物のブラウザでの書き出しは `frontend/scripts/screenshots.mjs` が確かめます。音の作りを大きく変えたときは、`measure.mjs` で、実物のブラウザが作った音源と画面の音を比べられます。

音色と設定は、見る人の端末の中（localStorage の `pyoko-synth-v1`）だけに残ります。音声のファイルは持ちません。

「戻る」の帯・アクセス解析・書体の部品は、`tools/pyoko-minimal/` のものを使います。書体は Zen Maru Gothic（SIL Open Font License 1.1）。決定の記録は `docs/decisions/0043-pyoko-synth-20270101.md`。
