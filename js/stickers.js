/* วาดสติกเกอร์เป็น SVG จากข้อมูลลาย พร้อมตรวจขนาดตัวอักษรจริงเป็นมิลลิเมตร */
(function (g) {
  const F = {
    light: ["'DM Sans','Noto Sans Thai',sans-serif", 400, 'normal'],
    sans: ["'DM Sans','Noto Sans Thai',sans-serif", 700, 'normal'],
    serif: ["Fraunces,'Noto Serif Thai',serif", 500, 'normal'],
    serifi: ["Fraunces,'Noto Serif Thai',serif", 600, 'italic'],
    bold: ["Rubik,'Noto Sans Thai',sans-serif", 900, 'normal']
  };
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const color = c => /^#[0-9a-f]{6}$/i.test(c) ? c : '#222222';
  const isThai = s => /[\u0E00-\u0E7F]/.test(s);
  // วัดจากข้อความจริงด้วยค่า opsz เดียวกับที่แสดงและพิมพ์ ไม่เช่นนั้น Fraunces จะกว้างกว่าที่วัดได้
  const OPSZ = `font-variation-settings:'opsz' 36`;
  const ruler = document.createElement('span'), cache = new Map();
  ruler.setAttribute('aria-hidden', 'true'); document.body.append(ruler);
  document.fonts.addEventListener('loadingdone', () => cache.clear());
  function width(t, f, size, ls) {
    const [fam, w, st] = F[f] || F.sans;
    const key = f + '|' + t;
    if (!cache.has(key)) {
      ruler.style.cssText = `position:absolute;left:0;top:0;visibility:hidden;white-space:pre;pointer-events:none;contain:layout;font:${st} ${w} 100px ${fam};${fam.startsWith('Fraunces') ? OPSZ : ''}`;
      ruler.textContent = t; cache.set(key, ruler.getBoundingClientRect().width); ruler.textContent = '';
    }
    return cache.get(key) * size / 100 + (ls || 0) * size * [...t].length;
  }
  const chord = (y, r) => 2 * Math.sqrt(Math.max(0, r * r - (y - 100) ** 2));

  /* หัวใจในกรอบ 200×200: เก็บเป็นเส้นโค้งครึ่งขวา แล้วสะท้อนเป็นครึ่งซ้าย */
  const HC = [[100, 32], [110, 12, 128, 3, 147, 3], [178, 3, 200, 27, 200, 62], [200, 112, 150, 158, 100, 197]];
  const heartPath = () => {
    const seg = a => 'C' + a.join(' '), m = v => 200 - v;
    const [p0, a, b, c] = HC, back = (s, e) => seg([m(s[2]), s[3], m(s[0]), s[1], m(e[0]), e[1]]);
    return `M${p0.join(' ')}${seg(a)}${seg(b)}${seg(c)}${back(c, [b[4], b[5]])}${back(b, [a[4], a[5]])}${back(a, p0)}Z`;
  };
  const heartPts = (() => { const o = []; let p = HC[0]; for (const [a, b, c, d, e, f] of HC.slice(1)) { for (let i = 0; i <= 60; i++) { const t = i / 60, u = 1 - t; o.push([u ** 3 * p[0] + 3 * u * u * t * a + 3 * u * t * t * c + t ** 3 * e, u ** 3 * p[1] + 3 * u * u * t * b + 3 * u * t * t * d + t ** 3 * f]); } p = [e, f]; } return o; })();
  // ความกว้างที่วางตัวอักษรได้ ณ ระดับ y ห่างขอบ m
  const heartChord = (y, m) => { let w = 0; for (let i = 1; i < heartPts.length; i++) { const [x0, y0] = heartPts[i - 1], [x1, y1] = heartPts[i]; if ((y0 - y) * (y1 - y) <= 0) w = Math.max(w, Math.max(x0, x1) - 100); } return Math.max(1, 2 * (w - m)); };
  // เส้นขนานด้านในของหัวใจ ห่างขอบ d หน่วยเท่ากันทุกจุด
  const heartInset = d => {
    const all = heartPts.concat(heartPts.map(([x, y]) => [200 - x, y])), right = [];
    for (let a = 0; a <= 6; a++) { const t = a / 6 * Math.PI / 2; right.push([100 + d * Math.sin(t), 32 + d * Math.cos(t)]); } // โค้งรอบร่องกลาง
    for (let i = 1; i < heartPts.length - 1; i += 2) { const [x0, y0] = heartPts[i - 1], [x1, y1] = heartPts[i + 1], l = Math.hypot(x1 - x0, y1 - y0) || 1; right.push([heartPts[i][0] - (y1 - y0) / l * d, heartPts[i][1] + (x1 - x0) / l * d]); }
    const ok = right.filter(([x, y]) => x >= 100 && all.every(([a, b]) => Math.hypot(a - x, b - y) > d - .25));
    const end = ok.at(-1), p = ([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`; if (end[0] > 100.2) { const q = ok.at(-6); ok.push([100, end[1] + (end[1] - q[1]) / (q[0] - end[0]) * (end[0] - 100)]); }
    return 'M' + ok.concat(ok.slice(1, -1).reverse().map(([x, y]) => [200 - x, y])).map(p).join('L') + 'Z';
  };
  const insetCache = {}, heartIn = d => insetCache[d] ??= heartInset(d);

  function text(t, f, size, x, y, fill, anchor, ls, role) {
    const [fam, w, st] = F[f] || F.sans;
    return `<text x="${x}" y="${y}" font-family="${esc(fam)}" font-weight="${w}" font-style="${st}" font-size="${size.toFixed(2)}" fill="${fill}" text-anchor="${anchor}"${ls ? ` letter-spacing="${(ls * size).toFixed(2)}"` : ''}${role ? ` data-role="${role}"` : ''}${fam.startsWith('Fraunces') ? ` style="${OPSZ}"` : ''}>${esc(t)}</text>`;
  }

  /* opt: {size:{shape,w,h}, custom, store, bare} → {svg, inner, w, h, issues:[{level,msg}]} */
  function render(d, opt) {
    const st = opt.store, sz = opt.size || { shape: 'round', w: 50, h: 50 }, c = opt.custom && String(opt.custom.name || '').trim() ? opt.custom : null;
    const rect = sz.shape === 'rect' && d.rect, base = rect ? d.rect : d;
    const pal = c && c.color ? d.pal || st.palettes.find(p => p.id === c.color) : null;
    const bg = color((pal || base).bg), ink = color((pal || base).ink), lim = st.limits, issues = [];
    const fnt = c && F[c.font] ? c.font : 'sans';
    const shape = rect ? 'rect' : ['square', 'heart', 'oval'].includes(sz.shape) ? sz.shape : 'round', heart = shape === 'heart', square = shape === 'square', oval = shape === 'oval';
    const W = rect ? 100 * sz.w / sz.h : 200, H = rect ? 100 : oval ? 140 : 200, mm = sz.h / H;
    let out = '';
    const fit = (t, f, pref, max, what, ls) => {
      const w = width(t, f, pref, ls), s = Math.min(pref, pref * max / Math.max(1, w)), real = s * mm, min = Number(isThai(t) ? lim.minThai : lim.minLatin);
      if (what) {
        if (real < min) issues.push({ level: 'error', msg: `${what}จะเหลือ ${real.toFixed(1)} มม. เล็กเกินพิมพ์ให้คมชัด (ขั้นต่ำ ${min} มม.) ย่อข้อความหรือเลือกขนาดใหญ่ขึ้น` });
        else if (s < pref * .7) issues.push({ level: 'warn', msg: `${what}ค่อนข้างยาว ระบบย่อตัวอักษรเหลือ ${real.toFixed(1)} มม.` });
      }
      return s;
    };
    if (rect) {
      out += `<rect width="${W}" height="${H}" fill="${bg}"/>`;
      const max = W - 16, main = fit(base.t, base.f, 34, max - 34);
      out += text(base.t, base.f, main, 9, c ? 47 : 52, ink, 'start');
      if (c) {
        const n = c.name.trim(), extra = [c.msg, c.ig && '@' + c.ig].filter(Boolean).join('  ·  ');
        out += text(n, fnt, fit(n, fnt, 16, max, 'ชื่อร้าน'), 9, extra ? 67 : 72, ink, 'start', 0, 'name');
        if (extra) out += text(extra, 'light', fit(extra, 'light', 10.5, max, 'ข้อความเสริม'), 9, 84, ink, 'start', 0, 'extra');
      } else out += text(d.small, 'sans', 9, 9, 71, ink, 'start', .06);
      const sx = W - 26;
      for (let i = 0; i < 3; i++) out += `<circle cx="${sx + i * 8}" cy="${c ? 38 : 44}" r="1.7" fill="${ink}"/>`;
    } else {
      // เส้นขอบแต่ละทรง ห่างขอบ m หน่วย
      const line = (m, w, col) => square ? `<rect x="${m}" y="${m}" width="${200 - 2 * m}" height="${200 - 2 * m}" rx="${Math.max(2, 10 - m)}" fill="none" stroke="${col}" stroke-width="${w}"/>` : heart ? `<path d="${heartIn(m)}" fill="none" stroke="${col}" stroke-width="${w}"/>` : oval ? `<ellipse cx="100" cy="70" rx="${100 - m}" ry="${70 - m}" fill="none" stroke="${col}" stroke-width="${w}"/>` : `<circle cx="100" cy="100" r="${100 - m}" fill="none" stroke="${col}" stroke-width="${w}"/>`;
      // หัวใจแคบลงด้านล่าง จึงย่อและยกข้อความขึ้น
      const Y = y => heart ? 81 + (y - 100) * .8 : oval ? 70 + (y - 104) * .7 : y, Z = heart ? .84 : oval ? .73 : 1;
      const wide = (y, m) => Math.max(1, 200 * Math.sqrt(Math.max(0, 1 - ((y - 70) / 70) ** 2)) - 2 * m);
      const room = (y, s, m) => square ? 200 - 2 * m : heart ? Math.min(heartChord(y + 2, m), y - s * .7 > 34 ? heartChord(y - s * .7, m) : 1e9) : oval ? Math.min(wide(y + 1, m), wide(y - s * .7, m)) : null;
      out += square ? `<rect x="0" y="0" width="200" height="200" rx="10" fill="${bg}"/>` : heart ? `<path d="${heartPath()}" fill="${bg}"/>` : oval ? `<ellipse cx="100" cy="70" rx="100" ry="70" fill="${bg}"/>` : `<circle cx="100" cy="100" r="100" fill="${bg}"/>`;
      if (d.ring === 'thin') out += line(2, 1.4, ink);
      if (d.ring === 'inset') out += line(9, 1.6, ink);
      if (d.ring === 'double') { const rc = pal || ink === '#222222' ? ink : '#FFE58A'; out += line(6, 1.4, rc) + line(10.5, 1.4, rc); }
      const extras = c ? [c.msg && [c.msg.trim(), 11.5, 'ข้อความขอบคุณ'], c.ig && ['@' + c.ig, 10.5, 'ชื่อ Instagram']].filter(Boolean) : [];
      const up = (extras.length === 2 ? 15 : extras.length ? 8 : 0) * (heart ? .1 : 1);
      for (const l of d.lines) { const y = Y(l.y - up), s = l.s * Z; out += text(l.t, l.f, fit(l.t, l.f, s, room(y, s, d.ring === 'none' ? 18 : 24) ?? chord(l.y > 100 ? y : y - s * .7, 82)), 100, +y.toFixed(2), ink, 'middle'); }
      if (c) {
        const n = c.name.trim(), y = Y(149 - up) + (heart ? 4 : oval ? 2 : 0), step = heart ? 13 : oval ? 11 : 14;
        out += text(n, fnt, fit(n, fnt, 18 * Z, room(y + 1, 18 * Z, 17) ?? chord(y + 3, 85), 'ชื่อร้าน'), 100, +y.toFixed(2), ink, 'middle', 0, 'name');
        extras.forEach(([t, s, what], i) => { const yy = y + (heart ? 14 : oval ? 12 : 16) + i * step; out += text(t, 'light', fit(t, 'light', s, room(yy, s, 15) ?? chord(yy + 2, 85), what), 100, +yy.toFixed(2), ink, 'middle', 0, 'extra'); });
      } else out += text(d.small, 'sans', oval ? 8.5 : 10, 100, Y(152), ink, 'middle', .05);
    }
    const label = c ? `${d.name} ใส่ชื่อ ${c.name}` : `ลาย ${d.name}`;
    const svg = `<svg class="sticker is-${shape}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${out}</svg>`;
    return { svg, inner: out, w: W, h: H, bg, issues, rect: !!rect, shape };
  }

  const SCENES = {
    kraft: { img: 'assets/pack-kraft.webp', w: 560, h: 700, x: 50.2, y: 49.4, d: 54.5, rot: 4, cm: 4.6, real: 'กล่องกว้างราว 16 ซม.', alt: 'กล่องคราฟต์' },
    glassine: { img: 'assets/pack-glassine.webp?v=2', w: 530, h: 662, x: 53.2, y: 41, d: 51, rot: -6, cm: 7, real: 'ซองกว้างราว 12 ซม.', alt: 'ซองกระดาษแก้ว' },
    mailer: { img: 'assets/pack-mailer.webp', w: 1270, h: 794, x: 48.5, y: 45, d: 26, rot: 12, cm: 2.2, alt: 'กล่องไปรษณีย์' },
    tissue: { img: 'assets/pack-tissue.webp?v=2', w: 560, h: 700, x: 55.5, y: 52, d: 52.8, rot: 3, cm: 6.8, real: 'ห่อกว้างราว 13 ซม.', alt: 'ห่อกระดาษทิชชู่' }
  };
  /* ภาพจำลอง: วางลายจริงบนภาพบรรจุภัณฑ์ scale=true วางตามขนาดจริง โดย cm = ความกว้าง 1 ซม. เป็น % ของภาพ */
  function mock(d, opt) {
    const r = render(d, opt), rect = r.rect;
    const s = SCENES[rect ? 'kraft' : opt.scene] || SCENES.kraft;
    const w = opt.scale ? opt.size.w / 10 * s.cm : rect ? 66 : s.d;
    return `<div class="mock"><img src="${s.img}" width="${s.w}" height="${s.h}" alt="${s.alt}ติดสติกเกอร์" loading="${opt.eager ? 'eager' : 'lazy'}"><div class="stk" style="left:${s.x}%;top:${s.y}%;width:${w}%;transform:translate(-50%,-50%) rotate(${s.rot}deg)">${r.svg}</div></div>`;
  }

  /* ภาพไอเดีย: วางหลายดวงหลายขนาด cm = ความกว้าง 1 ซม. เป็น % ของภาพ */
  function compose(sceneId, cm, sticks, store) {
    const s = SCENES[sceneId];
    return `<div class="mock"><img src="${s.img}" width="${s.w}" height="${s.h}" alt="${s.alt}ติดสติกเกอร์" loading="lazy">${sticks.map(k => `<div class="stk" style="left:${k.x ?? s.x}%;top:${k.y ?? s.y}%;width:${k.size.w / 10 * cm}%;transform:translate(-50%,-50%) rotate(${k.rot ?? s.rot}deg)">${render(k.d, { size: k.size, custom: k.custom, store }).svg}</div>`).join('')}</div>`;
  }

  /* ไฟล์งานพิมพ์: หน่วยมิลลิเมตรจริง แยกชั้น bleed / artwork / safe / cut */
  function production(d, size, custom, store, print) {
    const r = render(d, { size, custom, store }), b = Number(print.bleed), sf = Number(print.safe), k = size.h / r.h, w = size.w, h = size.h;
    const box = (o, rx, a = '') => `<rect x="${-o}" y="${-o}" width="${w + 2 * o}" height="${h + 2 * o}" rx="${Math.max(0, rx)}" ${a}/>`, rx = 10 * k, ht = (p, a = '') => `<path transform="scale(${k})" d="${p}" ${a}/>`;
    const el = (o, a = '') => `<ellipse cx="${w / 2}" cy="${h / 2}" rx="${w / 2 + o}" ry="${h / 2 + o}" ${a}/>`;
    const special = { oval: [el(0), el(-sf), el(b, `fill="${r.bg}"`)], square: [box(0, rx), box(-sf, rx - sf), box(b, rx + b, `fill="${r.bg}"`)], heart: [ht(heartPath(), `stroke-width="${.1 / k}"`), ht(heartIn(sf / k), `stroke-width="${.1 / k}"`), ht(heartPath(), `fill="${r.bg}" stroke="${r.bg}" stroke-width="${2 * b / k}" stroke-linejoin="round"`)] }[r.shape];
    const cut = special ? special[0] : r.rect ? `<rect x="0" y="0" width="${w}" height="${h}"/>` : `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}"/>`;
    const safe = special ? special[1] : r.rect ? `<rect x="${sf}" y="${sf}" width="${w - 2 * sf}" height="${h - 2 * sf}"/>` : `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2 - sf}"/>`;
    const bleed = special ? special[2] : r.rect ? `<rect x="${-b}" y="${-b}" width="${w + 2 * b}" height="${h + 2 * b}" fill="${r.bg}"/>` : `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2 + b}" fill="${r.bg}"/>`;
    return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${w + 2 * b}mm" height="${h + 2 * b}mm" viewBox="${-b} ${-b} ${w + 2 * b} ${h + 2 * b}">
<desc>${esc(d.code)} trim ${w}x${h}mm bleed ${b}mm safe ${sf}mm profile: ${esc(print.profile)} — convert text to outlines before RIP</desc>
<g id="Bleed">${bleed}</g>
<g id="Artwork" transform="scale(${k})">${r.inner}</g>
<g id="Safe-NOPRINT" fill="none" stroke="#00A0FF" stroke-width=".1" stroke-dasharray="1 1">${safe}</g>
<g id="${esc(print.cutName).replace(/\s/g, '-')}" fill="none" stroke="#FF00FF" stroke-width=".1">${cut}</g>
</svg>`;
  }
  g.SASticker = { render, mock, compose, production, esc, isThai, SCENES };
})(window);
