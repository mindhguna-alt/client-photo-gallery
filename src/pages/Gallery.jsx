import { useCallback, useEffect, useMemo, useState } from 'react'
import { useParams } from 'react-router-dom'
import { ContactFab, Footer } from '../components/Contact'
import DownloadSheet from '../components/DownloadSheet'
import FaceSearch from '../components/FaceSearch'
import Icon from '../components/Icon'
import Lightbox from '../components/Lightbox'
import Masonry from '../components/Masonry'
import Thumb from '../components/Thumb'
import Monitor from '../components/Monitor'
import ThemePicker from '../components/ThemePicker'
import Toast from '../components/Toast'
import { CONFIG } from '../lib/config'
import { useAdmin } from '../lib/auth'
import {
  getLiveProject, getProject, trackDownload, trackFaceSearch, trackView,
} from '../lib/db'
import { extractFolderId, loadGallery } from '../lib/drive'
import { canShareFiles, downloadOne, shareOne } from '../lib/download'
import { useStudio, useStudioOwner } from '../lib/StudioContext'
import { inAppName, isIOS } from '../lib/browser'
import BackClose from '../components/BackClose'
import OpenExternal from '../components/OpenExternal'
import { hasLocalTheme, useTheme } from '../lib/ThemeContext'
import { formatThaiDate, galleryStatus, isRecent } from '../lib/util'

// ระดับความเข้มงวดในการจับคู่ใบหน้า (ยิ่งน้อยยิ่งเข้มงวด)
const LEVELS = [
  { id: 'strict', label: 'เข้มงวด', th: 0.45 },
  { id: 'normal', label: 'ปกติ', th: 0.5 },
  { id: 'loose', label: 'กว้าง', th: 0.58 },
]

