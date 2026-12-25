#!/usr/bin/env python3
"""
管理人が IMSLP から楽譜をダウンロードするための「まとめ開き」スクリプト（AppleScript）を作る。

- 管理人の Mac の Safari で、パートのページ（Special:ImagefromIndex/<番号>）を 1 ページ＝1 つの窓で開いて並べる。
  開くのは管理人本人の操作（スクリプトエディタで実行）で、ダウンロードのクリックも管理人がする。
  Claude が IMSLP にアクセスするのではない（IMSLP の規約・robots.txt はボットによるダウンロードを認めていない）
- 窓の並べ方（2026-12-13 運営者の指示）
  - タブにまとめず、1 ページ 1 窓。重ならないように並べる
  - 窓は左の画面（メニューバーのある画面）だけに並べる。Dock とメニューバーを除いた範囲（visibleFrame）の中に収め、はみ出さない
  - 窓はできるだけ小さく（MIN_W × MIN_H。ダウンロードのリンクが見えて押せる大きさ）
  - 画面の大きさと Dock の位置は、実行のたびにその場で調べる（決め打ちしない）
  - 1 回に入りきらない分は、重ねずに何回かに分けて開く（「次へ」で今の窓を閉じて次を開く）
- Safari の設定が「ページをタブで開く：常に」でも窓で開けるように、タブで開いたときは新しい窓（⌘N）で開き直す
  （このときだけ、初回に「アクセシビリティ」の許可を求められることがある）
- 最後まで自動でやりきる（2026-12-13 運営者の指示）
  - ダウンロードが終わったら、今回の番号の PDF（IMSLP<番号>-…）だけを zip にして デスクトップ/ポスト/4_楽譜_送る/ に置く
  - 全部そろったときだけ、その PDF をゴミ箱へ移し、スクリプト自身を ポスト/1_やること/楽譜/.済み/ へ移し、
    .済み/<名前>.done を置く（消すのではなく移す。郵便屋は .done のある名前を二度と届けない）
  - 足りないファイルがあるときは、そろった分だけ送り、PDF とスクリプトは残す
  - 途中で止まったら、どこで何が起きたかを日本語で出す。もう一度実行すると「続きから」開ける
    （進み具合は ~/Library/Caches/straura_opener_<名前>.txt に残す）
- ポストの場所（2026-12-14）：デスクトップの ポスト → iCloud Drive の直下の ポスト の順に探す。見つからない Mac（MacBook Pro など）では止めずに進め、zip をダウンロードのフォルダに置いて、置いた場所を日本語で出す。
  道筋はシェル（$HOME）で文字として作り、path to・Finder の alias・POSIX file は使わない（iCloud 同期のデスクトップで -43 で止まったため）。
  全部そろって送れたら、ポストの 1_やること/楽譜 にある自分と同じ名前のファイルを mv で .済み へ移す
- 前の回が残っていれば知らせる（~/Library/Caches/straura_opener_<名前>.lock の時刻。6 時間以内なら確認を出す）
- iCloud で中身がまだ落ちていない PDF（.IMSLP…pdf.icloud）は、zip の前に読み込みを頼んで最大 2 分待つ
- 楽譜の自動受け入れ（Mac mini の定期タスク）が 4_楽譜_送る/ の zip を拾い、検品・登録・公開まで進める

使い方: python make_opener.py <list.json> <出力.applescript> [--batch 12]
まとめ直し: python make_opener.py <list.json> <出力.applescript> --bundle --old <元のリストの名前>... [--partial <途中まで取ったリストの名前>...]
  （下の BUNDLE の説明を見る。裏方は opener_bundle.sh。試すのは test_opener_bundle.py）
--batch: 1 回に開く窓の上限（画面に入る数のほうが少なければ、そちらに合わせる）
list.json: [{"title": "シューマン／ピアノ五重奏曲 Op.44", "files": [{"label": "Vn1", "n": "228047"}, ...]}, ...]
出力のファイル名（拡張子を除く）が、zip の名前と .済み/<名前>.done の名前になる
"""
from __future__ import annotations

import argparse
import re
import json
from pathlib import Path

# 窓の最小の大きさ（ポイント）。IMSLP の待ち時間のあとに出るダウンロードのリンクが見えて押せる大きさ
MIN_W = 520
MIN_H = 360


def esc(s: str) -> str:
    return s.replace("\\", "\\\\").replace('"', '\\"')


