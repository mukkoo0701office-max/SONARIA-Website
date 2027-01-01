// 音楽をする人・教える人に向けた、見本のホームページ 10 個（2026-12-31 向山さんの依頼）。
// 個人向けホームページ制作のページの「横にめくって選ぶ所」に、Classic・Modern・Natural のうしろへ並べる。
//
// 不変ルール:
//   - 中身は frontend/music-samples/<id>/（架空の内容・noindex・どこにも送信しない）。postbuild が /sample-site/<id>/ に置く（scripts/musicSamples.mjs）
//   - 申込フォームで選べるデザインは 3 つのまま（受付側を変えない）。どの見本を見たかは、ご要望の欄に書いてもらう
//   - 料金はここに書かない。見本の中の金額はすべて仮で、その見本のお店の例
// 注: Node のテスト・postbuild からも読むため、値の import をしない（型だけ）
import type { Locale } from "@/lib/i18n";

type Text = { name: string; kind: string; tagline: string; for: string; previewAlt: string };
export type MusicSample = { id: string; ja: Text; en: Text };

export const musicSamples: readonly MusicSample[] = [
  {
    id: "violin",
    ja: { name: "バイオリン", kind: "演奏家", tagline: "臙脂の幕に、縦書きの名前", for: "独奏・室内楽の演奏家。弾ける曲を選ぶと、出演依頼の文ができます", previewAlt: "バイオリン奏者の見本。濃い臙脂の幕の前のバイオリンと、縦書きの大きな名前" },
    en: { name: "Violin", kind: "Performer", tagline: "A vertical name against a crimson curtain", for: "Soloists and chamber musicians. Pick pieces and a booking request is written for you", previewAlt: "Violinist sample: a violin in front of a crimson curtain with a large vertical name" },
  },
  {
    id: "piano",
    ja: { name: "ピアノ", kind: "個人の講師", tagline: "空いている曜日と時間が、ひと目で分かる", for: "ひとりで教えている講師。空き枠を押すと、月謝の目安と体験の申し込み文ができます", previewAlt: "ピアノの講師の見本。白い鍵盤と赤いフェルトの写真の上に、大きな見出し" },
    en: { name: "Piano", kind: "Private teacher", tagline: "Open days and times at a glance", for: "Teachers who work on their own. Tap an open slot to see the monthly fee and a trial request", previewAlt: "Private piano teacher sample: a large heading above a photo of white keys and red felt" },
  },
  {
    id: "cello",
    ja: { name: "チェロ", kind: "演奏家・講師", tagline: "「弾く」と「教える」が、昼と夜で入れ替わる", for: "演奏とレッスンの両方をする方。上のボタンで、ページの色ごと切り替わります", previewAlt: "チェロ奏者の見本。暗がりに浮かぶチェロの胴と、明るい文字の見出し" },
    en: { name: "Cello", kind: "Player & teacher", tagline: "Playing and teaching, switched like night and day", for: "Musicians who both perform and teach. One button changes the whole page", previewAlt: "Cellist sample: a cello body glowing in the dark with a light heading" },
  },
  {
    id: "quartet",
    ja: { name: "弦楽四重奏", kind: "演奏団体", tagline: "曲を選ぶと、演奏会の冊子ができていく", for: "アンサンブル・楽団。持ち時間に合わせて、曲の順番と合計の分数を組めます", previewAlt: "弦楽四重奏団の見本。青い布に並ぶバイオリン2挺・ビオラ・チェロ" },
    en: { name: "String quartet", kind: "Ensemble", tagline: "Choose pieces and a programme takes shape", for: "Ensembles. Arrange pieces to fit the time available", previewAlt: "String quartet sample: two violins, a viola and a cello laid on blue cloth" },
  },
  {
    id: "voice",
    ja: { name: "声楽", kind: "声楽家", tagline: "歌詞と訳を並べて読む、灰桜色のページ", for: "声楽家・合唱の指導者。歌える曲を、言葉でしぼって探せます", previewAlt: "声楽家の見本。灰桜色の壁の前の水のグラスと、縦書きの見出し" },
    en: { name: "Voice", kind: "Singer", tagline: "Lyrics and translation side by side, in dusty rose", for: "Singers and choir teachers. Repertoire can be filtered by language", previewAlt: "Singer sample: a glass of water by a dusty rose wall with a vertical heading" },
  },
  {
    id: "flute",
    ja: { name: "フルート", kind: "個人の講師", tagline: "きょうの練習の順番と、拍の音が出る", for: "管楽器を教えている演奏家。使える時間を選ぶと、練習の時間割ができます", previewAlt: "フルートの講師の見本。青磁色の壁の前に、銀のフルート" },
    en: { name: "Flute", kind: "Private teacher", tagline: "A practice plan for today, with a metronome", for: "Wind players who teach. Choose your minutes and get a practice timetable", previewAlt: "Private flute teacher sample: a silver flute against a celadon wall" },
  },
  {
    id: "luthier",
    ja: { name: "弦楽器工房", kind: "工房・修理", tagline: "楽器の図を押すと、直し方と料金が出る", for: "楽器の工房・楽器店。身長から子どもの楽器の大きさも調べられます", previewAlt: "弦楽器工房の見本。正面から見たバイオリンの図に、部分の名前の引き出し線" },
    en: { name: "Violin workshop", kind: "Repairs", tagline: "Tap a part of the violin for repairs and prices", for: "Workshops and instrument shops. Includes a size guide for children", previewAlt: "Violin workshop sample: a front view of a violin with labelled lines" },
  },
  {
    id: "orchestra",
    ja: { name: "オーケストラ", kind: "市民の楽団", tagline: "座席図で、空いている席を選ぶ", for: "アマチュアの楽団・合唱団・吹奏楽団。団員の募集と、見学の申し込み", previewAlt: "オーケストラの見本。芥子色の地に大きな黒い見出しと、椅子の並ぶ舞台" },
    en: { name: "Orchestra", kind: "Community", tagline: "Find an empty chair on the seating plan", for: "Amateur orchestras, choirs and bands looking for members", previewAlt: "Orchestra sample: a large black heading on mustard above a stage set with chairs" },
  },
  {
    id: "festival",
    ja: { name: "音楽祭", kind: "催し", tagline: "番組表に印を付けて、自分の予定を作る", for: "音楽祭・発表会・講習会。時間が重なると知らせます", previewAlt: "音楽祭の見本。日暮れの森の野外舞台と、白い椅子の客席" },
    en: { name: "Festival", kind: "Event", tagline: "Star concerts to build your own timetable", for: "Festivals, recitals and courses. Clashing times are pointed out", previewAlt: "Festival sample: an outdoor stage in a forest at dusk with white chairs" },
  },
  {
    id: "arrange",
    ja: { name: "編曲と録音", kind: "編曲・作曲", tagline: "編成と長さを選ぶと、料金の目安が出る", for: "編曲家・作曲家・録音の仕事。注文票の形で、金額と日数が数えられます", previewAlt: "編曲と録音の見本。石灰色の地に大きな明朝の見出しと、銀色のマイク" },
    en: { name: "Arranging", kind: "Arranger", tagline: "Pick a line-up and length for an estimate", for: "Arrangers, composers and recording musicians. Works like an order form", previewAlt: "Arranger sample: a large serif heading on stone grey beside a silver microphone" },
  },
];

