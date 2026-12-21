import { Suspense } from "react";
import AdminShell from "@/admin/AdminShell";
import { MailSettingsView } from "@/admin/lessons/StudentsView";

// 管理画面（プレビュー用ビルドのみ）。メールの設定（文例・署名・自宅の場所・領収書の発行者）
export default function Page() {
  return (
    <AdminShell>
      <Suspense>
        <MailSettingsView />
      </Suspense>
    </AdminShell>
  );
}
