"use client";

import { useEffect, useState } from "react";
import { useAdmin } from "../AdminContext";
import { buttonDanger, Card } from "../ui";

// テスト送信のデータ（Claude が GitHub Actions から送ったもの・ツアーで送ったもの）の件数と削除。削除は確認のうえ管理人が押したときだけ
export default function TestDataCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const { t, repo } = useAdmin();
  const c = t.prices.testData;
  const [counts, setCounts] = useState<{ submissions: number; students: number; requests: number } | null>(null);
  const [msg, setMsg] = useState("");
  const load = () => repo?.testDataCounts().then(setCounts, () => setCounts(null));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [repo, refreshKey]);
  const total = counts ? counts.submissions + counts.students + counts.requests : 0;
  return (
    <Card title={c.title}>
      <div className="grid gap-2">
        <p className="text-[12px] text-muted">{c.help}</p>
        <p className="text-[14px] font-semibold tabular-nums">{counts ? c.counts(counts.submissions, counts.students, counts.requests) : "—"}</p>
        <button
          type="button"
          disabled={!total}
          className={`${buttonDanger} justify-self-start`}
          onClick={async () => {
            if (!repo || !window.confirm(c.confirm)) return;
            await repo.deleteTestData();
            setMsg(c.done);
            load();
          }}
        >
          {c.del}
        </button>
        {msg && <p role="status" className="text-[13px]">{msg}</p>}
      </div>
    </Card>
  );
}
