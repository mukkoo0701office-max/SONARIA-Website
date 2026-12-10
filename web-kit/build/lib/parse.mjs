// content.js を「実行せずに」読み取る小さな読み取り器。
//
// content.js は JavaScript の形をしているが、中身は文字・数字・一覧（[ ]）・まとまり（{ }）だけのデータとして扱う。
// - 実行しないので、content.js に処理が紛れ込んでも動かない（AI が書き換えたときの事故を防ぐ）
// - 値ごとに「何行目に書いてあるか」を覚えておき、検査のエラーで行番号を示せるようにする
// 書けるもの: // と /* */ のコメント、"文字" '文字' `文字`（${} は不可）、数字、true / false / null、[ ]、{ }、最後のカンマ
import fs from "node:fs";

export class ContentSyntaxError extends Error {
  constructor(message, line, col, hint) {
    super(message);
    this.line = line;
    this.col = col;
    this.hint = hint || "";
  }
}

const NUMBER_ONLY = "料金などの数字は、数字だけで書いてください（例: 7500）。円やカンマは付けません。";
const NUMBER_HINT = "数字は半角で、7500 のように書きます。「円」やカンマは表示のときに自動で付きます。数字以外の文字（「お見積もり」など）を見せたいときは、priceText: \"お見積もり\" のように \" \" で囲んで書きます。";

/** 全角の記号を半角と間違えやすい。見つけたら、どの記号に直すかを伝える */
const FULLWIDTH = { "：": ":", "，": ",", "、": ",", "｛": "{", "｝": "}", "［": "[", "］": "]", "“": '"', "”": '"', "＂": '"', "’": "'", "‘": "'", "；": ";", "　": "（空白）" };

/**
 * @param {string} src content.js の中身
 * @returns {{ value: any, locs: Map<string, { line: number, col: number }> }}
 *   locs のキーは "pages[1].sections[0].title" の形。値（キーではなく値の始まり）の位置
 */
