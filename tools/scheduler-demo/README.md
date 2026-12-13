# シフト管理の体験版の写し

`frontend/public/demo/shift/`（公開 URL は `/demo/shift/`）は、別のリポジトリ sonaria-scheduler の体験版（`index.html`・`css/`・`js/`）を写したもので、直接編集しません。体験版を直したら、sonaria-scheduler の main を最新にしてから `sh tools/scheduler-demo/sync.sh <sonaria-scheduler の clone の場所>` を実行し、写し先の差分をコミットします。スクリプトは写し先のファイルを消してから写し直し、`index.html` に検索よけ（noindex）・STRAURA の GA4（`frontend/src/data/analytics.ts` の測定 ID。本番のドメインでだけ読み込む）・業務DX のページへ戻るリンクと相談のリンクを差し込みます（決定の記録は `docs/decisions/0017-scheduler-demo-on-site-20261213.md`）。
