import { Suspense } from "react";
import AdminShell from "@/admin/AdminShell";
import RevenueView from "@/admin/revenue/RevenueView";

// 管理画面「収益」。中身はログイン後にブラウザ側で描く（静的 HTML にデータを書き出さない）
export default function Page() {
  return (
    <AdminShell>
      <Suspense>
        <RevenueView />
      </Suspense>
    </AdminShell>
  );
}