export function parseContent(src) {
  let i = 0;
  const locs = new Map();
  // 行の始まりの位置を先に数えておく（位置 → 行・列の変換に使う）
  const lineStarts = [0];
  for (let k = 0; k < src.length; k++) if (src[k] === "\n") lineStarts.push(k + 1);
  function where(pos) {
    let lo = 0, hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= pos) lo = mid; else hi = mid - 1;
    }
    return { line: lo + 1, col: pos - lineStarts[lo] + 1 };
  }
  function fail(message, pos = i, hint) {
    const w = where(Math.min(pos, src.length));
    throw new ContentSyntaxError(message, w.line, w.col, hint);
  }
  function fullwidthHint(ch) {
    return FULLWIDTH[ch] ? `全角の「${ch}」が入っています。半角の「${FULLWIDTH[ch]}」に直してください（日本語入力をオフにして打ちます）。` : "";
  }

  // , の書き忘れは、前の値の終わり（その行）を示す。次の値の行を示すと、どこに足すか分かりにくいため
  function missingComma(message, end, why) {
    const w = where(end);
    const tail = src.slice(Math.max(0, end - 12), end).split("\n").pop().trim();
    fail(message, end, `${why}${w.line} 行目の終わり${tail ? `（「${tail}」のあと）` : ""}に半角の , を足してください。`);
  }

  function skip() {
    for (;;) {
      const c = src[i];
      if (c === " " || c === "\t" || c === "\n" || c === "\r" || c === "﻿") { i++; continue; }
      if (c === "　") fail("全角の空白が、文字の外に入っています。", i, "\"\" の外にある全角の空白を消してください。");
      if (c === "/" && src[i + 1] === "/") { while (i < src.length && src[i] !== "\n") i++; continue; }
      if (c === "/" && src[i + 1] === "*") {
        const end = src.indexOf("*/", i + 2);
        if (end < 0) fail("コメント（/* で始まる部分）が閉じられていません。", i, "コメントの終わりに */ を書いてください。");
        i = end + 2;
        continue;
      }
      return;
    }
  }

  function readString() {
    const quote = src[i];
    const start = i;
    i++;
    let out = "";
    for (;;) {
      if (i >= src.length) fail(`文字（${quote} で始まる部分）が閉じられていません。`, start, `文字の終わりにも ${quote} を書いてください。`);
      const c = src[i];
      if (c === quote) { i++; return out; }
      if (c === "\n" && quote !== "`") fail(`文字（${quote} で始まる部分）が行の終わりまでに閉じられていません。`, start, `同じ行のうちに ${quote} で閉じてください。文の途中で改行したいときは、文を [ "1つ目の段落", "2つ目の段落" ] のように分けます。`);
      if (quote === "`" && c === "$" && src[i + 1] === "{") fail("` の中で ${ } は使えません。", i, "文字は \" \" で囲んで書いてください。");
      if (c === "\\") {
        const n = src[i + 1];
        const map = { n: "\n", t: "\t", r: "\r", "\\": "\\", '"': '"', "'": "'", "`": "`", "/": "/" };
        if (n in map) { out += map[n]; i += 2; continue; }
        if (n === "u" && /^[0-9a-fA-F]{4}$/.test(src.slice(i + 2, i + 6))) { out += String.fromCharCode(parseInt(src.slice(i + 2, i + 6), 16)); i += 6; continue; }
        if (n === "\n") { i += 2; continue; }
        fail("文字の中の \\ の使い方が正しくありません。", i, "\\ を消すか、\\\\ と2つ重ねてください。");
      }
      out += c;
      i++;
    }
  }

  function readNumber() {
    const start = i;
    const m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(src.slice(i));
    if (!m) fail("数字の書き方が正しくありません。", i);
    i += m[0].length;
    // 料金に「円」やカンマを付けたり、全角の数字が混ざったりすると、別の誤り（, がない など）に見えてしまう。先に見分ける
    // 「7,500」のカンマも見分ける（content.js には数字の一覧が無いので、数字 , 3けた の並びは区切りの書き忘れではない）
    if (/^(?:円|[０-９]|,\d{3}(?!\d))/.test(src.slice(i))) fail(NUMBER_ONLY, start, NUMBER_HINT);
    if (/^[0-9A-Za-z_]/.test(src[i] || "")) fail("数字のあとに文字が続いています。", i, "数字だけを書くか、文字なら \" \" で囲んでください。");
    return Number(m[0]);
  }

  function readKey() {
    const c = src[i];
    if (c === '"' || c === "'") return readString();
    const m = /^[A-Za-z_$][\w$]*/.exec(src.slice(i));
    if (!m) fail("項目の名前が読み取れません。", i, fullwidthHint(c) || "項目は 名前: 値 の形で書きます（例: title: \"見出し\"）。");
    i += m[0].length;
    return m[0];
  }

  function readValue(path) {
    skip();
    const pos = i;
    locs.set(path, where(pos));
    const c = src[i];
    if (c === "{") return readObject(path);
    if (c === "[") return readArray(path);
    if (c === '"' || c === "'" || c === "`") return readString();
    if (c === "-" || (c >= "0" && c <= "9")) return readNumber();
    if (/[０-９]/.test(c || "")) fail(NUMBER_ONLY, i, NUMBER_HINT);
    for (const [word, v] of [["true", true], ["false", false], ["null", null]]) {
      if (src.startsWith(word, i) && !/[\w$]/.test(src[i + word.length] || "")) { i += word.length; return v; }
    }
    if (i >= src.length) fail("ファイルが途中で終わっています。", i, "どこかで { や [ を閉じ忘れていないか確認してください。");
    fail("ここに値がありません。", i, fullwidthHint(c) || "文字は \" \" で囲みます（例: \"ホーム\"）。数字はそのまま書きます（例: 5000）。");
  }

  function readObject(path) {
    const open = i;
    i++;
    const obj = {};
    for (;;) {
      skip();
      if (src[i] === "}") { i++; return obj; }
      if (i >= src.length) fail("{ が閉じられていません。", open, "対応する } を書いてください。");
      const keyPos = i;
      const key = readKey();
      // 特別な意味を持つ名前は、データの形を壊すおそれがあるため受け付けない
      if (key === "__proto__" || key === "constructor" || key === "prototype") fail(`「${key}」は項目の名前に使えません。`, keyPos, "この項目を消してください。");
      if (Object.prototype.hasOwnProperty.call(obj, key)) fail(`「${key}」が同じまとまりの中に2回書かれています。`, keyPos, "どちらか一方を消してください。");
      skip();
      if (src[i] !== ":") fail(`「${key}」のあとに : がありません。`, i, fullwidthHint(src[i]) || `${key}: "値" のように、名前と値のあいだに半角の : を書きます。`);
      i++;
      obj[key] = readValue(path ? `${path}.${key}` : key);
      const end = i;
      skip();
      if (src[i] === ",") { i++; continue; }
      if (src[i] === "}") { i++; return obj; }
      if (fullwidthHint(src[i])) fail(`「${key}」の値のあとに , がありません。`, i, fullwidthHint(src[i]));
      missingComma(`「${key}」の値のあとに , がありません。`, end, "項目と項目のあいだは半角の , で区切ります。");
    }
  }

  function readArray(path) {
    const open = i;
    i++;
    const arr = [];
    for (;;) {
      skip();
      if (src[i] === "]") { i++; return arr; }
      if (i >= src.length) fail("[ が閉じられていません。", open, "対応する ] を書いてください。");
      arr.push(readValue(`${path}[${arr.length}]`));
      const end = i;
      skip();
      if (src[i] === ",") { i++; continue; }
      if (src[i] === "]") { i++; return arr; }
      if (fullwidthHint(src[i])) fail("一覧の中で、値のあとに , がありません。", i, fullwidthHint(src[i]));
      missingComma("一覧（[ ]）の中で、値のあとに , がありません。", end, "一覧の中の値（{ } のまとまりや \" \" の文字）どうしは、半角の , で区切ります。");
    }
  }

  // AI の答えをそのまま貼ると、最初と最後に ``` の行や「以下が全文です」などの説明の文が入りやすい
  const AI_HINT = "AI の答えをそのまま貼ったときによく起きます。最初と最後にある ``` の行や、「以下が全文です」などの説明の文を消し、「export default {」から最後の「};」までだけを残してください（その前にある /* … */ の説明は残してかまいません）。";
  const fence = src.search(/^[ \t]*```/m);
  skip();
  if (!src.startsWith("export default", i)) {
    if (fence >= 0 && fence <= i) fail("content.js の先頭に ``` の行があります。", fence, AI_HINT);
    if (src.indexOf("export default", i) > 0) fail("「export default {」より前に、説明の文などが入っています。", i, AI_HINT);
    fail("content.js は「export default {」で始めてください（コメントは前に書いてかまいません）。", i, AI_HINT);
  }
  i += "export default".length;
  skip();
  if (src[i] !== "{") fail("「export default」のあとは { で始めてください。", i);
  const value = readObject("");
  locs.set("", where(0));
  skip();
  if (src[i] === ";") i++;
  skip();
  if (i < src.length) fail(src.startsWith("```", i) ? "最後の }; のあとに ``` の行があります。" : "最後の } のあとに、余分な文字があります。", i, `content.js の最後は }; で終わらせ、そのあとには何も書かないでください。${AI_HINT}`);
  return { value, locs };
}

export function readContentFile(file) {
  return parseContent(fs.readFileSync(file, "utf8"));
}

/** 位置の一覧から、パスに最も近い（自分か親の）行を探す */
export function lineOf(locs, path) {
  let p = path;
  for (;;) {
    if (locs.has(p)) return locs.get(p).line;
    if (!p) return 1;
    const cut = Math.max(p.lastIndexOf("."), p.lastIndexOf("["));
    p = cut < 0 ? "" : p.slice(0, cut);
  }
}
