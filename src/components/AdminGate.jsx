import { useAdmin } from '../lib/auth'
import Login from './Login'

/** ด่านล็อกอินของช่างภาพ ใช้ครอบหน้า /admin และ /settings หน้าลูกค้าไม่ผ่านด่านนี้ */
export default function AdminGate({ children }) {
  const { user, loading, isAdmin, logout } = useAdmin()
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent" />
      </div>
    )
  }
  if (!user) return <Login />
  if (!isAdmin) {
    return (
      <div className="mx-auto flex min-h-screen max-w-sm flex-col items-center justify-center px-6 text-center">
        <h1 className="font-serif text-2xl font-semibold">บัญชีนี้ไม่มีสิทธิ์จัดการ</h1>
        <p className="mt-2 text-sm text-muted">{user.email} ไม่อยู่ในรายชื่อ ADMIN_EMAILS ของแอปนี้</p>
        <button className="btn btn-primary mt-5" onClick={logout}>ออกจากระบบ</button>
      </div>
    )
  }
  return children({ user, logout })
}
