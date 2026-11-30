import AdminShell from "@/admin/AdminShell";
import TourView from "@/admin/tour/TourView";

// 管理画面（プレビュー用ビルドのみ）: ツアー（体験）。生徒の画面と管理人の画面を並べて、レッスン予約の流れを見せる
export default function Page() {
  return (
    <AdminShell>
      <TourView />
    </AdminShell>
  );
}
