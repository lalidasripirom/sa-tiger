import { Bad, db, env, mail, omise, Price, settle } from '../_shared/core.ts';

const cors = () => ({ 'Access-Control-Allow-Origin': env('ALLOWED_ORIGIN'), 'Access-Control-Allow-Headers': 'authorization, apikey, content-type', 'Access-Control-Allow-Methods': 'POST, OPTIONS', Vary: 'Origin' });
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors(), 'Content-Type': 'application/json' } });
const rand = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => b.toString(16).padStart(2, '0')).join('');
const str = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max);

async function docs() {
  const r = await db('store_docs?select=id,doc,rev'), g = (id: string) => r.find((x: any) => x.id === id);
  const st = g('public')?.doc, pv = g('private')?.doc ?? {};
  if (!st?.designs || !st?.prices) throw new Bad('ร้านยังไม่ได้ตั้งค่าข้อมูลสินค้า', 503);
  return { st, pv, rev: g('public').rev };
}
function cleanItems(raw: unknown) {
  if (!Array.isArray(raw) || !raw.length || raw.length > 30) throw new Bad('ตะกร้าไม่ถูกต้อง');
  return raw.map((i: any) => ({
    code: str(i?.code, 20), size: str(i?.size, 20), qty: Number(i?.qty),
    custom: i?.custom ? { name: str(i.custom.name, 100), ig: str(i.custom.ig, 40), msg: str(i.custom.msg, 200), font: str(i.custom.font, 10) || 'sans', color: str(i.custom.color, 20) } : null
  }));
}
function customer(c: any) {
  const o: any = {}; for (const [k, m] of Object.entries({ name: 120, phone: 20, email: 160, address: 300, subdistrict: 80, district: 80, province: 60, postcode: 5, note: 300 })) o[k] = str(c?.[k], m);
  o.phone = o.phone.replace(/[\s-]/g, '');
  if (o.name.length < 3 || !/^0\d{8,9}$/.test(o.phone) || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(o.email) || !o.address || !o.subdistrict || !o.district || !o.province || !/^[1-9]\d{4}$/.test(o.postcode)) throw new Bad('ข้อมูลผู้รับไม่ครบหรือไม่ถูกต้อง');
  o.tax = !!c?.tax;
  if (o.tax) {
    Object.assign(o, { taxName: str(c.taxName, 160), taxId: str(c.taxId, 20).replace(/[\s-]/g, ''), taxBranch: str(c.taxBranch, 80), taxAddress: str(c.taxAddress, 300) });
    const s = o.taxId, ok = /^\d{13}$/.test(s) && (11 - [...s].slice(0, 12).reduce((a: number, d: string, i: number) => a + Number(d) * (13 - i), 0) % 11) % 10 === Number(s[12]);
    if (!ok || !o.taxName || !o.taxAddress) throw new Bad('ข้อมูลใบกำกับภาษีไม่ถูกต้อง');
  }
  return o;
}
const view = (o: any) => ({ ...o.data, no: o.no, token: o.token, status: o.status, pay: o.pay, method: o.method, created: o.created, notes: undefined, checks: undefined });
const byNo = async (no: string) => (await db(`orders?no=eq.${encodeURIComponent(no)}&select=*`))[0];
function same(a: string, b: string) { if (a.length !== b.length) return false; let d = 0; for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i); return d === 0; }
async function auth(no: unknown, token: unknown) {
  const o = /^ST-[\w-]{5,30}$/.test(String(no)) ? await byNo(String(no)) : null;
  if (!o || !same(String(token), o.token)) throw new Bad('ไม่พบคำสั่งซื้อ', 404);
  return o;
}

