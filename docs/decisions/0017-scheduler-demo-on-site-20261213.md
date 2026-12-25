# 0017: シフト管理の体験版を straura.jp の中に置き、業務DX のページから入れる

- 日付: 2026-12-13
- 状態: **決定**（運営者の YES 2026-12-13。claude-hub の司令塔経由）
- 関連: [0013](./0013-web-service-redesign-20261210.md)、`frontend/src/data/business.ts` の不変ルール、`tools/scheduler-demo/README.md`

## 決定
- 別のリポジトリ sonaria-scheduler の体験版（`index.html`・`css/`・`js/`）を `frontend/public/demo/shift/` に写し、`https://straura.jp/demo/shift/` で公開する。tests・docs・supabase は写さない
- 写すのは `tools/scheduler-demo/sync.sh` だけで行い、写した中身は直接編集しない。体験版を直すときは sonaria-scheduler で直してから写し直す
- 写した `index.html` には、スクリプトが次を差し込む
  - 検索よけ（`<meta name="robots" content="noindex">`）
  - STRAURA の GA4（測定 ID は `data/analytics.ts`、同意モードは `components/analytics/GoogleAnalytics.tsx` と同じ）。サイト本体が本番ビルドだけで計測するのに合わせ、本番のドメイン（straura.jp）でだけ読み込む
  - 画面の一番下に「STRAURA の業務DX のページへ戻る」（`/ja/business/dx/`）と「相談する」（`/ja/business/dx/#business-consult`）のリンク。体験版の言語が英語なら `/en/` の同じ場所を指す
- 業務DX のページ（`/business/dx/`）の「シフト希望管理」にだけ、「体験版を開く」（英語 Try the demo）のボタンと一言の説明を出す
- **売る導線は作らない。** 商品の状態は「開発中」のまま、`isPurchasable` は false のまま。申し込み・購入・決済のリンクは体験版にも業務DX のページにも置かない

## あわせて直したこと
- シフト希望管理の説明の「確定したシフトは、スタッフが Web で確認できるようにする予定です」は、体験版でもう確認できるため「確認できます」に直した（英語も同じ）

## 関係するもの
- `frontend/tests/schedulerDemo.test.mjs`（noindex・GA4・戻るリンク・ボタンが出る商品を固定する）
- 体験版のデータは、使う人のブラウザ（localStorage）の中だけに保存される。保存キーは `sonaria-scheduler:` で始まり、サイト本体のキーとぶつからない

## 追記（2026-12-26 運営者の指示）
- 店舗は 北口店・南口店・東口店・西口店・中央口店 の5つにする。アルバイトの所属もこの5店舗にそろえる
- 店長（GM）が仮シフトを組んだあとの画面は、「何%埋まっていないか」と「何時間ぶん埋まっていないか」の2つだけを大きく出す
- 体験版の配色は STRAURA のサイトに合わせない（白と生成りの地に、れんが色のボタン）。`docs/decisions/0026` の「白と深い青」の対象外
- 直した元は sonaria-scheduler。写し方は今までどおり `tools/scheduler-demo/sync.sh`
- 自動の撮影（Visual check）に、体験版を店長の流れで操作して撮る `frontend/scripts/shift-demo-screenshots.mjs` を足した
- 店長の最初の画面に、店舗ごとの直近の空き（今日・3日・7日）と残りの仕事を出す。上のメニューの「シフト」を押すと店舗の一覧が開く
- 日のシフトの目盛りは1時間ごと。希望を集める単位は店長の「個人設定」で変える
- AM（エリアマネージャー）はいったん外し、ヘルプの募集・再募集は店長の判断だけで進める。クルーのキッチン・ホールの役割も外す
