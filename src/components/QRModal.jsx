import { useRef, useState } from 'react'
import { QRCodeCanvas } from 'qrcode.react'
import { copyText } from '../lib/util'
import Icon from './Icon'

// สี QR คงที่ (ดำ/ขาว) เพื่อให้สแกนติดง่ายที่สุด ไม่เปลี่ยนตามธีม
export default function QRModal({ title, subtitle, url, filename = 'qr-code', onClose }) {
  const bigRef = useRef(null)
  const [copied, setCopied] = useState(false)

  const download = () => {
    const canvas = bigRef.current?.querySelector('canvas')
    if (!canvas) return
    const a = document.createElement('a')
    a.href = canvas.toDataURL('image/png')
    a.download = `${filename}.png`
    a.click()
  }

  const copy = async () => {
    if (await copyText(url)) {
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    }
  }

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 p-4 sm:items-center" onClick={onClose}>
      <div className="card fade-up w-full max-w-sm p-6 text-center" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-start justify-between gap-3 text-left">
          <div>
            <h3 className="font-serif text-xl font-semibold leading-tight">{title}</h3>
            {subtitle && <p className="mt-0.5 text-xs text-muted">{subtitle}</p>}
          </div>
          <button onClick={onClose} className="rounded-full p-1 text-muted hover:text-ink" aria-label="ปิด">
            <Icon name="x" />
          </button>
        </div>

        <div className="mx-auto my-4 w-56 rounded-2xl border border-line bg-white p-3">
          <QRCodeCanvas value={url} size={512} marginSize={1} level="H" fgColor="#1f1b16" bgColor="#ffffff" style={{ width: '100%', height: 'auto' }} />
        </div>
        <div ref={bigRef} className="hidden">
          <QRCodeCanvas value={url} size={1400} marginSize={4} level="H" fgColor="#1f1b16" bgColor="#ffffff" />
        </div>

        <p className="mb-4 break-all rounded-lg bg-bg px-3 py-2 text-xs text-muted">{url}</p>

        <div className="flex gap-2">
          <button onClick={copy} className="btn btn-ghost flex-1">
            <Icon name={copied ? 'check' : 'copy'} size={16} />
            {copied ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์'}
          </button>
          <button onClick={download} className="btn btn-primary flex-1">
            <Icon name="download" size={16} />
            ดาวน์โหลด PNG
          </button>
        </div>
      </div>
    </div>
  )
}
