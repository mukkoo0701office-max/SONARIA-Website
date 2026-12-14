"use client";
// 市区町村のデータを読むフック（1 回のページ表示で 1 回だけ読む。lib/places/areas.ts の loadPlaces を共有する）
import { useEffect, useState } from "react";
import { loadPlaces, type PlacesData } from "./areas";

export function usePlaces(): PlacesData | null {
  const [data, setData] = useState<PlacesData | null>(null);
  useEffect(() => {
    let alive = true;
    loadPlaces().then((d) => {
      if (alive) setData(d);
    });
    return () => {
      alive = false;
    };
  }, []);
  return data;
}
