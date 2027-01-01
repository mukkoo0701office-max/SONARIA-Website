"""「楽譜を探す」の写真（青い布・弓・楽譜）の、崩れていた譜面だけを本物の譜面に替える（2026-12-26 運営者の指示）。
実行: python3 assets/photos/build_score_card.py（リポジトリのルートで。Pillow と numpy だけ）

- 元の写真 score-card-original.jpg は生成 AI の絵で、譜面と文字が読めない記号になっていた。紙・弓・布・影・ぼけは元の写真のまま使う
- はめ込む譜面: ブラームス ヴァイオリン・ソナタ第1番 ト長調《雨の歌》Op.78 のヴァイオリンのパート譜 1 ページ目。
  N. Simrock（ベルリン）1880 年の初版（作曲者は 1897 年没・校訂者なし）。サイトに載せている PDF
  （brahms-violin-sonatas の第1番）の 31 ページ目を 400dpi で書き出した物が score-card/ の PNG
- やり方: ①元の譜面のインクだけを消し、周りの紙の色で埋める ②紙の 2 辺の傾きから遠近を求め、本物の譜面を同じ面に置く
  ③奥ほどぼかし、弓より奥に重ね、紙の明るさに掛け合わせる。譜面は描き起こさない（AI に描かせるとまた崩れる）
- 譜面が読めるよう、幅 1600（元の 2 倍）で出す
出力: frontend/public/images/site/home-card-scores(-640).jpg / .webp
"""

from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[2]
PHOTO = ROOT / "assets" / "photos" / "score-card-original.jpg"
SHEET = ROOT / "assets" / "photos" / "score-card" / "brahms-op78-violin-simrock-1880-p1.png"
OUT = ROOT / "frontend" / "public" / "images" / "site"
S = 2  # 元の写真に対する出力の倍率
W = 560.0  # 紙の上の辺の近くでの、譜面のページの幅（元の写真の画素）
OX, OY = 43.0, -4.0  # 紙の角からの、譜面のページの位置


def gauss(a, s):
    if s <= 0:
        return a
    r = int(3 * s + 1)
    k = np.exp(-np.arange(-r, r + 1) ** 2 / (2 * s * s))
    k /= k.sum()
    for ax in (0, 1):
        p = [(0, 0)] * a.ndim
        p[ax] = (r, r)
        b = np.pad(a, p, mode="edge")
        out = np.zeros_like(a)
        for i, w in enumerate(k):
            sl = [slice(None)] * a.ndim
            sl[ax] = slice(i, i + a.shape[ax])
            out += w * b[tuple(sl)]
        a = out
    return a


def disc(a, r, fn):
    out = a.copy()
    for dy in range(-r, r + 1):
        for dx in range(-r, r + 1):
            if (dx or dy) and dx * dx + dy * dy <= r * r + 1:
                h, w = a.shape[:2]
                y0, y1 = max(0, dy), min(h, h + dy)
                x0, x1 = max(0, dx), min(w, w + dx)
                out[y0:y1, x0:x1] = fn(out[y0:y1, x0:x1], a[y0 - dy : y1 - dy, x0 - dx : x1 - dx])
    return out


def poly(pts, size, z=1, ss=4):
    m = Image.new("L", (size[0] * z * ss, size[1] * z * ss), 0)
    ImageDraw.Draw(m).polygon([(x * z * ss, y * z * ss) for x, y in pts], fill=255)
    return np.asarray(m.resize((size[0] * z, size[1] * z), Image.BOX), dtype=np.float32) / 255


