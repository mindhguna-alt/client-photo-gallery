import { CONFIG } from './config'

const API = 'https://www.googleapis.com/drive/v3/files'

/** ดึง folderId จากลิงก์ Google Drive หลายรูปแบบ */
export function extractFolderId(input = '') {
  const s = input.trim()
  const m =
    s.match(/\/folders\/([a-zA-Z0-9_-]+)/) ||
    s.match(/[?&]id=([a-zA-Z0-9_-]+)/) ||
    s.match(/^([a-zA-Z0-9_-]{15,})$/)
  return m ? m[1] : null
}

async function listFiles(params) {
  let files = []
  let pageToken = ''
  do {
    const url = new URL(API)
    Object.entries({
      key: CONFIG.GOOGLE_API_KEY,
      pageSize: 1000,
      fields: 'nextPageToken, files(id,name,mimeType,createdTime,size,imageMediaMetadata(width,height),thumbnailLink)',
      ...params,
      ...(pageToken ? { pageToken } : {}),
    }).forEach(([k, v]) => url.searchParams.set(k, v))
    const res = await fetch(url)
    if (!res.ok) {
      const err = await res.json().catch(() => ({}))
      throw new Error(err?.error?.message || `Google Drive error ${res.status}`)
    }
    const json = await res.json()
    files = files.concat(json.files || [])
    pageToken = json.nextPageToken || ''
  } while (pageToken)
  return files
}

export const thumbUrl = (id, w = 600) => `https://drive.google.com/thumbnail?id=${id}&sz=w${w}`
export const largeUrl = (id) => `https://drive.google.com/thumbnail?id=${id}&sz=w2000`

/**
 * ลำดับที่ลองโหลดรูปแสดงผล (ใช้ใน <img> ที่ล้มแล้วลองตัวถัดไป):
 * 1) thumbnailLink จาก Drive API (CDN ตรง ไม่ redirect ไม่ต้องใช้คุกกี้ เหมาะกับ Safari/iPhone)
 * 2) drive.google.com/thumbnail  3) ไฟล์ต้นฉบับผ่าน API (หนักสุด ใช้เป็นทางสุดท้าย)
 */
export function thumbSources(photo, w = 600) {
  const out = []
  if (photo?.thumb) out.push(photo.thumb.replace(/=[swh]\d+[^/=]*$/, '') + `=s${w}`)
  out.push(`https://drive.google.com/thumbnail?id=${photo.id}&sz=w${w}`)
  out.push(`${API}/${photo.id}?alt=media&key=${CONFIG.GOOGLE_API_KEY}`)
  return out
}
export const downloadUrl = (id) => `https://drive.google.com/uc?export=download&id=${id}`
// ไฟล์ต้นฉบับความละเอียดเต็มผ่าน Drive API (รองรับ CORS สำหรับไฟล์ที่แชร์แบบ Anyone with the link)
export const mediaUrl = (id) => `${API}/${id}?alt=media&key=${CONFIG.GOOGLE_API_KEY}`

/**
 * ดึงรูปย่อเป็น Blob (ใช้ให้ AI อ่านใบหน้า) ลองหลายทางตามลำดับ
 * 1) thumbnailLink จาก Drive API  2) drive.google.com/thumbnail  3) ไฟล์ต้นฉบับ (หนักสุด)
 */
export async function fetchThumbBlob(photo, size = 800, signal) {
  const urls = []
  if (photo.thumb) urls.push(photo.thumb.replace(/=s\d+.*$/, `=s${size}`))
  urls.push(`https://drive.google.com/thumbnail?id=${photo.id}&sz=w${size}`)
  urls.push(mediaUrl(photo.id))
  let last
  for (const u of urls) {
    try {
      const res = await fetch(u, { signal })
      if (res.ok) {
        const blob = await res.blob()
        if (blob.type.startsWith('image/')) return blob
      }
    } catch (e) {
      if (e.name === 'AbortError') throw e
      last = e
    }
  }
  throw last || new Error('โหลดรูปไม่สำเร็จ')
}

async function imagesIn(folderId) {
  const files = await listFiles({
    q: `'${folderId}' in parents and mimeType contains 'image/' and trashed = false`,
    orderBy: 'createdTime desc', // รูปใหม่ล่าสุดอยู่บนสุดเสมอ
  })
  return files.map((f) => ({
    id: f.id,
    name: f.name,
    createdTime: f.createdTime,
    size: Number(f.size) || 0,
    thumb: f.thumbnailLink || '',
    w:Number(f.imageMediaMetadata?.width) || 3,
    h: Number(f.imageMediaMetadata?.height) || 2,
  }))
}

/**
 * คืนค่า { tabs: [{ id, name, photos }] }
 * แท็บ "ทั้งหมด" รวมรูปทุกโฟลเดอร์ เรียงใหม่→เก่า และแท็บย่อยตามชื่อ Subfolder
 */
export async function loadGallery(rootFolderId) {
  const subfolders = await listFiles({
    q: `'${rootFolderId}' in parents and mimeType = 'application/vnd.google-apps.folder' and trashed = false`,
    orderBy: 'name',
  })
  const [rootPhotos, ...subPhotos] = await Promise.all([
    imagesIn(rootFolderId),
    ...subfolders.map((f) => imagesIn(f.id)),
  ])
  const tabs = subfolders.map((f, i) => ({ id: f.id, name: f.name, photos: subPhotos[i] }))
  const all = [...rootPhotos, ...subPhotos.flat()].sort(
    (a, b) => new Date(b.createdTime) - new Date(a.createdTime),
  )
  const result = [{ id: 'all', name: 'ทั้งหมด', photos: all }]
  if (rootPhotos.length && tabs.length) result.push({ id: 'root', name: 'อื่นๆ', photos: rootPhotos })
  return { tabs: result.concat(tabs.filter((t) => t.photos.length)) }
}
