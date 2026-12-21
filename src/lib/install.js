import { useEffect, useState } from 'react'

// เบราว์เซอร์ (Chrome/Edge/Android) ส่งอีเวนต์ beforeinstallprompt มาครั้งเดียวตอนโหลดหน้า
// จึงต้องดักไว้ตั้งแต่ main.jsx แล้วค่อยให้ปุ่มในหน้าล็อกอินเรียกใช้ภายหลัง
let deferred = null
const listeners = new Set()
const notify = () => listeners.forEach((f) => f())

export function initInstall() {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    deferred = e
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    notify()
  })
}

export function useInstall() {
  const [, tick] = useState(0)
  useEffect(() => {
    const f = () => tick((n) => n + 1)
    listeners.add(f)
    return () => listeners.delete(f)
  }, [])

  const ua = navigator.userAgent || ''
  const standalone =
    window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true
  const isIOS =
    /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  // เบราว์เซอร์ในแอปอื่น (LINE, Facebook, Instagram) ติดตั้งไม่ได้
  const inAppBrowser = /Line\/|FBAN|FBAV|Instagram|MicroMessenger/i.test(ua)

  const install = async () => {
    if (!deferred) return false
    deferred.prompt()
    const { outcome } = await deferred.userChoice
    deferred = null
    notify()
    return outcome === 'accepted'
  }

  return { standalone, isIOS, inAppBrowser, canPrompt: !!deferred, install }
}
