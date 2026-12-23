import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot,
  limit, query, serverTimestamp, updateDoc, where, writeBatch, setDoc, deleteField, increment,
} from 'firebase/firestore'
import { db } from './firebaseConfig'

const PROJECTS = 'projects'
const STUDIOS = 'studios'

const ms = (t) => (t && typeof t.toMillis === 'function' ? t.toMillis() : Infinity) // รอเซิร์ฟเวอร์ใส่เวลา = ใหม่สุด

/** โปรเจกต์ของช่างภาพคนนั้นเท่านั้น (เรียงฝั่งเครื่อง จึงไม่ต้องสร้าง index ใน Firestore) */
export function subscribeProjects(uid, cb, onError) {
  const q = query(collection(db, PROJECTS), where('ownerUid', '==', uid))
  return onSnapshot(
    q,
    (snap) =>
      cb(
        snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((x, y) => ms(y.createdAt) - ms(x.createdAt)),
      ),
    onError,
  )
}

export async function createProject(data, uid) {
  if (!uid) throw new Error('กรุณาเข้าสู่ระบบก่อน')
  return addDoc(collection(db, PROJECTS), {
    ...data,
    ownerUid: uid,
    studioId: uid,
    isLive: false,
    createdAt: serverTimestamp(),
  })
}

export async function updateProject(id, data) {
  return updateDoc(doc(db, PROJECTS, id), data)
}

export async function deleteProject(id) {
  // ลบข้อมูลลูกก่อน เพราะกฎ Firestore ตรวจเจ้าของจากเอกสารโปรเจกต์
  const faces = await getDocs(collection(db, PROJECTS, id, 'faces')).catch(() => null)
  if (faces) await Promise.all(faces.docs.map((d) => deleteDoc(d.ref)))
  await deleteDoc(statsRef(id)).catch(() => {})
  return deleteDoc(doc(db, PROJECTS, id))
}

/* ---------- ดัชนีใบหน้า (projects/{id}/faces/cNNN) ----------
   เก็บเป็น JSON string ต่อก้อน เพราะ Firestore ไม่รองรับ array ซ้อน array
   รูปแบบ: { photoId: [ [128 ints], ... ] }  รูปที่ไม่มีใบหน้าเก็บเป็น [] เพื่อไม่ต้องสแกนซ้ำ */
export async function loadFaceIndex(projectId) {
  const snap = await getDocs(collection(db, PROJECTS, projectId, 'faces'))
  const idx = {}
  snap.docs.forEach((d) => {
    const s = d.data().data
    if (s) Object.assign(idx, JSON.parse(s))
  })
  return idx
}

export async function saveFaceIndex(projectId, idx) {
  const chunks = []
  let cur = {}
  let faces = 0
  for (const [id, f] of Object.entries(idx)) {
    cur[id] = f
    faces += Math.max(1, f.length)
    if (faces >= 250) {
      chunks.push(cur)
      cur = {}
      faces = 0
    }
  }
  if (Object.keys(cur).length) chunks.push(cur)

  const col = collection(db, PROJECTS, projectId, 'faces')
  const old = await getDocs(col)
  const keep = new Set(chunks.map((_, i) => `c${String(i).padStart(3, '0')}`))
  const batch = writeBatch(db)
  chunks.forEach((c, i) => {
    batch.set(doc(col, `c${String(i).padStart(3, '0')}`), { data: JSON.stringify(c), n: Object.keys(c).length })
  })
  old.docs.forEach((d) => {
    if (!keep.has(d.id)) batch.delete(d.ref)
  })
  batch.update(doc(db, PROJECTS, projectId), {
    faceIndexedCount: Object.keys(idx).length,
    faceIndexedAt: serverTimestamp(),
  })
  await batch.commit()
}

export async function getProject(id) {
  const snap = await getDoc(doc(db, PROJECTS, id))
  return snap.exists() ? { id: snap.id, ...snap.data() } : null
}

/** ตั้งงานเป็น Live Event ของช่างภาพคนนี้ — เปิดได้ทีละ 1 งานต่อคน (ไม่แตะงานของทีมอื่น) */
export async function setLiveProject(id, uid) {
  const snap = await getDocs(query(collection(db, PROJECTS), where('ownerUid', '==', uid)))
  const batch = writeBatch(db)
  snap.docs.forEach((d) => {
    const want = d.id === id
    if (!!d.data().isLive !== want) batch.update(d.ref, { isLive: want })
  })
  await batch.commit()
  // จำงาน Live ล่าสุดไว้ ปิด Live แล้วลิงก์/QR เดิมยังเปิดงานนี้ได้
  if (id) await setDoc(doc(db, STUDIOS, uid), { lastLiveId: id }, { merge: true })
}

export async function clearLiveProject(uid) {
  return setLiveProject(null, uid)
}

/** งาน Live ปัจจุบันของช่างภาพ uid (ใช้ที่หน้า /live/:uid) */
export async function getLiveProject(uid) {
  if (!uid) return null
  const snap = await getDocs(
    query(collection(db, PROJECTS), where('ownerUid', '==', uid), where('isLive', '==', true), limit(1)),
  )
  const d = snap.docs[0]
  if (d) return { id: d.id, ...d.data() }
  // ไม่มีงาน Live ตอนนี้ → ใช้งาน Live ล่าสุดของทีมนี้แทน แขกที่สแกนไว้จะยังดูรูปได้
  const last = (await loadStudio(uid).catch(() => null))?.lastLiveId
  const p = last ? await getProject(last) : null
  return p && p.ownerUid === uid ? { ...p, liveEnded: true } : null
}

