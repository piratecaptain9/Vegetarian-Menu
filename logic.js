/* 純計算：搜尋、用量、檢查。不碰畫面也不碰資料庫。 */
(function (g) {
const FORBID = /蔥|蒜|韭|蕗蕎|蕎頭|薤|興渠|阿魏/;
const norm = s => String(s || '').trim().toLowerCase().replace(/台/g, '臺').replace(/蕃/g, '番');
const taipeiMonth = () => Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Taipei', month: 'numeric' }).format(new Date()));

/* 料理摘要：列表與搜尋只需要這些，完整做法點開才讀 */
const summary = (d, r) => ({ id: d.id, n: d.n, c: d.c, mode: d.mode, st: d.st, i: d.ing.map(x => x[0]), s: d.sub.map(x => x[0]), ph: d.ph || 0, me: d.me || '', r });

function allIngs(id, dishes, seen = new Set()) {
  if (seen.has(id) || !dishes[id]) return new Set();
  seen.add(id);
  const out = new Set(dishes[id].i);
  dishes[id].s.forEach(s => allIngs(s, dishes, seen).forEach(x => out.add(x)));
  return out;
}
function makesCycle(id, subs, dishes) {
  const visit = (x, seen) => x === id || (!seen.has(x) && (seen.add(x), (dishes[x] ? dishes[x].s : []).some(y => visit(y, seen))));
  return subs.some(s => visit(s, new Set()));
}
function findIngs(token, ings) {
  const t = norm(token), list = Object.values(ings), names = i => [i.n, ...i.a].map(norm);
  if (!t) return [];
  const exact = list.filter(i => names(i).includes(t));
  return exact.length ? exact : list.filter(i => names(i).some(n => n.includes(t)));
}
function search(q, ings, dishes) {
  const tokens = String(q).split(/[\s,，、+＋]+/).filter(Boolean);
  if (!tokens.length) return { state: 'empty', dishes: [], ings: [] };
  if (tokens.some(t => FORBID.test(t))) return { state: 'forbidden', dishes: [], ings: [] };
  const groups = tokens.map(t => ({ t: norm(t), ids: new Set(findIngs(t, ings).map(i => i.id)) }));
  const hits = [];
  Object.values(dishes).forEach(d => {
    const all = allIngs(d.id, dishes); let score = 0;
    const ok = groups.every(g => {
      const inName = norm(d.n).includes(g.t), direct = d.i.some(i => g.ids.has(i)), any = [...all].some(i => g.ids.has(i));
      if (g.ids.has(d.i[0])) score += 4; else if (inName) score += 3; else if (direct) score += 1;
      return inName || any;
    });
    if (ok) hits.push([score, d]);
  });
  hits.sort((a, b) => b[0] - a[0] || a[1].n.localeCompare(b[1].n, 'zh-Hant'));
  const used = [...new Set(groups.flatMap(g => [...g.ids]))].map(i => ings[i]);
  return { state: hits.length ? 'ok' : 'none', dishes: hits.map(h => h[1]), ings: used };
}
/* 需要的淨重(g)，包含內含料理。details 必須已載入所有內含料理 */
function needs(id, factor, details, out = {}, depth = 0) {
  const d = details[id];
  if (!d || depth > 8) return out;
  d.ing.forEach(([k, w]) => { out[k] = (out[k] || 0) + w * factor; });
  d.sub.forEach(([k, f]) => needs(k, f * factor, details, out, depth + 1));
  return out;
}
function plan(need, ings) {
  const rows = Object.entries(need).map(([id, net]) => {
    const i = ings[id], buy = net / ((i ? i.y : 100) / 100);
    return { id, name: i ? i.n : '（已刪除的食材）', net, buy };
  }).sort((a, b) => b.buy - a.buy);
  return { rows };
}
function tags(id, ings, dishes) {
  const t = [...allIngs(id, dishes)].map(i => ings[i] ? ings[i].t : '').join('');
  return { egg: t.includes('E'), milk: t.includes('D'), check: t.includes('C') };
}
const seasonal = (i, m) => !!i && i.m.length < 12 && i.m.includes(m);
const inSeason = (d, ings, m) => seasonal(ings[d.i[0]], m);
function monthText(ms) {
  if (ms.length === 12) return '全年';
  if (!ms.length) return '未填';
  const s = new Set(ms), out = [];
  ms.filter(m => !s.has((m + 10) % 12 + 1)).forEach(a => { let b = a; while (s.has(b % 12 + 1)) b = b % 12 + 1; out.push(a === b ? `${a}月` : `${a}–${b}月`); });
  return out.join('、');
}
const kg = x => x >= 1000 ? (x / 1000).toFixed(2).replace(/\.?0+$/, '') + ' 公斤' : (x < 10 ? Number(x.toFixed(1)) : Math.round(x)) + ' 克';
const jin = x => x < 60 ? (x / 37.5).toFixed(1).replace(/\.0$/, '') + ' 兩' : (x / 600).toFixed(1).replace(/\.0$/, '') + ' 台斤';
/* ---------- 餐別與多天多餐 ---------- */
const MEAL = { bf: '早餐', lu: '午餐', di: '晚餐' }, MEAL_TAG = { m: '午晚餐', b: '早餐', bm: '早餐、午晚餐' };
/* 還沒標餐別的舊資料：這幾道兩種都適合，其餘視為午晚餐 */
const BOTH = ['main-congee', 'cold-radish', 'cold-cucumber', 'cold-woodear'];
const mealTag = d => d.me || (BOTH.includes(d.id) ? 'bm' : 'm');
const addDays = (s, n) => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
const dayGap = (a, b) => Math.round((Date.parse(b + 'T00:00:00Z') - Date.parse(a + 'T00:00:00Z')) / 864e5);
const mealNo = m => ['bf', '', 'lu', 'di'].indexOf(m.meal || '');
const sortMeals = menu => { menu.meals.sort((a, b) => a.date.localeCompare(b.date) || mealNo(a) - mealNo(b)); return menu; };
/* 舊菜單只有一餐，讀取時轉成新的格式 */
function normMenu(m) {
  if (!m.meals) { m.meals = [{ date: m.date, meal: '', mode: m.mode, n: m.n, dishes: m.dishes || [], cfg: m.cfg || {} }]; ['date', 'mode', 'n', 'spare', 'dishes', 'cfg'].forEach(k => delete m[k]); }
  m.meals.forEach(x => delete x.spare); // 備用桌已取消
  return sortMeals(m);
}
function nextMeal(menu) {
  const last = menu.meals[menu.meals.length - 1], to = { bf: ['lu', 0], '': ['di', 0], lu: ['di', 0], di: ['bf', 1] }[last.meal || ''];
  const m = { date: addDays(last.date, to[1]), meal: to[0], mode: last.mode, n: last.n, dishes: [], cfg: { ...last.cfg } }; delete m.cfg.base; return m;
}
function repeats(menu, dishes) {
  const at = {}; menu.meals.forEach(m => m.dishes.forEach(x => { (at[x.id] = at[x.id] || []).push(`${m.date.split('-').slice(1).map(Number).join('/')} ${MEAL[m.meal] || ''}`.trim()); }));
  const a = Object.entries(at).filter(([k, v]) => v.length > 1 && dishes[k]).map(([k, v]) => `${dishes[k].n}（${v.join('、')}）`);
  return a.length ? [`重複出現的料理：${a.join('；')}。`] : [];
}
/* ---------- 菜單用量 ---------- */
const MENU_CFG = { base: 500, step: 2, max: 20, buffer: 10, soup: 250, shares: { 時蔬: 30, 手路菜: 25, 主食: 25, 炸物: 10, 涼菜: 10 } };
/* 一份 3 公斤以上的主食視為湯麵或粥，以碗計算（一份 = 10 碗） */
const isBowl = d => d.c === '主食' && d.w >= 3000;
const baseOf = meal => meal === 'bf' ? 350 : MENU_CFG.base;
const mealCfg = M => ({ ...MENU_CFG, base: baseOf(M.meal), ...(M.cfg || {}) });
const monthOf = date => Number(String(date || '').split('-')[1]) || taipeiMonth();
function planMenu(M, details, ings) {
  const cfg = mealCfg(M), n = Math.max(1, M.n || 1), warns = [], rows = M.dishes.map(x => ({ ...x, d: details[x.id] }));
  const live = rows.filter(r => r.d), buf = 1 + cfg.buffer / 100; let perPerson = 0;
  if (M.mode === 'T') live.forEach(r => { r.w = r.lock || r.d.w * n; });
  else {
    const kind = r => r.d.c === '湯品' ? 'soup' : r.d.c === '甜品' ? 'sweet' : isBowl(r.d) ? 'bowl' : 'main';
    live.forEach(r => { r.kind = kind(r); });
    const main = live.filter(r => r.kind === 'main'), bowls = live.filter(r => r.kind === 'bowl'), nd = main.length + bowls.length;
    perPerson = nd ? cfg.base * (1 + Math.min(cfg.max, cfg.step * Math.max(0, nd - 8)) / 100) : 0;
    const cats = [...new Set([...main, ...bowls].map(r => r.d.c))], sum = cats.reduce((a, c) => a + (cfg.shares[c] || 0), 0);
    const floor = Math.min(2000, n * 50), taken = Math.min(1, bowls.reduce((a, r) => a + (r.pct || 60) / 100, 0));
    const share = (list, budget, min) => {
      const free = list.filter(r => !r.lock), left = Math.max(0, budget - list.reduce((a, r) => a + (r.lock || 0), 0)), pw = free.reduce((a, r) => a + (r.pop || 1), 0);
      list.forEach(r => { r.w = r.lock || left * (r.pop || 1) / pw; if (!r.lock && r.w < min) { r.w = min; r.low = true; } });
    };
    cats.forEach(c => { const list = main.filter(r => r.d.c === c);
      let b = n * perPerson * (sum ? (cfg.shares[c] || 0) / sum : 1 / cats.length) * buf; if (c === '主食') b *= Math.max(.3, 1 - taken);
      if (list.length) share(list, b, floor); });
    bowls.forEach(r => { r.w = r.lock || r.d.w * n / 10 * (r.pct || 60) / 100 * buf; });
    share(live.filter(r => r.kind === 'soup'), n * cfg.soup * buf, 0);
    const sweets = live.filter(r => r.kind === 'sweet'), sp = sweets.reduce((a, r) => a + (r.pop || 1), 0);
    sweets.forEach(r => { r.w = r.lock || r.d.w * n / 10 * (r.pop || 1) / sp * buf; });
    const low = live.filter(r => r.low); if (low.length) warns.push(`${low.map(r => r.d.n).join('、')}的分配量偏少，已提高到每道最低量。菜色可能太多，可以考慮減少道數。`);
  }
  live.forEach(r => { r.f = r.w / r.d.w; });
  if (M.meal !== 'bf' && live.some(r => isBowl(r.d)) && live.some(r => r.d.c === '湯品')) warns.push('已經有湯麵或粥，又另外選了湯品，湯類可能偏多。');
  const blank = live.filter(r => !Object.keys(needs(r.id, 1, details)).length); if (blank.length) warns.push(`${blank.map(r => r.d.n).join('、')}還沒有用料，採購量不會計入。`);
  if (ings) { const m = monthOf(M.date), late = live.map(r => [r, r.d.ing[0] && ings[r.d.ing[0][0]]]).filter(([, i]) => i && i.m.length && !i.m.includes(m));
    if (late.length) warns.push(`${m} 月不是這些主要食材的產季：${late.map(([r, i]) => `${i.n}（${r.d.n}，產季 ${monthText(i.m)}）`).join('、')}。可能較貴或買不到。`); }
  const draft = live.filter(r => r.d.st !== 'ok'); if (draft.length) warns.push(`有 ${draft.length} 道料理還是草稿，正式辦桌前請先試做。`);
  if (rows.length > live.length) warns.push('有料理已被刪除，請編輯菜單後移除。');
  const need = {}; live.forEach(r => needs(r.id, r.f, details, need));
  return { rows, warns, need, perPerson };
}
/* ---------- 批次匯入檢查：只整理與驗證，不寫入 ---------- */
function parseMonths(s) {
  const all = [...Array(12)].map((_, i) => i + 1), t = String(s || '').replace(/[月\s]/g, ''); if (!t || t === '全年') return all;
  const out = new Set();
  for (const part of t.split(/[,，、]/)) { const m = part.match(/^(\d{1,2})(?:[~～\-–—到至](\d{1,2}))?$/); if (!m) return null;
    let a = +m[1]; const b = m[2] ? +m[2] : a; if (a < 1 || a > 12 || b < 1 || b > 12) return null; for (;;) { out.add(a); if (a === b) break; a = a % 12 + 1; } }
  return [...out].sort((x, y) => x - y);
}
function checkImport(sheets, ings, dishes, sets, newId, merge) {
  const errors = [], skipped = [], fail = m => { throw Object.assign(new Error(m), { friendly: true }); };
  const table = (name, need, must) => {
    const rows = sheets[name]; if (!rows) { if (must) fail(`找不到「${name}」工作表，請使用範本的格式`); return []; }
    const h = rows.findIndex(r => need.every(k => r.includes(k))); if (h < 0) { if (must || rows.some(r => r.some(Boolean))) fail(`「${name}」工作表缺少欄位：${need.join('、')}`); return []; }
    return rows.slice(h + 1).filter(r => r.some(Boolean)).map(r => Object.fromEntries(rows[h].map((k, i) => [k, r[i] || '']))).filter(r => !/^範例/.test(r[need[0]]));
  };
  const D = table('料理', ['名稱', '類別', '成品重量（克）'], true), U = table('用料', ['料理名稱', '食材', '淨重（克）'], true), N = table('新食材', ['名稱', '分類'], false), B = table('內含料理', ['料理名稱', '內含料理', '倍數'], false);
  if (D.length > 200) fail('一次最多匯入 200 道，請分成幾個檔案');
  const num = s => Number(String(s).replace(/,/g, '')), pool = Object.values(ings), newIngs = [];
  const find = (n, list) => list.find(i => norm(i.n) === norm(n)) || (a => a.length === 1 ? a[0] : null)(list.filter(i => i.a.some(x => norm(x) === norm(n))));
  N.forEach(r => { const n = r['名稱'], a = (r['別名'] || '').split(/[,，、]/).map(x => x.trim()).filter(Boolean), bad = m => errors.push(`新食材「${n || '未填名稱'}」：${m}`);
    if (!n) return bad('沒有名稱'); if (FORBID.test([n, ...a].join())) return bad('屬於五辛或洋蔥，不能加入');
    if (find(n, pool)) return void skipped.push(`食材「${n}」已經有了，沿用現有資料`);
    if (newIngs.some(i => norm(i.n) === norm(n))) return bad('在檔案裡重複出現');
    if (!sets.ingCats.includes(r['分類'])) return bad(`分類「${r['分類']}」不正確`);
    const m = parseMonths(r['產季']), y = r['可食率（%）'] ? num(r['可食率（%）']) : 100, t = r['標籤'] || '';
    if (!m) return bad('產季格式不正確，請寫成「11月至4月」或「全年」'); if (!(y >= 1 && y <= 100)) return bad('可食率要在 1 到 100 之間');
    const i = { id: newId('i'), n, a, c: r['分類'], m, y, t: (/蛋/.test(t) ? 'E' : '') + (/奶/.test(t) ? 'D' : '') + (/查/.test(t) ? 'C' : '') };
    newIngs.push(i); });
  const every = [...pool, ...newIngs], seen = new Set(); let good = [];
  const names = new Set(D.map(r => norm(r['名稱'])));
  [['用料', U], ['內含料理', B]].forEach(([s, rows]) => [...new Set(rows.map(r => r['料理名稱']))].forEach(n => { if (!names.has(norm(n))) errors.push(`「${s}」工作表的「${n || '未填料理名稱'}」不在「料理」工作表裡`); }));
  D.forEach(r => { const n = r['名稱'], probs = [], old = Object.values(dishes).find(d => norm(d.n) === norm(n)), id = merge && old ? old.id : newId('x'), mode = { '': 'TB', 兩者: 'TB', 桌菜: 'T', 自助式: 'B', '桌菜、自助式': 'TB' }[r['模式'] || ''], me = { '': 'm', 午晚餐: 'm', 早餐: 'b', '早餐、午晚餐': 'bm', 都可以: 'bm' }[r['餐別'] || ''], w = num(r['成品重量（克）']);
    if (!n) return void errors.push('「料理」工作表有一列沒有名稱');
    if (old && !merge) return void skipped.push(`料理「${n}」已經有了，不會覆蓋`);
    if (seen.has(norm(n))) return void errors.push(`料理「${n}」在檔案裡重複出現`); seen.add(norm(n));
    const steps = (r['做法'] || '').split('\n').map(x => x.trim().replace(/^\d+\s*[.、．)）]\s*/, '')).filter(Boolean), url = r['參考連結'] || '';
    if (n.length > 40) probs.push('名稱太長'); if (FORBID.test(n + steps.join())) probs.push('名稱或做法提到五辛或洋蔥'); if (!sets.cats.includes(r['類別'])) probs.push(`類別「${r['類別']}」不正確`); if (!mode) probs.push(`模式「${r['模式']}」不正確`); if (!me) probs.push(`餐別「${r['餐別']}」不正確`);
    if (!(w > 0)) probs.push('成品重量沒有填或不是數字'); if (url && !/^https?:\/\//.test(url)) probs.push('參考連結要以 http 或 https 開頭');
    const ing = []; U.filter(u => norm(u['料理名稱']) === norm(n)).forEach(u => { const k = u['食材'], g = num(u['淨重（克）']);
      if (FORBID.test(k)) return probs.push(`用料「${k}」屬於五辛或洋蔥`); const i = find(k, every); if (!i) return probs.push(`食材庫沒有「${k || '未填'}」`);
      if (!(g > 0)) return probs.push(`「${k}」沒有填重量`); if (ing.some(x => x[0] === i.id)) return probs.push(`「${k}」重複了`); ing.push([i.id, g]); });
    const subs = B.filter(b => norm(b['料理名稱']) === norm(n)).map(b => [b['內含料理'], num(b['倍數'])]);
    if (!ing.length && !subs.length) probs.push('沒有用料');
    good.push({ keepMeal: !r['餐別'], d: { id, n, c: r['類別'], mode, me, w, ing, sub: [], steps, note: r['備註'] || '', url, st: r['狀態'] === '已試做' ? 'ok' : 'draft', ph: 0 }, subs, probs }); });
  for (let again = true; again;) { again = false; const ok = good.filter(x => !x.probs.length);
    ok.forEach(x => { x.d.sub = []; x.subs.forEach(([k, f]) => { const t = Object.values(dishes).find(d => norm(d.n) === norm(k)) || (ok.find(o => norm(o.d.n) === norm(k) && !o.probs.length) || {}).d;
      if (!t) x.probs.push(`找不到可用的內含料理「${k}」`); else if (!(f > 0)) x.probs.push(`內含料理「${k}」沒有填倍數`); else x.d.sub.push([t.id, f]); }); if (x.probs.length) again = true; });
    if (!again) { const all = { ...dishes }; ok.forEach(x => { all[x.d.id] = summary(x.d, 1); }); ok.forEach(x => { if (makesCycle(x.d.id, x.d.sub.map(s => s[0]), all)) { x.probs.push('內含料理互相包含'); again = true; } }); } }
  good.filter(x => x.probs.length).forEach(x => errors.push(`料理「${x.d.n}」：${x.probs.join('；')}`));
  return { dishes: good.filter(x => !x.probs.length).map(x => x.d), keepMeal: new Set(good.filter(x => x.keepMeal).map(x => x.d.id)), names: D.map(r => r['名稱']), ings: newIngs, errors, skipped };
}
/* 整併：檔案有「整併」工作表時使用。同名的更新內容並保留照片，重複的併入另一道；檔案沒提到的料理一律保留 */
const isMerge = sheets => !!sheets['整併'];
function checkMerge(sheets, ings, dishes, details, sets, newId) {
  const r = checkImport(sheets, ings, dishes, sets, newId, true), add = [], update = [], byName = n => Object.values(dishes).find(d => norm(d.n) === norm(n)), notes = [];
  let same = 0; const bag = a => JSON.stringify([...a].sort((x, y) => x[0] < y[0] ? -1 : 1));
  r.dishes.forEach(d => {
    const o = details[d.id]; if (!o) return void add.push(d);
    const n = { ...o, n: d.n, c: d.c, w: d.w, ing: d.ing, sub: d.sub.length ? d.sub : o.sub, steps: d.steps, note: d.note, me: r.keepMeal.has(d.id) ? o.me || '' : d.me }, diff = [];
    if (o.c !== n.c) diff.push(`類別改為${n.c}`); if (mealTag(o) !== mealTag(n)) diff.push(`餐別改為${MEAL_TAG[mealTag(n)]}`); if (o.w !== n.w) diff.push(`成品 ${o.w} → ${n.w} 克`);
    if (bag(o.ing) !== bag(n.ing) || bag(o.sub) !== bag(n.sub)) diff.push('用料'); if (o.steps.join('\n') !== n.steps.join('\n')) diff.push('做法'); if ((o.note || '') !== n.note) diff.push('備註');
    if (diff.length) update.push({ d: n, diff }); else same++; });
  const rows = sheets['整併'], h = rows.findIndex(x => x.includes('重複的料理') && x.includes('併入')); if (h < 0) throw Object.assign(new Error('「整併」工作表缺少欄位：重複的料理、併入'), { friendly: true });
  const col = k => rows[h].indexOf(k), drop = [], inFile = new Set(r.names.map(norm));
  rows.slice(h + 1).filter(x => x[col('重複的料理')]).forEach(x => {
    const a = x[col('重複的料理')], b = x[col('併入')] || '', from = byName(a), to = byName(b) || add.find(d => norm(d.n) === norm(b));
    if (!from) return void notes.push(`「${a}」已經不在網站上，不用處理`); if (inFile.has(norm(a))) return void r.errors.push(`整併「${a}」：同時列在「料理」工作表，請先決定要不要保留`);
    if (!to) return void r.errors.push(`整併「${a}」：找不到要併入的「${b || '未填'}」`); if (to.id === from.id) return void r.errors.push(`整併「${a}」：不能併入自己`);
    if (drop.some(y => y.from === from.id)) return void r.errors.push(`整併「${a}」：重複列出`);
    drop.push({ from: from.id, to: to.id, a: from.n, b: to.n, ph: from.ph ? (dishes[to.id] || {}).ph ? 'keep' : 'move' : '', on: (x[col('執行')] || '是') === '是' }); });
  drop.forEach(x => { if (drop.some(y => y.from === x.to)) { r.errors.push(`整併「${x.a}」：要併入的「${x.b}」也列為重複`); x.bad = true; } });
  const gone = new Set(drop.map(x => x.from)), known = new Set(r.dishes.map(d => d.id));
  return { add, update, same, drop: drop.filter(x => !x.bad), ings: r.ings, errors: r.errors, notes, rest: Object.values(dishes).filter(d => !gone.has(d.id) && !known.has(d.id) && !inFile.has(norm(d.n))).map(d => d.n) };
}
/* 依勾選結果算出要寫入的內容；menus 是完整菜單，photos 是要移轉的照片 */
function planMerge(c, details, menus, photos, now) {
  const to = Object.fromEntries(c.drop.map(x => [x.from, x.to])), up = Object.fromEntries(c.update.map(d => [d.id, d])), add = c.add.map(d => ({ ...d })), got = {};
  const swap = list => { const out = []; list.forEach(([id, f]) => { const k = to[id] || id, e = out.find(x => x[0] === k); if (e) e[1] += f; else out.push([k, f]); }); return out; };
  Object.values(details).forEach(d => { if (!to[d.id] && (up[d.id] || d).sub.some(s => to[s[0]])) up[d.id] = { ...(up[d.id] || d) }; });
  c.drop.forEach(x => { if (x.ph !== 'move' || !photos[x.from] || got[x.to]) return; got[x.to] = photos[x.from]; const n = add.find(d => d.id === x.to); if (n) n.ph = now; else up[x.to] = { ...(up[x.to] || details[x.to]), ph: now }; });
  [...Object.values(up), ...add].forEach(d => { d.sub = swap(d.sub); });
  const M = menus.filter(m => m.meals.some(x => x.dishes.some(d => to[d.id]))).map(m => ({ ...m, meals: m.meals.map(x => { const seen = new Set(x.dishes.filter(d => !to[d.id]).map(d => d.id)); return { ...x, dishes: x.dishes.filter(d => { if (!to[d.id]) return true; if (seen.has(to[d.id])) return false; seen.add(to[d.id]); return true; }).map(d => to[d.id] ? { ...d, id: to[d.id] } : d) }; }) }));
  return { update: Object.values(up), dishes: add, ings: c.ings, drop: Object.keys(to), photos: got, menus: M };
}
g.VMLogic = { MEAL, MEAL_TAG, mealTag, addDays, dayGap, sortMeals, normMenu, nextMeal, repeats, baseOf, mealCfg, monthOf, parseMonths, checkImport, isMerge, checkMerge, planMerge, MENU_CFG, isBowl, planMenu, FORBID, norm, taipeiMonth, summary, allIngs, makesCycle, findIngs, search, needs, plan, tags, seasonal, inSeason, monthText, kg, jin };
})(typeof window === 'undefined' ? globalThis : window);
