import { useState } from 'react'
import { extractFolderId } from '../lib/drive'
import Icon from './Icon'

export default function ProjectForm({ initial, onSubmit, onClose }) {
  const [v, setV] = useState(initial)
  const [err, setErr] = useState('')
  const [saving, setSaving] = useState(false)
  const set = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.value }))
  const tick = (k) => (e) => setV((s) => ({ ...s, [k]: e.target.checked }))

  const submit = async (e) => {
    e.preventDefault()
    if (!v.title.trim()) return setErr('กรุณากรอกชื่องาน')
    if (!extractFolderId(v.driveLink)) return setErr('ลิงก์โฟลเดอร์ Google Drive ไม่ถูกต้อง (ต้องมี /folders/...)')
    setErr('')
    setSaving(true)
    try {
      await onSubmit({
        title: v.title.trim(),
        eventDate: v.eventDate,
        location: v.location.trim(),
        driveLink: v.driveLink.trim(),
        note: v.note.trim(),
        enabled: v.enabled !== false,
        allowDownload: v.allowDownload !== false,
        expiresAt: v.expiresAt || '',
      })
    } catch (ex) {
      setErr(ex.message || 'บันทึกไม่สำเร็จ')
      setSaving(false)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-4" onClick={onClose}>
      <form
        onSubmit={submit}
        onClick={(e) => e.stopPropagation()}
        className="card fade-up max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-b-none p-6 sm:rounded-b-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="font-serif text-2xl font-semibold">{initial.id ? 'แก้ไขโปรเจกต์' : 'สร้างโปรเจกต์ใหม่'}</h3>
          <button type="button" onClick={onClose} className="rounded-full p-1 text-muted hover:text-ink" aria-label="ปิด">
            <Icon name="x" />
          </button>
        </div>

        <div className="space-y-3">
          <div>
            <label className="label">ชื่องาน / ชื่อบ่าวสาว / ชื่อลูกค้า *</label>
            <input className="input" value={v.title} onChange={set('title')} placeholder="เช่น แต่งงาน คุณเอ & คุณบี" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="label">วันที่ถ่ายงาน</label>
              <input type="date" className="input" value={v.eventDate} onChange={set('eventDate')} />
            </div>
            <div>
              <label className="label">สถานที่จัดงาน</label>
              <input className="input" value={v.location} onChange={set('location')} placeholder="โรงแรม / วัด / สถานที่" />
            </div>
          </div>
          <div>
            <label className="label">ลิงก์โฟลเดอร์ Google Drive * (แชร์แบบ Anyone with the link)</label>
            <input className="input" value={v.driveLink} onChange={set('driveLink')} placeholder="https://drive.google.com/drive/folders/..." />
          </div>
          <div>
            <label className="label">ข้อความถึงลูกค้า / หมายเหตุ</label>
            <textarea className="input min-h-[90px]" value={v.note} onChange={set('note')} placeholder="ขอบคุณที่ไว้วางใจให้เราบันทึกวันสำคัญของคุณ…" />
          </div>

          <fieldset className="rounded-xl border border-line p-3">
            <legend className="px-1 text-xs font-medium text-muted">การเข้าถึงของลูกค้า</legend>
            <label className="flex items-start gap-3 py-1.5 text-sm">
              <input type="checkbox" id="pf-enabled" className="mt-0.5 h-4 w-4" style={{ accentColor: 'rgb(var(--c-accent))' }} checked={v.enabled !== false} onChange={tick('enabled')} />
              <span>เปิดให้ลูกค้าเข้าดูแกลลอรี่<small className="block text-xs text-muted">ปิดไว้ก่อนได้ เช่น ลูกค้ายังไม่ชำระเงิน</small></span>
            </label>
            <label className="flex items-start gap-3 py-1.5 text-sm">
              <input type="checkbox" id="pf-download" className="mt-0.5 h-4 w-4" style={{ accentColor: 'rgb(var(--c-accent))' }} checked={v.allowDownload !== false} onChange={tick('allowDownload')} />
              <span>อนุญาตให้ดาวน์โหลดรูป</span>
            </label>
            <div className="mt-2">
              <label htmlFor="pf-expires" className="label">วันหมดอายุ (เว้นว่าง = ไม่หมดอายุ)</label>
              <div className="flex gap-2">
                <input id="pf-expires" type="date" className="input" value={v.expiresAt || ''} onChange={set('expiresAt')} />
                {v.expiresAt && <button type="button" className="btn btn-ghost !px-3" onClick={() => setV((s) => ({ ...s, expiresAt: '' }))}>ล้าง</button>}
              </div>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              การปิด/หมดอายุ/ห้ามดาวน์โหลด ควบคุมที่หน้าเว็บนี้ ไม่ใช่การล็อกไฟล์ใน Google Drive ถ้าต้องการล็อกจริง ให้ปิดการแชร์โฟลเดอร์ใน Drive ด้วย
            </p>
          </fieldset>
        </div>

        {err && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{err}</p>}

        <div className="mt-5 flex gap-2">
          <button type="button" onClick={onClose} className="btn btn-ghost flex-1">ยกเลิก</button>
          <button type="submit" disabled={saving} className="btn btn-primary flex-1">
            {saving ? 'กำลังบันทึก…' : 'บันทึก'}
          </button>
        </div>
      </form>
    </div>
  )
}
