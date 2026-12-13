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
property v3Mark : "STRAURA_OPENER_V3"

-- 2026-12-14 改：path to …（me・home・desktop）と Finder の alias を使わない（iCloud 同期のデスクトップで -43 で止まったため）。
-- 道筋はシェル（$HOME）で文字として作り、移動は mv。段階ごとに stage を書き換え、止まったら日本語で段階を出す
set stage to "はじめの準備"
try
set stage to "ポストの場所を調べる"
set homeDir to do shell script "printf %s \"$HOME\""
set post to my findPost(homeDir)
if post is "" then return
set todoDir to post & "1_やること/楽譜/"
set doneDir to todoDir & ".済み/"
do shell script "test -d " & quoted form of todoDir

-- iCloud でまだ落ちていないスクリプトがあれば、読み込みを頼んでおく（失敗しても先へ進む）
try
	do shell script "if command -v brctl >/dev/null 2>&1; then brctl download " & quoted form of todoDir & " >/dev/null 2>&1; fi; true"
end try

set skipped to {}
repeat
	set stage to "次にやる楽譜のスクリプトを探す"
	-- iCloud でまだ落ちていない（雲のマークの）スクリプトは「.名前.applescript.icloud」の形で置かれている。読み込みを頼み、最大 1 分待つ
	set cloudLeft to my waitCloud(todoDir)
	set scriptPath to my nextScript(todoDir, doneDir, skipped)
	if scriptPath is "" then
		tell current application to activate
		if cloudLeft then
			display dialog "楽譜のスクリプトが、まだ iCloud から Mac に落ちてきていません。" & return & "少し待ってから、もう一度ここを押してください。" buttons {"OK"} default button "OK" with title scriptTitle
		else if (count of skipped) = 0 then
			display dialog "今やる楽譜はありません。" & return & "新しい楽譜のスクリプトが届いたら、またここを押してください。" & my oldNote(todoDir) buttons {"OK"} default button "OK" with title scriptTitle
		else
			display dialog "ほかに今やる楽譜はありません。" buttons {"OK"} default button "OK" with title scriptTitle
		end if
		return
	end if
	set targetName to do shell script "basename " & quoted form of scriptPath
	set stem to text 1 thru -13 of targetName -- 「.applescript」（12文字）を除いた名前

	-- 雲のマークのまま（中身がまだ落ちていない）なら、最大 1 分待つ
	try
		do shell script "command -v brctl >/dev/null 2>&1 && brctl download " & quoted form of scriptPath & " >/dev/null 2>&1; i=0; while [ ! -s " & quoted form of scriptPath & " ] && [ $i -lt 60 ]; do sleep 1; i=$((i+1)); done; [ -s " & quoted form of scriptPath & " ]"
	on error
		tell current application to activate
		display dialog "止まりました：「" & stem & "」の中身が、まだ iCloud から Mac に落ちてきません。" & return & "少し待ってから、もう一度ここを押してください。" buttons {"OK"} default button "OK" with title scriptTitle
		return
	end try

	tell current application to activate
	set b to button returned of (display dialog "いちばん古い楽譜のスクリプトを動かします。" & return & return & "「" & stem & "」" buttons {"やめる", "動かす"} default button "動かす" with title scriptTitle)
	if b is "やめる" then return

	-- 動かす（楽譜のスクリプトの中の確認の窓に従って進む）
	try
		-- テキストの .applescript を UTF-8 として読んで動かす（日本語が化けないように）
		set stage to "「" & stem & "」を動かす"
		run script (do shell script "cat " & quoted form of scriptPath)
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
				do shell script "mkdir -p " & quoted form of doneDir & " && mv -f " & quoted form of scriptPath & " " & quoted form of doneDir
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
on error errMsg number errNum
	if errNum is -128 then return -- 「キャンセル」で止めた
	tell current application to activate
	display dialog "「" & stage & "」の段階で止まりました：" & return & errMsg & "（" & errNum & "）" & return & return & "もう一度ここを押すと、やり直せます。直らないときは、この窓の文字をそのまま伝えてください。" buttons {"OK"} default button "OK" with title scriptTitle
end try

-- ポストのフォルダを探す。デスクトップ → iCloud Drive の Desktop → iCloud Drive の直下の順。無ければ日本語で場所を聞く
on findPost(homeDir)
	set cands to {homeDir & "/Desktop/ポスト/", homeDir & "/Library/Mobile Documents/com~apple~CloudDocs/Desktop/ポスト/", homeDir & "/Library/Mobile Documents/com~apple~CloudDocs/ポスト/"}
	repeat with c in cands
		try
			do shell script "test -d " & quoted form of (contents of c)
			return contents of c
		end try
	end repeat
	tell current application to activate
	try
		set f to choose folder with prompt "「ポスト」のフォルダが見つかりません。ポストのフォルダ（中に「1_やること」と「4_楽譜_送る」があるフォルダ）を選んでください。"
		return POSIX path of f
	on error
		display dialog "ポストのフォルダが選ばれなかったので、ここで止めました。ポストの場所を確かめてから、もう一度押してください。" buttons {"OK"} default button "OK" with title scriptTitle
		return ""
	end try
end findPost

-- 雲のマークのスクリプトの読み込みを頼み、最大 1 分待つ。待ったあとも残っていれば true
on waitCloud(todoDir)
	try
		do shell script "cd " & quoted form of todoDir & " && for f in .*.applescript.icloud; do [ -e \"$f\" ] || continue; g=\"${f#.}\"; command -v brctl >/dev/null 2>&1 && brctl download \"${g%.icloud}\" >/dev/null 2>&1; done; i=0; while ls -A | grep -q '^\\..*\\.applescript\\.icloud$' && [ $i -lt 60 ]; do sleep 1; i=$((i+1)); done; ! ls -A | grep -q '^\\..*\\.applescript\\.icloud$'"
		return false
	on error
		return true
	end try
end waitCloud

-- 古い形（印 STRAURA_OPENER_V3 の無い形。Mac で -43 で止まる）のスクリプトは動かさない。残っていれば一言添える
on oldNote(todoDir)
	try
		set k to (do shell script "cd " & quoted form of todoDir & " && ls -1 | grep '\\.applescript$' | grep -v '^00_' | while IFS= read -r f; do grep -q " & quoted form of v3Mark & " \"$f\" || echo x; done | wc -l | tr -d ' '") as integer
		if k > 0 then
			set noteText to return & return & "（古い形のスクリプトが " & k & " 本ありますが、使いません。新しい版が届いています）"
			return noteText
		end if
	end try
	return ""
end oldNote

-- まだ済んでいない楽譜のスクリプトのうち、名前の順（＝古い順）でいちばん先の1本の場所を返す。無ければ ""
-- 入口自身（00_ で始まる名前）・隠しファイル・.done のあるもの・今回すでに済まなかったもの・古い形（V3 の印が無いもの）は飛ばす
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
			if not isDone then
				-- 古い形は飛ばす
				try
					do shell script "grep -q " & quoted form of v3Mark & " " & quoted form of (todoDir & nm)
					return todoDir & nm
				end try
			end if
		end if
	end repeat
	return ""
end nextScript
