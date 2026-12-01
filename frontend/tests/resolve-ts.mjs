// テストでは TypeScript を直接読み込む（--experimental-strip-types）。
// アプリのコードは拡張子なしで隣のファイルを読み込むため（Next.js の書き方）、見つからないときだけ .ts を補う
import { register } from "node:module";

register(
  "data:text/javascript," +
    encodeURIComponent(`
export async function resolve(specifier, context, next) {
  try {
    return await next(specifier, context);
  } catch (e) {
    if (/^\\.{1,2}\\//.test(specifier) && !/\\.[a-z]+$/.test(specifier)) return next(specifier + ".ts", context);
    throw e;
  }
}`),
);
