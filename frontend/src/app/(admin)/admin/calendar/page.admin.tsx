import { Suspense } from "react";
import AdminShell from "@/admin/AdminShell";
import CalendarView from "@/admin/views/CalendarView";

// 管理画面（プレビュー用ビルドのみ）。中身はログイン後にブラウザ側で描く（静的 HTML にデータを書き出さない）
export default function Page() {
  return (
    <AdminShell>
      {/* 絞り込み・開く日などを URL のクエリから読む（useSearchParams）ため */}
      <Suspense>
        <CalendarView />
      </Suspense>
    </AdminShell>
  );
}