# 元の写真の上での形（画素）。BOW: 弓の外側、GAP: 棹と毛のすき間、PAPER: いちばん上の紙、SAFE: 紙の縁の色を残す内側、TOUCH: 元の譜面が弓に接していた所
BOW = [
    (230, 322),
    (280, 271.5),
    (300, 250),
    (310, 240),
    (320, 229),
    (330, 216),
    (340, 203),
    (350, 192),
    (360, 180.5),
    (370, 171.5),
    (380, 165.5),
    (390, 161),
    (400, 157),
    (410, 154),
    (420, 151),
    (430, 148),
    (440, 145),
    (450, 142),
    (460, 138.5),
    (470, 135),
    (480, 131),
    (490, 127),
    (500, 122.5),
    (510, 118),
    (518, 114.5),
    (520, 117),
    (519.5, 130),
    (519, 150),
    (513, 153),
    (508, 160),
    (503, 168),
    (500, 175),
    (496, 181),
    (494, 185),
    (492, 197),
    (490, 204),
    (486.5, 211),
    (479, 218),
    (468.5, 228.5),
    (458.5, 238),
    (450, 246),
    (440, 254),
    (430, 263),
    (420, 271.5),
    (410, 280),
    (400, 289),
    (390, 299),
    (380, 309),
    (370, 318),
    (350, 340),
    (300, 390),
    (200, 480),
]
GAP = [
    (336, 270),
    (340, 262),
    (350, 252),
    (360, 240),
    (364, 231),
    (368, 222),
    (380, 216),
    (400, 214),
    (420, 216),
    (430, 219),
    (420, 229),
    (410, 239),
    (400, 249.5),
    (390, 259),
    (380, 268),
    (370, 278),
    (360, 287),
    (357, 290),
]
PAPER = [(231, 167), (625, 0), (800, 0), (800, 534), (612, 534), (500, 425), (400, 333), (306, 243)]
SAFE = [(243, 168), (300, 143), (625, 6), (640, 0), (800, 0), (800, 534), (626, 534), (510, 424), (410, 333), (316, 243)]
TOUCH = [
    (329, 182, 347, 209),
    (350, 166, 367, 192),
    (368, 158, 392, 172),
    (430, 134, 462, 144),
    (484, 190, 502, 232),
    (452, 214, 492, 240),
    (518, 110, 534, 158),
]
im = Image.open(PHOTO).convert("RGB")
A = np.asarray(im, dtype=np.float32)
sz = im.size
bow = poly(BOW, sz) * (1 - poly(GAP, sz))
paper = (poly(PAPER, sz) > 0.5) & (bow < 0.02)


def clean(valid, r, thr, grow):
    """譜面のインクだけを消し、周りの紙の色・影で埋める"""
    v = valid[..., None]
    hi = disc(np.where(v, A, 0), r, np.maximum)
    cl = disc(np.where(v, hi, 255), r, np.minimum)
    m = valid.astype(np.float32)
    g = gauss(np.where(v, cl, 0) * 1.0, 2.5) / np.maximum(gauss(m, 2.5), 1e-3)[..., None]
    ink = valid & ((g - A).mean(-1) > thr)
    return g, disc(ink.astype(np.float32), grow, np.maximum) * valid


_, mask = clean(paper, 7, 4.5, 3)
# 埋める色は、インクの無い所の紙から取る（近くに紙が少ない所ほど広く見る）
bare = (paper & (mask < 0.5)).astype(np.float32)
g = np.zeros_like(A)
left = np.ones_like(bare)
for s_ in (3, 6, 12, 24):
    c_ = gauss(bare, s_)
    t_ = left * np.clip((c_ - 0.05) / 0.25, 0, 1)
    g += gauss(A * bare[..., None], s_) / np.maximum(c_, 1e-4)[..., None] * t_[..., None]
    left -= t_
g += gauss(A * bare[..., None], 24) / np.maximum(gauss(bare, 24), 1e-4)[..., None] * left[..., None]
mask *= poly(SAFE, sz)
# 弓の縁は、元の譜面が弓にかかっていた所だけを消す（縁の影は残す）
near = disc((bow > 0.02).astype(np.float32), 5, np.maximum)
ok = np.zeros_like(near)
for x0, y0, x1, y1 in TOUCH:
    ok[y0:y1, x0:x1] = 1
stick = np.zeros_like(near)
stick[:215, :464] = 1  # 棹の上の縁は、なめらかに重ねる
raw = mask * np.maximum(1 - near, ok)
mask = raw * (1 - (bow > 0.02))
edge = disc(raw, 2, np.maximum) * stick * ok * np.clip(1 - gauss(bow, 0.6) * 1.15, 0, 1)
# 弓と毛のすき間（影の中）は、影の移り変わりを残すため細かく埋める
gap = paper & (poly(GAP, sz) > 0.5)
gg, gm = clean(gap, 6, 5, 2)
box = np.zeros_like(near)
box[221:256, 365:415] = 1
gm *= gauss(box, 1.2)
g = np.where(gap[..., None], gg, g)
mask = np.where(gap, gm, mask)
f = np.clip(gauss(mask, 0.6) * 1.4, 0, 1) * (paper | (mask > 0))
f = np.where(edge > 0, edge, f)
far = 1 - np.clip(gauss(disc(np.maximum((bow > 0.02).astype(np.float32), 1 - poly(SAFE, sz)), 10, np.maximum), 5), 0, 1)
rng = np.random.default_rng(78)
n = gauss(rng.normal(size=A.shape[:2]).astype(np.float32), 0.8)
n = n / n.std() * 1.1
B = A * (1 - f[..., None]) + (g + n[..., None]) * f[..., None]
# 毛の右の縁は、元の音符がかかっていたので組み直す（すぐ内側の毛の色・元と同じ柔らかい縁・紙に落ちる薄い影）
hair = gauss(bow, 1.0)[..., None]
inner = np.roll(A, (4, 5), (0, 1))
hair_color = np.where(gauss(bow, 2.5)[..., None] > 0.93, A, inner)
shade = 1 - 0.10 * gauss(np.roll(bow, (3, 3), (0, 1)), 3)[..., None]
d = np.zeros_like(near)
d[193:237, 463:502] = 1
d = gauss(d, 1.5)[..., None]
B = B * (1 - d) + (g * shade * (1 - hair) + hair_color * hair) * d
d = np.zeros_like(near)
d[114:152, 516:523] = 1
d = gauss(d, 0.8)[..., None]
B = B * (1 - d) + gauss(B, 0.9) * d
# 消し跡のむらだけをならす（紙の大きな明るさ・細かい粒は残す）
m = (poly(PAPER, sz) > 0.5) & (bow < 0.02)
mf = m.astype(np.float32)