TEMPLATE = r'''-- 楽譜まとめ開き（Safari）
-- 形式: STRAURA_OPENER_V3（入口「00_ここを押す_楽譜まとめ開き」から動かせる形の印。消さない。V3 は path to と Finder の alias を使わない形）
-- {works} 曲・{n} ファイル。1 ページ 1 窓で、左の画面に重ならないように並べます
-- 使い方: このファイルをダブルクリック →「スクリプトエディタ」の ▶（実行）を押す
-- 初回だけ「スクリプトエディタが Safari / System Events を操作しようとしています」→「OK」
-- ダウンロードのリンクは向山さんが押します（IMSLP の規約）。押し終わったら、zip にしてポストへ送るまで自動で進みます

use AppleScript version "2.4"
use framework "Foundation"
use framework "AppKit"
use scripting additions

property scriptTitle : "楽譜まとめ開き"
property minW : {min_w}
property minH : {min_h}

set theURLs to {{}}
set theNames to {{}}
{data}
set theNumbers to {{{numbers}}}
set n to count of theURLs
set maxPerRound to {batch}

-- 2026-12-14 改：path to …（home・desktop・downloads・library・me）と Finder の alias を使わない。
-- デスクトップが iCloud 同期の Mac で「ファイル“不特定のオブジェクト”が見つかりませんでした（-43）」で止まったため。
-- 道筋はシェル（$HOME）で文字として作り、ファイルの移動もシェルの mv で行う。
-- 段階ごとに stage を書き換え、止まったら「〇〇の段階で止まりました」と日本語で出す
set stage to "はじめの準備"
try
set stage to "ポストの場所を調べる"
set homeDir to do shell script "printf %s \"$HOME\""
set post to my findPost(homeDir)
set dl to homeDir & "/Downloads/"
-- 2026-12-14：ポストが見つからない Mac（MacBook Pro など）では止まらずに進め、zip はダウンロードのフォルダに置く
set noPost to (post is "")
if noPost then
	set sendDir to dl
	set sendLabel to "ダウンロードのフォルダ（" & dl & "）"
	set todoDir to ""
	set doneDir to ""
else
	set sendDir to post & "4_楽譜_送る/"
	set sendLabel to "ポスト/4_楽譜_送る/"
	set todoDir to post & "1_やること/楽譜/"
	set doneDir to todoDir & ".済み/"
end if

-- このスクリプトの名前（zip・.done・進み具合の名前に使う）
set baseName to "{base}"
-- ポストの 1_やること/楽譜 にある自分と同じ名前のファイル。全部そろって送れたら、これを .済み へ移す
-- （直接ダブルクリックしても、入口から動かしても同じ。入口は名前が 00_ で始まるので、ここでは動かない）
set myFile to ""
if not noPost then set myFile to todoDir & baseName & ".applescript"
set cacheDir to homeDir & "/Library/Caches/"
set progressFile to cacheDir & "straura_opener_" & baseName & ".txt"
set lockFile to cacheDir & "straura_opener_" & baseName & ".lock"

set stage to "前の回が残っていないかを見る"
-- 前の回が残っていないか（確認の窓が別のデスクトップやスクリプトエディタの別の窓に隠れていることがある）
set lockAge to -1
try
	set lockAge to (do shell script "echo $(( $(date +%s) - $(stat -f %m " & quoted form of lockFile & ") ))") as integer
end try
if lockAge ≥ 0 and lockAge < 21600 then
	tell current application to activate
	set b to button returned of (display dialog "このスクリプトは " & (lockAge div 60) & " 分前にも動き出しています。" & return & "前の回の確認の窓が、スクリプトエディタのほかの窓や、ほかのデスクトップに残っているかもしれません。残っていたら、その窓は閉じてかまいません（どこまで開いたかは覚えています）。" & return & return & "このまま進めますか？" buttons {{"やめる", "このまま進める"}} default button "このまま進める" with title scriptTitle)
	if b is "やめる" then return
end if
try
	do shell script "mkdir -p " & quoted form of cacheDir & " && touch " & quoted form of lockFile
end try

set stage to "前回の続きを調べる"
-- 前回の続きがあるか
set startIndex to 1
set saved to 0
try
	set saved to (do shell script "cat " & quoted form of progressFile) as integer
end try
if saved > n then
	tell current application to activate
	set b to button returned of (display dialog "前回はすべての窓を開き終わっています。" & return & "zip を作って" & sendLabel & " へ送るところから始めますか？" buttons {{"最初から開く", "zip を作る"}} default button "zip を作る" with title scriptTitle)
	if b is "zip を作る" then set startIndex to n + 1
else if saved > 1 then
	tell current application to activate
	set b to button returned of (display dialog "前回は " & (saved - 1) & " / " & n & " まで開きました。続きから開きますか？" buttons {{"最初から", "続きから"}} default button "続きから" with title scriptTitle)
	if b is "続きから" then set startIndex to saved
end if
if startIndex = 1 then
	tell current application to activate
	set b to button returned of (display dialog "{n} ファイルを、1 ページ 1 窓で開きます。" & return & return & "・各窓で 15 秒ほど待つと出るリンクを、option キーを押しながらクリックしてください（そのままダウンロードされます）" & return & "・最初の 1 枚で注意書き（disclaimer）が出たら同意してください" & return & "・押し終わったら「次へ」か「完了」。zip にして" & sendLabel & " へ送るまで自動で進みます" & return & "・この確認の画面が Safari の窓に隠れたら、Dock の「スクリプトエディタ」を押すと戻ります" buttons {{"やめる", "開始"}} default button "開始" with title scriptTitle)
	if b is "やめる" then
		my clearLock(lockFile)
		return
	end if
end if

set stage to "画面の大きさを調べる"
-- 左の画面（メニューバーのある画面）の、Dock とメニューバーを除いた範囲を、その場で調べる
try
	set {{fullRect, usableRect}} to my screenArea()
	set fh to item 4 of fullRect
	set vx to item 1 of usableRect
	set vy to item 2 of usableRect
	set vw to item 3 of usableRect
	set vh to item 4 of usableRect
on error errMsg
	tell current application to activate
	display dialog "止まりました：画面の大きさを調べられませんでした。" & return & errMsg buttons {{"OK"}} default button "OK" with title scriptTitle
	my clearLock(lockFile)
	return
end try
set areaLeft to vx as integer
set areaTop to (fh - (vy + vh)) as integer
set cols to (vw div minW) as integer
set rows to (vh div minH) as integer
if cols < 1 then set cols to 1
if rows < 1 then set rows to 1
set perRound to cols * rows
if perRound > maxPerRound then set perRound to maxPerRound

set stage to "IMSLP の窓を開く"
-- 窓を開く
repeat while startIndex ≤ n
	set endIndex to startIndex + perRound - 1
	if endIndex > n then set endIndex to n
	set opened to {{}}
	set k to 0
	repeat with i from startIndex to endIndex
		try
			set wid to my openWindow(item i of theURLs)
			set end of opened to wid
			set x to areaLeft + (k mod cols) * minW
			set y to areaTop + (k div cols) * minH
			tell application "Safari" to set bounds of (first window whose id is wid) to {{x, y, x + minW, y + minH}}
		on error errMsg
			my saveProgress(progressFile, i)
			my closeWindows(opened)
			tell current application to activate
			display dialog "止まりました：「" & item i of theNames & "」（" & i & " / " & n & "）を開くところでエラーが出ました。" & return & return & errMsg & return & return & "このスクリプトをもう一度実行すると、「続きから」で ここから開けます。" & return & "「System Events」や「アクセシビリティ」の許可を聞かれたら、システム設定 → プライバシーとセキュリティ → アクセシビリティ で「スクリプトエディタ」をオンにしてください。" buttons {{"OK"}} default button "OK" with title scriptTitle
			my clearLock(lockFile)
			return
		end try
		set k to k + 1
	end repeat
	my saveProgress(progressFile, endIndex + 1)
	set msg to "" & startIndex & "〜" & endIndex & " / " & n & " を開きました（" & item startIndex of theNames & " から）"
	if endIndex < n then
		tell current application to activate
		set btn to button returned of (display dialog msg & return & return & "ダウンロードが終わったら「次へ」。今の窓を閉じて、次の分を開きます" buttons {{"ここでやめる", "次へ"}} default button "次へ" with title scriptTitle)
	else
		tell current application to activate
		set btn to button returned of (display dialog msg & return & return & "ダウンロードが終わったら「完了」。窓を閉じて、zip にして" & sendLabel & " へ送ります" buttons {{"完了"}} default button "完了" with title scriptTitle)
	end if
	my closeWindows(opened)
	if btn is "ここでやめる" then
		tell current application to activate
		display dialog "ここでやめました。このスクリプトをもう一度実行すると、「続きから」で " & (endIndex + 1) & " 番目から開けます。" buttons {{"OK"}} default button "OK" with title scriptTitle
		my clearLock(lockFile)
		return
	end if
	set startIndex to endIndex + 1
end repeat

set stage to "ダウンロードした楽譜を数える"
-- 仕上げ：zip にしてポストへ送る
set pats to ""
set cloudPats to ""
repeat with num in theNumbers
	set pats to pats & " IMSLP" & num & "-*.pdf"
	set cloudPats to cloudPats & " .IMSLP" & num & "-*.pdf.icloud"
end repeat
-- iCloud にだけあって中身がまだ落ちていない（雲のマークの）PDF は、読み込みを頼んで最大 2 分待つ
try
	do shell script "cd " & quoted form of dl & " && for f in" & cloudPats & "; do [ -e \"$f\" ] || continue; g=\"${{f#.}}\"; command -v brctl >/dev/null 2>&1 && brctl download \"${{g%.icloud}}\" >/dev/null 2>&1; done; i=0; while ls" & cloudPats & " 2>/dev/null | grep -q . && [ $i -lt 120 ]; do sleep 1; i=$((i+1)); done; true"
end try
set got to 0
try
	set got to (do shell script "cd " & quoted form of dl & " && ls" & pats & " 2>/dev/null | sort -u | wc -l") as integer
end try
if got = 0 then
	tell current application to activate
	display dialog "止まりました：ダウンロードフォルダに今回の楽譜が見つかりません。" & return & "ダウンロードしてから、このスクリプトをもう一度実行してください（「zip を作る」から始められます）。" buttons {{"OK"}} default button "OK" with title scriptTitle
	my clearLock(lockFile)
	return
end if
set missingNames to {{}}
repeat with i from 1 to n
	set num to item i of theNumbers
	if (do shell script "cd " & quoted form of dl & " && ls IMSLP" & num & "-*.pdf 2>/dev/null | wc -l") as integer = 0 then set end of missingNames to item i of theNames
end repeat
set AppleScript's text item delimiters to return
if (count of missingNames) > 0 then
	tell current application to activate
	set btn to button returned of (display dialog "" & (count of missingNames) & " ファイル足りません:" & return & (missingNames as text) & return & return & "そろった " & got & " ファイルだけを送りますか？（PDF とこのスクリプトは残します。足りない分は、もう一度実行して「最初から開く」で開き直し、ダウンロードしてから、もう一度実行して「zip を作る」を選んでください。すでに送った分が重なっても、受け入れで番号ごとに1つにまとめます）" buttons {{"送らずに終わる", "そろった分を送る"}} default button "そろった分を送る" with title scriptTitle)
	if btn is "送らずに終わる" then
		my clearLock(lockFile)
		return
	end if
end if
set stage to "zip を作ってポストへ送る"
try
	set stamp to do shell script "date +%Y%m%d-%H%M%S"
	set zipPath to sendDir & baseName & "_" & stamp & ".zip"
	do shell script "mkdir -p " & quoted form of sendDir
	if not noPost then do shell script "mkdir -p " & quoted form of doneDir
	do shell script "cd " & quoted form of dl & " && ls" & pats & " 2>/dev/null | sort -u | zip -q -j " & quoted form of zipPath & " -@"
	set inZip to (do shell script "unzip -Z1 " & quoted form of zipPath & " | wc -l") as integer
on error errMsg
	tell current application to activate
	display dialog "止まりました：zip を作るところでエラーが出ました。ダウンロードした PDF はそのまま残しています。" & return & return & errMsg & return & return & "このスクリプトをもう一度実行すると、「zip を作る」から始められます。" buttons {{"OK"}} default button "OK" with title scriptTitle
	my clearLock(lockFile)
	return
end try
if inZip < got then
	tell current application to activate
	display dialog "止まりました：zip に入ったのが " & inZip & " / " & got & " ファイルでした。ダウンロードした PDF はそのまま残しています。もう一度実行してください。" buttons {{"OK"}} default button "OK" with title scriptTitle
	my clearLock(lockFile)
	return
end if

if (count of missingNames) > 0 then
	tell current application to activate
	display dialog "" & got & " ファイルを " & sendLabel & " に送りました。" & return & "足りない " & (count of missingNames) & " ファイルをダウンロードしてから、もう一度実行してください（PDF とこのスクリプトは残しています）。" buttons {{"OK"}} default button "OK" with title scriptTitle
	my clearLock(lockFile)
	return
end if

set stage to "後かたづけ（PDF をゴミ箱へ・このスクリプトを .済み へ）"
-- 全部そろった：PDF をゴミ箱へ、このスクリプトを .済み へ移して印を置く（どちらもシェルの mv。同じ名前がゴミ箱にあれば上書きせず残す）
set warn to ""
try
	do shell script "cd " & quoted form of dl & " && for f in" & pats & "; do [ -e \"$f\" ] && mv -n \"$f\" \"$HOME/.Trash/\"; done; true"
	-- 移せずに残った PDF を数える（ゴミ箱に同じ名前があると mv -n は移さない）
	set leftPdf to (do shell script "cd " & quoted form of dl & " && ls" & pats & " 2>/dev/null | sort -u | wc -l | tr -d ' '") as integer
	if leftPdf > 0 then set warn to warn & return & "・" & leftPdf & " ファイルをゴミ箱へ移せませんでした（ダウンロードに残っています）。zip は送れているので、手で消して大丈夫です。"
on error errMsg
	set warn to warn & return & "・ダウンロードフォルダの PDF をゴミ箱へ移せませんでした（" & errMsg & "）。zip は送れているので、PDF は手で消して大丈夫です。"
end try
try
	if not noPost then do shell script "touch " & quoted form of (doneDir & baseName & ".done")
	my saveProgress(progressFile, 0)
end try
my clearLock(lockFile)
set moved to false
try
	if noPost then error "ポストが無いので移さない"
	do shell script "test -e " & quoted form of myFile
	try
		do shell script "mkdir -p " & quoted form of doneDir & " && mv -f " & quoted form of myFile & " " & quoted form of doneDir
		set moved to true
	on error errMsg
		set warn to warn & return & "・このスクリプトを .済み へ移せませんでした（" & errMsg & "）。送るところまでは終わっています。"
	end try
end try
set msg to "全 " & n & " ファイルを ポスト/4_楽譜_送る/ に送りました。数時間以内にサイトへの受け入れが進みます。"
if noPost then set msg to "ポストのフォルダが見つからなかったので、zip を " & sendLabel & " に置きました（" & zipPath & "）。" & return & "この zip を Mac mini のポスト/4_楽譜_送る/ に入れると、サイトへの受け入れが進みます。" & return & "Mac mini のポストにある同じ名前のスクリプト（" & baseName & "）は、その zip が届いたら Mac mini 側で「.済み」へ移します。"
if moved then set msg to msg & return & "このスクリプトは「.済み」へ移しました。"
tell current application to activate
display dialog msg & warn buttons {{"OK"}} default button "OK" with title scriptTitle

on error errMsg number errNum
	if errNum is -128 then return -- 「キャンセル」で止めた
	try
		my clearLock(cacheDir & "straura_opener_" & baseName & ".lock")
	end try
	tell current application to activate
	display dialog "「" & stage & "」の段階で止まりました：" & return & errMsg & "（" & errNum & "）" & return & return & "このスクリプトをもう一度実行すると、続きから始められます。直らないときは、この窓の文字をそのまま伝えてください。" buttons {{"OK"}} default button "OK" with title scriptTitle
end try

-- 止まって終わるとき・終わったときに、前の回の印を消す（印が残るのは、確認の窓で止まっている間だけにする）
on clearLock(p)
	try
		do shell script "/bin/rm -f " & quoted form of p
	end try
end clearLock

-- ポストのフォルダを探す。デスクトップ → iCloud Drive の Desktop → iCloud Drive の直下の順。無ければ "" を返す（聞かずに進み、zip はダウンロードのフォルダに置く）
on findPost(homeDir)
	set cands to {{homeDir & "/Desktop/ポスト/", homeDir & "/Library/Mobile Documents/com~apple~CloudDocs/Desktop/ポスト/", homeDir & "/Library/Mobile Documents/com~apple~CloudDocs/ポスト/"}}
	repeat with c in cands
		try
			do shell script "test -d " & quoted form of (contents of c)
			-- iCloud で中身がまだ落ちていないフォルダでも使えるよう、読み込みを頼んでおく（失敗しても先へ進む）
			try
				do shell script "if command -v brctl >/dev/null 2>&1; then brctl download " & quoted form of (contents of c) & " >/dev/null 2>&1; fi; true"
			end try
			return contents of c
		end try
	end repeat
	-- 見つからなければ "" を返す（止めない。zip はダウンロードのフォルダに置く）
	return ""
end findPost

-- 1 ページを新しい窓で開き、その窓の id を返す
on openWindow(theURL)
	tell application "Safari"
		activate
		set idsBefore to id of every window
		make new document with properties {{URL:theURL}}
		delay 0.4
		set idsAfter to id of every window
	end tell
	-- 新しくできた窓があれば、それを使う
	repeat with wid in idsAfter
		if idsBefore does not contain (contents of wid) then return (contents of wid)
	end repeat
	-- Safari の設定（ページをタブで開く）でタブとして開かれた。いちばん前の窓のタブが1つ増え、そのタブが IMSLP のページだと確かめてから閉じ、新しい窓（⌘N）で開き直す
	tell application "Safari"
		set tabURL to ""
		try
			set tabURL to URL of current tab of front window
		end try
		if (count of tabs of front window) < 2 or tabURL does not start with "https://imslp.org/" then error "新しい窓を開けませんでした（Safari が今開いたページを見つけられません）"
		close current tab of front window
	end tell
	tell application "System Events"
		set frontmost of process "Safari" to true
		delay 0.2
		tell process "Safari" to keystroke "n" using command down
	end tell
	delay 0.6
	tell application "Safari"
		set idsNow to id of every window
		set newID to missing value
		repeat with wid in idsNow
			if idsBefore does not contain (contents of wid) then set newID to (contents of wid)
		end repeat
		if newID is missing value then error "新しい窓を開けませんでした（⌘N が Safari に届きませんでした）"
		set URL of current tab of (first window whose id is newID) to theURL
	end tell
	return newID
end openWindow

-- 左の画面（メニューバーのある画面）の全体と、Dock・メニューバーを除いた範囲を {{x, y, 幅, 高さ}} で返す（左下原点）
on screenArea()
	set scr to (current application's NSScreen's screens()'s objectAtIndex:0)
	return {{my rectValues(scr's frame()), my rectValues(scr's visibleFrame())}}
end screenArea

-- NSRect は macOS によってリスト {{{{x, y}}, {{w, h}}}} かレコード {{origin:…, size:…}} で返る。どちらでも読む
on rectValues(r)
	try
		set {{{{x, y}}, {{w, h}}}} to r
	on error
		set o to origin of r
		set s to |size| of r
		set x to x of o
		set y to y of o
		set w to width of s
		set h to height of s
	end try
	return {{x as real, y as real, w as real, h as real}}
end rectValues

-- このスクリプトで開いた窓だけを閉じる（ほかの窓には触れない）
on closeWindows(ids)
	tell application "Safari"
		repeat with wid in ids
			try
				close (first window whose id is (contents of wid))
			end try
		end repeat
	end tell
end closeWindows

on saveProgress(p, idx)
	try
		do shell script "mkdir -p \"$(dirname " & quoted form of p & ")\" && echo " & idx & " > " & quoted form of p
	end try
end saveProgress
'''

