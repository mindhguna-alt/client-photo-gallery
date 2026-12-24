import { useEffect, useRef, useState } from 'react'
import BackClose from './BackClose'
import { loadFaceIndex } from '../lib/db'
import {
  bestScore, cacheGetAll, cachePut, descriptorFromFile, loadModels, scanPhoto,
} from '../lib/faces'
import { useStudio } from '../lib/StudioContext'
import Icon from './Icon'

const CONSENT_KEY = 'face-consent-v1'
const readConsent = () => {
  try { return localStorage.getItem(CONSENT_KEY) === '1' } catch { return false }
}

/**
 * ขั้นตอน: เลือก/ถ่ายรูปหน้าตัวเอง → โหลดโมเดล AI → อ่านใบหน้า
 *        → เทียบกับดัชนีใบหน้าที่ช่างภาพสร้างไว้ → สแกนเฉพาะรูปใหม่ที่ยังไม่อยู่ในดัชนี
 */
export default function FaceSearch({ project, photos, onScores, onDone, onClose }) {
  const { studio } = useStudio()
  const [stage, setStage] = useState('pick') // pick | working | error
  const [msg, setMsg] = useState('')
  const [progress, setProgress] = useState(null)
  const [previews, setPreviews] = useState([])
  const [files, setFiles] = useState([])
  const [error, setError] = useState('')
  const [agreed, setAgreed] = useState(readConsent)
  const abortRef = useRef(null)
  const camRef = useRef(null)
  const fileRef = useRef(null)

  useEffect(() => () => abortRef.current?.abort(), [])
  useEffect(() => {
    const urls = files.map((f) => URL.createObjectURL(f))
    setPreviews(urls)
    return () => urls.forEach((u) => URL.revokeObjectURL(u))
  }, [files])

  const addFiles = (list) => {
    const arr = Array.from(list || []).filter((f) => f.type.startsWith('image/'))
    if (arr.length) setFiles((s) => [...s, ...arr].slice(0, 3))
  }

  const withdraw = () => {
    try { localStorage.removeItem(CONSENT_KEY) } catch {}
    setAgreed(false)
  }

  const run = async () => {
    if (!agreed) return
    try { localStorage.setItem(CONSENT_KEY, '1') } catch {}
    const ac = new AbortController()
    abortRef.current = ac
    setStage('working')
    setError('')
    try {
      setMsg('กำลังโหลดโมเดล AI (ครั้งแรกประมาณ 12 MB)…')
      await loadModels()

      setMsg('กำลังอ่านใบหน้าจากรูปของคุณ…')
      const refs = []
      let multi = false
      for (const f of files) {
        const { desc, count } = await descriptorFromFile(f)
        if (desc) refs.push(desc)
        if (count > 1) multi = true
      }
      if (!refs.length) {
        throw new Error('ไม่พบใบหน้าในรูปที่เลือก ลองถ่ายใหม่ให้เห็นหน้าชัด ตรงกล้อง แสงพอ และไม่สวมแว่นดำ/หน้ากาก')
      }

      setMsg('กำลังโหลดดัชนีใบหน้าของงานนี้…')
      const [index, cache] = await Promise.all([
        loadFaceIndex(project.id).catch(() => ({})),
        cacheGetAll(),
      ])
      const known = { ...cache, ...index }

      const scores = {}
      const put = (id, faces) => {
        const s = bestScore(refs, faces)
        if (Number.isFinite(s)) scores[id] = s
      }
      photos.forEach((p) => known[p.id] && put(p.id, known[p.id]))
      onScores({ ...scores })

      const pending = photos.filter((p) => !(p.id in known))
      for (let i = 0; i < pending.length; i++) {
        if (ac.signal.aborted) break
        setMsg(`กำลังสแกนรูปใหม่บนเครื่องคุณ ${i + 1}/${pending.length}`)
        setProgress({ done: i, total: pending.length })
        try {
          const faces = await scanPhoto(pending[i], { size: 800, signal: ac.signal })
          cachePut(pending[i].id, faces)
          put(pending[i].id, faces)
          if (i % 4 === 3) onScores({ ...scores })
        } catch (e) {
          if (e.name === 'AbortError') break
          // ข้ามรูปที่โหลดไม่ได้
        }
      }
      onDone({ ...scores }, { multi })
    } catch (e) {
      if (e.name === 'AbortError') return onDone(null)
      setError(e.message || 'เกิดข้อผิดพลาด')
      setStage('error')
    }
  }

  const stop = () => abortRef.current?.abort()

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={stage === 'working' ? undefined : onClose}>
      <BackClose onClose={() => (stage === 'working' ? stop() : onClose())} />
      <div
        className="card fade-up max-h-[92vh] w-full max-w-md overflow-y-auto rounded-b-none p-6 sm:rounded-b-2xl"
        style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-1 flex items-start justify-between gap-3">
          <div>
            <h3 className="font-serif text-2xl font-semibold leading-tight">ค้นหารูปของฉัน</h3>
            <p className="mt-0.5 text-xs text-muted">AI ช่วยหาเฉพาะรูปที่มีใบหน้าของคุณ</p>
          </div>
          {stage !== 'working' && (
            <button onClick={onClose} className="flex shrink-0 items-center gap-0.5 rounded-full px-1 py-1 text-sm text-muted hover:text-ink" aria-label="ย้อนกลับ">
              <Icon name="left" size={18} /> ย้อนกลับ
            </button>
          )}
        </div>

        {stage === 'working' ? (
          <div className="py-8 text-center">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent" />
            <p className="text-sm">{msg}</p>
            {progress && (
              <div className="mx-auto mt-4 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-line">
                <div className="h-full bg-accent transition-all" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
              </div>
            )}
            <button onClick={stop} className="btn btn-ghost mt-5">
              {progress ? 'หยุดและดูผลที่เจอแล้ว' : 'ยกเลิก'}
            </button>
          </div>
        ) : (
          <>
            <div className="my-4 grid grid-cols-3 gap-2">
              {previews.map((u, i) => (
                <div key={u} className="relative aspect-square overflow-hidden rounded-xl border border-line">
                  <img src={u} alt="" className="h-full w-full object-cover" />
                  <button
                    onClick={() => setFiles((s) => s.filter((_, k) => k !== i))}
                    className="absolute right-1 top-1 flex h-6 w-6 items-center justify-center rounded-full bg-black/60 text-white"
                    aria-label="ลบรูปนี้"
                  >
                    <Icon name="x" size={14} />
                  </button>
                </div>
              ))}
              {previews.length === 0 && (
                <div className="col-span-3 flex aspect-[3/1] items-center justify-center rounded-xl border border-dashed border-line text-xs text-muted">
                  ยังไม่ได้เลือกรูป
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button className="btn btn-ghost" onClick={() => camRef.current?.click()}>
                <Icon name="camera" size={16} /> ถ่ายเซลฟี่
              </button>
              <button className="btn btn-ghost" onClick={() => fileRef.current?.click()}>
                <Icon name="image" size={16} /> เลือกจากเครื่อง
              </button>
            </div>
            <input ref={camRef} type="file" accept="image/*" capture="user" className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />
            <input ref={fileRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => { addFiles(e.target.files); e.target.value = '' }} />

            {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

            {readConsent() && agreed ? (
              <p className="mt-4 text-[11px] text-muted">
                คุณให้ความยินยอมการประมวลผลใบหน้าไว้แล้ว ·{' '}
                <button type="button" onClick={withdraw} className="underline underline-offset-2">ถอนความยินยอม</button>
              </p>
            ) : (
              <label className="mt-4 flex items-start gap-3 rounded-xl border border-line p-3 text-xs leading-relaxed">
                <input
                  type="checkbox"
                  id="face-consent"
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ accentColor: 'rgb(var(--c-accent))' }}
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                />
                <span>
                  ฉันยินยอมให้ระบบวิเคราะห์ใบหน้าจากรูปของฉัน เพื่อค้นหารูปของฉันในงานนี้เท่านั้น
                  รูปของฉันประมวลผลบนเครื่องนี้และไม่ถูกจัดเก็บ ส่วนใบหน้าในรูปงานถูกเก็บเป็นตัวเลขเพื่อการค้นหาเท่านั้น
                  ขอลบหรือถอนความยินยอมได้โดยติดต่อ {studio.name}
                </span>
              </label>
            )}

            <button onClick={run} disabled={!files.length || !agreed} className="btn btn-primary mt-4 w-full !py-3">
              <Icon name="face" size={18} /> เริ่มค้นหา
            </button>

            <ul className="mt-4 space-y-1 text-[11px] leading-relaxed text-muted">
              <li>• เลือกได้ 1-3 รูป ยิ่งหลายมุมยิ่งแม่นยำ</li>
              <li>• รูปของคุณประมวลผลบนเครื่องนี้เท่านั้น ไม่ถูกอัปโหลดหรือเก็บไว้</li>
              <li>• ครั้งแรกต้องโหลดโมเดล AI ประมาณ 12 MB แนะนำให้ใช้ Wi-Fi</li>
            </ul>
          </>
        )}
      </div>
    </div>
  )
}
