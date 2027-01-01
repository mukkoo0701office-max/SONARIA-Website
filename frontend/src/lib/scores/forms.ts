// 曲種（バラード・スケルツォ・ヴァイオリン協奏曲など）を曲名から自動で判定する。
// 入力補完の「ショパン → バラード（4）」や、検索ページの曲種の絞り込み（URL の kind）に使う。
// 判定できない曲（愛の挨拶・ツィゴイネルワイゼンなど固有の題名だけの曲）は未設定のままにする（推測で埋めない）。
// 上から順に調べ、最初に当たったものを採る（「ヴァイオリン協奏曲」を「協奏曲」より先に）

export type FormDef = {
  id: string;
  ja: string;
  en: string;
  /** 日本語の曲名に対する判定 */
  reJa?: RegExp;
  /** 英語の曲名に対する判定（日本語で当たらなかったとき） */
  reEn?: RegExp;
  /** 検索で一致させる別の言い方 */
  aliases?: string[];
};

export const FORMS: readonly FormDef[] = [
  { id: "concerto-grosso", ja: "合奏協奏曲", en: "Concerto grosso", reJa: /合奏協奏曲/, reEn: /concerto grosso/i },
  // 《四季》・スペイン交響曲・ザイツの生徒のための協奏曲は、題名に楽器名が無いが独奏はヴァイオリン
  { id: "violin-concerto", ja: "ヴァイオリン協奏曲", en: "Violin Concerto", reJa: /ヴァイオリン協奏曲|ヴァイオリンのための協奏曲|協奏曲集(?=《四季》)|スペイン交響曲|生徒のための協奏曲/, reEn: /violin concerto|concerto for (?:\w+ )?violins?/i, aliases: ["バイオリン協奏曲", "vn協奏曲", "コンチェルト"] },
  { id: "cello-concerto", ja: "チェロ協奏曲", en: "Cello Concerto", reJa: /チェロ協奏曲/, reEn: /cello concerto/i },
  { id: "piano-concerto", ja: "ピアノ協奏曲", en: "Piano Concerto", reJa: /ピアノ協奏曲/, reEn: /piano concerto/i },
  { id: "concerto", ja: "協奏曲", en: "Concerto", reJa: /協奏曲/, reEn: /concerto/i, aliases: ["コンチェルト"] },
  { id: "symphony", ja: "交響曲", en: "Symphony", reJa: /交響曲/, reEn: /symphon/i, aliases: ["シンフォニー"] },
  { id: "violin-sonata", ja: "ヴァイオリン・ソナタ", en: "Violin Sonata", reJa: /ヴァイオリン・?ソナタ|ヴァイオリンのためのソナタ/, reEn: /violin sonata|sonatas?(?: and partitas)? for (?:solo |two )?violins?/i, aliases: ["バイオリンソナタ"] },
  { id: "cello-sonata", ja: "チェロ・ソナタ", en: "Cello Sonata", reJa: /チェロ・?ソナタ/, reEn: /cello sonata/i },
  { id: "piano-sonata", ja: "ピアノ・ソナタ", en: "Piano Sonata", reJa: /ピアノ・?ソナタ/, reEn: /piano sonata/i },
  { id: "sonata", ja: "ソナタ", en: "Sonata", reJa: /ソナタ/, reEn: /sonata/i },
  { id: "sonatina", ja: "ソナチネ", en: "Sonatina", reJa: /ソナチネ/, reEn: /sonatin/i },
  { id: "string-quartet", ja: "弦楽四重奏曲", en: "String Quartet", reJa: /弦楽四重奏曲/, reEn: /string quartet/i, aliases: ["カルテット", "弦カル"] },
  { id: "string-quintet", ja: "弦楽五重奏曲", en: "String Quintet", reJa: /弦楽五重奏曲/, reEn: /string quintet/i },
  { id: "piano-quintet", ja: "ピアノ五重奏曲", en: "Piano Quintet", reJa: /ピアノ五重奏曲/, reEn: /piano quintet/i },
  { id: "piano-quartet", ja: "ピアノ四重奏曲", en: "Piano Quartet", reJa: /ピアノ四重奏曲/, reEn: /piano quartet/i },
  { id: "piano-trio", ja: "ピアノ三重奏曲", en: "Piano Trio", reJa: /ピアノ三重奏曲/, reEn: /piano trio/i, aliases: ["ピアノトリオ"] },
  { id: "string-trio", ja: "弦楽三重奏曲", en: "String Trio", reJa: /弦楽三重奏曲/, reEn: /^string trio/i },
  // 2027-01-02: 管楽器の入る三重奏・五重奏（クラリネット三重奏曲・ホルン三重奏曲・クラリネット五重奏曲など）
  { id: "trio", ja: "三重奏曲", en: "Trio", reJa: /三重奏曲/, reEn: /\btrio\b/i, aliases: ["トリオ"] },
  { id: "quintet", ja: "五重奏曲", en: "Quintet", reJa: /五重奏曲/, reEn: /quintet/i, aliases: ["クインテット"] },
  { id: "duo", ja: "二重奏曲", en: "Duo", reJa: /二重奏曲/, reEn: /\bduos?\b/i, aliases: ["デュオ"] },
  { id: "serenade", ja: "セレナード", en: "Serenade", reJa: /セレナー[ドデ]/, reEn: /serenade/i, aliases: ["セレナーデ"] },
  { id: "divertimento", ja: "ディヴェルティメント", en: "Divertimento", reJa: /ディヴェルティメント/, reEn: /divertimento/i },
  { id: "suite", ja: "組曲", en: "Suite", reJa: /組曲/, reEn: /suite/i },
  { id: "ballade", ja: "バラード", en: "Ballade", reJa: /バラード/, reEn: /ballade/i },
  { id: "scherzo", ja: "スケルツォ", en: "Scherzo", reJa: /スケルツォ/, reEn: /scherzo/i },
  { id: "etude", ja: "練習曲・教本", en: "Études & methods", reJa: /練習曲|エチュード|教本|技巧の基礎|練習|マチネ|演奏の高等学校/, reEn: /[ée]tude|school of violin|technic|exercises|studies|m[ée]canisme|matin[ée]es|hohe schule/i, aliases: ["練習曲", "エチュード", "教本", "etude"] },
  { id: "caprice", ja: "カプリース", en: "Caprice", reJa: /カプリー?ス|奇想曲/, reEn: /caprice/i, aliases: ["カプリス", "奇想曲"] },
  { id: "variations", ja: "変奏曲", en: "Variations", reJa: /変奏曲|フォリア/, reEn: /variations|folia/i },
  { id: "romance", ja: "ロマンス", en: "Romance", reJa: /ロマンス/, reEn: /romances?\b/i },
  { id: "polonaise", ja: "ポロネーズ", en: "Polonaise", reJa: /ポロネーズ/, reEn: /polonaise/i },
  { id: "mazurka", ja: "マズルカ", en: "Mazurka", reJa: /マズルカ/, reEn: /mazurka/i },
  { id: "nocturne", ja: "ノクターン", en: "Nocturne", reJa: /ノクターン|夜想曲/, reEn: /nocturne/i, aliases: ["夜想曲"] },
  { id: "waltz", ja: "ワルツ", en: "Waltz", reJa: /ワルツ|円舞曲/, reEn: /waltz|valse/i, aliases: ["円舞曲"] },
  { id: "prelude-fugue", ja: "前奏曲とフーガ", en: "Prelude and Fugue", reJa: /前奏曲とフーガ/, reEn: /preludes? and fugues?/i, aliases: ["フーガ"] },
  { id: "prelude", ja: "前奏曲", en: "Prelude", reJa: /前奏曲|プレリュード/, reEn: /pr(?:ae)?lud/i, aliases: ["プレリュード"] },
  { id: "rondo", ja: "ロンド", en: "Rondo", reJa: /ロンド|ロンディーノ/, reEn: /rond(?:o|ino)/i },
  { id: "tarantella", ja: "タランテラ", en: "Tarantella", reJa: /タランテラ/, reEn: /tarant/i },
  { id: "fantasy", ja: "幻想曲", en: "Fantasy", reJa: /幻想曲|ファンタジー/, reEn: /fantas/i, aliases: ["ファンタジー"] },
  { id: "march", ja: "行進曲", en: "March", reJa: /行進曲/, reEn: /\bmarche?\b/i, aliases: ["マーチ"] },
  { id: "sicilienne", ja: "シチリアーノ", en: "Sicilienne", reJa: /シシリエンヌ|シチリアーノ/, reEn: /sicilien|siciliano/i, aliases: ["シシリエンヌ"] },
  { id: "dance", ja: "舞曲", en: "Dance", reJa: /舞曲|舞踏|チャールダーシュ|サパテアード|ハバネラ/, reEn: /\bdance|danse|cs[aá]rd[aá]s|zapateado|havanaise/i, aliases: ["ダンス"] },
  { id: "chaconne", ja: "シャコンヌ", en: "Chaconne", reJa: /シャコンヌ/, reEn: /chaconne|ciaccona/i },
  { id: "passacaglia", ja: "パッサカリア", en: "Passacaglia", reJa: /パッサカリア/, reEn: /passacaglia/i },
  { id: "canon", ja: "カノン", en: "Canon", reJa: /カノン/, reEn: /\bcanon\b/i },
  { id: "meditation", ja: "瞑想曲", en: "Méditation", reJa: /瞑想曲/, reEn: /m[ée]ditation/i, aliases: ["メディテーション"] },
  { id: "elegy", ja: "エレジー", en: "Elegy", reJa: /エレジー|悲歌/, reEn: /[ée]l[ée]gie|elegy/i },
  { id: "humoresque", ja: "ユーモレスク", en: "Humoresque", reJa: /ユーモレスク/, reEn: /humoresque/i },
  { id: "ave-maria", ja: "アヴェ・マリア", en: "Ave Maria", reJa: /アヴェ・?マリア/, reEn: /ave maria/i },
  { id: "air", ja: "アリア", en: "Air", reJa: /アリア/, reEn: /\bair\b|\baria\b/i, aliases: ["エア"] },
  { id: "legend", ja: "伝説曲", en: "Légende", reJa: /伝説曲|レジェンド/, reEn: /l[ée]gende?/i, aliases: ["レジェンド"] },
  // 2027-01-02: 弦楽器とピアノの小品に多い題（子守歌・無言歌・詩曲・カヴァティーナ・メロディ・思い出・ガヴォット・無窮動）
  { id: "berceuse", ja: "子守歌", en: "Berceuse", reJa: /子守歌/, reEn: /berceuse|lullaby|wiegenlied/i, aliases: ["ベルスーズ"] },
  { id: "song-without-words", ja: "無言歌", en: "Song without Words", reJa: /無言歌|言葉のない/, reEn: /ohne worte|sans paroles|without words/i },
  { id: "poem", ja: "詩曲", en: "Poème", reJa: /詩曲|的な詩/, reEn: /po[èe]me/i, aliases: ["ポエム"] },
  { id: "cavatina", ja: "カヴァティーナ", en: "Cavatina", reJa: /カヴァティーナ/, reEn: /cavatin/i },
  { id: "melody", ja: "メロディ", en: "Mélodie", reJa: /メロディ|^旋律/, reEn: /m[ée]lodie|melod(?:y|ies)/i, aliases: ["旋律"] },
  { id: "souvenir", ja: "思い出", en: "Souvenir", reJa: /思い出/, reEn: /souvenir/i, aliases: ["スーヴェニール"] },
  { id: "gavotte", ja: "ガヴォット", en: "Gavotte", reJa: /ガヴォット/, reEn: /gavotte/i },
  { id: "perpetuum-mobile", ja: "無窮動", en: "Perpetuum mobile", reJa: /無窮動|常動曲/, reEn: /perpetu/i },
  { id: "piece", ja: "小品集", en: "Pieces", reJa: /小品/, reEn: /\bpieces\b/i },
];

