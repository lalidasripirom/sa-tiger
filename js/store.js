/* ชั้นข้อมูล: โหมดสาธิต (localStorage) หรือเซิร์ฟเวอร์ Supabase เมื่อใส่ค่าใน config.js */
(function (g) {
  const C = g.SA_CONFIG, remote = !!(C.supabaseUrl && C.supabaseAnonKey);
  const K = { store: 'satiger.store', priv: 'satiger.private', orders: 'satiger.orders', cart: 'satiger.cart', fav: 'satiger.fav', sess: 'satiger.admin' };
  const get = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const set = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } };
  const clone = o => JSON.parse(JSON.stringify(o));
  const merge = (a, b) => { const o = clone(a); for (const k in b || {}) o[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) && o[k] && k !== 'prices' ? { ...o[k], ...b[k] } : b[k]; return o; };
  const token = () => [...crypto.getRandomValues(new Uint8Array(24))].map(b => b.toString(16).padStart(2, '0')).join('');

  let session = null;
  try { session = JSON.parse(sessionStorage.getItem(K.sess)); } catch { }
  async function http(path, { method = 'GET', body, auth, headers } = {}) {
    const r = await fetch(C.supabaseUrl + path, {
      method, body: body && JSON.stringify(body),
      headers: { apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + (auth && session ? session.access_token : C.supabaseAnonKey), 'Content-Type': 'application/json', ...headers }
    });
    const t = await r.text(); let j; try { j = t ? JSON.parse(t) : null; } catch { j = null; }
    if (!r.ok) { const e = new Error((j && (j.error_description || j.error || j.message || j.msg)) || 'เชื่อมต่อเซิร์ฟเวอร์ไม่สำเร็จ'); e.status = r.status; throw e; }
    return j;
  }
  const fn = (action, body, auth) => http('/functions/v1/shop', { method: 'POST', body: { action, ...body }, auth });

  async function loadStore() {
    if (remote) {
      const rows = await http('/rest/v1/store_docs?id=eq.public&select=doc,rev');
      return { ...merge(g.SA_DEFAULTS, rows[0]?.doc), rev: rows[0]?.rev || 0 };
    }
    let pub = {};
    if (location.protocol !== 'file:') try { const r = await fetch('data/store.json', { cache: 'no-cache' }); if (r.ok) pub = await r.json(); } catch { }
    return merge(merge(g.SA_DEFAULTS, pub), get(K.store, {}));
  }

  const demo = {
    priv: () => merge(g.SA_PRIVATE_DEFAULTS, get(K.priv, {})),
    async quote(st, items, code) { return SAPrice.quote(st, demo.priv(), items, code); },
    async checkout(st, p) {
      const q = SAPrice.quote(st, demo.priv(), p.items, p.code);
      if (!q.ok) throw new Error(q.lines.find(l => l.error)?.error || 'ตะกร้าว่าง');
      if (q.codeError && p.code) throw new Error(q.codeError);
      if (q.total !== p.expected) throw new Error('ราคามีการเปลี่ยนแปลง กรุณาตรวจสอบยอดอีกครั้ง');
      const orders = get(K.orders, []), dup = orders.find(o => o.idem === p.idem);
      if (dup) return { order: dup };
      const now = new Date(), ymd = `${String(now.getFullYear()).slice(2)}${String(now.getMonth() + 1).padStart(2, '0')}${String(now.getDate()).padStart(2, '0')}`;
      const o = {
        no: `ST-${ymd}-${token().slice(0, 5).toUpperCase()}`, token: token(), idem: p.idem, demo: true, created: now.toISOString(),
        customer: p.customer, method: p.method, status: 'pending', pay: 'pending', tracking: '', notes: '', checks: {},
        dispatch: SAPrice.dispatchDate(st, p.items).toISOString(), material: st.material.name,
        subtotal: q.subtotal, discount: q.discount, code: q.codeOk, shipping: q.shipping, total: q.total,
        items: p.items.map((i, k) => ({ ...i, price: q.lines[k].total, design: { ...clone(st.designs.find(d => d.code === i.code)), photos: [], pal: i.custom?.color ? st.palettes.find(x => x.id === i.custom.color) : null }, sizeInfo: st.sizes.find(s => s.id === i.size), approvedAt: i.custom ? now.toISOString() : null })),
        log: [{ at: now.toISOString(), s: 'pending' }]
      };
      if (!set(K.orders, [o, ...orders])) throw new Error('พื้นที่เก็บข้อมูลของเบราว์เซอร์เต็ม');
      return { order: o };
    },
    async track(no, tk) { const o = get(K.orders, []).find(o => o.no === no && o.token === tk); if (!o) throw new Error('ไม่พบคำสั่งซื้อ ตรวจสอบเลขที่และรหัสติดตามอีกครั้ง'); return o; }
  };
  const live = {
    quote: (st, items, code) => fn('quote', { items, code }),
    checkout: (st, p) => fn('checkout', p),
    track: (no, tk) => fn('track', { no, token: tk }),
    slip: (no, tk, data) => fn('slip', { no, token: tk, data })
  };

  const admin = {
    session: () => session,
    async login(email, password) { session = await http('/auth/v1/token?grant_type=password', { method: 'POST', body: { email, password } }); sessionStorage.setItem(K.sess, JSON.stringify(session)); },
    logout() { session = null; sessionStorage.removeItem(K.sess); },
    async loadPrivate() { if (!remote) return demo.priv(); const r = await http('/rest/v1/store_docs?id=eq.private&select=doc', { auth: 1 }); if (!r.length) throw new Error('บัญชีนี้ไม่มีสิทธิ์ผู้ดูแล'); return merge(g.SA_PRIVATE_DEFAULTS, r[0].doc); },
    async saveStore(doc) {
      if (!remote) { if (!set(K.store, doc)) throw new Error('พื้นที่เก็บข้อมูลของเบราว์เซอร์เต็ม ลองลดจำนวนหรือขนาดรูป'); return doc; }
      const r = await http(`/rest/v1/store_docs?id=eq.public&rev=eq.${doc.rev}`, { method: 'PATCH', auth: 1, body: { doc, rev: doc.rev + 1 }, headers: { Prefer: 'return=representation' } });
      if (!r.length) throw new Error('มีการแก้ไขจากที่อื่น กรุณาโหลดหน้านี้ใหม่'); doc.rev++; return doc;
    },
    async savePrivate(doc) { if (!remote) return void set(K.priv, doc); await http('/rest/v1/store_docs?id=eq.private', { method: 'PATCH', auth: 1, body: { doc } }); },
    async orders() { return remote ? (await http('/rest/v1/orders?select=*&order=created.desc&limit=500', { auth: 1 })).map(r => ({ ...r.data, no: r.no, token: r.token, status: r.status, pay: r.pay, created: r.created, id: r.id })) : get(K.orders, []); },
    async updateOrder(o, patch, st) {
      if (remote) { await fn('admin_update', { id: o.id, patch }, true); return Object.assign(o, patch); }
      const all = get(K.orders, []), x = all.find(y => y.no === o.no);
      const nowPaid = patch.pay === 'successful' && x.pay !== 'successful' && !x.stockTaken;
      Object.assign(x, patch); if (patch.status) x.log = [...(x.log || []), { at: new Date().toISOString(), s: patch.status }];
      if (nowPaid) { x.stockTaken = true; for (const i of x.items) { const d = st.designs.find(d => d.code === i.code); if (d && d.stock != null && d.stock !== '') d.stock = Math.max(0, d.stock - i.qty); } await admin.saveStore(st); }
      set(K.orders, all); return Object.assign(o, x);
    },
    resetDemo() { localStorage.removeItem(K.store); localStorage.removeItem(K.priv); }
  };
  g.SAStore = { remote, K, get, set, clone, token, loadStore, admin, ...(remote ? live : demo) };
})(window);