async function checkout(p: any) {
  const { st, pv, rev } = await docs(), items = cleanItems(p.items), cust = customer(p.customer), idem = str(p.idem, 80), method = String(p.method);
  if (!/^[a-f0-9]{40,64}$/.test(idem)) throw new Bad('คำขอไม่ถูกต้อง');
  if (!['promptpay', 'card', 'bank'].includes(method)) throw new Bad('เลือกวิธีชำระเงิน');
  if (method === 'bank' && !(st.bank?.on && st.bank?.number)) throw new Bad('ร้านยังไม่เปิดรับโอนผ่านธนาคาร');
  const skey = env('OMISE_SECRET_KEY'), test = skey.startsWith('skey_test_');
  if (method !== 'bank' && !skey) throw new Bad('ระบบชำระเงินยังไม่เปิดใช้งาน', 503);
  const real = method === 'bank' || !test;
  if (real && !(st.status?.pricesConfirmed && st.status?.policiesConfirmed && (method === 'bank' || st.status?.livePayments))) throw new Bad('ร้านยังไม่เปิดรับชำระเงินจริง', 503);
  const [prev] = await db(`orders?idem=eq.${idem}&select=*`);
  if (prev) return { order: view(prev) };

  const q = Price.quote(st, pv, items, str(p.code, 40));
  if (!q.ok) throw new Bad(q.lines.find((l: any) => l.error)?.error ?? 'ตะกร้าไม่ถูกต้อง');
  if (q.codeError) throw new Bad(q.codeError);
  if (Number(p.expected) !== q.total) throw new Bad('ราคามีการเปลี่ยนแปลง กรุณาตรวจสอบยอดอีกครั้ง', 409);
  const amount = Math.round(q.total * 100);
  if (method !== 'bank' && amount < 2000) throw new Bad('ยอดขั้นต่ำสำหรับการชำระออนไลน์คือ ฿20');
  const now = new Date(), ymd = new Date(now.getTime() + 7 * 36e5).toISOString().slice(2, 10).replace(/-/g, '');
  const data = {
    customer: cust, storeRev: rev, material: st.material?.name ?? '', dispatch: Price.dispatchDate(st, items, now).toISOString(), test: !real,
    subtotal: q.subtotal, discount: q.discount, code: q.codeOk, shipping: q.shipping, total: q.total, tracking: '', notes: '', checks: {},
    items: items.map((i, k) => ({ ...i, price: q.lines[k].total, design: { ...st.designs.find((d: any) => d.code === i.code), photos: [], pal: i.custom?.color ? st.palettes.find((x: any) => x.id === i.custom!.color) : null }, sizeInfo: st.sizes.find((s: any) => s.id === i.size), approvedAt: i.custom ? now.toISOString() : null }))
  };
  let o: any;
  try { [o] = await db('orders', { method: 'POST', body: { no: `ST-${ymd}-${rand(4).toUpperCase()}`, token: rand(24), idem, method, amount, data, charge_claimed: method !== 'bank' } }); }
  catch (e) { if ((e as any).db === 409) { const [d] = await db(`orders?idem=eq.${idem}&select=*`); if (d) return { order: view(d) }; } throw e; }
  if (method === 'bank') return { order: view(o) };

  // charge_claimed ถูกตั้งแล้ว คำขอซ้ำด้วย idem เดิมจะไม่มาถึงจุดนี้ หากเครือข่ายหลุด webhook จะจับคู่จาก metadata
  const form: Record<string, string> = { amount: String(amount), currency: 'thb', description: `SA-TIGER ${o.no}`, 'metadata[order_no]': o.no, return_uri: `${env('SITE_URL')}#track=${o.no}.${o.token}` };
  if (method === 'card') { if (!/^tokn_[A-Za-z0-9_]+$/.test(String(p.card))) { await db('rpc/settle_order', { method: 'POST', body: { p_no: o.no, p_charge: null, p_pay: 'failed' } }); throw new Bad('ข้อมูลบัตรไม่ถูกต้อง'); } form.card = p.card; }
  else form['source[type]'] = 'promptpay';
  let c: any;
  try { c = await omise('/charges', form); }
  catch (e) { if ((e as any).omise) await db('rpc/settle_order', { method: 'POST', body: { p_no: o.no, p_charge: null, p_pay: 'failed' } }); throw e; }
  const qr = c.source?.scannable_code?.image?.download_uri ?? null;
  await db(`orders?id=eq.${o.id}`, { method: 'PATCH', body: { charge_id: c.id, data: { ...data, qr } } });
  if (c.status !== 'pending') await settle(c.id);
  return { order: view(await byNo(o.no)), authorizeUri: method === 'card' && c.status === 'pending' ? c.authorize_uri : null };
}