const byId = new Map(FORMS.map((f) => [f.id, f]));
export const formById = (id: string): FormDef | undefined => byId.get(id);
export const formIds: readonly string[] = FORMS.map((f) => f.id);

// 「（管弦楽組曲第3番より）」のような出典の括弧は判定から外す（G線上のアリアを組曲にしない）
const stripParen = (s: string) => s.replace(/[（(][^）)]*[）)]/g, " ");

/** 曲名から曲種を判定する。判定できなければ undefined */
export function detectForm(title: { ja?: string; en?: string }): string | undefined {
  const ja = stripParen(title.ja ?? "");
  const en = stripParen(title.en ?? "");
  for (const f of FORMS) if (f.reJa && ja && f.reJa.test(ja)) return f.id;
  for (const f of FORMS) if (f.reEn && en && f.reEn.test(en)) return f.id;
  return undefined;
}

/** 表示名（日本語以外は英語） */
export const formLabel = (id: string, locale: string): string => {
  const f = byId.get(id);
  return f ? (locale === "ja" ? f.ja : f.en) : id;
};

/** 検索で一致させる言葉（表示名・別名）。「セレナーデ」でセレナードの曲も見つかるように */
export const formSearchWords = (id: string): string => {
  const f = byId.get(id);
  return f ? [f.ja, f.en, ...(f.aliases ?? [])].join(" ") : "";
};
