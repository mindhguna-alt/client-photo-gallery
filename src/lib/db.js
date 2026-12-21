import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, onSnapshot,
  orderBy, query, serverTimestamp, updateDoc, writeBatch, setDoc, deleteField, increment,
} from 'firebase/firestore'
import { db } from './firebaseConfig'

const PROJECTS = 'projects'
const SETTINGS = 'settings'

export function subscribeProjects(cb, onError) {
  const q = query(collection(db, PROJECTS), orderBy('createdAt', 'desc'))
  return onSnapshot(
    q,
    (snap) => cb(snap.docs.map((d) => ({ id: d.id, ...d.data() }))),
    onError,
  )
}

export async function createProject(data) {
  return addDoc(collection(db, PROJECTS), {
    ...data,
    isLive: false,
    createdAt: serverTimestamp(),
  })
}

export async function updateProject(id, data) {
  return updateDoc(doc(db, PROJECTS, id), data)
}

export async function deleteProject(id) {
  const faces = await getDocs(collection(db, PROJECTS, id, 'faces')).catch(() => null)
  if (faces) await Promise.all(faces.docs.map((d) => deleteDoc(d.ref)))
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

/** ตั้งงานเป็น Live Event — เปิดได้ทีละ 1 งาน (ปิดงานอื่นทั้งหมดในแบตช์เดียว) */
export async function setLiveProject(id) {
  const snap = await getDocs(collection(db, PROJECTS))
  const batch = writeBatch(db)
  snap.docs.forEach((d) => {
    batch.update(d.ref, { isLive: d.id === id })
  })
  batch.set(doc(db, SETTINGS, 'live'), { projectId: id || null }, { merge: true })
  await batch.commit()
}

export async function clearLiveProject() {
  const snap = await getDocs(collection(db, PROJECTS))
  const batch = writeBatch(db)
  snap.docs.forEach((d) => batch.update(d.ref, { isLive: false }))
  batch.set(doc(db, SETTINGS, 'live'), { projectId: null }, { merge: true })
  await batch.commit()
}

export async function getLiveProject() {
  const live = await getDoc(doc(db, SETTINGS, 'live'))
  const id = live.exists() ? live.data().projectId : null
  return id ? getProject(id) : null
}

/** บันทึกธีมสีที่ช่างภาพเลือก (ใช้เป็นค่าเริ่มต้นของลูกค้า) */
export async function saveGlobalTheme(theme) {
  return setDoc(doc(db, SETTINGS, 'theme'), theme, { merge: true })
}
export async function loadGlobalTheme() {
  const s = await getDoc(doc(db, SETTINGS, 'theme'))
  return s.exists() ? s.data() : null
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

export function subscribeStats(cb, onError) {
  return onSnapshot(
    collection(db, 'stats'),
    (snap) => {
      const m = {}
      snap.docs.forEach((d) => (m[d.id] = d.data()))
      cb(m)
    },
    onError,
  )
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

/* ---------- ข้อมูลสตูดิโอ (settings/studio) แก้ได้จากหน้า /settings ---------- */
export async function loadStudio() {
  const s = await getDoc(doc(db, SETTINGS, 'studio'))
  if (!s.exists()) return null
  const { updatedAt, ...rest } = s.data()
  return rest
}
export async function saveStudio(data) {
  return setDoc(doc(db, SETTINGS, 'studio'), { ...data, updatedAt: serverTimestamp() })
}
export async function resetStudio() {
  return deleteDoc(doc(db, SETTINGS, 'studio'))
}
