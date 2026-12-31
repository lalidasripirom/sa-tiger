/* ตั้งค่าการเชื่อมต่อ — ไฟล์นี้เปิดเผยต่อสาธารณะ
   ใส่ได้เฉพาะ public key เท่านั้น ห้ามใส่ secret key (skey_...) หรือ service_role key เด็ดขาด */
window.SA_CONFIG = {
  // เว้นว่าง = โหมดสาธิต (ข้อมูลเก็บในเบราว์เซอร์ ไม่มีการรับเงินจริง)
  supabaseUrl: '',        // เช่น https://xxxx.supabase.co
  supabaseAnonKey: '',    // anon / publishable key
  omisePublicKey: '',     // pkey_test_... (ใช้ TEST ก่อนเสมอ)

  // เว้นว่าง = ไม่โหลดสคริปต์ติดตามใด ๆ
  ga4: '',                // G-XXXXXXX
  metaPixel: '',
  tiktokPixel: ''
};
