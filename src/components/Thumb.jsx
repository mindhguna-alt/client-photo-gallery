import { useEffect, useState } from 'react'
import { thumbSources } from '../lib/drive'

/** รูปจาก Drive ที่ถ้าโหลดไม่ขึ้นจะลองทางสำรองให้เอง (แก้เคสรูปพรีวิวไม่ขึ้นบน iPhone/เบราว์เซอร์ในแอป) */
export default function Thumb({ photo, w = 600, ...props }) {
  const [i, setI] = useState(0)
  const srcs = thumbSources(photo, w)
  useEffect(() => setI(0), [photo.id, photo.thumb, w])
  return (
    <img
      {...props}
      src={srcs[Math.min(i, srcs.length - 1)]}
      referrerPolicy="no-referrer"
      onError={() => setI((n) => (n < srcs.length - 1 ? n + 1 : n))}
    />
  )
}
