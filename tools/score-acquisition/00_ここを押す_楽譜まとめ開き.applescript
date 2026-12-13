-- 楽譜まとめ開きの入口（ずっと置いたままにするファイル。.済み へは移さない）
-- 使い方: このファイルをダブルクリック →「スクリプトエディタ」の ▶（実行）を押す
-- 同じフォルダにある、まだ済んでいない楽譜の AppleScript を古い順に探し、いちばん古い1本を動かします
-- 1本終わるたびに、次の1本も続けるかを聞きます（ZIP を ポスト/4_楽譜_送る へ送るのは、楽譜のスクリプトの役目）
-- 楽譜の AppleScript は tools/score-acquisition/make_opener.py で作る。この入口の正本も同じフォルダにある
-- （郵便屋へ：この入口は 1_やること/楽譜 にいつも1本だけ置く。.done は作らない）

use AppleScript version "2.4"
use scripting additions

property scriptTitle : "楽譜まとめ開き（入口）"
property launcherPrefix : "00_"
property v2Mark : "STRAURA_OPENER_V2"

-- この入口のあるフォルダ（iCloud 同期のデスクトップでも、実体の場所で扱う）
set myPath to ""
try
	set myPath to POSIX path of (path to me)
end try
if myPath is "" or myPath does not end with ".applescript" then
	tell current application to activate
	display dialog "この入口は、ポストの「1_やること/楽譜」に保存されたファイルから実行してください。" buttons {"OK"} default button "OK" with title scriptTitle
	return
end if
set todoDir to do shell script "cd \"$(dirname " & quoted form of myPath & ")\" && pwd -P"
set todoDir to todoDir & "/"
set doneDir to todoDir & ".済み/"

-- iCloud でまだ落ちていないスクリプトがあれば、読み込みを頼んでおく（失敗しても先へ進む）
try
	do shell script "brctl download " & quoted form of todoDir & " >/dev/null 2>&1; true"
end try

