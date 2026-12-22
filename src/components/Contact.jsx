import { useState } from 'react'
import { useStudio } from '../lib/StudioContext'
import Icon from './Icon'

// ช่องไหนเว้นว่างในหน้า Settings จะไม่แสดงปุ่ม
const links = (S) =>
  [
    S.phone && { key: 'phone', label: `โทร ${S.phone}`, icon: 'phone', href: `tel:${S.phone.replace(/[^\d+]/g, '')}` },
    S.lineId && { key: 'line', label: `LINE @${S.lineId}`, icon: 'chat', href: `https://line.me/ti/p/~${S.lineId}` },
    S.facebook && { key: 'facebook', label: 'Facebook', icon: 'facebook', href: S.facebook },
    S.instagram && { key: 'instagram', label: 'Instagram', icon: 'instagram', href: S.instagram },
  ].filter(Boolean)

export function Footer() {
  const { studio: S, ready } = useStudio()
  if (!ready) return null // รอข้อมูลสตูดิโอของเจ้าของงาน ไม่ให้เห็นค่าเริ่มต้นกระพริบ
  return (
    <footer className="mt-16 border-t border-line px-6 pb-28 pt-10 text-center">
      <p className="font-serif text-2xl font-semibold">{S.name}</p>
      {S.tagline && <p className="mt-1 text-xs tracking-[0.2em] text-muted">{S.tagline}</p>}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {links(S).map((l) => (
          <a
            key={l.key}
            href={l.href}
            target={l.key === 'phone' ? undefined : '_blank'}
            rel="noopener noreferrer"
            className="btn btn-ghost"
          >
            <Icon name={l.icon} size={16} />
            {l.label}
          </a>
        ))}
      </div>
      <p className="mt-8 text-[11px] text-muted">© {new Date().getFullYear()} {S.name}</p>
    </footer>
  )
}

/** ปุ่มลอยมุมขวาล่าง กดแล้วแสดงช่องทางติดต่อ */
export function ContactFab({ raised = false }) {
  const { studio: S, ready } = useStudio()
  const [open, setOpen] = useState(false)
  const list = links(S)
  if (!ready || !list.length) return null
  return (
    <div
      className={`fixed right-4 z-40 flex flex-col items-end gap-2 transition-all ${
        raised ? 'bottom-24' : 'bottom-4'
      }`}
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      {open && (
        <div className="fade-up flex flex-col items-end gap-2">
          {list.map((l) => (
            <a
              key={l.key}
              href={l.href}
              target={l.key === 'phone' ? undefined : '_blank'}
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-full border border-line bg-surface py-2 pl-4 pr-3 text-sm shadow-md"
            >
              {l.label}
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-accent-ink">
                <Icon name={l.icon} size={15} />
              </span>
            </a>
          ))}
        </div>
      )}
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex h-12 w-12 items-center justify-center rounded-full bg-accent text-accent-ink shadow-lg transition active:scale-95"
        aria-label="ติดต่อช่างภาพ"
      >
        <Icon name={open ? 'x' : 'chat'} size={22} />
      </button>
    </div>
  )
}
