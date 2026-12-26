# IMSLP候補調査・帰属監査 — 2026-12-01 20:18 JST

## 調査範囲と判断
前回 K.30/K.31 に続き K.55–K.58 を確認。**4作品ともIMSLPに「もはやモーツァルト作と考えられない／真の作曲者不明」と明記**されている。したがって「モーツァルト作品の未収録候補」として登録・公開してはいけない。各項目は **held / attribution_disputed** 相当の調査資料であり、queue.jsonの新規候補ではない。K.55–58 を調査済みとして、次回は K.59 以降の帰属確認を優先する。ただしキューの正式カーソルは未変更。

## 版・ファイル一覧（IMSLP掲載情報のみ、PDF未取得）
|作品・調性・編成|作品URL|出版社・版・校訂者|総譜ID|VnパートID|追加資料|状態|
|---|---|---|---|---|---|---|
|K.55 / Anh.C 23.01 F major / piano + violin|https://imslp.org/wiki/Violin_Sonata%2C_K.55_%28Mozart%2C_Wolfgang_Amadeus%29|Breitkopf & Härtel, 1879, Mozarts Werke Serie XVIII Bd.1 No.17; series editors Otto Goldschmidt, Joseph Joachim, Carl Reinecke, Ernst Rudorff, Paul Waldersee (individual editor unspecified)|#62485|#62486|3 movements|held: composer unknown|
|K.56 / Anh.C 23.02 C major / piano + violin|https://imslp.org/wiki/Violin_Sonata%2C_K.56_%28Mozart%2C_Wolfgang_Amadeus%29|Breitkopf & Härtel, 1879, Serie XVIII Bd.1 No.18; same series editors|#62507|#62508|3 movements|held: composer unknown|
|K.57 / Anh.C 23.03 C major / piano + violin|https://imslp.org/wiki/Violin_Sonata%2C_K.57_%28Mozart%2C_Wolfgang_Amadeus%29|Breitkopf & Härtel, 1879, Serie XVIII Bd.1 No.19; same series editors|#62509|#62510|combined score+violin part #86874, unidentified publisher c.1890, edition match unknown|held: composer unknown|
|K.58 / Anh.C 23.04 E-flat major / piano + violin|https://imslp.org/wiki/Violin_Sonata_in_E-flat_major%2C_K.58%2FAnh.C_23.04_%28Mozart%2C_Wolfgang_Amadeus%29|Breitkopf & Härtel, 1879, Serie XVIII Bd.1 No.20; same series editors|#62511|#62512|combined score+violin part #86873, unidentified publisher c.1890, edition match unknown|held: composer unknown|

**版の信頼性:** 1879年の歴史的全集の書誌情報としては追跡可能。ただし当時のモーツァルト帰属は現行研究と一致しない。資料の真正性と作曲者の真正性は別。未詳出版社の合冊版は版同一性未確認。

**楽譜構成:** 各作品でIMSLPが Complete Score と Violin Part を列挙。鍵盤は総譜に含むと記載されるが実物検査未実施。score_inventory=identified/unverified、part_inventory.violin=identified/unverified、part_inventory.piano=score-includes-keyboard/unverified、score_part_edition_match=unknown、set_completeness=unverified。全楽章・画質・ページ欠落・版一致・日本国内再配布権は未検証。IMSLPの Public Domain 表示はSONARIAでの権利承認ではない。

## GitHub・サイト照合
- main: CLAUDE.md / docs/workflow.md / frontend/next.config.ts / docs/decisions/0004-launch-decisions-20261128.md を取得。frontend/next.config.ts のblob SHA=764e9b2f6ab67645a38e9028e5c5cd4bd06468cc。NEXT_PUBLIC_SITE_URL はデフォルト空、GitHub Pages の想定URLはあるが正式な本番URLは特定不可。
- 収集ブランチ coordination/gpt-claude-score-queue: docs/score-acquisition/README.md 取得、blob SHA=82a541a49bdbb37590968cdf84f33f00381ea4bd。queue.json は blob SHA=3d321923ef5dc499fa70bdc2290999cb30dab8ce だが connector が content を空で返した。**キュー全文・重複・カーソル・Claudeの変更の照合は未完了**。破壊的更新を避けて queue.json は変更しない。
- 公開サイト: 正式URL不明、実サイトの一覧・詳細・PDF参照は未照合。main・PR・公開サイトの収録状態は同一視しない。
- 権利方針: mainの2026-11-28決定は pending 公開を許容するが、今回の自動調査指示では公開・権利承認禁止。後者に従い、PDF取得・公開・権利状態変更なし。

## 数量と次回
調査作品4、歴史的全集版4、追加の出版社不詳版2、総譜識別4、Vnパート識別4、合冊資料2、帰属問題による保留4、新規キュー候補0、既存再監査0（本文取得不可）。次回 K.59–61 の帰属確認、その後は真作K.296・K.301以降を優先。キューが読めるまで「未収録」と断定しない。