# 前に作った取得リストを1本にまとめ直したとき（--bundle）の本体。ふつうの TEMPLATE と違うのは次の4つ（2026-12-26 運営者の依頼：
# まだダウンロードとアップロードをしていない分を、すべて1つの AppleScript にまとめる）
# - 数が多いので、「次へ」のたびに、その回に届いた分を zip にして送る。いつやめても、送った分は二度と開かない
# - 続きは番号ごとに見る（送った控え・ダウンロードにある PDF・元のリストの zip の中身）。取った分は飛ばす
# - 届かなかった分は、最後にその分だけもう一度開く
# - まとめる前の古いスクリプトを .済み/旧4_<名前> へ移す（同じ楽譜を二重に開かないため）
# 裏方の処理は opener_bundle.sh（Mac でなくても試せるように、シェルに寄せた）
BUNDLE = r'''-- 楽譜まとめ開き（Safari・まとめ版）
-- 形式: STRAURA_OPENER_V3（入口「00_ここを押す_楽譜まとめ開き」から動かせる形の印。消さない）
-- 前の取得リストのうち、まだ取っていない {works} 曲・{n} ファイル。1 ページ 1 窓で、左の画面に重ならないように並べます
-- 使い方: このファイルをダブルクリック →「スクリプトエディタ」の ▶（実行）を押す
-- ダウンロードのリンクは向山さんが押します（IMSLP の規約）。「次へ」のたびに zip にしてポストの 4_楽譜_送る へ送ります
-- いつやめても大丈夫です。もう一度実行すると、まだの分だけを開きます

use AppleScript version "2.4"
use framework "Foundation"
use framework "AppKit"
use scripting additions

property scriptTitle : "楽譜まとめ開き"
property minW : {min_w}
property minH : {min_h}

-- 番号|元のリストの番目|曲名とパート
set theRows to {{}}
{data}
-- まとめる前のリストの名前（この順の番目を theRows が指す）
set oldLists to {{{old_lists}}}
-- 前に途中まで取ったリスト。送った zip の中を見て、入っていた分は飛ばす
set partialLists to {{{partial_lists}}}
-- 裏方のシェル（正本は tools/score-acquisition/opener_bundle.sh）
set shLines to {{}}
{shell}
set maxPerRound to {batch}
set baseName to "{base}"

set stage to "はじめの準備"
try
set AppleScript's text item delimiters to linefeed
set shSrc to shLines as text
set AppleScript's text item delimiters to "|"
set theNumbers to {{}}
set theLists to {{}}
set theNames to {{}}
repeat with oneRow in theRows
	set cells to text items of (contents of oneRow)
	set end of theNumbers to item 1 of cells
	set end of theLists to item ((item 2 of cells) as integer) of oldLists
	set end of theNames to item 3 of cells
end repeat
set AppleScript's text item delimiters to ""
set n to count of theNumbers

set stage to "ポストの場所を調べる"
set homeDir to do shell script "printf %s \"$HOME\""
set post to my findPost(homeDir)
set dl to homeDir & "/Downloads/"
set cacheDir to homeDir & "/Library/Caches/"
set cacheFile to cacheDir & "straura_opener_" & baseName & ".sent"
set lockFile to cacheDir & "straura_opener_" & baseName & ".lock"
-- ポストが見つからない Mac でも止まらずに進め、zip はダウンロードのフォルダに置く
set noPost to (post is "")
if noPost then
	set sendDir to dl
	set sendLabel to "ダウンロードのフォルダ"
	set todoDir to ""
	set doneDir to ""
	set stateFile to cacheFile & "2"
else
	set sendDir to post & "4_楽譜_送る/"
	set sendLabel to "ポスト/4_楽譜_送る"
	set todoDir to post & "1_やること/楽譜/"
	set doneDir to todoDir & ".済み/"
	-- 送った番号の控えはポストにも置く（もう1台の Mac で続きをやっても、同じ楽譜を開かない）
	set stateFile to doneDir & baseName & ".送った番号.txt"
end if

set stage to "前の回が残っていないかを見る"
set lockAge to -1
try
	set lockAge to (do shell script "echo $(( $(date +%s) - $(stat -f %m " & quoted form of lockFile & ") ))") as integer
end try
if lockAge ≥ 0 and lockAge < 21600 then
	tell current application to activate
	set b to button returned of (display dialog "このスクリプトは " & (lockAge div 60) & " 分前にも動き出しています。" & return & "前の回の確認の窓が、スクリプトエディタのほかの窓や、ほかのデスクトップに残っていたら、その窓は閉じてかまいません。" & return & return & "このまま進めますか？" buttons {{"やめる", "このまま進める"}} default button "このまま進める" with title scriptTitle)
	if b is "やめる" then return
end if
do shell script "mkdir -p " & quoted form of cacheDir & " && touch " & quoted form of lockFile

set stage to "前に取った分を調べる"
set headArgs to {{dl, sendDir, stateFile, cacheFile, baseName}}
set numArgs to {{}}
repeat with i from 1 to n
	set end of numArgs to (item i of theNumbers) & "@" & (item i of theLists)
end repeat
set prepOut to my runSh(shSrc, "prep", headArgs & numArgs)
-- 前に途中まで取ったのに、送った zip が見つからない（中を見られない）リスト
set heldLists to {{}}
repeat with ln in paragraphs of prepOut
	set oneLine to contents of ln
	if length of oneLine > 1 then
		set listName to text 2 thru -1 of oneLine
		if oneLine starts with "?" then set end of heldLists to listName
		if oneLine starts with "-" and partialLists contains listName then set end of heldLists to listName
	end if
end repeat
if (count of heldLists) > 0 then
	set marks to paragraphs of (my runSh(shSrc, "status", headArgs & numArgs))
	set heldCount to 0
	repeat with i from 1 to n
		if item i of marks is "O" and heldLists contains (item i of theLists) then set heldCount to heldCount + 1
	end repeat
	if heldCount = 0 then set heldLists to {{}}
end if
if (count of heldLists) > 0 then
	set AppleScript's text item delimiters to return
	set heldText to heldLists as text
	set AppleScript's text item delimiters to ""
	tell current application to activate
	set b to button returned of (display dialog "次のリストは、前に送った zip の中を見られないので、どこまで取ったか分かりません。" & return & return & heldText & return & return & "この " & heldCount & " ファイルも開きますか？（開くと、もう取った楽譜が混ざります）" buttons {{"開かない", "開く"}} default button "開かない" with title scriptTitle)
	if b is "開く" then
		my runSh(shSrc, "open", headArgs & heldLists) -- 次の回に、同じことを聞かない
		set heldLists to {{}}
	end if
end if

set stage to "画面の大きさを調べる"
-- 左の画面（メニューバーのある画面）の、Dock とメニューバーを除いた範囲を、その場で調べる
set {{fullRect, usableRect}} to my screenArea()
set fh to item 4 of fullRect
set vx to item 1 of usableRect
set vy to item 2 of usableRect
set vw to item 3 of usableRect
set vh to item 4 of usableRect
set areaLeft to vx as integer
set areaTop to (fh - (vy + vh)) as integer
set cols to (vw div minW) as integer
set rows to (vh div minH) as integer
if cols < 1 then set cols to 1
if rows < 1 then set rows to 1
set perRound to cols * rows
if perRound > maxPerRound then set perRound to maxPerRound

set isFirst to true
set sentTotal to 0
set giveUp to {{}}
repeat
	set stage to "まだの楽譜を数える"
	set marks to paragraphs of (my runSh(shSrc, "status", headArgs & numArgs))
	set todo to {{}}
	set waiting to 0
	repeat with i from 1 to n
		if item i of marks is "O" and heldLists does not contain (item i of theLists) then set end of todo to i
		if item i of marks is "D" then set waiting to waiting + 1
	end repeat
	set m to count of todo
	-- 送ったあとに遅れて届いた分も、終わる前に送る
	if waiting > 0 and not isFirst then
		set stage to "遅れて届いた分を送る"
		set sentTotal to sentTotal + (my sendNow(shSrc, headArgs & numArgs))
	end if
	if isFirst then
		set msg to "まだ取っていない " & m & " ファイルを、1 ページ 1 窓で開きます（全部で " & n & " ファイル。もう取った分は飛ばします）。"
		if waiting > 0 then set msg to msg & return & "ダウンロードのフォルダに残っている " & waiting & " ファイルは、開かずにそのまま送ります。"
		tell current application to activate
		set b to button returned of (display dialog msg & return & return & "・各窓で 15 秒ほど待つと出るリンクを、option キーを押しながらクリックしてください（そのままダウンロードされます）" & return & "・最初の 1 枚で注意書き（disclaimer）が出たら同意してください" & return & "・「次へ」のたびに、zip にして" & sendLabel & " へ送ります" & return & "・いつやめても大丈夫です。もう一度実行すると、まだの分だけを開きます" & return & "・まとめる前の古いスクリプトは「.済み」へ片づけます" & return & "・この画面が Safari の窓に隠れたら、Dock の「スクリプトエディタ」を押すと戻ります" buttons {{"やめる", "開始"}} default button "開始" with title scriptTitle)
		if b is "やめる" then
			my clearLock(lockFile)
			return
		end if
		if not noPost then
			set stage to "古いスクリプトを片づける"
			set leftOld to (my runSh(shSrc, "tidy", {{todoDir, doneDir, "-", "-", "-"}} & oldLists)) as integer
			if leftOld > 0 then
				tell current application to activate
				display dialog "古いスクリプトを " & leftOld & " 本、「.済み」へ移せませんでした。入口からは動かさないでください（同じ楽譜が二重に開きます）。" & return & "このまま続けます。" buttons {{"OK"}} default button "OK" with title scriptTitle
			end if
		end if
		if waiting > 0 then
			set stage to "ダウンロードに残っていた分を送る"
			set sentTotal to sentTotal + (my sendNow(shSrc, headArgs & numArgs))
		end if
	else if m > 0 then
		set lateText to ""
		repeat with i from 1 to m
			if i ≤ 10 then set lateText to lateText & return & item (item i of todo) of theNames
		end repeat
		if m > 10 then set lateText to lateText & return & "ほか " & (m - 10) & " ファイル"
		tell current application to activate
		set b to button returned of (display dialog "あと " & m & " ファイルが、まだ届いていません。" & return & lateText & return & return & "この分だけ、もう一度開きますか？" & return & return & "どうしても取れない楽譜だけになったら「これで終わりにする」。残りの名前を控えて、このスクリプトを片づけます。" buttons {{"これで終わりにする", "ここでやめる", "開く"}} default button "開く" with title scriptTitle)
		if b is "これで終わりにする" then
			-- 確認の窓を出している間に届いた分は送り、残りだけを「取れなかった分」にする
			set stage to "遅れて届いた分を送る"
			set sentTotal to sentTotal + (my sendNow(shSrc, headArgs & numArgs))
			set marks to paragraphs of (my runSh(shSrc, "status", headArgs & numArgs))
			repeat with i from 1 to n
				if item i of marks is "O" and heldLists does not contain (item i of theLists) then set end of giveUp to i
			end repeat
			exit repeat
		end if
		if b is "ここでやめる" then
			my sayStop(sentTotal, sendLabel, m)
			my clearLock(lockFile)
			return
		end if
	end if
	set isFirst to false
	if m = 0 then exit repeat

	set startIndex to 1
	repeat while startIndex ≤ m
		set stage to "IMSLP の窓を開く"
		set endIndex to startIndex + perRound - 1
		if endIndex > m then set endIndex to m
		set opened to {{}}
		set k to 0
		repeat with i from startIndex to endIndex
			set rowNo to item i of todo
			try
				set wid to my openWindow("https://imslp.org/wiki/Special:ImagefromIndex/" & item rowNo of theNumbers)
				set end of opened to wid
				set x to areaLeft + (k mod cols) * minW
				set y to areaTop + (k div cols) * minH
				tell application "Safari" to set bounds of (first window whose id is wid) to {{x, y, x + minW, y + minH}}
			on error errMsg
				my closeWindows(opened)
				tell current application to activate
				display dialog "止まりました：「" & item rowNo of theNames & "」を開くところでエラーが出ました。" & return & return & errMsg & return & return & "このスクリプトをもう一度実行すると、まだの分から開けます。" & return & "「System Events」や「アクセシビリティ」の許可を聞かれたら、システム設定 → プライバシーとセキュリティ → アクセシビリティ で「スクリプトエディタ」をオンにしてください。" buttons {{"OK"}} default button "OK" with title scriptTitle
				my clearLock(lockFile)
				return
			end try
			set k to k + 1
		end repeat
		set msg to "" & startIndex & "〜" & endIndex & " / " & m & " を開きました（" & item (item startIndex of todo) of theNames & " から）"
		set nextLabel to "次へ"
		if endIndex = m then set nextLabel to "完了"
		tell current application to activate
		set btn to button returned of (display dialog msg & return & return & "ダウンロードが終わったら「" & nextLabel & "」。窓を閉じて、届いた分を zip にして" & sendLabel & " へ送ります。" & return & "「ここでやめる」でも、届いた分は送ります。" buttons {{"ここでやめる", nextLabel}} default button nextLabel with title scriptTitle)
		my closeWindows(opened)
		set stage to "zip を作って送る"
		set sentTotal to sentTotal + (my sendNow(shSrc, headArgs & numArgs))
		if btn is "ここでやめる" then
			set stage to "残りを数える"
			set marks to paragraphs of (my runSh(shSrc, "status", headArgs & numArgs))
			set restCount to 0
			repeat with i from 1 to n
				if item i of marks is "O" and heldLists does not contain (item i of theLists) then set restCount to restCount + 1
			end repeat
			if restCount > 0 then
				my sayStop(sentTotal, sendLabel, restCount)
				my clearLock(lockFile)
				return
			end if
			exit repeat
		end if
		set startIndex to endIndex + 1
	end repeat
end repeat

set stage to "後かたづけ（このスクリプトを .済み へ）"
my clearLock(lockFile)
set warn to ""
set leftPdf to (my runSh(shSrc, "left", headArgs & numArgs)) as integer
if leftPdf > 0 then set warn to warn & return & "・ダウンロードのフォルダに、送り終わった楽譜の PDF が " & leftPdf & " つ残っています。手で消して大丈夫です。"
if (count of giveUp) > 0 then
	set giveText to ""
	repeat with i in giveUp
		set giveText to giveText & item (contents of i) of theNumbers & "　" & item (contents of i) of theNames & linefeed
	end repeat
	set giveFile to cacheDir & baseName & ".取れなかった分.txt"
	if not noPost then set giveFile to doneDir & baseName & ".取れなかった分.txt"
	do shell script "printf %s " & quoted form of giveText & " > " & quoted form of giveFile
	set warn to warn & return & "・取れなかった " & (count of giveUp) & " ファイルの名前は「" & baseName & ".取れなかった分.txt」に控えました。"
end if
-- 中を見られず開かなかったリストがあるときは、済みにしない（取り残しを忘れないため）
if (count of heldLists) > 0 then
	set AppleScript's text item delimiters to "、"
	set heldText to heldLists as text
	set AppleScript's text item delimiters to ""
	tell current application to activate
	display dialog "開いた分は終わりました。今回は " & sentTotal & " ファイルを" & sendLabel & " に送りました。" & return & return & "まだ開いていないリストがあります：" & heldText & return & "前に送った zip が 4_楽譜_送る に入っている Mac で、もう一度実行すると、足りない分だけを開きます。zip がもう無いときは、最初の質問で「開く」を選んでください。" & warn buttons {{"OK"}} default button "OK" with title scriptTitle
	return
end if
if not noPost then
	try
		do shell script "mkdir -p " & quoted form of doneDir & " && touch " & quoted form of (doneDir & baseName & ".done")
		set myFile to todoDir & baseName & ".applescript"
		do shell script "[ ! -e " & quoted form of myFile & " ] || mv -f " & quoted form of myFile & " " & quoted form of doneDir
	on error errMsg
		set warn to warn & return & "・このスクリプトを「.済み」へ移せませんでした（" & errMsg & "）。送るところまでは終わっています。"
	end try
end if
if noPost then set warn to warn & return & "・ポストが見つからなかったので、zip はダウンロードのフォルダに置きました。Mac mini のポストの 4_楽譜_送る に入れてください。"
tell current application to activate
set headText to "全部そろいました。"
if (count of giveUp) > 0 then set headText to "終わりにしました。"
display dialog headText & "今回は " & sentTotal & " ファイルを" & sendLabel & " に送りました。" & warn buttons {{"OK"}} default button "OK" with title scriptTitle

on error errMsg number errNum
	set AppleScript's text item delimiters to ""
	try
		my clearLock(lockFile)
	end try
	if errNum is -128 then return -- 「キャンセル」で止めた
	tell current application to activate
	display dialog "「" & stage & "」の段階で止まりました：" & return & errMsg & "（" & errNum & "）" & return & return & "ダウンロードした PDF は残っています。このスクリプトをもう一度実行すると、続きから始められます。直らないときは、この窓の文字をそのまま伝えてください。" buttons {{"OK"}} default button "OK" with title scriptTitle
end try

-- 裏方のシェルを動かして、返ってきた文字を返す
on runSh(src, roleName, argList)
	set cmd to "/bin/sh -c " & quoted form of src & " opener " & roleName
	repeat with oneArg in argList
		set cmd to cmd & " " & quoted form of (contents of oneArg)
	end repeat
	return do shell script cmd
end runSh

-- 届いた分を zip にして送り、送ったファイルの数を返す
on sendNow(src, argList)
	set res to paragraphs of (my runSh(src, "send", argList))
	return (item 2 of res) as integer
end sendNow

-- 途中でやめたときの知らせ
on sayStop(sentCount, whereTo, restCount)
	tell current application to activate
	display dialog "ここでやめました。" & return & "今回は " & sentCount & " ファイルを" & whereTo & " に送りました。残りは " & restCount & " ファイルです。" & return & "このスクリプトをもう一度実行すると、まだの分だけを開きます。" buttons {{"OK"}} default button "OK" with title scriptTitle
end sayStop

'''


