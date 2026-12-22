import { useState } from 'react'
import { authErrorMessage, login, resetPassword, signUp } from '../lib/auth'
import { CONFIG } from '../lib/config'
import { firebaseConfig } from '../lib/firebaseConfig'
import { useInstall } from '../lib/install'
import Icon from './Icon'

/** ปุ่มติดตั้งเป็นแอป: Android/Chrome กดติดตั้งได้ทันที ส่วน iPhone แสดงขั้นตอน (iOS ไม่ให้เว็บสั่งติดตั้งเอง) */
function InstallApp() {
  const { standalone, isIOS, inAppBrowser, canPrompt, install } = useInstall()
  const [help, setHelp] = useState(false)
  if (standalone) return null

  const onClick = async () => {
    if (canPrompt) {
      const ok = await install()
      if (!ok) setHelp(false)
    } else {
      setHelp((h) => !h)
    }
  }

  return (
    <div className="mt-5 border-t border-line pt-5">
      <button type="button" onClick={onClick} className="btn btn-ghost w-full !border-accent !py-3 text-accent">
        <Icon name="download" size={16} /> ติดตั้งเป็นแอปบนมือถือ
      </button>
      {help && !canPrompt && (
        <div className="fade-up mt-3 rounded-xl bg-bg p-3 text-xs leading-relaxed text-muted">
          {inAppBrowser && (
            <p className="mb-2 rounded-lg bg-accent/15 p-2 text-ink">
              ตอนนี้เปิดอยู่ในเบราว์เซอร์ของแอปอื่น (เช่น LINE/Facebook) ติดตั้งไม่ได้ กรุณาเปิดลิงก์นี้ใน {isIOS ? 'Safari' : 'Chrome'} ก่อน
            </p>
          )}
          {isIOS ? (
            <ol className="list-decimal space-y-1 pl-4">
              <li>เปิดหน้านี้ใน <b className="text-ink">Safari</b></li>
              <li>แตะปุ่ม <b className="text-ink">แชร์</b> (ไอคอนสี่เหลี่ยมมีลูกศรชี้ขึ้น) ที่แถบด้านล่าง</li>
              <li>เลื่อนลงแล้วเลือก <b className="text-ink">เพิ่มลงในหน้าจอโฮม</b></li>
              <li>แตะ <b className="text-ink">เพิ่ม</b> ไอคอนแอปจะขึ้นที่หน้าจอ</li>
            </ol>
          ) : (
            <ol className="list-decimal space-y-1 pl-4">
              <li>เปิดหน้านี้ใน <b className="text-ink">Chrome</b></li>
              <li>แตะเมนู <b className="text-ink">⋮</b> มุมขวาบน</li>
              <li>เลือก <b className="text-ink">ติดตั้งแอป</b> หรือ <b className="text-ink">เพิ่มลงในหน้าจอหลัก</b></li>
            </ol>
          )}
        </div>
      )}
    </div>
  )
}