export default function Gallery({ mode }) {
  const { id, uid } = useParams()
  const { applySerialized } = useTheme()
  const { user } = useAdmin() // ลูกค้าไม่ต้องล็อกอิน user จะเป็น null
  const { studio } = useStudio()
  const [force, setForce] = useState(false) // ช่างภาพขอดูแกลลอรี่ที่ปิดอยู่
  const [project, setProject] = useState(null)
  // เป็นเจ้าของงานนี้เท่านั้นถึงเป็นโหมดช่างภาพ (ไม่นับ/ดูงานปิดได้) ช่างภาพทีมอื่นเห็นเหมือนลูกค้า
  const isAdmin = !!user && !!project && project.ownerUid === user.uid
  useStudioOwner(project?.ownerUid || (mode === 'live' ? uid : null))
  const [data, setData] = useState(null)
  const [status, setStatus] = useState('loading') // loading | ready | error | notfound
  const [error, setError] = useState('')
  const [tabId, setTabId] = useState('all')
  const [refreshing, setRefreshing] = useState(false)
  const [selecting, setSelecting] = useState(false)
  const [selected, setSelected] = useState(() => new Set())
  const [lightbox, setLightbox] = useState(-1)
  const [monitor, setMonitor] = useState(false)
  const [toast, setToast] = useState('')
  const [sheet, setSheet] = useState(null) // null | { choice }
  const [faceOpen, setFaceOpen] = useState(false)
  const [face, setFace] = useState(null) // { scores: {photoId: distance} }
  const [level, setLevel] = useState('normal')
  const th = LEVELS.find((l) => l.id === level).th
  const inApp = useMemo(() => inAppName(), [])
  const [appHidden, setAppHidden] = useState(false)
  const useShareSave = useMemo(() => isIOS() && canShareFiles(), []) // iPhone: บันทึกรูปเดียวผ่านหน้าต่างแชร์

  const flash = useCallback((m) => {
    setToast(m)
    setTimeout(() => setToast(''), 2400)
  }, [])

  // ใช้ธีมที่ทีมเจ้าของงานตั้งไว้ (studios/{ownerUid}.theme) ถ้าลูกค้ายังไม่ได้เลือกสีเอง
  const themeKey = JSON.stringify(studio.theme || null)
  useEffect(() => {
    if (hasLocalTheme() || !studio.theme) return
    applySerialized(studio.theme)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [themeKey, applySerialized])

  const load = useCallback(
    async (isRefresh = false) => {
      isRefresh ? setRefreshing(true) : setStatus('loading')
      try {
        const p = mode === 'live' ? await getLiveProject(uid) : await getProject(id)
        if (!p) {
          setProject(null)
          setData(null)
          setStatus('notfound')
          return
        }
        setProject(p)
        if (galleryStatus(p) !== 'open' && !force) {
          setData(null)
          setStatus('closed')
          return
        }
        const folderId = extractFolderId(p.driveLink)
        if (!folderId) throw new Error('ลิงก์โฟลเดอร์ Google Drive ไม่ถูกต้อง')
        const g = await loadGallery(folderId)
        setData(g)
        setStatus('ready')
        setTabId((prev) => (prev === 'me' || g.tabs.some((t) => t.id === prev) ? prev : 'all'))
        if (isRefresh) flash('อัปเดตรูปภาพล่าสุดแล้ว')
      } catch (e) {
        if (isRefresh) flash(e.message || 'รีเฟรชไม่สำเร็จ')
        else {
          setError(e.message || 'โหลดรูปไม่สำเร็จ')
          setStatus('error')
        }
      } finally {
        setRefreshing(false)
      }
    },
    [mode, id, uid, flash, force],
  )

  const canDownload = project?.allowDownload !== false
  const track = useCallback(
    (photos, actions = 1) => {
      if (project && !isAdmin) trackDownload(project.id, photos, actions)
    },
    [project, isAdmin],
  )

  // นับการเปิดดู (ไม่นับเมื่อช่างภาพเปิดดูเอง)
  useEffect(() => {
    if (status === 'ready' && project && !isAdmin) trackView(project.id)
  }, [status, project, isAdmin])

  useEffect(() => {
    load()
  }, [load])

  useEffect(() => {
    const s = CONFIG.AUTO_REFRESH_SECONDS
    if (!s) return
    const t = setInterval(() => load(true), s * 1000)
    return () => clearInterval(t)
  }, [load])

  const allPhotos = useMemo(() => data?.tabs[0]?.photos || [], [data])
  const myPhotos = useMemo(
    () => (face ? allPhotos.filter((p) => (face.scores[p.id] ?? Infinity) <= th) : []),
    [face, allPhotos, th],
  )
  const tabs = useMemo(() => {
    if (!data) return []
    if (!face) return data.tabs
    return [data.tabs[0], { id: 'me', name: 'รูปของฉัน', photos: myPhotos }, ...data.tabs.slice(1)]
  }, [data, face, myPhotos])

  const tab = tabs.find((t) => t.id === tabId) || tabs[0]
  const photos = tab?.photos || []
  const selectedPhotos = useMemo(() => allPhotos.filter((p) => selected.has(p.id)), [allPhotos, selected])
  const allInTabSelected = photos.length > 0 && photos.every((p) => selected.has(p.id))

  const toggle = (pid) =>
    setSelected((s) => {
      const n = new Set(s)
      n.has(pid) ? n.delete(pid) : n.add(pid)
      return n
    })
  const toggleAllInTab = () =>
    setSelected((s) => {
      const n = new Set(s)
      photos.forEach((p) => (allInTabSelected ? n.delete(p.id) : n.add(p.id)))
      return n
    })
  const exitSelect = () => {
    setSelecting(false)
    setSelected(new Set())
  }

  const safe = (fn) => async (...a) => {
    try {
      await fn(...a)
    } catch (e) {
      if (e?.name !== 'AbortError') flash(e.message || 'ดาวน์โหลดไม่สำเร็จ')
    }
  }
  const dlOne = safe(async (p) => {
    flash('กำลังดาวน์โหลด…')
    await downloadOne(p)
    track(1)
    flash('ดาวน์โหลดแล้ว')
  })
  const shOne = safe(async (p) => {
    await shareOne(p)
    track(1)
  })

  // ปุ่มลอย: "ดาวน์โหลดทั้งหมด" = ทุกรูปในแท็บที่เปิดอยู่ (แท็บ “รูปของฉัน” = รูปของฉันทั้งหมด) / "เลือกรูป" = เลือกเองแล้วโหลดเฉพาะที่เลือก
  const openAll = () => setSheet({ photos: photos, title: tab?.id === 'all' ? project.title : `${tab?.name} · ${project.title}` })
  const openSelected = () => setSheet({ photos: selectedPhotos, title: 'รูปที่เลือก' })

  /* ---------- สถานะอื่นๆ ---------- */
  if (status === 'loading')
    return (
      <Shell>
        <div className="flex min-h-[60vh] items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-accent" />
        </div>
      </Shell>
    )

  if (status === 'closed') {
    const expired = galleryStatus(project) === 'expired'
    return (
      <Shell>
        <div className="mx-auto flex min-h-[60vh] max-w-sm flex-col items-center justify-center px-6 text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/15 text-accent">
            <Icon name="calendar" size={26} />
          </span>
          <h1 className="font-serif text-2xl font-semibold">
            {expired ? 'แกลลอรี่นี้หมดอายุแล้ว' : 'แกลลอรี่นี้ปิดอยู่ชั่วคราว'}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {expired
              ? `ลิงก์นี้หมดอายุเมื่อ ${formatThaiDate(project.expiresAt)} หากต้องการรับรูปภาพ กรุณาติดต่อสตูดิโอ`
              : 'ช่างภาพยังไม่เปิดให้เข้าชมแกลลอรี่นี้ กรุณาติดต่อสตูดิโอ'}
          </p>
          {isAdmin && (
            <button onClick={() => setForce(true)} className="btn btn-primary mt-5">
              <Icon name="eye" size={16} /> ดูแบบช่างภาพ
            </button>
          )}
        </div>
        <Footer />
        <ContactFab />
      </Shell>
    )
  }

  if (status === 'notfound' || status === 'error')
    return (
      <Shell>
        <div className="mx-auto flex min-h-[60vh] max-w-sm flex-col items-center justify-center px-6 text-center">
          <span className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-accent/15 text-accent">
            <Icon name={mode === 'live' && status === 'notfound' ? 'radio' : 'x'} size={26} />
          </span>
          <h1 className="font-serif text-2xl font-semibold">
            {status === 'notfound'
              ? mode === 'live' ? 'ยังไม่มีงานที่กำลังถ่ายทอดสด' : 'ไม่พบแกลลอรี่นี้'
              : 'โหลดรูปไม่สำเร็จ'}
          </h1>
          <p className="mt-2 text-sm text-muted">
            {status === 'notfound'
              ? mode === 'live' ? 'ช่างภาพยังไม่ได้เปิดงานปัจจุบัน ลองรีเฟรชอีกครั้งในอีกสักครู่' : 'ลิงก์อาจไม่ถูกต้องหรือโปรเจกต์ถูกลบแล้ว'
              : error}
          </p>
          <button onClick={() => load()} className="btn btn-primary mt-5"><Icon name="refresh" size={16} /> ลองใหม่</button>
        </div>
        <Footer />
        <ContactFab />
      </Shell>
    )

  return (
    <Shell>
      <Toast message={toast} />
      <ThemePicker className="absolute right-4 top-4 z-30" />

      {project?.liveEnded && (
        <div className="bg-accent/15 px-4 py-2 text-center text-xs">
          งานนี้จบการถ่ายทอดสดแล้ว ยังดูและดาวน์โหลดรูปได้ตามปกติ
        </div>
      )}

      {inApp && canDownload && !appHidden && (
        <div className="bg-accent px-4 py-2.5 text-center text-xs text-accent-ink">
          <div className="flex items-center justify-center gap-3">
            <span>เปิดอยู่ในเบราว์เซอร์ของ {inApp} ดาวน์โหลดรูปอาจไม่ได้ เปิดใน Chrome แทนได้เลย</span>
            <button className="shrink-0 opacity-70" onClick={() => setAppHidden(true)} aria-label="ปิด">✕</button>
          </div>
        </div>
      )}

      {isAdmin && galleryStatus(project) !== 'open' && (
        <p className="bg-accent px-4 py-2 text-center text-xs text-accent-ink">
          โหมดช่างภาพ: ลูกค้าจะเห็นหน้า “{galleryStatus(project) === 'expired' ? 'หมดอายุ' : 'ปิดอยู่'}” ไม่เห็นรูปเหล่านี้
        </p>
      )}

      {/* Hero */}
      <header className="px-6 pb-8 pt-16 text-center">
        <p className="text-[11px] tracking-[0.3em] text-accent">{studio.name.toUpperCase()}</p>
        <h1 className="fade-up mt-3 font-serif text-4xl font-semibold leading-tight sm:text-5xl">{project.title}</h1>
        <div className="mx-auto my-4 h-px w-12 bg-accent" />
        <p className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-muted">
          {project.eventDate && <span className="inline-flex items-center gap-1.5"><Icon name="calendar" size={14} />{formatThaiDate(project.eventDate)}</span>}
          {project.location && <span className="inline-flex items-center gap-1.5"><Icon name="pin" size={14} />{project.location}</span>}
        </p>
        {project.note && <p className="mx-auto mt-5 max-w-xl whitespace-pre-line font-serif text-lg italic leading-relaxed text-muted">{project.note}</p>}
        <button
          onClick={() => setFaceOpen(true)}
          className="btn btn-ghost mt-6 !border-accent !px-5 !py-2.5 text-accent"
        >
          <Icon name="face" size={18} /> ค้นหารูปของฉันด้วย AI
        </button>
        <button onClick={() => setMonitor(true)} className="btn btn-ghost ml-2 mt-6 !px-5 !py-2.5">
          <Icon name="radio" size={18} /> จอแสดงสด
        </button>
        {!canDownload && (
          <p className="mx-auto mt-4 max-w-sm text-xs text-muted">
            ช่างภาพปิดการดาวน์โหลดไว้ชั่วคราว หากต้องการรับไฟล์ กรุณาติดต่อสตูดิโอ
          </p>
        )}
      </header>

      {/* Tabs + actions */}
      <div className="sticky top-0 z-20 border-y border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-3 py-2">
          <nav className="flex min-w-0 flex-1 gap-1 overflow-x-auto [scrollbar-width:none]">
            {tabs.map((t) => (
              <button
                key={t.id}
                onClick={() => setTabId(t.id)}
                className={`flex shrink-0 items-center gap-1 rounded-full px-4 py-1.5 text-sm transition ${
                  t.id === tab.id ? 'bg-accent text-accent-ink' : 'text-muted hover:text-ink'
                }`}
              >
                {t.id === 'me' && <Icon name="face" size={14} />}
                {t.name} <span className="text-xs opacity-70">{t.photos.length}</span>
              </button>
            ))}
          </nav>
          <button onClick={() => setFaceOpen(true)} className="btn btn-ghost !px-3 !py-1.5" aria-label="ค้นหาใบหน้าของฉัน">
            <Icon name="face" size={16} />
          </button>
          <button onClick={() => load(true)} disabled={refreshing} className="btn btn-ghost !px-3 !py-1.5" aria-label="รีเฟรชรูปภาพใหม่">
            <Icon name="refresh" size={16} className={refreshing ? 'animate-spin' : ''} />
            <span className="hidden sm:inline">รีเฟรชรูปภาพใหม่</span>
          </button>
          <button
            onClick={() => (selecting ? exitSelect() : setSelecting(true))}
            className={`btn !px-3 !py-1.5 ${selecting ? 'btn-primary' : 'btn-ghost'}`}
          >
            <Icon name="select" size={16} />
            <span className="hidden sm:inline">{selecting ? 'ย้อนกลับ' : 'เลือกรูปภาพ'}</span>
          </button>
        </div>

        {tab?.id === 'me' && (
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-3 gap-y-2 border-t border-line px-3 py-2 text-xs text-muted">
            <span>พบ {myPhotos.length} รูป · ความแม่นยำ</span>
            <div className="inline-flex rounded-full border border-line bg-surface p-0.5">
              {LEVELS.map((l) => (
                <button
                  key={l.id}
                  onClick={() => setLevel(l.id)}
                  className={`rounded-full px-3 py-1 ${level === l.id ? 'bg-accent text-accent-ink' : ''}`}
                >
                  {l.label}
                </button>
              ))}
            </div>
            <button onClick={() => setFaceOpen(true)} className="ml-auto underline underline-offset-2">ค้นหาใหม่</button>
          </div>
        )}
      </div>

      {/* Grid */}
      <main className="mx-auto max-w-6xl px-2 pt-3 sm:px-3">
        {photos.length === 0 ? (
          <p className="mx-auto max-w-sm py-24 text-center text-sm text-muted">
            {tab?.id === 'me'
              ? 'ยังไม่พบรูปที่ตรงกับใบหน้าของคุณ ลองปรับความแม่นยำเป็น “กว้าง” หรือค้นหาใหม่ด้วยรูปที่เห็นหน้าชัดขึ้น (รูปที่เพิ่งอัปโหลดอาจต้องกดรีเฟรชแล้วค้นหาอีกครั้ง)'
              : 'ยังไม่มีรูปภาพในหมวดนี้ — กดรีเฟรชเพื่อตรวจสอบรูปใหม่'}
          </p>
        ) : (
          <Masonry
            photos={photos}
            renderItem={(p, i) => {
              const on = selected.has(p.id)
              return (
                // ใช้ div + padding-top แทน aspect-ratio บนปุ่ม: Safari/iOS บางรุ่นไม่ยืดกรอบตามสัดส่วนบน <button>
                // กรอบสูง 0 ทำให้รูป lazy ไม่เคยถูกโหลด (Android/Chrome ปกติ แต่ iPhone รูปไม่ขึ้น)
                <div
                  key={p.id}
                  role="button"
                  tabIndex={0}
                  aria-label={p.name}
                  onClick={() => (selecting ? toggle(p.id) : setLightbox(i))}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault()
                      selecting ? toggle(p.id) : setLightbox(i)
                    }
                  }}
                  className={`group relative isolate block w-full cursor-pointer overflow-hidden rounded-lg bg-line transition ${on ? 'ring-4 ring-accent' : ''}`}
                  style={{ paddingTop: `${Math.min(3, Math.max(0.3, p.h / p.w)) * 100}%` }}
                >
                  <Thumb
                    photo={p}
                    w={600}
                    alt={p.name}
                    loading="lazy"
                    className={`absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105 ${on ? 'scale-95' : ''}`}
                  />
                  {isRecent(p.createdTime) && (
                    <span className="absolute left-2 top-2 rounded-full bg-accent px-2 py-0.5 text-[10px] font-medium text-accent-ink">ใหม่</span>
                  )}
                  {selecting && (
                    <span className={`absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full border-2 ${on ? 'border-accent bg-accent text-accent-ink' : 'border-white bg-black/20 text-transparent'}`}>
                      <Icon name="check" size={14} />
                    </span>
                  )}
                </div>
              )
            }}
          />
        )}
      </main>

      <Footer />
      <ContactFab raised={canDownload && allPhotos.length > 0} />

      {/* ปุ่มลอย: เลือกรูป / ดาวน์โหลดทั้งหมด */}
      {canDownload && !selecting && photos.length > 0 && (
        <div
          className="fixed inset-x-3 z-40 mx-auto flex max-w-md justify-center gap-2"
          style={{ bottom: 'max(1rem, env(safe-area-inset-bottom))' }}
        >
          <button onClick={() => setSelecting(true)} className="btn btn-ghost !px-5 !py-3 text-sm shadow-xl">
            <Icon name="select" size={18} /> เลือกรูป
          </button>
          <button onClick={openAll} className="btn btn-primary !px-5 !py-3 text-sm shadow-xl">
            <Icon name="download" size={18} /> ดาวน์โหลดทั้งหมด ({photos.length})
          </button>
        </div>
      )}

      {/* โหมดเลือกรูป */}
      {selecting && (
        <div className="fixed inset-x-3 bottom-3 z-40 mx-auto max-w-xl" style={{ marginBottom: 'env(safe-area-inset-bottom)' }}>
          <BackClose onClose={exitSelect} />
          <div className="card fade-up flex flex-wrap items-center gap-2 p-2.5 shadow-xl">
            <button onClick={exitSelect} className="btn btn-ghost !px-3 !py-1.5 text-xs">
              <Icon name="left" size={14} /> ย้อนกลับ
            </button>
            <span className="px-1 text-sm font-medium">เลือกแล้ว {selected.size}</span>
            <div className="ml-auto flex flex-wrap gap-2">
              <button onClick={toggleAllInTab} className="btn btn-ghost !px-3 !py-1.5 text-xs">
                {allInTabSelected ? 'ยกเลิกทั้งหมด' : 'เลือกทั้งหมด'}
              </button>
              {canDownload && (
                <button onClick={openSelected} disabled={!selected.size} className="btn btn-primary !px-3 !py-1.5 text-xs">
                  <Icon name="download" size={14} /> ดาวน์โหลด ({selected.size})
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {sheet && canDownload && (
        <DownloadSheet
          onTrack={track}
          photos={sheet.photos}
          projectId={project.id}
          title={sheet.title}
          flash={flash}
          onClose={() => setSheet(null)}
        />
      )}

      {faceOpen && (
        <FaceSearch
          project={project}
          photos={allPhotos}
          onScores={(scores) => setFace({ scores })}
          onDone={(scores, info) => {
            setFaceOpen(false)
            if (!scores) return
            setFace({ scores })
            if (!isAdmin) trackFaceSearch(project.id)
            setTabId('me')
            window.scrollTo({ top: 0, behavior: 'smooth' })
            if (info?.multi) flash('รูปที่เลือกมีหลายคน ระบบใช้ใบหน้าที่ใหญ่ที่สุด')
          }}
          onClose={() => setFaceOpen(false)}
        />
      )}

      {monitor && (
        <Monitor
          folderId={extractFolderId(project.driveLink)}
          title={project.title}
          initialPhotos={allPhotos}
          onClose={() => setMonitor(false)}
        />
      )}

      {lightbox >= 0 && (
        <Lightbox
          photos={photos}
          index={lightbox}
          onChange={setLightbox}
          onClose={() => setLightbox(-1)}
          onDownload={canDownload && !useShareSave ? dlOne : undefined}
          onShare={canDownload && useShareSave ? shOne : undefined}
        />
      )}
    </Shell>
  )
}

function Shell({ children }) {
  return <div className="relative min-h-screen">{children}</div>
}
