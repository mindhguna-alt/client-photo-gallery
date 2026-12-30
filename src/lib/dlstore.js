// จำว่ารูปไหนบันทึกลงเครื่องแล้ว (แยกตามโปรเจกต์) ออกจากหน้า/แอป/รีเฟรชแล้วกลับมา ดาวน์โหลดต่อจากเดิมได้
const key = (pid) => `dl-done-v1-${pid}`

export function loadDone(pid) {
  try {
    return new Set(JSON.parse(localStorage.getItem(key(pid)) || '[]'))
  } catch {
    return new Set()
  }
}
export function markDone(pid, ids) {
  const s = loadDone(pid)
  ids.forEach((i) => s.add(i))
  try {
    localStorage.setItem(key(pid), JSON.stringify([...s]))
  } catch {}
}
export function clearDone(pid) {
  try {
    localStorage.removeItem(key(pid))
  } catch {}
}
