"use client";

import { usePathname } from "next/navigation";
import { isNoTrackingPath } from "@/lib/noTracking";

// 解析のタグとシェアボタンを、出さないページ（lib/noTracking.ts）では出さない。
// 静的書き出しでもページごとのパスで判定されるため、そのページの HTML にはタグが入らない
export default function TrackingGate({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  if (isNoTrackingPath(pathname)) return null;
  return <>{children}</>;
}
