(async function () {
  'use strict';
  const $ = s => document.querySelector(s), esc = SASticker.esc, DB = SAStore, A = DB.admin;
  const baht = n => '฿' + Number(n || 0).toLocaleString('th-TH', { maximumFractionDigits: 2 }), num = n => Number(n || 0).toLocaleString('th-TH');
  const date = d => new Date(d).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: '2-digit' });
  const toast = m => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove('on'), 2800); };
  let st, pv, orders = [], tab = 'home', oFilter = 'all';

  $('#mode').textContent = DB.remote ? 'เชื่อมต่อเซิร์ฟเวอร์แล้ว' : 'โหมดสาธิต: ไม่มีระบบล็อกอิน เพราะข้อมูลอยู่ในเบราว์เซอร์เครื่องนี้เท่านั้น ห้ามใช้เก็บข้อมูลลูกค้าจริง';
  const dlg = $('#dlg'), open = h => { $('#dlgBody').innerHTML = h; if (!dlg.open) dlg.showModal(); dlg.scrollTop = 0; };
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('[data-close]')) dlg.close(); });
  dlg.addEventListener('close', () => draw());

  /* ช่องกรอกผูกกับข้อมูลด้วย path เช่น st.shipping.flat */
  const root = () => ({ st, pv });
  const at = p => p.split('|').reduce((o, k) => o?.[k], root());
  const put = (p, v) => { const k = p.split('|'), l = k.pop(); k.reduce((o, x) => o[x] ??= {}, root())[l] = v; };
  const inp = (p, t, type = 'text', a = '') => type === 'check' ? `<label class="check"><input type="checkbox" data-p="${esc(p)}" ${at(p) ? 'checked' : ''}><span>${t}</span></label>`
    : `<label class="fld"><span>${t}</span>${type === 'area' ? `<textarea rows="4" data-p="${esc(p)}">${esc(at(p))}</textarea>` : `<input type="${type}" data-p="${esc(p)}" value="${esc(at(p))}" ${a}>`}</label>`;
  const cell = (p, a = '') => `<input type="number" min="0" step="any" data-p="${esc(p)}" value="${esc(at(p))}" aria-label="${esc(a)}">`;
  const sel = (p, t, os) => `<label class="fld"><span>${t}</span><select data-p="${esc(p)}">${os.map(([v, l]) => `<option value="${esc(v)}" ${v === at(p) ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></label>`;
  let queue = Promise.resolve(), timer, dirty = new Set();
  function save(w) {
    dirty.add(w); clearTimeout(timer);
    timer = setTimeout(() => { const d = dirty; dirty = new Set(); queue = queue.then(async () => { if (d.has('st')) await A.saveStore(st); if (d.has('pv')) await A.savePrivate(pv); toast('บันทึกแล้ว'); }).catch(e => toast('บันทึกไม่สำเร็จ: ' + e.message)); }, 350);
  }
  document.addEventListener('change', e => {
    const p = e.target.dataset.p; if (!p) return;
    const t = e.target.type, v = t === 'checkbox' ? e.target.checked : t === 'number' ? (e.target.value === '' ? null : +e.target.value) : e.target.value;
    if (t === 'number' && v != null && !(v >= 0)) { toast('ต้องเป็นตัวเลขตั้งแต่ 0 ขึ้นไป'); e.target.value = at(p) ?? ''; return; }
    if (/designs\|\d+\|code$/.test(p) && (!/^[A-Z0-9-]{2,12}$/.test(v) || st.designs.some((d, i) => d.code === v && i !== +p.split('|')[2]))) { toast('รหัสต้องไม่ซ้ำ ใช้ A–Z ตัวเลข และขีด'); e.target.value = at(p); return; }
    put(p, v); save(p.slice(0, 2)); if ($('#dPrev')) drawPrev();
  });

  /* ---------- หน้าแต่ละแท็บ ---------- */
  const T = {
    home: ['ภาพรวม', () => {
      const paid = orders.filter(o => o.pay === 'successful'), sum = paid.reduce((a, o) => a + o.total, 0), by = {}; let cu = 0, re = 0;
      paid.forEach(o => o.items.forEach(i => { by[i.code] = (by[i.code] || 0) + i.price; i.custom ? cu += i.price : re += i.price; }));
      const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 8), mx = top[0]?.[1] || 1;
      const todo = [[st.status.pricesConfirmed, 'ยืนยันราคาขายจริง', 'price'], [st.status.policiesConfirmed, 'เขียนและยืนยันนโยบายทั้งหมด', 'content'], [st.material.claimApproved, 'ทดสอบวัสดุและอนุมัติข้อความคุณสมบัติ', 'shop'], [!!(st.business.email && (st.business.line || st.business.phone)), 'กรอกข้อมูลติดต่อร้าน', 'shop'], [DB.remote, 'เชื่อมต่อฐานข้อมูลและ Omise (ดู README)', null]].filter(x => !x[0]);
      return `<div class="kp"><div>ยอดขายที่ชำระแล้ว<b>${baht(sum)}</b></div><div>ออเดอร์ที่ชำระแล้ว<b>${paid.length}</b></div><div>รอชำระเงิน<b>${orders.filter(o => o.pay === 'pending' && o.status !== 'cancelled').length}</b></div><div>เฉลี่ยต่อออเดอร์<b>${baht(paid.length ? sum / paid.length : 0)}</b></div></div>
      <h3>ยอดขายตามลาย</h3>${top.length ? `<div class="bx">${top.map(([c, v]) => `<div class="mbar"><span>${esc(c)}</span><i style="width:${v / mx * 100}%"></i><span>${baht(v)}</span></div>`).join('')}<p class="fine">แบบสำเร็จรูป ${baht(re)} · แบบใส่ชื่อร้าน ${baht(cu)} (ก่อนส่วนลดและค่าส่ง)</p></div>` : '<p>ยังไม่มีออเดอร์ที่ชำระเงินแล้ว</p>'}
      ${todo.length ? `<h3>ต้องทำก่อนเปิดขายจริง</h3><div class="bx">${todo.map(x => `<p>${x[2] ? `<button class="lnk" data-tab="${x[2]}">${x[1]}</button>` : x[1]}</p>`).join('')}</div>` : ''}`;
    }],
    orders: ['ออเดอร์', () => {
      const l = orders.filter(o => oFilter === 'all' || o.status === oFilter);
      return `<div class="bar2"><select id="oF" style="width:auto" aria-label="กรองสถานะ"><option value="all">ทุกสถานะ</option>${Object.entries(SA_STATUS).map(([k, v]) => `<option value="${k}" ${k === oFilter ? 'selected' : ''}>${v}</option>`).join('')}</select><button class="btn line" data-do="csv">ส่งออก CSV</button><button class="btn line" data-do="jobs">ใบสั่งผลิตที่ชำระแล้ว</button></div>
      ${l.length ? `<div class="tw"><table class="t"><thead><tr><th>เลขที่</th><th>วันที่</th><th>ลูกค้า</th><th>รายการ</th><th class="n">ยอด</th><th>ชำระเงิน</th><th>สถานะ</th></tr></thead><tbody>${l.map(o => `<tr data-order="${esc(o.no)}"><td><button class="lnk">${esc(o.no)}</button></td><td>${date(o.created)}</td><td>${esc(o.customer.name)}</td><td>${o.items.length}</td><td class="n">${baht(o.total)}</td><td>${SA_PAY[o.pay]}</td><td>${SA_STATUS[o.status]}</td></tr>`).join('')}</tbody></table></div>` : '<p>ยังไม่มีออเดอร์ในสถานะนี้ ลองสั่งซื้อจากหน้าร้านเพื่อทดสอบขั้นตอนทั้งหมดได้</p>'}`;
    }],
    designs: ['ลายสติกเกอร์', () => `<div class="bar2"><button class="btn" data-do="newDesign">เพิ่มลาย</button></div><div class="dl">${st.designs.map((d, i) => `<button data-design="${i}" class="${d.on ? '' : 'off'}">${SASticker.render(d, { store: st }).svg}<span><b>${esc(d.name)}</b><br>${esc(d.code)}${d.on ? '' : ' (ซ่อน)'}<br><span class="fine">${d.stock == null ? 'ไม่จำกัดสต็อก' : 'เหลือ ' + num(d.stock)}</span></span></button>`).join('')}</div>`],
    cols: ['คอลเลกชัน', () => `<p class="lead">คอลเลกชันที่ไม่มีลายเปิดขายจะไม่แสดงหน้าร้าน แม้จะเปิดไว้</p>${st.collections.map((c, i) => `<div class="bx"><div class="gx">${inp(`st|collections|${i}|name`, 'ชื่อ')}${inp(`st|collections|${i}|th`, 'คำอธิบาย')}${sel(`st|collections|${i}|scene`, 'ภาพบรรจุภัณฑ์', [['kraft', 'กล่องคราฟต์'], ['glassine', 'ซองกระดาษแก้ว'], ['tissue', 'ห่อทิชชู่']])}</div>${inp(`st|collections|${i}|on`, `เผยแพร่ (มี ${st.designs.filter(d => d.col === c.id && d.on).length} ลายที่เปิดขาย)`, 'check')}</div>`).join('')}<button class="btn line" data-do="newCol">เพิ่มคอลเลกชัน</button>`],
    price: ['ราคา', () => `${st.status.pricesConfirmed ? '' : '<p class="warn">ราคาตอนนี้เป็นตัวอย่าง หน้าร้านจะแจ้งลูกค้าไว้จนกว่าจะยืนยัน</p>'}<h3>ราคาต่อแพ็ก (บาท)</h3><div class="tw"><table class="t"><thead><tr><th>ขนาด</th>${st.quantities.map(q => `<th>${num(q.n)} ดวง</th>`).join('')}</tr></thead><tbody>${st.sizes.map(s => `<tr><td>${esc(s.label)}</td>${st.quantities.map(q => `<td>${cell(`st|prices|${s.id}|${q.n}`, s.label + ' ' + q.n)}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="fine">ตั้งราคาเฉพาะลายได้ในหน้าแก้ไขลาย</p>
      <h3>ค่าใส่ชื่อร้าน (บาทต่อแพ็ก)</h3><div class="gx">${inp('st|fees|name', 'เฉพาะชื่อร้าน', 'number', 'min="0"')}${inp('st|fees|full', 'ชื่อร้านและ Instagram หรือข้อความ', 'number', 'min="0"')}</div>${inp('st|status|pricesConfirmed', 'ฉันตรวจแล้วว่าราคาทั้งหมดเป็นราคาขายจริง', 'check')}`],
    sizes: ['ขนาดและจำนวน', () => `<h3>ขนาด</h3><div class="tw"><table class="t"><thead><tr><th>ชื่อ</th><th>กว้าง (มม.)</th><th>สูง (มม.)</th><th>เปิดขาย</th></tr></thead><tbody>${st.sizes.map((s, i) => `<tr><td><input data-p="st|sizes|${i}|label" value="${esc(s.label)}" aria-label="ชื่อขนาด"></td><td>${s.w}</td><td>${s.h}</td><td><input type="checkbox" data-p="st|sizes|${i}|on" ${s.on ? 'checked' : ''} aria-label="เปิดขาย ${esc(s.label)}"></td></tr>`).join('')}</tbody></table></div>
      <form class="bar2" id="nSize"><select name="shape" style="width:auto" aria-label="รูปทรง"><option value="round">กลม</option><option value="square">สี่เหลี่ยม</option><option value="heart">หัวใจ</option><option value="oval">วงรี</option><option value="rect">แบบยาว</option></select><input name="w" type="number" min="10" max="300" placeholder="กว้าง มม." required style="width:130px" aria-label="กว้าง"><input name="h" type="number" min="10" max="300" placeholder="สูง มม. (แบบยาว)" style="width:170px" aria-label="สูง"><button class="btn line">เพิ่มขนาด</button></form>
      <h3>จำนวนต่อแพ็ก</h3><div class="tw"><table class="t"><thead><tr><th>จำนวน</th><th>ชื่อแพ็ก</th><th>เปิดขาย</th></tr></thead><tbody>${st.quantities.map((q, i) => `<tr><td>${num(q.n)}</td><td><input data-p="st|quantities|${i}|name" value="${esc(q.name)}" aria-label="ชื่อแพ็ก"></td><td><input type="checkbox" data-p="st|quantities|${i}|on" ${q.on ? 'checked' : ''} aria-label="เปิดขาย ${q.n}"></td></tr>`).join('')}</tbody></table></div>
      <form class="bar2" id="nQty"><input name="n" type="number" min="1" placeholder="จำนวนดวง" required style="width:150px" aria-label="จำนวนดวง"><button class="btn line">เพิ่มจำนวน</button></form>
      <h3>ขั้นต่ำของตัวอักษร (มม.)</h3><div class="gx">${inp('st|limits|minLatin', 'อังกฤษ', 'number')}${inp('st|limits|minThai', 'ไทย', 'number')}${inp('st|limits|nameMax', 'ชื่อร้านยาวสุด (ตัวอักษร)', 'number')}${inp('st|limits|messageMax', 'ข้อความยาวสุด (ตัวอักษร)', 'number')}</div>
      <h3>สีที่ลูกค้าเลือกได้</h3>${st.palettes.map((p, i) => `<div class="bx gx">${inp(`st|palettes|${i}|name`, 'ชื่อสี')}${inp(`st|palettes|${i}|bg`, 'พื้น', 'color')}${inp(`st|palettes|${i}|ink`, 'ตัวอักษร', 'color')}${sel(`st|palettes|${i}|tone`, 'กลุ่ม', [['soft', 'อ่อนละมุน'], ['bright', 'สดใส'], ['deep', 'เข้ม']])}${inp(`st|palettes|${i}|on`, 'เปิดใช้', 'check')}</div>`).join('')}`],
    ship: ['ผลิตและจัดส่ง', () => `<h3>ค่าจัดส่ง</h3><div class="gx">${inp('st|shipping|flat', 'ค่าส่งต่อออเดอร์ (บาท)', 'number')}${inp('st|shipping|freeFrom', 'ส่งฟรีเมื่อยอดถึง (เว้นว่าง = ไม่มี)', 'number')}</div><h3>เวลาและกำลังผลิต</h3><div class="gx">${inp('st|production|readyDays', 'แบบสำเร็จรูป (วันทำการ)', 'number')}${inp('st|production|customDays', 'แบบใส่ชื่อร้าน (วันทำการ)', 'number')}${inp('st|production|capacityPerDay', 'กำลังผลิตต่อวัน (ดวง)', 'number', 'min="1"')}${inp('st|production|queued', 'งานค้างในคิวตอนนี้ (ดวง)', 'number')}</div>
      <h3>แม่แบบงานพิมพ์</h3><div class="gx">${inp('pv|print|bleed', 'Bleed (มม.)', 'number')}${inp('pv|print|safe', 'ระยะปลอดภัย (มม.)', 'number')}${inp('pv|print|cutName', 'ชื่อเส้นตัด (spot color)')}${inp('pv|print|profile', 'สเปกสี / โปรไฟล์')}</div>`],
    disc: ['โค้ดส่วนลด', () => `${pv.discounts.map((d, i) => `<div class="bx"><div class="gx">${inp(`pv|discounts|${i}|code`, 'โค้ด')}${sel(`pv|discounts|${i}|type`, 'ชนิด', [['pct', 'เปอร์เซ็นต์'], ['fix', 'บาท']])}${inp(`pv|discounts|${i}|value`, 'มูลค่า', 'number')}${inp(`pv|discounts|${i}|min`, 'ยอดขั้นต่ำ (บาท)', 'number')}</div>${inp(`pv|discounts|${i}|on`, 'เปิดใช้', 'check')}<button class="lnk" data-rm="pv|discounts|${i}">ลบ</button></div>`).join('') || '<p>ยังไม่มีโค้ด</p>'}<button class="btn line" data-do="newDisc">เพิ่มโค้ด</button>`],
    rev: ['รีวิว', () => `<p class="lead">เพิ่มเฉพาะรีวิวจากผู้ซื้อจริงที่อนุญาตให้เผยแพร่ ต้องระบุเลขที่ออเดอร์ที่ชำระแล้ว</p>${st.reviews.map((r, i) => `<div class="bx"><p><b>${esc(r.name)}</b> <span class="fine">ผู้ซื้อที่ยืนยันแล้ว</span></p><p>${esc(r.text)}</p>${inp(`st|reviews|${i}|on`, 'เผยแพร่', 'check')}<button class="lnk" data-rm="st|reviews|${i}">ลบ</button></div>`).join('')}
      <form id="nRev" class="bx stack"><div class="gx"><label class="fld"><span>เลขที่ออเดอร์</span><input name="no" required></label><label class="fld"><span>ชื่อที่แสดง</span><input name="name" required></label></div><label class="fld"><span>ข้อความรีวิว</span><textarea name="text" required rows="3"></textarea></label><label class="fld"><span>รูปจากลูกค้า (ไม่บังคับ)</span><input type="file" name="photo" accept="image/*"></label><button class="btn line">เพิ่มรีวิว</button></form>`],
    content: ['เนื้อหาและนโยบาย', () => `<h3>นโยบาย</h3>${Object.keys(st.policies).map(k => `<div class="bx">${inp(`st|policies|${k}|t`, 'หัวข้อ')}${inp(`st|policies|${k}|b`, 'เนื้อหา', 'area')}</div>`).join('')}${inp('st|status|policiesConfirmed', 'นโยบายทั้งหมดได้รับการยืนยันจากเจ้าของร้านแล้ว', 'check')}
      <h3>คำถามที่พบบ่อย</h3>${st.faq.map((f, i) => `<div class="bx">${inp(`st|faq|${i}|q`, 'คำถาม')}${inp(`st|faq|${i}|a`, 'คำตอบ', 'area')}<button class="lnk" data-rm="st|faq|${i}">ลบ</button></div>`).join('')}<button class="btn line" data-do="newFaq">เพิ่มคำถาม</button><p class="fine">ใช้ {minqty} {readyDays} {customDays} {claim} เพื่อดึงค่าปัจจุบันของร้านมาแสดง</p>
      <h3>เรื่องที่ควรรู้ก่อนสั่ง</h3>${st.info.map((f, i) => `<div class="bx">${inp(`st|info|${i}|t`, 'หัวข้อ')}${inp(`st|info|${i}|b`, 'เนื้อหา', 'area')}</div>`).join('')}`],
    shop: ['ข้อมูลร้าน', () => `<div class="gx">${[['legal', 'ชื่อผู้ประกอบการ / บริษัท'], ['taxId', 'เลขประจำตัวผู้เสียภาษี'], ['phone', 'โทรศัพท์'], ['email', 'อีเมล'], ['line', 'LINE (ลิงก์แอดไลน์ https://… ใช้กับปุ่มสั่งซื้อ)'], ['instagram', 'Instagram'], ['facebook', 'Facebook'], ['address', 'ที่อยู่']].map(([k, t]) => inp(`st|business|${k}`, t)).join('')}</div>
      <h3>วัสดุ</h3><div class="gx">${inp('st|material|name', 'ชื่อวัสดุ')}${inp('st|material|note', 'คำอธิบาย')}${inp('st|material|claim', 'ข้อความคุณสมบัติ เช่น การกันน้ำ')}</div>${inp('st|material|claimApproved', 'ทดสอบวัสดุจริงแล้ว อนุมัติให้แสดงข้อความคุณสมบัติ', 'check')}
      <h3>บัญชีธนาคาร</h3><div class="gx">${inp('st|bank|bank', 'ธนาคาร')}${inp('st|bank|name', 'ชื่อบัญชี')}${inp('st|bank|number', 'เลขบัญชี')}</div>${inp('st|bank|on', 'เปิดรับโอนผ่านธนาคาร', 'check')}
      <h3>เผยแพร่และสำรองข้อมูล</h3>${DB.remote ? '' : '<p>การแก้ไขในโหมดสาธิตเห็นเฉพาะเบราว์เซอร์นี้ หากต้องการให้ลูกค้าทุกคนเห็น ให้ดาวน์โหลด store.json แล้ววางแทนไฟล์ data/store.json ใน GitHub</p>'}<div class="bar2"><button class="btn" data-do="export">ดาวน์โหลด store.json</button><label class="btn line">นำเข้า store.json<input type="file" id="imp" accept="application/json" class="vh"></label>${DB.remote ? '' : '<button class="btn line" data-do="reset">ล้างการแก้ไขในเบราว์เซอร์นี้</button>'}</div>`]
  };

  function draw() {
    $('#tabs').innerHTML = Object.entries(T).map(([k, v]) => `<button data-tab="${k}" ${k === tab ? 'aria-current="page"' : ''}>${v[0]}</button>`).join('');
    $('#main').innerHTML = `<h2>${T[tab][0]}</h2>` + T[tab][1]();
  }

  /* ---------- แก้ไขลาย ---------- */
  let dI = -1;
  const drawPrev = () => { const d = st.designs[dI]; if (d && $('#dPrev')) $('#dPrev').innerHTML = SASticker.render(d, { store: st }).svg + (d.rect ? '<br>' + SASticker.render(d, { store: st, size: st.sizes.find(s => s.shape === 'rect') }).svg : ''); };
  function editDesign(i) {
    dI = i; const d = st.designs[i], p = `st|designs|${i}|`; d.priceOverride ??= {};
    const fonts = [['light', 'เรียบ บาง'], ['sans', 'เรียบ หนา'], ['serif', 'เซริฟ'], ['serifi', 'เซริฟ เอียง'], ['bold', 'หนาพิเศษ']];
    open(`<h2>${esc(d.name)}</h2><div class="two"><div class="stack"><div class="gx">${inp(p + 'code', 'รหัส')}${inp(p + 'name', 'ชื่อลาย')}${sel(p + 'col', 'คอลเลกชัน', st.collections.map(c => [c.id, c.name]))}${inp(p + 'stock', 'สต็อก (ดวง) เว้นว่าง = ไม่จำกัด', 'number')}</div>
      ${inp(p + 'on', 'เปิดขาย', 'check')}${inp(p + 'custom', 'ใส่ชื่อร้านได้', 'check')}
      <div class="gx">${inp(p + 'bg', 'สีพื้น', 'color')}${inp(p + 'ink', 'สีตัวอักษร', 'color')}${sel(p + 'ring', 'เส้นขอบ', [['none', 'ไม่มี'], ['thin', 'ขอบบาง'], ['inset', 'เส้นใน'], ['double', 'เส้นคู่']])}${inp(p + 'small', 'ข้อความเล็ก')}</div>
      ${d.lines.map((l, k) => `<div class="gx">${inp(`${p}lines|${k}|t`, 'บรรทัด ' + (k + 1))}${sel(`${p}lines|${k}|f`, 'ตัวอักษร', fonts)}${inp(`${p}lines|${k}|s`, 'ขนาด', 'number')}${inp(`${p}lines|${k}|y`, 'ตำแหน่งแนวตั้ง', 'number')}</div>`).join('')}
      <div class="bar2">${d.lines.length < 3 ? '<button class="btn line" data-do="addLine">เพิ่มบรรทัด</button>' : ''}${d.lines.length > 1 ? '<button class="btn line" data-do="delLine">ลบบรรทัดสุดท้าย</button>' : ''}</div></div>
      <div class="stack"><div id="dPrev" style="max-width:260px"></div><fieldset><legend>ขนาดที่ใช้ได้</legend>${st.sizes.map(s => `<label class="check"><input type="checkbox" data-dsize="${s.id}" ${d.sizes.includes(s.id) ? 'checked' : ''} ${s.shape === 'rect' && !d.rect ? 'disabled' : ''}><span>${esc(s.label)}</span></label>`).join('')}</fieldset>
      ${d.rect ? `<div class="gx">${inp(p + 'rect|t', 'ข้อความแบบยาว')}${inp(p + 'rect|bg', 'สีพื้น', 'color')}${inp(p + 'rect|ink', 'สีตัวอักษร', 'color')}</div>` : '<button class="btn line" data-do="addRect">เพิ่มแบบยาวสำหรับปิดกล่อง</button>'}
      <fieldset><legend>ภาพถ่ายสินค้า</legend><p class="fine">หากไม่ใส่ ระบบจะใช้ภาพจำลองจากลายจริง ภาพแรกแสดงในแกลเลอรี</p><div class="ph">${d.photos.map((x, k) => `<div><img src="${esc(x)}" alt=""><button class="lnk" data-rmph="${k}">ลบ</button></div>`).join('')}</div><input type="file" id="phF" accept="image/*" aria-label="อัปโหลดภาพสินค้า"></fieldset></div></div>
      <h3>ราคาเฉพาะลายนี้ (เว้นว่าง = ใช้ราคากลาง)</h3><div class="tw"><table class="t"><thead><tr><th>ขนาด</th>${st.quantities.map(q => `<th>${num(q.n)}</th>`).join('')}</tr></thead><tbody>${st.sizes.filter(s => d.sizes.includes(s.id)).map(s => `<tr><td>${esc(s.label)}</td>${st.quantities.map(q => `<td>${cell(`${p}priceOverride|${s.id}:${q.n}`, s.label + ' ' + q.n)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
      <div class="gx" style="margin-top:14px">${inp(p + 'feeOverride|name', 'ค่าใส่ชื่อ เฉพาะลายนี้', 'number')}${inp(p + 'feeOverride|full', 'ค่าใส่ชื่อและข้อความ เฉพาะลายนี้', 'number')}</div>
      <div class="bar2"><button class="btn" data-close>เสร็จแล้ว</button><button class="lnk" data-do="delDesign">ลบลายนี้</button></div>`);
    drawPrev();
  }
  const shrink = (f, max = 900) => new Promise((ok, no) => { const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement('canvas'); c.width = i.width * k; c.height = i.height * k; c.getContext('2d').drawImage(i, 0, 0, c.width, c.height); URL.revokeObjectURL(u); ok(c.toDataURL('image/webp', .8)); }; i.onerror = () => no(new Error('อ่านไฟล์ภาพไม่ได้')); i.src = u; });

  /* ---------- ออเดอร์ ---------- */
  const CHECK = [['spell', 'ตัวสะกดตรงกับที่ลูกค้ายืนยัน'], ['size', 'ขนาดและจำนวนถูกต้อง'], ['bleed', 'Bleed ระยะปลอดภัย และเส้นตัดถูกต้อง'], ['color', 'ตรวจสีกับปรู๊ฟแล้ว'], ['font', 'ตรวจสระ วรรณยุกต์ และเตรียมแปลงฟอนต์เป็นเส้นแล้ว']];
  let cur;
  const mm = s => s.shape === 'round' ? `กลม Ø ${s.w} มม.` : s.shape === 'heart' ? `หัวใจ กว้าง ${s.w} มม.` : s.shape === 'oval' ? `วงรี ${s.w} × ${s.h} มม.` : `${s.w} × ${s.h} มม.`;
  const cText = c => c ? [c.name, c.ig && '@' + c.ig, c.msg].filter(Boolean).join(' · ') : 'แบบสำเร็จรูป';
  function orderView(no) {
    const o = cur = orders.find(x => x.no === no), c = o.customer, ready = o.pay === 'successful' && CHECK.every(k => o.checks?.[k[0]]);
    open(`<h2>${esc(o.no)}</h2>${o.demo ? '<p class="warn">ออเดอร์ทดลอง ไม่มีการรับเงินจริง</p>' : ''}<div class="two"><div class="stack">
      <div class="bx"><h3>ลูกค้า</h3><p>${esc(c.name)}<br>${esc(c.phone)} · ${esc(c.email)}<br>${esc([c.address, c.subdistrict, c.district, c.province, c.postcode].join(' '))}</p>${c.note ? `<p>หมายเหตุ: ${esc(c.note)}</p>` : ''}${c.tax ? `<p>ใบกำกับภาษี: ${esc(c.taxName)} ${esc(c.taxId)} ${esc(c.taxBranch || '')}<br>${esc(c.taxAddress)}</p>` : ''}</div>
      <div class="bx"><h3>รายการผลิต</h3>${o.items.map((i, k) => `<div class="oi" style="grid-template-columns:110px minmax(0,1fr)"><div>${SASticker.render(i.design, { size: i.sizeInfo, custom: i.custom, store: st }).svg}</div><div><b>${esc(i.code)} ${esc(i.design.name)}</b><small>${mm(i.sizeInfo)} · ${num(i.qty)} ดวง · ${esc(o.material)}</small><small>${esc(cText(i.custom))}</small>${i.approvedAt ? `<small>ลูกค้ายืนยันแบบ ${date(i.approvedAt)}</small>` : ''}<button class="lnk" data-art="${k}" ${ready ? '' : 'disabled'}>ดาวน์โหลดไฟล์พิมพ์ SVG</button></div></div>`).join('')}<p class="fine">${ready ? 'ไฟล์พิมพ์แยกจากภาพตัวอย่างลูกค้า ต้องแปลงฟอนต์เป็นเส้นก่อนส่งเครื่องพิมพ์' : 'ไฟล์พิมพ์จะเปิดให้ดาวน์โหลดเมื่อชำระเงินแล้วและตรวจครบทุกข้อ'}</p></div></div>
      <div class="stack"><div class="bx"><h3>ชำระเงิน: ${SA_PAY[o.pay]}</h3><p>${baht(o.total)} · ${{ promptpay: 'พร้อมเพย์', card: 'บัตร', bank: 'โอนธนาคาร' }[o.method]}</p>${o.pay === 'pending' && (o.demo || o.method === 'bank') ? `<button class="btn" data-do="markPaid">${o.demo ? 'จำลอง: ทำเครื่องหมายว่าชำระแล้ว' : 'พบยอดในบัญชีแล้ว ยืนยันการชำระ'}</button>` : ''}${o.pay === 'pending' && !o.demo && o.method !== 'bank' ? '<p class="fine">ระบบจะอัปเดตจาก Omise เท่านั้น</p>' : ''}${o.pay === 'successful' ? '<button class="lnk" data-do="markRefund">บันทึกว่าคืนเงินแล้ว</button>' : ''}</div>
      <div class="bx stack"><h3>การผลิต</h3><p>กำหนดส่ง ${date(o.dispatch)}</p><label class="fld"><span>สถานะ</span><select id="oS">${Object.entries(SA_STATUS).map(([k, v]) => `<option value="${k}" ${k === o.status ? 'selected' : ''}>${v}</option>`).join('')}</select></label><label class="fld"><span>เลขพัสดุ</span><input id="oT" value="${esc(o.tracking)}"></label><label class="fld"><span>หมายเหตุภายใน</span><textarea id="oN" rows="3">${esc(o.notes)}</textarea></label><button class="btn" data-do="saveOrder">บันทึก</button></div>
      <div class="bx"><h3>ตรวจก่อนพิมพ์</h3>${CHECK.map(([k, t]) => `<label class="check"><input type="checkbox" data-chk="${k}" ${o.checks?.[k] ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div>
      <button class="btn line" data-do="job">พิมพ์ใบสั่งผลิต</button></div></div>`);
  }
  async function upd(patch, msg = 'บันทึกแล้ว') { try { await A.updateOrder(cur, patch, st); toast(msg); orderView(cur.no); } catch (e) { toast(e.message); } }
  const dl = (name, data, type) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type })); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); };
  const csv = v => { v = String(v ?? ''); if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; return '"' + v.replace(/"/g, '""') + '"'; };
  function jobSheet(list) {
    const w = window.open('', '_blank'); if (!w) return toast('เบราว์เซอร์บล็อกหน้าต่างใหม่ กรุณาอนุญาต');
    w.document.write(`<!doctype html><html lang="th"><meta charset="utf-8"><title>ใบสั่งผลิต</title><link rel="stylesheet" href="${document.querySelector('link[href*=googleapis]').href}"><style>body{font:14px/1.6 'DM Sans','Noto Sans Thai',sans-serif;margin:24px;color:#222}section{break-after:page}table{width:100%;border-collapse:collapse}td,th{border:1px solid #222;padding:8px;text-align:left;vertical-align:top}svg{width:130px;height:auto}h1{font-size:22px}</style>${list.map(o => `<section><h1>ใบสั่งผลิต ${esc(o.no)}</h1><p>กำหนดส่ง ${date(o.dispatch)} · การชำระเงิน ${SA_PAY[o.pay]} · สถานะ ${SA_STATUS[o.status]}${o.demo ? ' · ออเดอร์ทดลอง' : ''}</p><table><tr><th>แบบ</th><th>รายละเอียด</th><th>ข้อความ</th></tr>${o.items.map(i => `<tr><td>${SASticker.render(i.design, { size: i.sizeInfo, custom: i.custom, store: st }).svg}</td><td>${esc(i.code)} ${esc(i.design.name)}<br>${mm(i.sizeInfo)}<br>${num(i.qty)} ดวง<br>${esc(o.material)}<br>Bleed ${pv.print.bleed} มม. / ปลอดภัย ${pv.print.safe} มม.</td><td>${esc(cText(i.custom))}</td></tr>`).join('')}</table><p>หมายเหตุ: ${esc(o.notes || '-')}</p><p>${CHECK.map(k => `${o.checks?.[k[0]] ? '☑' : '☐'} ${k[1]}`).join('<br>')}</p></section>`).join('')}`);
    w.document.close(); setTimeout(() => w.print(), 700);
  }

  const DO = {
    csv() { const h = ['เลขที่', 'วันที่', 'ชื่อ', 'โทร', 'อีเมล', 'ที่อยู่', 'รายการ', 'ยอดสินค้า', 'ส่วนลด', 'ค่าส่ง', 'รวม', 'วิธีชำระ', 'การชำระ', 'สถานะ', 'เลขพัสดุ']; dl('satiger-orders.csv', '\uFEFF' + [h, ...orders.map(o => [o.no, o.created, o.customer.name, o.customer.phone, o.customer.email, [o.customer.address, o.customer.subdistrict, o.customer.district, o.customer.province, o.customer.postcode].join(' '), o.items.map(i => `${i.code} ${i.sizeInfo.label} x${i.qty} ${cText(i.custom)}`).join(' | '), o.subtotal, o.discount, o.shipping, o.total, o.method, SA_PAY[o.pay], SA_STATUS[o.status], o.tracking])].map(r => r.map(csv).join(',')).join('\r\n'), 'text/csv;charset=utf-8'); },
    jobs() { const l = orders.filter(o => o.pay === 'successful' && ['paid', 'prepress', 'printing'].includes(o.status)); l.length ? jobSheet(l) : toast('ยังไม่มีงานที่ชำระแล้วรอผลิต'); },
    job() { jobSheet([cur]); },
    newDesign() { let n = 1; while (st.designs.some(d => d.code === 'NEW-' + n)) n++; st.designs.push({ code: 'NEW-' + n, col: st.collections[0].id, name: 'ลายใหม่', bg: '#FFE58A', ink: '#222222', ring: 'none', small: 'WITH LOVE', lines: [{ t: 'Thank you', f: 'serifi', s: 36, y: 106 }], rect: null, sizes: st.sizes.filter(s => s.shape !== 'rect').map(s => s.id), on: false, custom: true, stock: null, photos: [], priceOverride: {} }); save('st'); editDesign(st.designs.length - 1); },
    delDesign() { if (!confirm('ลบลายนี้ถาวร? ออเดอร์เดิมยังเก็บแบบไว้')) return; st.designs.splice(dI, 1); save('st'); dlg.close(); },
    addLine() { const l = st.designs[dI].lines; l.push({ ...l.at(-1), t: 'ข้อความ', y: Math.min(135, l.at(-1).y + 30) }); save('st'); editDesign(dI); },
    delLine() { st.designs[dI].lines.pop(); save('st'); editDesign(dI); },
    addRect() { const d = st.designs[dI]; d.rect = { t: d.lines.map(l => l.t).join(' '), f: 'serifi', bg: d.bg, ink: d.ink }; d.sizes = [...new Set([...d.sizes, ...st.sizes.filter(s => s.shape === 'rect').map(s => s.id)])]; save('st'); editDesign(dI); },
    newCol() { st.collections.push({ id: 'c' + Date.now(), no: '', name: 'คอลเลกชันใหม่', th: '', scene: 'kraft', on: false }); save('st'); draw(); },
    newDisc() { pv.discounts.push({ code: 'CODE' + (pv.discounts.length + 1), type: 'pct', value: 5, min: 0, on: false }); save('pv'); draw(); },
    newFaq() { st.faq.push({ q: 'คำถามใหม่', a: '' }); save('st'); draw(); },
    export() { dl('store.json', JSON.stringify(st, null, 1), 'application/json'); },
    reset() { if (confirm('ล้างการแก้ไขสินค้า ราคา และเนื้อหาในเบราว์เซอร์นี้? ออเดอร์ทดลองจะยังอยู่')) { A.resetDemo(); location.reload(); } },
    markPaid() { if (confirm(cur.demo ? 'จำลองว่าออเดอร์นี้ชำระเงินแล้ว?' : `ยืนยันว่าพบยอด ${baht(cur.total)} ในบัญชีธนาคารแล้ว?`)) upd({ pay: 'successful', status: 'paid' }); },
    markRefund() { if (confirm('บันทึกว่าคืนเงินแล้ว? ปุ่มนี้ไม่ได้โอนเงินคืน ต้องคืนผ่าน Omise หรือธนาคารก่อน')) upd({ pay: 'refunded', status: 'refunded' }); },
    saveOrder() {
      const s = $('#oS').value, prod = ['paid', 'prepress', 'printing', 'packing', 'shipped', 'done'];
      if (prod.includes(s) && cur.pay !== 'successful') return toast('ยังไม่ได้รับชำระเงิน จึงเริ่มผลิตไม่ได้');
      if (['printing', 'packing', 'shipped', 'done'].includes(s) && !CHECK.every(k => cur.checks?.[k[0]])) return toast('ตรวจก่อนพิมพ์ให้ครบทุกข้อก่อน');
      if (s === 'shipped' && !$('#oT').value.trim()) return toast('กรอกเลขพัสดุก่อน');
      upd({ status: s, tracking: $('#oT').value.trim(), notes: $('#oN').value });
    }
  };
  document.addEventListener('click', e => {
    const t = e.target.closest('button,[data-order]'); if (!t || t.disabled) return; const d = t.dataset;
    if (d.tab) { tab = d.tab; draw(); $('#main').focus(); }
    if (d.do) DO[d.do]();
    if (d.design) editDesign(+d.design);
    const row = e.target.closest('[data-order]'); if (row) orderView(row.dataset.order);
    if (d.rm) { if (!confirm('ลบรายการนี้?')) return; const k = d.rm.split('|'), i = +k.pop(); at(k.join('|')).splice(i, 1); save(k[0]); draw(); }
    if (d.rmph) { st.designs[dI].photos.splice(+d.rmph, 1); save('st'); editDesign(dI); }
    if (d.art) { const i = cur.items[+d.art]; dl(`${cur.no}_${i.code}_${i.size}_PRINT.svg`, SASticker.production(i.design, i.sizeInfo, i.custom, st, pv.print), 'image/svg+xml'); }
    if (t.id === 'out') { A.logout(); location.reload(); }
  });
  document.addEventListener('change', async e => {
    const t = e.target, d = t.dataset;
    if (t.id === 'oF') { oFilter = t.value; draw(); }
    if (d.chk) upd({ checks: { ...cur.checks, [d.chk]: t.checked } });
    if (d.dsize) { const x = st.designs[dI]; x.sizes = t.checked ? [...x.sizes, d.dsize] : x.sizes.filter(s => s !== d.dsize); save('st'); }
    if (t.id === 'phF' && t.files[0]) try { st.designs[dI].photos.push(await shrink(t.files[0])); save('st'); editDesign(dI); } catch (x) { toast(x.message); }
    if (t.id === 'imp' && t.files[0]) try { const j = JSON.parse(await t.files[0].text()); if (!Array.isArray(j.designs) || !j.prices || !Array.isArray(j.sizes)) throw 0; if (confirm('แทนที่ข้อมูลร้านปัจจุบันด้วยไฟล์นี้?')) { j.rev = st.rev; await A.saveStore(j); location.reload(); } } catch { toast('ไฟล์ไม่ถูกต้อง'); }
  });
  document.addEventListener('submit', async e => {
    const f = e.target; e.preventDefault(); const v = Object.fromEntries(new FormData(f));
    if (f.id === 'login') { try { await A.login(v.email, v.password); location.reload(); } catch { $('#lErr').textContent = 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'; } }
    if (f.id === 'nSize') {
      const w = +v.w, h = v.shape === 'oval' ? Math.round(w * .7) : v.shape !== 'rect' ? w : +v.h; if (!(h >= 10)) return toast('กรอกความสูง'); const id = v.shape !== 'rect' ? { round: 'r', square: 'q', heart: 'h', oval: 'o' }[v.shape] + w / 10 : `s${h / 10}x${w / 10}`;
      if (st.sizes.some(s => s.id === id)) return toast('มีขนาดนี้แล้ว');
      st.sizes.push({ id, shape: v.shape, w, h, label: v.shape === 'round' ? `กลม ${w / 10} ซม.` : v.shape === 'square' ? `สี่เหลี่ยม ${w / 10} × ${w / 10} ซม.` : v.shape === 'heart' ? `หัวใจ ${w / 10} ซม.` : v.shape === 'oval' ? `วงรี ${w / 10} × ${h / 10} ซม.` : `ยาว ${h / 10} × ${w / 10} ซม.`, on: false }); st.prices[id] = {}; save('st'); draw(); toast('เพิ่มแล้ว ตั้งราคาและเลือกลายก่อนเปิดขาย');
    }
    if (f.id === 'nQty') { const n = +v.n; if (st.quantities.some(q => q.n === n)) return toast('มีจำนวนนี้แล้ว'); st.quantities.push({ n, name: '', on: false }); st.quantities.sort((a, b) => a.n - b.n); save('st'); draw(); }
    if (f.id === 'nRev') {
      const o = orders.find(o => o.no === v.no.trim() && o.pay === 'successful' && !o.demo); if (!o) return toast('ไม่พบออเดอร์จริงที่ชำระแล้วตามเลขที่นี้');
      const photo = v.photo && v.photo.size ? await shrink(v.photo) : ''; st.reviews.push({ name: v.name, text: v.text, photo, verified: true, on: false }); save('st'); draw();
    }
  });

  try {
    if (DB.remote && !A.session()) {
      $('#tabs').hidden = true; $('.wrap').style.gridTemplateColumns = 'minmax(0,1fr)';
      $('#main').innerHTML = '<form id="login" class="stack" style="max-width:400px;margin:40px auto"><h2>เข้าสู่ระบบผู้ดูแล</h2><label class="fld"><span>อีเมล</span><input name="email" type="email" required autocomplete="username"></label><label class="fld"><span>รหัสผ่าน</span><input name="password" type="password" required autocomplete="current-password"></label><p class="err" id="lErr" role="alert"></p><button class="btn">เข้าสู่ระบบ</button></form>'; return;
    }
    if (DB.remote) $('#who').innerHTML = '<button class="lnk" id="out">ออกจากระบบ</button>';
    [st, pv, orders] = await Promise.all([DB.loadStore(), A.loadPrivate(), A.orders()]); draw();
    let ft; document.fonts.addEventListener('loadingdone', () => { clearTimeout(ft); ft = setTimeout(() => { if (!dlg.open && tab === 'designs') draw(); }, 100); });
  } catch (e) { if (e.status === 401) A.logout(); $('#main').innerHTML = `<h2>เปิดหน้าผู้ดูแลไม่สำเร็จ</h2><p class="err">${esc(e.message)}</p><button class="btn" id="out">เข้าสู่ระบบใหม่</button>`; }
})();
