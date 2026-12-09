// Google AdSense の設定の読み取り（純粋な関数。テスト: tests/adsense.test.mjs）。
// 運営者の指示 2026-12-09「Google AdSense 導入・審査対策」。方針: docs/ads/ADSENSE_PLAN.md
//
// 設定はビルド時の環境変数だけで行う（リポジトリにIDを書かない・捏造しない）:
//   NEXT_PUBLIC_ADSENSE_CLIENT … サイト運営者 ID（ca-pub- ＋ 16 桁）。これだけ設定すると「サイトの確認」用の
//                                 <meta name="google-adsense-account"> と ads.txt が出る。広告は出ない
//   NEXT_PUBLIC_ADSENSE_MODE   … off（既定）／manual（広告枠だけ）／auto（自動広告だけ）／both（両方）。
//                                 **審査に通るまで off のまま**（承認前に広告を有効にしない）
//   NEXT_PUBLIC_ADSENSE_SLOTS  … 広告ユニット ID。「枠の名前=数字」をカンマ区切り（例 work-after-downloads=1234567890）

export type AdSenseMode = "off" | "manual" | "auto" | "both";

export type AdSenseEnv = {
  client: string | null; // 正しい形式のときだけ
  mode: AdSenseMode;
  slots: Record<string, string>; // 枠の名前 → 広告ユニット ID（数字だけ）
};

const CLIENT_RE = /^ca-pub-\d{16}$/;
const SLOT_RE = /^\d{6,}$/;
const MODES: readonly AdSenseMode[] = ["off", "manual", "auto", "both"];

export function parseAdSenseEnv(env: { client?: string; mode?: string; slots?: string }): AdSenseEnv {
  const client = (env.client ?? "").trim();
  const modeRaw = (env.mode ?? "").trim().toLowerCase();
  const slots: Record<string, string> = {};
  for (const pair of (env.slots ?? "").split(",")) {
    const [k, v] = pair.split("=").map((s) => (s ?? "").trim());
    if (k && v && /^[a-z0-9-]+$/.test(k) && SLOT_RE.test(v)) slots[k] = v;
  }
  const valid = CLIENT_RE.test(client);
  return {
    client: valid ? client : null,
    // ID が無いのに広告を有効にはしない
    mode: valid && (MODES as readonly string[]).includes(modeRaw) ? (modeRaw as AdSenseMode) : "off",
    slots,
  };
}

/** 手動の広告枠を配信するか */
export const manualAdsOn = (e: AdSenseEnv) => e.mode === "manual" || e.mode === "both";
/** 自動広告（ページ全体に広告コードを読み込む）を使うか */
export const autoAdsOn = (e: AdSenseEnv) => e.mode === "auto" || e.mode === "both";

/** ads.txt の中身（AdSense 公式の形式）。ID が無ければ null（架空の行を公開しない） */
export function buildAdsTxt(client: string | null): string | null {
  if (!client || !CLIENT_RE.test(client)) return null;
  return `google.com, ${client.replace(/^ca-/, "")}, DIRECT, f08c47fec0942fa0\n`;
}

/** パス（/ja/legal/privacy/ など）が自動広告を出さないページか。言語の部分は無視して比べる */
export function isAdExcludedPath(pathname: string, excluded: readonly string[]): boolean {
  const p = pathname.replace(/^\/[a-z]{2}(?=\/|$)/, "") || "/";
  return excluded.some((x) => p === x || p.startsWith(x));
}
