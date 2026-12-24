"""ホームページ制作の入口（/business/web/）のカードの写真を作る（2026-12-24 向山さんの依頼「内容1つに画像1枚。個人向けと企業向けの差が分かる、リアルな物」）。
実行: python3 assets/photos/build_web_entry_cards.py（リポジトリのルートで。Pillow と numpy、日本語の文字に IPA ゴシックの ipag.ttf が要る）

元の写真は、向山さんが ChatGPT で作った素材（素材 PR #283・claude-hub #524）。人物の顔・弦楽器の本体なし。
- web-entry-personal（個人向け）：自宅のピアノの部屋。パソコンの画面は、崩れた文字と予約の表が写っていたので、公開している見本サイト（/sample-site/school/）の実物に差し替える
- web-entry-company（企業・事業者向け）：教室の明るい受付。画面は崩れた文字だったので、曜日と時刻だけの予定表に描き直し、予約票などの読めない文字を消す
- web-entry-ads（広告）：楽譜を探す人の手元。画面は、その人が使う STRAURA の楽譜検索（/scores/）の実物に差し替える（広告枠が出るのは検索の先の作品ページ）
顧問のカードは、相談の手元の写真（web-lp-consult。Muse の生成画像）をそのまま使うので、ここでは作らない。
screen-*.jpg は本番のページをブラウザで開いて撮ったもの（2026-12-24）。ページを作り替えたら撮り直して差し替える
出力: frontend/public/images/site/web-entry-*.jpg・.webp・-640.jpg・-640.webp（撮影情報なし）
"""
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "assets" / "photos" / "web-entry"
OUT = ROOT / "frontend" / "public" / "images" / "site"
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


def calendar_screen() -> Image.Image:
    """受付の画面に出す週の予定表（1280×800）。文字は曜日と時刻だけ。人の名前・店の名前は入れない"""
    w, h = 1280, 800
    img = Image.new("RGB", (w, h), (252, 253, 255))
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype("/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf", 26)
    small = ImageFont.truetype("/usr/share/fonts/opentype/ipafont-gothic/ipag.ttf", 21)
    d.rectangle((0, 0, w, 64), fill=(31, 78, 121))  # 上の帯（サイトの深い青 #1F4E79）
    left, top, right = 96, 124, 950
    cw, rh = (right - left) / 6, 62
    ink, line = (52, 68, 84), (214, 223, 232)
    d.rectangle((left, 80, right, top), fill=(241, 245, 249))
    for i, day in enumerate("月火水木金土"):
        d.text((left + cw * (i + 0.5), 102), day, font=font, fill=ink, anchor="mm")
    for i in range(7):
        d.line((left + cw * i, 80, left + cw * i, h), fill=line, width=2)
    for r in range(11):
        y = top + rh * r
        d.line((left, y, right, y), fill=line, width=2)
        d.text((left - 12, y + 15), f"{10 + r}:00", font=small, fill=(90, 106, 122), anchor="rm")
    colors = [(247, 215, 120), (150, 194, 235), (164, 214, 160), (190, 180, 232)]
    for col, row, span, c in [(0, 4, 1, 2), (1, 1, 1, 0), (1, 5, 2, 1), (2, 1, 1, 1), (2, 7, 1, 3), (3, 3, 1, 0), (3, 6, 2, 2), (4, 1, 2, 2), (4, 8, 1, 3), (5, 4, 1, 1), (5, 6, 1, 0), (0, 7, 1, 1), (0, 1, 1, 3)]:
        x, y = left + cw * col, top + rh * row
        d.rounded_rectangle((x + 6, y + 5, x + cw - 6, y + rh * span - 5), radius=8, fill=colors[c])
    # 右の列：その日の一覧（文字の代わりの線だけ）
    for i in range(8):
        y = 112 + i * 84
        d.ellipse((990, y, 1022, y + 32), fill=colors[i % 4])
        d.rounded_rectangle((1040, y + 2, 1190 - (i % 3) * 22, y + 13), radius=5, fill=(168, 182, 196))
        d.rounded_rectangle((1040, y + 21, 1130, y + 29), radius=4, fill=(208, 217, 226))
        d.line((990, y + 58, 1244, y + 58), fill=line, width=2)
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
        calendar_screen(),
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
