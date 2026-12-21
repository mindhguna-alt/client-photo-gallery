import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'
import { CONFIG } from './config'
import { loadStudio } from './db'

// ข้อมูลสตูดิโอ: ค่าเริ่มต้นจาก config.js แล้วถูกทับด้วยค่าที่ช่างภาพตั้งในหน้า /settings (เก็บใน Firestore)
// เก็บสำเนาไว้ในเครื่องด้วย เพื่อให้หน้าเว็บขึ้นชื่อถูกต้องทันทีไม่กระพริบ
const KEY = 'studio-v1'
const Ctx = createContext(null)
export const useStudio = () => useContext(Ctx)

const readCache = () => {
  try { return JSON.parse(localStorage.getItem(KEY)) } catch { return null }
}
const writeCache = (s) => {
  try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY) } catch {}
}

export function StudioProvider({ children }) {
  const [remote, setRemote] = useState(readCache)

  useEffect(() => {
    let off = false
    loadStudio()
      .then((s) => {
        if (off) return
        setRemote(s)
        writeCache(s)
      })
      .catch(() => {})
    return () => { off = true }
  }, [])

  const studio = useMemo(() => ({ ...CONFIG.STUDIO, ...(remote || {}) }), [remote])

  useEffect(() => {
    document.title = studio.name || 'Photo Gallery'
    document
      .querySelector('meta[name="apple-mobile-web-app-title"]')
      ?.setAttribute('content', (studio.name || 'Gallery').slice(0, 30))
  }, [studio.name])

  /** เรียกหลังบันทึก/รีเซ็ตในหน้า Settings เพื่ออัปเดตทั้งเว็บทันที */
  const setStudio = useCallback((s) => {
    setRemote(s)
    writeCache(s)
  }, [])

  const value = useMemo(() => ({ studio, setStudio, defaults: CONFIG.STUDIO }), [studio, setStudio])
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
