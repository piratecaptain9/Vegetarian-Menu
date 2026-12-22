/* 純計算：搜尋、用量、成本、檢查。不碰畫面也不碰資料庫。 */
(function (g) {
const FORBID = /蔥|蒜|韭|蕗蕎|蕎頭|薤|興渠|阿魏/;
const norm = s => String(s || '').trim().toLowerCase().replace(/台/g, '臺').replace(/蕃/g, '番');
const taipeiMonth = () => Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Taipei', month: 'numeric' }).format(new Date()));

/* 料理摘要：列表與搜尋只需要這些，完整做法點開才讀 */
const summary = (d, r) => ({ id: d.id, n: d.n, c: d.c, mode: d.mode, st: d.st, i: d.ing.map(x => x[0]), s: d.sub.map(x => x[0]), ph: d.ph || 0, r });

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
function plan(need, ings, prices) {
  let total = 0; const missing = [];
  const rows = Object.entries(need).map(([id, net]) => {
    const i = ings[id], buy = net / ((i ? i.y : 100) / 100), pr = prices && prices[id];
    const cost = pr && pr.p > 0 ? buy / 1000 * pr.p : null;
    if (cost === null) missing.push(i ? i.n : id); else total += cost;
    return { id, name: i ? i.n : '（已刪除的食材）', net, buy, cost };
  }).sort((a, b) => b.buy - a.buy);
  return { rows, total, missing };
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
/* ---------- 菜單用量 ---------- */
const MENU_CFG = { base: 500, step: 2, max: 20, buffer: 10, soup: 250, shares: { 時蔬: 30, 手路菜: 25, 主食: 25, 炸物: 10, 涼菜: 10 } };
/* 一份 3 公斤以上的主食視為湯麵或粥，以碗計算（一份 = 10 碗） */
const isBowl = d => d.c === '主食' && d.w >= 3000;
function planMenu(M, details) {
  const cfg = { ...MENU_CFG, ...(M.cfg || {}) }, n = Math.max(1, M.n || 1), warns = [], rows = M.dishes.map(x => ({ ...x, d: details[x.id] }));
  const live = rows.filter(r => r.d), buf = 1 + cfg.buffer / 100; let perPerson = 0;
  if (M.mode === 'T') live.forEach(r => { r.w = r.lock || r.d.w * (n + (M.spare || 0)); });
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
  if (live.some(r => isBowl(r.d)) && live.some(r => r.d.c === '湯品')) warns.push('已經有湯麵或粥，又另外選了湯品，湯類可能偏多。');
  const off = live.filter(r => !r.d.mode.includes(M.mode)); if (off.length) warns.push(`${off.map(r => r.d.n).join('、')}沒有標示適合${M.mode === 'T' ? '桌菜' : '自助式'}。`);
  const blank = live.filter(r => !Object.keys(needs(r.id, 1, details)).length); if (blank.length) warns.push(`${blank.map(r => r.d.n).join('、')}還沒有用料，採購量和成本不會計入。`);
  const draft = live.filter(r => r.d.st !== 'ok'); if (draft.length) warns.push(`有 ${draft.length} 道料理還是草稿，正式辦桌前請先試做。`);
  if (rows.length > live.length) warns.push('有料理已被刪除，請編輯菜單後移除。');
  const need = {}; live.forEach(r => needs(r.id, r.f, details, need));
  return { rows, warns, need, perPerson };
}
g.VMLogic = { MENU_CFG, isBowl, planMenu, FORBID, norm, taipeiMonth, summary, allIngs, makesCycle, findIngs, search, needs, plan, tags, seasonal, inSeason, monthText, kg, jin };
})(typeof window === 'undefined' ? globalThis : window);
