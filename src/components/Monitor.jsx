import { useCallback, useEffect, useRef, useState } from 'react'
import { loadGallery, thumbSources } from '../lib/drive'
import BackClose from './BackClose'
import Icon from './Icon'
import Thumb from './Thumb'

// จอแสดงสด: โชว์รูปที่เพิ่งถ่ายแบบเต็มจอ ดึงรูปใหม่จาก Drive เป็นระยะ กันหน้าจอดับ
// ปรับขนาดภาพ/แสง/สีได้ (ปรับตอนแสดงผลเท่านั้น ไม่แก้ไฟล์ต้นฉบับ)
const KEY = 'monitor-v1'
const DEFAULTS = { fit: 'contain', zoom: 100, brightness: 100, contrast: 100, saturation: 100, interval: 10, follow: true }

const read = () => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY)) } } catch { return { ...DEFAULTS } }
}

function Slider({ id, label, value, min, max, step = 1, unit = '%', onChange }) {
  return (
    <div>
      <label htmlFor={id} className="mb-1 flex justify-between text-[11px] text-white/70">
        <span>{label}</span>
        <span className="tabular-nums">{value}{unit}</span>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1.5 w-full"
        style={{ accentColor: 'rgb(var(--c-accent))' }}
      />
    </div>
  )
}

