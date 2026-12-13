"use client";

// 販売ページを開いたことを GA4 に送る（画面には何も出さない）。lib/salesFunnel.ts
import { useEffect } from "react";
import { trackSales, type SalesProduct } from "@/lib/salesFunnel";

export default function SalesViewTracker({ product }: { product: SalesProduct }) {
  useEffect(() => {
    trackSales("view", product);
  }, [product]);
  return null;
}