/** ลบดัชนีใบหน้าของโปรเจกต์ทั้งหมด */
export async function deleteFaceIndex(projectId) {
  const snap = await getDocs(collection(db, PROJECTS, projectId, 'faces'))
  const batch = writeBatch(db)
  snap.docs.forEach((d) => batch.delete(d.ref))
  batch.update(doc(db, PROJECTS, projectId), { faceIndexedCount: 0, faceIndexedAt: deleteField() })
  await batch.commit()
}

/* ---------- สถิติ (stats/{projectId}) ----------
   ลูกค้าเขียนได้เฉพาะเพิ่มตัวนับทีละน้อย (จำกัดในกฎ Firestore) ช่างภาพเท่านั้นที่อ่านได้ */
const statsRef = (id) => doc(db, 'stats', id)

/** ฟังสถิติเฉพาะโปรเจกต์ที่ส่งมา (ของเจ้าของเท่านั้น) กฎ Firestore ก็ตรวจเจ้าของซ้ำอีกชั้น */
export function subscribeStats(projectIds, cb) {
  const m = {}
  const offs = projectIds.map((id) =>
    onSnapshot(
      statsRef(id),
      (s) => {
        if (s.exists()) m[id] = s.data()
        else delete m[id]
        cb({ ...m })
      },
      () => {},
    ),
  )
  if (!projectIds.length) cb({})
  return () => offs.forEach((o) => o())
}

/** นับการเปิดดู: 1 ครั้งต่อเซสชัน และนับ "เครื่องที่เคยเข้า" แยกอีกค่า */
export async function trackView(projectId) {
  try {
    const sk = `pg-view-${projectId}`
    if (sessionStorage.getItem(sk)) return
    sessionStorage.setItem(sk, '1')
    const vk = `pg-visitor-${projectId}`
    const isNew = !localStorage.getItem(vk)
    if (isNew) localStorage.setItem(vk, '1')
    await setDoc(
      statsRef(projectId),
      { views: increment(1), ...(isNew ? { visitors: increment(1) } : {}), lastViewAt: serverTimestamp() },
      { merge: true },
    )
  } catch {}
}

export async function trackDownload(projectId, photos, actions = 1) {
  try {
    await setDoc(
      statsRef(projectId),
      {
        ...(actions ? { downloads: increment(actions) } : {}),
        downloadedPhotos: increment(Math.min(photos, 1000)),
      },
      { merge: true },
    )
  } catch {}
}

export async function trackFaceSearch(projectId) {
  try {
    await setDoc(statsRef(projectId), { faceSearches: increment(1) }, { merge: true })
  } catch {}
}

/* ---------- ข้อมูลสตูดิโอรายทีม (studios/{uid}) ----------
   อ่านได้ทุกคน (หน้าลูกค้าดึงชื่อร้าน/ช่องทางติดต่อ/ธีมของเจ้าของงาน) เขียนได้เฉพาะเจ้าของ
   ห้ามใส่ข้อมูลส่วนตัว เช่น อีเมล ในเอกสารนี้ */
export const STUDIO_DEFAULTS = { name: 'สตูดิโอของฉัน', tagline: '', phone: '', lineId: '', facebook: '', instagram: '' }

const clean = (d) => {
  const { updatedAt, createdAt, ...rest } = d
  return rest
}

export async function loadStudio(uid) {
  if (!uid) return null
  const s = await getDoc(doc(db, STUDIOS, uid))
  return s.exists() ? clean(s.data()) : null
}

let pendingName = null
/** ใช้ตอนสมัครสมาชิก เพื่อให้ ensureStudio ใช้ชื่อที่กรอกไว้ */
export const setPendingStudioName = (n) => { pendingName = (n || '').trim() || null }

const inflight = new Map()
/** สร้าง studios/{uid} ถ้ายังไม่มี (สมัครครั้งแรก หรือบัญชีเก่าที่ยังไม่มีเอกสาร) คืนค่าข้อมูลสตูดิโอ */
export function ensureStudio(uid) {
  if (inflight.has(uid)) return inflight.get(uid)
  const p = (async () => {
    const ref = doc(db, STUDIOS, uid)
    const s = await getDoc(ref)
    if (s.exists()) return clean(s.data())
    const data = { ...STUDIO_DEFAULTS, ...(pendingName ? { name: pendingName } : {}) }
    pendingName = null
    await setDoc(ref, { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() })
    return data
  })().finally(() => inflight.delete(uid))
  inflight.set(uid, p)
  return p
}

export async function saveStudio(uid, data) {
  return setDoc(doc(db, STUDIOS, uid), { ...data, updatedAt: serverTimestamp() }, { merge: true })
}

/** ธีมสีเริ่มต้นสำหรับลูกค้าของทีมนี้ */
export async function saveStudioTheme(uid, theme) {
  return setDoc(doc(db, STUDIOS, uid), { theme, updatedAt: serverTimestamp() }, { merge: true })
}
