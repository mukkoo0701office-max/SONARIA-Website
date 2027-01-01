/* =====================================================================
   貯めた音の画面：貯める → 落とす → 使う（STRAURA で足した部分。tools/pyoko-synth/bank-ui.js）
   貯めた音は、今までと同じ所（S.user。見る人の端末の中だけ）に入れる。前に残した音もそのまま出る
   ===================================================================== */
(() => {
  const set = Object.assign({ kind: 'sf2', echo: 1, a4: 440, step: 3 }, S.bank || {}), ICO = { dl: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11M7 11l5 5 5-5M5 20h14"/></svg>', play: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4l14 8-14 8z"/></svg>' };
  let open = -1, gone = null, job = null, made = null, soft = 'logic', showHow = 0, showSet = 0;
  const opts = () => ({ kind: set.kind, a4: set.a4, step: set.step, echo: !!set.echo });
  const mb = n => n < 1e7 ? (n / 1e6).toFixed(1) + 'MB' : n < 1e9 ? Math.round(n / 1e6) + 'MB' : (n / 1e9).toFixed(1) + 'GB';
  const touch = matchMedia('(pointer:coarse)').matches;

  /* いちばん上の帯の右に、いつも見える入口を置く */
  const pill = document.createElement('button'); pill.id = 'st-stock'; pill.setAttribute('aria-haspopup', 'dialog'); pill.innerHTML = '<span>貯めた音</span><b></b>' + ICO.dl; document.querySelector('.st-bar').appendChild(pill);
  const count = () => { const n = S.user.length, t = job ? Math.floor(job.at * 100) + '%' : String(n); if (pill.children[1].textContent !== t) pill.children[1].textContent = t; pill.setAttribute('aria-label', job ? `音源を作っている。${t}` : `貯めた音 ${n}個。一覧と、まとめて落とすボタンを開く`) };
  pill.onclick = () => { gone = null; open = -1; sheet() }; document.addEventListener('click', () => setTimeout(count, 0));

  /* 貯める：同じ名前でも上書きしない。中身が同じなら増やさない */
  const core = p => { const q = BK.tidy(p); return JSON.stringify([q.slots.map(s => s.on ? s : 0), q.fx, q.lfo]) };
  /* 名前だけの変更は「戻す・進む」に数えない（数えると、「進む」の先にある、まだ貯めていない音が消える） */
  const rename = n => { track(); S.patch.name = n; if (curP !== null) curP = JSON.stringify(S.patch); chips() };
  $('fav').onclick = () => {
    const now = core(S.patch), had = S.user.find(u => core(u) === now); if (had) { toast('「' + had.name + '」は、もう貯めてある'); return }
    const p = JSON.parse(JSON.stringify(S.patch)), base = (p.name || 'なまえなし').replace(/ その\d+$/, ''); let k = 2; p.cat = 'じぶん'; while (S.user.some(u => u.name === p.name)) p.name = base + ' その' + k++;
    S.user.push(p); rename(p.name); save(); count(); toast('「' + p.name + '」を貯めた'); pill.classList.remove('pop'); void pill.offsetWidth; pill.classList.add('pop');
    /* 端末に、消さないでと頼む。Firefox は許可の窓が出るので頼まない */
    try { if (!/firefox/i.test(navigator.userAgent) && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}) } catch (e) {}
  };

  /* 使い方。各社の説明書で読み込めると確かめた道だけを書く（docs/decisions/0046） */
  const SF = '<li>無料の「sforzando」（プラグイン）を入れる</li>';
  const HOW = {
    logic: ['Logic Pro', '<li>落としたファイルを、Mac の「ミュージック」→「Audio Music Apps」→「Sampler Instruments」のフォルダに入れる</li><li>Logic Pro で、音源の「Sampler」を開く</li><li>Sampler のいちばん上の、名前が出ている所を押して、入れたファイルの名前から音を選ぶ</li>'],
    garage: ['GarageBand', SF + '<li>GarageBand の音源のトラックで、音源に sforzando を選ぶ</li><li>sforzando の画面に、落としたファイルを重ねて放す</li>'],
    studio: ['Studio One', '<li>音源の「Presence」を出す</li><li>Presence の画面に、落としたファイルを重ねて放す</li>'],
    fl: ['FL Studio', '<li>音源の「DirectWave」を出す</li><li>落としたファイルを読み込んで、音を選ぶ</li>'],
    live: ['Ableton Live', SF + '<li>Live のトラックに sforzando を入れる</li><li>sforzando の画面に、落としたファイルを重ねて放す</li>'],
    cubase: ['Cubase', SF + '<li>Cubase の音源のトラックで、sforzando を選ぶ</li><li>sforzando の画面に、落としたファイルを重ねて放す</li>'],
    muse: ['MuseScore', '<li>MuseScore を開く</li><li>画面に、落としたファイルを重ねて放す</li><li>ミキサーを出して、楽器の音を選ぶ所で、入れた音を選ぶ</li>'],
    etc: ['そのほか', '<li>「SF2」か「SoundFont」を読めるソフトなら、そのまま開ける</li><li>読めないときは、無料の sforzando を使う。または「くわしく決める」で「SFZ と WAV」を選んで落とす</li>'],
  };
  const ZIP_HOW = '<li>落とした ZIP を開く</li>' + SF + '<li>音楽ソフトの音源に sforzando を選ぶ</li><li>sforzando の画面に、使いたい音のフォルダの中の「.sfz」のファイルを重ねて放す</li>';
  const iphone = touch ? '<p>iPhone・iPad で作ったファイルは、AirDrop などでパソコンに送ってから使う。</p>' : '';
  const how = () => (made ? made.kind : set.kind) === 'zip' ? `<ol class="bk-how">${ZIP_HOW}</ol><p>サンプラーに、wav フォルダの音を並べて使うこともできる。</p>${iphone}` : `<div class="bk-tabs" role="group" aria-label="使うソフト">${Object.keys(HOW).map(k => `<button data-soft="${k}" aria-pressed="${soft === k}">${HOW[k][0]}</button>`).join('')}</div><ol class="bk-how">${HOW[soft][1]}</ol>${iphone}`;
  const pick = (key, label, items) => `<div class="bk-set"><span>${label}</span><div role="group" aria-label="${label}">${items.map(([v, t]) => `<button data-set="${key}" data-v="${v}" aria-pressed="${String(set[key]) === String(v)}">${t}</button>`).join('')}</div></div>`;

  /* 作ったファイルが、今の一覧・今の決め方と同じ中身か。変わっていたら捨てて「まとめて落とす」に戻す（どこで変えても、古い物を「できた」と出さない） */
  const sign = list => JSON.stringify([opts(), list.map(p => [p.name, core(p)])]);
  const now = m => sign(m.one ? S.user.filter(u => u === m.one) : S.user);
  const old = () => { if (made) { URL.revokeObjectURL(made.url); made = null } };
  const MAX = 120; /* SoundFont 2 の表に入る音の数（きれい・ひびき入りで 123 まで） */

  function foot() {
    const n = S.user.length;
    if (job) return `<div class="bk-box"><strong>${job.n > 1 ? job.n + '個の音を' : '音を'}1つのファイルにしている</strong><div class="bk-bar" role="progressbar" aria-label="進みぐあい" aria-valuemin="0" aria-valuemax="100"><i></i></div><p id="bk-now" role="status"></p><p>できるまで、この画面を開いたままにしておく。</p><div class="bk-two"><button data-do="stop">やめる</button></div></div>`;
    if (made) return `<div class="bk-box"><strong>できた</strong><p>${esc(made.name)}（${mb(made.blob.size)}）</p>${made.late ? '<p>作っている間に変えた分は、入っていない。入れるなら「作り直す」。</p>' : ''}${made.share ? '<button class="bk-big" data-do="share">送る・保存する<small>AirDrop でパソコンへ、または「ファイル」へ</small></button>' : `<a class="bk-big" href="${made.url}" download="${esc(made.name)}">この端末に保存する</a>`}<div class="bk-two">${made.share ? `<a class="bk-alt" href="${made.url}" download="${esc(made.name)}" style="display:grid;place-items:center;min-height:44px;font-size:13px;font-weight:700;color:var(--mut)">ダウンロードで保存する</a>` : ''}<button data-do="again">${made.one && !made.late ? 'ほかの音も落とす' : '作り直す'}</button></div></div>`;
    if (!n) return '';
    const b = BK.bytes(S.user, opts());
    return `<button class="bk-big" data-do="all">まとめて落とす<small>${n}個の音を1つのファイルに。だいたい ${mb(b)}</small></button>${n > MAX ? `<p style="margin-top:8px">1つのファイルに入るのは ${MAX}個まで。音を減らしてから落とす。</p>` : b > 3.5e9 ? '<p style="margin-top:8px">大きすぎて1つにできない。「くわしく決める」で「かるい」にするか、音を減らす。</p>' : b > (touch ? 2.5e8 : 6e8) && set.step < 6 ? '<p style="margin-top:8px">大きいので時間がかかる。「くわしく決める」で「かるい」にすると、だいたい半分になる。</p>' : ''}`
  }
  function sheet() {
    if (made && made.now !== now(made)) old();
    const was = !$('sheet').hidden && !!$('bk-foot'), top = was ? $('sheet').firstElementChild.scrollTop : 0, from = back;
    const rows = S.user.map((p, i) => `<div class="bk-row${p.name === S.patch.name ? ' on' : ''}"><button class="bk-go" data-play="${i}" aria-label="${esc(p.name)} を鳴らす"><i>${String(i + 1).padStart(2, '0')}</i><span>${esc(p.name)}</span>${ICO.play}</button><button class="bk-more" data-more="${i}" aria-expanded="${open === i}" aria-label="${esc(p.name)} の名前・順番・けす">…</button>${open === i ? `<div class="bk-sub"><input type="text" maxlength="24" aria-label="音の名前" value="${esc(p.name)}"><button data-name="${i}">名前を決める</button><button data-one="${i}"${job ? ' disabled' : ''}>この音だけ落とす</button><button data-up="${i}"${i ? '' : ' disabled'}>上へ</button><button data-del="${i}">けす</button></div>` : ''}</div>`).join('');
    const d = openSheet(`<ol class="bk-flow"><li><b>貯める</b>気に入ったら押す</li><li><b>落とす</b>1つのファイルに</li><li><b>使う</b>音楽ソフトで弾く</li></ol>
${S.user.length ? `<div class="bk-list">${rows}</div>` : '<div class="bk-box"><strong>まだ何も貯めていない</strong><p>音を作って「貯める」を押すと、ここに並ぶ。</p></div>'}
${gone ? `<div class="bk-box"><p style="margin:0">「${esc(gone.p.name)}」をけした</p><div class="bk-two"><button data-do="undo">もとにもどす</button></div></div>` : ''}<div id="bk-foot">${foot()}</div>
<details id="bk-d1"${showHow || made ? ' open' : ''}><summary>音楽ソフトでの使い方</summary>${how()}</details>
<details id="bk-d2"${showSet ? ' open' : ''}><summary>くわしく決める</summary>
${pick('kind', '形', [['sf2', '1つのファイル<br>（SF2）'], ['zip', 'SFZ と WAV<br>（ZIP）']])}${pick('echo', 'ひびき', [[1, '入れる'], [0, '入れない']])}${pick('a4', 'ラの高さ', [[440, '440'], [442, '442'], ...(S.a4 !== 440 && S.a4 !== 442 ? [[S.a4, S.a4]] : [])])}${pick('step', '細かさ', [[3, 'きれい'], [6, 'かるい']])}
<p>形：SF2 を読めないソフトには「SFZ と WAV」。<br>ひびき：ディレイとリバーブ。入れないと、ソフトの側で好きなひびきを足せる。<br>ラの高さ：ふつうの音楽ソフトは 440。<br>細かさ：「きれい」は 3鍵ごと、「かるい」は 6鍵ごとに音を取る。<br>入る物：48kHz・ステレオ・低いドから高いドまで 7オクターブ（外側の鍵盤も鳴る）。のばす音は切れ目なく続く。強弱つき。</p></details>
<p style="margin-top:10px">音は、この端末の中だけに残る。大事な音は、落としておくと安心。シンセのつまみは、落とした後は動かせない。</p>`, '貯めた音');
    d.scrollTop = top; if (was) back = from && from.isConnected ? from : pill; /* 書き直しただけのときは、とじた後に戻る先を変えない */
    wire(d); paint()
  }
  const redo = () => { if (!$('sheet').hidden && $('bk-foot')) sheet() };
  function paint() { count(); const f = $('bk-foot'); if (!f || !job) return; const b = f.querySelector('.bk-bar'); if (!b) return; b.firstElementChild.style.width = job.at * 100 + '%'; b.setAttribute('aria-valuenow', Math.round(job.at * 100)); const t = `${Math.min(job.n, job.i + 1)} / ${job.n}　${job.names[job.i] || ''}`; if ($('bk-now').textContent !== t) $('bk-now').textContent = t }

  /* 聞き直す：その音に切り替えて、ドとソを鳴らす（「戻す」で前の音に戻れる） */
  function play(i) {
    lastE = 0; setPatch(S.user[i], 1); audio(); const n = S.oct * 12 + 12;
    [0, 7].forEach((d, k) => setTimeout(() => { const v = noteOn(n + d); setTimeout(() => { if (v.tOff == null && !held.has(v.note)) release(v) }, 620) }, 30 + k * 260))
  }
  async function start(list, one) {
    if (job || !list.length) return; if (list.length > MAX) { toast(`1つのファイルに入るのは ${MAX}個まで`); return } if (BK.bytes(list, opts()) > 3.5e9) { toast('大きすぎる。「かるい」にするか、音を減らす'); return }
    old(); const o = opts(), m = { one, kind: o.kind }, was = now(m), me = job = { at: 0, i: 0, n: list.length, names: list.map(p => p.name), stop: 0 }; let lock = null; sheet(); $('bk-foot').scrollIntoView({ block: 'nearest' });
    try { lock = navigator.wakeLock ? await navigator.wakeLock.request('screen').catch(() => null) : null } catch (e) {}
    try {
      const r = await BK.build(JSON.parse(JSON.stringify(list)), o, (at, i) => { me.at = at; me.i = i; paint(); return !me.stop });
      let share = false; if (touch) try { const f = new File([r.blob], r.name, { type: r.blob.type }); share = !!(navigator.canShare && navigator.canShare({ files: [f] })) && f } catch (e) {}
      made = { ...r, ...m, url: URL.createObjectURL(r.blob), share, now: now(m) }; made.late = made.now !== was; job = null; showHow = 1; if ($('sheet').hidden) toast('音源ができた。「貯めた音」から保存できる')
    } catch (e) { job = null; toast(me.stop ? 'やめた' : '作れなかった。「かるい」にするか、音を減らして、もう一度') }
    if (lock) lock.release().catch(() => {}); count(); redo(); const f = $('bk-foot'); if (made && f) f.scrollIntoView({ block: 'nearest' })
  }
  function wire(d) {
    const on = (k, fn) => d.querySelectorAll(`[data-${k}]`).forEach(b => b.onclick = () => fn(b.dataset[k], b));
    const keep = () => { showHow = $('bk-d1').open ? 1 : 0; showSet = $('bk-d2').open ? 1 : 0 };
    d.querySelectorAll('details').forEach(x => x.ontoggle = keep);
    on('play', i => { play(+i); d.querySelectorAll('.bk-row').forEach((r, k) => r.classList.toggle('on', k === +i)) });
    on('more', i => { open = open === +i ? -1 : +i; sheet(); const b = $('sheet').querySelector(`[data-more="${i}"]`); if (b) b.focus({ preventScroll: true }) });
    on('name', (i, b) => { const p = S.user[+i], n = b.parentNode.querySelector('input').value.trim(); if (!n) return; if (S.user.some((u, k) => k !== +i && u.name === n)) { toast('同じ名前の音がある'); return } if (S.patch.name === p.name) rename(n); p.name = n; open = -1; save(); sheet() });
    on('up', i => { const k = +i; [S.user[k - 1], S.user[k]] = [S.user[k], S.user[k - 1]]; open = k - 1; save(); sheet() });
    on('del', i => { gone = { p: S.user.splice(+i, 1)[0], i: +i }; open = -1; save(); sheet() });
    on('one', i => { open = -1; start([S.user[+i]], S.user[+i]) });
    on('soft', k => { soft = k; showHow = 1; sheet() });
    on('set', (k, b) => { set[k] = k === 'kind' ? b.dataset.v : +b.dataset.v; S.bank = set; showSet = 1; save(); sheet() });
    on('do', async k => {
      if (k === 'all') start(S.user); if (k === 'stop' && job) { job.stop = 1; $('bk-now').textContent = 'やめている' }
      if (k === 'undo' && gone) { S.user.splice(gone.i, 0, gone.p); gone = null; save(); sheet() } if (k === 'again') { old(); sheet() }
      if (k === 'share' && made) try { await navigator.share({ files: [made.share] }) } catch (e) { if (e && e.name !== 'AbortError') toast('送れなかった。下の「ダウンロードで保存する」を使う') }
    })
  }
  addEventListener('beforeunload', e => { if (job) e.preventDefault() });
  count()
})();
