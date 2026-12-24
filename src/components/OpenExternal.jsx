import { useState } from 'react'
import { chromeUrl, defaultBrowserUrl, inAppName, isAndroid, isIOS } from '../lib/browser'
import { copyText } from '../lib/util'
import Icon from './Icon'

/** ปุ่มเด้งไปเปิดหน้านี้ใน Chrome / เบราว์เซอร์หลัก เมื่อเปิดอยู่ในเบราว์เซอร์ของแอป (LINE, Facebook, Instagram ...) */
export default function OpenExternal({ flash }) {
  const app = inAppName()
  const [tried, setTried] = useState(false)
  const ios = isIOS()
  const href = window.location.href.split('?openExternalBrowser')[0]

  const toChrome = () => {
    setTried(true)
    window.location.href = chromeUrl(href)
  }
  const toDefault = () => {
    window.location.href = app === 'LINE' ? defaultBrowserUrl(href) : href
  }
  const copy = async () => flash?.((await copyText(href)) ? 'คัดลอกลิงก์แล้ว นำไปวางใน Chrome ได้เลย' : 'คัดลอกไม่สำเร็จ')

  return (
    <div className="space-y-2">
      <button onClick={toChrome} className="btn btn-primary w-full !py-3">
        <Icon name="link" size={16} /> เปิดใน Chrome
      </button>
      {(ios || app === 'LINE') && (
        <button onClick={toDefault} className="btn btn-ghost w-full">
          {ios ? 'เปิดใน Safari' : 'เปิดในเบราว์เซอร์หลักของเครื่อง'}
        </button>
      )}
      <button onClick={copy} className="btn btn-ghost w-full">
        <Icon name="copy" size={16} /> คัดลอกลิงก์ไปวางเอง
      </button>
      {tried && (
        <p className="rounded-lg bg-bg px-3 py-2 text-[11px] leading-relaxed text-muted">
          ถ้าไม่เด้งไป แปลว่า{app || 'แอปนี้'}บล็อกการเปิดแอปอื่น หรือยังไม่ได้ติดตั้ง Chrome ให้แตะเมนู
          {isAndroid() ? ' ⋮ ' : ' ⋯ หรือไอคอนแชร์ '}มุมจอ แล้วเลือก “เปิดในเบราว์เซอร์” หรือใช้ปุ่มคัดลอกลิงก์
        </p>
      )}
    </div>
  )
}
