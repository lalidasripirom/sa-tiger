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
    const W = rect ? 100 * sz.w / sz.h : 200, H = rect ? 100 : 200, mm = sz.h / H;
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
      out += `<circle cx="100" cy="100" r="100" fill="${bg}"/>`;
      if (d.ring === 'thin') out += `<circle cx="100" cy="100" r="98" fill="none" stroke="${ink}" stroke-width="1.4"/>`;
      if (d.ring === 'inset') out += `<circle cx="100" cy="100" r="91" fill="none" stroke="${ink}" stroke-width="1.6"/>`;
      if (d.ring === 'double') { const rc = pal || ink === '#222222' ? ink : '#FFE58A'; out += `<g fill="none" stroke="${rc}" stroke-width="1.4"><circle cx="100" cy="100" r="94"/><circle cx="100" cy="100" r="89.5"/></g>`; }
      const extras = c ? [c.msg && [c.msg.trim(), 11.5, 'ข้อความขอบคุณ'], c.ig && ['@' + c.ig, 10.5, 'ชื่อ Instagram']].filter(Boolean) : [];
      const up = extras.length === 2 ? 15 : extras.length ? 8 : 0;
      for (const l of d.lines) out += text(l.t, l.f, fit(l.t, l.f, l.s, chord(l.y > 100 ? l.y - up : l.y - up - l.s * .7, 82)), 100, l.y - up, ink, 'middle');
      if (c) {
        const n = c.name.trim(), y = 149 - up;
        out += text(n, fnt, fit(n, fnt, 18, chord(y + 3, 85), 'ชื่อร้าน'), 100, y, ink, 'middle', 0, 'name');
        extras.forEach(([t, s, what], i) => { const yy = y + 16 + i * 14; out += text(t, 'light', fit(t, 'light', s, chord(yy + 2, 85), what), 100, yy, ink, 'middle', 0, 'extra'); });
      } else out += text(d.small, 'sans', 10, 100, 152, ink, 'middle', .05);
    }
    const label = c ? `${d.name} ใส่ชื่อ ${c.name}` : `ลาย ${d.name}`;
    const svg = `<svg class="sticker ${rect ? 'is-rect' : 'is-round'}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(label)}">${out}</svg>`;
    return { svg, inner: out, w: W, h: H, bg, issues, rect: !!rect };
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
    const cut = r.rect ? `<rect x="0" y="0" width="${w}" height="${h}"/>` : `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2}"/>`;
    const safe = r.rect ? `<rect x="${sf}" y="${sf}" width="${w - 2 * sf}" height="${h - 2 * sf}"/>` : `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2 - sf}"/>`;
    const bleed = r.rect ? `<rect x="${-b}" y="${-b}" width="${w + 2 * b}" height="${h + 2 * b}" fill="${r.bg}"/>` : `<circle cx="${w / 2}" cy="${h / 2}" r="${w / 2 + b}" fill="${r.bg}"/>`;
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
