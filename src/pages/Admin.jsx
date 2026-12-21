import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import Icon from '../components/Icon'
import FaceIndexModal from '../components/FaceIndexModal'
import ProjectForm from '../components/ProjectForm'
import QRModal from '../components/QRModal'
import ThemePicker from '../components/ThemePicker'
import Toast from '../components/Toast'
import { CONFIG } from '../lib/config'
import {
  clearLiveProject, createProject, deleteProject, saveGlobalTheme,
  setLiveProject, subscribeProjects, updateProject,
} from '../lib/db'
import { firebaseConfig } from '../lib/firebaseConfig'
import { serializeTheme, useTheme } from '../lib/ThemeContext'
import { copyText, formatThaiDate, todayStr } from '../lib/util'

const emptyForm = () => ({ title: '', eventDate: todayStr(), location: '', driveLink: '', note: '' })

function Switch({ on, onClick, label }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      onClick={onClick}
      className={`relative h-6 w-11 shrink-0 rounded-full transition ${on ? 'bg-accent' : 'bg-line'}`}
    >
      <span className={`absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-[22px]' : 'left-0.5'}`} />
    </button>
  )
}

export default function Admin() {
  const { theme } = useTheme()
  const [projects, setProjects] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState(null)
  const [qr, setQr] = useState(null)
  const [indexing, setIndexing] = useState(null)
  const [toast, setToast] = useState('')
  const configured = !firebaseConfig.projectId.startsWith('YOUR_')
  const origin = window.location.origin
  const liveUrl = `${origin}/live`
  const live = projects.find((p) => p.isLive)

  useEffect(() => {
    if (!configured) return setLoading(false)
    return subscribeProjects(
      (p) => { setProjects(p); setLoading(false) },
      (e) => { setError(e.message); setLoading(false) },
    )
  }, [configured])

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
          <h1 className="font-serif text-3xl font-semibold leading-tight">{CONFIG.STUDIO.name}</h1>
        </div>
        <ThemePicker
          onSaveGlobal={() =>
            run(() => saveGlobalTheme(serializeTheme(theme)), 'บันทึกธีมเริ่มต้นของลูกค้าแล้ว')
          }
        />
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
          <button className="btn btn-primary" onClick={() => setQr({ title: 'QR Code หน้างานหลัก', subtitle: 'พิมพ์ใส่ป้ายตั้งโต๊ะ ใช้ได้ทุกงาน', url: liveUrl, filename: 'live-event-qr' })}>
            <Icon name="qr" size={16} /> QR หน้างานหลัก
          </button>
          <button className="btn btn-ghost" onClick={async () => flash((await copyText(liveUrl)) ? 'คัดลอกลิงก์แล้ว' : 'คัดลอกไม่สำเร็จ')}>
            <Icon name="copy" size={16} /> คัดลอกลิงก์
          </button>
          <Link to="/live" target="_blank" className="btn btn-ghost">
            <Icon name="eye" size={16} /> เปิดดู
          </Link>
          {live && (
            <button className="btn btn-ghost" onClick={() => run(clearLiveProject, 'ปิด Live Event แล้ว')}>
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
              </div>
              <label className="flex shrink-0 flex-col items-center gap-1 text-[10px] text-muted">
                <Switch
                  on={!!p.isLive}
                  label="ตั้งเป็นงานปัจจุบันหน้างาน"
                  onClick={() => run(() => (p.isLive ? clearLiveProject() : setLiveProject(p.id)), p.isLive ? 'ปิด Live Event แล้ว' : `ตั้ง “${p.title}” เป็นงานปัจจุบันแล้ว`)}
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
              <button className="btn btn-ghost !px-3 !py-1.5 text-xs" onClick={() => setQr({ title: p.title, subtitle: 'QR Code เฉพาะงานนี้', url: galleryUrl(p), filename: `qr-${p.id}` })}>
                <Icon name="qr" size={14} /> QR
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
                    run(async () => { if (p.isLive) await clearLiveProject(); await deleteProject(p.id) }, 'ลบโปรเจกต์แล้ว')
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
            else await createProject(data)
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
