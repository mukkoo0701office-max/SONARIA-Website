import AdminShell from "@/admin/AdminShell";
import ReactionsView from "@/admin/views/ReactionsView";

// 管理画面。中身はログイン後にブラウザ側で描く（静的 HTML にデータを書き出さない）
export default function Page() {
  return (
    <AdminShell>
      <ReactionsView />
    </AdminShell>
  );
}