export default function Login() {
  const canSignUp = CONFIG.ALLOW_SIGNUP !== false
  const [mode, setMode] = useState('login') // login | signup
  const isSignUp = mode === 'signup'
  const [studioName, setStudioName] = useState('')
  const [password2, setPassword2] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [show, setShow] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [info, setInfo] = useState('')
  const configured = !firebaseConfig.projectId.startsWith('YOUR_')

  const submit = async (e) => {
    e.preventDefault()
    setError('')
    setInfo('')
    if (!email.trim() || !password) return setError('กรุณากรอกอีเมลและรหัสผ่าน')
    if (isSignUp) {
      if (password.length < 6) return setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร')
      if (password !== password2) return setError('รหัสผ่านสองช่องไม่ตรงกัน')
    }
    setBusy(true)
    try {
      if (isSignUp) await signUp(email, password, studioName)
      else await login(email, password)
    } catch (ex) {
      setError(authErrorMessage(ex))
      setBusy(false)
    }
  }

  const forgot = async () => {
    setError('')
    setInfo('')
    if (!email.trim()) return setError('กรอกอีเมลก่อน แล้วกด “ลืมรหัสผ่าน”')
    try {
      await resetPassword(email)
      setInfo('ส่งลิงก์ตั้งรหัสผ่านใหม่ไปที่อีเมลแล้ว')
    } catch (ex) {
      setError(authErrorMessage(ex))
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4 py-10">
      <form onSubmit={submit} className="card fade-up w-full max-w-sm p-7">
        <p className="text-center text-[11px] tracking-[0.3em] text-muted">PHOTOGRAPHER</p>
        <h1 className="mt-1 text-center font-serif text-3xl font-semibold leading-tight">{CONFIG.APP_NAME}</h1>
        <div className="mx-auto my-4 h-px w-10 bg-accent" />
        {canSignUp ? (
          <div className="mb-5 grid grid-cols-2 gap-1 rounded-full bg-bg p-1 text-sm" role="tablist">
            {[['login', 'เข้าสู่ระบบ'], ['signup', 'สมัครสมาชิกใหม่']].map(([m, label]) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => { setMode(m); setError(''); setInfo('') }}
                className={`rounded-full py-2 transition ${mode === m ? 'bg-accent font-medium text-accent-ink' : 'text-muted'}`}
              >
                {label}
              </button>
            ))}
          </div>
        ) : (
          <p className="mb-5 text-center text-sm text-muted">เข้าสู่ระบบจัดการแกลลอรี่</p>
        )}

        {!configured && (
          <p className="mb-4 rounded-lg bg-accent/15 px-3 py-2 text-xs">
            ยังไม่ได้ตั้งค่า Firebase ที่ <code>src/lib/firebaseConfig.js</code>
          </p>
        )}

        <div className="space-y-3">
          {isSignUp && (
            <div>
              <label htmlFor="signup-studio" className="label">ชื่อสตูดิโอ / ชื่อทีม</label>
              <input id="signup-studio" className="input" placeholder="เช่น Moon Studio" value={studioName} onChange={(e) => setStudioName(e.target.value)} />
            </div>
          )}
          <div>
            <label htmlFor="login-email" className="label">อีเมล</label>
            <input id="login-email" type="email" autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div>
            <label htmlFor="login-password" className="label">รหัสผ่าน</label>
            <div className="relative">
              <input
                id="login-password"
                type={show ? 'text' : 'password'}
                autoComplete={isSignUp ? 'new-password' : 'current-password'}
                className="input pr-16"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
              <button type="button" onClick={() => setShow((s) => !s)} className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted">
                {show ? 'ซ่อน' : 'แสดง'}
              </button>
            </div>
          </div>
          {isSignUp && (
            <div>
              <label htmlFor="signup-password2" className="label">ยืนยันรหัสผ่าน</label>
              <input id="signup-password2" type={show ? 'text' : 'password'} autoComplete="new-password" className="input" value={password2} onChange={(e) => setPassword2(e.target.value)} />
            </div>
          )}
        </div>

        {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
        {info && <p className="mt-3 rounded-lg bg-accent/15 px-3 py-2 text-sm">{info}</p>}

        <button type="submit" disabled={busy} className="btn btn-primary mt-5 w-full !py-3">
          {busy ? (isSignUp ? 'กำลังสมัคร…' : 'กำลังเข้าสู่ระบบ…') : isSignUp ? 'สมัครสมาชิก' : 'เข้าสู่ระบบ'}
        </button>
        {!isSignUp && (
          <button type="button" onClick={forgot} className="mt-3 block w-full text-center text-xs text-muted underline underline-offset-2">
            ลืมรหัสผ่าน
          </button>
        )}
        <InstallApp />
        <p className="mt-5 text-center text-[11px] text-muted">แต่ละทีมมีบัญชีและงานแยกกัน ลูกค้าไม่ต้องล็อกอิน เปิดลิงก์แกลลอรี่หรือสแกน QR ได้ทันที</p>
      </form>
    </div>
  )
}
