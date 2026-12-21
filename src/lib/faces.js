// ค้นหาใบหน้าด้วย AI ที่ทำงานในเบราว์เซอร์ทั้งหมด (face-api / TensorFlow.js)
// รูปเซลฟี่ของลูกค้าไม่ถูกอัปโหลดไปไหน ดัชนีใบหน้าเก็บเป็นตัวเลข 128 ค่าต่อใบหน้า ไม่มีรูปภาพ
import { fetchThumbBlob } from './drive'

const MODEL_URL = '/models'
let apiPromise = null
let modelsReady = false

/** โหลดไลบรารี + โมเดล (โหลดครั้งแรกประมาณ 12 MB แล้วเบราว์เซอร์จะแคชไว้) */
export async function loadModels() {
  if (!apiPromise) apiPromise = import('@vladmandic/face-api')
  const faceapi = await apiPromise
  if (!modelsReady) {
    const ok = await faceapi.tf.setBackend('webgl').catch(() => false)
    if (!ok) await faceapi.tf.setBackend('cpu')
    await faceapi.tf.ready()
    await Promise.all([
      faceapi.nets.ssdMobilenetv1.loadFromUri(MODEL_URL),
      faceapi.nets.faceLandmark68Net.loadFromUri(MODEL_URL),
      faceapi.nets.faceRecognitionNet.loadFromUri(MODEL_URL),
    ])
    modelsReady = true
  }
  return faceapi
}

export async function blobToCanvas(blob, max = 800) {
  const bmp = await createImageBitmap(blob)
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(bmp.width * s))
  c.height = Math.max(1, Math.round(bmp.height * s))
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height)
  bmp.close?.()
  return c
}

/** คืนค่าใบหน้าทั้งหมดในภาพ: [{ area, desc: Float32Array(128) }] */
export async function detectFaces(canvas) {
  const faceapi = await loadModels()
  const res = await faceapi
    .detectAllFaces(canvas, new faceapi.SsdMobilenetv1Options({ minConfidence: 0.5 }))
    .withFaceLandmarks()
    .withFaceDescriptors()
  return res.map((r) => ({ area: r.detection.box.width * r.detection.box.height, desc: r.descriptor }))
}

// เก็บเป็นจำนวนเต็ม (x1000) ให้ไฟล์เล็กลง
export const quantize = (desc) => Array.from(desc, (v) => Math.round(v * 1000))

/** ระยะห่างระหว่างใบหน้าอ้างอิง (Float32Array) กับใบหน้าในดัชนี (int[]) ยิ่งน้อยยิ่งเหมือน */
export function distance(ref, q) {
  let s = 0
  for (let i = 0; i < 128; i++) {
    const d = ref[i] - q[i] / 1000
    s += d * d
  }
  return Math.sqrt(s)
}

/** คะแนนของรูปหนึ่ง = ระยะที่ใกล้ที่สุดระหว่างใบหน้าอ้างอิงทุกใบ กับใบหน้าทุกใบในรูป */
export function bestScore(refs, faces) {
  let best = Infinity
  for (const f of faces) for (const r of refs) best = Math.min(best, distance(r, f))
  return best
}

/** สแกนรูปจาก Drive 1 รูป → รายการใบหน้า (quantized) */
export async function scanPhoto(photo, { size = 800, signal } = {}) {
  const blob = await fetchThumbBlob(photo, size, signal)
  const canvas = await blobToCanvas(blob, size)
  const faces = await detectFaces(canvas)
  return faces.map((f) => quantize(f.desc))
}

/** อ่านใบหน้าจากรูปเซลฟี่ (ไฟล์จากผู้ใช้) → ใบหน้าที่ใหญ่ที่สุด หรือ null */
export async function descriptorFromFile(file) {
  const canvas = await blobToCanvas(file, 800)
  const faces = await detectFaces(canvas)
  if (!faces.length) return { desc: null, count: 0 }
  faces.sort((a, b) => b.area - a.area)
  return { desc: faces[0].desc, count: faces.length }
}

/* ---------- แคชในเครื่อง (IndexedDB) สำหรับรูปที่สแกนบนมือถือลูกค้า ---------- */
const DB = 'face-cache-v1'
const STORE = 'faces'
const openDb = () =>
  new Promise((resolve, reject) => {
    const r = indexedDB.open(DB, 1)
    r.onupgradeneeded = () => r.result.createObjectStore(STORE)
    r.onsuccess = () => resolve(r.result)
    r.onerror = () => reject(r.error)
  })

export async function cacheGetAll() {
  try {
    const db = await openDb()
    return await new Promise((resolve) => {
      const out = {}
      const req = db.transaction(STORE).objectStore(STORE).openCursor()
      req.onsuccess = () => {
        const c = req.result
        if (c) {
          out[c.key] = c.value
          c.continue()
        } else resolve(out)
      }
      req.onerror = () => resolve({})
    })
  } catch {
    return {}
  }
}

export async function cachePut(id, faces) {
  try {
    const db = await openDb()
    db.transaction(STORE, 'readwrite').objectStore(STORE).put(faces, id)
  } catch {}
}
