import { createContext, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react'
import { CONFIG } from './config'
import { loadStudio } from './db'

// ข้อมูลสตูดิโอแยกตามทีม (studios/{uid})
//  - หน้า Admin/Settings: ใช้ของช่างภาพที่ล็อกอิน
//  - หน้าลูกค้า: ใช้ของเจ้าของงาน (project.ownerUid)
// หน้าเรียกใช้ useStudioOwner(uid) เพื่อบอกว่าตอนนี้ต้องแสดงสตูดิโอของใคร
// เก็บสำเนาไว้ในเครื่อง "แยกตาม uid" เพื่อให้ชื่อขึ้นทันทีไม่กระพริบ และไม่ปนกันระหว่างทีม
const key = (uid) => `studio-v2-${uid}`
const Ctx = createContext(null)
export const useStudio = () => useContext(Ctx)

const readCache = (uid) => {
  try { return JSON.parse(localStorage.getItem(key(uid))) } catch { return null }
}
const writeCache = (uid, s) => {
  try { localStorage.setItem(key(uid), JSON.stringify(s)) } catch {}
}

export function useStudioOwner(uid) {
  const { setOwner } = useStudio()
  useLayoutEffect(() => {
    setOwner(uid || null)
  }, [uid, setOwner])
}

export function StudioProvider({ children }) {
  const [st, setSt] = useState({ uid: null, data: null, fetched: false })

  const setOwner = useCallback((uid) => {
    setSt((s) => (s.uid === uid ? s : { uid, data: uid ? readCache(uid) : null, fetched: false }))
  }, [])

  useEffect(() => {
    const uid = st.uid
    if (!uid) return
    let off = false
    loadStudio(uid)
      .then((d) => {
        if (off) return
        setSt((s) => (s.uid === uid ? { ...s, data: d, fetched: true } : s))
        if (d) writeCache(uid, d)
      })
      .catch(() => {
        if (!off) setSt((s) => (s.uid === uid ? { ...s, fetched: true } : s))
      })
    return () => { off = true }
  }, [st.uid])

  const studio = useMemo(() => ({ ...CONFIG.STUDIO, ...(st.data || {}) }), [st.data])
  const title = st.uid ? studio.name : CONFIG.APP_NAME

  useEffect(() => {
    document.title = title || CONFIG.APP_NAME
    document
      .querySelector('meta[name="apple-mobile-web-app-title"]')
      ?.setAttribute('content', (title || 'Gallery').slice(0, 30))
  }, [title])

  /** เรียกหลังบันทึกในหน้า Settings / หลังสร้างสตูดิโอ เพื่ออัปเดตทั้งเว็บทันที */
  const setStudio = useCallback((patch) => {
    setSt((s) => {
      const data = { ...(s.data || {}), ...patch }
      if (s.uid) writeCache(s.uid, data)
      return { ...s, data, fetched: true }
    })
  }, [])

  const value = useMemo(
    () => ({
      studio,
      setStudio,
      setOwner,
      ownerUid: st.uid,
      fresh: st.fetched, // โหลดจาก Firestore แล้ว (ใช้ก่อนแสดงฟอร์มตั้งค่า)
      ready: !st.uid || st.fetched || !!st.data, // พอแสดงชื่อ/ช่องทางติดต่อได้แล้ว ไม่ต้องเห็นค่าเริ่มต้นกระพริบ
    }),
    [studio, setStudio, setOwner, st],
  )
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>
}
