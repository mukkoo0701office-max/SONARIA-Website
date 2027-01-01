import type { SiteImage } from "@/data/images";
import { toolPaths } from "@/data/tools";

// 管理人のページ（/about/#inventions）の「発明品」（2026-12-30 運営者の指示。docs/decisions/0039・0040・0043）。
// 並び順はこの配列の順。作品を足すときは、ここに 1 つ、辞書（dictionaries の inventions.items）に 6 言語、
// public/images/site/ に画像 3 枚（横長 16:9・スマホ用の正方形・小窓 360×270）を足す
export type InventionKey = "pyokoMinimal" | "pyokoMetro" | "pyokoSynth" | "metronome";

export type Invention = {
  key: InventionKey;
  /** 言語より後ろのパス。staticPage のときは public/ からのパス */
  path: string;
  /** public/ に置いた静的なページ（Next.js のページではない）。?from=<言語> を付け、向こうの「戻る」を来た言語のページに合わせる */
  staticPage?: boolean;
  image: SiteImage;
  thumbSrc: string;
};

export const inventions: readonly Invention[] = [
  {
    // 元は Claude のページ。写し方・差し替え方は tools/pyoko-minimal/README.md
    key: "pyokoMinimal",
    path: "/play/pyoko-minimal/",
    staticPage: true,
    image: { src: "/images/site/invention-pyoko-minimal.jpg", srcMobile: "/images/site/invention-pyoko-minimal-sp.jpg", width: 1280, height: 720 },
    thumbSrc: "/images/site/invention-thumbs/pyoko-minimal.jpg",
  },
  {
    // 元は Claude のページ。写し方・差し替え方は tools/pyoko-metro/README.md
    key: "pyokoMetro",
    path: "/play/pyoko-metro/",
    staticPage: true,
    image: { src: "/images/site/invention-pyoko-metro.jpg", srcMobile: "/images/site/invention-pyoko-metro-sp.jpg", width: 1280, height: 720 },
    thumbSrc: "/images/site/invention-thumbs/pyoko-metro.jpg",
  },
  {
    // 元は Claude のページ。写し方・差し替え方は tools/pyoko-synth/README.md
    key: "pyokoSynth",
    path: "/play/pyoko-synth/",
    staticPage: true,
    image: { src: "/images/site/invention-pyoko-synth.jpg", srcMobile: "/images/site/invention-pyoko-synth-sp.jpg", width: 1280, height: 720 },
    thumbSrc: "/images/site/invention-thumbs/pyoko-synth.jpg",
  },
  {
    // 同じページの上半分はチューナーなので、メトロノームの見出しへ直に行く
    key: "metronome",
    path: `${toolPaths.tuner}#metronome-heading`,
    image: { src: "/images/site/invention-metronome.jpg", srcMobile: "/images/site/invention-metronome-sp.jpg", width: 1280, height: 720 },
    thumbSrc: "/images/site/invention-thumbs/metronome.jpg",
  },
];