def low(s_):
    return gauss(B * mf[..., None], s_) / np.maximum(gauss(mf, s_), 1e-3)[..., None]


B = B + (low(16) - low(2.5)) * far[..., None] * 0.85
# 弓先の白い板に透けていた五線だけをならす
tip = poly([(500, 128), (518, 117), (517.5, 149), (512, 152), (500, 170), (498, 150)], sz)
gt, mt = clean(tip > 0.5, 4, 1.5, 1)
ft = gauss(mt, 0.8)[..., None] * tip[..., None]
B = B * (1 - ft) + gt * ft
# --- 本物の譜面を紙の面に置く
V1 = np.array([2700.0, -870, 1])
V2 = np.array([-2300.0, -2270, 1])
C = np.array([231.0, 167, 1])
c = np.array([400, 267])
f2 = -((V1[:2] - c) @ (V2[:2] - c))
n1 = np.sqrt(((V1[:2] - c) ** 2).sum() / f2 + 1)
n2 = np.sqrt(((V2[:2] - c) ** 2).sum() / f2 + 1)
sheet = Image.open(SHEET).convert("L")
sw, sh = sheet.size
# 上の辺で W 画素ぶん（角の近く）がページの幅
a = 1 / np.hypot(*(V1 - C)[:2])
b = -a * n1 / n2
H = np.stack([a * V1, b * V2, C], 1)
k = W / sw
H = H @ np.array([[k, 0, OX], [0, k, OY], [0, 0, 1]])
Z = S * 2  # 出力の 2 倍で置いてから縮める
Hz = np.diag([Z, Z, 1]) @ H
Hi = np.linalg.inv(Hz)
Hi /= Hi[2, 2]
warp = sheet.transform((sz[0] * Z, sz[1] * Z), Image.PERSPECTIVE, Hi.ravel()[:8], Image.BICUBIC, fillcolor=255)
ink = 1 - np.asarray(warp.resize((sz[0] * S, sz[1] * S), Image.BOX), dtype=np.float32) / 255
yy, xx = np.mgrid[0 : sz[1] * S, 0 : sz[0] * S].astype(np.float32) / S
sig = 0.40 + 1.0 * np.clip((185 - yy) / 185, 0, 1) ** 1.2  # 元の写真のぼけ（奥ほど大きい。元の画素）
lv = [0.0, 0.3, 0.5, 0.75, 1.0, 1.4]
st = [gauss(ink, s * S) for s in lv]
ink2 = np.zeros_like(ink)
for i in range(len(lv) - 1):
    t = np.clip((sig - lv[i]) / (lv[i + 1] - lv[i]), 0, 1)
    sel = (sig >= lv[i]) & (sig < lv[i + 1] + 1e-6)
    ink2 = np.where(sel, st[i] * (1 - t) + st[i + 1] * t, ink2)
base = np.asarray(Image.fromarray(np.clip(B, 0, 255).astype(np.uint8)).resize((sz[0] * S, sz[1] * S), Image.LANCZOS), dtype=np.float32)
vis = (1 - gauss(poly(BOW, sz, S) * (1 - poly(GAP, sz, S)), 0.8 * S)) * poly(PAPER, sz, S)
al = np.clip(ink2 * 1.12, 0, 1) * vis * 0.90
tone = np.array([46, 44, 46], np.float32) / 255  # 元の譜面のインクの色
res = base * (1 - al[..., None]) + base * tone * al[..., None]
photo = Image.fromarray(np.clip(res, 0, 255).astype(np.uint8))
for w in (640, photo.width):
    r = photo if w == photo.width else photo.resize((w, round(photo.height * w / photo.width)), Image.LANCZOS)
    suffix = "" if w == photo.width else f"-{w}"
    r.save(OUT / f"home-card-scores{suffix}.jpg", quality=82, optimize=True, progressive=True)
    r.save(OUT / f"home-card-scores{suffix}.webp", quality=80, method=6)
    print("home-card-scores", r.size)
