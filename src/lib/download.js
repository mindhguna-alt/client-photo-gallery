import JSZip from 'jszip'
import { mediaUrl } from './drive'

// ดาวน์โหลดทั้งหมดทำในแอป (fetch ไฟล์ต้นฉบับผ่าน Drive API) ไม่เด้งไปหน้า Google Drive

const PART_MAX_BYTES = 150 * 1024 * 1024 // แบ่งไฟล์ ZIP ไม่ให้ใหญ่เกินไป (กันมือถือค้าง)
const PART_MAX_FILES = 80
const SHARE_BATCH = 15

export function saveBlob(blob, name) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 30000)
}

export const safeName = (s) => (s || 'photos').replace(/[^\p{L}\p{N}_-]+/gu, '_').slice(0, 60)

export function canShareFiles() {
  try {
    return (
      typeof navigator.share === 'function' &&
      typeof navigator.canShare === 'function' &&
      navigator.canShare({ files: [new File(['x'], 'x.jpg', { type: 'image/jpeg' })] })
    )
  } catch {
    return false
  }
}

export async function fetchPhotoBlob(photo, signal) {
  let lastErr
  for (let i = 0; i < 2; i++) {
    try {
      const res = await fetch(mediaUrl(photo.id), { signal })
      if (res.ok) return await res.blob()
      lastErr = new Error(
        res.status === 403 || res.status === 429
          ? 'Google Drive ปฏิเสธคำขอ (เกินโควตา หรือ API Key/การแชร์ไม่ถูกต้อง)'
          : `ดาวน์โหลด ${photo.name} ไม่สำเร็จ (${res.status})`,
      )
    } catch (e) {
      if (e.name === 'AbortError') throw e
      lastErr = new Error('เชื่อมต่อไม่ได้ ตรวจสอบอินเทอร์เน็ตแล้วลองใหม่')
    }
    await new Promise((r) => setTimeout(r, 600))
  }
  throw lastErr
}

export async function downloadOne(photo) {
  saveBlob(await fetchPhotoBlob(photo), photo.name)
}

export async function shareOne(photo) {
  const blob = await fetchPhotoBlob(photo)
  const file = new File([blob], photo.name, { type: blob.type || 'image/jpeg' })
  await navigator.share({ files: [file] })
}

async function pool(items, limit, fn) {
  let i = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++
      await fn(items[idx], idx)
    }
  })
  await Promise.all(workers)
}

export function splitParts(photos) {
  const parts = []
  let cur = []
  let bytes = 0
  for (const p of photos) {
    const s = p.size || 6 * 1024 * 1024
    if (cur.length && (bytes + s > PART_MAX_BYTES || cur.length >= PART_MAX_FILES)) {
      parts.push(cur)
      cur = []
      bytes = 0
    }
    cur.push(p)
    bytes += s
  }
  if (cur.length) parts.push(cur)
  return parts
}

/** รวมไฟล์ต้นฉบับเป็น ZIP (แบ่งเป็นหลายชุดถ้ารูปเยอะ) แล้วสั่งบันทึกลงเครื่อง */
export async function downloadZip(photos, { name = 'photos', onProgress, signal } = {}) {
  const parts = splitParts(photos)
  let done = 0
  for (let pi = 0; pi < parts.length; pi++) {
    const zip = new JSZip()
    const used = new Set()
    await pool(parts[pi], 3, async (p) => {
      const blob = await fetchPhotoBlob(p, signal)
      let n = p.name
      while (used.has(n)) n = `${Math.random().toString(36).slice(2, 6)}_${p.name}`
      used.add(n)
      zip.file(n, blob)
      onProgress?.(++done, photos.length, pi + 1, parts.length)
    })
    const blob = await zip.generateAsync({ type: 'blob', compression: 'STORE' })
    saveBlob(blob, parts.length > 1 ? `${safeName(name)}_${pi + 1}of${parts.length}.zip` : `${safeName(name)}.zip`)
    if (pi < parts.length - 1) await new Promise((r) => setTimeout(r, 800))
  }
}

/** โหลดรูปเป็น File รอไว้ในหน่วยความจำ เพื่อให้กดปุ่ม "บันทึกลงอัลบั้ม" (Share) ทีละชุด */
export async function prepareShareBatches(photos, { onProgress, signal } = {}) {
  const files = new Array(photos.length)
  let done = 0
  await pool(photos, 3, async (p, i) => {
    const blob = await fetchPhotoBlob(p, signal)
    files[i] = new File([blob], p.name, { type: blob.type || 'image/jpeg' })
    onProgress?.(++done, photos.length)
  })
  const batches = []
  for (let i = 0; i < files.length; i += SHARE_BATCH) batches.push(files.slice(i, i + SHARE_BATCH))
  return batches
}