async function slip(p: any) {
  const o = await auth(p.no, p.token), m = String(p.data ?? '').match(/^data:(image\/(?:jpeg|png));base64,([A-Za-z0-9+/=]+)$/);
  if (o.method !== 'bank' || o.pay !== 'pending') throw new Bad('ออเดอร์นี้ไม่รับสลิป');
  if (!m || m[2].length > 4.2e6) throw new Bad('ไฟล์สลิปไม่ถูกต้อง');
  const b = Uint8Array.from(atob(m[2]), c => c.charCodeAt(0)), png = b[0] === 0x89 && b[1] === 0x50, jpg = b[0] === 0xff && b[1] === 0xd8;
  if (!(m[1] === 'image/png' ? png : jpg)) throw new Bad('ไฟล์สลิปไม่ถูกต้อง');
  const path = `${o.no}/slip.${png ? 'png' : 'jpg'}`, k = env('SUPABASE_SERVICE_ROLE_KEY');
  const r = await fetch(`${env('SUPABASE_URL')}/storage/v1/object/slips/${path}`, { method: 'POST', body: b, headers: { apikey: k, Authorization: 'Bearer ' + k, 'Content-Type': m[1], 'x-upsert': 'true' } });
  if (!r.ok) throw new Error('storage ' + r.status);
  await db(`orders?id=eq.${o.id}`, { method: 'PATCH', body: { slip_path: path } });
  return { ok: true };
}

const CHECKS = ['spell', 'size', 'bleed', 'color', 'font'];
async function adminUpdate(p: any, req: Request) {
  const u = await fetch(`${env('SUPABASE_URL')}/auth/v1/user`, { headers: { apikey: env('SUPABASE_SERVICE_ROLE_KEY'), Authorization: req.headers.get('Authorization') ?? '' } });
  const user = u.ok ? await u.json() : null;
  if (!user?.id || !/^[0-9a-f-]{36}$/.test(user.id) || !(await db(`admins?user_id=eq.${user.id}&select=user_id`)).length) throw new Bad('ไม่มีสิทธิ์', 403);
  if (!/^[0-9a-f-]{36}$/.test(String(p.id))) throw new Bad('ไม่พบออเดอร์', 404);
  const [o] = await db(`orders?id=eq.${p.id}&select=*`); if (!o) throw new Bad('ไม่พบออเดอร์', 404);
  const a = p.patch ?? {}, data = { ...o.data }, row: any = {};
  if (a.pay === 'successful') {
    if (o.method !== 'bank') throw new Bad('การชำระออนไลน์ยืนยันโดย Omise เท่านั้น');
    if (await db('rpc/settle_order', { method: 'POST', body: { p_no: o.no, p_charge: null, p_pay: 'successful' } }) === true) await mail(o);
    return { ok: true };
  }
  if (a.pay === 'refunded') { if (o.pay !== 'successful') throw new Bad('ออเดอร์นี้ยังไม่ได้ชำระ'); await db(`orders?id=eq.${o.id}`, { method: 'PATCH', body: { pay: 'refunded', status: 'refunded' } }); return { ok: true }; }
  if (a.checks) data.checks = Object.fromEntries(CHECKS.map(k => [k, a.checks[k] === true]));
  if (a.tracking !== undefined) data.tracking = str(a.tracking, 80);
  if (a.notes !== undefined) data.notes = str(a.notes, 2000);
  if (a.status && a.status !== o.status) {
    if (!['prepress', 'printing', 'packing', 'shipped', 'done', 'cancelled', 'paid', 'pending'].includes(a.status)) throw new Bad('สถานะไม่ถูกต้อง');
    if (!['pending', 'cancelled'].includes(a.status) && o.pay !== 'successful') throw new Bad('ยังไม่ได้รับชำระเงิน');
    if (['printing', 'packing', 'shipped', 'done'].includes(a.status) && !CHECKS.every(k => data.checks?.[k])) throw new Bad('ตรวจก่อนพิมพ์ให้ครบทุกข้อก่อน');
    row.status = a.status;
  }
  await db(`orders?id=eq.${o.id}`, { method: 'PATCH', body: { ...row, data } });
  return { ok: true };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: cors() });
  try {
    if (req.method !== 'POST') throw new Bad('method', 405);
    const p = await req.json().catch(() => { throw new Bad('คำขอไม่ถูกต้อง'); });
    switch (p.action) {
      case 'quote': { const { st, pv } = await docs(); return json(Price.quote(st, pv, cleanItems(p.items), str(p.code, 40))); }
      case 'checkout': return json(await checkout(p));
      case 'track': { let o = await auth(p.no, p.token); if (o.pay === 'pending' && o.charge_id) { await settle(o.charge_id).catch(e => console.error('settle', e.message)); o = await byNo(o.no); } return json(view(o)); }
      case 'slip': return json(await slip(p));
      case 'admin_update': return json(await adminUpdate(p, req));
      default: throw new Bad('ไม่รู้จักคำสั่งนี้', 404);
    }
  } catch (e) {
    if (e instanceof Bad) return json({ error: e.message }, e.status);
    console.error((e as Error).message); return json({ error: 'ระบบขัดข้อง กรุณาลองใหม่' }, 500);
  }
});
