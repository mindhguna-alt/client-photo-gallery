import { useState } from 'react'
import { THEMES, rgbToHex } from '../lib/theme'
import { useTheme } from '../lib/ThemeContext'
import Icon from './Icon'

const toCss = (rgb) => `rgb(${rgb.replaceAll(' ', ',')})`

/** ปุ่มเปลี่ยนสีแกลลอรี่ — ใช้ได้ทั้งฝั่งลูกค้าและ Admin */
export default function ThemePicker({ onSaveGlobal, className = '' }) {
  const [open, setOpen] = useState(false)
  const { theme, choosePreset, chooseAccent } = useTheme()

  return (
    <div className={`relative ${className}`}>
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-10 w-10 items-center justify-center rounded-full border border-line bg-surface/90 text-ink shadow-sm backdrop-blur transition hover:border-accent"
        aria-label="เปลี่ยนสีธีม"
      >
        <Icon name="palette" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="card fade-up absolute right-0 top-12 z-50 w-72 p-4 shadow-xl">
            <p className="mb-3 text-xs font-medium text-muted">ธีมสี</p>
            <div className="grid grid-cols-3 gap-2">
              {THEMES.map((t) => {
                const active = theme.id === t.id
                return (
                  <button
                    key={t.id}
                    onClick={() => choosePreset(t.id)}
                    className={`rounded-xl border p-2 text-center transition ${
                      active ? 'border-accent' : 'border-line hover:border-accent/60'
                    }`}
                  >
                    <span
                      className="relative mx-auto mb-1 block h-9 w-9 overflow-hidden rounded-full border border-black/10"
                      style={{ background: toCss(t.bg) }}
                    >
                      <span
                        className="absolute bottom-0 right-0 h-5 w-5 rounded-tl-full"
                        style={{ background: toCss(t.accent) }}
                      />
                    </span>
                    <span className="block text-[11px] leading-tight text-ink">{t.name}</span>
                  </button>
                )
              })}
            </div>

            <label className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-line px-3 py-2">
              <span className="text-xs text-muted">สีเน้นเอง (ปุ่ม/ไอคอน)</span>
              <input
                type="color"
                value={theme.customHex || rgbToHex(theme.accent)}
                onChange={(e) => chooseAccent(e.target.value)}
                className="h-8 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
              />
            </label>

            {onSaveGlobal && (
              <button
                onClick={() => {
                  onSaveGlobal()
                  setOpen(false)
                }}
                className="btn btn-primary mt-3 w-full"
              >
                <Icon name="check" size={16} />
                ตั้งเป็นธีมเริ่มต้นของลูกค้า
              </button>
            )}
          </div>
        </>
      )}
    </div>
  )
}
