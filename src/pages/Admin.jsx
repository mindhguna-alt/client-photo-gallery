import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import FaceIndexModal from '../components/FaceIndexModal'
import ProjectForm from '../components/ProjectForm'
import AdminGate from '../components/AdminGate'
import QRModal from '../components/QRModal'
import ThemePicker from '../components/ThemePicker'
import Toast from '../components/Toast'
import {
  clearLiveProject, createProject, deleteProject, saveStudioTheme,
  setLiveProject, subscribeProjects, subscribeStats, updateProject,
} from '../lib/db'
import { firebaseConfig } from '../lib/firebaseConfig'
import { lineShareUrl } from '../lib/line'
import { useStudio } from '../lib/StudioContext'
import { serializeTheme, useTheme } from '../lib/ThemeContext'
import { copyText, formatThaiDate, galleryStatus, todayStr } from '../lib/util'

const emptyForm = () => ({
  title: '', eventDate: todayStr(), location: '', driveLink: '', note: '',
  enabled: true, allowDownload: true, expiresAt: '',
})

const num = (n) => (n || 0).toLocaleString('th-TH')

function Badge({ children, tone = 'muted' }) {
  const cls =
    tone === 'warn' ? 'bg-red-50 text-red-600' : tone === 'accent' ? 'bg-accent/15 text-ink' : 'bg-line text-muted'
  return <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${cls}`}>{children}</span>
}
function Switch({ on, label, onClick }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full transition-colors ${
        on ? 'bg-accent' : 'bg-line'
      }`}
    >
      <span
        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow transition-transform ${
          on ? 'translate-x-4' : 'translate-x-1'
        }`}
      />
    </button>
  )
}

/** หน้าจัดการของช่างภาพ (ต้องล็อกอิน) หน้าลูกค้า (/live, /gallery/...) ไม่ผ่านด่านนี้ */
export default function Admin() {
  return <AdminGate>{({ user, logout }) => <AdminPanel user={user} onLogout={logout} />}</AdminGate>
}

function AdminPanel({ user, onLogout }) {
  const { theme } = useTheme()
  const { studio } = useStudio()
  const [stats, setStats] = useState({})
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null)
  const [qr, setQr] = useState(null)
  const [indexing, setIndexing] = useState(null)
  const [toast, setToast] = useState('')
  const configured = !firebaseConfig.projectId.startsWith('YOUR_')
  const origin = window.location.origin
  const liveUrl = `${origin}/live/${user.uid}`
  const live = projects.find((p) => p.isLive)

  useEffect(() => {
    if (!configured) return setLoading(false)
    return subscribeProjects(
      user.uid,
      (p) => { setProjects(p); setLoading(false) },
      (e) => { setError(e.message); setLoading(false) },
    )
  }, [configured, user.uid])

  // สถิติเฉพาะโปรเจกต์ของเรา
  const idsKey = projects.map((p) => p.id).join(',')
  useEffect(() => {
    if (!configured || loading) return
    return subscribeStats(idsKey ? idsKey.split(',') : [], setStats)
  }, [configured, loading, idsKey])

  const flash = (m) => {
    setToast(m)
    setTimeout(() => setToast(''), 1800)
  }
  const run = async (fn, okMsg) => {
    try { await fn(); okMsg && flash(okMsg) } catch (e) { flash(e.message || 'เกิดข้อผิดพลาด') }
  }
  const galleryUrl = (p) => `${origin}/gallery/${p.id}`

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-4 pb-16 pt-5">
      <Toast message={toast} />

      <header className="mb-6 flex items-center justify-between">
        <div>
          <p className="text-[11px] tracking-[0.25em] text-muted">ADMIN</p>
          <h1 className="font-serif text-3xl font-semibold leading-tight">{studio.name}</h1>
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <ThemePicker
            onSaveGlobal={() =>
              run(() => saveStudioTheme(user.uid, serializeTheme(theme)), 'บันทึกธีมเริ่มต้นของลูกค้าทีมคุณแล้ว')
            }
          />
          <Link to="/settings" className="btn btn-ghost !h-10 !px-4">ตั้งค่าสตูดิโอ</Link>
          <button className="btn btn-ghost !h-10 !px-4" onClick={onLogout} title={user.email}>
            ออกจากระบบ
          </button>
        </div>
      </header>

      {!configured && (
        <div className="card mb-4 border-accent p-4 text-sm">
          <p className="mb-1 font-medium">ยังไม่ได้ตั้งค่า Firebase</p>
          <p className="text-muted">เปิดไฟล์ <code>src/lib/firebaseConfig.js</code> แล้ววางค่าจาก Firebase Console (ดูขั้นตอนใน README.md)</p>
        </div>
      )}
      {error && (
        <div className="card mb-4 border-red-300 bg-red-50 p-4 text-sm text-red-700">
          เชื่อมต่อ Firestore ไม่ได้: {error}
          <br />ตรวจสอบ Rules ให้อนุญาตอ่าน/เขียน (ดู README.md ข้อ 2)
        </div>
      )}

      {/* ----- Live Event ----- */}
      <section className="card mb-6 p-5">
        <div className="mb-3 flex items-center gap-2">
          <span className={`flex h-8 w-8 items-center justify-center rounded-full ${live ? 'bg-accent text-accent-ink' : 'bg-line text-muted'}`}>
            <Icon name="radio" size={16} />
          </span>
          <div className="min-w-0">
            <p className="text-xs text-muted">Live Event หน้างาน</p>
            <p className="truncate font-medium">{live ? live.title : 'ยังไม่ได้ตั้งงานปัจจุบัน'}</p>
          </div>
        </div>
        <p className="mb-3 break-all rounded-lg bg-bg px-3 py-2 text-xs text-muted">{liveUrl}</p>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={() => setQr({ title: `QR Code หน้างาน ${studio.name}`, subtitle: 'พิมพ์ใส่ป้ายตั้งโต๊ะ ใช้ได้ทุกงานของทีมคุณ', url: liveUrl, filename: 'live-event-qr' })}>
            <Icon name="qr" size={16} /> QR หน้างานของทีม
          </button>
          <button className="btn btn-ghost" onClick={async () => flash((await copyText(liveUrl)) ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกไม่สำเร็จ')}>
            <Icon name="copy" size={16} /> คัดลอกลิงก์
          </button>
          <Link to={`/live/${user.uid}`} target="_blank" className="btn btn-ghost">
            <Icon name="eye" size={16} /> เปิดดู
          </Link>
          {live && (
            <button className="btn btn-ghost" onClick={() => run(() => clearLiveProject(user.uid), 'ปิด Live Event แล้ว')}>
              <Icon name="x" size={16} /> ปิด Live
            </button>
          )}
        </div>
      </section>

      {/* ----- Projects ----- */}
      <div className="mb-3 flex items-center justify-between">
        <h2 className="font-serif text-2xl font-semibold">โปรเจกต์ทั้งหมด</h2>
        <button className="btn btn-primary" onClick={() => setForm({ ...emptyForm() })}>
          <Icon name="plus" size={16} /> สร้างโปรเจกต์ใหม่
        </button>
      </div>

      {loading && <p className="py-10 text-center text-sm text-muted">กำลังโหลด…</p>}
      {!loading && configured && !error && projects.length === 0 && (
        <div className="card p-10 text-center text-sm text-muted">ยังไม่มีโปรเจกต์ กด “+ สร้างโปรเจกต์ใหม่” เพื่อเริ่มต้น</div>
      )}

      <div className="space-y-3">
        {projects.map((p) => (
          <article key={p.id} className={`card fade-up p-4 ${p.isLive ? 'border-accent' : ''}`}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate font-serif text-xl font-semibold">{p.title}</h3>
                <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  {p.eventDate && <span className="inline-flex items-center gap-1"><Icon name="calendar" size={13} />{formatThaiDate(p.eventDate)}</span>}
                  {p.location && <span className="inline-flex items-center gap-1"><Icon name="pin" size={13} />{p.location}</span>}
                </p>
                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {galleryStatus(p) === 'closed' && <Badge tone="warn">ปิดอยู่</Badge>}
                  {galleryStatus(p) === 'expired' && <Badge tone="warn">หมดอายุแล้ว</Badge>}
                  {galleryStatus(p) === 'open' && p.expiresAt && <Badge>หมดอายุ {formatThaiDate(p.expiresAt)}</Badge>}
                  {p.allowDownload === false && <Badge tone="warn">ห้ามดาวน์โหลด</Badge>}
                  {galleryStatus(p) === 'open' && <Badge tone="accent">เปิดอยู่</Badge>}
                </div>
                <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  <span className="inline-flex items-center gap-1"><Icon name="eye" size={13} />เปิดดู {num(stats[p.id]?.views)} ครั้ง ({num(stats[p.id]?.visitors)} เครื่อง)</span>
                  <span className="inline-flex items-center gap-1"><Icon name="download" size={13} />ดาวน์โหลด {num(stats[p.id]?.downloads)} ครั้ง ({num(stats[p.id]?.downloadedPhotos)} รูป)</span>
                  {stats[p.id]?.faceSearches ? <span className="inline-flex items-center gap-1"><Icon name="face" size={13} />ค้นหาใบหน้า {num(stats[p.id].faceSearches)} ครั้ง</span> : null}
                </p>
              </div>
              <label className="flex shrink-0 flex-col items-center gap-1 text-[10px] text-muted">
                <Switch
                  on={!!p.isLive}
                  label="ตั้งเป็นงานปัจจุบันหน้างาน"
                  onClick={() => run(() => (p.isLive ? clearLiveProject(user.uid) : setLiveProject(p.id, user.uid)), p.isLive ? 'ปิด Live Event แล้ว' : `ตั้ง “${p.title}” เป็นงานปัจจุบันแล้ว`)}
                />
                {p.isLive ? 'LIVE' : 'Live'}
              </label>
            </div>
            {p.note && <p className="mt-2 line-clamp-2 text-sm text-muted">{p.note}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <Link to={`/gallery/${p.id}`} target="_blank" className="btn btn-ghost !px-3 !py-1.5 text-xs"><Icon name="eye" size={14} /> เปิดดู</Link>
              <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={async () => flash((await copyText(galleryUrl(p))) ? 'คัดลอกลิงก์ส่งลูกค้าแล้ว' : 'คัดลอกไม่สำเร็จ')}>
                <Icon name="link" size={14} /> คัดลอกลิงก์
              </button>
              <a
                className="btn btn-ghost !px-3 !py-1.5 text-xs"
                href={lineShareUrl(`สวัสดีครับ รูปจากงาน “${p.title}” ดูและดาวน์โหลดได้ที่ลิงก์นี้ครับ\n${galleryUrl(p)}?openExternalBrowser=1\n— ${studio.name}`)}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Icon name="chat" size={14} /> ส่งทาง LINE
              </a>
              <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setQr({ title: p.title, subtitle: 'QR Code เฉพาะงานนี้', url: galleryUrl(p), filename: `qr-${p.id}` })}>
                <Icon name="qr" size={14} /> QR
              </button>
              <button
                className="btn btn-ghost !px-3 !py-1.5 text-xs"
                onClick={() => run(() => updateProject(p.id, { enabled: p.enabled === false }), p.enabled === false ? 'เปิดแกลลอรี่ให้ลูกค้าแล้ว' : 'ปิดแกลลอรี่แล้ว')}
              >
                {p.enabled === false ? 'เปิดแกลลอรี่' : 'ปิดแกลลอรี่'}
              </button>
              <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setIndexing(p)}>
                <Icon name="face" size={14} /> ดัชนีใบหน้า{p.faceIndexedCount ? ` (${p.faceIndexedCount})` : ''}
              </button>
              <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setForm({ ...emptyForm(), ...p })}>
                <Icon name="edit" size={14} /> แก้ไข
              </button>
              <button
                className="btn btn-danger !px-3 !py-1.5 text-xs"
                onClick={() => {
                  if (window.confirm(`ลบโปรเจกต์ “${p.title}” ?\n(ไม่ลบรูปใน Google Drive)`)) {
                    run(() => deleteProject(p.id), 'ลบโปรเจกต์แล้ว')
                  }
                }}
              >
                <Icon name="trash" size={14} /> ลบ
              </button>
            </div>
          </article>
        ))}
      </div>

      {form && (
        <ProjectForm
          initial={form}
          onClose={() => setForm(null)}
          onSubmit={async (data) => {
            if (form.id) await updateProject(form.id, data)
            else await createProject(data, user.uid)
            setForm(null)
            flash(form.id ? 'บันทึกการแก้ไขแล้ว' : 'สร้างโปรเจกต์แล้ว')
          }}
        />
      )}
      {qr && <QRModal {...qr} onClose={() => setQr(null)} />}
      {indexing && <FaceIndexModal project={indexing} onClose={() => setIndexing(null)} />}
    </div>
  )
}
