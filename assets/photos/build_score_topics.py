#!/usr/bin/env python3
"""楽譜検索の「編成から選ぶ」バナーの写真を作る（2026-12-24 運営者の指示。docs/decisions/0027）。

元は旧サイト（https://www.mukkoo0701music.jp/）の楽譜ライブラリの入口の画像（score-topics/old-*.jpg。ci/old-site-images で集めた物）。
元の画像は題字が焼き込まれていて、つづりの誤りもある。チェロの画像には人物の顔がある。そのため、楽器の部分だけを取り出す。
- ヴァイオリン：同じ写真が明るい地と暗い地の両方にあるので、2つの差から透明度を求めて切り抜く
- チェロ：楽器と弓だけを手でなぞって切り抜く（人物は顔も手も入れない。元の画像も、顔より下だけを置く）
- ピアノ：題字にかからない左側の鍵盤だけを切り取る
使い方: python3 assets/photos/build_score_topics.py （Pillow と numpy だけ）
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageEnhance

HERE = Path(__file__).resolve().parent
SRC = HERE / "score-topics"
OUT = HERE.parent.parent / "frontend/public/images/site"


def load(name: str) -> np.ndarray:
    return np.asarray(Image.open(SRC / name).convert("RGB")).astype(float)


def backdrop(img: np.ndarray, left=(40, 58), right=(196, 214)) -> np.ndarray:
    """楽器の左右の何もない所から、地の色を行ごとに推定する"""

    def smooth(v: np.ndarray) -> np.ndarray:
        p = np.pad(v, ((7, 7), (0, 0)), "edge")
        return np.stack([np.convolve(p[:, c], np.ones(15) / 15, "valid") for c in range(3)], 1)

    a = smooth(img[:, left[0] : left[1]].mean(1))
    b = smooth(img[:, right[0] : right[1]].mean(1))
    xa, xb = sum(left) / 2, sum(right) / 2
    t = ((np.arange(img.shape[1]) - xa) / (xb - xa))[None, :, None]
    return a[:, None] * (1 - t) + b[:, None] * t


def largest_region(mask: np.ndarray) -> np.ndarray:
    """いちばん大きいひと続きの部分だけを残す（影や圧縮のごみを除く）"""
    h, w = mask.shape
    seen = np.zeros_like(mask, dtype=bool)
    best: list[tuple[int, int]] = []
    for sy, sx in zip(*np.nonzero(mask)):
        if seen[sy, sx]:
            continue
        seen[sy, sx] = True
        stack, region = [(sy, sx)], []
        while stack:
            y, x = stack.pop()
            region.append((y, x))
            for ny, nx in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= ny < h and 0 <= nx < w and mask[ny, nx] and not seen[ny, nx]:
                    seen[ny, nx] = True
                    stack.append((ny, nx))
        if len(region) > len(best):
            best = region
    out = np.zeros_like(mask, dtype=bool)
    ys, xs = zip(*best)
    out[list(ys), list(xs)] = True
    return out


def violin() -> Image.Image:
    dark, lights = load("old-violin-dark.jpg"), [load("old-violin-light-a.jpg"), load("old-violin-light-b.jpg")]
    bd = backdrop(dark)
    alpha = np.mean([1 - (i - dark).mean(2) / np.maximum((backdrop(i) - bd).mean(2), 1) for i in lights], 0)
    alpha = np.clip((alpha - 0.08) / 0.82, 0, 1)
    core = largest_region(alpha > 0.5)
    near = core.copy()  # 輪郭のぼかし 1px ぶんだけ広げる
    near[1:] |= core[:-1]
    near[:-1] |= core[1:]
    near[:, 1:] |= core[:, :-1]
    near[:, :-1] |= core[:, 1:]
    alpha = np.where(near, alpha, 0)
    a3 = np.maximum(alpha, 0.05)[..., None]
    rgb = np.mean([(i - (1 - alpha[..., None]) * backdrop(i)) / a3 for i in [dark, *lights]], 0)
    # 糸巻きと弦の青・紫のにじみ（元の圧縮のごみ）を灰色に戻す
    noisy = rgb[..., 2] > rgb[..., 0] + 12
    rgb[noisy] = rgb[noisy].mean(1, keepdims=True)
    out = Image.fromarray(np.dstack([np.clip(rgb, 0, 255), alpha * 255]).round().astype("uint8"), "RGBA")
    return out.crop(out.getchannel("A").getbbox())


# 位置は旧サイトの画像（548×308）の座標。置いてあるのは上の 80px（顔）を除いた物なので、CELLO_TOP を引いて使う
CELLO_TOP = 80
CELLO_BODY = [
    (131, 97), (119.5, 110), (111.5, 120), (106, 130), (102.5, 140), (100.7, 150), (100.4, 160), (102, 170), (103.2, 180), (101.5, 187), (97, 194),
    (98, 196), (104, 194.5), (110, 197), (113.8, 203), (116, 210), (115.6, 220), (113.2, 230), (110, 240), (105.5, 250), (99, 259), (92.5, 265), (84, 270), (75, 272.3), (69, 272),
    (67.7, 275), (69.2, 282), (67.3, 292), (62.5, 302), (57, 309), (296, 309), (291.3, 300), (289.8, 290), (291.2, 283), (293, 277), (291.5, 271.5),
    (285, 273.8), (277, 273.3), (270, 270.5), (262.5, 265.5), (256.5, 260), (250.8, 250), (247, 240), (244.8, 230), (243.6, 220), (243.4, 210), (245, 200), (249, 192.5), (256, 187), (263, 184.6), (268.6, 187.5),
    (268.4, 183), (264.5, 179.5), (262.8, 172), (264.5, 164), (268, 156), (270.8, 149), (271.2, 140), (270.6, 130), (269.3, 120), (266, 110), (262, 104), (256, 97),
]  # fmt: skip
CELLO_BOW = [([(60, 236), (100, 219), (150, 196), (200, 170.5), (271, 134.5), (300, 120.5), (340, 99)], 5.0), ([(60, 251.3), (100, 231.5), (150, 207.5), (185, 190.5), (270, 147), (300, 133), (340, 113.5)], 3.6)]


def cello() -> Image.Image:
    s = 8
    img = Image.open(SRC / "old-cello-lower.png").convert("RGB")
    big = Image.new("L", (img.width * s, img.height * s), 0)
    d = ImageDraw.Draw(big)
    d.polygon([(x * s, (y - CELLO_TOP) * s) for x, y in CELLO_BODY], fill=255)
    for pts, width in CELLO_BOW:
        d.line([(x * s, (y - CELLO_TOP) * s) for x, y in pts], fill=255, width=int(width * s), joint="curve")
    alpha = np.asarray(big.resize(img.size, Image.Resampling.BOX)).astype(float)
    # 弓の先は写真の端で切れているので、胴から離れるほど薄くして消す
    fade = np.clip((330 - np.arange(img.width)) / 50, 0, 1)
    alpha *= np.where(np.arange(img.width) > 280, fade, 1)[None]
    rgb = np.asarray(ImageEnhance.Brightness(img).enhance(1.35))
    out = Image.fromarray(np.dstack([rgb, alpha.round()]).astype("uint8"), "RGBA")
    # 上（棹を押さえる手と顔）と左（弓を持つ手）は、バナーの端で切れる所までにする
    return out.crop((78, 98 - CELLO_TOP, 330, 308 - CELLO_TOP))


def piano() -> Image.Image:
    img = Image.open(SRC / "old-piano.jpg").convert("RGB").crop((0, 128, 262, 300))
    return ImageEnhance.Brightness(img).enhance(1.12)


def main() -> None:
    for name, im in (("score-topic-violin", violin()), ("score-topic-cello", cello()), ("score-topic-piano", piano())):
        path = OUT / f"{name}.webp"
        im.save(path, "WEBP", quality=90, method=6, exact=False)
        print(path.name, im.size, path.stat().st_size)


if __name__ == "__main__":
    main()
