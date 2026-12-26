/* 資料存取：Firebase 與示範模式共用同一組介面。
   讀取省量的做法：先讀 1 份版本文件，只有版本不同的資料包才重新下載，其餘用裝置上的快取。 */
(function () {
const L = VMLogic, PACK_MAX = 100, SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const cfg = window.VM_CONFIG || {}, isDemo = !cfg.apiKey, ns = isDemo ? 'demo' : cfg.projectId;

/* ---- 讀取次數估算（只計這台裝置） ---- */
const quotaDay = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Los_Angeles' }).format(new Date());
const lsGet = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
const lsSet = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} };
function countRead(n) {
  let c = {}; try { c = JSON.parse(lsGet('vm-reads-' + ns)) || {}; } catch (e) {}
  if (c.day !== quotaDay()) c = { day: quotaDay(), n: 0 };
  c.n += n; lsSet('vm-reads-' + ns, JSON.stringify(c)); return c.n;
}

/* ---- 裝置快取 IndexedDB；無法使用時退回記憶體 ---- */
const mem = {};
const dbp = new Promise(res => { try { const r = indexedDB.open('veggie-menu-' + ns, 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } });
const idb = (mode, fn) => dbp.then(db => db && new Promise(res => { try { const q = fn(db.transaction('kv', mode).objectStore('kv'));
  q.onsuccess = () => res(q.result); q.onerror = () => res(undefined); } catch (e) { res(undefined); } }));
const cache = {
  get: async k => k in mem ? mem[k] : (mem[k] = await idb('readonly', s => s.get(k))),
  set: (k, v) => { mem[k] = v; return idb('readwrite', s => s.put(v, k)); },
  del: k => { delete mem[k]; return idb('readwrite', s => s.delete(k)); }
};
const fail = m => Object.assign(new Error(m), { friendly: true });
const bump = (v, k) => ({ ...v, [k]: (v[k] || 0) + 1 });

/* 將一筆料理放進資料包；fetchPack 只會讀到需要的那一包 */
async function putDish(d, baseR, ver, packId, fetchPack) {
  if (!packId) {
    const ids = Object.keys(ver).filter(k => /^d\d+$/.test(k)).sort((a, b) => a.slice(1) - b.slice(1));
    const last = ids[ids.length - 1] || 'd0', items = ids.length ? await fetchPack(last) : {};
    if (Object.keys(items).length < PACK_MAX) { packId = last; items[d.id] = L.summary(d, 1); return { packId, items, r: 1 }; }
    packId = 'd' + (Number(last.slice(1)) + 1);
    return { packId, items: { [d.id]: L.summary(d, 1) }, r: 1 };
  }
  const items = await fetchPack(packId), cur = items[d.id];
  if (!cur || cur.r !== baseR) throw fail('這道料理剛被其他人修改過，請重新整理後再編輯');
  items[d.id] = L.summary(d, cur.r + 1);
  return { packId, items, r: cur.r + 1 };
}

/* 菜單摘要；完整內容點開才讀 */
function putMenu(m, baseR, items) {
  const cur = items[m.id]; if ((cur ? cur.r : 0) !== baseR) throw fail('這份菜單剛被其他人修改過，請重新整理後再編輯');
  L.sortMeals(m); const f = m.meals[0], days = [...new Set(m.meals.map(x => x.date))];
  items[m.id] = { id: m.id, t: m.title, d: f.date, e: days[days.length - 1], y: days.length, m: m.meals.length, ml: f.meal || '', mode: f.mode, n: f.n, k: m.meals.reduce((a, x) => a + x.dishes.length, 0), by: m.by || '', bn: m.bn || '', x: m.del || 0, r: baseR + 1 }; return items;
}

/* 批次匯入：把新料理補進最後一包，滿 100 道就開新的一包。用的是裝置上的資料，寫入前會再確認版本 */
function batchPacks(b) {
  const packs = {}, ids = Object.keys(S.ver).filter(k => /^d\d+$/.test(k)).map(k => +k.slice(1)); let no = ids.length ? Math.max(...ids) : 0;
  const load = k => packs[k] || (packs[k] = Object.fromEntries(Object.values(S.dishes).filter(d => S.packOf[d.id] === k).map(d => [d.id, d])));
  b.dishes.forEach(d => { if (Object.keys(load('d' + no)).length >= PACK_MAX) no++; load('d' + no)[d.id] = L.summary(d, 1); });
  if (b.ings.length) packs.ing = { ...S.ings, ...Object.fromEntries(b.ings.map(i => [i.id, i])) };
  return { packs, keys: Object.keys(packs) };
}

/* 整併：更新、移除、新增一次算好，再一起寫入 */
function mergePacks(b) {
  const packs = {}, load = k => packs[k] || (packs[k] = Object.fromEntries(Object.values(S.dishes).filter(d => S.packOf[d.id] === k).map(d => [d.id, d])));
  b.update.forEach(d => { load(S.packOf[d.id])[d.id] = L.summary(d, S.dishes[d.id].r + 1); });
  b.drop.forEach(id => { delete load(S.packOf[id])[id]; });
  let no = Math.max(0, ...Object.keys(S.ver).filter(k => /^d\d+$/.test(k)).map(k => +k.slice(1)));
  b.dishes.forEach(d => { if (Object.keys(load('d' + no)).length >= PACK_MAX) no++; load('d' + no)[d.id] = L.summary(d, 1); });
  if (b.ings.length) packs.ing = { ...S.ings, ...Object.fromEntries(b.ings.map(i => [i.id, i])) };
  if (b.menus.length) { packs.menus = { ...S.menus }; b.menus.forEach(m => putMenu(m, S.menus[m.id].r, packs.menus)); }
  return { packs, keys: Object.keys(packs) };
}

/* ================= 示範模式 ================= */
function demoBackend() {
  const KEY = 'vm-demo-data'; let db;
  const seed = () => { const s = VMSeed.build(), d0 = {}; Object.values(s.dishes).forEach(d => d0[d.id] = L.summary(d, 1));
    return { ver: { ing: 1, d0: 1 }, packs: { ing: s.ings, d0 }, dishes: s.dishes }; };
  try { db = JSON.parse(lsGet(KEY)); } catch (e) {} if (!db) db = seed();
  const save = () => lsSet(KEY, JSON.stringify(db)), copy = x => JSON.parse(JSON.stringify(x));
  db.menus = db.menus || {}; db.shop = db.shop || {};
  let cb; const user = () => { const r = lsGet('vm-demo-role'); return r ? { uid: 'demo-' + r, name: '示範' + ({ admin: '管理者', lead: '組長' }[r] || '使用者'), role: r } : null; };
  return {
    demo: true, init: async f => { cb = f; f(user()); },
    setDemoRole(r) { lsSet('vm-demo-role', r); cb(user()); },
    enterGuest() { this.setDemoRole('guest'); }, logout: async () => { lsSet('vm-demo-role', null); cb(null); },
    getVersion: async () => copy(db.ver), getPack: async k => copy(db.packs[k]), getDish: async id => copy(db.dishes[id] || null),
    async saveDish(d, packId, baseR, photo) { const p = await putDish(d, baseR, db.ver, packId, async k => copy(db.packs[k]));
      db.packs[p.packId] = p.items; db.dishes[d.id] = copy(d); db.ver = bump(db.ver, p.packId); save();
      if (photo) await cache.set('demo:' + d.id, photo); else if (photo === null) await cache.del('demo:' + d.id); },
    getPhoto: id => cache.get('demo:' + id),
    async deleteDish(id, packId) { delete db.packs[packId][id]; delete db.dishes[id]; db.ver = bump(db.ver, packId); save(); await cache.del('demo:' + id); },
    async saveIng(i, del) { if (del) delete db.packs.ing[i.id]; else db.packs.ing[i.id] = copy(i); db.ver = bump(db.ver, 'ing'); save(); },
    getMenu: async id => copy(db.menus[id] || null), getShop: async id => copy(db.shop[id] || {}),
    async saveMenu(m, baseR) { const o = putMenu(m, baseR, copy(db.packs.menus || {})); db.packs.menus = o; db.menus[m.id] = copy(m); db.ver = bump(db.ver, 'menus'); save(); },
    async deleteMenu(id) { delete db.packs.menus[id]; delete db.menus[id]; delete db.shop[id]; db.ver = bump(db.ver, 'menus'); save(); },
    async setShop(id, days) { const s = db.shop[id] = db.shop[id] || {}; s.days = s.days || {}; Object.entries(days).forEach(([d, x]) => { s.days[d] = { ...s.days[d], ...x }; }); save(); },
    async importSeed() { db = { ...seed(), menus: {}, shop: {} }; db.ver.ing = db.ver.d0 = db.ver.menus = Date.now(); db.packs.menus = {}; save(); },
    async importBatch(b) { const o = batchPacks(b); Object.assign(db.packs, copy(o.packs)); b.dishes.forEach(d => { db.dishes[d.id] = copy(d); }); o.keys.forEach(k => { db.ver = bump(db.ver, k); }); save(); },
    async mergeBatch(b) { const o = mergePacks(b); Object.assign(db.packs, copy(o.packs)); [...b.update, ...b.dishes].forEach(d => { db.dishes[d.id] = copy(d); }); b.menus.forEach(m => { db.menus[m.id] = copy(m); });
      for (const id of b.drop) { delete db.dishes[id]; await cache.del('demo:' + id); } for (const [id, p] of Object.entries(b.photos)) await cache.set('demo:' + id, p); o.keys.forEach(k => { db.ver = bump(db.ver, k); }); save(); },
    listUsers: async () => [], setRole: async () => {}
  };
}

/* ================= Firebase ================= */
function fireBackend() {
  let auth, db, A, F, pendingName = '', cb;
  const ref = (...p) => F.doc(db, ...p);
  const read = async (r, cost = 1) => { countRead(cost); const s = await F.getDoc(r); return s.exists() ? s.data() : null; };
  const packData = async (t, k) => { countRead(1); const s = await t.get(ref('packs', k)); return s.exists() ? JSON.parse(s.data().json) : {}; };
  const version = async t => { countRead(2); const s = await t.get(ref('meta', 'version')); if (!s.exists()) throw fail('請管理者先到「管理」匯入首批資料'); return s.data(); };
  const packDoc = o => { const json = JSON.stringify(o); if (new Blob([json]).size > 900000) throw fail('資料包已接近上限，請聯絡系統維護者'); return { json }; };
  async function profile(u) {
    if (u.isAnonymous) return { uid: u.uid, name: '訪客', role: 'guest' };
    const k = 'vm-prof-' + u.uid;
    try {
      let p = await read(ref('users', u.uid));
      if (!p) { p = { name: (pendingName || u.email.split('@')[0]).slice(0, 30), email: u.email, role: 'pending', createdAt: Date.now() }; await F.setDoc(ref('users', u.uid), p); }
      lsSet(k, JSON.stringify(p)); return { uid: u.uid, ...p };
    } catch (e) { // 額度用完或斷線時沿用上次的身分；真正的權限仍由資料庫規則把關
      const old = lsGet(k); if (old) return { uid: u.uid, ...JSON.parse(old) }; throw e;
    }
  }
  return {
    demo: false,
    async init(f) {
      cb = f;
      const [app, a, fs] = await Promise.all(['firebase-app.js', 'firebase-auth.js', 'firebase-firestore-lite.js'].map(x => import(SDK + x)));
      A = a; F = fs; const inst = app.initializeApp(cfg); auth = A.getAuth(inst); db = F.getFirestore(inst);
      A.onAuthStateChanged(auth, async u => { try { f(u ? await profile(u) : null); } catch (e) { f(null, e); } });
    },
    enterGuest: () => A.signInAnonymously(auth),
    login: (e, p) => A.signInWithEmailAndPassword(auth, e, p),
    register: (n, e, p) => { pendingName = n; return A.createUserWithEmailAndPassword(auth, e, p); },
    resetPw: e => A.sendPasswordResetEmail(auth, e),
    logout: () => A.signOut(auth),
    getVersion: () => read(ref('meta', 'version')),
    getPack: async k => { const d = await read(ref('packs', k)); return d ? JSON.parse(d.json) : {}; },
    getDish: async id => { const d = await read(ref('dishes', id)); return d ? JSON.parse(d.json) : null; },
    getPhoto: async id => { const d = await read(ref('photos', id)); return d ? d.data : null; },
    // photo：字串＝換新照片，null＝移除，undefined＝不變
    saveDish: (d, packId, baseR, photo) => F.runTransaction(db, async t => {
      const v = await version(t), p = await putDish(d, baseR, v, packId, k => packData(t, k));
      t.set(ref('dishes', d.id), { json: JSON.stringify(d) }); t.set(ref('packs', p.packId), packDoc(p.items));
      if (photo) t.set(ref('photos', d.id), { data: photo }); else if (photo === null) t.delete(ref('photos', d.id));
      t.update(ref('meta', 'version'), { [p.packId]: (v[p.packId] || 0) + 1 }); }),
    deleteDish: (id, packId) => F.runTransaction(db, async t => {
      const v = await version(t), items = await packData(t, packId); delete items[id];
      t.delete(ref('dishes', id)); t.delete(ref('photos', id)); t.set(ref('packs', packId), packDoc(items)); t.update(ref('meta', 'version'), { [packId]: v[packId] + 1 }); }),
    saveIng: (i, del) => F.runTransaction(db, async t => {
      const v = await version(t), items = await packData(t, 'ing'); if (del) delete items[i.id]; else items[i.id] = i;
      t.set(ref('packs', 'ing'), packDoc(items)); t.update(ref('meta', 'version'), { ing: v.ing + 1 }); }),
    getMenu: async id => { const d = await read(ref('menus', id)); return d ? JSON.parse(d.json) : null; },
    getShop: async id => (await read(ref('shop', id), 2)) || {},
    saveMenu: (m, baseR) => F.runTransaction(db, async t => {
      const v = await version(t), items = putMenu(m, baseR, v.menus ? await packData(t, 'menus') : {});
      t.set(ref('menus', m.id), { json: JSON.stringify(m), by: m.by || '' }); t.set(ref('packs', 'menus'), packDoc(items)); t.update(ref('meta', 'version'), { menus: (v.menus || 0) + 1 }); }),
    deleteMenu: id => F.runTransaction(db, async t => {
      const v = await version(t), items = await packData(t, 'menus'); delete items[id];
      t.delete(ref('menus', id)); t.delete(ref('shop', id)); t.set(ref('packs', 'menus'), packDoc(items)); t.update(ref('meta', 'version'), { menus: v.menus + 1 }); }),
    // 只合併有改的欄位，多人同時勾選不會互相覆蓋
    setShop: (id, days) => { countRead(1); return F.setDoc(ref('shop', id), { days }, { merge: true }); },
    async importSeed() {
      if (await read(ref('meta', 'version'))) throw fail('資料庫已經有資料，為避免覆蓋，沒有匯入');
      const s = VMSeed.build(), d0 = {}, b = F.writeBatch(db);
      Object.values(s.dishes).forEach(d => { d0[d.id] = L.summary(d, 1); b.set(ref('dishes', d.id), { json: JSON.stringify(d) }); });
      b.set(ref('packs', 'ing'), packDoc(s.ings)); b.set(ref('packs', 'd0'), packDoc(d0));
      b.set(ref('meta', 'version'), { ing: 1, d0: 1 }); await b.commit();
    },
    importBatch: b => F.runTransaction(db, async t => {
      const v = await version(t), changed = Object.keys({ ...v, ...S.ver }).some(k => k !== 'menus' && v[k] !== S.ver[k]);
      if (changed) throw fail('資料剛被其他人更新過，沒有匯入。請重新選擇檔案再試一次');
      const o = batchPacks(b);
      b.dishes.forEach(d => t.set(ref('dishes', d.id), { json: JSON.stringify(d) }));
      Object.entries(o.packs).forEach(([k, x]) => t.set(ref('packs', k), packDoc(x)));
      t.update(ref('meta', 'version'), Object.fromEntries(o.keys.map(k => [k, (v[k] || 0) + 1]))); }),
    mergeBatch: b => F.runTransaction(db, async t => {
      const v = await version(t); if (Object.keys({ ...v, ...S.ver }).some(k => k !== 'cost' && v[k] !== S.ver[k])) throw fail('資料剛被其他人更新過，沒有寫入。請重新選擇檔案再試一次');
      const o = mergePacks(b);
      [...b.update, ...b.dishes].forEach(d => t.set(ref('dishes', d.id), { json: JSON.stringify(d) }));
      b.drop.forEach(id => { t.delete(ref('dishes', id)); t.delete(ref('photos', id)); });
      Object.entries(b.photos).forEach(([id, data]) => t.set(ref('photos', id), { data }));
      b.menus.forEach(m => t.set(ref('menus', m.id), { json: JSON.stringify(m), by: m.by || '' }));
      Object.entries(o.packs).forEach(([k, x]) => t.set(ref('packs', k), packDoc(x)));
      t.update(ref('meta', 'version'), Object.fromEntries(o.keys.map(k => [k, (v[k] || 0) + 1]))); }),
    async listUsers() { const s = await F.getDocs(F.query(F.collection(db, 'users'), F.limit(100))); countRead(s.size + 1); return s.docs.map(d => ({ uid: d.id, ...d.data() })); },
    setRole: (uid, role) => { countRead(1); return F.updateDoc(ref('users', uid), { role }); }
  };
}

const be = isDemo ? demoBackend() : fireBackend();
const S = {
  be, demo: isDemo, user: null, ings: {}, dishes: {}, menus: {}, ver: null, stale: false, empty: false, lastCheck: 0, packOf: {},
  can: { cook: () => ['admin', 'lead'].includes(S.user.role), own: m => S.user.role === 'admin' || (S.can.cook() && !!m.by && m.by === S.user.uid), admin: () => S.user.role === 'admin' },
  reads: () => countRead(0),
  /* 檢查版本，只下載有變動的資料包 */
  async sync() {
    let ver, old = await cache.get('ver');
    try { ver = await be.getVersion(); S.stale = false; S.empty = !ver; }
    catch (e) { if (!old) throw e; ver = old; S.stale = true; }
    S.lastCheck = Date.now();
    if (!ver) { S.ings = {}; S.dishes = {}; S.menus = {}; S.ver = null; return; }
    const need = Object.keys(ver).filter(k => k !== 'cost'), packs = {};
    await Promise.all(need.map(async k => {
      const c = await cache.get('p:' + k);
      if (c && (c.v === ver[k] || S.stale)) { packs[k] = c.data; return; }
      try { packs[k] = await be.getPack(k); await cache.set('p:' + k, { v: ver[k], data: packs[k] }); }
      catch (e) { if (!c) throw e; packs[k] = c.data; S.stale = true; }
    }));
    S.ings = packs.ing || {}; S.menus = packs.menus || {}; S.dishes = {}; S.packOf = {};
    need.filter(k => /^d\d+$/.test(k)).forEach(k => Object.values(packs[k]).forEach(d => { S.dishes[d.id] = d; S.packOf[d.id] = k; }));
    await cache.del('cost'); // 清掉舊版留在裝置上的價格
    S.ver = ver; await cache.set('ver', ver);
  },
  /* 完整做法，含內含料理；版本相同就不讀資料庫 */
  async details(id, out = {}) {
    if (out[id] || !S.dishes[id]) return out;
    const r = S.dishes[id].r, c = await cache.get('d:' + id); let d = c && c.r === r ? c.data : null;
    if (!d) {
      try { d = await be.getDish(id); if (d) await cache.set('d:' + id, { r, data: d }); }
      catch (e) { if (!c) throw e; d = c.data; S.stale = true; }
    }
    if (!d) throw fail('找不到這道料理');
    out[id] = d; for (const [s] of d.sub) await S.details(s, out);
    return out;
  },
  /* 照片只在點進料理時讀取；同一版本之後都用裝置上的快取 */
  async photo(id) {
    const v = S.dishes[id] && S.dishes[id].ph; if (!v) return null;
    const c = await cache.get('ph:' + id); if (c && c.v === v) return c.data;
    const data = await be.getPhoto(id); if (data) await cache.set('ph:' + id, { v, data }); return data;
  },
  menu: async id => L.normMenu(await S.rawMenu(id)),
  async rawMenu(id) {
    if (!S.menus[id]) throw fail('找不到這份菜單');
    const r = S.menus[id].r, c = await cache.get('m:' + id); if (c && c.r === r) return JSON.parse(JSON.stringify(c.data));
    try { const m = await be.getMenu(id); if (!m) throw fail('找不到這份菜單'); await cache.set('m:' + id, { r, data: m }); return JSON.parse(JSON.stringify(m)); }
    catch (e) { if (!c) throw e; S.stale = true; return JSON.parse(JSON.stringify(c.data)); }
  }
};
window.VMStore = S;
})();
