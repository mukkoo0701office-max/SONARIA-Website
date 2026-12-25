# 楽譜まとめ開き（まとめ版）の裏方。make_opener.py --bundle が、この中身を AppleScript に埋め込む（Mac の /bin/sh で動く）
# 引数: <役目> <ダウンロード> <送り先> <控え1> <控え2> <名前> <番号@元のリスト> ...
# 役目: tidy（まとめる前の古いスクリプトを片づける） / prep（元のリストの zip の中を見て、入っていた番号を控える）
#       / open（中を見られないリストを「開く」と決めたことを控える。番号の代わりにリストの名前を渡す）
#       / status（番号ごとの印を1行ずつ） / send（届いた PDF を zip にして送る） / left（送り終わったのにダウンロードに残る PDF の数）
# 控え（2か所に同じものを足していく。消さない）: 送った・前に取った番号、「見た:名前」＝zip の中を見られた元のリスト、「開く:名前」＝中を見られなくても開くと決めた元のリスト、「済:名前」＝全部そろって済んでいる元のリスト
LC_ALL=C
export LC_ALL
mode=$1
dl=$2
send=$3
state=$4
cache=$5
base=$6
shift 6

if [ "$mode" = tidy ]; then
  # まとめる前の古いスクリプトを .済み/旧4_<名前> へ移す（引数: 1_やること/楽譜, .済み, -, -, -, 名前...）。移せずに残った数を返す
  left=0
  mkdir -p "$send" || exit 3
  for p in "$@"; do
    f="$dl$p.applescript"
    if [ -e "$dl.$p.applescript.icloud" ]; then
      if command -v brctl >/dev/null 2>&1; then brctl download "$f" >/dev/null 2>&1; fi
      i=0
      while [ ! -e "$f" ] && [ $i -lt 30 ]; do sleep 1; i=$((i+1)); done
    fi
    if [ -e "$f" ]; then mv -f "$f" "${send}旧4_$p.applescript" 2>/dev/null || true; fi
    if [ -e "$f" ] || [ -e "$dl.$p.applescript.icloud" ]; then left=$((left+1)); fi
  done
  echo "$left"
  exit 0
fi

tab=$(printf '\t')
# 頭の 0 を取った番号を k に入れる（控えと比べるため。#09044 と 9044 を同じに見る）
bare() { k=$1; while [ "${k#0}" != "$k" ]; do k=${k#0}; done; }
load_sent() { sent=" $(cat "$state" "$cache" 2>/dev/null | tr '\n' ' ')"; }
is_sent() { case "$sent" in *" $1 "*) return 0 ;; esac; return 1; }

note() { mkdir -p "$(dirname "$state")" 2>/dev/null; cat "$1" >> "$cache" || return 1; cat "$1" >> "$state" 2>/dev/null; return 0; }

if [ "$mode" = prep ]; then
  # 元のリストごとに1行返す。+名前: 分かった（zip の中を見た・前に見た・全部済み） / -名前: zip が無い / ?名前: zip はあるが中を見られない
  # zip はサイトに出たあと受け入れが消すので、一度見た中身は控えに残し、次の回は zip が無くても分かるようにする
  load_sent
  names=$(ls -1 "$send" 2>/dev/null)
  conv=$(printf '%s\n' "$names" | iconv -f UTF-8-MAC -t UTF-8 2>/dev/null) && names=$conv
  printf '%s\n' "$names" > "$cache.names"
  for a in "$@"; do printf '%s\n' "${a#*@}"; done | sort -u > "$cache.lists"
  : > "$cache.new"
  while IFS= read -r p; do
    [ -n "$p" ] || continue
    if [ -e "$(dirname "$state")/$p.done" ]; then echo "済:$p" >> "$cache.new"; echo "+$p"; continue; fi
    seen=0
    bad=0
    if is_sent "見た:$p"; then seen=1; fi
    while IFS= read -r z; do
      case "$z" in
        "$p"_*.zip)
          if unzip -Z1 "$send$z" > "$cache.list" 2>/dev/null; then
            seen=1
            sed -n 's/^IMSLP0*\([0-9][0-9]*\)-.*$/\1/p' "$cache.list" >> "$cache.new"
            echo "見た:$p" >> "$cache.new"
          else
            bad=1
          fi
          ;;
      esac
    done < "$cache.names"
    if is_sent "開く:$p"; then echo "+$p"; elif [ $bad = 1 ]; then echo "?$p"; elif [ $seen = 1 ]; then echo "+$p"; else echo "-$p"; fi
  done < "$cache.lists"
  # まだ控えに無いものだけを足す
  sort -u "$cache.new" | while IFS= read -r v; do if is_sent "$v"; then :; else printf '%s\n' "$v"; fi; done > "$cache.add"
  if [ -s "$cache.add" ]; then note "$cache.add" || exit 3; fi
  exit 0
fi

if [ "$mode" = open ]; then
  load_sent
  : > "$cache.add"
  for p in "$@"; do if is_sent "開く:$p"; then :; else echo "開く:$p" >> "$cache.add"; fi; done
  if [ -s "$cache.add" ]; then note "$cache.add" || exit 3; fi
  exit 0
