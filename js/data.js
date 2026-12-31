/* ค่าเริ่มต้นของร้าน แก้ได้ทั้งหมดผ่าน admin.html */
(function (g) {
  const ROUND = [['r3', 3], ['r4', 4], ['r5', 5], ['r6', 6], ['r7', 7]];
  const SQUARE = [['q3', 3], ['q4', 4], ['q5', 5], ['q6', 6], ['q7', 7]], HEART = [['h3', 3], ['h4', 4], ['h5', 5], ['h6', 6], ['h7', 7]];
  const OVAL = [['o3', 3], ['o4', 4], ['o5', 5], ['o6', 6], ['o7', 7]]; // วงรีแนวนอน สูง 70% ของกว้าง
  const RECT = [['s3x8', 3, 8], ['s4x10', 4, 10], ['s5x12', 5, 12], ['s5x15', 5, 15]];
  const sizes = [
    ...ROUND.map(([id, d]) => ({ id, shape: 'round', w: d * 10, h: d * 10, label: `กลม ${d} ซม.`, on: true })),
    ...SQUARE.map(([id, d]) => ({ id, shape: 'square', w: d * 10, h: d * 10, label: `สี่เหลี่ยม ${d} × ${d} ซม.`, on: true })),
    ...HEART.map(([id, d]) => ({ id, shape: 'heart', w: d * 10, h: d * 10, label: `หัวใจ ${d} ซม.`, on: true })),
    ...OVAL.map(([id, d]) => ({ id, shape: 'oval', w: d * 10, h: d * 7, label: `วงรี ${d} × ${d * 7 / 10} ซม.`, on: true })),
    ...RECT.map(([id, h, w]) => ({ id, shape: 'rect', w: w * 10, h: h * 10, label: `ยาว ${h} × ${w} ซม.`, on: true }))
  ];
  const quantities = [
    { n: 100, name: 'Starter Pack', on: true }, { n: 300, name: 'Small Business Pack', on: true },
    { n: 500, name: 'Business Pack', on: true }, { n: 1000, name: 'Wholesale Pack', on: true },
    { n: 3000, name: 'Bulk Pack', on: true }
  ];
  // ราคาตัวอย่างสำหรับโหมดพัฒนาเท่านั้น
  const base = { 100: 99, 300: 239, 500: 349, 1000: 599, 3000: 1590 };
  const factor = { r3: 1, r4: 1.2, r5: 1.45, r6: 1.75, r7: 2.1, s3x8: 1.6, s4x10: 2.1, s5x12: 2.7, s5x15: 3.2 };
  for (const [id, d] of [...SQUARE, ...HEART, ...OVAL]) factor[id] = factor['r' + d]; // ตั้งต้นเท่าทรงกลมขนาดเดียวกัน
  const prices = {};
  for (const s in factor) { prices[s] = {}; for (const q in base) prices[s][q] = Math.round(base[q] * factor[s] / 10) * 10 - 1; }

  const R = [...ROUND, ...SQUARE, ...HEART, ...OVAL].map(x => x[0]), S = RECT.map(x => x[0]);
  const L = (t, f, s, y) => ({ t, f, s, y });
  const d = (code, col, name, bg, ink, ring, small, lines, rect) => ({
    code, col, name, bg, ink, ring, small, lines, rect: rect || null,
    sizes: rect ? [...R, ...S] : [...R], on: true, custom: true, stock: null, photos: [], priceOverride: {}
  });
  const O = '#FF6B2C', Y = '#FFE58A', I = '#FAF7EF', K = '#222222', B = '#ADCFF5', W = '#FFFFFF';
  const designs = [
    d('MN-01', 'minimal', 'Thank you.', W, K, 'thin', 'WITH CARE', [L('Thank you.', 'sans', 31, 106)], { t: 'Thank you.', f: 'sans', bg: Y, ink: K }),
    d('MN-02', 'minimal', 'Packed with love', I, K, 'none', 'WITH LOVE', [L('packed', 'light', 38, 88), L('with love', 'serifi', 36, 121)], { t: 'PACKED WITH LOVE', f: 'bold', bg: O, ink: K }),
    d('MN-03', 'minimal', 'Hello.', B, K, 'inset', 'GOOD THINGS', [L('HELLO.', 'bold', 41, 110)]),
    d('MN-04', 'minimal', 'Good things.', K, I, 'inset', 'FOR YOU', [L('Good', 'serif', 44, 86), L('things.', 'serif', 44, 122)]),
    d('PL-01', 'playful', 'Thank you!', O, K, 'none', 'HAPPY MAIL', [L('THANK', 'bold', 46, 87), L('YOU!', 'bold', 46, 126)]),
    d('PL-02', 'playful', 'Happy mail', B, K, 'inset', 'WITH LOVE', [L('HAPPY', 'bold', 44, 87), L('MAIL', 'serifi', 50, 126)], { t: 'Happy mail', f: 'serifi', bg: B, ink: K }),
    d('PL-03', 'playful', 'You made my day!', Y, K, 'inset', 'FOR YOU', [L('You made', 'serifi', 35, 84), L('my day!', 'serifi', 45, 122)]),
    d('PL-04', 'playful', 'A little something', O, K, 'none', 'WITH CARE', [L('A little', 'bold', 39, 86), L('something', 'bold', 30, 118)], { t: 'A little something for you', f: 'serifi', bg: K, ink: I }),
    d('PR-01', 'premium', 'Thank you', K, I, 'double', 'WITH LOVE', [L('Thank you', 'serifi', 37, 108)]),
    d('PR-02', 'premium', 'With love', W, K, 'thin', 'THANK YOU', [L('With', 'serif', 38, 82), L('love', 'serifi', 54, 121)]),
    d('PR-03', 'premium', 'Just for you', K, I, 'double', 'FOR YOU', [L('Just', 'serifi', 42, 84), L('for you', 'serif', 40, 121)]),
    d('PR-04', 'premium', 'Merci', Y, K, 'double', 'WITH CARE', [L('Merci', 'serifi', 58, 112)])
  ];
  const TBC = 'รอเจ้าของร้านยืนยันข้อมูลก่อนเปิดขายจริง';

  g.SA_DEFAULTS = {
    rev: 0,
    // checkout: 'line' = บันทึกภาพสรุปแล้วสั่งทาง LINE, 'web' = กรอกที่อยู่และชำระบนเว็บ
    status: { checkout: 'line', pricesConfirmed: false, policiesConfirmed: false, livePayments: false },
    business: { name: 'SA-TIGER', legal: '', taxId: '', phone: '', email: '', address: '', line: 'https://line.me/ti/p/hJnnEtuTjD', instagram: '', facebook: '', tiktok: '' },
    material: { name: 'PP ขาวเงา (White glossy PP)', note: 'วัสดุตั้งต้นสำหรับสาธิต ร้านกำลังทดสอบการยึดติดบนกล่องคราฟต์ กระดาษเคลือบ และกระดาษทิชชู่', claimApproved: false, claim: '' },
    sizes, quantities, prices,
    fees: { name: 50, full: 80 },
    shipping: { flat: 50, freeFrom: 1000 },
    production: { readyDays: 2, customDays: 5, capacityPerDay: 10000, queued: 0 },
    limits: { nameMax: 32, igMax: 30, messageMax: 40, minLatin: 1.5, minThai: 1.8 },
    // [รหัส, ชื่อ, สีพื้น, สีตัวอักษร] รหัสเดิมห้ามเปลี่ยน เพราะตะกร้าและออเดอร์อ้างอิงอยู่
    palettes: Object.entries({
      soft: [
        ['white', 'ขาว', W, K], ['ivory', 'งาช้าง', I, K], ['beige', 'เบจ', '#EADBC8', K], ['peach', 'พีช', '#FFD3B8', K],
        ['coral-soft', 'คอรัลอ่อน', '#FFBDB0', K], ['pink-soft', 'ชมพูอ่อน', '#FBCFDD', K], ['butter', 'ครีมเนย', '#FFF3BF', K], ['mint', 'มิ้นต์', '#C9EFDB', K],
        ['sage', 'เขียวเสจ', '#C5D3B8', K], ['blue', 'ฟ้าอ่อน', B, K], ['lavender', 'ลาเวนเดอร์', '#D9CDF5', K], ['gray-soft', 'เทาอ่อน', '#DDDFE3', K]
      ],
      bright: [
        ['red', 'แดง', '#D3222F', W], ['orange', 'ส้มเสือ', O, K], ['amber', 'เหลืองทอง', '#FFB81C', K], ['yellow', 'เหลืองเนย', Y, K],
        ['lime', 'เขียวมะนาว', '#B9D936', K], ['green', 'เขียวสด', '#3DB56B', K], ['teal', 'เขียวน้ำทะเล', '#22B8AE', K], ['sky', 'ฟ้าสด', '#45B4F5', K],
        ['royal', 'น้ำเงินสด', '#2459D6', W], ['purple', 'ม่วงสด', '#7A3FD1', W], ['magenta', 'บานเย็น', '#CC1F73', W], ['pink', 'ชมพูสด', '#FF86B0', K]
      ],
      deep: [
        ['black', 'ดำหมึก', K, I], ['charcoal', 'เทาเข้ม', '#4A4E55', I], ['chocolate', 'น้ำตาลช็อกโกแลต', '#4E3025', I], ['rust', 'อิฐ', '#9A3E1C', I],
        ['burgundy', 'แดงไวน์', '#6E1A2B', I], ['berry', 'ชมพูเบอร์รี', '#86214F', I], ['plum', 'ม่วงเข้ม', '#472663', I], ['navy', 'กรมท่า', '#1B2A52', I],
        ['ocean', 'น้ำเงินทะเลลึก', '#14506B', I], ['teal-deep', 'เขียวหัวเป็ด', '#0F5552', I], ['forest', 'เขียวป่า', '#1F4A33', I], ['olive', 'เขียวมะกอก', '#5A5B24', I]
      ]
    }).flatMap(([tone, a]) => a.map(([id, name, bg, ink]) => ({ id, name, bg, ink, tone, on: true }))),
    messages: ['ขอบคุณที่อุดหนุนร้านเล็ก ๆ ของเรา', 'ขอบคุณจากใจ', 'ตั้งใจแพ็กให้คุณ', 'Made with love.', 'Good things inside.', 'With love, always.'],
    collections: [
      { id: 'minimal', no: '01', name: 'Minimal', th: 'ตัวอักษรเรียบ จัดวางสะอาดตา ใช้ได้กับพัสดุทุกวัน', scene: 'glassine', on: true },
      { id: 'playful', no: '02', name: 'Playful', th: 'ตัวหนา สีสด ให้กล่องดูอารมณ์ดีตั้งแต่ยังไม่เปิด', scene: 'kraft', on: true },
      { id: 'premium', no: '03', name: 'Premium', th: 'ตัวอักษรเซริฟ เหมาะกับกล่องของขวัญและเครื่องประดับ', scene: 'tissue', on: true, chip: false },
      { id: 'handmade', no: '04', name: 'Handmade', th: 'ลายมือเขียนและภาพวาดประกอบ', scene: 'glassine', on: false },
      { id: 'retro', no: '05', name: 'Retro', th: 'กลิ่นอายแสตมป์ไปรษณีย์ยุคเก่า', scene: 'kraft', on: false },
      { id: 'boxseal', no: '06', name: 'Box Seal', th: 'แถบยาวสำหรับปิดฝากล่องพัสดุ', scene: 'kraft', on: false }
    ],
    designs,
    reviews: [],
    info: [
      { t: 'ขั้นตอนการผลิต', b: 'ออกแบบและพิมพ์ในโรงพิมพ์ของครอบครัว งานใส่ชื่อร้านจะผ่านการตรวจไฟล์ก่อนเข้าเครื่องพิมพ์ทุกครั้ง' },
      { t: 'วัสดุ', b: '{material}' },
      { t: 'การจัดส่ง', b: 'ส่งทั่วประเทศไทย ค่าส่งแสดงในตะกร้าและในภาพสรุปออเดอร์' },
      { t: 'งานใส่ชื่อร้าน', b: 'คุณจะเห็นตัวอย่างและต้องยืนยันตัวสะกดก่อนสั่ง ร้านผลิตตามแบบที่คุณยืนยัน' },
      { t: 'สั่งซื้อทาง LINE', b: 'บันทึกภาพสรุปออเดอร์จากตะกร้า แล้วส่งให้ร้านใน LINE เว็บไซต์นี้ไม่ขอและไม่เก็บข้อมูลบัตร' },
      { t: 'ติดต่อร้าน', b: 'ช่องทางติดต่อทั้งหมดอยู่ท้ายหน้าเว็บ' }
    ],
    faq: [
      { q: 'สั่งขั้นต่ำกี่ดวง?', a: 'เริ่มต้นที่ {minqty} ดวงต่อหนึ่งลาย และเลือกหลายลายในออเดอร์เดียวกันได้' },
      { q: 'สามารถใส่ชื่อร้านได้ไหม?', a: 'ได้ กดเพิ่มลงตะกร้าที่ลายที่ชอบ เลือก “Custom ชื่อร้านฉัน” แล้วพิมพ์ชื่อ ตัวอย่างจะเปลี่ยนตามทันที รองรับทั้งไทยและอังกฤษ' },
      { q: 'สติกเกอร์กันน้ำไหม?', a: '{claim}' },
      { q: 'ใช้เวลาผลิตกี่วัน?', a: 'ค่าประมาณปัจจุบัน: แบบสำเร็จรูป {readyDays} วันทำการ และแบบใส่ชื่อร้าน {customDays} วันทำการ สอบถามวันจัดส่งกับร้านได้ทาง LINE' },
      { q: 'เลือกขนาดอย่างไร?', a: 'ดูหัวข้อ “เทียบขนาดบนกล่อง” ด้านบน หรือวัดพื้นที่ที่จะติดด้วยไม้บรรทัดก่อนสั่ง ขนาดจริงยึดตามเซนติเมตรที่ระบุ' },
      { q: 'สามารถขอดูตัวอย่างก่อนผลิตได้ไหม?', a: 'งานใส่ชื่อร้านมีตัวอย่างดิจิทัลให้ตรวจและยืนยันก่อนสั่งทุกครั้ง ส่วนตัวอย่างพิมพ์จริง: ' + TBC },
      { q: 'มีบริการออกใบกำกับภาษีไหม?', a: 'แจ้งร้านทาง LINE ตอนส่งภาพสรุปออเดอร์ เงื่อนไขการออกเอกสาร: ' + TBC },
      { q: 'ชำระผ่านบัตรเครดิตได้ไหม?', a: 'ตอนนี้ยังไม่รับชำระเงินบนเว็บไซต์ สอบถามช่องทางชำระเงินกับร้านได้ทาง LINE' },
      { q: 'สั่งซื้อแบบเดิมซ้ำได้อย่างไร?', a: 'ส่งภาพสรุปออเดอร์เดิมให้ร้านทาง LINE หรือเลือกแบบเดิมในเว็บแล้วบันทึกภาพใหม่เพื่อดูราคาปัจจุบัน' },
      { q: 'หากได้รับสินค้าผิดหรือชำรุดต้องทำอย่างไร?', a: 'เงื่อนไขการเคลม: ' + TBC }
    ],
    policies: {
      shipping: { t: 'นโยบายการจัดส่ง', b: '[ฉบับร่าง — ' + TBC + ']\n\nโปรดระบุ: บริษัทขนส่ง พื้นที่จัดส่ง ค่าจัดส่ง ระยะเวลาผลิตและจัดส่ง และขั้นตอนเมื่อพัสดุสูญหาย' },
      refund: { t: 'นโยบายการยกเลิกและคืนเงิน', b: '[ฉบับร่าง — ' + TBC + ']\n\nโปรดระบุ: ยกเลิกได้ถึงขั้นตอนใด เงื่อนไขของงานใส่ชื่อร้าน การเคลมสินค้าผิดหรือชำรุด และระยะเวลาคืนเงิน' },
      privacy: { t: 'นโยบายความเป็นส่วนตัว', b: '[ฉบับร่าง — ' + TBC + ']\n\nโปรดระบุ: ข้อมูลที่เก็บ วัตถุประสงค์ ระยะเวลาเก็บ ผู้รับข้อมูล สิทธิของเจ้าของข้อมูลตาม PDPA และช่องทางติดต่อ' },
      terms: { t: 'ข้อกำหนดและเงื่อนไข', b: '[ฉบับร่าง — ' + TBC + ']\n\nโปรดระบุ: เงื่อนไขการสั่งซื้อ สิทธิในงานออกแบบ ความรับผิดชอบต่อตัวสะกดที่ลูกค้ายืนยัน และข้อมูลผู้ประกอบการ' }
    },
    bank: { on: true, bank: '', name: '', number: '' }
  };
  // ส่วนที่ไม่ส่งออกไปหน้าเว็บสาธารณะ
  g.SA_PRIVATE_DEFAULTS = {
    discounts: [{ code: 'DEMO10', type: 'pct', value: 10, min: 0, on: true }],
    print: { bleed: 2, safe: 2, cutName: 'CutContour', profile: 'รอกำหนดหลังพิมพ์ปรู๊ฟสี' }
  };
  g.SA_STATUS = {
    pending: 'รอชำระเงิน', paid: 'ชำระเงินแล้ว', prepress: 'กำลังเตรียมงานพิมพ์', printing: 'กำลังผลิต',
    packing: 'กำลังบรรจุสินค้า', shipped: 'จัดส่งแล้ว', done: 'สำเร็จ', cancelled: 'ยกเลิก', refunded: 'คืนเงินแล้ว'
  };
  g.SA_PAY = { pending: 'รอชำระ', successful: 'สำเร็จ', failed: 'ไม่สำเร็จ', expired: 'หมดอายุ', refunded: 'คืนเงินแล้ว' };
})(globalThis);
