// いま使える支払い方法をサーバー（payment-config 関数）に聞く。
// 公開可能キーをサイトのビルドに埋め込まないので、設定の変更でサイトを作り直す必要がない。
// 取得できなければ「使えない」として扱う（払えるふりをしない）
import { submitEndpoint, supabaseRest } from "./submit";

import { parseConfig, UNAVAILABLE, type PaymentConfig } from "./paymentConfigRules";
export type { PaymentConfig };

export async function fetchPaymentConfig(): Promise<PaymentConfig> {
  const submit = submitEndpoint();
  if (!submit) return UNAVAILABLE;
  try {
    const res = await fetch(submit.replace(/\/submit$/, "/payment-config"), { cache: "no-store", headers: { apikey: supabaseRest()?.key ?? "" } });
    if (!res.ok) return UNAVAILABLE;
    return parseConfig(await res.json());
  } catch {
    return UNAVAILABLE;
  }
}