export default function Monitor({ folderId, title, initialPhotos = [], onClose }) {
  const [s, setS] = useState(read)
  const [photos, setPhotos] = useState(initialPhotos)
  const [curId, setCurId] = useState(initialPhotos[0]?.id || null)
  const [shown, setShown] = useState(initialPhotos[0]?.id || null) // รูปที่โหลดเสร็จแล้วและกำลังแสดง
  const [awake, setAwake] = useState(false)
  const [wakeOk] = useState(() => typeof navigator !== 'undefined' && 'wakeLock' in navigator)
  const [panel, setPanel] = useState(true)
  const [err, setErr] = useState('')
  const [updated, setUpdated] = useState(null)
  const [fresh, setFresh] = useState(false) // เพิ่งมีรูปใหม่เข้ามา
  const topId = useRef(initialPhotos[0]?.id || null)
  const busy = useRef(false)
  const followRef = useRef(s.follow)
  followRef.current = s.follow

  const set = (k) => (v) => setS((x) => ({ ...x, [k]: v }))
  useEffect(() => {
    try { localStorage.setItem(KEY, JSON.stringify(s)) } catch {}
  }, [s])

  // ----- กันหน้าจอดับ (Screen Wake Lock) -----
  useEffect(() => {
    if (!wakeOk) return
    let lock = null
    let off = false
    const req = async () => {
      try {
        lock = await navigator.wakeLock.request('screen')
        if (off) return lock.release().catch(() => {})
        setAwake(true)
        lock.addEventListener('release', () => setAwake(false))
      } catch {
        setAwake(false)
      }
    }
    const onVis = () => document.visibilityState === 'visible' && req()
    req()
    document.addEventListener('visibilitychange', onVis)
    return () => {
      off = true
      document.removeEventListener('visibilitychange', onVis)
      lock?.release().catch(() => {})
    }
  }, [wakeOk])

  // ----- ดึงรูปใหม่เป็นระยะ -----
  const poll = useCallback(async () => {
    if (busy.current || document.visibilityState === 'hidden') return
    busy.current = true
    try {
      const g = await loadGallery(folderId)
      const all = g.tabs[0]?.photos || []
      setPhotos(all)
      setUpdated(new Date())
      setErr('')
      const top = all[0]?.id || null
      if (top && top !== topId.current) {
        const isFirst = topId.current == null
        topId.current = top
        if (!isFirst) {
          setFresh(true)
          setTimeout(() => setFresh(false), 4000)
        }
        if (followRef.current || isFirst) setCurId(top)
      }
    } catch (e) {
      setErr(e.message || 'ดึงรูปไม่สำเร็จ')
    } finally {
      busy.current = false
    }
  }, [folderId])

  useEffect(() => {
    poll()
    const t = setInterval(poll, Math.max(3, s.interval) * 1000)
    return () => clearInterval(t)
  }, [poll, s.interval])

  // โหลดรูปใหม่ให้เสร็จก่อนค่อยสลับ ไม่ให้จอกะพริบเป็นสีดำ
  useEffect(() => {
    if (!curId || curId === shown) return
    const im = new Image()
    im.onload = im.onerror = () => setShown(curId)
    im.src = thumbSources(photos.find((p) => p.id === curId) || { id: curId }, 2000)[0]
  }, [curId, shown])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {}
  }

  const idx = Math.max(0, photos.findIndex((p) => p.id === shown))
  const step = (d) => {
    if (!photos.length) return
    set('follow')(false)
    setCurId(photos[(idx + d + photos.length) % photos.length].id)
  }
  const reset = () => setS((x) => ({ ...DEFAULTS, interval: x.interval, follow: x.follow }))

  const filter = `brightness(${s.brightness}%) contrast(${s.contrast}%) saturate(${s.saturation}%)`
  const strip = photos.slice(0, 14)

  return (
    <div className="fixed inset-0 z-[70] flex flex-col bg-black text-white">
      <BackClose onClose={onClose} />
      {/* รูปหลัก: แตะที่รูปเพื่อซ่อน/แสดงแผงควบคุม */}
      <div className="relative min-h-0 flex-1 overflow-hidden" onClick={() => setPanel((p) => !p)}>
        {shown ? (
          <Thumb
            key={shown}
            photo={photos.find((p) => p.id === shown) || { id: shown }}
            w={2000}
            alt=""
            draggable={false}
            className="absolute inset-0 h-full w-full select-none"
            style={{
              objectFit: s.fit,
              transform: `scale(${s.zoom / 100})`,
              filter,
            }}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-sm text-white/60">
            {err || 'รอรูปแรกจากกล้อง…'}
          </div>
        )}

        {fresh && (
          <span className="absolute left-4 top-16 rounded-full bg-accent px-3 py-1 text-xs font-medium text-accent-ink shadow">
            รูปใหม่
          </span>
        )}

        <div
          className={`absolute inset-x-0 top-0 flex items-center justify-between gap-2 bg-gradient-to-b from-black/70 to-transparent px-4 pb-6 transition-opacity ${panel ? 'opacity-100' : 'pointer-events-none opacity-0'}`}
          style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}
          onClick={(e) => e.stopPropagation()}
        >
          <div className="min-w-0">
            <p className="truncate text-sm font-medium">{title}</p>
            <p className="truncate text-[11px] text-white/60">
              {photos.length ? `${idx + 1} / ${photos.length}` : '0 รูป'}
              {updated && ` · อัปเดต ${updated.toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}`}
              {err && ' · ดึงรูปใหม่ไม่สำเร็จ'}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span
              className={`rounded-full px-2.5 py-1 text-[11px] ${awake ? 'bg-emerald-500/25 text-emerald-200' : 'bg-white/10 text-white/60'}`}
              title={wakeOk ? '' : 'เครื่องนี้ไม่รองรับ ให้ตั้งเวลาปิดจอเป็น “ไม่ปิด” ในการตั้งค่าเครื่อง'}
            >
              {awake ? 'จอไม่ดับ' : wakeOk ? 'จอไม่ดับ: ปิด' : 'ไม่รองรับกันจอดับ'}
            </span>
            <button onClick={toggleFull} className="h-9 rounded-full bg-white/10 px-3 text-xs hover:bg-white/20">เต็มจอ</button>
            <button onClick={onClose} aria-label="ปิด" className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
              <Icon name="x" size={18} />
            </button>
          </div>
        </div>

        {photos.length > 1 && panel && (
          <>
            <button onClick={(e) => { e.stopPropagation(); step(1) }} aria-label="รูปก่อนหน้า" className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 hover:bg-black/60">
              <Icon name="left" size={20} />
            </button>
            <button onClick={(e) => { e.stopPropagation(); step(-1) }} aria-label="รูปถัดไป" className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-black/40 hover:bg-black/60">
              <Icon name="right" size={20} />
            </button>
          </>
        )}
      </div>

      {panel && (
        <div className="max-h-[48vh] overflow-y-auto border-t border-white/10 bg-black/90 px-4 pt-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
          <div className="mb-3 flex gap-2 overflow-x-auto [scrollbar-width:none]">
            {strip.map((p) => (
              <button
                key={p.id}
                onClick={() => { set('follow')(false); setCurId(p.id) }}
                className={`h-14 w-14 shrink-0 overflow-hidden rounded-md border-2 ${p.id === shown ? 'border-accent' : 'border-transparent opacity-70'}`}
                aria-label="เลือกรูปนี้"
              >
                <Thumb photo={p} w={200} alt="" className="h-full w-full object-cover" loading="lazy" />
              </button>
            ))}
          </div>

          <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <p className="mb-1 text-[11px] text-white/70">ขนาดภาพ</p>
              <div className="grid grid-cols-2 gap-1 rounded-full bg-white/10 p-1 text-xs">
                {[['contain', 'พอดีจอ'], ['cover', 'เต็มจอ (ตัดขอบ)']].map(([v, l]) => (
                  <button key={v} onClick={() => set('fit')(v)} className={`rounded-full py-1.5 ${s.fit === v ? 'bg-accent font-medium text-accent-ink' : 'text-white/70'}`}>{l}</button>
                ))}
              </div>
            </div>
            <Slider id="mon-zoom" label="ซูม" value={s.zoom} min={50} max={200} step={5} onChange={set('zoom')} />
            <Slider id="mon-bri" label="แสง (ความสว่าง)" value={s.brightness} min={50} max={150} onChange={set('brightness')} />
            <Slider id="mon-con" label="คอนทราสต์" value={s.contrast} min={50} max={150} onChange={set('contrast')} />
            <Slider id="mon-sat" label="ความสด (สี)" value={s.saturation} min={0} max={200} onChange={set('saturation')} />
            <div>
              <label htmlFor="mon-int" className="mb-1 block text-[11px] text-white/70">ดึงรูปใหม่ทุก</label>
              <select
                id="mon-int"
                value={s.interval}
                onChange={(e) => set('interval')(Number(e.target.value))}
                className="h-9 w-full rounded-lg bg-white/10 px-3 text-sm text-white"
              >
                {[5, 10, 30, 60].map((n) => <option key={n} value={n} className="text-black">{n} วินาที</option>)}
              </select>
            </div>
            <label className="flex items-center gap-2 self-end pb-2 text-sm">
              <input
                type="checkbox"
                checked={s.follow}
                onChange={(e) => {
                  set('follow')(e.target.checked)
                  if (e.target.checked && photos[0]) setCurId(photos[0].id)
                }}
                style={{ accentColor: 'rgb(var(--c-accent))' }}
              />
              ขึ้นรูปใหม่ล่าสุดอัตโนมัติ
            </label>
            <button onClick={reset} className="h-9 self-end rounded-full bg-white/10 px-4 text-xs hover:bg-white/20">รีเซ็ตขนาด/แสงสี</button>
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-white/50">
            การปรับขนาดและแสงสีมีผลเฉพาะที่จอนี้ ไม่แก้ไฟล์ต้นฉบับ ค่าที่ตั้งจะจำไว้ในเครื่อง
          </p>
        </div>
      )}
    </div>
  )
}
