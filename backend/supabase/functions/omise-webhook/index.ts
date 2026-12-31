// deploy ด้วย --no-verify-jwt เนื้อหา webhook ใช้แค่ id แล้วตรวจสถานะจริงกับ Omise เสมอ
import { settle } from '../_shared/core.ts';
Deno.serve(async (req: Request) => {
  if (req.method !== 'POST') return new Response('method', { status: 405 });
  let ev: any; try { ev = await req.json(); } catch { return new Response('bad', { status: 400 }); }
  const id = ev?.data?.id;
  if (!String(ev?.key ?? '').startsWith('charge.') || typeof id !== 'string' || !/^chrg_[A-Za-z0-9_]+$/.test(id)) return new Response('ignored');
  try { await settle(id); return new Response('ok'); }
  catch (e) { console.error('webhook', (e as Error).message); return new Response('retry', { status: 500 }); }
});
