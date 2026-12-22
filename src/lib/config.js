// ============================================================
//  CONFIG — แก้ข้อมูลสตูดิโอและ API Key ได้ที่ไฟล์นี้ไฟล์เดียว
// ============================================================

export const CONFIG = {
  // Google Drive API Key (ดูวิธีสร้างใน README.md)
  GOOGLE_API_KEY: 'AIzaSyBso7RyCFO_3iGuSxqchuokok19llm0vtQ',

  // ชื่อแอป (แสดงที่หน้าล็อกอินและแท็บเบราว์เซอร์ตอนยังไม่รู้ว่าเป็นของทีมไหน)
  APP_NAME: 'Client Photo Gallery',

  // เปิดให้สมัครสมาชิกใหม่ในหน้าล็อกอินหรือไม่ (ทีมสมัครครบแล้วตั้งเป็น false เพื่อกันคนนอนสมัคร)
  ALLOW_SIGNUP: true,

  // ข้อมูลสตูดิโอสำรอง ใช้เมื่อยังไม่มีข้อมูลใน Firestore (ปกติแต่ละทีมตั้งเองที่ /settings)
  STUDIO: {
    name: 'Your Studio Name',
    tagline: 'Wedding · Ordination · Events',
    phone: '0812345678',
    lineId: 'yourlineid', // ไม่ต้องใส่ @ นำหน้า
    facebook: 'https://facebook.com/yourstudio',
    instagram: 'https://instagram.com/yourstudio',
  },

  // ธีมสีเริ่มต้น (id จาก src/lib/theme.js)
  DEFAULT_THEME: 'champagne',

  // ค้างรีเฟรชอัตโนมัติหน้าแกลลอรี่ทุกกี่วินาที (0 = ปิด)
  AUTO_REFRESH_SECONDS: 15,
}
