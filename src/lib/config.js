// ============================================================
//  CONFIG — แก้ข้อมูลสตูดิโอและ API Key ได้ที่ไฟล์นี้ไฟล์เดียว
// ============================================================

export const CONFIG = {
  // Google Drive API Key (ดูวิธีสร้างใน README.md)
  GOOGLE_API_KEY: 'AIzaSyBso7RyCFO_3iGuSxqchuokok19llm0vtQ',

  // อีเมลของช่างภาพ/ทีมที่เข้าหน้า Admin ได้ (ต้องตรงกับที่ใส่ในกฎ Firestore ด้วย ดู README ข้อ 2)
  // หน้าลูกค้า (/live, /gallery/...) ไม่ต้องล็อกอิน
  ADMIN_EMAILS: ['mindhguna@gmail.com'],

  // ข้อมูลสตูดิโอ (แสดงใน Footer และปุ่มลอยมุมขวาล่าง)
  STUDIO: {
    name: 'Meelux. Studio',
    tagline: 'Wedding · Ordination · Events',
    phone: '0927697123',
    lineId: 'Sarotee', // ไม่ต้องใส่ @ นำหน้า
    facebook: 'https://www.facebook.com/Meelux.Studio/',
    instagram: 'https://www.instagram.com/mindhug_95?bqrl=MThzMnFrMTZ2dDlmYw==',
  },

  // ธีมสีเริ่มต้น (id จาก src/lib/theme.js)
  DEFAULT_THEME: 'champagne',

  // ค้างรีเฟรชอัตโนมัติหน้าแกลลอรี่ทุกกี่วินาที (0 = ปิด)
  AUTO_REFRESH_SECONDS: 10,
}
