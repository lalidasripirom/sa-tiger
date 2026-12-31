# SA-TIGER — ร้านสติกเกอร์ออนไลน์

เว็บ HTML/CSS/JS ล้วน ไม่ต้อง build เปิดบน GitHub Pages ได้ทันที

| ส่วน | ไฟล์ |
|---|---|
| หน้าร้าน | `index.html`, `css/style.css`, `js/app.js` |
| หน้าผู้ดูแล | `admin.html`, `js/admin.js` |
| สินค้า ราคา เนื้อหาเริ่มต้น | `js/data.js` (แก้ผ่าน `admin.html` ได้) |
| คำนวณราคา | `js/pricing.js` |
| วาดสติกเกอร์และไฟล์พิมพ์ | `js/stickers.js` |
| ตั้งค่าการเชื่อมต่อ | `js/config.js` |
| ฐานข้อมูลและ API | `backend/supabase/` |

## 1. Deploy บน GitHub Pages

```bash
git init -b main
git add .
git commit -m "SA-TIGER storefront"
gh repo create sa-tiger --public --source=. --push
```

จากนั้นไปที่ GitHub → Settings → Pages → Source: **Deploy from a branch** → `main` / `(root)`
เว็บจะอยู่ที่ `https://<username>.github.io/sa-tiger/`

ดูในเครื่อง: `python3 -m http.server 8000` แล้วเปิด <http://localhost:8000>

## 2. โหมดสาธิต (ค่าเริ่มต้น)

GitHub Pages ส่งได้แค่ไฟล์ ไม่มีเซิร์ฟเวอร์หรือฐานข้อมูล เมื่อยังไม่ตั้งค่า `js/config.js`:

- คำสั่งซื้อเก็บใน `localStorage` ของเบราว์เซอร์นั้น **ร้านจะไม่ได้รับออเดอร์** และไม่มีการเก็บเงิน
- `admin.html` ไม่มีล็อกอิน เพราะเห็นเฉพาะข้อมูลในเบราว์เซอร์ของตัวเอง
- แก้สินค้าหรือราคาให้ลูกค้าทุกคนเห็น: admin → ข้อมูลร้าน → ดาวน์โหลด `store.json` → แทนที่ `data/store.json` แล้ว push

## 3. เปิดระบบจริงด้วย Supabase + Omise

หน้าเว็บยังอยู่บน GitHub Pages ได้เหมือนเดิม

1. สร้างโปรเจกต์ Supabase แล้วรัน `backend/supabase/migrations/001_init.sql` และ `002_storage.sql` ใน SQL Editor
2. ปิดการสมัครสมาชิกสาธารณะใน Authentication สร้างผู้ใช้ผู้ดูแล 1 คน แล้วรัน
   `insert into public.admins values ('<user uuid>');`
3. ตั้งค่าความลับและ deploy (รันจากโฟลเดอร์ `backend`)

   ```bash
   supabase link --project-ref <ref>
   supabase secrets set OMISE_SECRET_KEY=skey_test_xxx \
     SITE_URL=https://<username>.github.io/sa-tiger/ \
     ALLOWED_ORIGIN=https://<username>.github.io
   # อีเมลยืนยัน (ไม่บังคับ): RESEND_API_KEY, MAIL_FROM
   supabase functions deploy shop
   supabase functions deploy omise-webhook --no-verify-jwt
   ```
4. Omise Dashboard (โหมด Test) → Webhooks → `https://<ref>.supabase.co/functions/v1/omise-webhook`
5. ใส่ `supabaseUrl`, `supabaseAnonKey`, `omisePublicKey` (`pkey_test_...`) ใน `js/config.js`
6. เข้า `admin.html` ล็อกอิน แล้ว**แก้และบันทึกอย่างน้อยหนึ่งช่องทั้งในข้อมูลร้านและโค้ดส่วนลด** เพื่อส่งข้อมูลเริ่มต้นขึ้นฐานข้อมูล
7. ทดสอบด้วยบัตรทดสอบและ PromptPay ใน Omise Test Mode ให้ครบ: สำเร็จ ปฏิเสธ 3-D Secure และหมดอายุ

**ห้าม** ใส่ `skey_...` หรือ `service_role` ใน `js/config.js` หรือ commit ขึ้น GitHub

