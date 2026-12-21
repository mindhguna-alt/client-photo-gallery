import { useState } from 'react'
import { Link } from 'react-router-dom'
import AdminGate from '../components/AdminGate'
import Icon from '../components/Icon'
import Toast from '../components/Toast'
import { resetStudio, saveStudio } from '../lib/db'
import { useStudio } from '../lib/StudioContext'

const toUrl = (v, base) => {
  const t = (v || '').trim()
  if (!t) return ''
  if (/^https?:\/\//i.test(t)) return t
  return base + t.replace(/^@/, '').replace(/^\/+/, '')
}

export default function Settings() {
  return <AdminGate>{({ user, logout }) => <SettingsForm user={user} onLogout={logout} />}</AdminGate>
}

function SettingsForm({ user, onLogout }) {
  const { studio, setStudio } = useStudio()
  const [v, setV] = useState({
    name: studio.name || '',
    tagline: studio.tagline || '',
    phone: studio.phone || '',
    lineId: studio.lineId || '',
    facebook: studio.facebook || '',
    instagram: studio.instagram || '',
  })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }))
  const flash = (m) => {
    setToast(m)
    setTimeout(() => setToast(''), 2200)
  }

  const clean = () => ({
    name: v.name.trim(),
    tagline: v.tagline.trim(),
    phone: v.phone.trim(),
    lineId: v.lineId.trim().replace(/^@/, ''),
    facebook: toUrl(v.facebook, 'https://facebook.com/'),
    instagram: toUrl(v.instagram, 'https://instagram.com/'),
  })

  const save = async (e) => {
    e.preventDefault()
    if (!v.name.trim()) return setError('กรุณากรอกชื่อสตูดิโอ')
    setError('')
    setBusy(true)
    try {
      const data = clean()
      await saveStudio(data)
      setStudio(data)
      setV({ ...v, ...data })
      flash('บันทึกแล้ว ชื่อและช่องทางติดต่อเปลี่ยนทั้งเว็บเรียบร้อย')
    } catch (ex) {
      setError(ex.message || 'บันทึกไม่สำเร็จ ตรวจสอบกฎ Firestore และการล็อกอิน')
    } finally {
      setBusy(false)
    }
  }

  const reset = async () => {
    if (!window.confirm('คืนค่าเริ่มต้นตามไฟล์ config.js ?')) return
    try {
      await resetStudio()
      setStudio(null)
      flash('คืนค่าเริ่มต้นแล้ว รีเฟรชหน้าเพื่อดูค่าในฟอร์ม')
    } catch (ex) {
      setError(ex.message || 'คืนค่าไม่สำเร็จ')
    }
  }

  const preview = clean()

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-16 pt-5">
      <Toast message={toast} />
      <header className="mb-6 flex items-center justify-between gap-3">
        <Link to="/admin" className="btn btn-ghost !px-4">
          <Icon name="left" size={16} /> กลับหน้าจัดการ
        </Link>
        <button className="btn btn-ghost !px-4" onClick={onLogout} title={user.email}>ออกจากระบบ</button>
      </header>

      <p className="text-[11px] tracking-[0.25em] text-muted">SETTINGS</p>
      <h1 className="mb-5 font-serif text-3xl font-semibold leading-tight">ตั้งค่าสตูดิโอ</h1>

      <div className="grid gap-5 md:grid-cols-[1fr_280px]">
        <form onSubmit={save} className="card min-w-0 space-y-3 p-5">
          <div>
            <label htmlFor="st-name" className="label">ชื่อสตูดิโอ *</label>
            <input id="st-name" className="input" value={v.name} onChange={set('name')} placeholder="เช่น Lumière Studio" />
          </div>
          <div>
            <label htmlFor="st-tagline" className="label">ข้อความใต้ชื่อ (สโลแกน)</label>
            <input id="st-tagline" className="input" value={v.tagline} onChange={set('tagline')} placeholder="Wedding · Ordination · Events" />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label htmlFor="st-phone" className="label">เบอร์โทร</label>
              <input id="st-phone" inputMode="tel" className="input" value={v.phone} onChange={set('phone')} placeholder="081-234-5678" />
            </div>
            <div>
              <label htmlFor="st-line" className="label">LINE ID</label>
              <input id="st-line" className="input" value={v.lineId} onChange={set('lineId')} placeholder="yourlineid" />
            </div>
          </div>
          <div>
            <label htmlFor="st-fb" className="label">Facebook (ลิงก์หรือชื่อเพจ)</label>
            <input id="st-fb" className="input" value={v.facebook} onChange={set('facebook')} placeholder="https://facebook.com/yourstudio หรือ yourstudio" />
          </div>
          <div>
            <label htmlFor="st-ig" className="label">Instagram (ลิงก์หรือชื่อผู้ใช้)</label>
            <input id="st-ig" className="input" value={v.instagram} onChange={set('instagram')} placeholder="https://instagram.com/yourstudio หรือ @yourstudio" />
          </div>
          <p className="text-[11px] text-muted">เว้นช่องไหนว่างไว้ ปุ่มติดต่อของช่องนั้นจะไม่แสดงในหน้าลูกค้า</p>

          {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

          <div className="flex flex-wrap gap-2 pt-1">
            <button type="submit" disabled={busy} className="btn btn-primary flex-1 !py-3">
              {busy ? 'กำลังบันทึก…' : 'บันทึก'}
            </button>
            <button type="button" onClick={reset} className="btn btn-ghost">คืนค่าเริ่มต้น</button>
          </div>
        </form>

        <aside className="min-w-0">
          <p className="label">ตัวอย่างในหน้าลูกค้า</p>
          <div className="card p-5 text-center">
            <p className="text-[10px] tracking-[0.3em] text-accent">{(preview.name || 'ชื่อสตูดิโอ').toUpperCase()}</p>
            <div className="mx-auto my-3 h-px w-8 bg-accent" />
            <p className="font-serif text-2xl font-semibold leading-tight">{preview.name || 'ชื่อสตูดิโอ'}</p>
            {preview.tagline && <p className="mt-1 text-[10px] tracking-[0.15em] text-muted">{preview.tagline}</p>}
            <div className="mt-4 flex flex-wrap justify-center gap-1.5 text-[11px]">
              {preview.phone && <span className="rounded-full border border-line px-3 py-1">โทร {preview.phone}</span>}
              {preview.lineId && <span className="rounded-full border border-line px-3 py-1">LINE @{preview.lineId}</span>}
              {preview.facebook && <span className="rounded-full border border-line px-3 py-1">Facebook</span>}
              {preview.instagram && <span className="rounded-full border border-line px-3 py-1">Instagram</span>}
            </div>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-muted">
            ชื่อนี้แสดงในหน้าล็อกอิน หน้าแกลลอรี่ลูกค้า ส่วนท้ายเว็บ และข้อความยินยอม ส่วนชื่อใต้ไอคอนแอปที่ติดตั้งลงมือถือไปแล้วแก้ที่ไฟล์ public/manifest.json (ดู README)
          </p>
        </aside>
      </div>
    </div>
  )
}
