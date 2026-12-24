import { mediaUrl } from './drive'

// ดาวน์โหลดทำในแอป (fetch ไฟล์ต้นฉบับผ่าน Drive API) ไม่เด้งไปหน้า Google Drive และไม่มีการรวมเป็น ZIP

export const SHARE_BATCH = 10 // iPhone: บันทึกลงอัลบั้มผ่านหน้าต่างแชร์ ชุดละกี่รูป

export function saveBlob(blob, name, revokeMs = 30000) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), revokeMs)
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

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

export const chunk = (arr, n) => {
  const out = []
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n))
  return out
}

/**
 * Android / คอมพิวเตอร์: บันทึกทีละรูปลงเครื่องเลย (ไม่รวม ZIP)
 * โหลดล่วงหน้าทีละ 3 รูป ไม่เก็บทั้งอัลบั้มไว้ในหน่วยความจำ
 */
export async function saveEach(photos, { onProgress, signal } = {}) {
  const jobs = new Array(photos.length)
  const start = (i) => {
    if (i < photos.length && !jobs[i]) {
      jobs[i] = fetchPhotoBlob(photos[i], signal)
      jobs[i].catch(() => {})
    }
  }
  const used = new Set()
  for (let i = 0; i < photos.length; i++) {
    for (let k = i; k < i + 3; k++) start(k)
    const blob = await jobs[i]
    jobs[i] = null
    let n = photos[i].name
    while (used.has(n)) n = `${Math.random().toString(36).slice(2, 6)}_${photos[i].name}`
    used.add(n)
    saveBlob(blob, n, 8000)
    onProgress?.(i + 1, photos.length)
    await sleep(350) // เว้นจังหวะ ไม่ให้ Chrome ตัดการดาวน์โหลดหลายไฟล์
  }
}

/** iPhone/iPad: โหลดรูปชุดหนึ่งเป็น File รอไว้ เพื่อให้กดปุ่มแล้วเปิดหน้าต่างแชร์ → "บันทึกรูปภาพ" ลงอัลบั้ม */
export async function prepareFiles(photos, { signal } = {}) {
  const files = new Array(photos.length)
  await pool(photos, 3, async (p, i) => {
    const blob = await fetchPhotoBlob(p, signal)
    files[i] = new File([blob], p.name, { type: blob.type || 'image/jpeg' })
  })
  return files
}