### เปิดรับเงินจริง

เซิร์ฟเวอร์จะปฏิเสธการรับเงินจริงจนกว่าจะครบ: ยืนยันราคาและนโยบายในหน้าผู้ดูแล, Omise อนุมัติบัญชี, เปลี่ยนเป็น live key ทั้งสองฝั่ง และตั้ง `status.livePayments` เป็น `true` ในข้อมูลร้าน:

```sql
update public.store_docs set doc = jsonb_set(doc, '{status,livePayments}', 'true'), rev = rev + 1 where id = 'public';
```

### โครงสร้างฐานข้อมูล

- `store_docs` — แถว `public` (สินค้า ราคา เนื้อหา) และ `private` (โค้ดส่วนลด แม่แบบงานพิมพ์)
- `orders` — ออเดอร์ แบบที่ลูกค้ายืนยัน ยอดเงิน และสถานะ เขียนได้ผ่าน Edge Function เท่านั้น
- `admins` — ผู้มีสิทธิ์หน้าผู้ดูแล
- `settle_order()` — เปลี่ยนสถานะชำระเงินและตัดสต็อกครั้งเดียวต่อออเดอร์

## 4. สิ่งที่ยังต้องทำก่อนขายจริง

- [ ] ราคาจริง ค่าส่ง ระยะเวลาผลิต (ตอนนี้เป็นตัวเลขตัวอย่างทั้งหมด)
- [ ] นโยบายจัดส่ง คืนเงิน ความเป็นส่วนตัว และข้อกำหนด (ตอนนี้เป็นฉบับร่าง)
- [ ] ข้อมูลติดต่อและบัญชีโซเชียล
- [ ] ภาพถ่ายสินค้าจริง (ตอนนี้เป็นภาพ concept ที่สร้างด้วย AI จาก Brand Book วางลายจริงทับ)
- [ ] ผลทดสอบวัสดุ ก่อนแสดงข้อความกันน้ำหรือความทนทาน
- [ ] ตรวจเครื่องหมายการค้า โดเมน และงานวาดเสือฉบับสุดท้าย (`assets/tiger.svg` วาดใหม่ตามภาพในเล่ม)
- [ ] ปรู๊ฟสีและขนาดตัวอักษรบนวัสดุจริง ไฟล์พิมพ์ SVG ต้องแปลงฟอนต์เป็นเส้นก่อนส่งเครื่อง
- [ ] การจำกัดจำนวนคำขอ (rate limit) หน้า checkout และการคืนเงินผ่าน API ยังไม่มี ต้องคืนเงินใน Omise Dashboard หรือธนาคารแล้วบันทึกในหน้าผู้ดูแล
- [ ] Google Search Console: ยืนยันโดเมนและเพิ่ม sitemap เมื่อได้ URL จริง และเปลี่ยน `og:image` เป็น URL เต็ม
- [ ] GA4 / Meta Pixel / TikTok Pixel: ใส่ ID ใน `js/config.js` ระบบจะขอความยินยอมก่อนโหลด

## 5. ทดสอบ

```bash
node --test tests/
```

เมื่อแก้ `js/pricing.js` ให้คัดลอกไปที่ `backend/supabase/functions/_shared/pricing.js` ด้วย ชุดทดสอบจะเตือนถ้าไม่ตรงกัน

## การสั่งซื้อทาง LINE (ค่าเริ่มต้น)

ปุ่มในตะกร้าสร้างภาพสรุปออเดอร์ (`js/slip.js`) บันทึกลงเครื่องลูกค้า แล้วพาไปแอดไลน์ร้าน

- ลิงก์แอดไลน์: `business.line` ใน `js/data.js` หรือหน้า `admin.html` แท็บข้อมูลร้าน
- ภาพ QR: `assets/line-qr.jpg` ต้องเปลี่ยนพร้อมลิงก์ (ถ้าลิงก์ต่างจากค่าใน `js/data.js` เว็บจะซ่อน QR)
- ออเดอร์แบบนี้ไม่เข้าระบบหลังร้าน ร้านรับจากแชต LINE
- กลับไปใช้หน้าชำระเงินบนเว็บ: ตั้ง `status.checkout` เป็น `'web'` ใน `js/data.js`