set skipped to {}
repeat
	-- iCloud でまだ落ちていない（雲のマークの）スクリプトは「.名前.applescript.icloud」の形で置かれている。読み込みを頼み、最大 1 分待つ
	set cloudLeft to my waitCloud(todoDir)
	set scriptPath to my nextScript(todoDir, doneDir, skipped)
	if scriptPath is "" then
		tell current application to activate
		if cloudLeft then
			display dialog "楽譜のスクリプトが、まだ iCloud から Mac に落ちてきていません。" & return & "少し待ってから、もう一度ここを押してください。" buttons {"OK"} default button "OK" with title scriptTitle
		else if (count of skipped) = 0 then
			display dialog "今やる楽譜はありません。" & return & "新しい楽譜のスクリプトが届いたら、またここを押してください。" buttons {"OK"} default button "OK" with title scriptTitle
		else
			display dialog "ほかに今やる楽譜はありません。" buttons {"OK"} default button "OK" with title scriptTitle
		end if
		return
	end if
	set targetName to do shell script "basename " & quoted form of scriptPath
	set stem to text 1 thru -13 of targetName -- 「.applescript」（12文字）を除いた名前

	-- 雲のマークのまま（中身がまだ落ちていない）なら、最大 1 分待つ
	try
		do shell script "brctl download " & quoted form of scriptPath & " >/dev/null 2>&1; i=0; while [ ! -s " & quoted form of scriptPath & " ] && [ $i -lt 60 ]; do sleep 1; i=$((i+1)); done; [ -s " & quoted form of scriptPath & " ]"
	on error
		tell current application to activate
		display dialog "止まりました：「" & stem & "」の中身が、まだ iCloud から Mac に落ちてきません。" & return & "少し待ってから、もう一度ここを押してください。" buttons {"OK"} default button "OK" with title scriptTitle
		return
	end try

	-- 古い形（入口から動かせない形）のときは、そのスクリプトを開いて ▶ を押してもらう
	set isV2 to false
	try
		do shell script "grep -q " & quoted form of v2Mark & " " & quoted form of scriptPath
		set isV2 to true
	end try
	if not isV2 then
		tell current application to activate
		set b to button returned of (display dialog "「" & stem & "」は前の形のスクリプトなので、この入口からは動かせません。" & return & "スクリプトエディタで開くので、開いた窓の ▶（実行）を押してください。" buttons {"やめる", "開く"} default button "開く" with title scriptTitle)
		if b is "開く" then
			tell application "Script Editor"
				activate
				open (POSIX file scriptPath)
			end tell
		end if
		return
	end if

	tell current application to activate
	set b to button returned of (display dialog "いちばん古い楽譜のスクリプトを動かします。" & return & return & "「" & stem & "」" buttons {"やめる", "動かす"} default button "動かす" with title scriptTitle)
	if b is "やめる" then return

	-- 動かす（楽譜のスクリプトの中の確認の窓に従って進む）
	try
		-- テキストの .applescript を UTF-8 として読んで動かす（日本語が化けないように）
		run script (read (POSIX file scriptPath) as «class utf8»)
	on error errMsg number errNum
		if errNum is -128 then return -- 途中で「キャンセル」を押した
		tell current application to activate
		display dialog "止まりました：「" & stem & "」を動かすところでエラーが出ました。" & return & return & errMsg & return & return & "もう一度ここを押すと、同じスクリプトの続きから動かせます。" buttons {"OK"} default button "OK" with title scriptTitle
		return
	end try

	-- 全部そろって送れたら（.done がある）、そのスクリプトを .済み へ移す。そろわなかったら、そのまま残す
	set finished to false
	try
		do shell script "test -e " & quoted form of (doneDir & stem & ".done")
		set finished to true
	end try
	if finished then
		set stillHere to false
		try
			do shell script "test -e " & quoted form of scriptPath
			set stillHere to true
		end try
		if stillHere then
			try
				set srcAlias to (POSIX file scriptPath) as alias
				set dstAlias to (POSIX file doneDir) as alias
				tell application "Finder" to move srcAlias to dstAlias with replacing
			on error errMsg
				tell current application to activate
				display dialog "「" & stem & "」は送り終わりましたが、「.済み」へ移せませんでした。" & return & errMsg & return & return & "送るところまでは終わっています。このファイルは手で「.済み」へ移しても大丈夫です。" buttons {"OK"} default button "OK" with title scriptTitle
			end try
		end if
	else
		-- 今回は済まなかった。次に押したときも同じものから始める。続けて別のものへ進むかだけ聞く
		set end of skipped to targetName
	end if

	set nextOne to my nextScript(todoDir, doneDir, skipped)
	if nextOne is "" then
		tell current application to activate
		if finished then
			display dialog "「" & stem & "」が終わりました。今やる楽譜は、これで全部です。" buttons {"OK"} default button "OK" with title scriptTitle
		else
			display dialog "ほかに今やる楽譜はありません。" & return & "「" & stem & "」は、もう一度ここを押すと続きから動かせます。" buttons {"OK"} default button "OK" with title scriptTitle
		end if
		return
	end if
	set nextName to do shell script "basename " & quoted form of nextOne & " .applescript"
	tell current application to activate
	set head to "「" & stem & "」が終わりました。"
	if not finished then set head to "「" & stem & "」は、まだ全部そろっていません（もう一度ここを押すと続きから動かせます）。"
	set b to button returned of (display dialog head & return & return & "次の楽譜「" & nextName & "」も続けますか？" buttons {"ここでやめる", "続ける"} default button "続ける" with title scriptTitle)
	if b is "ここでやめる" then return
end repeat

-- 雲のマークのスクリプトの読み込みを頼み、最大 1 分待つ。待ったあとも残っていれば true
on waitCloud(todoDir)
	try
		do shell script "cd " & quoted form of todoDir & " && for f in .*.applescript.icloud; do [ -e \"$f\" ] || continue; g=\"${f#.}\"; brctl download \"${g%.icloud}\" >/dev/null 2>&1; done; i=0; while ls -A | grep -q '^\\..*\\.applescript\\.icloud$' && [ $i -lt 60 ]; do sleep 1; i=$((i+1)); done; ! ls -A | grep -q '^\\..*\\.applescript\\.icloud$'"
		return false
	on error
		return true
	end try
end waitCloud

-- まだ済んでいない楽譜のスクリプトのうち、名前の順（＝古い順）でいちばん先の1本の場所を返す。無ければ ""
-- 入口自身（00_ で始まる名前）・隠しファイル・.done のあるもの・今回すでに済まなかったものは飛ばす
on nextScript(todoDir, doneDir, skipped)
	set names to paragraphs of (do shell script "cd " & quoted form of todoDir & " && ls -1 | grep '\\.applescript$' | LC_ALL=C sort; true")
	repeat with nm in names
		set nm to contents of nm
		if nm is not "" and nm does not start with launcherPrefix and nm does not start with "." and skipped does not contain nm then
			set st to text 1 thru -13 of nm
			set isDone to false
			try
				do shell script "test -e " & quoted form of (doneDir & st & ".done")
				set isDone to true
			end try
			if not isDone then return todoDir & nm
		end if
	end repeat
	return ""
end nextScript
