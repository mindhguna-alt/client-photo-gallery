export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const ta = document.createElement('textarea')
    ta.value = text
    ta.style.position = 'fixed'
    ta.style.opacity = '0'
    document.body.appendChild(ta)
    ta.select()
    let ok = false
    try { ok = document.execCommand('copy') } catch {}
    document.body.removeChild(ta)
    return ok
  }
}

export function formatThaiDate(str) {
  if (!str) return ''
  const d = new Date(`${str}T00:00:00`)
  if (isNaN(d)) return str
  return d.toLocaleDateString('th-TH', { year: 'numeric', month: 'long', day: 'numeric' })
}

export const todayStr = () => {
  const d = new Date()
  const p = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/** รูปที่อัปโหลดภายใน 30 นาทีล่าสุด */
export const isRecent = (iso) => iso && Date.now() - new Date(iso).getTime() < 30 * 60 * 1000

/** สถานะแกลลอรี่ฝั่งลูกค้า: open | closed (ช่างภาพปิด) | expired (เลยวันหมดอายุ) */
export function galleryStatus(p) {
  if (!p) return 'open'
  if (p.enabled === false) return 'closed'
  if (p.expiresAt && new Date(`${p.expiresAt}T23:59:59`) < new Date()) return 'expired'
  return 'open'
}
