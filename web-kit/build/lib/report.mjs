// 検査の結果を、エンジニアでない方にも読める日本語で出す。
// GitHub Actions の中では、Pull Request の画面の該当行にも印が付くように ::error の形でも出す。
import { lineOf } from "./parse.mjs";

const inActions = () => process.env.GITHUB_ACTIONS === "true";
const oneLine = (s) => String(s).replace(/\r?\n/g, " ");

/**
 * @param {{ level: "error" | "warn", path?: string, file?: string, line?: number, message: string, fix?: string }[]} issues
 * @param {{ locs?: Map<string, any>, contentFile?: string }} ctx
 */
export function formatIssues(issues, { locs, contentFile = "content.js" } = {}) {
  const lines = [];
  const withPlace = issues.map((x) => {
    if (x.file) return { ...x, where: x.line ? `${x.file} の ${x.line} 行目` : `${x.file}`, ghFile: x.ghFile || x.file };
    const line = x.line ?? (locs ? lineOf(locs, x.path || "") : 1);
    return { ...x, line, where: `${contentFile} の ${line} 行目`, ghFile: contentFile };
  });
  const errors = withPlace.filter((x) => x.level === "error");
  const warns = withPlace.filter((x) => x.level === "warn");
  const block = (title, list) => {
    if (!list.length) return;
    lines.push("", title);
    list.forEach((x, i) => {
      lines.push(`  ${i + 1}. ${x.where}`);
      lines.push(`     ${x.message}`);
      if (x.fix) lines.push(`     直し方: ${x.fix}`);
      if (x.path) lines.push(`     （項目の場所: ${x.path}）`);
    });
  };
  block(`エラー ${errors.length} 件（直すまで公開できません）`, errors);
  block(`注意 ${warns.length} 件（公開はできますが、確認をおすすめします）`, warns);
  if (inActions()) {
    for (const x of withPlace) {
      const kind = x.level === "error" ? "error" : "warning";
      lines.push(`::${kind} file=${x.ghFile}${x.line ? `,line=${x.line}` : ""}::${oneLine(x.message)}${x.fix ? ` 直し方: ${oneLine(x.fix)}` : ""}`);
    }
  }
  return { text: lines.join("\n"), errors: errors.length, warns: warns.length };
}

export function formatSyntaxError(e, contentFile = "content.js") {
  const lines = [
    "",
    "エラー 1 件（直すまで公開できません）",
    `  1. ${contentFile} の ${e.line} 行目（左から ${e.col} 文字目あたり）`,
    `     書き方の誤りで、content.js を読み取れません: ${e.message}`,
  ];
  if (e.hint) lines.push(`     直し方: ${e.hint}`);
  lines.push("     ※ 誤りは、この行かその少し前にあることが多いです。");
  if (inActions()) lines.push(`::error file=${contentFile},line=${e.line},col=${e.col}::${oneLine(e.message)}${e.hint ? ` 直し方: ${oneLine(e.hint)}` : ""}`);
  return lines.join("\n");
}
