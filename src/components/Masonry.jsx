import { useEffect, useMemo, useState } from 'react'

const calc = () => (window.innerWidth >= 1024 ? 4 : window.innerWidth >= 640 ? 3 : 2)

function useColumns() {
  const [n, setN] = useState(calc)
  useEffect(() => {
    const f = () => setN(calc())
    window.addEventListener('resize', f)
    return () => window.removeEventListener('resize', f)
  }, [])
  return n
}

/**
 * Masonry แบบกระจายรูปลงคอลัมน์ที่สั้นที่สุด
 * จึงได้ลำดับ "ใหม่→เก่า" อ่านจากซ้ายไปขวา บนลงล่าง รูปใหม่สุดอยู่มุมซ้ายบนเสมอ
 */
export default function Masonry({ photos, renderItem }) {
  const n = useColumns()
  const cols = useMemo(() => {
    const c = Array.from({ length: n }, () => ({ h: 0, items: [] }))
    photos.forEach((p, i) => {
      const target = c.reduce((a, b) => (b.h < a.h - 0.001 ? b : a))
      target.items.push({ p, i })
      target.h += p.h / p.w
    })
    return c
  }, [photos, n])

  return (
    <div className="flex gap-2 sm:gap-3">
      {cols.map((col, ci) => (
        <div key={ci} className="flex min-w-0 flex-1 flex-col gap-2 sm:gap-3">
          {col.items.map(({ p, i }) => renderItem(p, i))}
        </div>
      ))}
    </div>
  )
}
