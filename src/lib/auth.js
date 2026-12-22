import { useEffect, useState } from 'react'
import {
  createUserWithEmailAndPassword, onAuthStateChanged, sendPasswordResetEmail,
  signInWithEmailAndPassword, signOut,
} from 'firebase/auth'
import { ensureStudio, setPendingStudioName } from './db'
import { auth } from './firebaseConfig'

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
    isAdmin: !!state.user, // ใครล็อกอินได้ก็เข้า /admin ของตัวเอง (เห็นเฉพาะงานของตัวเองตามกฎ Firestore)
    logout: () => signOut(auth),
  }
}

export const login = (email, password) => signInWithEmailAndPassword(auth, email.trim(), password)
/** สมัครสมาชิกใหม่ แล้วสร้าง studios/{uid} ให้อัตโนมัติ */
export async function signUp(email, password, studioName) {
  setPendingStudioName(studioName)
  const cred = await createUserWithEmailAndPassword(auth, email.trim(), password)
  await ensureStudio(cred.user.uid).catch(() => {}) // ถ้าพลาด AdminGate จะสร้างซ้ำให้ตอนเข้าหน้า Admin
  return cred
}
export const resetPassword = (email) => sendPasswordResetEmail(auth, email.trim())

export function authErrorMessage(e) {
  switch (e?.code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
    case 'auth/email-already-in-use':
      return 'อีเมลนี้สมัครไว้แล้ว ลองเข้าสู่ระบบแทน'
    case 'auth/weak-password':
      return 'รหัสผ่านสั้นเกินไป ต้องมีอย่างน้อย 6 ตัวอักษร'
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
