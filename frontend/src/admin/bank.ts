// 振込先の文面（返信メール・申込完了の画面・管理画面のプレビューで共通）
import type { BankAccount } from "./types";

export function bankLines(a: BankAccount, lang: "ja" | "en" = "ja"): string {
  if (lang === "en") {
    return [`Bank: ${a.bankName}`, `Branch: ${a.branchName}`, `Account type: ${a.accountType === "普通" ? "Ordinary (futsu)" : "Checking (toza)"}`, `Account number: ${a.accountNumber}`, `Account name: ${a.accountHolder}`].join("\n");
  }
  return [`銀行名：${a.bankName}`, `支店名：${a.branchName}`, `預金種別：${a.accountType}`, `口座番号：${a.accountNumber}`, `口座名義：${a.accountHolder}`].join("\n");
}