/** 見本の URL（basePath なし。リンクでは withBasePath を通す） */
export const musicSamplePath = (id: string): string => `/sample-site/${id}/`;

/** 見本を実際に開いて撮った画面（パソコン・スマホ・小窓。四重奏の小窓だけは、楽器が見えるように切り出した） */
export function musicSampleImages(id: string) {
  const src = (kind: string) => `/images/templates/music/${id}-${kind}.jpg`;
  return {
    desktop: { src: src("preview"), width: 960, height: 600 },
    phone: { src: src("phone"), width: 485, height: 679 },
    thumb: { src: src("thumb"), width: 360, height: 270 },
  };
}

const note = {
  ja: "3つのデザインのうしろに、音楽をする人・教える人に向けた見本を10個並べました。空き枠・座席図・番組表・料金の目安など、仕事に合わせた仕組みを実際に押して試せます。こちらをもとにしたいときは、申し込みの「そのほかのご要望」に見本の名前を書いてください。この10個は、料金に含まれる3つのデザインとは別です。近づけられる範囲と費用は、ヒアリングでお伝えします。",
  en: "After the three designs you will find ten more samples made for people who play and teach music (in Japanese). Try the open slots, the seating plan, the festival timetable and the price estimates. These ten are not part of the three designs included in the price; tell us the sample name in your application and we will explain what is possible and what it would cost.",
};
export const musicSamplesNote = (locale: Locale): string => (locale === "ja" ? note.ja : note.en);
export const musicSampleText = (sample: MusicSample, locale: Locale): Text => (locale === "ja" ? sample.ja : sample.en);
