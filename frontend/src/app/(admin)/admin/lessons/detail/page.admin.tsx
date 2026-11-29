import { Suspense } from "react";
import AdminShell from "@/admin/AdminShell";
import LessonRequestDetailView from "@/admin/lessons/LessonRequestDetailView";

// 管理画面（プレビュー用ビルドのみ）。中身はログイン後にブラウザ側で描く（静的 HTML にデータを書き出さない）
export default function Page() {
  return (
    <AdminShell>
      <Suspense>
        <LessonRequestDetailView />
      </Suspense>
    </AdminShell>
  );
}