def build_bundle(works: list, base: str, batch: int, old_lists: list[str], partial: list[str]) -> str:
    # works の各作品は {"title", "files", "from": 元のリストの名前}
    unknown = [w["title"] for w in works if w.get("from") not in old_lists]
    if unknown or set(partial) - set(old_lists):
        raise SystemExit(f"元のリストの名前が --old に無い: {unknown or partial}")
    data: list[str] = []
    seen: set[str] = set()
    for w in works:
        for f in w["files"]:
            num = str(f["n"])
            if not num.isdigit():
                raise SystemExit(f"IMSLP のファイル番号は数字だけにしてください: {num}")
            if num.lstrip("0") in seen:
                raise SystemExit(f"番号が重なっています: {num}")
            seen.add(num.lstrip("0"))
            # 表計算の区切りに使う | は曲名に入れない
            name = f'{w["title"]}　{f["label"]}'.replace("|", "／")
            data.append(f'set end of theRows to "{num}|{old_lists.index(w["from"]) + 1}|{esc(name)}"')
    shell = (Path(__file__).parent / "opener_bundle.sh").read_text(encoding="utf-8").rstrip("\n").split("\n")
    quote = lambda xs: ", ".join(f'"{esc(x)}"' for x in xs)
    text = BUNDLE.format(
        works=len(works), n=len(seen), min_w=MIN_W, min_h=MIN_H, data="\n".join(data),
        old_lists=quote(old_lists), partial_lists=quote(partial),
        shell="\n".join(f'set end of shLines to "{esc(x)}"' for x in shell),
        batch=batch, base=esc(base),
    )
    # 窓を開く・閉じる・画面を測る・ポストを探す部品は、ふつうの版と同じもの（Mac で動いている部品を使い回す）
    parts = TEMPLATE.format(works=0, n=0, min_w=0, min_h=0, data="", numbers="", batch=0, base="")
    text += parts[parts.index("-- 止まって終わるとき・終わったときに") : parts.index("on saveProgress(")].rstrip("\n") + "\n"
    return check_mac(text)


