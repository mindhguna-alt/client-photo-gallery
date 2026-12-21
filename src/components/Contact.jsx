import { useState } from 'react'
import { CONFIG } from '../lib/config'
import Icon from './Icon'

const S = CONFIG.STUDIO
const links = () => [
  { key: 'phone', label: `โทร ${S.phone}`, icon: 'phone', href: `tel:${S.phone}` },
  { key: 'line', label: `LINE @${S.lineId}`, icon: 'chat', href: `https://line.me/ti/p/~${S.lineId}` },
  { key: 'facebook', label: 'Facebook', icon: 'facebook', href: S.facebook },
  { key: 'instagram', label: 'Instagram', icon: 'instagram', href: S.instagram },
]

export function Footer() {
  return (
    <footer className="mt-16 border-t border-line px-6 pb-28 pt-10 text-center">
      <p className="font-serif text-2xl font-semibold">{S.name}</p>
      <p className="mt-1 text-xs tracking-[0.2em] text-muted">{S.tagline}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        {links().map((l) => (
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
  const [open, setOpen] = useState(false)
  return (
    <div
      className={`fixed right-4 z-40 flex flex-col items-end gap-2 transition-all ${
        raised ? 'bottom-24' : 'bottom-4'
      }`}
      style={{ marginBottom: 'env(safe-area-inset-bottom)' }}
    >
      {open && (
        <div className="fade-up flex flex-col items-end gap-2">
          {links().map((l) => (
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
