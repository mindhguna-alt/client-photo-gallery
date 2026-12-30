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

/** ค่าปรับความทนทาน (แก้ได้ตอนทดสอบ) */
export const dlConfig = {
  stallMs: 25000, // ไม่มีข้อมูลเข้ามานานเกินนี้ = ถือว่าค้าง ตัดแล้วลองใหม่
  retries: 5,
  backoffMs: [1500, 4000, 9000, 15000, 20000],
}

const wait = (ms, signal) =>
  new Promise((res, rej) => {
    const t = setTimeout(res, ms)
    signal?.addEventListener('abort', () => { clearTimeout(t); rej(new DOMException('Aborted', 'AbortError')) }, { once: true })
  })

/**
 * โหลดไฟล์ต้นฉบับ ทนต่อเน็ตหลุด/ช้า/ค้าง:
 *  - จับเวลา "ค้าง" (ไม่มีข้อมูลเข้า) แล้วตัดและลองใหม่เอง
 *  - ลองซ้ำหลายรอบพร้อมรอเพิ่มขึ้นเรื่อย ๆ (Drive ตอบ 429/5xx ชั่วคราวได้บ่อยตอนโหลดหลายรูป)
 */
export async function fetchPhotoBlob(photo, signal) {
  let lastErr
  for (let i = 0; i < dlConfig.retries; i++) {
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    const ac = new AbortController()
    const onAbort = () => ac.abort()
    signal?.addEventListener('abort', onAbort, { once: true })
    let timer
    const arm = () => {
      clearTimeout(timer)
      timer = setTimeout(() => ac.abort(), dlConfig.stallMs)
    }
    try {
      arm()
      const res = await fetch(mediaUrl(photo.id), { signal: ac.signal })
      if (res.ok) {
        if (!res.body?.getReader) return await res.blob()
        const reader = res.body.getReader()
        const chunks = []
        for (;;) {
          arm()
          const { done, value } = await reader.read()
          if (done) break
          chunks.push(value)
        }
        return new Blob(chunks, { type: res.headers.get('content-type') || 'image/jpeg' })
      }
      if (res.status === 404) throw Object.assign(new Error(`ไม่พบไฟล์ ${photo.name} ใน Drive`), { fatal: true })
      lastErr = new Error(
        res.status === 403 || res.status === 429
          ? 'Google Drive จำกัดคำขอชั่วคราว (หรือ API Key/การแชร์ไม่ถูกต้อง)'
          : `ดาวน์โหลด ${photo.name} ไม่สำเร็จ (${res.status})`,
      )
    } catch (e) {
      if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
      if (e.fatal) throw e
      lastErr = new Error('เน็ตช้าหรือหลุดระหว่างโหลด')
    } finally {
      clearTimeout(timer)
      signal?.removeEventListener('abort', onAbort)
    }
    await wait(dlConfig.backoffMs[Math.min(i, dlConfig.backoffMs.length - 1)], signal)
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
 * - โหลดล่วงหน้าทีละ 3 รูป ไม่เก็บทั้งอัลบั้มไว้ในหน่วยความจำ
 * - รูปไหนพลาด (ลองซ้ำแล้ว) ข้ามไปทำรูปต่อไป ไม่หยุดทั้งหมด แล้วคืนรายการที่พลาดให้ลองใหม่ได้
 * - onSaved(photo) เรียกทุกครั้งที่สั่งบันทึกสำเร็จ (ใช้จำความคืบหน้าไว้ ต่อได้ถ้าออกไปแล้วกลับมา)
 */
export async function saveEach(photos, { onProgress, onSaved, signal } = {}) {
  const jobs = new Array(photos.length)
  const start = (i) => {
    if (i < photos.length && !jobs[i]) {
      jobs[i] = fetchPhotoBlob(photos[i], signal).then(
        (blob) => ({ blob }),
        (err) => ({ err }),
      )
    }
  }
  const used = new Set()
  const failed = []
  let ok = 0
  for (let i = 0; i < photos.length; i++) {
    for (let k = i; k < i + 3; k++) start(k)
    const r = await jobs[i]
    jobs[i] = null
    if (signal?.aborted) throw new DOMException('Aborted', 'AbortError')
    if (r.err) {
      failed.push(photos[i])
    } else {
      let n = photos[i].name
      while (used.has(n)) n = `${Math.random().toString(36).slice(2, 6)}_${photos[i].name}`
      used.add(n)
      saveBlob(r.blob, n, 8000)
      ok++
      onSaved?.(photos[i])
      await sleep(350) // เว้นจังหวะ ไม่ให้ Chrome ตัดการดาวน์โหลดหลายไฟล์
    }
    onProgress?.(i + 1, photos.length)
  }
  return { ok, failed }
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
