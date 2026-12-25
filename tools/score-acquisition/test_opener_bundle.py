#!/usr/bin/env python3
"""まとめ版（make_opener.py --bundle）の試し。Mac でなくても動く。

作った AppleScript の文字の中から裏方のシェルを取り出し、仮のダウンロード・ポスト・ゴミ箱で動かす。
使い方: python3 test_opener_bundle.py （zip・unzip が要る）
"""
from __future__ import annotations

import os
import re
import shutil
import subprocess
import tempfile
import time
import unittest
import zipfile
from pathlib import Path

import make_opener as mo

BASE = "20990101_楽譜まとめ"
FULL, PART = "20990101_グリーグ", "20990101_ソナタと小品"
WORKS = [
    {"title": "作曲家／丸ごと取っていない曲", "from": FULL, "files": [{"label": "総譜", "n": "100001"}, {"label": "Vn", "n": "100002"}]},
    {"title": "作曲家／途中まで取った\"曲\"", "from": PART, "files": [{"label": "ピアノ譜", "n": "09044"}, {"label": "Va", "n": "09051"}]},
]


def shell_of(text: str) -> str:
    """AppleScript の文字列から、裏方のシェルを元に戻す"""
    rows = re.findall(r'^set end of shLines to "(.*)"$', text, re.M)
    return "\n".join(re.sub(r"\\(.)", r"\1", r) for r in rows)


