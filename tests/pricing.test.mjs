// รัน: node --test tests/
import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import '../js/data.js'; import '../js/pricing.js';
const P = globalThis.SAPrice, st = () => structuredClone(globalThis.SA_DEFAULTS), pv = globalThis.SA_PRIVATE_DEFAULTS;
const it = (o = {}) => ({ code: 'PL-01', size: 'r5', qty: 100, custom: null, ...o });
test('ไฟล์ราคาฝั่งเซิร์ฟเวอร์ตรงกับหน้าเว็บ', () => assert.equal(readFileSync('js/pricing.js', 'utf8'), readFileSync('backend/supabase/functions/_shared/pricing.js', 'utf8')));
test('เปิดตัว 12 ลาย คอลเลกชันละ 4', () => { const d = P.visibleDesigns(st()); assert.equal(d.length, 12); for (const c of ['minimal', 'playful', 'premium']) assert.equal(d.filter(x => x.col === c).length, 4); });
test('ยอดรวม ค่าใส่ชื่อ ส่วนลด ค่าส่ง', () => { const q = P.quote(st(), pv, [it({ custom: { name: 'มะลิ' } })], 'demo10'); assert.equal(q.subtotal, 189); assert.equal(q.discount, 18.9); assert.equal(q.shipping, 50); assert.equal(q.total, 220.1); });
test('ค่าใส่ข้อความเพิ่มต่างจากชื่ออย่างเดียว', () => assert.equal(P.line(st(), it({ custom: { name: 'A', msg: 'hi' } })).fee, 80));
test('ส่งฟรีเมื่อครบยอด', () => assert.equal(P.quote(st(), pv, [it({ qty: 3000 })]).shipping, 0));
test('ปฏิเสธตัวเลือกที่ไม่ถูกต้อง', () => { for (const x of [{ size: 's3x8' }, { qty: 101 }, { qty: -100 }, { code: 'X' }, { custom: { name: ' ' } }, { custom: { name: 'a', ig: '<b>' } }, { custom: { name: 'a', color: 'zz' } }]) assert.equal(P.quote(st(), pv, [it(x)]).ok, false, JSON.stringify(x)); });
test('สต็อกรวมข้ามบรรทัด', () => { const s = st(); s.designs.find(d => d.code === 'PL-01').stock = 150; assert.equal(P.quote(s, pv, [it()]).ok, true); assert.equal(P.quote(s, pv, [it(), it({ size: 'r3' })]).ok, false); });
test('ราคาเฉพาะลาย และไม่ขายเมื่อไม่มีราคา', () => { const s = st(); s.designs.find(d => d.code === 'PL-01').priceOverride['r5:100'] = 500; assert.equal(P.line(s, it()).pack, 500); s.prices.r4[100] = null; assert.ok(P.line(s, it({ size: 'r4' })).error); });
test('วันจัดส่งข้ามเสาร์อาทิตย์', () => { const d = P.dispatchDate(st(), [it()], new Date(2027, 0, 1, 12)); assert.equal(d.getDate(), 5); });
test('ทุกสีไม่ซ้ำรหัส และตัวอักษรอ่านชัด (contrast ≥ 4.5)', () => {
  const L = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((t, v, i) => t + v * [.2126, .7152, .0722][i], 0);
  const ps = st().palettes; assert.equal(new Set(ps.map(p => p.id)).size, ps.length);
  for (const p of ps) { const [a, b] = [L(p.bg), L(p.ink)].sort((x, y) => y - x); assert.ok((a + .05) / (b + .05) >= 4.5, p.id); }
});
