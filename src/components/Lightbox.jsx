import { useCallback, useEffect, useRef, useState } from 'react'
import { thumbSources } from '../lib/drive'
import BackClose from './BackClose'
import Icon from './Icon'
import Thumb from './Thumb'

export default function Lightbox({ photos, index, onClose, onChange, onDownload, onShare }) {
  const touch = useRef(null)
  const [loaded, setLoaded] = useState(false)
  const photo = photos[index]

  const go = useCallback(
    (d) => onChange((index + d + photos.length) % photos.length),
    [index, photos.length, onChange],
  )

  useEffect(() => setLoaded(false), [index])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
      if (e.key === 'ArrowLeft') go(-1)
      if (e.key === 'ArrowRight') go(1)
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [go, onClose])

  // โหลดรูปก่อนหน้า/ถัดไปรอไว้
  useEffect(() => {
    ;[index - 1, index + 1].forEach((i) => {
      const p = photos[(i + photos.length) % photos.length]
      if (p) new Image().src = thumbSources(p, 2000)[0]
    })
  }, [index, photos])

  if (!photo) return null

  return (
    <div
      className="fixed inset-0 z-[60] flex flex-col bg-black/95 text-white"
      onTouchStart={(e) => (touch.current = e.touches[0].clientX)}
      onTouchEnd={(e) => {
        if (touch.current == null) return
        const dx = e.changedTouches[0].clientX - touch.current
        touch.current = null
        if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1)
      }}
    >
      <BackClose onClose={onClose} />
      <div className="flex items-center justify-between px-4 py-3" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
        <span className="text-sm text-white/70">
          {index + 1} / {photos.length}
        </span>
        <div className="flex items-center gap-2">
          {onShare && (
            <button onClick={() => onShare(photo)} className="flex h-10 items-center gap-2 rounded-full bg-white/10 px-4 text-sm hover:bg-white/20">
              <Icon name="image" size={16} />
              <span className="hidden sm:inline">บันทึกลงอัลบั้ม</span>
              <span className="sm:hidden">บันทึก</span>
            </button>
          )}
          {onDownload && (
            <button onClick={() => onDownload(photo)} className="flex h-10 items-center gap-2 rounded-full bg-white/10 px-4 text-sm hover:bg-white/20">
              <Icon name="download" size={16} />
              ดาวน์โหลดต้นฉบับ
            </button>
          )}
          <button onClick={onClose} className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 hover:bg-white/20" aria-label="ปิด">
            <Icon name="x" />
          </button>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center px-2 pb-4" onClick={onClose}>
        <Thumb
          photo={photo}
          w={400}
          alt=""
          className="absolute max-h-full max-w-full object-contain blur-sm"
          aria-hidden="true"
        />
        <Thumb
          key={photo.id}
          photo={photo}
          w={2000}
          alt={photo.name}
          onLoad={() => setLoaded(true)}
          onClick={(e) => e.stopPropagation()}
          className={`relative max-h-full max-w-full select-none object-contain transition-opacity duration-300 ${
            loaded ? 'opacity-100' : 'opacity-0'
          }`}
          draggable={false}
        />
        <button
          onClick={(e) => { e.stopPropagation(); go(-1) }}
          className="absolute left-3 hidden h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:flex"
          aria-label="รูปก่อนหน้า"
        >
          <Icon name="left" size={22} />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); go(1) }}
          className="absolute right-3 hidden h-11 w-11 items-center justify-center rounded-full bg-white/10 hover:bg-white/20 sm:flex"
          aria-label="รูปถัดไป"
        >
          <Icon name="right" size={22} />
        </button>
      </div>
      <p className="truncate px-4 pb-4 text-center text-xs text-white/50" style={{ paddingBottom: 'max(1rem, env(safe-area-inset-bottom))' }}>
        {photo.name}
      </p>
    </div>
  )
}
