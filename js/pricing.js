/* คำนวณราคา — ใช้ไฟล์เดียวกันทั้งหน้าเว็บและเซิร์ฟเวอร์ (backend/supabase/functions/_shared/pricing.js) */
(function (g) {
  const r2 = n => Math.round((n + Number.EPSILON) * 100) / 100;
  const find = (a, k, v) => (a || []).find(x => x[k] === v);

  function visibleDesigns(st) {
    const cols = new Set(st.collections.filter(c => c.on).map(c => c.id));
    return st.designs.filter(d => d.on && cols.has(d.col));
  }
  const personalType = c => !c ? null : (c.ig || c.msg) ? 'full' : 'name';
  function packPrice(st, d, size, qty) {
    const o = d.priceOverride && d.priceOverride[size + ':' + qty];
    const p = o != null && o !== '' ? o : (st.prices[size] || {})[qty];
    return p == null || p === '' || !(Number(p) > 0) ? null : Number(p);
  }
  function fee(st, d, c) {
    const t = personalType(c); if (!t) return 0;
    const o = d.feeOverride && d.feeOverride[t];
    return Number(o != null && o !== '' ? o : st.fees[t]) || 0;
  }
  function line(st, it) {
    const err = m => ({ error: m, total: 0 });
    const d = visibleDesigns(st).find(x => x.code === it.code);
    if (!d) return err('ลายนี้ไม่เปิดขายแล้ว');
    const s = find(st.sizes, 'id', it.size), q = find(st.quantities, 'n', Number(it.qty));
    if (!s || !s.on || !d.sizes.includes(s.id)) return err('ขนาดนี้ใช้กับลายที่เลือกไม่ได้');
    if (!q || !q.on) return err('จำนวนนี้ไม่เปิดขาย');
    if (d.stock != null && d.stock !== '' && Number(d.stock) < q.n) return err('สินค้าคงเหลือไม่พอสำหรับจำนวนนี้');
    const c = it.custom || null;
    if (c) {
      const l = st.limits;
      if (!d.custom) return err('ลายนี้ใส่ชื่อร้านไม่ได้');
      if (!c.name || !String(c.name).trim()) return err('ยังไม่ได้ใส่ชื่อร้าน');
      if ([...String(c.name)].length > l.nameMax || [...String(c.msg || '')].length > l.messageMax) return err('ข้อความยาวเกินกำหนด');
      if (c.ig && !new RegExp('^[A-Za-z0-9._]{1,' + l.igMax + '}$').test(c.ig)) return err('ชื่อ Instagram ไม่ถูกต้อง');
      if (c.color && !st.palettes.some(p => p.on && p.id === c.color)) return err('สีนี้ไม่เปิดให้เลือก');
      if (c.font && !['sans', 'serif', 'bold'].includes(c.font)) return err('แบบตัวอักษรไม่ถูกต้อง');
    }
    const pack = packPrice(st, d, s.id, q.n);
    if (pack == null) return err('ยังไม่ได้ตั้งราคาสำหรับตัวเลือกนี้');
    const f = fee(st, d, c), min = Math.min(...st.quantities.filter(x => x.on).map(x => x.n));
    const p0 = packPrice(st, d, s.id, min), full = p0 == null ? pack : p0 / min * q.n;
    return { pack, fee: f, total: r2(pack + f), unit: pack / q.n, saved: r2(Math.max(0, full - pack)), savedPct: full > 0 ? Math.max(0, Math.round((1 - pack / full) * 100)) : 0 };
  }
  function quote(st, priv, items, code) {
    const lines = (items || []).map(i => line(st, i));
    // รวมยอดใช้สต็อกของลายเดียวกันจากหลายบรรทัด
    const use = {};
    (items || []).forEach(i => { use[i.code] = (use[i.code] || 0) + Number(i.qty); });
    (items || []).forEach((i, k) => {
      const d = find(st.designs, 'code', i.code);
      if (d && d.stock != null && d.stock !== '' && use[i.code] > Number(d.stock)) lines[k] = { error: 'สินค้าคงเหลือไม่พอสำหรับจำนวนรวม', total: 0 };
    });
    const subtotal = r2(lines.reduce((a, l) => a + l.total, 0));
    let discount = 0, codeError = '', codeOk = '';
    if (code) {
      const c = ((priv && priv.discounts) || []).find(x => x.on && x.code.toUpperCase() === String(code).trim().toUpperCase());
      if (!c) codeError = 'ไม่พบโค้ดนี้หรือหมดอายุแล้ว';
      else if (subtotal < Number(c.min || 0)) codeError = `โค้ดนี้ใช้ได้เมื่อซื้อครบ ฿${c.min}`;
      else { discount = r2(Math.min(subtotal, c.type === 'pct' ? subtotal * c.value / 100 : Number(c.value))); codeOk = c.code; }
    }
    const net = subtotal - discount, sh = st.shipping;
    const shipping = !lines.length ? 0 : (sh.freeFrom !== '' && sh.freeFrom != null && net >= Number(sh.freeFrom)) ? 0 : Number(sh.flat) || 0;
    return { lines, subtotal, discount, codeOk, codeError, shipping, total: r2(net + shipping), ok: lines.length > 0 && lines.every(l => !l.error) };
  }
  /* วันจัดส่งโดยประมาณ: เวลาผลิต + คิวงานตามกำลังผลิต นับเฉพาะ จ.–ศ. */
  function dispatchDate(st, items, from) {
    const p = st.production, custom = items.some(i => i.custom), n = items.reduce((a, i) => a + Number(i.qty), 0);
    let days = Number(custom ? p.customDays : p.readyDays) + Math.floor((Number(p.queued || 0) + n) / Math.max(1, Number(p.capacityPerDay)));
    const d = new Date(from || Date.now());
    while (days > 0) { d.setDate(d.getDate() + 1); if (d.getDay() % 6) days--; }
    return d;
  }
  g.SAPrice = { quote, line, visibleDesigns, dispatchDate, personalType, packPrice };
})(globalThis);
