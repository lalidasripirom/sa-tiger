/* สรุปออเดอร์เป็นภาพ PNG: วาดด้วย canvas ในเครื่องลูกค้าทั้งหมด ไม่ส่งข้อมูลออกไปไหน */
(function (g) {
  const W = 1080, M = 56, TH = 220, K = '#222222', SANS = "'DM Sans','Noto Sans Thai',sans-serif";
  const words = t => g.Intl && Intl.Segmenter ? [...new Intl.Segmenter('th', { granularity: 'word' }).segment(t)].map(s => s.segment) : [...t];
  const load = src => new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src; });

  // วาดสติกเกอร์จาก SVG เดียวกับหน้าเว็บ โดยอ่านตำแหน่งตัวอักษรจากเบราว์เซอร์ ฟอนต์จึงไม่หายเหมือนการแปลง SVG เป็นรูปตรง ๆ
  function sticker(c, r, x, y, box) {
    const host = document.createElement('div'), k = Math.min(box / r.w, box / r.h);
    host.style.cssText = `position:fixed;left:0;top:0;width:${r.w}px;visibility:hidden;pointer-events:none`; host.innerHTML = r.svg;
    (document.querySelector('dialog[open]') || document.body).append(host);
    c.save(); c.translate(x + (box - r.w * k) / 2, y + (box - r.h * k) / 2); c.scale(k, k);
    const at = (n, a) => n.getAttribute(a) ?? n.parentNode.getAttribute(a), num = (n, a) => Number(n.getAttribute(a) || 0);
    for (const n of host.querySelectorAll('circle,ellipse,rect,path,text')) {
      const fill = at(n, 'fill'), stroke = at(n, 'stroke');
      if (n.tagName === 'text') {
        if (!n.textContent) continue;
        c.fillStyle = fill; c.textAlign = 'left'; c.font = `${at(n, 'font-style')} ${at(n, 'font-weight')} ${at(n, 'font-size')}px ${at(n, 'font-family')}`;
        if (n.getAttribute('letter-spacing')) [...n.textContent].forEach((ch, i) => c.fillText(ch, n.getStartPositionOfChar(i).x, num(n, 'y')));
        else { c.save(); c.translate(n.getStartPositionOfChar(0).x, num(n, 'y')); c.scale(n.getComputedTextLength() / Math.max(1, c.measureText(n.textContent).width), 1); c.fillText(n.textContent, 0, 0); c.restore(); }
        continue;
      }
      const p = new Path2D(n.tagName === 'path' ? n.getAttribute('d') : undefined);
      if (n.tagName === 'circle') p.arc(num(n, 'cx'), num(n, 'cy'), num(n, 'r'), 0, 7);
      if (n.tagName === 'ellipse') p.ellipse(num(n, 'cx'), num(n, 'cy'), num(n, 'rx'), num(n, 'ry'), 0, 0, 7);
      if (n.tagName === 'rect') { const [x, y, w, h, r] = ['x', 'y', 'width', 'height', 'rx'].map(a => num(n, a)); p.moveTo(x + r, y); p.arcTo(x + w, y, x + w, y + h, r); p.arcTo(x + w, y + h, x, y + h, r); p.arcTo(x, y + h, x, y, r); p.arcTo(x, y, x + w, y, r); p.closePath(); }
      if (fill !== 'none') { c.fillStyle = fill || K; c.fill(p); }
      if (stroke) { c.strokeStyle = stroke; c.lineWidth = Number(at(n, 'stroke-width')); c.stroke(p); }
    }
    c.restore(); host.remove();
  }

  /* o: {no, date, items:[{render, name, price, lines:[]}], sums:[[ป้าย, ค่า, เด่น]], foot:[]} → canvas */
  async function draw(o) {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'), ops = [];
    const font = (s, w = 400) => `${w} ${s}px ${SANS}`;
    await document.fonts.ready;
    await Promise.all([400, 700].flatMap(w => ['ก', 'A'].map(t => document.fonts.load(font(30, w), t))));
    const wrap = (t, f, max) => { c.font = f; const out = ['']; for (const p of words(String(t))) { const n = out.length - 1; if (out[n] && c.measureText(out[n] + p).width > max) out.push(p.trimStart()); else out[n] += p; } return out; };
    const put = (t, x, y, f, al = 'left', col = K) => ops.push(() => { c.font = f; c.textAlign = al; c.fillStyle = col; c.fillText(t, x, y); });
    const box = (x, y, w, h, col) => ops.push(() => { c.fillStyle = col; c.fillRect(x, y, w, h); });
    const logo = location.protocol === 'file:' ? null : await load('assets/tiger.svg');
    box(0, 0, W, 236, '#FF6B2C');
    if (logo) ops.push(() => c.drawImage(logo, M, 52, 156, 131));
    const lx = logo ? M + 184 : M;
    put('สรุปออเดอร์', lx, 108, font(60, 700)); put(`SA-TIGER · ${o.no}`, lx, 160, font(34, 700)); put(o.date, lx, 204, font(30));
    let y = 236 + 48;
    const tx = M + TH + 36;
    o.items.forEach((it, k) => {
      const top = y; let ty = top + 38;
      ops.push(() => sticker(c, it.render, M, top, TH));
      c.font = font(38, 700); const pw = c.measureText(it.price).width;
      wrap(it.name, font(38, 700), W - M - tx - pw - 24).forEach((l, i) => { put(l, tx, ty, font(38, 700)); if (!i) put(it.price, W - M, ty, font(38, 700), 'right'); ty += 48; });
      for (const s of it.lines) for (const l of wrap(s, font(31), W - M - tx)) { put(l, tx, ty, font(31)); ty += 43; }
      y = Math.max(top + TH, ty - 20) + 36; if (k < o.items.length - 1) { box(M, y, W - 2 * M, 2, '#22222233'); y += 38; }
    });
    box(M, y, W - 2 * M, 4, K); y += 58;
    for (const [a, b, big] of o.sums) { const f = font(big ? 48 : 34, big ? 700 : 400); if (big) y += 14; put(a, M, y, f); put(b, W - M, y, f, 'right'); y += big ? 66 : 50; }
    const foot = o.foot.flatMap(t => wrap(t, font(31), W - 2 * M)); y += 6;
    const h = y + 40 + foot.length * 44 + 24; box(0, y, W, h - y, '#FFE58A'); foot.forEach((l, i) => put(l, M, y + 56 + i * 44, font(31)));
    cv.width = W; cv.height = h; c.fillStyle = '#FAF7EF'; c.fillRect(0, 0, W, h); ops.forEach(f => f());
    return cv;
  }
  g.SASlip = { draw };
})(window);
