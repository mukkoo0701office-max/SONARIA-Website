// 作品ページの演奏動画を、作品ごとに決めたもの（2026-12-31 運営者の指示「譜面に対しての動画は適切な楽曲をリンクつけて」）。
// 自動の選び方（supabase/functions/_shared/youtube.ts）では合う動画を拾えない作品だけを書く。題名・説明・目次・画面の絵で、曲と楽器を確かめてから足す。
// /data/work-videos.json に書き出し、毎日の処理（work-videos-refresh）が自動の検索より先に付ける。消えた動画・管理画面で止めた動画は使わず、自動の選び方に戻る。
// 管理画面の「演奏動画」で固定した動画・「出さない」は、ここより優先する。
// start: 曲集をまとめた動画の中で、その曲が始まる秒（書かなければ頭から）
export type WorkVideoPick = { id: string; start?: number };

export const WORK_VIDEO_PICKS: Readonly<Record<string, WorkVideoPick>> = {
  // クララ＝ジュミ・カン（ヴァイオリン）。自動ではチェロ・トロンボーンの演奏が付いた
  "schumann-three-romances": { id: "gKkA7l3qjoA" },
  // ヴァイオリンとヴィオラ。第1〜3番（12 曲を通した、奏者の分かる動画は見つからなかった）
  "mozart-12-duos-k487": { id: "dKI7kbMlNpg" },
  // イェネー・ヤンドー（ピアノ）の 6 曲をまとめた動画の、第6番の頭から
  "kuhlau-sonatina-op55-6": { id: "Sh-y-yJEmOY", start: 1806 },
  // エオリアン四重奏団（楽譜つき・全4楽章）
  "haydn-string-quartet-op33-6": { id: "_5l1XynrMbc" },
  "haydn-string-quartet-op55-3": { id: "0K1x1RK-L14" },
  // ブーフベルガー四重奏団の作品1・2 をまとめた公式の動画の、作品2 第1番の頭から（第1・2番が続く。第3番は入っていない）
  "haydn-string-quartets-op2-1-3": { id: "mwI6rY_d368", start: 6331 },
  // 曲集の第1番（Hob. XV:32）の全曲
  "haydn-violin-sonatas-david": { id: "BJSimrygll0" },
  // ジェラール・プーレ（ヴァイオリン）とブランディーヌ・ヴェルレ（チェンバロ）。全2楽章
  "mozart-violin-sonata-k30": { id: "OTuMdJn7yCQ" },
  // ノイス・ドイツ室内アカデミー（ゴリツキ指揮）。第3番の独奏チェロはキャサリン・タネル
  "volkmann-serenade-1": { id: "1qdmStDxuBs" },
  "volkmann-serenade-3": { id: "UCn_Y4ZpZRA" },
  // トーマス・ロジャース（ヴァイオリン）とレジナルド・ロジャース（ピアノ）
  "kreisler-march-of-the-toy-soldiers": { id: "MibHW5So6jI" },
  // 同じ 2 人。楽譜の題は「Polichinelle」
  "kreisler-pulcinella": { id: "KPARoiBb5Qg" },
};