fi

if [ "$mode" = status ]; then
  load_sent
  # S=送った・前に取った  D=ダウンロードにあってまだ送っていない  O=まだ
  for a in "$@"; do
    n=${a%%@*}
    bare "$n"
    if is_sent "$k" || is_sent "済:${a#*@}"; then echo S; continue; fi
    m=O
    for f in "$dl"IMSLP"$n"-*.pdf; do [ -s "$f" ] && m=D; done
    echo $m
  done
  exit 0
fi

if [ "$mode" = send ]; then
  limit=${OPENER_LIMIT:-28000000}
  wait_max=${OPENER_WAIT:-120}
  load_sent
  # ダウンロードの途中（.download）と、iCloud にだけある PDF は、最大 2 分待つ
  i=0
  while [ $i -lt "$wait_max" ]; do
    busy=0
    for a in "$@"; do
      n=${a%%@*}
      bare "$n"
      if is_sent "$k"; then continue; fi
      got=0
      for f in "$dl"IMSLP"$n"-*.pdf; do if [ -s "$f" ]; then got=1; fi; done
      [ $got = 0 ] || continue
      for f in "$dl"IMSLP"$n"-*.pdf.download "$dl".IMSLP"$n"-*.pdf.icloud; do
        [ -e "$f" ] || continue
        busy=1
        case "$f" in
          *.icloud) g=${f##*/.}; if command -v brctl >/dev/null 2>&1; then brctl download "$dl${g%.icloud}" >/dev/null 2>&1; fi ;;
        esac
      done
    done
    [ $busy = 1 ] || break
    sleep 1
    i=$((i+1))
  done
  # 送る PDF を選ぶ。同じ番号で中身も同じ2つ目（「-2」）は入れない
  : > "$cache.pick"
  for a in "$@"; do
    n=${a%%@*}
    bare "$n"
    if is_sent "$k"; then continue; fi
    first=
    for f in "$dl"IMSLP"$n"-*.pdf; do
      [ -s "$f" ] || continue
      if [ -z "$first" ]; then first=$f; elif cmp -s "$first" "$f"; then printf '%s\t%s\t%s\n' "$k" 0 "$f" >> "$cache.pick"; continue; fi
      printf '%s\t%s\t%s\n' "$k" "$(wc -c < "$f" | tr -d ' ')" "$f" >> "$cache.pick"
    done
  done
  mkdir -p "$send" || exit 3
  stamp=$(date +%Y%m%d-%H%M%S)
  zips=0
  files=0
  sum=0
  : > "$cache.part"
  flush() {
    [ -s "$cache.part" ] || return 0
    zips=$((zips+1))
    t="$cache.$stamp.zip"
    rm -f "$t"
    awk -F "$tab" '$2 != "0" {print $3}' "$cache.part" | zip -q -j "$t" -@ || { rm -f "$t"; echo "zip を作れませんでした（空き容量か、PDF が開けないかもしれません）" >&2; return 1; }
    want=$(awk -F "$tab" '$2 != "0"' "$cache.part" | wc -l | tr -d ' ')
    have=$(unzip -Z1 "$t" | wc -l | tr -d ' ')
    if [ "$want" != "$have" ] || ! unzip -tq "$t" >/dev/null; then rm -f "$t"; echo "zip の中身が合いませんでした（${have} / ${want}）" >&2; return 1; fi
    out="$send${base}_${stamp}_$zips.zip"
    mv -f "$t" "$out" && [ -s "$out" ] || { echo "zip を送り先へ移せませんでした" >&2; return 1; }
    cut -f1 "$cache.part" | sort -u > "$cache.nums"
    note "$cache.nums" || return 1
    files=$((files+want))
    # 送れた PDF だけゴミ箱へ（同じ名前がゴミ箱にあれば、頭に時刻を付けて入れる）
    while IFS="$tab" read -r pk ps pf; do
      to="$HOME/.Trash/${pf##*/}"
      if [ -e "$to" ]; then to="$HOME/.Trash/${stamp}_${pf##*/}"; fi
      mv -n "$pf" "$to" 2>/dev/null
    done < "$cache.part"
    : > "$cache.part"
    sum=0
  }
  while IFS="$tab" read -r k s f; do
    if [ "$s" -gt 0 ] && [ $sum -gt 0 ] && [ $((sum+s)) -gt "$limit" ]; then flush || exit 4; fi
    printf '%s\t%s\t%s\n' "$k" "$s" "$f" >> "$cache.part"
    sum=$((sum+s))
  done < "$cache.pick"
  flush || exit 4
  echo "$zips"
  echo "$files"
  exit 0
fi

if [ "$mode" = left ]; then
  load_sent
  c=0
  for a in "$@"; do
    n=${a%%@*}
    bare "$n"
    is_sent "$k" || continue
    for f in "$dl"IMSLP"$n"-*.pdf; do [ -e "$f" ] && c=$((c+1)); done
  done
  echo "$c"
  exit 0
fi
exit 2
