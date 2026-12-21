import { Suspense } from "react";
import AdminShell from "@/admin/AdminShell";
import { StudentSettingsView } from "@/admin/lessons/StudentsView";

// 管理画面（プレビュー用ビルドのみ）。生徒管理の設定（署名・自宅の場所・登録のお礼・領収書の発行者）
export default function Page() {
  return (
    <AdminShell>
      <Suspense>
        <StudentSettingsView />
      </Suspense>
    </AdminShell>
  );
}
