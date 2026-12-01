import { Suspense } from "react";
import AdminShell from "@/admin/AdminShell";
import ReceiptView from "@/admin/lessons/ReceiptView";

// 管理画面（プレビュー用ビルドのみ）。領収書の印刷画面。中身はログイン後にブラウザ側で描く
export default function Page() {
  return (
    <AdminShell>
      <Suspense>
        <ReceiptView />
      </Suspense>
    </AdminShell>
  );
}
