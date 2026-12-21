import { CONFIG } from './config'

// ค่าสีเป็น "R G B" เพื่อใช้กับ Tailwind alpha
export const THEMES = [
  { id: 'champagne', name: 'แชมเปญโกลด์', bg: '250 247 242', surface: '255 255 255', ink: '38 34 30',  muted: '120 112 102', line: '231 224 213', accent: '201 169 110', accentInk: '255 255 255' },
  { id: 'blush',     name: 'โรสบลัช',     bg: '253 246 246', surface: '255 255 255', ink: '58 36 40',  muted: '137 105 110', line: '240 221 223', accent: '199 125 138', accentInk: '255 255 255' },
  { id: 'sage',      name: 'เซจกรีน',     bg: '246 248 244', surface: '255 255 255', ink: '34 44 36',  muted: '104 120 106', line: '221 229 218', accent: '125 150 120', accentInk: '255 255 255' },
  { id: 'sky',       name: 'สกายบลู',     bg: '244 248 252', surface: '255 255 255', ink: '30 40 56',  muted: '100 116 139', line: '219 228 240', accent: '104 148 196', accentInk: '255 255 255' },
  { id: 'lavender',  name: 'ลาเวนเดอร์',  bg: '248 246 252', surface: '255 255 255', ink: '44 36 62',  muted: '117 106 140', line: '229 224 240', accent: '150 125 196', accentInk: '255 255 255' },
  { id: 'noir',      name: 'นัวร์ (ดำ)',   bg: '20 20 22',    surface: '30 30 33',    ink: '244 240 232', muted: '160 154 144', line: '52 52 56',  accent: '212 178 112', accentInk: '20 20 22' },
]

const KEY = 'gallery-theme-v1'

const hexToRgb = (hex) => {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}
export const rgbToHex = (rgb) =>
  '#' + rgb.split(' ').map((v) => Number(v).toString(16).padStart(2, '0')).join('')

/** ความสว่างของสี เพื่อเลือกตัวอักษรบนปุ่ม accent ให้อ่านออก */
function inkFor(rgb) {
  const [r, g, b] = rgb.split(' ').map(Number)
  return (r * 299 + g * 587 + b * 114) / 1000 > 160 ? '38 34 30' : '255 255 255'
}

export function applyTheme(t) {
  const r = document.documentElement.style
  r.setProperty('--c-bg', t.bg)
  r.setProperty('--c-surface', t.surface)
  r.setProperty('--c-ink', t.ink)
  r.setProperty('--c-muted', t.muted)
  r.setProperty('--c-line', t.line)
  r.setProperty('--c-accent', t.accent)
  r.setProperty('--c-accent-ink', t.accentInk)
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', `rgb(${t.bg.replaceAll(' ', ',')})`)
}

export function customAccentTheme(base, hex) {
  const accent = hexToRgb(hex)
  return { ...base, id: 'custom', baseId: base.baseId || base.id, name: 'กำหนดเอง', accent, accentInk: inkFor(accent), customHex: hex }
}

export function getSavedTheme() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    if (saved?.id === 'custom') {
      const base = THEMES.find((t) => t.id === saved.base) || THEMES[0]
      return customAccentTheme(base, saved.hex)
    }
    if (saved?.id) return THEMES.find((t) => t.id === saved.id) || THEMES[0]
  } catch {}
  return THEMES.find((t) => t.id === CONFIG.DEFAULT_THEME) || THEMES[0]
}

export function saveTheme(t, baseId) {
  try {
    localStorage.setItem(
      KEY,
      JSON.stringify(t.id === 'custom' ? { id: 'custom', base: baseId, hex: t.customHex } : { id: t.id }),
    )
  } catch {}
}
