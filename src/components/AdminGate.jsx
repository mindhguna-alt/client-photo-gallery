import { useEffect } from 'react'
import { useAdmin } from '../lib/auth'
import { ensureStudio } from '../lib/db'
import { useStudio, useStudioOwner } from '../lib/StudioContext'
import Login from './Login'

/** ด่านล็อกอินของช่างภาพ ใช้ครอบหน้า /admin และ /settings ใครล็อกอินได้ก็เข้าของตัวเองได้ หน้าลูกค้าไม่ผ่านด่านนี้ */
export default function AdminGate({ children }) {
  const { user, loading, logout } = useAdmin()
  const { setStudio } = useStudio()
  const uid = user?.uid || null
  useStudioOwner(uid)

  // บัญชีที่ยังไม่มี studios/{uid} (เช่นสร้างไม่สำเร็จตอนสมัคร) ให้สร้างอัตโนมัติ
  useEffect(() => {
    if (!uid) return
    ensureStudio(uid).then(setStudio).catch(() => {})
  }, [uid, setStudio])

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent" />
      </div>
    )
  }
  if (!user) return <Login />
  return children({ user, logout })
}
