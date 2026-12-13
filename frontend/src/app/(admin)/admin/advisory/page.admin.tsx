import AdminShell from "@/admin/AdminShell";
import AdvisoryView from "@/admin/views/AdvisoryView";

// 管理画面（プレビュー用ビルドのみ）。中身はログイン後にブラウザ側で描く（静的 HTML にデータを書き出さない）
// Web・AI 顧問の契約と広告枠（docs/payments/ADVISORY_DESIGN.md）
export default function Page() {
  return (
    <AdminShell>
      <AdvisoryView />
    </AdminShell>
  );
}
