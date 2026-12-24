import { useEffect, useRef } from 'react'

/**
 * วางไว้ในหน้าต่างที่ซ้อนขึ้นมา (sheet / lightbox / โหมดเลือกรูป) เพื่อให้ปุ่มย้อนกลับของมือถือ/เบราว์เซอร์
 * ปิดหน้าต่างนั้นก่อน แทนที่จะออกจากหน้าแกลลอรี่ ใช้ได้ซ้อนกันหลายชั้น
 */
export default function BackClose({ onClose }) {
  const cb = useRef(onClose)
  cb.current = onClose
  useEffect(() => {
    let pushed = false
    let poppedByUser = false
    const state = { overlay: Math.random().toString(36).slice(2) }
    const onPop = () => {
      poppedByUser = true
      cb.current()
    }
    // เลื่อนไปทำหลัง mount เล็กน้อย กัน React StrictMode ติดตั้ง/ถอดซ้ำแล้วย้อนประวัติเอง
    const t = setTimeout(() => {
      window.history.pushState(state, '')
      pushed = true
      window.addEventListener('popstate', onPop)
    }, 0)
    return () => {
      clearTimeout(t)
      window.removeEventListener('popstate', onPop)
      // ปิดด้วยปุ่มบนหน้าจอ → เอารายการที่เราเพิ่มไว้ในประวัติออก
      if (pushed && !poppedByUser && window.history.state === state) window.history.back()
    }
  }, [])
  return null
}
