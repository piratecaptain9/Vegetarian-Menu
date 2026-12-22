/* 讀取 .xlsx（Excel、Google 試算表、LibreOffice 匯出的檔案），不需要外部套件。
   回傳 { 工作表名稱: [[儲存格文字, ...], ...] } */
(function () {
const fail = m => Object.assign(new Error(m), { friendly: true });
const MAX = 30e6;
async function unzip(buf) {
  const v = new DataView(buf), out = {}; let e = buf.byteLength - 22, total = 0;
  while (e >= 0 && e > buf.byteLength - 65600 && v.getUint32(e, true) !== 0x06054b50) e--;
  if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw fail('這不是有效的 Excel（.xlsx）檔案');
  let p = v.getUint32(e + 16, true); const n = v.getUint16(e + 10, true), td = new TextDecoder();
  for (let i = 0; i < n; i++) {
    if (v.getUint32(p, true) !== 0x02014b50) throw fail('Excel 檔案已損壞，請重新另存一次');
    const method = v.getUint16(p + 10, true), size = v.getUint32(p + 20, true), nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true), at = v.getUint32(p + 42, true);
    const name = td.decode(new Uint8Array(buf, p + 46, nl)).replace(/^\//, ''); p += 46 + nl + xl + cl;
    if (!/\.(xml|rels)$/.test(name)) continue;
    const s = at + 30 + v.getUint16(at + 26, true) + v.getUint16(at + 28, true), raw = new Uint8Array(buf, s, size);
    if (method !== 0 && method !== 8) throw fail('不支援這個 Excel 檔案的壓縮方式，請重新另存一次');
    const rd = (method ? new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw')) : new Blob([raw]).stream()).getReader(), dec = new TextDecoder(); let text = '';
    for (;;) { const { done, value } = await rd.read(); if (done) break; total += value.length; if (total > MAX) { rd.cancel(); throw fail('Excel 內容太大，請分成幾個檔案'); } text += dec.decode(value, { stream: true }); }
    out[name] = text + dec.decode();
  }
  return out;
}
const xml = s => { const d = new DOMParser().parseFromString(s, 'application/xml'); if (d.getElementsByTagName('parsererror').length) throw fail('Excel 檔案內容無法讀取，請重新另存一次'); return d; };
const tags = (n, t) => [...n.getElementsByTagNameNS('*', t)];
const textOf = n => tags(n, 't').filter(t => t.parentNode.localName !== 'rPh').map(t => t.textContent).join('');
const colNo = r => { let n = 0; for (const c of r.replace(/\d/g, '')) n = n * 26 + c.charCodeAt(0) - 64; return n - 1; };
window.VMXlsx = async file => {
  if (!/\.xlsx$/i.test(file.name)) throw fail('請選擇副檔名是 .xlsx 的 Excel 檔案');
  if (file.size > 5e6) throw fail('檔案超過 5 MB，請分成幾個檔案');
  if (typeof DecompressionStream === 'undefined') throw fail('這個瀏覽器版本太舊，請更新後再試，或改用電腦版 Chrome');
  const z = await unzip(await file.arrayBuffer()); if (!z['xl/workbook.xml']) throw fail('這不是有效的 Excel（.xlsx）檔案');
  const shared = z['xl/sharedStrings.xml'] ? tags(xml(z['xl/sharedStrings.xml']), 'si').map(textOf) : [], rel = {}, out = {};
  tags(xml(z['xl/_rels/workbook.xml.rels'] || '<r/>'), 'Relationship').forEach(r => { const t = r.getAttribute('Target'); rel[r.getAttribute('Id')] = t[0] === '/' ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); });
  tags(xml(z['xl/workbook.xml']), 'sheet').forEach(s => {
    const id = [...s.attributes].find(a => a.localName === 'id' && a.name !== 'id'), src = z[rel[id && id.value]]; if (!src) return;
    out[s.getAttribute('name').trim()] = tags(xml(src), 'row').map(r => { const row = []; let next = 0;
      tags(r, 'c').forEach(c => { const at = c.getAttribute('r'), k = at ? colNo(at) : next, t = c.getAttribute('t'), val = tags(c, 'v')[0]; next = k + 1; if (k > 60) return;
        row[k] = (t === 'inlineStr' ? textOf(c) : !val ? '' : t === 's' ? shared[+val.textContent] || '' : t === 'e' ? '' : val.textContent).replace(/\r\n?/g, '\n').trim(); });
      return Array.from(row, x => x || ''); });
  });
  return out;
};
})();
