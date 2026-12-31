import './pricing.js';
export const Price = (globalThis as any).SAPrice;
const env = (k: string) => Deno.env.get(k) ?? '';
const URL_ = () => env('SUPABASE_URL'), KEY = () => env('SUPABASE_SERVICE_ROLE_KEY');

export class Bad extends Error { status: number; constructor(m: string, status = 400) { super(m); this.status = status; } }

export async function db(path: string, init: { method?: string; body?: unknown; prefer?: string } = {}) {
  const r = await fetch(`${URL_()}/rest/v1/${path}`, {
    method: init.method ?? 'GET', body: init.body === undefined ? undefined : JSON.stringify(init.body),
    headers: { apikey: KEY(), Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/json', Prefer: init.prefer ?? 'return=representation' }
  });
  const t = await r.text();
  if (!r.ok) { const e = new Error('db ' + r.status) as any; e.db = r.status; throw e; }
  return t ? JSON.parse(t) : null;
}

export async function omise(path: string, form?: Record<string, string>) {
  const r = await fetch('https://api.omise.co' + path, {
    method: form ? 'POST' : 'GET', body: form ? new URLSearchParams(form) : undefined,
    headers: { Authorization: 'Basic ' + btoa(env('OMISE_SECRET_KEY') + ':'), 'Omise-Version': '2019-05-29' }
  });
  const j = await r.json();
  if (!r.ok || j.object === 'error') { const e = new Bad('ชำระเงินไม่สำเร็จ กรุณาตรวจสอบข้อมูลหรือลองวิธีอื่น'); (e as any).omise = j.code; throw e; }
  return j;
}

/* ดึง charge จาก Omise โดยตรง แล้วเทียบออเดอร์ ยอด และสกุลเงินก่อนเปลี่ยนสถานะ */
export async function settle(chargeId: string) {
  if (!/^chrg_[A-Za-z0-9_]+$/.test(chargeId)) throw new Bad('bad charge');
  const c = await omise('/charges/' + chargeId), no = c.metadata?.order_no;
  if (typeof no !== 'string' || !/^ST-[\w-]+$/.test(no)) return;
  const [o] = await db(`orders?no=eq.${encodeURIComponent(no)}&select=*`);
  if (!o) return;
  if (c.amount !== o.amount || String(c.currency).toUpperCase() !== o.currency || (o.charge_id && o.charge_id !== c.id)) { console.error('charge mismatch', c.id, no); return; }
  const live = !env('OMISE_SECRET_KEY').startsWith('skey_test_');
  if (Boolean(c.livemode) !== live) { console.error('livemode mismatch', c.id); return; }
  const pay = c.status === 'successful' && c.paid ? 'successful' : c.status === 'expired' ? 'expired' : ['failed', 'reversed'].includes(c.status) ? 'failed' : 'pending';
  if (pay === 'pending') return;
  const first = await db('rpc/settle_order', { method: 'POST', body: { p_no: no, p_charge: c.id, p_pay: pay } });
  if (first === true) await mail(o);
}

export async function mail(o: any) {
  if (!env('RESEND_API_KEY') || !env('MAIL_FROM')) return;
  try {
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST', headers: { Authorization: 'Bearer ' + env('RESEND_API_KEY'), 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: env('MAIL_FROM'), to: [o.data.customer.email], subject: `SA-TIGER ได้รับชำระเงินแล้ว ${o.no}`, text: `ขอบคุณสำหรับคำสั่งซื้อของคุณ\n\nเลขที่: ${o.no}\nยอดชำระ: ${(o.amount / 100).toFixed(2)} บาท\nติดตามคำสั่งซื้อ: ${env('SITE_URL')}#track=${o.no}.${o.token}` })
    });
    if (!r.ok) console.error('mail', r.status);
  } catch { console.error('mail failed'); }
}
export { env };
