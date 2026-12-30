import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { inAppName, isAndroid, isIOS, keepAwake } from '../lib/browser'
import { clearDone, loadDone, markDone } from '../lib/dlstore'
import { SHARE_BATCH, canShareFiles, chunk, prepareFiles, saveEach } from '../lib/download'
import BackClose from './BackClose'
import Icon from './Icon'
import OpenExternal from './OpenExternal'

const mb = (b) => (b ? `~${Math.max(1, Math.round(b / 1048576))} MB` : '')

/**
 * ดาวน์โหลดเป็นรูปลงเครื่องโดยตรง (ไม่ ZIP)
 *  - iPhone/iPad : หน้าต่างแชร์ → "บันทึกรูปภาพ" เข้าแอปรูปภาพ ทีละชุด (เว็บเขียนลงอัลบั้มตรง ๆ ไม่ได้ ต้องผ่านหน้าต่างนี้)
 *  - Android/คอม  : บันทึกลงเครื่องทีละรูปอัตโนมัติ
 *  - เบราว์เซอร์ในแอป (LINE ฯลฯ) : ให้เด้งไปเปิดใน Chrome ก่อน
 * props: photos[], title, onClose, flash, onTrack(photoCount, actions)
 */
export default function DownloadSheet({ photos, title, projectId, onClose, flash, onTrack }) {
  const app = useMemo(() => inAppName(), [])
  const [forceHere, setForceHere] = useState(false)
  const viaShare = useMemo(() => isIOS() && canShareFiles(), [])
  // จำรูปที่บันทึกไปแล้ว ถ้าหลุด/ออกไปแล้วกลับมา กด "ดาวน์โหลดต่อ" แล้วข้ามรูปที่ได้แล้ว
  const [doneVer, setDoneVer] = useState(0)
  const [redo, setRedo] = useState(false) // true = เริ่มใหม่ทั้งหมด
  const doneSet = useMemo(() => (projectId ? loadDone(projectId) : new Set()), [projectId, doneVer])
  const remaining = useMemo(() => photos.filter((p) => !doneSet.has(p.id)), [photos, doneSet])
  const savedBefore = photos.length - remaining.length
  const runList = redo || !savedBefore ? photos : remaining
  const groups = useMemo(() => chunk(runList, SHARE_BATCH), [runList])
  const total = runList.length
  const bytes = runList.reduce((s, p) => s + (p.size || 0), 0)
  const releaseRef = useRef(null)
  const startRef = useRef(null)

  const [stage, setStage] = useState('ready') // ready | saving | batches | done
  const [progress, setProgress] = useState({ done: 0, total })
  const [error, setError] = useState('')
  const [cur, setCur] = useState(0) // ชุดที่กำลังจะบันทึก (iPhone)
  const [, bump] = useState(0)
  const prep = useRef({}) // index → 'loading' | File[]
  const abortRef = useRef(null)
  const savedCount = useRef(0)

  useEffect(
    () => () => {
      abortRef.current?.abort()
      releaseRef.current?.()
    },
    [],
  )
  const awake = async () => {
    releaseRef.current?.()
    releaseRef.current = await keepAwake()
  }
  const noteSaved = (ids) => {
    if (projectId) markDone(projectId, ids)
  }

  const prepare = useCallback(
    (i) => {
      if (i >= groups.length || prep.current[i]) return
      prep.current[i] = 'loading'
      prepareFiles(groups[i], { signal: abortRef.current?.signal })
        .then((files) => {
          prep.current[i] = files
          bump((n) => n + 1)
        })
        .catch((e) => {
          delete prep.current[i]
          if (e.name !== 'AbortError') setError(e.message || 'โหลดรูปไม่สำเร็จ')
          bump((n) => n + 1)
        })
    },
    [groups],
  )

  const start = async (again = false) => {
    setError('')
    if (again) {
      if (projectId) clearDone(projectId)
      setRedo(true)
      setDoneVer((n) => n + 1)
      setCur(0)
      prep.current = {}
      savedCount.current = 0
      if (viaShare) {
        // รอให้รายการรูปคำนวณใหม่ก่อน แล้วค่อยเริ่ม (กัน closure เก่า)
        setTimeout(() => startRef.current?.(false), 60)
        return
      }
    }
    abortRef.current = new AbortController()
    awake()
    if (viaShare) {
      setStage('batches')
      prepare(0)
      prepare(1)
      return
    }
    // (กรณีกดเริ่มใหม่ ใช้รายการทั้งหมด ไม่ใช่รายการค้าง)
    const list = again ? photos : runList
    setStage('saving')
    setProgress({ done: 0, total: list.length })
    try {
      const r = await saveEach(list, {
        signal: abortRef.current.signal,
        onProgress: (done, t) => setProgress({ done, total: t }),
        onSaved: (p) => noteSaved([p.id]),
      })
      if (r.ok) onTrack?.(r.ok, 1)
      setRedo(false)
      setDoneVer((n) => n + 1)
      if (r.failed.length) {
        setError(`บันทึกไม่สำเร็จ ${r.failed.length} รูป (เน็ตช้า/หลุด หรือ Drive จำกัดคำขอชั่วคราว) กด “ดาวน์โหลดต่อ” เพื่อลองเฉพาะรูปที่เหลือ`)
        setStage('ready')
      } else {
        setStage('done')
      }
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message || 'ดาวน์โหลดไม่สำเร็จ')
      setDoneVer((n) => n + 1)
      setStage('ready')
    } finally {
      releaseRef.current?.()
    }
  }

  startRef.current = start

  const saveBatch = async () => {
    const files = prep.current[cur]
    if (!Array.isArray(files)) return
    setError('')
    try {
      await navigator.share({ files })
      savedCount.current += files.length
      noteSaved(groups[cur].map((p) => p.id))
      delete prep.current[cur]
      const next = cur + 1
      if (next >= groups.length) {
        onTrack?.(savedCount.current, 1)
        releaseRef.current?.()
        setRedo(false)
        setDoneVer((n) => n + 1)
        setStage('done')
      } else {
        setCur(next)
        prepare(next)
        prepare(next + 1)
      }
    } catch (e) {
      if (e.name === 'AbortError') return // ปิดหน้าต่างแชร์ ยังไม่บันทึก กดใหม่ได้
      setError('บันทึกไม่สำเร็จ กดอีกครั้ง หรือปิดแล้วเปิดใหม่')
    }
  }

  const stop = () => {
    abortRef.current?.abort()
    releaseRef.current?.()
    setDoneVer((n) => n + 1)
    setStage('ready')
  }

  const batchFiles = prep.current[cur]
  const ready = Array.isArray(batchFiles)
  const showExternal = app && !forceHere && stage === 'ready'

  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={stage === 'saving' ? undefined : onClose}>
      <BackClose onClose={onClose} />
      <div
        className="card fade-up max-h-[90vh] w-full max-w-md overflow-y-auto rounded-b-none p-5 sm:rounded-b-2xl"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center gap-2">
          {stage !== 'saving' && (
            <button onClick={onClose} className="-ml-1 flex items-center gap-0.5 rounded-full px-1 py-1 text-sm text-muted hover:text-ink" aria-label="ย้อนกลับ">
              <Icon name="left" size={18} /> ย้อนกลับ
            </button>
          )}
          <h3 className="ml-auto font-serif text-xl font-semibold">ดาวน์โหลดรูปภาพ</h3>
        </div>

        {stage === 'done' ? (
          <div className="py-4 text-center">
            <span className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-accent/15 text-accent"><Icon name="check" size={24} /></span>
            <p className="font-medium">บันทึก {total} รูปเรียบร้อยแล้ว</p>
            <p className="mt-1 text-xs text-muted">
              {viaShare ? 'ดูได้ในแอปรูปภาพ' : isAndroid() ? 'ดูได้ในแอปแกลเลอรี่/Google Photos ในอัลบั้ม “Download”' : 'อยู่ในโฟลเดอร์ดาวน์โหลดของเครื่อง'}
            </p>
            <button className="btn btn-primary mt-5 w-full" onClick={onClose}>เสร็จสิ้น</button>
          </div>
        ) : stage === 'saving' ? (
          <div className="py-4 text-center">
            <p className="text-sm">กำลังบันทึกลงเครื่อง {progress.done}/{progress.total}</p>
            <div className="mx-auto mt-4 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-line">
              <div className="h-full bg-accent transition-all" style={{ width: `${(progress.done / Math.max(1, progress.total)) * 100}%` }} />
            </div>
            <p className="mt-3 text-[11px] text-muted">เปิดหน้านี้ค้างไว้จนเสร็จ ถ้าเบราว์เซอร์ถามว่าอนุญาตให้ดาวน์โหลดหลายไฟล์ ให้กด “อนุญาต” ถ้าเน็ตช้าหรือหลุด ระบบจะลองรูปนั้นใหม่เอง และถ้าออกไปแล้วกลับมา กด “ดาวน์โหลดต่อ” จะไม่โหลดรูปที่ได้แล้วซ้ำ</p>
            <button className="btn btn-ghost mt-4" onClick={stop}>หยุด</button>
          </div>
        ) : stage === 'batches' ? (
          <div>
            <p className="text-sm text-muted">
              ชุดที่ <b className="text-ink">{cur + 1}/{groups.length}</b> · {groups[cur].length} รูป
            </p>
            <button onClick={saveBatch} disabled={!ready} className="btn btn-primary mt-3 w-full !py-3">
              {ready ? <><Icon name="download" size={18} /> บันทึกชุดนี้ลงอัลบั้ม</> : 'กำลังเตรียมรูป…'}
            </button>
            <p className="mt-2 text-center text-[11px] text-muted">
              จะมีหน้าต่างเด้งขึ้นมา ให้เลือก “บันทึกรูปภาพ” (Save Images) จากนั้นกลับมากดชุดถัดไป
            </p>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-line">
              <div className="h-full bg-accent transition-all" style={{ width: `${(cur / groups.length) * 100}%` }} />
            </div>
            {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
            {!ready && !prep.current[cur] && (
              <button className="btn btn-primary mt-3 w-full" onClick={() => { setError(''); prepare(cur); prepare(cur + 1) }}>
                ลองเตรียมชุดนี้ใหม่
              </button>
            )}
            <p className="mt-2 text-center text-[11px] text-muted">ออกไปแล้วกลับมาได้ ระบบจำชุดที่บันทึกแล้วไว้ให้ กด “ดาวน์โหลดต่อ” ได้เลย</p>
            <button className="btn btn-ghost mt-3 w-full" onClick={() => { stop(); setCur(0); prep.current = {}; savedCount.current = 0 }}>
              หยุดก่อน
            </button>
          </div>
        ) : showExternal ? (
          <div>
            <p className="mb-3 rounded-lg bg-accent/10 px-3 py-2 text-sm">
              ตอนนี้เปิดอยู่ในเบราว์เซอร์ของ <b>{app}</b> ซึ่งมักดาวน์โหลดรูปไม่ได้ กรุณาเปิดใน Chrome ก่อน
            </p>
            <OpenExternal flash={flash} />
            <button onClick={() => setForceHere(true)} className="mt-3 block w-full text-center text-xs text-muted underline underline-offset-2">
              ลองดาวน์โหลดที่นี่ต่อ
            </button>
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-line p-4 text-center">
              <p className="font-serif text-3xl font-semibold">{savedBefore ? remaining.length : photos.length}</p>
              <p className="text-sm text-muted">
                {savedBefore ? `รูปที่ยังไม่ได้บันทึก · บันทึกแล้ว ${savedBefore}/${photos.length}` : 'รูป'} {mb(bytes)}
              </p>
              {title && <p className="mt-1 truncate text-xs text-muted">{title}</p>}
            </div>

            {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

            {savedBefore > 0 && remaining.length === 0 ? (
              <>
                <p className="mt-4 rounded-lg bg-accent/10 px-3 py-2 text-center text-sm">บันทึกครบทุกรูปแล้ว</p>
                <button onClick={() => start(true)} className="btn btn-ghost mt-3 w-full">โหลดซ้ำทั้งหมดอีกครั้ง</button>
              </>
            ) : (
              <>
                <button onClick={() => start(false)} disabled={!total} className="btn btn-primary mt-4 w-full !py-3">
                  <Icon name="download" size={18} />{' '}
                  {savedBefore ? `ดาวน์โหลดต่อ (เหลือ ${remaining.length} รูป)` : viaShare ? 'เริ่ม: บันทึกลงอัลบั้ม' : 'ดาวน์โหลดลงเครื่อง'}
                </button>
                {savedBefore > 0 && (
                  <button onClick={() => start(true)} className="btn btn-ghost mt-2 w-full text-xs">เริ่มใหม่ทั้งหมด ({photos.length} รูป)</button>
                )}
              </>
            )}
            <p className="mt-2 text-center text-[11px] leading-relaxed text-muted">
              {viaShare
                ? `iPhone/iPad: รูปจะเข้าแอปรูปภาพผ่านหน้าต่างแชร์ ชุดละ ${SHARE_BATCH} รูป ได้ไฟล์ต้นฉบับเต็มความละเอียด`
                : isIOS()
                  ? 'เบราว์เซอร์นี้บันทึกลงอัลบั้มตรง ๆ ไม่ได้ รูปจะไปอยู่ในแอปไฟล์ แนะนำให้เปิดด้วย Safari หรือ Chrome'
                  : 'รูปจะบันทึกลงเครื่องทีละรูปอัตโนมัติ ได้ไฟล์ต้นฉบับเต็มความละเอียด ไม่ต้องแตก ZIP'}
            </p>
            {total > 150 && (
              <p className="mt-2 rounded-lg bg-bg px-3 py-2 text-center text-[11px] text-muted">
                รูปเยอะมาก ใช้เวลานานและกินเน็ต/พื้นที่เครื่อง ควรต่อ Wi-Fi หรือเลือกเฉพาะรูปที่ต้องการ
              </p>
            )}
          </>
        )}
      </div>
    </div>
  )
}
