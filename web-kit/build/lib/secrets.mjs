// 秘密情報（API キー・トークン・秘密鍵など）らしい文字列を探す。
// ホームページは誰でも見られる場所に公開されるため、こうした文字列が 1 つでもあれば検査を失敗にする。
import fs from "node:fs";
import path from "node:path";

// 形がはっきりしているものだけを探す（ふつうの文章を誤って止めないため）
const PATTERNS = [
  { name: "秘密鍵", re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/ },
  { name: "AWS のアクセスキー", re: /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/ },
  { name: "GitHub のトークン", re: /\b(?:gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{40,})\b/ },
  { name: "Stripe の秘密キー", re: /\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b/ },
  { name: "OpenAI・Anthropic などの API キー", re: /\bsk-(?:ant-|proj-)?[A-Za-z0-9_-]{32,}\b/ },
  { name: "Google の API キー", re: /\bAIza[0-9A-Za-z_-]{35}\b/ },
  { name: "Slack のトークン", re: /\bxox[abposr]-[A-Za-z0-9-]{10,}\b/ },
  { name: "Cloudflare などの API トークン（項目名から推定）", re: /\b(?:api[_-]?key|api[_-]?token|secret|password|passwd|access[_-]?token|auth[_-]?token|client[_-]?secret)\b["']?\s*[:=]\s*["'][^"'\s]{12,}["']/i },
];

const SKIP_DIRS = new Set([".git", "node_modules", "dist", "images"]);
const TEXT_EXT = /\.(m?js|cjs|json|ya?ml|toml|md|txt|html?|css|svg|env|ini|cfg|sh)$|^\.env/i;

/** 文字列の中から探す。見つかったら { name, line } の一覧 */
export function findSecrets(text) {
  const out = [];
  const lines = text.split("\n");
  lines.forEach((line, idx) => {
    for (const p of PATTERNS) if (p.re.test(line)) out.push({ name: p.name, line: idx + 1 });
  });
  return out;
}

/** リポジトリの中の文字のファイルを全部調べる（写真・dist・node_modules は除く） */
export function scanRepo(root) {
  const found = [];
  (function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.isDirectory()) { if (!SKIP_DIRS.has(ent.name)) walk(path.join(dir, ent.name)); continue; }
      if (!TEXT_EXT.test(ent.name)) continue;
      const file = path.join(dir, ent.name);
      if (fs.statSync(file).size > 2 * 1024 * 1024) continue;
      for (const f of findSecrets(fs.readFileSync(file, "utf8"))) found.push({ file: path.relative(root, file), ...f });
    }
  })(root);
  return found;
}
