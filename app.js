/* 畫面與操作 */
(function () {
const S = VMStore, L = VMLogic, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => '$' + Math.round(n).toLocaleString('en-US');
const ROLE = { guest: '一般使用者', pending: '待核准', kitchen: '廚房', buyer: '採購', admin: '管理者' };
const MODE = { TB: '桌菜、自助式', T: '桌菜', B: '自助式' };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let homeQ = '', F = { q: '', c: '', st: '', x: '' }, IF = { q: '', c: '' }, loginTab = 'guest', scale = { n: 1, u: 'table' }, cur = null, seq = 0;

function toast(m) { $('#toast').textContent = m; clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').textContent = '', 3500); }
function msg(e) {
  if (e && e.friendly) return e.message;
  const c = (e && e.code || '').replace(/^.*\//, '');
  return ({ 'invalid-credential': 'Email 或密碼不正確', 'invalid-email': 'Email 格式不正確', 'email-already-in-use': '這個 Email 已經申請過，請直接登入',
    'weak-password': '密碼至少要 6 個字', 'too-many-requests': '嘗試次數太多，請稍後再試', 'permission-denied': '你的帳號沒有這項權限',
    'resource-exhausted': '今天的免費額度已用完，下午 4 點左右（夏令期間 3 點）會重置', 'network-request-failed': '連不上網路，請檢查連線後再試',
    'operation-not-allowed': '尚未在 Firebase 開啟這種登入方式，請參考安裝說明', 'unauthorized-domain': '這個網址尚未加入 Firebase 的授權網域' })[c] || '操作沒有完成，請檢查網路後再試一次';
}
/* 執行期間鎖住按鈕，避免重複送出 */
async function busy(btn, fn, errEl) {
  if (btn) btn.disabled = true; if (errEl) errEl.textContent = '';
  try { return await fn(); } catch (e) { if (!e.friendly) console.error(e); if (errEl) errEl.textContent = msg(e); else toast(msg(e)); return false; }
  finally { if (btn) btn.disabled = false; }
}

const route = () => location.hash.replace(/^#\/?/, '').split('/').map(x => { try { return decodeURIComponent(x); } catch (e) { return ''; } });
function shell(body) {
  const r = route()[0], tab = r === 'dish' || r === 'edit' ? 'dishes' : r;
  const nav = [['', '首頁'], ['dishes', '料理'], ['ings', '食材'], ...(S.can.admin() ? [['admin', '管理']] : [])];
  $('#app').innerHTML = `<header><div class="in"><a class="brand" href="#/">蔬食菜單系統</a>
    <nav aria-label="主選單">${nav.map(([k, t]) => `<a href="#/${k}" ${k === tab ? 'class="on" aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
    <div class="who"><span>${esc(S.user.name)}・${ROLE[S.user.role]}</span><button data-a="logout">登出</button></div></div></header>
    ${S.demo ? `<div class="bar"><div class="in"><b>示範模式</b><span>資料只存在這台裝置</span><label class="ck" style="margin:0">切換角色 <select data-c="demoRole">${['guest', 'kitchen', 'buyer', 'admin'].map(k => `<option value="${k}" ${S.user.role === k ? 'selected' : ''}>${ROLE[k]}</option>`).join('')}</select></label></div></div>` : ''}
    ${S.user.role === 'pending' ? '<div class="bar"><div class="in">你的工作帳號正在等管理者核准，目前可以查詢料理。核准後請重新整理頁面。</div></div>' : ''}
    ${S.stale ? '<div class="bar"><div class="in">暫時無法更新，目前顯示上次下載的資料。<button data-a="resync" class="link">再試一次</button></div></div>' : ''}
    <main>${body}</main>`;
}

/* ---------- 登入 ---------- */
function viewLogin(err) {
  const T = loginTab;
  $('#app').innerHTML = `<main class="login"><h1>蔬食菜單系統</h1><div class="card">
  ${T === 'guest' ? `<p>查詢料理、食材和做法，不需要帳號。</p><button class="main" data-a="guest">進入系統</button>
     <p class="s" style="margin-top:18px">廚房、採購和管理者請使用工作帳號。</p>${S.demo ? '<p class="s">目前是示範模式，進入後可以在上方切換角色。</p>' : '<div class="acts"><button data-a="tab" data-v="login">工作帳號登入</button><button data-a="tab" data-v="reg">申請帳號</button></div>'}`
  : `<form data-f="${T}"><h2>${T === 'login' ? '工作帳號登入' : '申請工作帳號'}</h2>
     ${T === 'reg' ? '<label>姓名<input name="name" required maxlength="30" autocomplete="name"></label>' : ''}
     <label>Email<input name="email" type="email" required autocomplete="email"></label>
     <label>密碼${T === 'reg' ? '（至少 6 個字）' : ''}<input name="pw" type="password" required minlength="6" autocomplete="${T === 'reg' ? 'new-password' : 'current-password'}"></label>
     <button class="main">${T === 'login' ? '登入' : '送出申請'}</button></form>
     <div style="margin-top:10px">${T === 'login' ? '<button class="link" data-a="reset">忘記密碼</button>' : ''}<button class="link" data-a="tab" data-v="guest">返回</button></div>`}
  <p class="err" id="err" role="alert">${esc(err || '')}</p></div></main>`;
}

/* ---------- 共用片段 ---------- */
function dishRow(d) {
  const t = L.tags(d.id, S.ings, S.dishes);
  return `<li><a href="#/dish/${encodeURIComponent(d.id)}"><b>${esc(d.n)}</b><span class="s">${esc(d.c)}</span><span class="end">
    ${L.inSeason(d, S.ings, L.taipeiMonth()) ? '<span class="t o">當季</span>' : ''}${t.egg ? '<span class="t">含蛋</span>' : ''}${t.milk ? '<span class="t">含奶</span>' : ''}
    <span class="t ${d.st === 'ok' ? 'g' : ''}">${d.st === 'ok' ? '已試做' : '草稿'}</span></span></a></li>`;
}
const listOf = (a, empty) => a.length ? `<ul class="list">${a.map(dishRow).join('')}</ul>` : `<p class="s">${empty}</p>`;

/* ---------- 首頁 ---------- */
function homeResult() {
  const r = L.search(homeQ, S.ings, S.dishes);
  if (r.state === 'empty') return '<p class="s" style="margin:10px 0 0">可以一次輸入多種食材，用空格隔開，例如「高麗菜 香菇」。</p>';
  if (r.state === 'forbidden') return '<p style="margin:12px 0 0">本系統不使用五辛與洋蔥，請改用其他食材搜尋。</p>';
  if (r.state === 'none') return `<p style="margin:12px 0 0">${r.ings.length ? `食材庫有${esc(r.ings.map(i => i.n).join('、'))}，但還沒有符合的料理。` : '找不到這個食材或料理，請換個名稱試試。'}</p>`;
  const season = r.ings.length === 1 ? `${esc(r.ings[0].n)}產季：${L.monthText(r.ings[0].m)}。` : '';
  return `<p class="s" style="margin:12px 0 4px">找到 ${r.dishes.length} 道料理。${season}</p>${listOf(r.dishes, '')}`;
}
function viewHome() {
  const m = L.taipeiMonth(), sea = Object.values(S.ings).filter(i => L.seasonal(i, m));
  if (S.empty) return shell(`<div class="card"><h1>還沒有資料</h1><p>${S.can.admin() ? '請先到「管理」匯入首批食材和料理。' : '管理者尚未匯入資料，請稍後再來。'}</p>${S.can.admin() ? '<a href="#/admin">前往管理</a>' : ''}</div>`);
  shell(`<section class="card hero"><label for="hq">今天有什麼食材？</label><input id="hq" type="search" data-i="home" value="${esc(homeQ)}" placeholder="輸入食材，例如：高麗菜" autocomplete="off"><div id="res" aria-live="polite">${homeResult()}</div></section>
  <div class="two"><section class="card"><h2>${m} 月當季食材</h2><div class="chips">${sea.map(i => `<button data-a="pick" data-v="${esc(i.n)}">${esc(i.n)}</button>`).join('') || '<span class="s">尚未設定當季食材</span>'}</div></section>
  <section class="card"><h2>料理類別</h2><div class="cats">${VMSeed.cats.map(c => `<a href="#/dishes/${encodeURIComponent(c)}">${c}<br><span class="s">${Object.values(S.dishes).filter(d => d.c === c).length} 道</span></a>`).join('')}</div></section></div>`);
}

/* ---------- 料理列表 ---------- */
function dishResult() {
  const m = L.taipeiMonth(); let a = F.q.trim() ? L.search(F.q, S.ings, S.dishes).dishes : Object.values(S.dishes).sort((x, y) => VMSeed.cats.indexOf(x.c) - VMSeed.cats.indexOf(y.c));
  a = a.filter(d => (!F.c || d.c === F.c) && (!F.st || d.st === F.st) && (F.x !== 'season' || L.inSeason(d, S.ings, m)) &&
    (F.x !== 'vegan' || (t => !t.egg && !t.milk)(L.tags(d.id, S.ings, S.dishes))) && (F.x !== 'T' && F.x !== 'B' || d.mode.includes(F.x)));
  return `<p class="s">共 ${a.length} 道</p>${listOf(a, '沒有符合條件的料理，請放寬篩選條件。')}`;
}
const opts = (list, v) => list.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
function viewDishes(cat) {
  if (cat && VMSeed.cats.includes(cat)) { F = { q: '', c: cat, st: '', x: '' }; history.replaceState(null, '', '#/dishes'); }
  shell(`<div class="head"><h1>料理</h1><div class="end">${S.can.cook() && !S.empty ? '<button class="main" data-a="go" data-v="#/edit/new">新增料理</button>' : ''}</div></div>
  <div class="card"><div class="filters"><label>食材或料理名稱<input type="search" data-i="dq" value="${esc(F.q)}"></label>
  <label>類別<select data-c="dc">${opts([['', '全部'], ...VMSeed.cats.map(c => [c, c])], F.c)}</select></label>
  <label>狀態<select data-c="dst">${opts([['', '全部'], ['ok', '已試做'], ['draft', '草稿']], F.st)}</select></label>
  <label>條件<select data-c="dx">${opts([['', '不限'], ['season', '當季'], ['vegan', '不含蛋奶'], ['T', '適合桌菜'], ['B', '適合自助式']], F.x)}</select></label></div></div>
  <div class="card" id="res">${dishResult()}</div>`);
}

/* ---------- 料理內容 ---------- */
function useTable() {
  const { d, all } = cur, f = scale.u === 'table' ? scale.n : scale.n / 10, p = L.plan(L.needs(d.id, f, all), S.ings, S.prices), c = S.can.cost() && S.prices;
  if (!p.rows.length) return '<p class="s">這道料理還沒有填用料。</p>';
  return `<p class="s">以 ${scale.n} ${scale.u === 'table' ? '桌' : '人'}計算</p><table><thead><tr><th>食材</th><th>淨重</th><th>建議採購</th>${c ? '<th>預估</th>' : ''}</tr></thead><tbody>
  ${p.rows.map(r => `<tr><td>${esc(r.name)}</td><td>${L.kg(r.net)}</td><td>${L.kg(r.buy)}<br><span class="s">${L.jin(r.buy)}</span></td>${c ? `<td>${r.cost === null ? '未填價' : money(r.cost)}</td>` : ''}</tr>`).join('')}</tbody>
  ${c ? `<tfoot><tr><td colspan="3">預估食材成本</td><td>${money(p.total)}</td></tr></tfoot>` : ''}</table>
  ${c ? `<p class="s" style="margin-top:8px">成品約 ${L.kg(d.w * f)}。價格為參考值${p.missing.length ? `，未計入：${esc(p.missing.join('、'))}` : ''}。</p>` : `<p class="s" style="margin-top:8px">成品約 ${L.kg(d.w * f)}。</p>`}
  ${f > 3 ? '<p class="s">份量放大時，調味料和油請先放七成，試味後再補；烹調時間也不能等比例增加。</p>' : ''}`;
}
async function viewDish(id) {
  const my = ++seq, s = S.dishes[id];
  if (!s) return shell('<div class="card"><h1>找不到這道料理</h1><a href="#/dishes">回料理列表</a></div>');
  shell('<p>載入中…</p>');
  let all; try { all = await S.details(id); } catch (e) { if (my === seq) shell(`<div class="card"><h1>${esc(s.n)}</h1><p>${esc(msg(e))}</p><button data-a="render">再試一次</button></div>`); return; }
  if (my !== seq) return;
  const d = all[id], t = L.tags(id, S.ings, S.dishes), chk = [...L.allIngs(id, S.dishes)].map(i => S.ings[i]).filter(i => i && i.t.includes('C')).map(i => i.n);
  cur = { d, all };
  shell(`<div class="head"><h1>${esc(d.n)}</h1><span class="t">${esc(d.c)}</span><span class="t ${d.st === 'ok' ? 'g' : ''}">${d.st === 'ok' ? '已試做' : '草稿'}</span>${t.egg ? '<span class="t">含蛋</span>' : ''}${t.milk ? '<span class="t">含奶</span>' : ''}
  <div class="end noprint">${S.can.cook() ? `<button data-a="status">${d.st === 'ok' ? '改回草稿' : '標為已試做'}</button><button data-a="go" data-v="#/edit/${encodeURIComponent(id)}">編輯</button>` : ''}<button data-a="print">列印</button></div></div>
  ${d.st === 'draft' ? '<p class="s">草稿的份量尚未經廚房試做，正式辦桌前請先試做確認。</p>' : ''}
  <div class="two"><section class="card"><h2>用料</h2><div class="scale noprint"><label>份量<input type="number" min="1" max="2000" step="1" data-i="scale" value="${scale.n}" inputmode="numeric"></label><label>單位<select data-c="unit">${opts([['table', '桌（10 人）'], ['person', '人']], scale.u)}</select></label></div><div id="use">${useTable()}</div>
  ${chk.length ? `<p class="s"><b>需查成分：</b>${esc(chk.join('、'))}。購買時請確認不含五辛。</p>` : ''}</section>
  <section class="card"><h2>做法</h2>${d.steps.length ? `<ol class="steps">${d.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : '<p class="s">尚未填寫做法。</p>'}
  ${d.sub.length ? `<p style="margin-top:12px"><b>內含料理：</b>${d.sub.map(([k, f]) => S.dishes[k] ? `<a href="#/dish/${encodeURIComponent(k)}">${esc(S.dishes[k].n)}</a> × ${f}` : '').join('、')}</p>` : ''}
  ${d.note ? `<p style="margin-top:12px"><b>備註：</b>${esc(d.note)}</p>` : ''}<p class="s">適用：${MODE[d.mode]}</p>
  <p class="s noprint">${/^https?:\/\//.test(d.url) ? `<a href="${esc(d.url)}" target="_blank" rel="noopener noreferrer">參考食譜</a>　` : ''}<a href="https://www.google.com/search?q=${encodeURIComponent('素食 ' + d.n + ' 食譜')}" target="_blank" rel="noopener noreferrer">搜尋其他做法</a></p></section></div>`);
}

/* ---------- 料理編輯 ---------- */
const lineIng = (n = '', w = '') => `<div class="line" data-k="ing"><input list="ingl" value="${esc(n)}" placeholder="食材名稱" aria-label="食材名稱"><input type="number" min="0.1" step="any" value="${w}" placeholder="克" aria-label="淨重（克）"><button type="button" data-a="rm" aria-label="移除這一列">✕</button></div>`;
const lineSub = (n = '', f = 1) => `<div class="line" data-k="sub"><input list="dishl" value="${esc(n)}" placeholder="料理名稱" aria-label="料理名稱"><input type="number" min="0.1" step="any" value="${f}" aria-label="倍數"><button type="button" data-a="rm" aria-label="移除這一列">✕</button></div>`;
async function viewEdit(id) {
  if (!S.can.cook()) return shell('<div class="card"><p>只有廚房和管理者可以編輯料理。</p></div>');
  const my = ++seq; let d = { id: '', n: '', c: '時蔬', mode: 'TB', w: 1000, ing: [], sub: [], steps: [], note: '', url: '', st: 'draft' };
  if (id !== 'new') { if (!S.dishes[id]) return viewDish(id); shell('<p>載入中…</p>'); try { d = (await S.details(id))[id]; } catch (e) { shell(`<div class="card"><p>${esc(msg(e))}</p></div>`); return; } if (my !== seq) return; }
  cur = { d, baseR: id === 'new' ? 0 : S.dishes[id].r, isNew: id === 'new' };
  shell(`<h1>${cur.isNew ? '新增料理' : '編輯' + esc(d.n)}</h1><form class="card" data-f="dish"><div class="two"><div>
  <label>料理名稱<input name="n" required maxlength="40" value="${esc(d.n)}"></label><label>類別<select name="c">${opts(VMSeed.cats.map(c => [c, c]), d.c)}</select></label>
  <label>狀態<select name="st">${opts([['draft', '草稿'], ['ok', '已試做']], d.st)}</select></label></div><div>
  <label>適用模式<select name="mode">${opts(Object.entries(MODE), d.mode)}</select></label><label>1 桌成品重量（克）<input name="w" type="number" min="1" required value="${d.w}"></label>
  <label>參考食譜網址<input name="url" type="url" value="${esc(d.url)}" placeholder="https://"></label></div></div>
  <h2>用料</h2><p class="s">以 1 桌 10 人份填寫，重量是去皮、去梗後的淨重。最重要的食材放第一列，系統會用它判斷是否當季。</p>
  <div id="ings">${(d.ing.length ? d.ing : [['', '']]).map(([k, w]) => lineIng(S.ings[k] ? S.ings[k].n : k, w)).join('')}</div><button type="button" data-a="addIng">加一種食材</button>
  <h2 style="margin-top:20px">內含料理</h2><p class="s">例如書香麵包含書香湯。倍數 1 代表用掉一整份（10 人份）。</p>
  <div id="subs">${d.sub.map(([k, f]) => lineSub(S.dishes[k] ? S.dishes[k].n : k, f)).join('')}</div><button type="button" data-a="addSub">加一道料理</button>
  <label style="margin-top:20px">做法（一行一個步驟）<textarea name="steps" rows="8">${esc(d.steps.join('\n'))}</textarea></label><label>備註<textarea name="note" rows="2">${esc(d.note)}</textarea></label>
  <p class="err" id="err" role="alert"></p><div class="acts"><button class="main">儲存</button><button type="button" data-a="go" data-v="${cur.isNew ? '#/dishes' : '#/dish/' + encodeURIComponent(id)}">取消</button>${cur.isNew ? '' : '<button type="button" class="bad" data-a="delDish">刪除料理</button>'}</div>
  <datalist id="ingl">${Object.values(S.ings).map(i => `<option value="${esc(i.n)}">`).join('')}</datalist><datalist id="dishl">${Object.values(S.dishes).filter(x => x.id !== id).map(x => `<option value="${esc(x.n)}">`).join('')}</datalist></form>`);
}
function readDish(f) {
  const v = Object.fromEntries(new FormData(f)), bad = m => { throw Object.assign(new Error(m), { friendly: true }); };
  const name = v.n.trim(), id = cur.isNew ? newId('x') : cur.d.id;
  if (!name) bad('請填料理名稱');
  if (L.FORBID.test(name)) bad('料理名稱含有五辛或洋蔥，不能建立');
  if (Object.values(S.dishes).some(d => d.id !== id && L.norm(d.n) === L.norm(name))) bad('已經有同名的料理');
  const lines = k => $$(`[data-k=${k}]`).map(el => [...el.querySelectorAll('input')].map(x => x.value.trim())).filter(x => x[0]);
  const ing = lines('ing').map(([n, w]) => {
    if (L.FORBID.test(n)) bad(`「${n}」屬於五辛或洋蔥，不能使用`);
    const i = Object.values(S.ings).find(i => L.norm(i.n) === L.norm(n)) || (a => a.length === 1 ? a[0] : null)(Object.values(S.ings).filter(i => i.a.some(x => L.norm(x) === L.norm(n))));
    if (!i) bad(`食材庫沒有「${n}」，請從清單選擇，或先到食材頁新增`); if (!(Number(w) > 0)) bad(`請填「${n}」的重量`); return [i.id, Number(w)]; });
  if (new Set(ing.map(x => x[0])).size < ing.length) bad('同一種食材重複了，請合併成一列');
  const sub = lines('sub').map(([n, x]) => { const d = Object.values(S.dishes).find(d => L.norm(d.n) === L.norm(n));
    if (!d) bad(`找不到料理「${n}」`); if (!(Number(x) > 0)) bad(`請填「${n}」的倍數`); return [d.id, Number(x)]; });
  if (new Set(sub.map(x => x[0])).size < sub.length) bad('內含料理重複了，請合併成一列');
  if (L.makesCycle(id, sub.map(x => x[0]), S.dishes)) bad('內含料理互相包含，會無法計算用量');
  const steps = v.steps.split('\n').map(x => x.trim()).filter(Boolean);
  if (steps.some(x => L.FORBID.test(x))) bad('做法裡提到五辛或洋蔥，請改寫後再儲存');
  if (v.url && !/^https?:\/\//.test(v.url)) bad('網址要以 http 或 https 開頭');
  return { id, n: name, c: v.c, mode: v.mode, w: Number(v.w), ing, sub, steps, note: v.note.trim(), url: v.url.trim(), st: v.st };
}

/* ---------- 食材 ---------- */
function ingResult() {
  const m = L.taipeiMonth(), q = IF.q.trim(); let a = q ? L.findIngs(q, S.ings) : Object.values(S.ings);
  a = a.filter(i => IF.c === '當季' ? L.seasonal(i, m) : !IF.c || i.c === IF.c).sort((x, y) => VMSeed.ingCats.indexOf(x.c) - VMSeed.ingCats.indexOf(y.c));
  const edit = S.can.cook() || S.can.price();
  return `<p class="s">共 ${a.length} 種</p>${a.length ? `<ul class="list">${a.map(i => { const p = S.prices && S.prices[i.id];
    return `<li><div class="row"><b>${esc(i.n)}</b>${i.a.length ? `<span class="s">${esc(i.a.join('、'))}</span>` : ''}<span class="end"><span class="s">產季 ${L.monthText(i.m)}</span>${L.seasonal(i, m) ? '<span class="t o">當季</span>' : ''}${i.t.includes('C') ? '<span class="t">需查成分</span>' : ''}
    ${S.can.cost() ? `<span class="t g">${p && p.p ? money(p.p * .6) + '／台斤' + (p.src === 'est' ? '（預估）' : '') : '未填價'}</span>` : ''}
    <button class="link" data-a="findIng" data-v="${esc(i.n)}">查料理</button>${edit ? `<button class="link" data-a="ing" data-v="${esc(i.id)}">${S.can.cook() ? '編輯' : '改價格'}</button>` : ''}</span></div></li>`; }).join('')}</ul>` : '<p class="s">沒有符合的食材。</p>'}`;
}
function viewIngs() {
  shell(`<div class="head"><h1>食材</h1><div class="end">${S.can.cook() && !S.empty ? '<button class="main" data-a="ing" data-v="">新增食材</button>' : ''}</div></div>
  <div class="card"><div class="filters" style="grid-template-columns:2fr 1fr"><label>名稱或別名<input type="search" data-i="iq" value="${esc(IF.q)}"></label><label>分類<select data-c="ic">${opts([['', '全部'], ['當季', '當季'], ...VMSeed.ingCats.map(c => [c, c])], IF.c)}</select></label></div></div><div class="card" id="res">${ingResult()}</div>`);
}
function ingDialog(id) {
  const i = S.ings[id] || { id: '', n: '', a: [], c: '葉菜', m: [], y: 100, t: '' }, p = S.prices && S.prices[id], cook = S.can.cook();
  cur = { ing: i }; const used = id ? Object.values(S.dishes).filter(d => d.i.includes(id)).length : 0;
  $('#dlg').innerHTML = `<form data-f="ing"><h2>${id ? esc(i.n) : '新增食材'}</h2>${cook ? `<label>名稱<input name="n" required maxlength="20" value="${esc(i.n)}"></label><label>別名（用逗號隔開）<input name="a" value="${esc(i.a.join('，'))}"></label>
  <label>分類<select name="c">${opts(VMSeed.ingCats.map(c => [c, c]), i.c)}</select></label><div class="s" style="font-weight:600">產季月份</div><div>${[...Array(12)].map((_, k) => `<label class="ck"><input type="checkbox" name="m" value="${k + 1}" ${i.m.includes(k + 1) ? 'checked' : ''}>${k + 1}月</label>`).join('')}</div>
  <label>可食率（去皮去梗後剩下的百分比）<input name="y" type="number" min="1" max="100" required value="${i.y}"></label><div>${[['E', '含蛋'], ['D', '含奶'], ['C', '市售品需查成分']].map(([k, t]) => `<label class="ck"><input type="checkbox" name="t" value="${k}" ${i.t.includes(k) ? 'checked' : ''}>${t}</label>`).join('')}</div>` : ''}
  ${S.can.price() ? `<label>每台斤價格（元）<input name="p" type="number" min="0" step="any" value="${p && p.p ? +(p.p * .6).toFixed(1) : ''}"></label><p class="s">${p && p.d ? '上次更新 ' + esc(p.d) : '目前是系統預估價，請改成實際買價。'}</p>` : ''}
  <p class="err" id="derr" role="alert"></p><div class="acts"><button class="main">儲存</button><button type="button" data-a="close">取消</button>${id && cook ? `<button type="button" class="bad" data-a="delIng" ${used ? `data-used="${used}"` : ''}>刪除</button>` : ''}</div></form>`;
  $('#dlg').showModal();
}

/* ---------- 管理 ---------- */
function viewAdmin() {
  if (!S.can.admin()) return shell('<div class="card"><p>只有管理者可以使用這個頁面。</p></div>');
  shell(`<h1>管理</h1><section class="card"><h2>首批資料</h2>${S.demo ? '<p>將示範資料恢復成原始內容，你在示範模式做的修改會清除。</p><button data-a="seed">恢復原始資料</button>' : S.empty ? '<p>匯入 95 種食材和 65 道料理草稿。價格與產季是預估值，匯入後可以修改。</p><button class="main" data-a="seed">匯入首批資料</button>' : `<p>資料庫已有 ${Object.keys(S.ings).length} 種食材、${Object.keys(S.dishes).length} 道料理。</p>`}</section>
  <section class="card"><h2>工作帳號</h2>${S.demo ? '<p class="s">連接 Firebase 後，可以在這裡核准廚房和採購帳號。</p>' : '<p class="s">帳號名單只在按下按鈕時讀取，最多顯示 100 人。</p><button data-a="users">載入帳號名單</button><div id="users"></div>'}</section>
  <section class="card"><h2>資料庫用量</h2><p>這台裝置今天約${S.demo ? '會用' : '用了'} ${S.reads()} 次讀取。所有使用者合計的免費額度是每天 50,000 次。</p><p class="s">實際總用量請看 Firebase 主控台的 Firestore「用量」頁。</p></section>`);
}

/* ---------- 操作 ---------- */
function render() {
  if (!S.user) return viewLogin();
  const [a, b] = route();
  if (a !== 'dish' && a !== 'edit') seq++;
  ({ '': viewHome, dishes: () => viewDishes(b), dish: () => viewDish(b), edit: () => viewEdit(b), ings: viewIngs, admin: viewAdmin }[a] || viewHome)();
}
const reload = async () => { await S.sync(); render(); };
const goto = h => { if (location.hash === h) render(); else location.hash = h; };
const ACT = {
  guest: b => busy(b, () => S.be.enterGuest(), $('#err')), tab: b => { loginTab = b.dataset.v; viewLogin(); },
  reset: b => { const e = $('[name=email]').value.trim(); if (!e) return void ($('#err').textContent = '請先填 Email'); busy(b, async () => { await S.be.resetPw(e); $('#err').textContent = '如果這個 Email 有帳號，重設密碼信會寄到信箱。'; }, $('#err')); },
  logout: b => busy(b, async () => { await S.clearPrivate(); loginTab = 'guest'; homeQ = ''; history.replaceState(null, '', '#/'); await S.be.logout(); }),
  resync: b => busy(b, reload), render, go: b => goto(b.dataset.v), print: () => window.print(),
  pick: b => { homeQ = b.dataset.v; $('#hq').value = homeQ; $('#res').innerHTML = homeResult(); $('#hq').scrollIntoView({ block: 'center' }); },
  findIng: b => { homeQ = b.dataset.v; goto('#/'); },
  status: b => busy(b, async () => { const d = { ...cur.d, st: cur.d.st === 'ok' ? 'draft' : 'ok' }; await S.be.saveDish(d, S.packOf[d.id], S.dishes[d.id].r); await reload(); toast('狀態已更新'); }),
  addIng: () => $('#ings').insertAdjacentHTML('beforeend', lineIng()), addSub: () => $('#subs').insertAdjacentHTML('beforeend', lineSub()), rm: b => b.closest('.line').remove(),
  delDish: b => { const id = cur.d.id, by = Object.values(S.dishes).filter(d => d.s.includes(id)); if (by.length) return void ($('#err').textContent = `「${by.map(d => d.n).join('、')}」包含這道料理，請先從那裡移除`);
    if (confirm(`確定刪除「${cur.d.n}」？刪除後無法復原。`)) busy(b, async () => { await S.be.deleteDish(id, S.packOf[id]); await S.sync(); goto('#/dishes'); toast('已刪除'); }, $('#err')); },
  ing: b => ingDialog(b.dataset.v), close: () => $('#dlg').close(),
  delIng: b => { if (b.dataset.used) return void ($('#derr').textContent = `有 ${b.dataset.used} 道料理使用這種食材，不能刪除`);
    if (confirm(`確定刪除「${cur.ing.n}」？`)) busy(b, async () => { await S.be.saveIng(cur.ing, true); $('#dlg').close(); await reload(); toast('已刪除'); }, $('#derr')); },
  seed: b => { if (S.demo && !confirm('確定恢復原始資料？你做的修改會清除。')) return; busy(b, async () => { await S.be.importSeed(); await reload(); toast(S.demo ? '已恢復' : '匯入完成'); }); },
  users: b => busy(b, async () => { const u = await S.be.listUsers(), rank = r => ['pending', 'admin', 'kitchen', 'buyer'].indexOf(r); u.sort((x, y) => rank(x.role) - rank(y.role));
    $('#users').innerHTML = `<ul class="list">${u.map(x => `<li><div class="row"><b>${esc(x.name)}</b><span class="s">${esc(x.email)}</span><span class="end">${x.uid === S.user.uid ? '<span class="t g">管理者（你）</span>' : `<select data-c="role" data-u="${esc(x.uid)}" data-old="${esc(x.role)}" aria-label="${esc(x.name)}的角色">${opts(['pending', 'kitchen', 'buyer', 'admin'].map(r => [r, ROLE[r]]), x.role)}</select>`}</span></div></li>`).join('')}</ul>`; })
};
const INPUT = { home: e => { homeQ = e.value; $('#res').innerHTML = homeResult(); }, dq: e => { F.q = e.value; $('#res').innerHTML = dishResult(); }, iq: e => { IF.q = e.value; $('#res').innerHTML = ingResult(); },
  scale: e => { const n = Math.floor(Number(e.value)); if (n >= 1 && n <= 2000) { scale.n = n; $('#use').innerHTML = useTable(); } } };
const CHANGE = { dc: e => { F.c = e.value; $('#res').innerHTML = dishResult(); }, dst: e => { F.st = e.value; $('#res').innerHTML = dishResult(); }, dx: e => { F.x = e.value; $('#res').innerHTML = dishResult(); },
  ic: e => { IF.c = e.value; $('#res').innerHTML = ingResult(); }, unit: e => { scale = { u: e.value, n: e.value === 'person' ? scale.n * 10 : Math.max(1, Math.ceil(scale.n / 10)) }; $('[data-i=scale]').value = scale.n; $('#use').innerHTML = useTable(); },
  demoRole: e => S.be.setDemoRole(e.value),
  role: async e => { const ok = await busy(e, async () => { await S.be.setRole(e.dataset.u, e.value); return true; }); if (ok) { e.dataset.old = e.value; toast('角色已更新，對方重新整理後生效'); } else e.value = e.dataset.old; } };
const FORM = {
  login: (f, b) => busy(b, () => S.be.login(f.email.value.trim(), f.pw.value), $('#err')),
  reg: (f, b) => busy(b, () => S.be.register(f.elements.name.value.trim(), f.email.value.trim(), f.pw.value), $('#err')),
  dish: (f, b) => busy(b, async () => { const d = readDish(f); await S.be.saveDish(d, cur.isNew ? null : S.packOf[d.id], cur.baseR); await S.sync(); goto('#/dish/' + encodeURIComponent(d.id)); toast('已儲存'); }, $('#err')),
  ing: (f, b) => busy(b, async () => {
    const fd = new FormData(f), bad = m => { throw Object.assign(new Error(m), { friendly: true }); }, i = { ...cur.ing }, isNew = !i.id;
    if (S.can.cook()) {
      const n = fd.get('n').trim(), a = fd.get('a').split(/[,，、]/).map(x => x.trim()).filter(Boolean);
      if (!n) bad('請填食材名稱'); if (L.FORBID.test([n, ...a].join())) bad('五辛和洋蔥不能加入食材庫');
      if (Object.values(S.ings).some(x => x.id !== i.id && L.norm(x.n) === L.norm(n))) bad('已經有同名的食材');
      const next = { id: i.id || newId('i'), n, a, c: fd.get('c'), m: fd.getAll('m').map(Number), y: Number(fd.get('y')), t: fd.getAll('t').join('') };
      if (JSON.stringify(next) !== JSON.stringify(cur.ing)) { await S.be.saveIng(next); cur.ing = next; } i.id = next.id;
    }
    if (S.can.price() && fd.get('p') !== '') { const kg = Number(fd.get('p')) / .6, old = S.prices && S.prices[i.id];
      if (isNew || !old || Math.abs(old.p - kg) > .1) await S.be.savePrice(i.id, { p: kg, src: 'buy', d: today() }); }
    $('#dlg').close(); await S.sync(); if (route()[0] === 'ings') $('#res').innerHTML = ingResult(); toast('已儲存');
  }, $('#derr'))
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && ACT[b.dataset.a]) { e.preventDefault(); ACT[b.dataset.a](b); } });
document.addEventListener('input', e => { const h = INPUT[e.target.dataset.i]; if (h) h(e.target); });
document.addEventListener('change', e => { const h = CHANGE[e.target.dataset.c]; if (h) h(e.target); });
document.addEventListener('submit', e => { const h = FORM[e.target.dataset.f]; if (h) { e.preventDefault(); h(e.target, e.target.querySelector('button.main')); } });
window.addEventListener('hashchange', () => { render(); window.scrollTo(0, 0); });
/* 離開超過 10 分鐘再回來才檢查新版本；編輯中不打斷 */
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user && Date.now() - S.lastCheck > 6e5 && route()[0] !== 'edit' && !$('#dlg').open) S.sync().then(render).catch(() => {}); });

S.be.init(async (u, err) => {
  S.user = u;
  if (!u) return viewLogin(err ? msg(err) : '');
  try { await S.sync(); render(); }
  catch (e) { console.error(e); shell(`<div class="card"><h1>資料沒有載入</h1><p>${esc(msg(e))}</p><button data-a="resync">再試一次</button></div>`); }
}).catch(e => { console.error(e); viewLogin('無法連上登入服務，請檢查網路後重新整理頁面。'); });
})();
