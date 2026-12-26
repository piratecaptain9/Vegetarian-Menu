/* 畫面與操作 */
(function () {
const S = VMStore, L = VMLogic, $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const ROLE = { guest: '一般使用者', pending: '待核准', lead: '烹飪組長', admin: '管理者' };
/* 舊版的廚房、採購帳號一律視為烹飪組長 */
const roleOf = r => ['kitchen', 'buyer'].includes(r) ? 'lead' : r;
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Taipei' }).format(new Date());
const newId = p => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
let homeQ = '', F = { q: '', c: '', st: '', x: '' }, IF = { q: '', c: '' }, loginTab = 'guest', scale = { n: 1, u: 'table' }, cur = null, seq = 0;

function toast(m) { $('#toast').textContent = m; clearTimeout(toast.t); toast.t = setTimeout(() => $('#toast').textContent = '', 3500); }
function msg(e) {
  if (e && e.friendly) return e.message;
  const c = (e && e.code || '').replace(/^.*\//, '');
  return ({ 'invalid-credential': 'Email 或密碼不正確', 'invalid-email': 'Email 格式不正確', 'email-already-in-use': '這個 Email 已經申請過，請直接登入',
    'weak-password': '密碼至少要 6 個字', 'too-many-requests': '嘗試次數太多，請稍後再試', 'permission-denied': '資料庫拒絕這項操作。請確認你的角色有權限，並請管理者確認 Firestore 已發布最新版規則',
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
  const r = route()[0], tab = ({ dish: 'dishes', edit: 'dishes', menu: 'menus', medit: 'menus', mcopy: 'menus' })[r] || r;
  const nav = [['', '首頁'], ['menus', '菜單'], ['dishes', '料理'], ['ings', '食材'], ...(S.can.cook() ? [['shop', '採購']] : []), ...(S.can.admin() ? [['admin', '管理']] : [])];
  $('#app').innerHTML = `<header><div class="in"><a class="brand" href="#/">蔬食菜單</a>
    <nav aria-label="主選單">${nav.map(([k, t]) => `<a href="#/${k}" ${k === tab ? 'class="on" aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
    <div class="who"><span>${esc(S.user.name)}・${ROLE[S.user.role]}</span><button data-a="logout">登出</button></div></div></header>
    ${S.demo ? `<div class="bar"><div class="in"><b>示範模式</b><span>資料只存在這台裝置</span><label class="ck" style="margin:0">切換角色 <select data-c="demoRole">${['guest', 'lead', 'admin'].map(k => `<option value="${k}" ${S.user.role === k ? 'selected' : ''}>${ROLE[k]}</option>`).join('')}</select></label></div></div>` : ''}
    ${S.user.role === 'pending' ? '<div class="bar"><div class="in">你的工作帳號正在等管理者核准，目前可以查詢料理。核准後請重新整理頁面。</div></div>' : ''}
    ${S.stale ? '<div class="bar"><div class="in">暫時無法更新，目前顯示上次下載的資料。<button data-a="resync" class="link">再試一次</button></div></div>' : ''}
    <main>${body}</main>`;
}

/* ---------- 安裝到手機 ---------- */
let askInstall = null;
const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
/* 記住「不再顯示」(off) 或已在這個瀏覽器安裝 (done) */
const NOBOX = 'vm-install', boxMark = v => { try { return v === undefined ? localStorage.getItem(NOBOX) : v ? localStorage.setItem(NOBOX, v) : localStorage.removeItem(NOBOX); } catch (e) { return null; } };
const installBox = () => installed() || boxMark() ? '' : `<section class="card install"><img src="icon-192.png?v=2" alt="" width="56" height="56"><div><b>安裝蔬食菜單 APP</b><br><span class="s">放到手機主畫面，點圖示就能開啟。</span></div><div class="ib"><button data-a="install">安裝</button><button class="link" data-a="noInstall">不再顯示</button></div></section>`;
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); askInstall = e; if (boxMark() === 'done') boxMark(''); });
window.addEventListener('appinstalled', () => { askInstall = null; boxMark('done'); $$('.install').forEach(x => x.remove()); toast('已安裝，請到主畫面開啟'); });
async function install() {
  if (askInstall) { const e = askInstall; askInstall = null; e.prompt(); await e.userChoice; return; }
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), inApp = /Line\/|FBAN|FBAV|Instagram/i.test(ua);
  const steps = inApp ? ['目前是在 LINE 或其他 APP 裡開啟，這裡不能安裝。', `請用選單裡的「用瀏覽器開啟」，改用 ${ios ? 'Safari' : 'Chrome'} 打開後再按一次「安裝」。`]
    : ios ? ['按 Safari 的「分享」按鈕（方框加向上箭頭）。', '往下找到「加入主畫面」。', '按右上角的「加入」。'] : ['按瀏覽器右上角的選單（⋮）。', '選「安裝應用程式」或「加到主畫面」。', '按「安裝」確認。'];
  $('#dlg').innerHTML = `<h2>安裝到手機</h2><ol class="steps">${steps.map(x => `<li>${x}</li>`).join('')}</ol><div class="acts" style="margin-top:16px"><button class="main" data-a="close">知道了</button></div>`; $('#dlg').showModal();
}

/* ---------- 登入 ---------- */
function viewLogin(err) {
  const T = loginTab;
  $('#app').innerHTML = `<main class="login"><h1>蔬食菜單</h1><div class="card">
  ${T === 'guest' ? `<p>查詢料理、食材和菜單，不需要帳號。</p><button class="main" data-a="guest">進入系統</button>
     <p class="s" style="margin-top:18px">烹飪組長和管理者請使用工作帳號。</p>${S.demo ? '<p class="s">目前是示範模式，進入後可以在上方切換角色。</p>' : '<div class="acts"><button data-a="tab" data-v="login">工作帳號登入</button><button data-a="tab" data-v="reg">申請帳號</button></div>'}`
  : `<form data-f="${T}"><h2>${T === 'login' ? '工作帳號登入' : '申請工作帳號'}</h2>
     ${T === 'reg' ? '<label>姓名<input name="name" required maxlength="30" autocomplete="name"></label>' : ''}
     <label>Email<input name="email" type="email" required autocomplete="email"></label>
     <label>密碼${T === 'reg' ? '（至少 6 個字）' : ''}<input name="pw" type="password" required minlength="6" autocomplete="${T === 'reg' ? 'new-password' : 'current-password'}"></label>
     <button class="main">${T === 'login' ? '登入' : '送出申請'}</button></form>
     <div style="margin-top:10px">${T === 'login' ? '<button class="link" data-a="reset">忘記密碼</button>' : ''}<button class="link" data-a="tab" data-v="guest">返回</button></div>`}
  <p class="err" id="err" role="alert">${esc(err || '')}</p></div>${T === 'guest' ? installBox() : ''}</main>`;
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
  <section class="card"><div class="head" style="margin-bottom:4px"><h2 style="margin:0">近期菜單</h2><div class="end"><a href="#/menus">查看全部</a>${S.can.cook() ? '<button class="main" data-a="go" data-v="#/medit/new">＋ 新增菜單</button>' : ''}</div></div>${upcoming().length ? `<ul class="list">${upcoming().slice(0, 3).map(x => menuRow(x)).join('')}</ul>` : '<p class="s">目前沒有即將到來的菜單。</p>'}</section>
  <div class="two"><section class="card"><h2>${m} 月當季食材</h2><div class="chips">${sea.map(i => `<button data-a="pick" data-v="${esc(i.n)}">${esc(i.n)}</button>`).join('') || '<span class="s">尚未設定當季食材</span>'}</div></section>
  <section class="card"><h2>料理類別</h2><div class="cats">${VMSeed.cats.map(c => `<a href="#/dishes/${encodeURIComponent(c)}">${c}<br><span class="s">${Object.values(S.dishes).filter(d => d.c === c).length} 道</span></a>`).join('')}</div></section></div>`);
}

/* ---------- 料理列表 ---------- */
function dishResult() {
  const m = L.taipeiMonth(); let a = F.q.trim() ? L.search(F.q, S.ings, S.dishes).dishes : Object.values(S.dishes).sort((x, y) => VMSeed.cats.indexOf(x.c) - VMSeed.cats.indexOf(y.c));
  a = a.filter(d => (!F.c || d.c === F.c) && (!F.st || d.st === F.st) && (F.x !== 'season' || L.inSeason(d, S.ings, m)) &&
    (F.x !== 'vegan' || (t => !t.egg && !t.milk)(L.tags(d.id, S.ings, S.dishes))) && (F.x !== 'b' && F.x !== 'm' || L.mealTag(d).includes(F.x)));
  return `<p class="s">共 ${a.length} 道</p>${listOf(a, '沒有符合條件的料理，請放寬篩選條件。')}`;
}
const opts = (list, v) => list.map(([k, t]) => `<option value="${esc(k)}" ${k === v ? 'selected' : ''}>${esc(t)}</option>`).join('');
function viewDishes(cat) {
  if (cat && VMSeed.cats.includes(cat)) { F = { q: '', c: cat, st: '', x: '' }; history.replaceState(null, '', '#/dishes'); trail[trail.length - 1].h = '#/dishes'; }
  shell(`<div class="head"><h1>料理</h1><div class="end">${S.can.cook() && !S.empty ? '<button class="main" data-a="go" data-v="#/edit/new">新增料理</button>' : ''}</div></div>
  <div class="card"><div class="filters"><label>食材或料理名稱<input type="search" data-i="dq" value="${esc(F.q)}"></label>
  <label>類別<select data-c="dc">${opts([['', '全部'], ...VMSeed.cats.map(c => [c, c])], F.c)}</select></label>
  <label>狀態<select data-c="dst">${opts([['', '全部'], ['ok', '已試做'], ['draft', '草稿']], F.st)}</select></label>
  <label>條件<select data-c="dx">${opts([['', '不限'], ['season', '當季'], ['b', '早餐'], ['m', '午晚餐'], ['vegan', '不含蛋奶']], F.x)}</select></label></div></div>
  <div class="card" id="res">${dishResult()}</div>`);
}

/* ---------- 料理內容 ---------- */
function useTable() {
  const { d, all } = cur, f = scale.u === 'table' ? scale.n : scale.n / 10, p = L.plan(L.needs(d.id, f, all), S.ings);
  if (!p.rows.length) return '<p class="s">這道料理還沒有填用料。</p>';
  return `<p class="s">以 ${scale.n} ${scale.u === 'table' ? '桌' : '人'}計算</p><table><thead><tr><th>食材</th><th>淨重</th><th>建議採購</th></tr></thead><tbody>
  ${p.rows.map(r => `<tr><td>${esc(r.name)}</td><td>${L.kg(r.net)}</td><td>${L.kg(r.buy)}<br><span class="s">${L.jin(r.buy)}</span></td></tr>`).join('')}</tbody></table>
  <p class="s" style="margin-top:8px">成品約 ${L.kg(d.w * f)}。</p>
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
  shell(`<button class="back noprint" data-a="back">← 返回</button><div class="head"><h1>${esc(d.n)}</h1><span class="t">${esc(d.c)}</span><span class="t ${d.st === 'ok' ? 'g' : ''}">${d.st === 'ok' ? '已試做' : '草稿'}</span>${t.egg ? '<span class="t">含蛋</span>' : ''}${t.milk ? '<span class="t">含奶</span>' : ''}
  <div class="end noprint">${S.can.cook() ? `<button data-a="status">${d.st === 'ok' ? '改回草稿' : '標為已試做'}</button><button data-a="go" data-v="#/edit/${encodeURIComponent(id)}">編輯</button>` : ''}</div></div>
  ${s.ph ? '<div id="photo" class="photo">照片載入中…</div>' : ''}
  ${d.st === 'draft' ? '<p class="s">草稿的份量尚未經廚房試做，正式辦桌前請先試做確認。</p>' : ''}
  <div class="two"><section class="card"><h2>用料</h2><div class="scale noprint"><label>份量<input type="number" min="1" max="2000" step="1" data-i="scale" value="${scale.n}" inputmode="numeric"></label><label>單位<select data-c="unit">${opts([['table', '桌（10 人）'], ['person', '人']], scale.u)}</select></label></div><div id="use">${useTable()}</div>
  ${chk.length ? `<p class="s"><b>需查成分：</b>${esc(chk.join('、'))}。購買時請確認不含五辛。</p>` : ''}</section>
  <section class="card"><h2>做法</h2>${d.steps.length ? `<ol class="steps">${d.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : '<p class="s">尚未填寫做法。</p>'}
  ${d.sub.length ? `<p style="margin-top:12px"><b>內含料理：</b>${d.sub.map(([k, f]) => S.dishes[k] ? `<a href="#/dish/${encodeURIComponent(k)}">${esc(S.dishes[k].n)}</a> × ${f}` : '').join('、')}</p>` : ''}
  ${d.note ? `<p style="margin-top:12px"><b>備註：</b>${esc(d.note)}</p>` : ''}<p class="s">適用：${L.MEAL_TAG[L.mealTag(d)]}</p>
  </section></div>`);
  if (s.ph) loadPhoto(id, my);
}

/* ---------- 照片 ---------- */
const goodPhoto = s => typeof s === 'string' && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(s);
/* 縮到長邊 1200 像素、約 150 KB。重新繪製也會去掉照片裡的拍攝地點等資訊 */
async function shrink(file) {
  const bad = m => Object.assign(new Error(m), { friendly: true });
  if (file.size > 40e6) throw bad('照片超過 40 MB，請換一張較小的');
  const url = URL.createObjectURL(file), im = new Image();
  try {
    await new Promise((ok, no) => { im.onload = ok; im.onerror = () => no(bad('無法讀取這張照片。如果是 iPhone 的 HEIC 格式，請直接用手機上傳，或先轉成 JPG')); im.src = url; });
    const cv = document.createElement('canvas'), cx = cv.getContext('2d'); let out = '';
    for (const side of [1200, 1000, 800]) {
      const k = Math.min(1, side / Math.max(im.naturalWidth, im.naturalHeight)); cv.width = Math.max(1, Math.round(im.naturalWidth * k)); cv.height = Math.max(1, Math.round(im.naturalHeight * k));
      cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(im, 0, 0, cv.width, cv.height);
      for (const q of [.82, .72, .62, .5]) { out = cv.toDataURL('image/jpeg', q); if (out.length < 205000) return out; }
    }
    if (out.length >= 400000 || !goodPhoto(out)) throw bad('這張照片無法壓縮到適合的大小，請換一張'); return out;
  } finally { URL.revokeObjectURL(url); }
}
function drawPhoto(src, emptyText) {
  const box = $('#photo'); if (!box) return; box.textContent = '';
  if (goodPhoto(src)) { const i = new Image(); i.alt = cur.d.n ? cur.d.n + '的照片' : '料理照片'; i.src = src; box.append(i); } else box.textContent = emptyText || '';
  const rm = $('[data-a=rmPhoto]'); if (rm) rm.hidden = !goodPhoto(src);
}
async function loadPhoto(id, my) {
  let src = null, t = ''; try { src = await S.photo(id); if (!src) t = '找不到照片'; } catch (e) { t = '照片暫時無法載入'; }
  if (my === seq && cur.photo === undefined) drawPhoto(src, t);
}

/* ---------- 料理編輯 ---------- */
const lineIng = (n = '', w = '') => `<div class="line" data-k="ing"><input list="ingl" value="${esc(n)}" placeholder="食材名稱" aria-label="食材名稱"><input type="number" min="0.1" step="any" value="${w}" placeholder="克" aria-label="淨重（克）"><button type="button" data-a="rm" aria-label="移除這一列">✕</button></div>`;
const lineSub = (n = '', f = 1) => `<div class="line" data-k="sub"><input list="dishl" value="${esc(n)}" placeholder="料理名稱" aria-label="料理名稱"><input type="number" min="0.1" step="any" value="${f}" aria-label="倍數"><button type="button" data-a="rm" aria-label="移除這一列">✕</button></div>`;
async function viewEdit(id) {
  if (!S.can.cook()) return shell('<div class="card"><p>只有烹飪組長和管理者可以編輯料理。</p></div>');
  const my = ++seq; let d = { id: '', n: '', c: '時蔬', mode: 'TB', w: 1000, ing: [], sub: [], steps: [], note: '', url: '', st: 'draft' };
  if (id !== 'new') { if (!S.dishes[id]) return viewDish(id); shell('<p>載入中…</p>'); try { d = (await S.details(id))[id]; } catch (e) { shell(`<div class="card"><p>${esc(msg(e))}</p></div>`); return; } if (my !== seq) return; }
  cur = { d, baseR: id === 'new' ? 0 : S.dishes[id].r, isNew: id === 'new' };
  shell(`<button class="back noprint" data-a="back">← 返回</button><h1>${cur.isNew ? '新增料理' : '編輯' + esc(d.n)}</h1><form class="card" data-f="dish"><div class="two"><div>
  <label>料理名稱<input name="n" required maxlength="40" value="${esc(d.n)}"></label><label>類別<select name="c">${opts(VMSeed.cats.map(c => [c, c]), d.c)}</select></label>
  <label>狀態<select name="st">${opts([['draft', '草稿'], ['ok', '已試做']], d.st)}</select></label></div><div>
  <label>適合餐別<select name="me">${opts(Object.entries(L.MEAL_TAG), L.mealTag(d))}</select></label><label>1 桌成品重量（克）<input name="w" type="number" min="1" required value="${d.w}"></label></div></div>
  ${S.can.admin() ? `<h2>照片</h2><p class="s">請用自己拍的照片，橫式較適合。系統會自動壓縮，請另外保留原圖。</p><div id="photo" class="photo edit">${d.ph ? '照片載入中…' : '還沒有照片'}</div>
  <div class="acts" style="margin-bottom:20px"><label class="btn">選擇照片<input type="file" accept="image/*" data-c="photo"></label><button type="button" data-a="rmPhoto" hidden>移除照片</button></div>` : ''}
  <h2>用料</h2><p class="s">以 1 桌 10 人份填寫，重量是去皮、去梗後的淨重。最重要的食材放第一列，系統會用它判斷是否當季。</p>
  <div id="ings">${(d.ing.length ? d.ing : [['', '']]).map(([k, w]) => lineIng(S.ings[k] ? S.ings[k].n : k, w)).join('')}</div><button type="button" data-a="addIng">加一種食材</button>
  <h2 style="margin-top:20px">內含料理</h2><p class="s">例如書香麵包含書香湯。倍數 1 代表用掉一整份（10 人份）。</p>
  <div id="subs">${d.sub.map(([k, f]) => lineSub(S.dishes[k] ? S.dishes[k].n : k, f)).join('')}</div><button type="button" data-a="addSub">加一道料理</button>
  <label style="margin-top:20px">做法（一行一個步驟）<textarea name="steps" rows="8">${esc(d.steps.join('\n'))}</textarea></label><label>備註<textarea name="note" rows="2">${esc(d.note)}</textarea></label>
  <p class="err" id="err" role="alert"></p><div class="acts"><button class="main">儲存</button><button type="button" data-a="leave" data-v="${cur.isNew ? '#/dishes' : '#/dish/' + encodeURIComponent(id)}">取消</button>${cur.isNew || !S.can.admin() ? '' : '<button type="button" class="bad" data-a="delDish">刪除料理</button>'}</div>
  <datalist id="ingl">${Object.values(S.ings).map(i => `<option value="${esc(i.n)}">`).join('')}</datalist><datalist id="dishl">${Object.values(S.dishes).filter(x => x.id !== id).map(x => `<option value="${esc(x.n)}">`).join('')}</datalist></form>`);
  if (d.ph && S.can.admin()) loadPhoto(id, my);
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
  return { id, n: name, c: v.c, mode: cur.d.mode || 'TB', me: v.me, w: Number(v.w), ing, sub, steps, note: v.note.trim(), url: cur.d.url || '', st: v.st, ph: cur.photo ? Date.now() : cur.photo === null ? 0 : cur.d.ph || 0 };
}

/* ---------- 食材 ---------- */
function ingResult() {
  const m = L.taipeiMonth(), q = IF.q.trim(); let a = q ? L.findIngs(q, S.ings) : Object.values(S.ings);
  a = a.filter(i => IF.c === '當季' ? L.seasonal(i, m) : !IF.c || i.c === IF.c).sort((x, y) => VMSeed.ingCats.indexOf(x.c) - VMSeed.ingCats.indexOf(y.c));
  return `<p class="s">共 ${a.length} 種</p>${a.length ? `<ul class="list">${a.map(i => `<li><div class="row"><b>${esc(i.n)}</b>${i.a.length ? `<span class="s">${esc(i.a.join('、'))}</span>` : ''}<span class="end"><span class="s">產季 ${L.monthText(i.m)}</span>${L.seasonal(i, m) ? '<span class="t o">當季</span>' : ''}${i.t.includes('C') ? '<span class="t">需查成分</span>' : ''}
    <button class="link" data-a="findIng" data-v="${esc(i.n)}">查料理</button>${S.can.cook() ? `<button class="link" data-a="ing" data-v="${esc(i.id)}">編輯</button>` : ''}</span></div></li>`).join('')}</ul>` : '<p class="s">沒有符合的食材。</p>'}`;
}
function viewIngs() {
  shell(`<div class="head"><h1>食材</h1><div class="end">${S.can.cook() && !S.empty ? '<button class="main" data-a="ing" data-v="">新增食材</button>' : ''}</div></div>
  <div class="card"><div class="filters" style="grid-template-columns:2fr 1fr"><label>名稱或別名<input type="search" data-i="iq" value="${esc(IF.q)}"></label><label>分類<select data-c="ic">${opts([['', '全部'], ['當季', '當季'], ...VMSeed.ingCats.map(c => [c, c])], IF.c)}</select></label></div></div><div class="card" id="res">${ingResult()}</div>`);
}
function ingDialog(id) {
  const i = S.ings[id] || { id: '', n: '', a: [], c: '葉菜', m: [], y: 100, t: '' };
  if (!S.can.cook()) return;
  cur = { ing: i }; const used = id ? Object.values(S.dishes).filter(d => d.i.includes(id)).length : 0;
  $('#dlg').innerHTML = `<form data-f="ing"><h2>${id ? esc(i.n) : '新增食材'}</h2><label>名稱<input name="n" required maxlength="20" value="${esc(i.n)}"></label><label>別名（用逗號隔開）<input name="a" value="${esc(i.a.join('，'))}"></label>
  <label>分類<select name="c">${opts(VMSeed.ingCats.map(c => [c, c]), i.c)}</select></label><div class="s" style="font-weight:600">產季月份</div><div>${[...Array(12)].map((_, k) => `<label class="ck"><input type="checkbox" name="m" value="${k + 1}" ${i.m.includes(k + 1) ? 'checked' : ''}>${k + 1}月</label>`).join('')}</div>
  <label>可食率（去皮去梗後剩下的百分比）<input name="y" type="number" min="1" max="100" required value="${i.y}"></label><div>${[['E', '含蛋'], ['D', '含奶'], ['C', '市售品需查成分']].map(([k, t]) => `<label class="ck"><input type="checkbox" name="t" value="${k}" ${i.t.includes(k) ? 'checked' : ''}>${t}</label>`).join('')}</div>
  <p class="err" id="derr" role="alert"></p><div class="acts"><button class="main">儲存</button><button type="button" data-a="close">取消</button>${id && S.can.admin() ? `<button type="button" class="bad" data-a="delIng" ${used ? `data-used="${used}"` : ''}>刪除</button>` : ''}</div></form>`;
  $('#dlg').showModal();
}

/* ---------- 菜單 ---------- */
const UNIT = { T: '桌', B: '人' }, MN = { T: '桌菜', B: '自助式' }, MEAL = L.MEAL;
const dateText = d => { const [y, m, x] = d.split('-').map(Number); return `${y}/${m}/${x}（${'日一二三四五六'[new Date(Date.UTC(y, m - 1, x)).getUTCDay()]}）`; };
const shortDate = d => { const [, m, x] = d.split('-').map(Number); return `${m}/${x}`; };
const lastDay = m => m.e || m.d, spanText = m => dateText(m.d) + (m.e && m.e !== m.d ? ` 到 ${shortDate(m.e)}` : '');
const menuRow = (m, to = 'menu') => `<li><a href="#/${to}/${encodeURIComponent(m.id)}"><b>${esc(m.t)}</b><span class="s">${spanText(m)}${m.bn ? '・' + esc(m.bn) : ''}</span><span class="end">${m.m > 1 ? `<span class="t g">${m.y} 天 ${m.m} 餐</span>` : `${MEAL[m.ml] ? `<span class="t o">${MEAL[m.ml]}</span>` : ''}<span class="t g">${MN[m.mode]}</span><span class="s">${m.n} ${UNIT[m.mode]}・${m.k} 道</span>`}</span></a></li>`;
const upcoming = () => Object.values(S.menus).filter(m => !m.x && lastDay(m) >= today()).sort((a, b) => a.d.localeCompare(b.d));
const past = () => Object.values(S.menus).filter(m => !m.x && lastDay(m) < today()).sort((a, b) => b.d.localeCompare(a.d));
let pastN = 20;
function viewMenus(to = 'menu') {
  const u = upcoming(), p = past(), shop = to === 'shop';
  if (shop && !S.can.cook()) return shell('<div class="card"><p>採購清單只提供烹飪組長和管理者使用。</p></div>');
  shell(`<div class="head"><h1>${shop ? '採購清單' : '菜單管理'}</h1><div class="end">${S.can.cook() && !S.empty && !shop ? '<button class="main" data-a="go" data-v="#/medit/new">＋ 新增菜單</button>' : ''}</div></div>
  ${shop ? '<p class="s">選擇一份菜單，查看要買的食材。</p>' : ''}
  <section class="card"><h2>即將到來</h2>${u.length ? `<ul class="list">${u.map(m => menuRow(m, to)).join('')}</ul>` : `<p class="s">目前沒有即將到來的菜單。${S.can.cook() && shop ? '請先到「菜單」建立。' : ''}</p>`}</section>
  ${p.length ? `<section class="card"><h2>過去的菜單</h2><ul class="list">${p.slice(0, pastN).map(m => menuRow(m, to)).join('')}</ul>${p.length > pastN ? `<button data-a="morePast" data-v="${to}">再顯示 20 份</button>` : ''}</section>` : ''}`);
}
async function loadAll(menu) { const out = {}; for (const m of menu.meals) for (const x of m.dishes) await S.details(x.id, out); return out; }
function sumHtml(M, P) {
  return `<div class="sum"><div class="s">料理<b>${M.dishes.length} 道</b></div>${P.perPerson ? `<div class="s">每人菜量<b>${Math.round(P.perPerson)} 克</b></div>` : ''}</div>`;
}
const warnHtml = w => w.length ? `<div class="warn">${w.map(x => `<p>${esc(x)}</p>`).join('')}</div>` : '';
const amount = (r, M) => `${L.kg(r.w)}${L.isBowl(r.d) ? `，約 ${Math.round(r.f * 10)} 碗` : ''}${M.mode === 'T' && !r.lock ? `（每桌 ${L.kg(r.d.w)}）` : ''}`;
const byCat = rows => [...rows].sort((a, b) => VMSeed.cats.indexOf(a.d ? a.d.c : '') - VMSeed.cats.indexOf(b.d ? b.d.c : ''));
const errCard = e => shell(`<div class="card"><p>${esc(msg(e))}</p><button data-a="render">再試一次</button></div>`);
const sizeText = m => `${MN[m.mode]}・${m.n} ${UNIT[m.mode]}`;
const datesOf = menu => [...new Set(menu.meals.map(m => m.date))].sort();
async function liveMenu(id) { const m = await S.menu(id); if (m.del) throw Object.assign(new Error('這份菜單已刪除'), { friendly: true }); return m; }
async function viewMenu(id) {
  const my = ++seq; shell('<p>載入中…</p>'); let M, D;
  try { M = await liveMenu(id); D = await loadAll(M); } catch (e) { if (my === seq) errCard(e); return; }
  if (my !== seq) return;
  cur = { menu: M, baseR: S.menus[id].r }; const days = datesOf(M), one = M.meals.length === 1;
  shell(`<button class="back noprint" data-a="back">← 返回</button><div class="head"><h1>${esc(M.title)}</h1><div class="end noprint">${S.can.cook() ? `<button class="main" data-a="go" data-v="#/shop/${encodeURIComponent(id)}">採購清單</button>` : ''}${S.can.own(M) ? `<button data-a="go" data-v="#/medit/${encodeURIComponent(id)}">編輯</button>` : ''}${S.can.cook() ? `<button data-a="go" data-v="#/mcopy/${encodeURIComponent(id)}">複製</button>` : ''}<button data-a="print">列印</button>${S.can.own(M) ? '<button class="bad" data-a="delMenu">刪除</button>' : ''}</div></div>
  <p>${one ? '' : `${spanText({ d: days[0], e: days[days.length - 1] })}・共 ${days.length} 天 ${M.meals.length} 餐`}${M.bn ? `${one ? '' : '・'}${esc(M.bn)} 建立` : ''}</p>${M.note ? `<p><b>備註：</b>${esc(M.note)}</p>` : ''}${S.can.cook() ? warnHtml(L.repeats(M, S.dishes)) : ''}
  ${M.meals.map(m => { const P = L.planMenu(m, D, S.ings); return `<section class="card"><h2>${dateText(m.date)} ${MEAL[m.meal] || ''}</h2><p class="s">${sizeText(m)}</p>${S.can.cook() ? warnHtml(P.warns) : ''}${sumHtml(m, P)}<table><thead><tr><th>料理</th><th>成品量</th></tr></thead><tbody>${byCat(P.rows).map(r => r.d ? `<tr><td><a href="#/dish/${encodeURIComponent(r.id)}">${esc(r.d.n)}</a><br><span class="s">${esc(r.d.c)}</span></td><td>${amount(r, m)}</td></tr>` : '<tr><td>已刪除的料理</td><td></td></tr>').join('')}</tbody></table></section>`; }).join('')}`);
}
/* ---------- 菜單編輯：一張菜單有多餐，cur.menu 是整張，cur.M 是正在編輯的那一餐 ---------- */
const copyOf = x => JSON.parse(JSON.stringify(x));
async function viewMedit(id, copy) {
  if (!S.can.cook()) return shell('<div class="card"><p>只有烹飪組長和管理者可以建立菜單。</p></div>');
  if (S.empty) return viewHome();
  const my = ++seq; shell('<p>載入中…</p>');
  let menu = { id: '', title: '', note: '', meals: [{ date: today(), meal: 'lu', mode: 'T', n: 10, dishes: [], cfg: {} }] }, D = {};
  try { if (id !== 'new') { menu = await liveMenu(id); D = await loadAll(menu); } } catch (e) { if (my === seq) errCard(e); return; }
  if (my !== seq) return;
  const isNew = copy || id === 'new';
  if (!isNew && !S.can.own(menu)) return shell('<div class="card"><p>只能修改自己建立的菜單。需要調整時，可以回上一頁按「複製」另存一份。</p><button data-a="back">返回</button></div>');
  if (isNew) { menu.by = S.user.uid; menu.bn = S.user.name; }
  if (copy) { const gap = L.dayGap(datesOf(menu)[0], today()); menu.id = ''; menu.title += '（複製）'; menu.meals.forEach(m => { m.date = L.addDays(m.date, gap); }); }
  cur = { menu, D, isNew, baseR: isNew ? 0 : S.menus[id].r };
  shell(`<button class="back noprint" data-a="back">← 返回</button><h1>${isNew ? '新增菜單' : '編輯菜單'}</h1><form data-f="menu"><section class="card"><label>菜單名稱<input name="title" required maxlength="40" value="${esc(menu.title)}" placeholder="例如：新春聯誼"></label>
  <b>餐次</b><div class="chips" id="bar" style="margin:8px 0 12px"></div><div class="acts"><button type="button" data-a="addMeal">＋ 新增一餐</button><button type="button" data-a="dupMeal">複製這一餐</button><button type="button" data-a="dupDay">複製這一天</button></div><div id="rep" style="margin-top:12px"></div></section>
  <div id="meal"></div>
  <section class="card"><label>備註<textarea name="note" rows="2">${esc(menu.note || '')}</textarea></label><p class="err" id="err" role="alert"></p><div class="acts"><button class="main">儲存菜單</button><button type="button" data-a="leave" data-v="${isNew ? '#/menus' : '#/menu/' + encodeURIComponent(id)}">取消</button>${isNew ? '' : '<button type="button" class="bad" data-a="delMenu">刪除菜單</button>'}</div></section></form>`);
  openMeal(menu.meals[0]);
}
function openMeal(m) { cur.M = m; drawMeal(); }
function drawBar() {
  const { menu, M } = cur; L.sortMeals(menu);
  $('#bar').innerHTML = menu.meals.map((m, i) => `<button type="button" data-a="goMeal" data-v="${i}" aria-pressed="${m === M}" class="${m === M ? 'on' : ''}">${shortDate(m.date)} ${MEAL[m.meal] || '未選餐別'}${m.dishes.length ? '' : '（未選菜）'}</button>`).join('');
  $('#rep').innerHTML = warnHtml(L.repeats(menu, S.dishes));
}
function drawMeal() {
  const M = cur.M, g = L.mealCfg(M), sh = g.shares;
  $('#meal').innerHTML = `<section class="card"><div class="head"><h2 style="margin:0" id="mt"></h2><div class="end">${cur.menu.meals.length > 1 ? '<button type="button" class="bad" data-a="rmMeal">刪除這一餐</button>' : ''}</div></div>
  <div class="f4"><label>日期<input name="date" type="date" required value="${esc(M.date)}" data-i="mset"></label><label>餐別<select name="meal" data-c="mmeal">${opts([...(MEAL[M.meal] ? [] : [['', '請選擇']]), ...Object.entries(MEAL)], M.meal)}</select></label><label>用餐模式<select name="mode" data-c="mmode">${opts([['T', '桌菜'], ['B', '自助式']], M.mode)}</select></label>
  <label><span id="nl">${M.mode === 'T' ? '桌數（每桌 10 人）' : '人數'}</span><input name="n" type="number" min="1" max="5000" step="1" required value="${M.n}" data-i="mset" inputmode="numeric"></label></div></section>
  <section class="card"><div class="head"><h2 style="margin:0">料理</h2><div class="end"><button type="button" class="main" data-a="pickDish">加入料理</button></div></div><div id="mrows"></div></section>
  <section class="card" id="cfg" ${M.mode === 'T' ? 'hidden' : ''}><details><summary>自助式份量設定（這一餐）</summary><p class="s">菜色越多，每道的建議量會自動減少。這些是起始值，可依實際剩量調整。</p><div class="f4">
  ${[['base', '每人菜量（克）', 1, 2000], ['step', '超過 8 道，每道加（%）', 0, 20], ['max', '最多加（%）', 0, 100], ['buffer', '備餐餘裕（%）', 0, 100], ['soup', '每人湯量（毫升）', 0, 1000]].map(([k, t, a, b]) => `<label>${t}<input type="number" min="${a}" max="${b}" step="any" name="g_${k}" value="${g[k]}" data-i="mset"></label>`).join('')}
  ${Object.keys(sh).map((k, i) => `<label>${k}占比（%）<input type="number" min="0" max="100" step="any" name="s_${i}" value="${sh[k]}" data-i="mset"></label>`).join('')}</div></details></section>`;
  drawRows();
}
function drawRows() {
  const { M, D } = cur; drawBar(); $('#mt').textContent = `${dateText(M.date)} ${MEAL[M.meal] || ''}`;
  if (!M.dishes.length) { $('#mrows').innerHTML = '<p class="s">這一餐還沒有料理，請按「加入料理」。</p>'; return; }
  const P = L.planMenu(M, D, S.ings), B = M.mode === 'B', mo = L.monthOf(M.date);
  $('#mrows').innerHTML = sumHtml(M, P) + warnHtml(P.warns) + byCat(P.rows).map(r => { const n = r.d ? esc(r.d.n) : '已刪除的料理', k = esc(r.id);
    return `<div class="mrow ${B ? '' : 'tb'}"><div><b>${n}</b> ${S.dishes[r.id] && L.inSeason(S.dishes[r.id], S.ings, mo) ? '<span class="t o">當季</span> ' : ''}<span class="s">${r.d ? esc(r.d.c) : ''}${r.d && L.isBowl(r.d) ? `・約 ${Math.round(r.f * 10)} 碗` : ''}</span></div>
    ${B ? (r.kind === 'bowl' ? `<label>幾成的人拿<select data-c="mpct" data-id="${k}">${opts([30, 40, 50, 60, 70, 80, 90, 100].map(x => [x, x / 10 + ' 成']), r.pct || 60)}</select></label>` : `<label>受歡迎程度<select data-c="mpop" data-id="${k}">${opts([[1.3, '熱門'], [1, '一般'], [.7, '冷門']], r.pop || 1)}</select></label>`) : ''}
    <label>成品公斤${r.lock ? '（已鎖定）' : ''}<input type="number" min="0" step="any" value="${r.d ? +(r.w / 1000).toFixed(1) : ''}" data-c="mlock" data-id="${k}" aria-label="${n}成品公斤"></label><button type="button" data-a="mrm" data-id="${k}" aria-label="移除${n}">✕</button></div>`; }).join('')
    + '<p class="s" style="margin-top:10px">直接改公斤數會鎖定那道料理，其他料理自動重算；清空就恢復自動計算。</p>';
}
function readSet() {
  const f = $('[data-f=menu]').elements, M = cur.M, num = (k, d) => { const v = Number(f[k].value); return f[k].value !== '' && v >= 0 ? v : d; };
  if (f.date.value) M.date = f.date.value;
  M.n = Math.max(1, Math.floor(num('n', M.n)));
  if (M.mode === 'B') { const g = L.mealCfg(M); M.cfg = { shares: Object.fromEntries(Object.keys(g.shares).map((k, i) => [k, num('s_' + i, g.shares[k])])) }; ['base', 'step', 'max', 'buffer', 'soup'].forEach(k => { M.cfg[k] = num('g_' + k, g[k]); }); }
}
/* 新的一餐或複製出來的餐次 */
function putMeals(list) {
  const menu = cur.menu; if (menu.meals.length + list.length > 60) return toast('一張菜單最多 60 餐');
  menu.meals.push(...list); cur.dirty = true; openMeal(list[0]); toast(list.length > 1 ? `已複製 ${list.length} 餐到 ${shortDate(list[0].date)}` : `已新增 ${shortDate(list[0].date)} ${MEAL[list[0].meal] || ''}`);
}
function pickList() {
  const q = $('#pq').value.trim(), c = $('#pc').value, me = $('#pm').value, m = L.monthOf(cur.M.date), has = new Set(cur.M.dishes.map(x => x.id));
  let a = (q ? L.search(q, S.ings, S.dishes).dishes : Object.values(S.dishes)).filter(d => d.c !== '高湯醬料' && (!c || d.c === c) && (!me || L.mealTag(d).includes(me)) && !has.has(d.id));
  a.sort((x, y) => VMSeed.cats.indexOf(x.c) - VMSeed.cats.indexOf(y.c) || L.inSeason(y, S.ings, m) - L.inSeason(x, S.ings, m));
  $('#plist').innerHTML = a.map(d => `<label><input type="checkbox" data-c="ptick" value="${esc(d.id)}" ${cur.pick.has(d.id) ? 'checked' : ''}><span>${esc(d.n)}</span><span class="end"><span class="s">${esc(d.c)}</span>${L.inSeason(d, S.ings, m) ? '<span class="t o">當季</span>' : ''}</span></label>`).join('') || '<p class="s">沒有符合的料理，可以把餐別改成「全部」再找。</p>';
  $('#pcount').textContent = `加入 ${cur.pick.size} 道`;
}
/* ---------- 採購清單：勾選依日期記錄 ---------- */
let shopView = { id: '', v: '' };
async function viewShop(id) {
  if (!S.can.cook()) return viewMenus('shop');
  const my = ++seq; shell('<p>載入中…</p>'); let M, D, shop;
  try { M = await liveMenu(id); [D, shop] = await Promise.all([loadAll(M), S.be.getShop(id)]); } catch (e) { if (my === seq) errCard(e); return; }
  if (my !== seq) return; if (shopView.id !== id) shopView = { id, v: '' };
  const need = {}; M.meals.forEach(m => { const t = need[m.date] = need[m.date] || {}; Object.entries(L.planMenu(m, D).need).forEach(([k, w]) => { t[k] = (t[k] || 0) + w; }); });
  cur = { menu: M, need, days: datesOf(M), shop, id }; if (!cur.days.includes(shopView.v)) shopView.v = ''; drawShop();
}
const bought = (date, k) => { const d = (cur.shop.days || {})[date]; return d && k in d ? !!d[k] : cur.days.length === 1 && !!(cur.shop.done || {})[k]; };
const inScope = k => (shopView.v ? [shopView.v] : cur.days).filter(d => cur.need[d][k]);
function drawShop() {
  const { menu, need, days, id } = cur, v = shopView.v, total = {}, y = window.scrollY;
  (v ? [v] : days).forEach(d => Object.entries(need[d]).forEach(([k, w]) => { total[k] = (total[k] || 0) + w; }));
  const P = L.plan(total, S.ings), isDone = k => inScope(k).every(d => bought(d, k)), left = P.rows.filter(r => !isDone(r.id)).length;
  shell(`<button class="back noprint" data-a="back">← 返回</button><div class="head"><h1>採購清單</h1><div class="end noprint"><button data-a="render">更新</button><button data-a="print">列印</button></div></div><p><a href="#/menu/${encodeURIComponent(id)}">${esc(menu.title)}</a>・${v ? dateText(v) : spanText({ d: days[0], e: days[days.length - 1] })}${menu.meals.length === 1 ? '・' + sizeText(menu.meals[0]) : ''}</p>
  ${days.length > 1 ? `<div class="card noprint"><div class="chips">${['', ...days].map(d => `<button data-a="shopDay" data-v="${d}" aria-pressed="${d === v}" class="${d === v ? 'on' : ''}">${d ? shortDate(d) : '全部合併'}</button>`).join('')}</div><p class="s" style="margin:10px 0 0">米和乾貨可以用「全部合併」一次買齊；葉菜、豆腐等不耐放的，建議依日期分開買。</p></div>` : ''}
  <div class="card"><div class="sum" style="margin:0"><div class="s">還沒買<b>${left} 項</b></div><div class="s">全部<b>${P.rows.length} 項</b></div></div></div>
  ${VMSeed.ingCats.map(c => { const a = P.rows.filter(r => (S.ings[r.id] ? S.ings[r.id].c : '調味料') === c); return a.length ? `<section class="card"><h2>${c}</h2>${c === '調味料' ? '<p class="s">請先確認庫存，不一定需要全部購買。</p>' : ''}${a.map(r => { const k = esc(r.id), done = isDone(r.id), part = done ? [] : inScope(r.id).filter(d => bought(d, r.id));
    return `<div class="shop ${done ? 'done' : ''}"><input type="checkbox" id="k_${k}" data-c="sdone" data-id="${k}" ${done ? 'checked' : ''} aria-label="${esc(r.name)}已買"><label for="k_${k}" style="font-weight:400;font-size:16px"><b>${esc(r.name)}</b>${S.ings[r.id] && S.ings[r.id].t.includes('C') ? ' <span class="t">需查成分</span>' : ''}<br>${L.jin(r.buy)}<span class="s">（${L.kg(r.buy)}）</span>${part.length ? `<br><span class="s">已買：${part.map(shortDate).join('、')}的份量</span>` : ''}</label></div>`; }).join('')}</section>` : ''; }).join('')}
  ${P.rows.length ? '' : '<div class="card"><p>這裡還沒有需要採購的食材。</p></div>'}`);
  window.scrollTo(0, y);
}

/* ---------- 管理 ---------- */
function viewAdmin() {
  if (!S.can.admin()) return shell('<div class="card"><p>只有管理者可以使用這個頁面。</p></div>');
  const bin = Object.values(S.menus).filter(m => m.x).sort((a, b) => b.x - a.x);
  shell(`<h1>管理</h1><section class="card"><h2>首批資料</h2>${S.demo ? '<p>將示範資料恢復成原始內容，你在示範模式做的修改會清除。</p><button data-a="seed">恢復原始資料</button>' : S.empty ? '<p>匯入 95 種食材和 65 道料理草稿。產季是參考值，匯入後可以修改。</p><button class="main" data-a="seed">匯入首批資料</button>' : `<p>資料庫已有 ${Object.keys(S.ings).length} 種食材、${Object.keys(S.dishes).length} 道料理。</p>`}</section>
  ${S.empty ? '' : `<section class="card"><h2>批次匯入料理</h2><p>選擇 Excel 檔（.xlsx），系統會先檢查並列出結果，按下「匯入」才會寫入。同名的料理和食材不會被覆蓋。如果檔案裡有「整併」工作表，會改用整併方式：同名的更新內容、照片保留，重複的可以併成一道。</p>
  <div class="acts"><label class="btn">選擇 Excel 檔<input type="file" accept=".xlsx" data-c="xlsx"></label><a class="btn" href="import-template.xlsx" download="料理匯入範本.xlsx">下載空白範本</a></div><p class="err" id="ierr" role="alert"></p><div id="iprev" aria-live="polite"></div></section>`}
  ${bin.length ? `<section class="card"><h2>已刪除的菜單</h2><ul class="list">${bin.map(m => `<li><div class="row"><b>${esc(m.t)}</b><span class="s">${spanText(m)}${m.bn ? '・' + esc(m.bn) : ''}</span><span class="end"><button data-a="binBack" data-v="${esc(m.id)}">救回</button><button class="bad" data-a="binDel" data-v="${esc(m.id)}">永久刪除</button></span></div></li>`).join('')}</ul></section>` : ''}
  <section class="card"><h2>工作帳號</h2>${S.demo ? '<p class="s">連接 Firebase 後，可以在這裡核准烹飪組長的帳號。</p>' : '<p class="s">帳號名單只在按下按鈕時讀取，最多顯示 100 人。</p><button data-a="users">載入帳號名單</button><div id="users"></div>'}</section>
  <section class="card"><h2>資料庫用量</h2><p>這台裝置今天約${S.demo ? '會用' : '用了'} ${S.reads()} 次讀取。所有使用者合計的免費額度是每天 50,000 次。</p><p class="s">實際總用量請看 Firebase 主控台的 Firestore「用量」頁。</p></section>`);
}

/* ---------- 操作 ---------- */
function render() {
  if (!S.user) return viewLogin();
  const [a, b] = route();
  if (!['dish', 'edit', 'menu', 'medit', 'mcopy'].includes(a)) seq++;
  ({ '': viewHome, dishes: () => viewDishes(b), dish: () => viewDish(b), edit: () => viewEdit(b), ings: viewIngs, admin: viewAdmin, menus: () => viewMenus(), menu: () => viewMenu(b), medit: () => viewMedit(b), mcopy: () => viewMedit(b, true), shop: () => b ? viewShop(b) : viewMenus('shop') }[a] || viewHome)();
}
const reload = async () => { await S.sync(); render(); };
/* 記住走過的頁面和捲動位置，讓「返回」回到原來的地方 */
const here = () => location.hash || '#/';
let trail = [{ h: here(), y: 0 }];
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
const parent = () => ({ dish: '#/dishes', edit: '#/dishes', menu: '#/menus', medit: '#/menus', mcopy: '#/menus', shop: '#/shop' })[route()[0]] || '#/';
function swap(h) { trail.pop(); if (here() === h) { trail.push({ h, y: 0 }); render(); } else location.replace(h); }
/* 編輯完成或取消：回到前一頁，不把編輯畫面留在返回紀錄裡 */
const leave = h => trail.length > 1 && trail[trail.length - 2].h === h ? history.back() : swap(h);
const goto = h => { if (location.hash === h) render(); else location.hash = h; };
const ACT = {
  install: b => busy(b, install), noInstall: b => { boxMark('off'); b.closest('.install').remove(); },
  doMerge: b => { const { merge: r, D } = cur, on = k => $$(`[data-m=${k}]`).filter(x => x.checked).map(x => r[k][+x.value]), c = { drop: on('drop'), update: on('update').map(x => x.d), add: on('add'), ings: r.ings };
    const lost = c.drop.find(x => !S.dishes[x.to] && !c.add.some(d => d.id === x.to)); if (lost) { $('#ierr').textContent = `「${lost.a}」要併入的「${lost.b}」沒有勾選新增，請勾選，或取消這一項`; return; }
    if (!c.drop.length && !c.update.length && !c.add.length) { $('#ierr').textContent = '沒有勾選任何項目'; return; }
    if (!confirm(`確定整併嗎？\n移除重複 ${c.drop.length} 道、更新 ${c.update.length} 道、新增 ${c.add.length} 道。\n移除後無法在網站上復原，系統會先下載一份備份。`)) return;
    return busy(b, async () => { const photos = {}, menus = [];
      for (const x of c.drop) if (x.ph) { const p = await S.photo(x.from); if (!p) throw Object.assign(new Error(`讀不到「${x.a}」的照片，沒有寫入，請稍後再試`), { friendly: true }); photos[x.from] = p; }
      if (c.drop.length) for (const id of Object.keys(S.menus)) menus.push(await S.menu(id));
      saveFile(`蔬食菜單備份_${today()}.json`, JSON.stringify({ at: new Date().toISOString(), ings: S.ings, dishes: D, menus, removedPhotos: photos }));
      await S.be.mergeBatch(L.planMerge(c, D, menus, photos, Date.now())); cur = {}; await S.sync(); if (route()[0] !== 'admin') return; viewAdmin();
      $('#iprev').innerHTML = `<p><b>整併完成：</b>移除重複 ${c.drop.length} 道、更新 ${c.update.length} 道、新增 ${c.add.length} 道，現在共 ${Object.keys(S.dishes).length} 道。<a href="#/dishes">查看料理</a></p>`; }, $('#ierr')); },
  doImport: b => busy(b, async () => { const r = cur.batch; await S.be.importBatch(r); cur.batch = null; await S.sync(); if (route()[0] !== 'admin') return; viewAdmin();
    $('#iprev').innerHTML = `<p><b>匯入完成：</b>${r.dishes.length} 道料理、${r.ings.length} 種食材。<a href="#/dishes">查看料理</a></p>`; }, $('#ierr')),
  back: () => { if (cur && cur.dirty && ['edit', 'medit', 'mcopy'].includes(route()[0]) && !confirm('還沒儲存，確定離開嗎？剛才修改的內容會消失。')) return; trail.length > 1 ? history.back() : swap(parent()); },
  leave: b => leave(b.dataset.v),
  rmPhoto: () => { cur.photo = cur.d.ph ? null : undefined; drawPhoto(null, cur.d.ph ? '儲存後會移除照片' : '還沒有照片'); },
  guest: b => busy(b, () => S.be.enterGuest(), $('#err')), tab: b => { loginTab = b.dataset.v; viewLogin(); },
  reset: b => { const e = $('[name=email]').value.trim(); if (!e) return void ($('#err').textContent = '請先填 Email'); busy(b, async () => { await S.be.resetPw(e); $('#err').textContent = '如果這個 Email 有帳號，重設密碼信會寄到信箱。'; }, $('#err')); },
  logout: b => busy(b, async () => { loginTab = 'guest'; homeQ = ''; history.replaceState(null, '', '#/'); trail = [{ h: '#/', y: 0 }]; await S.be.logout(); }),
  resync: b => busy(b, reload), render, go: b => goto(b.dataset.v), print: () => window.print(),
  pick: b => { homeQ = b.dataset.v; $('#hq').value = homeQ; $('#res').innerHTML = homeResult(); $('#hq').scrollIntoView({ block: 'center' }); },
  findIng: b => { homeQ = b.dataset.v; goto('#/'); },
  status: b => busy(b, async () => { const d = { ...cur.d, st: cur.d.st === 'ok' ? 'draft' : 'ok' }; await S.be.saveDish(d, S.packOf[d.id], S.dishes[d.id].r); await reload(); toast('狀態已更新'); }),
  addIng: () => $('#ings').insertAdjacentHTML('beforeend', lineIng()), addSub: () => $('#subs').insertAdjacentHTML('beforeend', lineSub()), rm: b => b.closest('.line').remove(),
  delDish: b => { const id = cur.d.id, by = Object.values(S.dishes).filter(d => d.s.includes(id)); if (by.length) return void ($('#err').textContent = `「${by.map(d => d.n).join('、')}」包含這道料理，請先從那裡移除`);
    if (confirm(`確定刪除「${cur.d.n}」？刪除後無法復原。`)) busy(b, async () => { await S.be.deleteDish(id, S.packOf[id]); await S.sync(); trail = [{ h: here(), y: 0 }]; swap('#/dishes'); toast('已刪除'); }, $('#err')); },
  morePast: b => { pastN += 20; viewMenus(b.dataset.v); }, mrm: b => { cur.M.dishes = cur.M.dishes.filter(x => x.id !== b.dataset.id); drawRows(); },
  goMeal: b => openMeal(cur.menu.meals[Number(b.dataset.v)]), addMeal: () => { L.sortMeals(cur.menu); putMeals([L.nextMeal(cur.menu)]); },
  dupMeal: () => putMeals([{ ...copyOf(cur.M), date: L.addDays(cur.M.date, 1) }]),
  dupDay: () => { const days = datesOf(cur.menu), gap = L.dayGap(cur.M.date, days[days.length - 1]) + 1; putMeals(cur.menu.meals.filter(m => m.date === cur.M.date).map(m => ({ ...copyOf(m), date: L.addDays(m.date, gap) }))); },
  rmMeal: () => { const m = cur.M, a = cur.menu.meals; if (a.length < 2 || (m.dishes.length && !confirm(`確定刪除 ${shortDate(m.date)} ${MEAL[m.meal] || ''}？這一餐選的 ${m.dishes.length} 道料理會一起移除。`))) return; const i = a.indexOf(m); a.splice(i, 1); cur.dirty = true; openMeal(a[Math.max(0, i - 1)]); },
  shopDay: b => { shopView.v = b.dataset.v; drawShop(); },
  pickDish: () => { cur.pick = new Set(); $('#dlg').innerHTML = `<h2>加入料理</h2><p class="s">依菜單日期，標示 ${L.monthOf(cur.M.date)} 月的當季料理。</p><label>食材或料理名稱<input type="search" id="pq" data-i="pick"></label><div class="f4" style="grid-template-columns:1fr 1fr"><label>餐別<select id="pm" data-c="pick">${opts([['', '全部'], ['b', '早餐'], ['m', '午晚餐']], cur.M.meal === 'bf' ? 'b' : cur.M.meal ? 'm' : '')}</select></label><label>類別<select id="pc" data-c="pick">${opts([['', '全部'], ...VMSeed.cats.filter(c => c !== '高湯醬料').map(c => [c, c])], '')}</select></label></div><div class="pick" id="plist"></div><p class="err" id="derr" role="alert"></p><div class="acts"><button class="main" data-a="addPick" id="pcount"></button><button data-a="close">取消</button></div>`; pickList(); $('#dlg').showModal(); },
  addPick: b => busy(b, async () => { const c = cur, M = c.M; for (const id of c.pick) await S.details(id, c.D); c.pick.forEach(id => M.dishes.push({ id })); c.dirty = true; $('#dlg').close(); drawRows(); }, $('#derr')),
  binDel: b => { const m = S.menus[b.dataset.v]; if (m && confirm(`確定永久刪除「${m.t}」和它的採購紀錄？刪除後無法復原。`)) busy(b, async () => { await S.be.deleteMenu(m.id); await S.sync(); viewAdmin(); toast('已永久刪除'); }); },
  binBack: b => busy(b, async () => { const M = await S.menu(b.dataset.v); delete M.del; await S.be.saveMenu(M, S.menus[M.id].r); await S.sync(); viewAdmin(); toast('菜單已救回'); }),
  delMenu: b => { if (confirm(`確定刪除「${cur.menu.title}」？需要時可以請管理者救回。`)) busy(b, async () => { const M = await S.menu(cur.menu.id); M.del = Date.now(); await S.be.saveMenu(M, cur.baseR); await S.sync(); trail = [{ h: here(), y: 0 }]; swap('#/menus'); toast('已刪除'); }, $('#err')); },
  ing: b => ingDialog(b.dataset.v), close: () => $('#dlg').close(),
  delIng: b => { if (b.dataset.used) return void ($('#derr').textContent = `有 ${b.dataset.used} 道料理使用這種食材，不能刪除`);
    if (confirm(`確定刪除「${cur.ing.n}」？`)) busy(b, async () => { await S.be.saveIng(cur.ing, true); $('#dlg').close(); await reload(); toast('已刪除'); }, $('#derr')); },
  seed: b => { if (S.demo && !confirm('確定恢復原始資料？你做的修改會清除。')) return; busy(b, async () => { await S.be.importSeed(); await reload(); toast(S.demo ? '已恢復' : '匯入完成'); }); },
  users: b => busy(b, async () => { const u = (await S.be.listUsers()).map(x => ({ ...x, role: roleOf(x.role) })), rank = r => ['pending', 'admin', 'lead'].indexOf(r); u.sort((x, y) => rank(x.role) - rank(y.role));
    $('#users').innerHTML = `<ul class="list">${u.map(x => `<li><div class="row"><b>${esc(x.name)}</b><span class="s">${esc(x.email)}</span><span class="end">${x.uid === S.user.uid ? '<span class="t g">管理者（你）</span>' : `<select data-c="role" data-u="${esc(x.uid)}" data-old="${esc(x.role)}" aria-label="${esc(x.name)}的角色">${opts(['pending', 'lead', 'admin'].map(r => [r, ROLE[r]]), x.role)}</select>`}</span></div></li>`).join('')}</ul>`; })
};
const INPUT = { mset: () => { readSet(); drawRows(); }, pick: pickList, home: e => { homeQ = e.value; $('#res').innerHTML = homeResult(); }, dq: e => { F.q = e.value; $('#res').innerHTML = dishResult(); }, iq: e => { IF.q = e.value; $('#res').innerHTML = ingResult(); },
  scale: e => { const n = Math.floor(Number(e.value)); if (n >= 1 && n <= 2000) { scale.n = n; $('#use').innerHTML = useTable(); } } };
const row = e => cur.M.dishes.find(x => x.id === e.dataset.id);
const lines = (t, a) => a.length ? `<details ${a.length <= 8 || t.startsWith('有問題') ? 'open' : ''}><summary>${t}（${a.length}）</summary><ul>${a.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : '';
/* ---------- 整併 ---------- */
const allDetails = async () => { const out = {}, ids = Object.keys(S.dishes); for (let i = 0; i < ids.length; i += 10) await Promise.all(ids.slice(i, i + 10).map(async id => { Object.assign(out, await S.details(id)); })); return out; };
async function mergePreview(sheets, name) {
  const D = await allDetails(), r = L.checkMerge(sheets, S.ings, S.dishes, D, VMSeed, newId); cur = { merge: r, D };
  const tick = (k, i, on, t, s) => `<label class="ck"><input type="checkbox" data-m="${k}" value="${i}" ${on ? 'checked' : ''}><span>${esc(t)}${s ? `<br><span class="s">${esc(s)}</span>` : ''}</span></label>`;
  const part = (t, k, a, f) => a.length ? `<details ${a.length <= 20 ? 'open' : ''}><summary>${t}（${a.length}）</summary>${a.map((x, i) => tick(k, i, ...f(x))).join('')}</details>` : '';
  $('#iprev').innerHTML = `<p><b>${esc(name)}</b>：整併預覽，還沒有寫入。不想處理的項目請取消勾選。</p>${lines('有問題，不會處理', r.errors)}
  ${part('重複的料理，移除並併入另一道', 'drop', r.drop, x => [x.on, `${x.a} → ${x.b}`, x.ph === 'move' ? `照片會移到「${x.b}」` : x.ph === 'keep' ? `「${x.b}」已有照片，「${x.a}」的照片會一起移除` : ''])}
  ${part('內容有變，用 Excel 更新，照片保留', 'update', r.update, x => [true, x.d.n, x.diff.join('、')])}${part('新增的料理', 'add', r.add, d => [true, d.n, d.c])}${lines('要新增的食材', r.ings.map(i => i.n))}
  <p class="s">內容相同，不用改：${r.same} 道</p>${r.rest.length ? `<details><summary>Excel 沒有提到，全部保留（${r.rest.length}）</summary><p>${r.rest.map(esc).join('、')}</p></details>` : ''}${lines('略過', r.notes)}
  <div class="acts"><button class="main" data-a="doMerge">下載備份並整併</button></div>`;
}
function saveFile(name, text) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'application/json' })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
const CHANGE = {
  xlsx: async e => { const f = e.files[0]; if (!f) return; $('#iprev').innerHTML = '<p class="s">檢查中…</p>';
    const ok = await busy(e, async () => { const sheets = await VMXlsx(f); await S.sync(); if (S.stale) throw Object.assign(new Error('目前連不上資料庫，請稍後再匯入'), { friendly: true });
      if (L.isMerge(sheets)) { await mergePreview(sheets, f.name); return true; }
      const r = L.checkImport(sheets, S.ings, S.dishes, VMSeed, newId); cur = { batch: r }; const n = r.dishes.length, m = r.ings.length;
      $('#iprev').innerHTML = `<p><b>${esc(f.name)}</b>：可以匯入 ${n} 道料理、${m} 種新食材。</p>${lines('有問題，不會匯入', r.errors)}${lines('已經存在，會略過', r.skipped)}${lines('要匯入的料理', r.dishes.map(d => `${d.n}（${d.c}）`))}${lines('要新增的食材', r.ings.map(i => i.n))}
      ${n || m ? `<button class="main" data-a="doImport" style="margin-top:10px">匯入 ${[n ? n + ' 道料理' : '', m ? m + ' 種食材' : ''].filter(Boolean).join('、')}</button>` : '<p>沒有可以匯入的內容。</p>'}`; return true; }, $('#ierr'));
    if (!ok && $('#iprev')) $('#iprev').innerHTML = ''; e.value = ''; },
  photo: async e => { const f = e.files[0], c = cur, save = $('form button.main'); if (!f) return; save.disabled = true; $('#photo').textContent = '壓縮中…'; $('#err').textContent = '';
    try { const s = await shrink(f); if (cur !== c) return; c.photo = s; drawPhoto(s); }
    catch (x) { if (cur !== c) return; $('#err').textContent = msg(x); if (c.photo || !c.d.ph) drawPhoto(c.photo, '還沒有照片'); else if (c.photo === null) drawPhoto(null, '儲存後會移除照片'); else loadPhoto(c.d.id, seq); }
    finally { save.disabled = false; e.value = ''; } }, pick: pickList, ptick: e => { e.checked ? cur.pick.add(e.value) : cur.pick.delete(e.value); $('#pcount').textContent = `加入 ${cur.pick.size} 道`; },
  mmeal: e => { const M = cur.M; readSet(); const auto = M.cfg && M.cfg.base === L.baseOf(M.meal); M.meal = e.value; if (auto) delete M.cfg.base; drawMeal(); },
  mmode: e => { const M = cur.M; M.mode = e.value; M.dishes.forEach(x => delete x.lock); const n = $('[name=n]'); n.value = M.mode === 'B' ? M.n * 10 : Math.ceil(M.n / 10); $('#nl').textContent = M.mode === 'T' ? '桌數（每桌 10 人）' : '人數'; $('#cfg').hidden = M.mode === 'T'; readSet(); drawRows(); },
  mpop: e => { row(e).pop = Number(e.value); drawRows(); }, mpct: e => { row(e).pct = Number(e.value); drawRows(); }, mlock: e => { const v = Number(e.value); if (v > 0) row(e).lock = v * 1000; else delete row(e).lock; drawRows(); },
  sdone: async e => { const c = cur, k = e.dataset.id, v = e.checked; const days = Object.fromEntries(inScope(k).map(d => [d, { [k]: v }])); const ok = await busy(e, async () => { await S.be.setShop(c.id, days); return true; }); if (ok) { c.shop.days = c.shop.days || {}; Object.entries(days).forEach(([d, x]) => { c.shop.days[d] = { ...c.shop.days[d], ...x }; }); } if (cur === c) drawShop(); },
  dc: e => { F.c = e.value; $('#res').innerHTML = dishResult(); }, dst: e => { F.st = e.value; $('#res').innerHTML = dishResult(); }, dx: e => { F.x = e.value; $('#res').innerHTML = dishResult(); },
  ic: e => { IF.c = e.value; $('#res').innerHTML = ingResult(); }, unit: e => { scale = { u: e.value, n: e.value === 'person' ? scale.n * 10 : Math.max(1, Math.ceil(scale.n / 10)) }; $('[data-i=scale]').value = scale.n; $('#use').innerHTML = useTable(); },
  demoRole: e => S.be.setDemoRole(e.value),
  role: async e => { const ok = await busy(e, async () => { await S.be.setRole(e.dataset.u, e.value); return true; }); if (ok) { e.dataset.old = e.value; toast('角色已更新，對方重新整理後生效'); } else e.value = e.dataset.old; } };
const FORM = {
  login: (f, b) => busy(b, () => S.be.login(f.email.value.trim(), f.pw.value), $('#err')),
  reg: (f, b) => busy(b, () => S.be.register(f.elements.name.value.trim(), f.email.value.trim(), f.pw.value), $('#err')),
  dish: (f, b) => busy(b, async () => { const d = readDish(f); await S.be.saveDish(d, cur.isNew ? null : S.packOf[d.id], cur.baseR, cur.photo); await S.sync(); leave('#/dish/' + encodeURIComponent(d.id)); toast('已儲存'); }, $('#err')),
  menu: (f, b) => busy(b, async () => { const M = cur.menu, bad = m => { throw Object.assign(new Error(m), { friendly: true }); }; readSet(); M.title = f.elements.title.value.trim(); M.note = f.elements.note.value.trim();
    if (!M.title) bad('請填菜單名稱');
    const none = M.meals.find(m => !m.dishes.length); if (none) { openMeal(none); bad(M.meals.length > 1 ? `${shortDate(none.date)} ${MEAL[none.meal] || ''}至少加入一道料理，不需要的話請刪除這一餐` : '請至少加入一道料理'); }
    if (!M.id) M.id = newId('m'); await S.be.saveMenu(M, cur.baseR); await S.sync(); leave('#/menu/' + encodeURIComponent(M.id)); toast('菜單已儲存'); }, $('#err')),
  ing: (f, b) => busy(b, async () => {
    const fd = new FormData(f), bad = m => { throw Object.assign(new Error(m), { friendly: true }); }, i = { ...cur.ing }, isNew = !i.id;
    if (S.can.cook()) {
      const n = fd.get('n').trim(), a = fd.get('a').split(/[,，、]/).map(x => x.trim()).filter(Boolean);
      if (!n) bad('請填食材名稱'); if (L.FORBID.test([n, ...a].join())) bad('五辛和洋蔥不能加入食材庫');
      if (Object.values(S.ings).some(x => x.id !== i.id && L.norm(x.n) === L.norm(n))) bad('已經有同名的食材');
      const next = { id: i.id || newId('i'), n, a, c: fd.get('c'), m: fd.getAll('m').map(Number), y: Number(fd.get('y')), t: fd.getAll('t').join('') };
      if (JSON.stringify(next) !== JSON.stringify(cur.ing)) { await S.be.saveIng(next); cur.ing = next; } i.id = next.id;
    }
    $('#dlg').close(); await S.sync(); if (route()[0] === 'ings') $('#res').innerHTML = ingResult(); toast('已儲存');
  }, $('#derr'))
};
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && ACT[b.dataset.a]) { e.preventDefault(); ACT[b.dataset.a](b); } });
const mark = e => { if (cur && e.target.closest('[data-f=dish],[data-f=menu]')) cur.dirty = true; };
document.addEventListener('input', mark); document.addEventListener('change', mark);
document.addEventListener('input', e => { const h = INPUT[e.target.dataset.i]; if (h) h(e.target); });
document.addEventListener('change', e => { const h = CHANGE[e.target.dataset.c]; if (h) h(e.target); });
document.addEventListener('submit', e => { const h = FORM[e.target.dataset.f]; if (h) { e.preventDefault(); h(e.target, e.target.querySelector('button.main')); } });
window.addEventListener('hashchange', () => {
  const h = here(), last = trail[trail.length - 1], prev = trail[trail.length - 2]; let y = 0;
  if (prev && prev.h === h) { trail.pop(); y = prev.y; } else { if (last) last.y = window.scrollY; trail.push({ h, y: 0 }); }
  if ($('#dlg').open) $('#dlg').close();
  render(); window.scrollTo(0, y);
});
/* 離開超過 10 分鐘再回來才檢查新版本；編輯中不打斷 */
document.addEventListener('visibilitychange', () => { if (!document.hidden && S.user && Date.now() - S.lastCheck > 6e5 && !['edit', 'medit', 'mcopy', 'admin'].includes(route()[0]) && !$('#dlg').open) S.sync().then(render).catch(() => {}); });

S.be.init(async (u, err) => {
  if (u) u.role = roleOf(u.role);
  S.user = u;
  if (!u) return viewLogin(err ? msg(err) : '');
  try { await S.sync(); render(); }
  catch (e) { console.error(e); shell(`<div class="card"><h1>資料沒有載入</h1><p>${esc(msg(e))}</p><button data-a="resync">再試一次</button></div>`); }
}).catch(e => { console.error(e); viewLogin('無法連上登入服務，請檢查網路後重新整理頁面。'); });
})();
