import { useEffect, useMemo, useRef, useState } from 'react'
import { canShareFiles, downloadZip, prepareShareBatches } from '../lib/download'
import { lineShareUrl } from '../lib/line'
import Icon from './Icon'

const mb = (b) => (b ? `~${Math.max(1, Math.round(b / 1048576))} MB` : '')

/**
 * แผงเลือกดาวน์โหลด (เด้งขึ้นจากปุ่มลอย) ดาวน์โหลดในแอปทั้งหมด ไม่เปิดหน้า Google Drive
 * options: [{ id, label, photos }]
 */
export default function DownloadSheet({ options, initialChoice, projectName, onSelectMode, onClose, flash, onTrack, shareUrl }) {
  const trackedRef = useRef(false)
  const [choice, setChoice] = useState(initialChoice || options[0]?.id)
  const [mode, setMode] = useState('zip') // zip | share
  const [busy, setBusy] = useState(null) // { done, total, part, parts }
  const [batches, setBatches] = useState(null)
  const [error, setError] = useState('')
  const abortRef = useRef(null)
  const canShare = useMemo(() => canShareFiles(), [])

  useEffect(() => () => abortRef.current?.abort(), [])

  const current = options.find((o) => o.id === choice) || options[0]
  const bytes = (current?.photos || []).reduce((s, p) => s + (p.size || 0), 0)

  const start = async () => {
    if (!current?.photos.length) return
    const ac = new AbortController()
    abortRef.current = ac
    setError('')
    setBusy({ done: 0, total: current.photos.length })
    try {
      if (mode === 'zip') {
        await downloadZip(current.photos, {
          name: `${projectName}_${current.label}`,
          signal: ac.signal,
          onProgress: (done, total, part, parts) => setBusy({ done, total, part, parts }),
        })
        onTrack?.(current.photos.length, 1)
        flash('ดาวน์โหลดเรียบร้อย ตรวจสอบในโฟลเดอร์ดาวน์โหลดของเครื่อง')
        onClose()
      } else {
        const b = await prepareShareBatches(current.photos, {
          signal: ac.signal,
          onProgress: (done, total) => setBusy({ done, total }),
        })
        setBatches(b)
      }
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message || 'ดาวน์โหลดไม่สำเร็จ')
    } finally {
      setBusy(null)
    }
  }

  const shareBatch = async (i) => {
    try {
      await navigator.share({ files: batches[i] })
      onTrack?.(batches[i].length, trackedRef.current ? 0 : 1)
      trackedRef.current = true
      setBatches((s) => s.map((b, k) => (k === i ? null : b)))
    } catch (e) {
      if (e.name !== 'AbortError') setError('บันทึกไม่สำเร็จ ลองใช้โหมด ZIP แทน')
    }
  }

  return (
    <div className="fixed inset-0 z-[65] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={busy ? undefined : onClose}>
      <div
        className="card fade-up max-h-[90vh] w-full max-w-md overflow-y-auto rounded-b-none p-5 sm:rounded-b-2xl"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-3 flex items-center justify-between">
          <h3 className="font-serif text-2xl font-semibold">ดาวน์โหลดรูปภาพ</h3>
          {!busy && (
            <button onClick={onClose} className="rounded-full p-1 text-muted hover:text-ink" aria-label="ปิด"><Icon name="x" /></button>
          )}
        </div>

        {batches ? (
          <div>
            <p className="mb-3 text-sm text-muted">เตรียมไฟล์ครบแล้ว กดทีละชุด แล้วเลือก LINE (ส่งเข้าแชทหรือ Keep) หรือเลือก “บันทึกรูปภาพ” ในหน้าต่างที่เด้งขึ้นมา</p>
            <div className="space-y-2">
              {batches.map((b, i) => (
                <button key={i} disabled={!b} onClick={() => shareBatch(i)} className={`btn w-full !justify-between ${b ? 'btn-primary' : 'btn-ghost'}`}>
                  <span>ชุดที่ {i + 1}/{batches.length}{b ? ` (${b.length} รูป)` : ''}</span>
                  <span>{b ? 'ส่งต่อ / บันทึก' : '✓ แล้ว'}</span>
                </button>
              ))}
            </div>
            {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}
            <button className="btn btn-ghost mt-3 w-full" onClick={onClose}>เสร็จสิ้น</button>
          </div>
        ) : busy ? (
          <div className="py-6 text-center">
            <p className="text-sm">
              {mode === 'zip' ? 'กำลังรวมไฟล์ต้นฉบับ' : 'กำลังเตรียมรูป'} {busy.done}/{busy.total}
              {busy.parts > 1 ? ` (ชุด ${busy.part}/${busy.parts})` : ''}
            </p>
            <div className="mx-auto mt-4 h-1.5 w-full max-w-xs overflow-hidden rounded-full bg-line">
              <div className="h-full bg-accent transition-all" style={{ width: `${(busy.done / busy.total) * 100}%` }} />
            </div>
            <p className="mt-3 text-[11px] text-muted">กรุณาเปิดหน้านี้ค้างไว้จนเสร็จ</p>
            <button className="btn btn-ghost mt-4" onClick={() => abortRef.current?.abort()}>ยกเลิก</button>
          </div>
        ) : (
          <>
            <div className="space-y-2">
              {options.map((o) => {
                const on = o.id === choice
                const sz = o.photos.reduce((s, p) => s + (p.size || 0), 0)
                return (
                  <button
                    key={o.id}
                    onClick={() => setChoice(o.id)}
                    disabled={!o.photos.length}
                    className={`flex w-full items-center gap-3 rounded-xl border p-3 text-left transition disabled:opacity-40 ${on ? 'border-accent bg-accent/10' : 'border-line hover:border-accent/60'}`}
                  >
                    <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2 ${on ? 'border-accent bg-accent text-accent-ink' : 'border-line'}`}>
                      {on && <Icon name="check" size={12} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium">{o.label}</span>
                      <span className="block text-xs text-muted">{o.photos.length} รูป {mb(sz)}</span>
                    </span>
                  </button>
                )
              })}
              <button onClick={onSelectMode} className="flex w-full items-center gap-3 rounded-xl border border-dashed border-line p-3 text-left text-sm hover:border-accent">
                <Icon name="select" size={18} className="text-accent" />
                <span>เลือกรูปที่ต้องการเอง…</span>
              </button>
            </div>

            {canShare && (
              <div className="mt-4 grid grid-cols-2 gap-1 rounded-full border border-line bg-bg p-1 text-sm">
                {[['zip', 'ไฟล์ ZIP'], ['share', 'ส่งเข้า LINE / อัลบั้ม']].map(([k, l]) => (
                  <button key={k} onClick={() => setMode(k)} className={`rounded-full py-1.5 transition ${mode === k ? 'bg-accent text-accent-ink' : 'text-muted'}`}>{l}</button>
                ))}
              </div>
            )}

            {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{error}</p>}

            <button onClick={start} disabled={!current?.photos.length} className="btn btn-primary mt-4 w-full !py-3">
              <Icon name="download" size={18} />
              ดาวน์โหลด {current?.photos.length || 0} รูป {mb(bytes)}
            </button>
            <p className="mt-2 text-center text-[11px] text-muted">
              ได้ไฟล์ต้นฉบับความละเอียดเต็ม · {mode === 'zip' ? 'รูปเยอะจะแบ่งเป็นหลายไฟล์ ZIP อัตโนมัติ' : 'เหมาะกับมือถือ กดแล้วเลือก LINE เพื่อส่งเข้าแชท/Keep หรือเลือกบันทึกรูปภาพเข้าอัลบั้ม'}
            </p>
            {!canShare && (
              <p className="mt-2 rounded-lg bg-bg px-3 py-2 text-center text-[11px] text-muted">
                เบราว์เซอร์นี้ส่งรูปเข้า LINE โดยตรงไม่ได้ ใช้ไฟล์ ZIP แทน หรือเปิดลิงก์นี้ใน Safari/Chrome บนมือถือ
              </p>
            )}
            {shareUrl && (
              <a
                href={lineShareUrl(`ดูรูปจากงาน “${projectName}” ได้ที่ ${shareUrl}`)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-ghost mt-3 w-full"
              >
                <Icon name="chat" size={16} /> แชร์ลิงก์แกลลอรี่เข้า LINE
              </a>
            )}
          </>
        )}
      </div>
    </div>
  )
}
