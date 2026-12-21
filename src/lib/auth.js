import { useEffect, useState } from 'react'
import {
  onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut,
} from 'firebase/auth'
import { CONFIG } from './config'
import { auth } from './firebaseConfig'

/** ตรวจรายชื่ออีเมลฝั่งหน้าเว็บ (เพื่อประสบการณ์ใช้งาน) ส่วนการป้องกันจริงอยู่ที่กฎ Firestore */
export function isAllowedEmail(email) {
  const list = (CONFIG.ADMIN_EMAILS || []).map((x) => x.toLowerCase())
  return !list.length || list.includes((email || '').toLowerCase())
}

/** สถานะล็อกอินของช่างภาพ ใช้ได้ทั้งหน้า Admin และหน้าลูกค้า (ลูกค้าจะเป็น user = null) */
export function useAdmin() {
  const [state, setState] = useState({ user: null, loading: true })
  useEffect(
    () =>
      onAuthStateChanged(
        auth,
        (user) => setState({ user, loading: false }),
        () => setState({ user: null, loading: false }),
      ),
    [],
  )
  return {
    user: state.user,
    loading: state.loading,
    isAdmin: !!state.user && isAllowedEmail(state.user.email),
    logout: () => signOut(auth),
  }
}

export const login = (email, password) => signInWithEmailAndPassword(auth, email.trim(), password)
export const resetPassword = (email) => sendPasswordResetEmail(auth, email.trim())

export function authErrorMessage(e) {
  switch (e?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
    case 'auth/too-many-requests':
      return 'ลองผิดหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่'
    case 'auth/network-request-failed':
      return 'เชื่อมต่ออินเทอร์เน็ตไม่ได้'
    case 'auth/operation-not-allowed':
      return 'ยังไม่ได้เปิดการล็อกอินด้วยอีเมลใน Firebase Console (ดู README ข้อ 2)'
    case 'auth/invalid-api-key':
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
      return 'ค่า Firebase ไม่ถูกต้อง ตรวจสอบไฟล์ firebaseConfig.js'
    default:
      return e?.message || 'เข้าสู่ระบบไม่สำเร็จ'
  }
}
