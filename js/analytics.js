/* โหลดตัวติดตามเมื่อใส่ ID และผู้ใช้ยินยอมเท่านั้น ไม่ส่งชื่อ ที่อยู่ หรือข้อความบนสติกเกอร์ */
(function (g) {
  const C = g.SA_CONFIG, KEY = 'satiger.consent', configured = !!(C.ga4 || C.metaPixel || C.tiktokPixel);
  let on = false; const q = [];
  const consent = () => localStorage.getItem(KEY);
  const js = src => { const s = document.createElement('script'); s.async = true; s.src = src; document.head.append(s); };
  function start() {
    if (on || !configured) return; on = true;
    if (C.ga4) { g.dataLayer = g.dataLayer || []; g.gtag = function () { dataLayer.push(arguments); }; gtag('js', new Date()); gtag('config', C.ga4); js('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.ga4)); }
    if (C.metaPixel) { const n = g.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; g._fbq = n; n.push = n; n.loaded = true; n.version = '2.0'; n.queue = []; js('https://connect.facebook.net/en_US/fbevents.js'); fbq('init', C.metaPixel); fbq('track', 'PageView'); }
    if (C.tiktokPixel) { g.TiktokAnalyticsObject = 'ttq'; const t = g.ttq = g.ttq || []; t.methods = ['page', 'track', 'identify']; t.setAndDefer = (o, m) => { o[m] = function () { o.push([m].concat([].slice.call(arguments))); }; }; t.methods.forEach(m => t.setAndDefer(t, m)); t._i = { [C.tiktokPixel]: [] }; t._t = { [C.tiktokPixel]: +new Date() }; t._o = { [C.tiktokPixel]: {} }; js('https://analytics.tiktok.com/i18n/pixel/events.js?sdkid=' + encodeURIComponent(C.tiktokPixel) + '&lib=ttq'); ttq.page(); }
    q.splice(0).forEach(a => send(...a));
  }
  const MAP = {
    view_item: ['ViewContent', 'ViewContent'], select_item: [null, 'ClickButton'], start_customization: ['CustomizeProduct', null],
    add_to_cart: ['AddToCart', 'AddToCart'], begin_checkout: ['InitiateCheckout', 'InitiateCheckout'], purchase: ['Purchase', 'CompletePayment'], repeat_purchase: [null, null]
  };
  function send(ev, p, id) {
    if (g.gtag) gtag('event', ev, p);
    const [m, t] = MAP[ev] || []; const v = { value: p.value, currency: 'THB', content_ids: (p.items || []).map(i => i.item_id), content_type: 'product' };
    if (g.fbq) m ? fbq('track', m, v, { eventID: id }) : fbq('trackCustom', ev, v);
    if (g.ttq && t) ttq.track(t, v, { event_id: id });
  }
  function track(ev, p = {}, id) { if (!configured || consent() === 'no') return; p = { currency: 'THB', ...p }; if (on) send(ev, p, id); else if (q.length < 30) q.push([ev, p, id]); }
  function purchase(o) { // เรียกได้เฉพาะเมื่อชำระจริง และนับครั้งเดียวต่อออเดอร์ต่อเบราว์เซอร์
    if (!configured || consent() !== 'yes' || o.demo || o.pay !== 'successful') return;
    const k = 'satiger.purchased', seen = JSON.parse(localStorage.getItem(k) || '[]'); if (seen.includes(o.no)) return;
    const p = { transaction_id: o.no, value: o.total, shipping: o.shipping, items: o.items.map(i => ({ item_id: i.code, price: i.price, quantity: 1 })) };
    track('purchase', p, o.no); if (seen.length) track('repeat_purchase', p, o.no + '-r');
    localStorage.setItem(k, JSON.stringify([...seen, o.no]));
  }
  g.SATrack = { track, purchase, configured, consent, choose(v) { const was = on; localStorage.setItem(KEY, v); if (v === 'yes') start(); else { q.length = 0; if (was) location.reload(); } } };
  if (consent() === 'yes') start();
})(window);
