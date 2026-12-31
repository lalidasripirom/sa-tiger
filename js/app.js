(async function () {
  'use strict';
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const esc = SASticker.esc, DB = SAStore, C = SA_CONFIG;
  const baht = n => '฿' + Number(n).toLocaleString('th-TH', { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
  const num = n => Number(n).toLocaleString('th-TH');
  const day = d => new Date(d).toLocaleDateString('th-TH', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2600); };
  const press = b => b ? 'aria-pressed="true"' : 'aria-pressed="false"';

  let st;
  try { st = await DB.loadStore(); }
  catch (e) { $('#grid').innerHTML = `<div class="empty"><p class="err">โหลดข้อมูลร้านไม่สำเร็จ</p><button class="btn" onclick="location.reload()">ลองใหม่</button></div>`; return; }

  const designs = SAPrice.visibleDesigns(st), byCode = c => designs.find(d => d.code === c);
  const cols = st.collections.filter(c => c.on && designs.some(d => d.col === c.id));
  const size = id => st.sizes.find(s => s.id === id), sizesOf = d => st.sizes.filter(s => s.on && d.sizes.includes(s.id) && (s.shape !== 'rect' || d.rect));
  const SHAPES = [['round', 'ทรงกลม', 'เส้นผ่านศูนย์กลาง'], ['heart', 'หัวใจ', 'วัดส่วนที่กว้างที่สุด'], ['oval', 'วงรี', 'กว้าง × สูง'], ['square', 'สี่เหลี่ยม', 'กว้าง × สูง'], ['rect', 'แบบยาว', 'สำหรับปิดกล่อง สูง × ยาว']];
  const sizeText = s => s.shape === 'oval' ? `${s.w / 10} × ${s.h / 10} ซม.` : ['square', 'rect'].includes(s.shape) ? `${s.h / 10} × ${s.w / 10} ซม.` : `${s.w / 10} ซม.`;
  const qtys = st.quantities.filter(q => q.on), scene = d => (st.collections.find(c => c.id === d.col) || {}).scene;
  const live = DB.remote && st.status.pricesConfirmed, payReady = DB.remote && !!C.omisePublicKey;
  const testPay = !/^pkey_(?!test_)/.test(C.omisePublicKey);
  const minPrice = d => Math.min(...sizesOf(d).flatMap(s => qtys.map(q => SAPrice.packPrice(st, d, s.id, q.n))).filter(p => p != null));
  const defSize = d => (sizesOf(d).find(s => s.id === 'r5') || sizesOf(d)[0]).id;
  const viaLine = st.status.checkout !== 'web' && /^https:\/\//.test(st.business.line);
  const firstQty = qtys[0] && qtys[0].n;

  if (!live || testPay) { $('#demo').hidden = false; $('#demo').textContent = !DB.remote ? 'โหมดสาธิต: ราคาเป็นตัวอย่าง และยังไม่มีการรับชำระเงินจริง' : 'โหมดทดสอบ: ยังไม่มีการรับชำระเงินจริง' + (st.status.pricesConfirmed ? '' : ' ราคาเป็นตัวอย่าง'); }
  $('#priceNote').textContent = st.status.pricesConfirmed ? 'ราคาเป็นเงินบาทต่อหนึ่งแพ็ก' : 'ราคาเป็นเงินบาท เป็นราคาตัวอย่างระหว่างพัฒนา';

  /* ---------- dialogs ---------- */
  const dlg = $('#dlg'), cartDlg = $('#cart');
  const open = (html, cls = '') => { dlg.className = cls; $('#dlgBody').innerHTML = html; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
  let poll;
  dlg.addEventListener('close', () => { clearInterval(poll); if (/^#(track|reorder)/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search); });
  [dlg, cartDlg].forEach(d => d.addEventListener('click', e => { if (e.target === d || e.target.closest('[data-close]')) d.close(); }));

  /* ---------- hero button ---------- */
  $('#ctaS').innerHTML = ['PL-02', 'PL-03'].map(c => byCode(c)).concat(designs).filter(Boolean).slice(0, 2).map(x => `<i>${SASticker.render(x, { store: st }).svg}</i>`).join('');
  $('#ctaN').textContent = `${designs.length} ลาย เริ่มต้น ${num(firstQty)} ดวง`;

  /* ---------- collections + gallery ---------- */
  let filter = 'all', fav = new Set(DB.get(DB.K.fav, []));
  function pic(d, sc) { return d.photos[0] ? `<img class="photo" src="${esc(d.photos[0])}" alt="${esc(d.name)}" loading="lazy">` : SASticker.mock(d, { size: { shape: 'round', w: 50, h: 50 }, store: st, scene: sc || scene(d) }); }
  const TILE = [['round', 'ทรงกลม'], ['heart', 'หัวใจ'], ['oval', 'วงรี'], ['square', 'สี่เหลี่ยมจัตุรัส']];
  const tiles = (d, out) => TILE.map(([sh, t]) => { const a = sizesOf(d).filter(s => s.shape === sh), s = a.find(s => s.w === 50) || a[0]; return s ? `<div class="tl"><button class="tile" data-choose="${esc(d.code)}" data-isize="${esc(s.id)}" aria-label="${esc(d.name)} ${t}">${SASticker.render(d, { size: s, store: st }).svg}<span>${t}</span></button><button class="btn" data-add="${esc(d.code)}" data-isize="${esc(s.id)}" aria-label="${out ? 'สินค้าหมด' : 'เพิ่มลงตะกร้า'} ${esc(d.name)} ${t}" ${out || SAPrice.packPrice(st, d, s.id, firstQty) == null ? 'disabled' : ''}>${out ? 'สินค้าหมด' : 'เพิ่มลงตะกร้า'}</button></div>` : ''; }).join('');
  function drawGrid() {
    $('#filters').innerHTML = [['all', 'ทั้งหมด'], ...cols.filter(c => c.chip !== false).map(c => [c.id, c.name]), ['fav', `ที่ชอบ (${[...fav].filter(byCode).length})`]].map(([id, t]) => `<button data-filter="${esc(id)}" ${press(id === filter)}>${esc(t)}</button>`).join('');
    const list = designs.filter(d => filter === 'all' || (filter === 'fav' ? fav.has(d.code) : d.col === filter));
    $('#grid').innerHTML = list.map(d => {
      const p = minPrice(d), ss = sizesOf(d), o = ss.filter(s => s.shape !== 'rect').sort((a, b) => a.w - b.w), shapes = [['round', 'กลม'], ['heart', 'หัวใจ'], ['oval', 'วงรี'], ['square', 'สี่เหลี่ยม']].filter(x => o.some(s => s.shape === x[0])).map(x => x[1]), q = ss.filter(s => s.shape === 'rect'), out = d.stock != null && d.stock !== '' && d.stock < firstQty;
      return `<article class="card">${d.photos[0] ? `<button class="pic" data-choose="${esc(d.code)}" aria-label="เลือกลาย ${esc(d.name)}">${pic(d)}</button>` : ''}<div class="tiles">${tiles(d, out)}</div>
      <div class="ct"><div><h3>${esc(d.name)}</h3><p class="code">${esc(d.code)}</p></div><button class="ib fav" data-fav="${esc(d.code)}" ${press(fav.has(d.code))} aria-label="บันทึก ${esc(d.name)} เป็นที่ชอบ"><svg viewBox="0 0 24 24"><path d="M12 20S4 15 4 9a4.3 4.3 0 0 1 8-2 4.3 4.3 0 0 1 8 2c0 6-8 11-8 11Z"/></svg></button></div>
      <p class="fine">${shapes.join(' ')}${o.length ? ` ${o[0].w / 10}–${o.at(-1).w / 10} ซม.` : ''}${q.length ? `${o.length ? ' และ' : ''}แบบยาว ${q.length} ขนาด` : ''}</p>
      <p class="pr">${isFinite(p) ? `เริ่ม <b>${baht(p)}</b>` : 'ยังไม่ตั้งราคา'}</p></article>`;
    }).join('') || `<div class="empty"><p>${filter === 'fav' ? 'ยังไม่มีลายที่บันทึกไว้ แตะรูปหัวใจบนลายที่ชอบได้เลย' : 'ยังไม่มีลายในคอลเลกชันนี้'}</p><button class="btn line" data-filter="all">ดูลายทั้งหมด</button></div>`;
  }

  function addReady(d, sz) { addItem({ code: d.code, size: sz || defSize(d), qty: firstQty, custom: null }); openCart(); }
  /* กดเพิ่มลงตะกร้า: ถามก่อนว่าจะเอาแบบเดิมหรือใส่ชื่อร้าน */
  function choose(d, sz) {
    if (!d.custom) return addReady(d, sz);
    const s = size(sz || defSize(d)), it = { code: d.code, size: s.id, qty: firstQty }, a = SAPrice.line(st, { ...it, custom: null }), b = SAPrice.line(st, { ...it, custom: { name: 'x' } });
    const card = (attr, c, t, sub, p) => `<button class="pk" ${attr}>${SASticker.render(d, { size: s, store: st, custom: c }).svg}<span><b>${t}</b><small>${sub}</small>${p.error ? '' : `<small>${esc(s.label)} ${num(firstQty)} ดวง <strong>${baht(p.total)}</strong></small>`}</span></button>`;
    open(`<h2>อยากได้แบบไหน?</h2><div class="pks">
      ${card(`data-addnow="${esc(d.code)}" data-isize="${esc(s.id)}"`, null, 'สั่งซื้อข้อความตามแบบนี้เลย', 'เพิ่มลงตะกร้าทันที', a)}
      ${card(`data-select="${esc(d.code)}" data-isize="${esc(s.id)}"`, { name: S.name.trim() || 'ชื่อร้านของคุณ', font: S.font }, 'Custom ชื่อร้านฉัน', 'ใส่ชื่อร้าน เลือกสีและตัวอักษรเอง', b)}</div>
      <p class="fine pk-n">เปลี่ยนรูปทรง ขนาด และจำนวนได้ภายหลังทั้งสองแบบ</p>`, 'mini');
  }

  /* ---------- customizer ---------- */
  const S = { code: (byCode('PL-01') || designs[0] || {}).code, mode: 'custom', size: 'r5', qty: firstQty, name: '', ig: '', msg: '', font: 'sans', color: '', approved: false, view: 'kraft', edit: null };
  // ยังไม่ได้เลือกสี: ใช้สีในรายการที่ใกล้กับสีของลายที่สุด
  const rgb = h => [1, 3, 5].map(i => parseInt(String(h).slice(i, i + 2), 16) || 0), far = (a, b) => rgb(a).reduce((t, v, i) => t + (v - rgb(b)[i]) ** 2, 0);
  const curColor = () => {
    const on = st.palettes.filter(p => p.on), d = byCode(S.code), b = d.rect && size(S.size)?.shape === 'rect' ? d.rect : d;
    return (on.find(p => p.id === S.color) || on.slice().sort((x, y) => far(x.bg, b.bg) - far(y.bg, b.bg))[0] || { id: '' }).id;
  };
  const colName = () => st.palettes.find(p => p.id === curColor())?.name || '';
  const custom = ghost => S.mode === 'custom' ? { name: S.name.trim() || (ghost ? 'ชื่อร้านของคุณ' : ''), ig: S.ig.trim().replace(/^@/, ''), msg: S.msg.trim(), font: S.font, color: curColor() } : null;
  const item = () => ({ code: S.code, size: S.size, qty: S.qty, custom: custom() });
  const radio = (n, v, cur, html, dis, style) => `<label class="opt"><input type="radio" name="${n}" value="${esc(v)}" ${String(v) === String(cur) ? 'checked' : ''} ${dis ? 'disabled' : ''}><span ${style ? `style="${style}"` : ''}>${html}</span></label>`;

  const ICON = { round: '<circle cx="12" cy="12" r="9"/>', oval: '<ellipse cx="12" cy="12" rx="10" ry="7"/>', square: '<rect x="3.5" y="3.5" width="17" height="17" rx="2"/>', heart: '<path d="M12 20.5C6 16 3 12.500 3 8.800A4.800 4.800 0 0 1 12 6.500 4.800 4.800 0 0 1 21 8.800C21 12.500 18 16 12 20.500Z"/>', rect: '<rect x="1.500" y="7.500" width="21" height="9" rx="1"/>' };
  for (const k in ICON) ICON[k] = `<svg viewBox="0 0 24 24">${ICON[k]}</svg>`;
  function drawForm() {
    const d = byCode(S.code), l = st.limits, ss = sizesOf(d), sh = size(S.size).shape;
    $('#czForm').innerHTML = `
    <div><p class="ser" lang="en">${esc(d.name)}</p><p class="fine">${esc(d.code)}</p></div>
    <fieldset><legend>รูปทรง</legend><div class="shp">${SHAPES.filter(x => ss.some(s => s.shape === x[0])).map(x => radio('shape', x[0], sh, `<i class="ic-${x[0]}" aria-hidden="true">${ICON[x[0]]}</i>${x[1]}`)).join('')}</div></fieldset>
    <fieldset><legend>ขนาด <span class="cn">${SHAPES.find(x => x[0] === sh)[2]}</span></legend><div class="szs">${ss.filter(s => s.shape === sh).map(s => radio('size', s.id, S.size, sizeText(s))).join('')}</div></fieldset>
    ${S.mode === 'custom' ? `<div class="stack">
      <label class="fld"><span>ชื่อร้าน</span><input id="cName" name="name" maxlength="${l.nameMax}" value="${esc(S.name)}" placeholder="เช่น มะลิ สตูดิโอ" autocomplete="organization"></label>
      <label class="fld"><span>Instagram <em>ไม่บังคับ</em></span><input id="cIg" name="ig" maxlength="${l.igMax + 1}" value="${esc(S.ig)}" placeholder="yourshop" autocapitalize="none" spellcheck="false"></label>
      <label class="fld"><span>ข้อความขอบคุณสั้น ๆ <em>ไม่บังคับ</em></span><input id="cMsg" name="msg" maxlength="${l.messageMax}" value="${esc(S.msg)}"></label>
      <div class="msgs">${st.messages.map(m => `<button type="button" data-msg="${esc(m)}">${esc(m)}</button>`).join('')}</div>
      <fieldset><legend>ตัวอักษรชื่อร้าน</legend><div class="szs">${radio('font', 'sans', S.font, 'เรียบ')}${radio('font', 'serif', S.font, 'เซริฟ')}${radio('font', 'bold', S.font, 'หนา')}</div></fieldset>
      <fieldset><legend>สี <span class="cn" id="colN">${esc(colName())}</span></legend>${[['soft', 'อ่อนละมุน'], ['bright', 'สดใส'], ['deep', 'เข้ม']].map(([t, th]) => { const a = st.palettes.filter(p => p.on && (p.tone || 'bright') === t); return a.length ? `<p class="lb tone">${th}</p><div class="sw">${a.map(p => radio('color', p.id, curColor(), `<i class="vh">${esc(p.name)}</i>`, false, `--c:${esc(p.bg)}`)).join('')}</div>` : ''; }).join('')}</fieldset></div>` : ''}
    <fieldset><legend>จำนวน</legend><div class="qts" id="qts"></div></fieldset>
    <div id="czOut" class="stack" aria-live="polite"></div>
    <p class="fine">วัสดุ: ${esc(st.material.name)}</p>`;
  }
  function drawQty() {
    $('#qts').innerHTML = qtys.map(q => { const r = SAPrice.line(st, { code: S.code, size: S.size, qty: q.n }); return radio('qty', q.n, S.qty, `<span style="all:unset"><b>${num(q.n)} ดวง</b><small style="display:block" lang="en">${esc(q.name)}</small></span><span style="all:unset;text-align:right"><b>${r.error ? '—' : baht(r.pack)}</b><small style="display:block">${r.error ? esc(r.error) : baht(+r.unit.toFixed(2)) + '/ดวง' + (r.savedPct ? ` ลด ${r.savedPct}%` : '')}</small></span>`, !!r.error); }).join('');
  }
  function problems() {
    if (S.mode !== 'custom') return [];
    const r = SASticker.render(byCode(S.code), { size: size(S.size), custom: custom(true), store: st }).issues.slice();
    if (S.ig && !/^@?[A-Za-z0-9._]+$/.test(S.ig.trim())) r.push({ level: 'error', msg: 'ชื่อ Instagram ใช้ได้เฉพาะ a–z ตัวเลข จุด และขีดล่าง' });
    return r;
  }
  let lastQ;
  function drawOut() {
    const it = item(), q = SAPrice.quote(st, null, [it]), l = q.lines[0], iss = problems(), noName = S.mode === 'custom' && !S.name.trim(), bad = iss.some(i => i.level === 'error');
    // ถ้ายังไม่กรอกชื่อ ให้แสดงราคารวมค่าใส่ชื่อไว้ก่อน
    const show = noName ? SAPrice.quote(st, null, [{ ...it, custom: { ...it.custom, name: 'x' } }]) : q, sl = show.lines[0];
    lastQ = show;
    $('#czOut').innerHTML = iss.map(i => `<p class="warn ${i.level}">${esc(i.msg)}</p>`).join('') +
      (sl.error ? `<p class="warn error">${esc(sl.error)}</p>` : `<table class="sum"><tr><td>${num(S.qty)} ดวง</td><td>${baht(sl.pack)}</td></tr>${sl.saved ? `<tr><td>ประหยัดเทียบกับแพ็กเล็กสุด</td><td>${baht(sl.saved)}</td></tr>` : ''}${S.mode === 'custom' ? `<tr><td>ค่าใส่ชื่อร้าน</td><td>${baht(sl.fee)}</td></tr>` : ''}<tr><td>ราคาต่อดวง</td><td>${baht(+(sl.total / S.qty).toFixed(2))}</td></tr><tr><td>ค่าจัดส่ง${st.shipping.freeFrom ? ` (ส่งฟรีเมื่อครบ ${baht(st.shipping.freeFrom)})` : ''}</td><td>${show.shipping ? baht(show.shipping) : 'ฟรี'}</td></tr><tr class="tot"><td>ยอดชำระ</td><td>${baht(show.total)}</td></tr></table>`) +
      (S.mode === 'custom' ? `<label class="check"><input type="checkbox" id="appr" ${S.approved ? 'checked' : ''} ${noName || bad ? 'disabled' : ''}><span>ฉันตรวจตัวสะกด ขนาด และแบบในภาพตัวอย่างแล้ว ให้พิมพ์ตามนี้</span></label>${noName ? '<p class="fine">พิมพ์ชื่อร้านก่อน จึงจะยืนยันแบบได้</p>' : ''}` : '') +
      `<button type="submit" class="btn full">${S.edit ? 'บันทึกการแก้ไข' : 'เพิ่มลงตะกร้า'}</button>`;
    bar();
  }
  const VIEWS = [['kraft', 'กล่องคราฟต์'], ['glassine', 'ซองกระดาษแก้ว'], ['tissue', 'ห่อทิชชู่'], ['flat', 'เฉพาะลาย']];
  function drawPreview() {
    const d = byCode(S.code), sz = size(S.size), rect = sz.shape === 'rect', o = { size: sz, custom: custom(true), store: st };
    const vs = VIEWS.filter(v => !rect || !['glassine', 'tissue'].includes(v[0])); if (!vs.some(v => v[0] === S.view)) S.view = 'kraft';
    const old = $('#pvMain .stk')?.style.width;
    $('#pvMain').innerHTML = S.view === 'flat' ? `<div class="flat">${SASticker.render(d, o).svg}</div>` : SASticker.mock(d, { ...o, scene: S.view, scale: true });
    const el = $('#pvMain .stk'); if (el && old && old !== el.style.width && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.animate([{ width: old }, { width: el.style.width }], { duration: 260, easing: 'ease-out' });
    $('#pvCap').textContent = S.view === 'flat' ? `${sz.label} · ภาพขยายให้เห็นรายละเอียด ไม่ใช่ขนาดจริง` : `สติกเกอร์ ${sz.label} บน${SASticker.SCENES[S.view].real} ตามสัดส่วนจริงโดยประมาณ`;
    $('#pvTabs').innerHTML = vs.map(([v, t]) => `<button type="button" data-view="${v}" ${press(v === S.view)}>${t}</button>`).join('');
  }
  function drawStrip() {
    const cur = size(S.size), sz = cur.shape === 'rect' ? null : cur, x = $('#strip').scrollLeft, c = { name: S.name.trim() || 'ชื่อร้านของคุณ', font: S.font };
    $('#strip').innerHTML = designs.map(d => `<button type="button" data-pick="${esc(d.code)}" ${press(d.code === S.code)}>${SASticker.render(d, { store: st, size: sz, custom: d.custom ? c : null }).svg}${esc(d.code)}</button>`).join('');
    $('#strip').scrollLeft = x;
  }
  function drawCz() { if (!S.code) return; drawForm(); drawQty(); drawOut(); drawPreview(); drawStrip(); }
  function pick(code, scroll = true) {
    const d = byCode(code); if (!d) return;
    S.code = code; S.approved = false; S.mode = d.custom ? 'custom' : 'ready';
    if (!sizesOf(d).some(s => s.id === S.size)) S.size = defSize(d);
    drawCz(); SATrack.track('select_item', { items: [{ item_id: code }] });
    if (!scroll) return;
    dlg.close(); const n = $('#cName'); if (!n) return $('.cz').scrollIntoView();
    begin(); n.focus({ preventScroll: true }); n.scrollIntoView({ block: 'center' }); // พาไปช่องชื่อร้าน พร้อมพิมพ์
  }
  let started = false;
  const begin = () => { if (!started) { started = true; SATrack.track('start_customization', { items: [{ item_id: S.code }] }); } };
  $('#czForm').addEventListener('input', e => {
    const n = e.target.name; clearMiss();
    if (e.target.id === 'appr') { S.approved = e.target.checked; drawOut(); $('#appr').focus(); return; }
    if (!n) return;
    if (n !== 'qty') S.approved = false;
    if (['name', 'ig', 'msg', 'font', 'color'].includes(n)) { S[n] = e.target.value; if (n === 'color') $('#colN').textContent = colName(); begin(); drawPreview(); drawOut(); if (n === 'name' || n === 'font') { drawStrip(); drawIdeas(); } }
    if (n === 'shape') {
      const a = sizesOf(byCode(S.code)).filter(s => s.shape === e.target.value), w = size(S.size);
      S.size = (a.find(s => s.w === w.w && w.shape !== 'rect') || a.find(s => s.w === 50) || a[0]).id;
      drawCz(); $(`[name=shape][value=${e.target.value}]`).focus({ preventScroll: true }); return;
    }
    if (n === 'size') { S.size = e.target.value; const c = $(`[name=color][value="${curColor()}"]`); if (c) { c.checked = true; $('#colN').textContent = colName(); } drawQty(); drawPreview(); drawOut(); }
    if (n === 'qty') { S.qty = +e.target.value; drawOut(); }
  });
  /* พาไปยังช่องที่ยังขาดหรือต้องแก้ พร้อมข้อความกำกับใต้ช่องนั้น */
  function clearMiss() { $$('.miss').forEach(e => e.classList.remove('miss')); $$('.miss-m').forEach(e => e.remove()); }
  function jump(sel, msg) {
    clearMiss(); const el = $(sel); if (!el) { toast(msg); return false; }
    const box = el.closest('.fld,.check,fieldset') || el; box.classList.add('miss');
    box.insertAdjacentHTML('afterend', `<p class="err miss-m" role="alert">${esc(msg)}</p>`);
    el.focus({ preventScroll: true });
    box.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
    return false;
  }
  function firstMissing(it, l) {
    if (it.custom) {
      if (!S.name.trim()) return ['#cName', 'กรอกชื่อร้านก่อนสั่งซื้อ'];
      const e = problems().find(i => i.level === 'error');
      if (e) return [e.msg.startsWith('ชื่อ Instagram') || (e.msg.startsWith('ข้อความเสริม') && !S.msg.trim()) ? '#cIg' : e.msg.startsWith('ข้อความ') ? '#cMsg' : '#cName', e.msg];
    }
    if (l.error) return ['#qts input:checked, #qts input:not(:disabled)', l.error];
    if (it.custom && !S.approved) return ['#appr', 'ตรวจแบบแล้วติ๊กช่องนี้เพื่อยืนยัน'];
    return null;
  }
  function commit() {
    const it = item(), l = SAPrice.line(st, it), m = firstMissing(it, l);
    if (m) return jump(...m);
    clearMiss();
    it.approved = !!it.custom;
    if (S.edit) { const i = cart.findIndex(c => c.id === S.edit); i < 0 ? addItem(it) : (cart[i] = { ...it, id: S.edit }); S.edit = null; saveCart(); drawCz(); }
    else addItem(it);
    return true;
  }
  $('#czForm').addEventListener('submit', e => { e.preventDefault(); if (commit()) openCart(); });

  /* ---------- size guide ---------- */
  let szSel = 'r5';
  function drawSizes() {
    const s = size(szSel), d = s.shape === 'rect' ? designs.find(x => x.rect && x.sizes.includes(s.id)) : byCode('PL-01') || designs[0];
    if (!d) return;
    $('#szPic').innerHTML = SASticker.mock(d, { size: s, store: st, scale: true });
    const has = s => s.on && designs.some(d => sizesOf(d).includes(s)), g = sh => st.sizes.filter(s => s.shape === sh && has(s)).map(s => `<button data-size="${s.id}" ${press(s.id === szSel)}>${esc(s.label)}</button>`).join('');
    $('#szPick').innerHTML = SHAPES.map(([sh]) => g(sh) ? `<div class="chips">${g(sh)}</div>` : '').join('');
  }

  /* ---------- packaging ideas ---------- */
  // [ภาพ, ชื่อภาพ, ซม.→%, กว้างสองช่อง, [[ลาย, ขนาด, ใส่ชื่อร้าน, x, y, องศา], …]] ดวงแรกคือดวงที่ลูกค้าจะได้เมื่อแตะ
  const IDEAS = [
    ['mailer', 'กล่องไปรษณีย์', 2.2, 1, [['PL-04', 's5x15', 1]]],
    ['kraft', 'กล่องคราฟต์ใบเล็ก', 7.8, 0, [['PL-03', 'r5', 0]]],
    ['tissue', 'ห่อกระดาษทิชชู่', 7.5, 0, [['PR-01', 'r7', 1]]],
    ['glassine', 'ซองกระดาษแก้ว', 7.3, 0, [['MN-01', 'r6', 1]]],
    ['kraft', 'กล่องคราฟต์ใบใหญ่', 3.75, 0, [['MN-02', 's5x12', 1]]],
    ['mailer', 'กล่องไปรษณีย์ ผสมหลายไซส์', 2.2, 1, [['PL-01', 'r7', 0, 38, 36, 4], ['PL-02', 'r5', 0, 56, 33, 18], ['PL-03', 'r4', 0, 52, 55, 8], ['PR-02', 'r3', 0, 66, 50, 20], ['MN-04', 'r3', 0, 32, 58, 2]]],
    ['tissue', 'ห่อของขวัญ', 7.5, 0, [['PR-04', 'r6', 1]]],
    ['kraft', 'กล่องคราฟต์ แบบแถบ', 3.75, 0, [['PL-02', 's4x10', 1, 50, 40]]],
    ['glassine', 'ซองเครื่องประดับ', 7.3, 0, [['PR-03', 'r6', 0]]],
    ['kraft', 'กล่องคราฟต์ ผสมสองไซส์', 5, 0, [['MN-03', 'r7', 0, 46, 42, 4], ['PL-01', 'r3', 0, 68, 63, 12]]]
  ];
  function drawIdeas() {
    const nm = S.name.trim() || 'MALI STUDIO';
    $('#ideaGrid').innerHTML = IDEAS.map(([sc, t, cm, wide, list]) => {
      const sticks = list.map(([c, z, cu, x, y, rot]) => ({ d: byCode(c), size: size(z), cu, x, y, rot })).filter(k => k.d && k.size && sizesOf(k.d).includes(k.size)).map(k => ({ ...k, custom: k.cu && k.d.custom ? { name: nm, font: S.font } : null }));
      if (!sticks.length) return '';
      const m = sticks[0], ps = qtys.map(q => SAPrice.packPrice(st, m.d, m.size.id, q.n)).filter(p => p != null), zs = [...new Set(sticks.map(k => k.size.label))];
      return `<button class="${wide ? 'wide' : ''}" data-${m.custom ? 'select' : 'choose'}="${esc(m.d.code)}" data-isize="${esc(m.size.id)}">${SASticker.compose(sc, cm, sticks, st)}<b>${esc(t)}</b><span>${esc(zs.join(' + '))}</span><span class="fine">${sticks.length > 1 ? 'เริ่มจากลาย ' : 'ลาย '}${esc(m.d.name)}${ps.length ? ` เริ่ม ${baht(Math.min(...ps))}` : ''}</span></button>`;
    }).join('');
    $('#ideaNote').textContent = (S.name.trim() ? '' : 'MALI STUDIO เป็นชื่อร้านสมมติ พิมพ์ชื่อร้านของคุณด้านบนแล้วภาพจะเปลี่ยนตาม ') + 'ภาพจำลองวางลายจริงบนบรรจุภัณฑ์ สัดส่วนโดยประมาณ ขนาดจริงยึดตามเซนติเมตร';
  }

  /* ---------- cart ---------- */
  let cart = DB.get(DB.K.cart, []).filter(i => i && i.code), code = '', qSeq = 0, cartQ = null;
  const saveCart = () => { DB.set(DB.K.cart, cart); $('#cartN').textContent = cart.length; $('#cartBtn').setAttribute('aria-label', `เปิดตะกร้า ${cart.length} รายการ`); bar(); };
  function addItem(it) {
    const same = !it.custom && cart.find(c => !c.custom && c.code === it.code && c.size === it.size && c.qty === it.qty);
    if (same) toast('มีรายการนี้ในตะกร้าแล้ว ปรับจำนวนได้ในตะกร้า');
    else { cart.push({ ...it, id: DB.token().slice(0, 12) }); toast('เพิ่มลงตะกร้าแล้ว'); const l = SAPrice.line(st, it); SATrack.track('add_to_cart', { value: l.total, items: [{ item_id: it.code, price: l.total, quantity: 1 }] }); }
    saveCart();
  }
  const clean = () => cart.map(({ code, size, qty, custom }) => ({ code, size, qty, custom }));
  const itemIssue = i => { const d = byCode(i.code), s = size(i.size); if (!i.custom || !d || !s) return ''; const x = SASticker.render(d, { size: s, custom: i.custom, store: st }).issues.find(x => x.level === 'error'); return x ? x.msg : i.approved ? '' : 'แบบเปลี่ยนไป กรุณายืนยันอีกครั้ง'; };
  const cText = c => c ? [c.name, c.ig && '@' + c.ig, c.msg].filter(Boolean).join(' · ') : 'แบบสำเร็จรูป';
  async function getQuote() { const n = ++qSeq; let q; try { q = code ? await DB.quote(st, clean(), code) : SAPrice.quote(st, null, clean()); } catch (e) { q = SAPrice.quote(st, null, clean()); q.codeError = e.message; } return n === qSeq ? (cartQ = q) : null; }
  const totals = q => `<table class="sum"><tr><td>ยอดสินค้า</td><td>${baht(q.subtotal)}</td></tr>${q.discount ? `<tr><td>ส่วนลด ${esc(q.codeOk)}</td><td>−${baht(q.discount)}</td></tr>` : ''}<tr><td>ค่าจัดส่ง</td><td>${q.shipping ? baht(q.shipping) : 'ฟรี'}</td></tr><tr class="tot"><td>ยอดชำระ</td><td>${baht(q.total)}</td></tr></table>`;
  async function drawCart() {
    const el = $('#cartBody');
    if (!cart.length) { el.innerHTML = `<div class="empty"><img src="assets/tiger.svg" width="140" height="117" alt=""><p>ตะกร้ายังว่างอยู่</p><button class="btn" data-goshop>เลือกสติกเกอร์</button></div>`; bar(); return; }
    const q = await getQuote(); if (!q) return;
    const y = el.scrollTop;
    el.innerHTML = cart.map((i, k) => {
      const d = byCode(i.code), l = q.lines[k];
      if (!d) return `<div class="ci"><div></div><div><p class="err">${esc(i.code)}: ลายนี้ไม่เปิดขายแล้ว</p><button class="lnk" data-del="${i.id}">ลบ</button></div></div>`;
      const s = size(i.size) || sizesOf(d)[0], is = itemIssue(i);
      return `<div class="ci"><div class="th">${SASticker.render(d, { size: s, custom: i.custom, store: st }).svg}</div><div><p class="t"><span>${esc(d.name)}</span><span>${l.error ? '—' : baht(l.total)}</span></p><p class="fine">${esc(d.code)} · ${esc(cText(i.custom))}</p>
      <div class="rowx"><select data-cs="${i.id}" aria-label="ขนาด">${sizesOf(d).map(x => `<option value="${x.id}" ${x.id === i.size ? 'selected' : ''}>${esc(x.label)}</option>`).join('')}</select><select data-cq="${i.id}" aria-label="จำนวน">${qtys.map(x => `<option value="${x.n}" ${x.n === i.qty ? 'selected' : ''}>${num(x.n)} ดวง</option>`).join('')}</select></div>
      ${l.error ? `<p class="err">${esc(l.error)}</p>` : ''}${is ? `<p class="err">${esc(is)}</p>` : ''}
      <div class="row">${i.custom ? `<button class="lnk" data-edit="${i.id}">${is ? 'ตรวจและยืนยันแบบ' : 'แก้ข้อความ'}</button>` : ''}<button class="lnk" data-del="${i.id}">ลบ</button></div></div></div>`;
    }).join('') + `<form class="code-f" id="codeF"><input id="codeI" value="${esc(code)}" placeholder="โค้ดส่วนลด" aria-label="โค้ดส่วนลด" autocapitalize="characters"><button class="btn line">ใช้โค้ด</button></form>${q.codeError ? `<p class="err">${esc(q.codeError)}</p>` : ''}${totals(q)}
      <div class="stack" style="margin-top:16px"><button class="btn full" id="goCo" ${q.ok && !cart.some(itemIssue) ? '' : 'disabled'}>${viaLine ? 'บันทึกสรุปออเดอร์ แล้วสั่งทาง LINE' : 'ไปชำระเงิน'}</button>${viaLine ? '<p class="fine">ระบบจะบันทึกสรุปออเดอร์เป็นภาพ แล้วพาไปแอดไลน์ร้าน</p>' : ''}<button class="btn line full" data-close>เลือกซื้อต่อ</button></div>`;
    el.scrollTop = y; bar(); prepSlip(q)?.catch(() => { });
  }
  const openCart = () => { if (!cartDlg.open) cartDlg.showModal(); drawCart(); };
  $('#cartBody').addEventListener('change', e => {
    const { cs, cq } = e.target.dataset, i = cart.find(c => c.id === (cs || cq)); if (!i) return;
    if (cs) { i.size = e.target.value; if (i.custom) i.approved = false; } else i.qty = +e.target.value;
    saveCart(); drawCart();
  });
  $('#cartBody').addEventListener('submit', e => { e.preventDefault(); code = $('#codeI').value.trim(); drawCart(); });

  /* ---------- mobile buy bar ---------- */
  let czVis = false;
  new IntersectionObserver(es => { czVis = es[0].isIntersecting; bar(); }, { rootMargin: '-20% 0px -20% 0px' }).observe($('.cz'));
  function bar() {
    const b = $('#buybar'), useCz = czVis && lastQ;
    if (!useCz && !cart.length) { b.hidden = true; return; }
    b.hidden = false; const q = useCz ? lastQ : SAPrice.quote(st, null, clean());
    $('#bbL').textContent = useCz ? `${num(S.qty)} ดวง รวมส่ง` : `ในตะกร้า ${cart.length} รายการ`; $('#bbP').textContent = baht(useCz ? q.total : code && cartQ ? cartQ.total : q.total);
  }
  $('#bbB').onclick = () => { if (czVis && lastQ) { if (commit()) openCart(); } else openCart(); };

  /* ---------- order by LINE ---------- */
  const UA = navigator.userAgent, isIOS = /iPhone|iPad|iPod/.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1), isPhone = isIOS || /Android/.test(UA);
  const inApp = /FBAN|FBAV|FB_IAB|Instagram|Line\/|TikTok|musical_ly|BytedanceWebview|; wv\)/.test(UA); // เบราว์เซอร์ในแอปมักบันทึกไฟล์ไม่ได้
  const FONT_TH = { sans: 'เรียบ', serif: 'เซริฟ', bold: 'หนา' };
  let slipNo = '', slipKey = '';
  /* เตรียมภาพไว้ตั้งแต่เปิดตะกร้า เพราะ iPhone ยอมเปิดเมนูบันทึกภาพเฉพาะทันทีที่ผู้ใช้แตะ */
  let slip = null, slipJob = null;
  const slipId = q => JSON.stringify([clean(), q.codeOk, q.total]);
  function prepSlip(q) {
    if (!viaLine || !q.ok || cart.some(itemIssue)) return null;
    const id = slipId(q); if (slipJob?.id === id) return slipJob.p;
    const p = makeSlip(q).then(x => { if (slipJob?.id === id) slip = { ...x, id }; return x; }); p.catch(() => { if (slipJob?.id === id) slipJob = null; });
    slipJob = { id, p }; return p;
  }
  async function makeSlip(q) {
      const key = JSON.stringify([clean(), q.codeOk]), now = new Date();
      if (key !== slipKey) { slipKey = key; slipNo = `SA-${[now.getFullYear() % 100, now.getMonth() + 1, now.getDate()].map(n => String(n).padStart(2, '0')).join('')}-${DB.token().slice(0, 4).toUpperCase()}`; }
      const cv = await SASlip.draw({
        no: slipNo, date: now.toLocaleString('th-TH', { dateStyle: 'long', timeStyle: 'short' }),
        items: cart.map((i, k) => {
          const d = byCode(i.code), s = size(i.size), c = i.custom;
          return { render: SASticker.render(d, { size: s, custom: c, store: st }), name: d.name, price: baht(q.lines[k].total), lines: [`${d.code} · ${s.label} · ${num(i.qty)} ดวง`, ...(c ? [`ชื่อร้าน: ${c.name}`, c.ig && `Instagram: @${c.ig}`, c.msg && `ข้อความ: ${c.msg}`, `ตัวอักษร: ${FONT_TH[c.font] || c.font} · สี: ${st.palettes.find(p => p.id === c.color)?.name || 'ตามลาย'}`, 'ลูกค้ายืนยันแบบแล้ว'].filter(Boolean) : ['แบบสำเร็จรูป'])] };
        }),
        sums: [['ยอดสินค้า', baht(q.subtotal)], ...(q.discount ? [[`ส่วนลด ${q.codeOk}`, '−' + baht(q.discount)]] : []), ['ค่าจัดส่ง', q.shipping ? baht(q.shipping) : 'ฟรี'], ['ยอดรวม', baht(q.total), true]],
        foot: ['ส่งภาพนี้ให้ร้านทาง LINE พร้อมชื่อ ที่อยู่ และเบอร์โทรสำหรับจัดส่ง', 'ยังไม่ได้ชำระเงิน ภาพนี้ไม่ใช่ใบเสร็จ', ...(st.status.pricesConfirmed ? [] : ['ราคาเป็นราคาตัวอย่าง ร้านจะยืนยันยอดอีกครั้ง'])]
      });
      const blob = await new Promise((ok, no) => cv.toBlob(b => b ? ok(b) : no(new Error('สร้างภาพไม่สำเร็จ')), 'image/png'));
      return { src: cv.toDataURL('image/png'), file: new File([blob], `SA-TIGER-${slipNo}.png`, { type: 'image/png' }), no: slipNo, total: q.total };
  }
  function lineOrder(btn, auto = true) {
    const show = x => { SATrack.track('begin_checkout', { value: x.total, items: cart.map(i => ({ item_id: i.code, quantity: 1 })) }); cartDlg.close(); showSlip(x, auto); };
    if (slip && cartQ && slip.id === slipId(cartQ)) return show(slip); // พร้อมแล้ว: ทำทันทีในจังหวะแตะ
    const label = btn?.textContent; if (btn) { btn.disabled = true; btn.textContent = 'กำลังสร้างภาพ…'; }
    return (async () => {
      try { const q = await getQuote(), p = q && prepSlip(q); if (!p) return drawCart(); show(await p); }
      catch { toast('สร้างภาพไม่สำเร็จ กรุณาลองอีกครั้ง'); }
      finally { if (btn) { btn.disabled = false; btn.textContent = label; } }
    })();
  }
  /* ลิงก์พกตะกร้าไปเปิดในโทรศัพท์ ข้อมูลอยู่หลัง # จึงไม่ถูกส่งไปที่เซิร์ฟเวอร์ */
  const cartLink = (q = '') => {
    const d = cart.map(({ code, size, qty, custom: c }) => c ? [code, size, qty, c.name, c.ig, c.msg, c.font, c.color] : [code, size, qty]);
    return location.origin + location.pathname + q + '#cart=' + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify([d, code])))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  function takeCart(v) {
    history.replaceState(null, '', location.pathname);
    try {
      const [d, dc] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(v.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
      const t = (x, n) => String(x ?? '').slice(0, n);
      const items = d.slice(0, 30).map(([code, size, qty, name, ig, msg, font, color]) => ({ code: t(code, 20), size: t(size, 12), qty: Number(qty), custom: name ? { name: t(name, 100), ig: t(ig, 40), msg: t(msg, 200), font: t(font, 10), color: t(color, 20) } : null, approved: !!name })).filter(i => !SAPrice.line(st, i).error);
      if (!items.length) throw 0;
      cart = items.map(i => ({ ...i, id: DB.token().slice(0, 12) })); code = t(dc, 30); saveCart(); lineOrder(null, false);
    } catch { toast('ลิงก์ออเดอร์ไม่ถูกต้อง'); }
  }
  function qrSvg(t) { try { const q = qrcode(0, 'L'); q.addData(t); q.make(); return q.getModuleCount() > 105 ? '' : q.createSvgTag({ cellSize: 4, margin: 12, scalable: true }); } catch { return ''; } }
  function showSlip({ src, file, no }, auto) {
    const url = st.business.line, qr = url === SA_DEFAULTS.business.line, toPhone = isPhone ? '' : qrSvg(cartLink()), inLine = /Line\//.test(UA);
    const lineBtn = `<a class="btn full ${isPhone ? 'line' : ''}" id="slL" href="${esc(url)}" target="_blank" rel="noopener">เปิด LINE เพื่อแอดร้าน</a>`;
    open(`<h2>ส่งออเดอร์ให้ร้านทาง LINE</h2><div class="slip"><figure class="slip-f"><img class="slip-i" src="${src}" alt="ภาพสรุปออเดอร์ ${esc(no)}">${isPhone ? '<figcaption>แตะค้างที่ภาพ แล้วเลือกบันทึกรูปภาพก็ได้</figcaption>' : ''}</figure>
      <div class="stack"><p class="warn" id="slS" role="status"></p>
      ${isPhone ? `${inLine ? `<a class="btn full" href="${esc(cartLink('?openExternalBrowser=1'))}">เปิดในเบราว์เซอร์เพื่อบันทึกภาพ</a>` : inApp ? '' : '<button class="btn full" id="slD">บันทึกภาพลงโทรศัพท์</button>'}${lineBtn}
      <ol class="slip-o"><li>บันทึกภาพสรุปออเดอร์</li><li>แอดไลน์ร้าน</li><li>ส่งภาพในแชต พร้อมชื่อ ที่อยู่ และเบอร์โทร</li></ol>`
      : `<div class="slip-2">${toPhone ? `<figure class="slip-q"><div role="img" aria-label="QR code สำหรับเปิดออเดอร์นี้ในโทรศัพท์">${toPhone}</div><figcaption><b>1. เก็บภาพลงโทรศัพท์</b><br>สแกนแล้วกดบันทึกภาพในโทรศัพท์</figcaption></figure>` : ''}
      ${qr ? `<figure class="slip-q"><img src="assets/line-qr.jpg" width="600" height="600" alt="QR code สำหรับแอดไลน์ร้าน SA-TIGER"><figcaption><b>${toPhone ? '2. ' : ''}แอดไลน์ร้าน</b><br>แล้วส่งภาพ พร้อมชื่อ ที่อยู่ และเบอร์โทร</figcaption></figure>` : ''}</div>
      ${lineBtn}<button class="btn line full" id="slD">ดาวน์โหลดภาพลงคอมพิวเตอร์อีกครั้ง</button>`}</div></div>`);
    const say = t => { const e = $('#slS'); if (e) e.textContent = t; }, img = $('.slip-i');
    const go = ms => setTimeout(() => { if (dlg.open && $('.slip-i') === img) location.href = url; }, ms); // ปิดหน้าต่างก่อน = ไม่พาไป
    const save = async () => {
      if (isIOS && navigator.canShare?.({ files: [file] })) { // iPhone บันทึกลงแอปรูปภาพได้ผ่านเมนูนี้เท่านั้น
        say('แตะ “บันทึกภาพ” (Save Image) ในเมนูที่เปิดขึ้น ภาพจะอยู่ในแอปรูปภาพ');
        try { await navigator.share({ files: [file] }); say('เรียบร้อย กำลังเปิด LINE…'); go(1200); }
        catch (e) { say('ยังไม่ได้บันทึกภาพ กด “บันทึกภาพลงโทรศัพท์” แล้วแตะ “บันทึกภาพ” (Save Image)'); }
        return;
      }
      const a = document.createElement('a'), u = URL.createObjectURL(file); a.href = u; a.download = file.name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000);
      if (!isPhone) return say('ภาพถูกดาวน์โหลดลงคอมพิวเตอร์เครื่องนี้ ถ้าต้องการให้อยู่ในโทรศัพท์ ให้สแกน QR ข้อ 1');
      say(isIOS ? 'ภาพอยู่ในแอปไฟล์ โฟลเดอร์ดาวน์โหลด' : 'บันทึกแล้ว ดูได้ในแกลเลอรี อัลบั้ม Download หรือแอปไฟล์ กำลังเปิด LINE…'); if (!isIOS) go(4000);
    };
    if ($('#slD')) $('#slD').onclick = save;
    if (inApp) say(inLine ? 'หน้าต่างใน LINE บันทึกภาพเองไม่ได้ กดปุ่มด้านล่างเพื่อเปิดในเบราว์เซอร์ ออเดอร์จะตามไปด้วย' : 'หน้าต่างในแอปนี้บันทึกภาพเองไม่ได้ แตะค้างที่ภาพแล้วเลือกบันทึกรูปภาพ');
    else if (auto) save(); else say('กด “บันทึกภาพลงโทรศัพท์” เพื่อเก็บภาพสรุปออเดอร์');
  }

  /* ---------- checkout ---------- */
  const PROV = 'กรุงเทพมหานคร:10,สมุทรปราการ:10,นนทบุรี:11,ปทุมธานี:12,พระนครศรีอยุธยา:13,อ่างทอง:14,ลพบุรี:15,สิงห์บุรี:16,ชัยนาท:17,สระบุรี:18,ชลบุรี:20,ระยอง:21,จันทบุรี:22,ตราด:23,ฉะเชิงเทรา:24,ปราจีนบุรี:25,นครนายก:26,สระแก้ว:27,นครราชสีมา:30,บุรีรัมย์:31,สุรินทร์:32,ศรีสะเกษ:33,อุบลราชธานี:34,ยโสธร:35,ชัยภูมิ:36,อำนาจเจริญ:37,บึงกาฬ:38,หนองบัวลำภู:39,ขอนแก่น:40,อุดรธานี:41,เลย:42,หนองคาย:43,มหาสารคาม:44,ร้อยเอ็ด:45,กาฬสินธุ์:46,สกลนคร:47,นครพนม:48,มุกดาหาร:49,เชียงใหม่:50,ลำพูน:51,ลำปาง:52,อุตรดิตถ์:53,แพร่:54,น่าน:55,พะเยา:56,เชียงราย:57,แม่ฮ่องสอน:58,นครสวรรค์:60,อุทัยธานี:61,กำแพงเพชร:62,ตาก:63,สุโขทัย:64,พิษณุโลก:65,พิจิตร:66,เพชรบูรณ์:67,ราชบุรี:70,กาญจนบุรี:71,สุพรรณบุรี:72,นครปฐม:73,สมุทรสาคร:74,สมุทรสงคราม:75,เพชรบุรี:76,ประจวบคีรีขันธ์:77,นครศรีธรรมราช:80,กระบี่:81,พังงา:82,ภูเก็ต:83,สุราษฎร์ธานี:84,ระนอง:85,ชุมพร:86,สงขลา:90,สตูล:91,ตรัง:92,พัทลุง:93,ปัตตานี:94,ยะลา:95,นราธิวาส:96'.split(',').map(x => x.split(':'));
  const taxOk = s => /^\d{13}$/.test(s) && (11 - [...s].slice(0, 12).reduce((a, c, i) => a + c * (13 - i), 0) % 11) % 10 === +s[12];
  const RULE = {
    name: v => v.trim().length >= 3 || 'กรอกชื่อและนามสกุล', phone: v => /^0\d{8,9}$/.test(v.replace(/[\s-]/g, '')) || 'กรอกเบอร์โทร 9–10 หลัก ขึ้นต้นด้วย 0',
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) || 'กรอกอีเมลให้ถูกต้อง', address: v => v.trim().length >= 3 || 'กรอกบ้านเลขที่และรายละเอียด',
    subdistrict: v => !!v.trim() || 'กรอกแขวงหรือตำบล', district: v => !!v.trim() || 'กรอกเขตหรืออำเภอ', province: v => !!v || 'เลือกจังหวัด', postcode: v => /^[1-9]\d{4}$/.test(v) || 'รหัสไปรษณีย์ 5 หลัก',
    taxName: v => !!v.trim() || 'กรอกชื่อสำหรับใบกำกับภาษี', taxId: v => taxOk(v.replace(/[\s-]/g, '')) || 'เลขประจำตัวผู้เสียภาษี 13 หลักไม่ถูกต้อง', taxAddress: v => v.trim().length >= 5 || 'กรอกที่อยู่สำหรับใบกำกับภาษี'
  };
  const fld = (n, t, a = '', opt) => `<label class="fld"><span>${t}${opt ? ' <em>ไม่บังคับ</em>' : ''}</span><input name="${n}" id="f-${n}" ${a}><small class="err" id="e-${n}" hidden></small></label>`;
  const itemRow = (i, d, s, price) => `<div class="oi"><div>${SASticker.render(d, { size: s, custom: i.custom, store: st }).svg}</div><div>${esc(d.name)}<small>${esc(d.code)} · ${esc(s.label)} · ${num(i.qty)} ดวง</small><small>${esc(cText(i.custom))}</small>${i.custom ? '<small>ยืนยันแบบแล้ว</small>' : ''}</div><b>${baht(price)}</b></div>`;
  let idem = null, idemKey = '';
  async function checkout() {
    const q = await getQuote(); if (!q || !q.ok || cart.some(itemIssue)) return openCart();
    cartDlg.close(); SATrack.track('begin_checkout', { value: q.total, items: cart.map((i, k) => ({ item_id: i.code, price: q.lines[k].total, quantity: 1 })) });
    const bank = st.bank.on && (!DB.remote || st.bank.number);
    const m = [['promptpay', 'QR พร้อมเพย์', DB.remote ? 'สร้าง QR ตามยอดออเดอร์นี้' : 'แสดงตัวเลือกเท่านั้น'], ['card', 'บัตรเครดิต / เดบิต', 'Visa, Mastercard และบัตรที่ร้านเปิดใช้'], ['bank', 'โอนผ่านธนาคาร', 'ร้านตรวจยอดก่อนเริ่มผลิต']].filter(x => x[0] === 'bank' ? bank : !DB.remote || payReady);
    open(`<h2>ชำระเงิน</h2><div class="co"><form id="coF" novalidate>
      <h3>ผู้รับสินค้า</h3>${fld('name', 'ชื่อและนามสกุล', 'autocomplete="name"')}
      <div class="g2">${fld('phone', 'เบอร์โทรศัพท์', 'type="tel" autocomplete="tel"')}${fld('email', 'อีเมล', 'type="email" autocomplete="email"')}</div>
      ${fld('address', 'บ้านเลขที่และรายละเอียดที่อยู่', 'autocomplete="street-address"')}
      <div class="g2">${fld('subdistrict', 'แขวง / ตำบล')}${fld('district', 'เขต / อำเภอ')}
      <label class="fld"><span>จังหวัด</span><select name="province" id="f-province"><option value="">เลือกจังหวัด</option>${PROV.map(p => `<option>${p[0]}</option>`).join('')}</select><small class="err" id="e-province" hidden></small></label>
      ${fld('postcode', 'รหัสไปรษณีย์', 'inputmode="numeric" maxlength="5" autocomplete="postal-code"')}</div><p class="warn" id="pcWarn" hidden></p>
      <label class="fld"><span>หมายเหตุเพิ่มเติม <em>ไม่บังคับ</em></span><textarea name="note" rows="2" maxlength="300"></textarea></label>
      <label class="check"><input type="checkbox" name="tax" id="taxC"><span>ต้องการใบกำกับภาษี</span></label>
      <div class="stack" id="taxB" hidden>${fld('taxName', 'ชื่อบุคคลหรือนิติบุคคล')}<div class="g2">${fld('taxId', 'เลขประจำตัวผู้เสียภาษี', 'inputmode="numeric"')}${fld('taxBranch', 'สาขา', 'placeholder="สำนักงานใหญ่"', 1)}</div>${fld('taxAddress', 'ที่อยู่ตามทะเบียน')}</div>
      <fieldset><legend>วิธีชำระเงิน</legend><div class="qts">${m.map((x, i) => radio('method', x[0], m[0][0], `<b>${x[1]}</b><small>${x[2]}</small>`)).join('') || '<p class="warn error">ร้านยังไม่เปิดช่องทางชำระเงิน</p>'}</div></fieldset>
      <div><h3>${esc(st.policies.refund.t)}</h3><div class="pol" tabindex="0">${esc(st.policies.refund.b)}</div></div>
      <label class="check"><input type="checkbox" name="agree" id="f-agree"><span>ฉันอ่านนโยบายการยกเลิกและคืนเงินด้านบนแล้ว</span></label><small class="err" id="e-agree" hidden></small>
      ${!DB.remote ? '<p class="warn">โหมดสาธิต: ระบบจะสร้างคำสั่งซื้อทดลองในเบราว์เซอร์นี้เท่านั้น ไม่มีการเรียกเก็บเงินและไม่มีการจัดส่ง</p>' : ''}
      <p class="err" id="coErr" role="alert"></p><button class="btn full" id="coB" ${m.length ? '' : 'disabled'}>${DB.remote ? `ยืนยันและชำระ ${baht(q.total)}` : `สร้างคำสั่งซื้อทดลอง ${baht(q.total)}`}</button></form>
      <aside><h3>สรุปคำสั่งซื้อ</h3><div>${cart.map((i, k) => itemRow(i, byCode(i.code), size(i.size), q.lines[k].total)).join('')}</div>${totals(q)}<p>จัดส่งโดยประมาณ <b>${day(SAPrice.dispatchDate(st, cart))}</b><br><span class="fine">นับจากวันที่สั่งวันนี้และยืนยันการชำระแล้ว ไม่รวมวันหยุดนักขัตฤกษ์</span></p></aside></div>`);
    const f = $('#coF');
    const check = n => { const el = f.elements[n], r = RULE[n](el.value), e = $('#e-' + n); e.hidden = r === true; e.textContent = r === true ? '' : r; el.setAttribute('aria-invalid', r !== true); el.setAttribute('aria-describedby', 'e-' + n); return r === true; };
    f.addEventListener('focusout', e => { if (RULE[e.target.name] && e.target.value) check(e.target.name); });
    f.addEventListener('input', e => {
      if (e.target.id === 'taxC') $('#taxB').hidden = !e.target.checked;
      if (e.target.getAttribute('aria-invalid') === 'true') check(e.target.name);
      const p = PROV.find(p => p[0] === f.elements.province.value), z = f.elements.postcode.value, w = $('#pcWarn');
      w.hidden = !(p && z.length === 5 && !z.startsWith(p[1])); w.textContent = w.hidden ? '' : `รหัสไปรษณีย์ใน${p[0]}มักขึ้นต้นด้วย ${p[1]} กรุณาตรวจอีกครั้ง`;
    });
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const names = Object.keys(RULE).filter(n => !n.startsWith('tax') || f.elements.tax.checked), bad = names.filter(n => !check(n));
      const ag = f.elements.agree.checked; $('#e-agree').hidden = ag; $('#e-agree').textContent = ag ? '' : 'กรุณาอ่านและยืนยันนโยบายก่อน';
      if (bad.length || !ag) { (bad.length ? f.elements[bad[0]] : f.elements.agree).focus(); return; }
      const v = Object.fromEntries(new FormData(f)), method = v.method; delete v.method; delete v.agree; v.tax = f.elements.tax.checked;
      if (!v.tax) ['taxName', 'taxId', 'taxBranch', 'taxAddress'].forEach(k => delete v[k]);
      const key = JSON.stringify([clean(), code, method, v]); if (key !== idemKey) { idemKey = key; idem = DB.token(); }
      const p = { items: clean(), code, customer: v, method, expected: q.total, idem }, b = $('#coB'); b.disabled = true;
      const fail = m => { $('#coErr').textContent = m; b.disabled = false; };
      try {
        if (DB.remote && method === 'card') p.card = await cardToken(q.total);
        const r = await DB.checkout(st, p);
        if (r.order.pay === 'failed') { idem = null; idemKey = ''; }
        else { cart = []; code = ''; saveCart(); }
        history.replaceState(null, '', `#track=${r.order.no}.${r.order.token}`);
        if (r.authorizeUri && /^https:\/\//.test(r.authorizeUri)) { location.href = r.authorizeUri; return; }
        showOrder(r.order);
      } catch (x) { fail(x.message || 'สั่งซื้อไม่สำเร็จ กรุณาลองใหม่'); }
    });
  }
  function cardToken(total) { // ฟอร์มของ Omise เท่านั้นที่รับเลขบัตร
    return new Promise((ok, no) => {
      const go = () => { dlg.close(); OmiseCard.configure({ publicKey: C.omisePublicKey, currency: 'thb', frameLabel: st.business.name }); let done = false; OmiseCard.open({ amount: Math.round(total * 100), currency: 'THB', defaultPaymentMethod: 'credit_card', onCreateTokenSuccess: t => { done = true; dlg.showModal(); ok(t); }, onFormClosed: () => { if (!done) { if (!dlg.open) dlg.showModal(); no(new Error('ยังไม่ได้กรอกข้อมูลบัตร')); } } }); };
      if (window.OmiseCard) return go();
      const s = document.createElement('script'); s.src = 'https://cdn.omise.co/omise.js'; s.onload = go; s.onerror = () => no(new Error('โหลดระบบชำระเงินไม่สำเร็จ')); document.head.append(s);
    });
  }

  /* ---------- order + tracking ---------- */
  const FLOW = ['pending', 'paid', 'prepress', 'printing', 'packing', 'shipped', 'done'];
  function showOrder(o) {
    const paid = o.pay === 'successful', url = `${location.origin === 'null' ? '' : location.origin}${location.pathname}#track=${o.no}.${o.token}`, at = FLOW.indexOf(o.status);
    if (paid) SATrack.purchase(o);
    open(`<h2>${paid ? 'ขอบคุณสำหรับคำสั่งซื้อของคุณ' : o.pay === 'failed' ? 'การชำระเงินไม่สำเร็จ' : o.pay === 'expired' ? 'การชำระเงินหมดอายุ' : o.pay === 'refunded' ? 'คืนเงินแล้ว' : 'รับคำสั่งซื้อแล้ว รอชำระเงิน'}</h2>
    ${o.demo ? '<p class="warn">คำสั่งซื้อทดลอง ไม่มีการเรียกเก็บเงินและไม่มีการจัดส่ง สถานะเปลี่ยนได้จากหน้าผู้ดูแลในเบราว์เซอร์เดียวกัน</p>' : ''}
    <div class="co" style="margin-top:20px"><div><p>เลขที่คำสั่งซื้อ</p><p class="big">${esc(o.no)}</p><p>การชำระเงิน: <b>${SA_PAY[o.pay] || esc(o.pay)}</b></p>
    ${o.qr && o.pay === 'pending' ? `<p style="margin:12px 0">สแกนด้วยแอปธนาคารเพื่อชำระ <b>${baht(o.total)}</b> หน้านี้จะอัปเดตเมื่อได้รับยอด</p><img class="qr" src="${esc(o.qr)}" alt="QR พร้อมเพย์สำหรับคำสั่งซื้อ ${esc(o.no)}">` : ''}
    ${o.method === 'bank' && o.pay === 'pending' && !o.demo ? `<div class="warn">โอนเข้า ${esc(st.bank.bank)} ${esc(st.bank.number)} ชื่อบัญชี ${esc(st.bank.name)} จำนวน ${baht(o.total)}<br><label class="fld"><span>แนบสลิป (JPG หรือ PNG ไม่เกิน 3 MB)</span><input type="file" id="slip" accept="image/jpeg,image/png"></label><p class="fine">สลิปใช้ประกอบการตรวจสอบ ร้านจะยืนยันเมื่อพบยอดในบัญชี</p></div>` : ''}
    ${['cancelled', 'refunded'].includes(o.status) ? `<p class="warn">${SA_STATUS[o.status]}</p>` : `<ol class="steps">${FLOW.map((s, i) => `<li class="${i <= at ? 'on' : ''}">${SA_STATUS[s]}</li>`).join('')}</ol>`}
    <p>จัดส่งโดยประมาณ <b>${day(o.dispatch)}</b></p>${o.tracking ? `<p>เลขพัสดุ <b>${esc(o.tracking)}</b></p>` : ''}
    <h3 style="margin-top:16px">ลิงก์ติดตามคำสั่งซื้อ</h3><p class="fine">เก็บลิงก์นี้ไว้เป็นส่วนตัว ผู้ที่มีลิงก์จะเห็นคำสั่งซื้อนี้ได้</p><p class="url" id="trkUrl">${esc(url)}</p>
    <div class="row" style="margin-top:12px"><button class="btn line" id="cpy">คัดลอกลิงก์</button><button class="btn" id="reo">สั่งแบบเดิมอีกครั้ง</button></div></div>
    <aside><h3>รายการสินค้า</h3><div>${o.items.map(i => itemRow(i, i.design, i.sizeInfo, i.price)).join('')}</div>${totals({ ...o, codeOk: o.code })}</aside></div>`);
    $('#cpy').onclick = async () => { try { await navigator.clipboard.writeText(url); toast('คัดลอกลิงก์แล้ว'); } catch { getSelection().selectAllChildren($('#trkUrl')); toast('เลือกลิงก์ไว้แล้ว กดคัดลอกได้เลย'); } };
    $('#reo').onclick = () => reorder(o);
    if ($('#slip')) $('#slip').onchange = e => { const f = e.target.files[0]; if (!f) return; if (f.size > 3e6) return toast('ไฟล์ใหญ่เกิน 3 MB'); const r = new FileReader(); r.onload = async () => { try { await DB.slip(o.no, o.token, r.result); toast('ส่งสลิปแล้ว รอร้านตรวจสอบ'); } catch (x) { toast(x.message); } }; r.readAsDataURL(f); };
    clearInterval(poll);
    if (DB.remote && o.pay === 'pending' && o.method !== 'bank') poll = setInterval(async () => { try { const n = await DB.track(o.no, o.token); if (n.pay !== o.pay) showOrder(n); } catch { } }, 6000);
  }
  function reorder(o) {
    let n = 0; for (const i of o.items) if (byCode(i.code)) { cart.push({ id: DB.token().slice(0, 12), code: i.code, size: i.size, qty: i.qty, custom: i.custom, approved: false }); n++; }
    saveCart(); dlg.close(); toast(n ? 'เพิ่มแบบเดิมแล้ว ใช้ราคาปัจจุบัน' : 'ลายเดิมไม่เปิดขายแล้ว'); openCart();
  }
  function trackForm(err = '', v = '') {
    open(`<h2>ติดตามคำสั่งซื้อ</h2><form id="trF" class="stack" style="max-width:520px"><p>วางลิงก์ติดตามที่ได้รับหลังสั่งซื้อ</p><label class="fld"><span>ลิงก์ติดตาม</span><input name="u" value="${esc(v)}" required></label><p class="err" role="alert">${esc(err)}</p><button class="btn">ดูสถานะ</button></form>`);
    $('#trF').onsubmit = e => { e.preventDefault(); const u = e.target.elements.u.value.trim(); loadTrack(u.includes('=') ? u.split('=').pop() : u); };
  }
  async function loadTrack(ref, re) {
    const [no, tk] = ref.split('.'); open('<p>กำลังโหลดคำสั่งซื้อ…</p>');
    try { if (!/^ST-[\w-]+$/.test(no) || !tk) throw new Error('ลิงก์ติดตามไม่ถูกต้อง'); const o = await DB.track(no, tk); re ? reorder(o) : showOrder(o); } catch (e) { trackForm(e.message); }
  }

  /* ---------- content ---------- */
  const fill = t => String(t).replace(/\{(\w+)\}/g, (m, k) => ({ material: `${st.material.name} ${st.material.note}`, claim: st.material.claimApproved && st.material.claim ? st.material.claim : 'อยู่ระหว่างทดสอบวัสดุจริง ร้านจะระบุคุณสมบัติกันน้ำเมื่อผลทดสอบได้รับการยืนยันแล้ว', minqty: num(firstQty), readyDays: st.production.readyDays, customDays: st.production.customDays })[k] ?? m);
  function drawContent() {
    $('#info').innerHTML = st.info.map(i => `<div><dt>${esc(i.t)}</dt><dd>${esc(fill(i.b))}</dd></div>`).join('');
    const rv = st.reviews.filter(r => r.on && r.verified);
    $('#reviews').innerHTML = rv.length ? `<div class="rv">${rv.map(r => `<figure style="margin:0">${r.photo ? `<img src="${esc(r.photo)}" alt="ภาพจากลูกค้า ${esc(r.name)}" loading="lazy">` : ''}<blockquote style="margin:0">${esc(r.text)}</blockquote><figcaption class="fine">${esc(r.name)} · ผู้ซื้อที่ยืนยันแล้ว</figcaption></figure>`).join('')}</div>` : '<p>ยังไม่มีรีวิว เราจะแสดงเฉพาะความเห็นและภาพจากผู้ที่สั่งซื้อจริงเท่านั้น</p>';
    $('#faqList').innerHTML = st.faq.map(f => `<details><summary>${esc(f.q)}</summary><p>${esc(fill(f.a))}</p></details>`).join('');
    const b = st.business, url = (v, base) => /^https:\/\//.test(v) ? v : base + encodeURIComponent(v.replace(/^@/, ''));
    $('#contact').innerHTML = [['LINE', b.line, v => url(v, 'https://line.me/R/ti/p/%40')], ['Instagram', b.instagram, v => url(v, 'https://www.instagram.com/')], ['Facebook', b.facebook, v => url(v, 'https://www.facebook.com/')], ['อีเมล', b.email, v => 'mailto:' + v], ['โทร', b.phone, v => 'tel:' + v.replace(/[^\d+]/g, '')], ['ที่อยู่', b.address]].map(([t, v, h]) => `<li>${t}: ${v ? h ? `<a href="${esc(h(v))}">${esc(v)}</a>` : esc(v) : '<span class="tbc">รอข้อมูลจากร้าน</span>'}</li>`).join('');
    $('#links').innerHTML = Object.entries(st.policies).map(([k, p]) => `<li><button class="lnk" data-policy="${k}">${esc(p.t)}</button></li>`).join('') + (viaLine ? '' : '<li><button class="lnk" data-track>ติดตามคำสั่งซื้อ</button></li>') + '<li><button class="lnk" data-privacy>ตั้งค่าความเป็นส่วนตัว</button></li>';
  }

  /* ---------- global events ---------- */
  document.addEventListener('click', e => {
    const t = e.target.closest('button,a'); if (!t) return; const d = t.dataset;
    if (d.filter) { filter = d.filter; drawGrid(); }
    if (d.fav) { fav.has(d.fav) ? fav.delete(d.fav) : fav.add(d.fav); DB.set(DB.K.fav, [...fav]); drawGrid(); $(`[data-fav="${CSS.escape(d.fav)}"]`)?.focus({ preventScroll: true }); }
    if (d.select) { SATrack.track('view_item', { items: [{ item_id: d.select }] }); S.edit = null; if (d.isize) S.size = d.isize; pick(d.select); }
    if (d.add) { const x = byCode(d.add); choose(x, d.isize); }
    if (d.addnow) { dlg.close(); addReady(byCode(d.addnow), d.isize); }
    if (d.pick) pick(d.pick, false);
    if (d.choose) choose(byCode(d.choose), d.isize);
    if (d.view) { S.view = d.view; drawPreview(); }
    if (d.msg) { clearMiss(); S.msg = d.msg; S.approved = false; $('#cMsg').value = d.msg; begin(); drawPreview(); drawOut(); }
    if (d.size) { szSel = d.size; drawSizes(); }
    if (d.del) { cart = cart.filter(c => c.id !== d.del); if (S.edit === d.del) { S.edit = null; drawOut(); } saveCart(); drawCart(); }
    if (d.edit) { const i = cart.find(c => c.id === d.edit); Object.assign(S, { edit: i.id, mode: 'custom', size: i.size, qty: i.qty, ...i.custom }); cartDlg.close(); pick(i.code); }
    if ('goshop' in d) { cartDlg.close(); $('#shop').scrollIntoView(); }
    if ('custom' in d) { S.mode = 'custom'; drawCz(); }
    if (d.policy) { const p = st.policies[d.policy]; open(`<h2>${esc(p.t)}</h2><p class="pre">${esc(p.b)}</p>`); }
    if ('track' in d) trackForm();
    if ('privacy' in d) { if (SATrack.configured) $('#consent').hidden = false; else open('<h2>ตั้งค่าความเป็นส่วนตัว</h2><p>ขณะนี้เว็บไซต์ไม่ได้เปิดใช้คุกกี้วัดผลหรือโฆษณา ตะกร้าและลายที่ชอบเก็บไว้ในเบราว์เซอร์ของคุณเท่านั้น</p>'); }
    if (d.consent) { $('#consent').hidden = true; SATrack.choose(d.consent); }
    if (t.id === 'cartBtn') openCart();
    if (t.id === 'goCo') viaLine ? lineOrder(t) : checkout();
    if (t.id === 'menuBtn') { const o = $('#nav').classList.toggle('open'); t.setAttribute('aria-expanded', o); }
    if (t.closest('#nav')) { $('#nav').classList.remove('open'); $('#menuBtn').setAttribute('aria-expanded', 'false'); }
  });
  function route() {
    const ct = location.hash.match(/^#cart=([\w-]+)$/); if (ct) return takeCart(ct[1]);
    const m = location.hash.match(/^#(track|reorder|design)(?:=(.+))?$/); if (!m) return;
    if (m[1] === 'design') { const c = decodeURIComponent(m[2] || ''); if (byCode(c)) choose(byCode(c)); } else m[2] ? loadTrack(decodeURIComponent(m[2]), m[1] === 'reorder') : trackForm();
  }

  drawGrid(); drawCz(); drawSizes(); drawIdeas(); drawContent(); saveCart();
  if (SATrack.configured && !SATrack.consent()) $('#consent').hidden = false;
  window.addEventListener('hashchange', route); route();
  // วาดใหม่เมื่อฟอนต์มาครบ เพื่อให้การวัดขนาดตัวอักษรแม่นยำ
  let ft; document.fonts.addEventListener('loadingdone', () => { clearTimeout(ft); ft = setTimeout(() => { drawGrid(); drawPreview(); drawStrip(); drawSizes(); drawIdeas(); if (document.activeElement?.id !== 'appr') drawOut(); }, 80); });
})();
