// ตรวจเบราว์เซอร์ในแอป (LINE/Facebook/Instagram ฯลฯ) และเด้งไปเปิดใน Chrome/เบราว์เซอร์หลัก
const ua = () => (typeof navigator === 'undefined' ? '' : navigator.userAgent || '')

export const isIOS = () =>
  /iPad|iPhone|iPod/.test(ua()) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
export const isAndroid = () => /Android/i.test(ua())

/** ชื่อแอปถ้าเปิดอยู่ในเบราว์เซอร์ของแอปนั้น (ดาวน์โหลดไฟล์ในนี้มักไม่ทำงาน) ไม่ใช่ → null */
export function inAppName() {
  const s = ua()
  if (/\bLine\//i.test(s)) return 'LINE'
  if (/FBAN|FBAV|FB_IAB|FBIOS/i.test(s)) return 'Facebook'
  if (/Instagram/i.test(s)) return 'Instagram'
  if (/Messenger/i.test(s)) return 'Messenger'
  if (/TikTok|musical_ly|BytedanceWebview|Bytedance/i.test(s)) return 'TikTok'
  if (/MicroMessenger/i.test(s)) return 'WeChat'
  if (/Twitter/i.test(s)) return 'X (Twitter)'
  return null
}

/** ลิงก์ที่สั่งเปิดหน้านี้ใน Google Chrome (Android: intent, iOS: googlechromes://) */
export function chromeUrl(href = window.location.href) {
  const u = new URL(href)
  if (isAndroid()) {
    return `intent://${u.host}${u.pathname}${u.search}${u.hash}#Intent;scheme=${u.protocol.replace(':', '')};package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(href)};end`
  }
  if (isIOS()) return href.replace(/^https:/, 'googlechromes:').replace(/^http:/, 'googlechrome:')
  return href
}

/** ให้ LINE เปิดในเบราว์เซอร์หลักของเครื่อง (ใช้ได้เฉพาะ LINE) */
export function defaultBrowserUrl(href = window.location.href) {
  const u = new URL(href)
  u.searchParams.set('openExternalBrowser', '1')
  return u.toString()
}

/** กันหน้าจอดับระหว่างดาวน์โหลด (ถ้าเครื่องรองรับ) คืนฟังก์ชันสำหรับปล่อย */
export async function keepAwake() {
  let lock = null
  let off = false
  const req = async () => {
    try {
      lock = await navigator.wakeLock?.request('screen')
    } catch {}
  }
  await req()
  const onVis = () => document.visibilityState === 'visible' && !off && req()
  document.addEventListener('visibilitychange', onVis)
  return () => {
    off = true
    document.removeEventListener('visibilitychange', onVis)
    lock?.release?.().catch(() => {})
  }
}
