// ฟังก์ชันช่วยเรื่อง LINE ที่ทำงานฝั่งเบราว์เซอร์ล้วน (ไม่ต้องมีเซิร์ฟเวอร์/LINE API)

/** ลิงก์เปิดหน้าเลือกแชทใน LINE พร้อมข้อความที่เตรียมไว้ (แนบได้เฉพาะข้อความ/ลิงก์ ไม่แนบไฟล์รูป) */
export const lineShareUrl = (text) => `https://line.me/R/share?text=${encodeURIComponent(text)}`

/** เปิดอยู่ในเบราว์เซอร์ของแอป LINE หรือไม่ (ดาวน์โหลดไฟล์ในนี้มักไม่ทำงาน โดยเฉพาะ iPhone) */
export const isLineBrowser = () => /\bLine\//i.test(navigator.userAgent || '')

/** ต่อท้ายลิงก์ให้ LINE เปิดในเบราว์เซอร์หลักของเครื่อง (Safari/Chrome) แทนเบราว์เซอร์ในแอป */
export function externalUrl(href) {
  const u = new URL(href)
  u.searchParams.set('openExternalBrowser', '1')
  return u.toString()
}
