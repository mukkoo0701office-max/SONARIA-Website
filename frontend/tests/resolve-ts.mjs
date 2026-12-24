// テストでは TypeScript を直接読み込む（--experimental-strip-types）。
// アプリのコードは拡張子なしで隣のファイルを読み込むため（Next.js の書き方）、見つからないときだけ .ts を補う。
// 「@/」（tsconfig の paths。src/ を指す）も src/ のファイルとして読み込む。
// JSON は、アプリのコードが with { type: "json" } を付けずに読み込んでいても読めるようにする（公開中の作品の一覧 catalog.ts をテストで使うため）
import { register } from "node:module";

const SRC = new URL("../src/", import.meta.url).href;

register(
  "data:text/javascript," +
    encodeURIComponent(`
const SRC = ${JSON.stringify(SRC)};
export async function resolve(specifier, context, next) {
  if (specifier.startsWith("@/")) {
    const url = SRC + specifier.slice(2);
    for (const cand of [url, url + ".ts", url + "/index.ts"]) {
      try {
        return await next(cand, context);
      } catch {}
    }
  }
  try {
    return await next(specifier, context);
  } catch (e) {
    if (/^\\.{1,2}\\//.test(specifier) && !/\\.[a-z]+$/.test(specifier)) return next(specifier + ".ts", context);
    throw e;
  }
}
export async function load(url, context, next) {
  if (url.endsWith(".json")) return next(url, { ...context, format: "json", importAttributes: { type: "json" } });
  return next(url, context);
}`),
);
