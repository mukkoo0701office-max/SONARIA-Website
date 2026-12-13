"use client";

import { usePathname } from "next/navigation";
import { isNoTrackingPath } from "@/lib/noTracking";

// 解析のタグを、読み込まないページ（lib/noTracking.ts）では出さない。
// 静的書き出しでもページごとのパスで判定されるため、そのページの HTML にはタグが入らない
export default function TrackingGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  if (isNoTrackingPath(pathname)) return null;
  return <>{children}</>;
}