def check_mac(text: str) -> str:
    # 2026-12-14: Mac で動かす前提の確かめ。iCloud 同期のデスクトップで -43 になった path to と alias を使っていないこと
    code = "\n".join(l for l in text.splitlines() if not l.lstrip().startswith("--"))
    for bad in (r"\bpath to\b", r"\bas alias\b", r"\bPOSIX file\b", r'application "Finder"'):
        if re.search(bad, code):
            raise SystemExit(f"雛形に使ってはいけない書き方があります: {bad}")
    return text


def build(works: list, base: str, batch: int) -> str:
    items = [(w["title"], f["label"], str(f["n"])) for w in works for f in w["files"]]
    bad = [num for _, _, num in items if not num.isdigit()]
    if bad:
        raise SystemExit(f"IMSLP のファイル番号は数字だけにしてください: {bad}")
    data: list[str] = []
    last = None
    for title, label, num in items:
        if title != last:
            data.append(f"-- {title}")
            last = title
        data.append(f'set end of theURLs to "https://imslp.org/wiki/Special:ImagefromIndex/{num}"')
        data.append(f'set end of theNames to "{esc(title)}　{esc(label)}"')
    text = TEMPLATE.format(
        works=len(works),
        n=len(items),
        min_w=MIN_W,
        min_h=MIN_H,
        data="\n".join(data),
        numbers=", ".join(f'"{num}"' for _, _, num in items),
        batch=batch,
        base=esc(base),
    )
    return check_mac(text)


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("src")
    ap.add_argument("out")
    ap.add_argument("--batch", type=int, default=12)
    # 以前の呼び出し方との互換のため受け付ける（いまは常にポスト向けの仕上げ）
    ap.add_argument("--post", action="store_true", help=argparse.SUPPRESS)
    # たまった取得リストを1本にまとめ直すとき（中身の作品に "from": 元のリストの名前 を付ける）
    ap.add_argument("--bundle", action="store_true", help="まとめ版を作る（途中でやめても、まだの分だけを開く形）")
    ap.add_argument("--old", nargs="*", default=[], help="--bundle: まとめる前のリストの名前（実行のとき .済み へ片づける）")
    ap.add_argument("--partial", nargs="*", default=[], help="--bundle: そのうち、前に途中まで取ったリストの名前")
    a = ap.parse_args()
    works = json.load(open(a.src, encoding="utf-8"))
    base = Path(a.out).stem
    text = build_bundle(works, base, a.batch, a.old, a.partial) if a.bundle else build(works, base, a.batch)
    # 2026-12-14: 必ず UTF-8（BOM なし・改行 LF）で書く。郵便屋はバイトのまま写す（スクリプトエディタで開いて保存し直さない）
    Path(a.out).write_bytes(text.encode("utf-8"))
    print(sum(len(w["files"]) for w in works), "files")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
