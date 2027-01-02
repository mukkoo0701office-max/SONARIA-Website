"""ホームページ制作の入口（/business/web/）のカードの写真を作る（2026-12-24 向山さんの依頼「内容1つに画像1枚。個人向けと企業向けの差が分かる、リアルな物」）。
実行: python3 assets/photos/build_web_entry_cards.py（リポジトリのルートで。Pillow と numpy、日本語の文字に IPA ゴシックの ipag.ttf が要る）

元の写真は、向山さんが ChatGPT で作った素材（素材 PR #283・claude-hub #524）。人物の顔・弦楽器の本体なし。
- web-entry-personal（個人向け）：自宅のピアノの部屋。パソコンの画面は、崩れた文字と予約の表が写っていたので、公開している見本サイト（/sample-site/school/）の実物に差し替える
- web-entry-company（企業・事業者向け）：楽器店の受付（2026-12-31 までは音楽教室の受付として使っていた写真。docs/decisions/0044）。奥に小部屋が並ぶ廊下を切り落とし、
  画面は修理と調整の受付の一覧に描き直し、予約票などの読めない文字を消す
- web-entry-ads（広告）：楽譜を探す人の手元。画面は、その人が使う STRAURA の楽譜検索（/scores/）の実物に差し替える（広告枠が出るのは検索の先の作品ページ）
顧問のカードは、相談の手元の写真（web-lp-consult。Muse の生成画像）をそのまま使うので、ここでは作らない。
screen-*.jpg は本番のページをブラウザで開いて撮ったもの（2026-12-24。screen-sample-school.jpg は 2027-01-01 に見本を個人の講師向けに替えたときの確認用の画面）。ページを作り替えたら撮り直して差し替える
出力: frontend/public/images/site/web-entry-*.jpg・.webp・-640.jpg・-640.webp（撮影情報なし）
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets" / "photos" / "web-entry"
OUT = ROOT / "frontend" / "public" / "images" / "site"
COMPANY_CROP = (28, 120, 1228, 795)  # 企業・事業者向けの写真で残す所（元の写真 1672×941 の px）
K = 4  # 画面をはめる所だけ 4 倍で描いて縮める（ふちのギザギザを消す）


def load(name: str) -> Image.Image:
    return Image.open(SRC / name).convert("RGB")


def coeffs(dst, src):
    """PIL の PERSPECTIVE 用。できあがりの座標（dst）から元の画像の座標（src）への変換"""
    a = []
    for (x, y), (u, v) in zip(dst, src):
        a.append([x, y, 1, 0, 0, 0, -u * x, -u * y])
        a.append([0, 0, 0, x, y, 1, -v * x, -v * y])
    b = np.array(src, dtype=np.float64).reshape(8)
    return np.linalg.solve(np.array(a, dtype=np.float64), b)


def put_screen(photo: Image.Image, shot: Image.Image, quad, light, soft: float) -> Image.Image:
    """写真の中の画面（quad：左上・右上・右下・左下）に shot をはめる。light は四隅の明るさ（元の写真の白い所の色）"""
    x0, y0 = (int(min(p[i] for p in quad)) - 4 for i in (0, 1))
    x1, y1 = (int(max(p[i] for p in quad)) + 5 for i in (0, 1))
    w, h = x1 - x0, y1 - y0
    sw, sh = shot.size
    # 元の画面の光の当たり方を残す（四隅の色を面でつなぐ）
    c = np.array(light, dtype=np.float32) / 255
    u = np.linspace(0, 1, sw, dtype=np.float32)[None, :, None]
    v = np.linspace(0, 1, sh, dtype=np.float32)[:, None, None]
    shade = (c[0] * (1 - u) + c[1] * u) * (1 - v) + (c[3] * (1 - u) + c[2] * u) * v
    lit = Image.fromarray(np.clip(np.asarray(shot, dtype=np.float32) * shade, 0, 255).astype(np.uint8))
    dst = [((x - x0) * K, (y - y0) * K) for x, y in quad]
    m = coeffs(dst, [(0, 0), (sw, 0), (sw, sh), (0, sh)])
    warped = lit.transform((w * K, h * K), Image.PERSPECTIVE, m, Image.BICUBIC).resize((w, h), Image.LANCZOS)
    if soft:
        warped = warped.filter(ImageFilter.GaussianBlur(soft))
    mask = Image.new("L", (w * K, h * K), 0)
    ImageDraw.Draw(mask).polygon(dst, fill=255)
    out = photo.copy()
    out.paste(warped, (x0, y0), mask.resize((w, h), Image.LANCZOS))
    return out


def erase_small_text(photo: Image.Image, areas, size: int = 7) -> Image.Image:
    """明るい紙の上の細い文字だけを消す（areas：多角形）。暗くて細い物を周りの明るさで埋めるので、紙のふちや形はぼけない"""
    mask = Image.new("L", photo.size, 0)
    d = ImageDraw.Draw(mask)
    for a in areas:
        d.polygon(a, fill=255)
    clean = photo.filter(ImageFilter.MaxFilter(size)).filter(ImageFilter.MinFilter(size)).filter(ImageFilter.GaussianBlur(0.8))
    return Image.composite(clean, photo, mask.filter(ImageFilter.GaussianBlur(1)))


def repair_board_screen() -> Image.Image:
    """店の受付の画面に出す、修理と調整の受付の一覧（1280×800）。文字は作業の名前だけ。人の名前・店の名前・金額は入れない"""
    w, h = 1280, 800
    img = Image.new("RGB", (w, h), (252, 253, 255))
    d = ImageDraw.Draw(img)
    path = "/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf"
    title, head, name, sub = (ImageFont.truetype(path, n) for n in (34, 31, 30, 24))
    ink, soft, line = (40, 56, 72), (92, 108, 124), (214, 223, 232)
    d.rectangle((0, 0, w, 74), fill=(31, 78, 121))  # 上の帯（サイトの深い青 #1F4E79）
    d.text((32, 38), "修理・調整の受付", font=title, fill=(255, 255, 255), anchor="lm")
    columns = [
        ("受付", (247, 215, 120), [("ヴァイオリン", "弓の毛替え"), ("チェロ", "弦の交換"), ("ビオラ", "駒の調整")]),
        ("見積もり", (150, 194, 235), [("ヴァイオリン", "割れの修理"), ("ピアノ", "鍵盤の修理")]),
        ("作業中", (190, 180, 232), [("チェロ", "魂柱の調整"), ("ヴァイオリン", "指板の削り"), ("弓", "巻き線の交換")]),
        ("お渡し", (164, 214, 160), [("ヴァイオリン", "弓の毛替え"), ("ビオラ", "弦の交換")]),
    ]
    gap = 20
    cw = (w - gap * 5) / 4
    for i, (label, color, cards) in enumerate(columns):
        x = gap + i * (cw + gap)
        d.rounded_rectangle((x, 96, x + cw, h + 20), radius=12, fill=(241, 245, 249))
        d.rounded_rectangle((x + 16, 118, x + 30, 150), radius=5, fill=color)
        d.text((x + 44, 135), label, font=head, fill=ink, anchor="lm")
        for k, (what, work) in enumerate(cards):
            y = 176 + k * 142
            d.rounded_rectangle((x + 14, y, x + cw - 14, y + 124), radius=10, fill=(255, 255, 255), outline=line, width=2)
            d.rounded_rectangle((x + 14, y, x + cw - 14, y + 12), radius=6, fill=color)
            d.text((x + 32, y + 48), what, font=name, fill=ink, anchor="lm")
            d.text((x + 32, y + 90), work, font=sub, fill=soft, anchor="lm")
    return img


def export(img: Image.Image, name: str) -> None:
    for width, suffix in ((1280, ""), (640, "-640")):
        im = img.resize((width, round(img.height * width / img.width)), Image.LANCZOS)
        im.save(OUT / f"{name}{suffix}.jpg", quality=84, optimize=True, progressive=True)
        im.save(OUT / f"{name}{suffix}.webp", quality=80, method=6)
        print(name + suffix, im.size, *(f"{(OUT / f'{name}{suffix}.{e}').stat().st_size // 1024}KB" for e in ("jpg", "webp")))


def main() -> None:
    personal = put_screen(
        load("teacher-studio-original.webp"),
        load("screen-sample-school.jpg"),
        [(287, 244.6), (794, 243), (863.4, 595), (338, 645.4)],
        [(232, 228, 224), (226, 218, 212), (226, 220, 218), (238, 236, 232)],
        0.4,
    )
    export(personal, "web-entry-personal")

    company = put_screen(
        load("school-reception-original.webp"),
        repair_board_screen(),
        [(168.2, 256.8), (683.8, 258), (652.8, 627.4), (131.2, 586.6)],
        [(222, 230, 236), (218, 228, 244), (200, 218, 242), (204, 216, 226)],
        0.4,
    )
    company = erase_small_text(
        company,
        [
            [(542, 623), (596, 626), (591, 694), (534, 689)],  # 画面の下の付せん 2 枚
            [(599, 629), (654, 631), (651, 679), (596, 675)],
            [(677, 596), (716, 598), (718, 676), (683, 684)],  # ペン立ての横の紙
            [(845, 574), (1006, 590), (995, 622), (842, 612)],  # 奥の白い紙
            [(784, 581), (871, 590), (836, 683), (755, 671)],  # 予約票（青・桃・黄 2 枚）
            [(884, 589), (976, 601), (944, 697), (856, 685)],
            [(740, 674), (830, 686), (808, 763), (721, 748)],
            [(843, 688), (940, 702), (918, 785), (824, 768)],
        ],
        9,
    )
    # 奥に小部屋が並ぶ廊下は、音楽教室に見えるので写さない。手前の受付と、ピアノのある試し弾きの部屋だけを 16:9 で残す
    company = company.crop(COMPANY_CROP)
    export(company, "web-entry-company")

    ads = put_screen(
        load("musician-desk-original.webp"),
        load("screen-scores.jpg"),
        [(550.4, 249), (1045.4, 243.2), (980, 670.4), (477.4, 619.2)],
        [(226, 222, 220), (214, 212, 206), (222, 220, 220), (214, 214, 212)],
        0.4,
    )
    export(ads, "web-entry-ads")


if __name__ == "__main__":
    main()
