# 写真の出典と利用範囲

## 生成 AI の写真（`templates/images/`。配布版にも使える）

運営者が ChatGPT の画像生成で作成し、2026-12-05 に提供した写真。原本は `assets/photos/generated/`、加工は `assets/photos/build_generated.py`。

| ファイル | 内容 | 主な使用箇所 |
|---|---|---|
| studio-desk-piano.jpg | 音楽スタジオのデスクとピアノ | Modern のホーム |
| hall-piano-chairs.jpg | 客席から見たホールのピアノ | 3 種のコンサート、STRAURA の演奏依頼 |
| piano-hands.jpg | ピアノを弾く手元（顔なし） | Modern のプロフィール、Natural のレッスン、STRAURA の講師検索カード |
| lounge-bookshelf.jpg | 本棚のあるラウンジ | Classic のコンサート、Natural の教室紹介 |
| dark-lounge-piano.jpg | 照明を落としたラウンジとピアノ | Modern のレッスン、Classic のコンサート |
| recital-room-bright.jpg | 明るいホールとピアノ | Natural のホーム、Classic のレッスン、STRAURA のトップ |
| desk-headphones-laptop.jpg | 窓辺の机 | Natural のお問い合わせ |
| daw-studio-desk.jpg | 録音用のデスク | Modern のお問い合わせ |
| marble-desk-flowers.jpg | 大理石の机と花（右側だけを切り抜き） | Classic のお問い合わせ |

- 提供された 12 枚のうち、**人物の顔が写った 2 枚は使わない**（運営者の方針「人物の顔は出さない」。架空の人物を講師・演奏家のように見せない）
- **鍵盤の並びが崩れ、架空のメーカー名と読める架空の楽譜が写った 1 枚（窓辺のピアノと楽譜）は使わない**
- ヴァイオリンと楽譜が不自然な 1 枚は、花・ノートパソコン・窓の部分だけを切り抜いて使う

## STRAURA の写真（体験版のみ）

| ファイル | 出典 | 利用範囲 |
|---|---|---|
| violin-scroll-score.jpg | 旧サイト（https://www.mukkoo0701music.jp/）の写真。運営者の指示で STRAURA に流用 | **体験版のみ** |
| violin-and-bow-on-score.jpg | 同上 | **体験版のみ** |
| lesson-desk-music-stand.jpg | 運営者から提供（2026-11-27） | **体験版のみ** |
| recording-studio-mic.jpg | 運営者から提供（2026-11-27） | **体験版のみ** |
| concert-hall-stage.jpg | 運営者から提供（2026-11-27） | **体験版のみ** |
| home-card-scores.jpg | 運営者から提供（2026-11-29）。譜面は本物に替えた（2026-12-26。ブラームス《雨の歌》Op.78 ヴァイオリンのパート譜、N. Simrock 1880 年初版。`assets/photos/build_score_card.py`） | **体験版のみ** |
| home-card-teachers.jpg | 運営者から提供（2026-11-29。他の教室の看板・人物は切り抜き、ピアノのメーカー名は塗りつぶし済み） | **体験版のみ** |

- 写真は `frontend/public/images/site/` にある STRAURA の写真を、組み立て時に `assets/img/` へコピーしている（リポジトリに二重に置かない）
- **購入者に配布する正式版では、これらの写真を使わない。** 再配布してよい（権利処理済みの）写真に差し替えてから配布パッケージを作る（優先度 B）
- 人物の顔が写った写真は使わない。架空の音楽家を、実在の演奏家の写真で紹介しない
- 生成 AI の写真を使う場合は、楽器の形（弦・f字孔・駒・弓）と楽譜が不自然でないかを確認してから採用する
