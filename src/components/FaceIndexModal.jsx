import { useEffect, useRef, useState } from 'react'
import { deleteFaceIndex, loadFaceIndex, saveFaceIndex } from '../lib/db'
import { extractFolderId, loadGallery } from '../lib/drive'
import { loadModels, scanPhoto } from '../lib/faces'
import Icon from './Icon'

/** ช่างภาพสร้างดัชนีใบหน้าล่วงหน้า เพื่อให้ลูกค้าค้นหาได้ทันทีโดยไม่ต้องสแกนเอง */
export default function FaceIndexModal({ project, onClose }) {
  const [state, setState] = useState('idle') // idle | running | done | error
  const [msg, setMsg] = useState('')
  const [p, setP] = useState({ done: 0, total: 0 })
  const [result, setResult] = useState(null)
  const [notified, setNotified] = useState(false)
  const stopRef = useRef(false)
  const abortRef = useRef(null)

  const remove = async () => {
    if (!window.confirm('ลบดัชนีใบหน้าของงานนี้ทั้งหมด?\nลูกค้าจะค้นหาใบหน้าไม่ได้จนกว่าจะสร้างใหม่ (รูปใน Drive ไม่ถูกลบ)')) return
    try {
      await deleteFaceIndex(project.id)
      setResult(null)
      setMsg('ลบดัชนีใบหน้าเรียบร้อยแล้ว')
      setState('deleted')
    } catch (e) {
      setMsg(e.message || 'ลบไม่สำเร็จ')
      setState('error')
    }
  }

  useEffect(() => () => { stopRef.current = true; abortRef.current?.abort() }, [])

  const start = async (rebuild) => {
    stopRef.current = false
    const ac = new AbortController()
    abortRef.current = ac
    setState('running')
    try {
      const folderId = extractFolderId(project.driveLink)
      if (!folderId) throw new Error('ลิงก์โฟลเดอร์ Google Drive ไม่ถูกต้อง')
      setMsg('กำลังโหลดโมเดล AI…')
      await loadModels()
      setMsg('กำลังอ่านรายการรูป…')
      const g = await loadGallery(folderId)
      const photos = g.tabs[0].photos
      const idx = rebuild ? {} : await loadFaceIndex(project.id).catch(() => ({}))
      // ตัดรูปที่ถูกลบออกจากโฟลเดอร์แล้ว
      const alive = new Set(photos.map((x) => x.id))
      Object.keys(idx).forEach((k) => !alive.has(k) && delete idx[k])
      const todo = photos.filter((x) => !(x.id in idx))
      setP({ done: 0, total: todo.length })

      let failed = 0
      let faceCount = 0
      for (let i = 0; i < todo.length; i++) {
        if (stopRef.current) break
        setMsg(`กำลังสแกนรูป ${i + 1}/${todo.length}`)
        try {
          const faces = await scanPhoto(todo[i], { size: 1024, signal: ac.signal })
          idx[todo[i].id] = faces
          faceCount += faces.length
        } catch (e) {
          if (e.name === 'AbortError') break
          failed++
        }
        setP({ done: i + 1, total: todo.length })
        if ((i + 1) % 40 === 0) await saveFaceIndex(project.id, idx)
      }
      setMsg('กำลังบันทึกดัชนี…')
      await saveFaceIndex(project.id, idx)
      setResult({ total: photos.length, indexed: Object.keys(idx).length, newFaces: faceCount, failed, stopped: stopRef.current })
      setState('done')
    } catch (e) {
      setMsg(e.message || 'เกิดข้อผิดพลาด')
      setState('error')
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={state === 'running' ? undefined : onClose}>
      <div className="card fade-up w-full max-w-md rounded-b-none p-6 sm:rounded-b-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="font-serif text-2xl font-semibold leading-tight">ดัชนีใบหน้า</h3>
            <p className="truncate text-xs text-muted">{project.title}</p>
          </div>
          {state !== 'running' && (
            <button onClick={onClose} className="rounded-full p-1 text-muted hover:text-ink" aria-label="ปิด"><Icon name="x" /></button>
          )}
        </div>

        {state === 'idle' && (
          <>
            <p className="text-sm text-muted">
              AI จะอ่านใบหน้าในทุกรูปของงานนี้ แล้วบันทึกเป็นตัวเลขลง Firestore (ไม่เก็บรูป) ลูกค้าจะค้นหา “รูปของฉัน” ได้ทันทีโดยไม่ต้องรอสแกนบนมือถือ
            </p>
            <ul className="mt-3 space-y-1 text-[11px] text-muted">
              <li>• แนะนำให้ทำบนคอมพิวเตอร์ และเปิดหน้านี้ค้างไว้จนเสร็จ</li>
              <li>• มีรูปใหม่เพิ่มภายหลัง กดอีกครั้งจะสแกนเฉพาะรูปที่เพิ่มเข้ามา</li>
              <li>• รูปที่ยังไม่อยู่ในดัชนี ลูกค้าจะสแกนเองบนเครื่องอัตโนมัติ</li>
            </ul>
            <label className="mt-4 flex items-start gap-3 rounded-xl border border-line p-3 text-xs leading-relaxed">
              <input type="checkbox" id="fi-notified" className="mt-0.5 h-4 w-4 shrink-0" style={{ accentColor: 'rgb(var(--c-accent))' }} checked={notified} onChange={(e) => setNotified(e.target.checked)} />
              <span>ฉันได้แจ้งลูกค้าและผู้ที่อยู่ในรูปแล้วว่ามีการใช้ระบบจดจำใบหน้า และจะลบดัชนีเมื่อหมดความจำเป็น (PDPA)</span>
            </label>
            <div className="mt-3 flex gap-2">
              <button className="btn btn-primary flex-1" disabled={!notified} onClick={() => start(false)}>เริ่มสร้าง / อัปเดต</button>
              <button className="btn btn-ghost" disabled={!notified} onClick={() => start(true)}>สร้างใหม่ทั้งหมด</button>
            </div>
            {project.faceIndexedCount > 0 && (
              <button className="btn btn-danger mt-2 w-full" onClick={remove}>
                ลบดัชนีใบหน้าของงานนี้ ({project.faceIndexedCount} รูป)
              </button>
            )}
          </>
        )}

        {state === 'running' && (
          <div className="py-4 text-center">
            <div className="mx-auto mb-4 h-10 w-10 animate-spin rounded-full border-2 border-line border-t-accent" />
            <p className="text-sm">{msg}</p>
            {p.total > 0 && (
              <div className="mx-auto mt-4 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-line">
                <div className="h-full bg-accent transition-all" style={{ width: `${(p.done / p.total) * 100}%` }} />
              </div>
            )}
            <button className="btn btn-ghost mt-5" onClick={() => { stopRef.current = true; abortRef.current?.abort() }}>หยุดและบันทึกเท่าที่ทำได้</button>
          </div>
        )}

        {state === 'done' && result && (
          <div className="py-2 text-sm">
            <p className="mb-2 flex items-center gap-2 font-medium"><Icon name="check" size={18} className="text-accent" /> {result.stopped ? 'บันทึกบางส่วนแล้ว' : 'สร้างดัชนีเสร็จแล้ว'}</p>
            <p className="text-muted">ในดัชนี {result.indexed}/{result.total} รูป{result.newFaces ? ` · พบใบหน้าใหม่ ${result.newFaces} ใบ` : ''}{result.failed ? ` · โหลดไม่สำเร็จ ${result.failed} รูป (กดทำซ้ำเพื่อลองใหม่)` : ''}</p>
            <button className="btn btn-primary mt-4 w-full" onClick={onClose}>ปิด</button>
          </div>
        )}

        {state === 'deleted' && (
          <div className="py-2 text-sm">
            <p className="mb-2 flex items-center gap-2 font-medium"><Icon name="check" size={18} className="text-accent" /> {msg}</p>
            <p className="text-xs text-muted">ข้อมูลที่ลูกค้าสแกนเองไว้ในเครื่องของลูกค้าจะยังอยู่ในเครื่องนั้น (ล้างได้โดยล้างข้อมูลเว็บไซต์ในเบราว์เซอร์)</p>
            <button className="btn btn-primary mt-4 w-full" onClick={onClose}>ปิด</button>
          </div>
        )}

        {state === 'error' && (
          <div className="py-2">
            <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{msg}</p>
            <button className="btn btn-ghost mt-4 w-full" onClick={() => setState('idle')}>กลับ</button>
          </div>
        )}
      </div>
    </div>
  )
}