class Bundle(unittest.TestCase):
    sh = "/bin/sh"

    def setUp(self):
        self.text = mo.build_bundle(WORKS, BASE, 12, [FULL, PART], [PART])
        self.src = shell_of(self.text)
        self.home = Path(tempfile.mkdtemp(prefix="opener test "))  # 空白のある場所でも動くこと
        self.addCleanup(shutil.rmtree, self.home)
        self.dl = self.home / "Downloads"
        self.post = self.home / "Desktop/ポスト"
        self.send = self.post / "4_楽譜_送る"
        self.todo = self.post / "1_やること/楽譜"
        self.done = self.todo / ".済み"
        self.cache = self.home / "Library/Caches/x.sent"
        for d in (self.dl, self.send, self.done, self.home / ".Trash", self.cache.parent):
            d.mkdir(parents=True)
        self.nums = [f'{f["n"]}@{w["from"]}' for w in WORKS for f in w["files"]]

    def run_sh(self, mode, *args, ok=True, **env):
        r = subprocess.run([self.sh, "-c", self.src, "opener", mode, *map(str, args)], text=True, capture_output=True,
                           env={**os.environ, "HOME": str(self.home), "OPENER_WAIT": "2", **env}, stdin=subprocess.DEVNULL)
        if ok:
            self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout.split("\n")[:-1] if ok else r

    def go(self, mode, **kw):
        return self.run_sh(mode, f"{self.dl}/", f"{self.send}/", self.done / "x.送った番号.txt", self.cache, BASE, *self.nums, **kw)

    def pdf(self, name, body=b"%PDF-1.4 a", where=None):
        p = (where or self.dl) / name
        p.write_bytes(body)
        return p

    def old_zip(self, name, *names):
        with zipfile.ZipFile(self.send / name, "w") as z:
            for n in names:
                z.writestr(n, "%PDF")

    def test_same_shell(self):
        self.assertEqual(self.src, (Path(mo.__file__).parent / "opener_bundle.sh").read_text(encoding="utf-8").rstrip("\n"))

    def test_skip_what_is_in_old_zip(self):
        self.old_zip(f"{PART}_20261222-0329.zip", "IMSLP09044-PMLP1-a.pdf")
        self.assertEqual(self.go("prep"), [f"-{FULL}", f"+{PART}"])
        self.assertEqual(self.go("status"), ["O", "O", "S", "O"])

    def test_remember_after_zip_is_gone(self):
        """受け入れが zip を消したあとでも、前に見た中身を覚えている"""
        self.old_zip(f"{PART}_20261222-0329.zip", "IMSLP09044-PMLP1-a.pdf")
        self.go("prep")
        (self.send / f"{PART}_20261222-0329.zip").rename(self.home / "消えた.zip")
        self.assertEqual(self.go("prep"), [f"-{FULL}", f"+{PART}"])
        self.assertEqual(self.go("status"), ["O", "O", "S", "O"])
        kept = self.cache.read_text()
        self.go("prep")
        self.assertEqual(self.cache.read_text(), kept)  # 同じ行を足し続けない
        self.cache.rename(self.home / "別の Mac")
        self.assertEqual(self.go("prep"), [f"-{FULL}", f"+{PART}"])
        self.assertEqual(self.go("status"), ["O", "O", "S", "O"])

    def test_list_finished_by_old_script(self):
        """入口から古い本を先に済ませたら、そのリストは開かない"""
        (self.done / f"{FULL}.done").write_text("")
        self.assertEqual(self.go("prep"), [f"+{FULL}", f"-{PART}"])
        self.assertEqual(self.go("status"), ["S", "S", "O", "O"])

    def test_missing_and_broken_zip_are_told(self):
        self.assertEqual(self.go("prep"), [f"-{FULL}", f"-{PART}"])
        (self.send / f"{PART}_1.zip").write_bytes(b"broken")
        self.assertEqual(self.go("prep"), [f"-{FULL}", f"?{PART}"])

    def test_open_is_remembered(self):
        """中を見られないリストを「開く」と決めたら、次の回は聞かない"""
        (self.send / f"{PART}_20990102-000000.zip").write_text("壊れた zip")
        self.assertIn(f"?{PART}", self.go("prep"))
        head = [f"{self.dl}/", f"{self.send}/", self.done / f"{BASE}.送った番号.txt", self.cache, BASE]
        self.run_sh("open", *head, PART)
        self.run_sh("open", *head, PART)
        self.assertIn(f"+{PART}", self.go("prep"))
        self.assertEqual(head[2].read_text().count(f"開く:{PART}"), 1)
        self.assertEqual(self.go("status"), ["O"] * 4)

    def test_late_pdf_is_sent_before_finish(self):
        """送ったあとに届いた分も、終わる前と「これで終わりにする」の前に送る形になっているか"""
        loop = self.text[self.text.index('set stage to "まだの楽譜を数える"'):self.text.index('set stage to "後かたづけ')]
        late = loop.index("if waiting > 0 and not isFirst then")
        self.assertLess(late, loop.index("if m = 0 then exit repeat"))
        give = loop[loop.index('if b is "これで終わりにする" then'):loop.index('if b is "ここでやめる" then', loop.index("これで終わりにする"))]
        self.assertLess(give.index("sendNow"), give.index("set end of giveUp"))
        tail = self.text[self.text.index('set stage to "後かたづけ'):]
        self.assertLess(tail.index("取れなかった分.txt"), tail.index("まだ開いていないリストがあります"))

    def test_send_and_resume(self):
        self.go("prep")
        self.pdf("IMSLP100001-PMLP1-a b.pdf")
        self.pdf("IMSLP100001-PMLP1-a b-2.pdf")  # 同じ中身の2つ目
        self.pdf("IMSLP999999-PMLP1-ほか.pdf")  # 今回と関係ない楽譜
        self.pdf("IMSLP09051-PMLP2-va.pdf")
        self.assertEqual(self.go("status"), ["D", "O", "O", "D"])
        self.assertEqual(self.go("send"), ["1", "2"])
        z = list(self.send.glob("*.zip"))
        self.assertEqual(len(z), 1)
        self.assertTrue(z[0].name.startswith(BASE + "_"))
        self.assertEqual([n[:12] for n in sorted(zipfile.ZipFile(z[0]).namelist())], ["IMSLP09051-P", "IMSLP100001-"])
        self.assertEqual([p.name for p in self.dl.iterdir()], ["IMSLP999999-PMLP1-ほか.pdf"])
        self.assertEqual(self.go("status"), ["S", "O", "O", "S"])
        self.assertEqual(self.go("send"), ["0", "0"])
        # もう1台の Mac（手元の控えが無い）でも、ポストの控えで飛ばす
        self.cache.unlink()
        self.assertEqual(self.go("status"), ["S", "O", "O", "S"])

    def test_split_by_size(self):
        self.go("prep")
        for i, n in enumerate(("100001", "100002", "09044", "09051")):
            self.pdf(f"IMSLP{n}-x.pdf", os.urandom(60 + i))
        self.pdf("IMSLP100001-x-2.pdf", (self.dl / "IMSLP100001-x.pdf").read_bytes())
        self.assertEqual(self.go("send", OPENER_LIMIT="50"), ["4", "4"])
        self.assertEqual(self.go("status"), ["S"] * 4)

    def test_wait_for_download(self):
        self.go("prep")
        (self.dl / "IMSLP100001-x.pdf.download").mkdir()
        self.assertEqual(self.go("send"), ["0", "0"])
        self.assertEqual(self.go("status")[0], "O")

    def test_do_not_wait_for_leftover(self):
        """もう PDF がある番号の、ダウンロードの残骸は待たない"""
        self.go("prep")
        self.pdf("IMSLP100001-x.pdf")
        (self.dl / "IMSLP100001-x-2.pdf.download").mkdir()
        t = time.time()
        self.assertEqual(self.go("send", OPENER_WAIT="30"), ["1", "1"])
        self.assertEqual(self.go("send", OPENER_WAIT="30"), ["0", "0"])
        self.assertLess(time.time() - t, 10)

    def test_same_name_in_trash(self):
        self.go("prep")
        self.pdf("IMSLP100001-x.pdf", where=self.home / ".Trash")
        self.pdf("IMSLP100001-x.pdf")
        self.go("send")
        self.assertEqual(self.go("left"), ["0"])
        self.assertEqual(len(list((self.home / ".Trash").iterdir())), 2)

    def test_failure_keeps_pdf(self):
        self.go("prep")
        self.pdf("IMSLP100001-x.pdf")
        bad = self.home / "file"
        bad.write_text("")
        r = self.run_sh("send", f"{self.dl}/", f"{bad}/no/", self.done / "s.txt", self.cache, BASE, *self.nums, ok=False)
        self.assertNotEqual(r.returncode, 0)
        self.assertTrue((self.dl / "IMSLP100001-x.pdf").exists())
        self.assertEqual(self.go("status")[0], "D")

    def test_tidy(self):
        for n in (FULL, PART, "20990101_ほか"):
            (self.todo / f"{n}.applescript").write_text("x")
        self.assertEqual(self.run_sh("tidy", f"{self.todo}/", f"{self.done}/", "-", "-", "-", FULL, PART), ["0"])
        self.assertEqual(sorted(p.name for p in self.todo.glob("*.applescript")), ["20990101_ほか.applescript"])
        self.assertTrue((self.done / f"旧4_{FULL}.applescript").exists())

    def test_rows(self):
        rows = re.findall(r'^set end of theRows to "(.*)"$', self.text, re.M)
        self.assertEqual([r.split("|")[:2] for r in rows], [["100001", "1"], ["100002", "1"], ["09044", "2"], ["09051", "2"]])
        self.assertIn("STRAURA_OPENER_V3", self.text)  # 入口から動かせる印
        self.assertIn("4_楽譜_送る", self.text)  # 郵便屋が配る印

    def test_blocks_are_closed(self):
        """if・repeat・try・tell・on の入れ子が閉じているか（Mac の外では AppleScript の文法を確かめられないため）"""
        stack = []
        for no, raw in enumerate(self.text.splitlines(), 1):
            line = re.sub(r'"(\\.|[^"\\])*"', '""', raw).split("--")[0].strip()
            self.assertEqual(line.count('"') % 2, 0, f"{no}: {raw}")
            self.assertEqual(line.count("("), line.count(")"), f"{no}: {raw}")
            self.assertEqual(line.count("{"), line.count("}"), f"{no}: {raw}")
            m = re.match(r"end (if|repeat|try|tell|\w+)$", line)
            if m:
                self.assertEqual(stack.pop(), m.group(1), f"{no}: {raw}")
            elif line.startswith("if ") and line.endswith(" then"):
                stack.append("if")
            elif line == "repeat" or line.startswith("repeat "):
                stack.append("repeat")
            elif line == "try":
                stack.append("try")
            elif line.startswith("tell ") and " to " not in line:
                stack.append("tell")
            elif re.match(r"on (?!error)(\w+)\(", line):
                stack.append(re.match(r"on (\w+)", line).group(1))
        self.assertEqual(stack, [])

    def test_reject(self):
        with self.assertRaises(SystemExit):
            mo.build_bundle(WORKS + WORKS[:1], BASE, 12, [FULL, PART], [PART])
        with self.assertRaises(SystemExit):
            mo.build_bundle(WORKS, BASE, 12, [FULL], [])


@unittest.skipUnless(shutil.which("bash"), "bash が無い")
class BundlePosixBash(Bundle):
    """Mac の /bin/sh は bash の posix の動き。似た動きでも試す"""

    def run_sh(self, mode, *args, **kw):
        link = self.home / "sh"
        if not link.exists():
            link.symlink_to(shutil.which("bash"))
        self.sh = str(link)
        return super().run_sh(mode, *args, **kw)


if __name__ == "__main__":
    unittest.main()
