# Client Photo Gallery & Live Event QR

เว็บแอปแกลลอรี่สำหรับส่งรูปให้ลูกค้า + QR Code หน้างาน (React + Vite + Tailwind + Firebase Firestore + Google Drive API) ติดตั้งลงมือถือได้แบบ PWA

## โครงสร้างไฟล์

```
client-photo-gallery/
├─ index.html
├─ package.json / vite.config.js / tailwind.config.js / postcss.config.js
├─ vercel.json                 ← rewrite ให้ /live, /gallery/xxx ใช้งานได้
├─ public/
│  ├─ models/                  ← โมเดล AI ใบหน้า (~12 MB)
│  ├─ manifest.json            ← PWA
│  ├─ sw.js                    ← Service Worker
│  └─ icon*.png / icon.svg
└─ src/
   ├─ main.jsx, App.jsx, index.css
   ├─ lib/
   │  ├─ config.js             ← ★ ข้อมูลสตูดิโอ + Google API Key
   │  ├─ firebaseConfig.js     ← ★ คีย์ Firebase
   │  ├─ theme.js, ThemeContext.jsx   ← ระบบเปลี่ยนสีแกลลอรี่
   │  ├─ db.js                 ← Firestore (โปรเจกต์, Live Event, ธีม)
   │  ├─ drive.js              ← Google Drive API (orderBy=createdTime desc)
   │  ├─ faces.js              ← AI ค้นหาใบหน้า (face-api, ทำงานในเบราว์เซอร์)
   │  └─ download.js, util.js   ← ดาวน์โหลดในแอป (ZIP / บันทึกลงอัลบั้ม)
   ├─ pages/  Admin.jsx, Gallery.jsx
   └─ components/  ThemePicker, QRModal, Lightbox, Masonry, Contact, ProjectForm, Icon, Toast,
                DownloadSheet, FaceSearch, FaceIndexModal
```

เส้นทาง: `/` และ `/admin` = หน้าจัดการ · `/gallery/PROJECT_ID` = แกลลอรี่ลูกค้า · `/live` = QR กลางหน้างาน

## เริ่มใช้งาน

```bash
npm install
npm run dev        # ทดลองในเครื่อง
npm run build      # สร้างไฟล์สำหรับ deploy
```

## 1) ตั้งค่า Google Drive API Key

1. เข้า https://console.cloud.google.com → สร้างโปรเจกต์ใหม่
2. **APIs & Services → Library** → ค้นหา **Google Drive API** → Enable
3. **APIs & Services → Credentials → Create credentials → API key**
4. (แนะนำ) กด Restrict key → *Websites* → ใส่โดเมนของคุณ (เช่น `https://yourapp.vercel.app/*` และ `http://localhost:5173/*`) และจำกัดเฉพาะ Google Drive API
5. วางคีย์ใน `src/lib/config.js` ที่ `GOOGLE_API_KEY`
6. โฟลเดอร์รูปใน Drive ต้องแชร์เป็น **Anyone with the link → Viewer** (โฟลเดอร์ย่อยจะสืบทอดสิทธิ์อัตโนมัติ)

> โฟลเดอร์ย่อยใน Drive จะกลายเป็นแท็บอัตโนมัติ และรูปเรียง "ใหม่ → เก่า" ตามเวลาอัปโหลด

## 2) ตั้งค่า Firebase Firestore

1. https://console.firebase.google.com → Add project
2. **Build → Firestore Database → Create database** (เลือก Production mode แล้วค่อยตั้ง Rules ด้านล่าง)
3. **Project settings (ไอคอนเฟือง) → Your apps → Web (`</>`)** → Register app → คัดลอกค่า `firebaseConfig` ไปวางใน `src/lib/firebaseConfig.js`
4. แท็บ **Firestore → Rules** วางกฎนี้แล้วกด Publish (เปิดอ่าน/เขียนสำหรับใช้งานส่วนตัว):

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /{document=**} {
      allow read, write: if true;
    }
  }
}
```

⚠️ เพราะไม่มีระบบล็อกอิน **ใครรู้ URL `/admin` ก็แก้ไขข้อมูลได้** — ไม่ควรประกาศ URL นี้ ถ้าต้องการปลอดภัยขึ้น เปลี่ยนกฎเป็น `allow read: if true; allow write: if false;` ได้ แต่จะสร้างโปรเจกต์ผ่านหน้า Admin ไม่ได้ (ต้องเพิ่มระบบล็อกอินภายหลัง)

## 3) Deploy ขึ้น Vercel (ฟรี)

1. อัปโหลดโปรเจกต์ขึ้น GitHub
2. https://vercel.com → Add New Project → เลือก repo (Vercel ตรวจเจอ Vite เอง)
3. กด Deploy → ได้โดเมน `xxx.vercel.app` (ผูกโดเมนของตัวเองได้ภายหลัง)

## 4) วิธีใช้งานหน้างาน

1. เปิด `/admin` → สร้างโปรเจกต์ → วางลิงก์โฟลเดอร์ Drive
2. กด **QR หน้างานหลัก** → ดาวน์โหลด PNG ไปพิมพ์ป้ายตั้งโต๊ะ **ครั้งเดียวใช้ได้ตลอด**
3. วันงานจริง เปิดสวิตช์ **Live** ที่โปรเจกต์ของงานนั้น (เปิดได้ทีละ 1 งาน) แขกสแกน QR จะเห็นรูปของงานนี้ทันที
4. อัปโหลดรูปใหม่เข้าโฟลเดอร์ Drive → ลูกค้ากด **รีเฟรชรูปภาพใหม่** รูปใหม่จะอยู่บนสุด (รูปที่อัปโหลดใน 30 นาทีล่าสุดมีป้าย “ใหม่”)
5. หลังงาน ส่งลิงก์ `/gallery/…` หรือ QR เฉพาะงานให้ลูกค้า

## 5) เปลี่ยนสีแกลลอรี่

- กดไอคอนจานสี (มุมขวาบน) เลือกธีมสำเร็จรูป 6 แบบ หรือเลือกสีเน้นเอง
- ฝั่งลูกค้า: สีที่เลือกจะจำไว้ในเครื่องของลูกค้าเอง
- ฝั่ง Admin: กด **ตั้งเป็นธีมเริ่มต้นของลูกค้า** เพื่อให้ทุกคนที่ยังไม่เคยเลือกสีเอง เห็นธีมนี้
- เพิ่ม/แก้ธีมได้ในไฟล์ `src/lib/theme.js` (อาร์เรย์ `THEMES`) และตั้งธีมเริ่มต้นที่ `DEFAULT_THEME` ใน `config.js`
- สี QR Code คงที่ดำ/ขาวเพื่อให้สแกนติดง่าย

## 6) ติดตั้งลงมือถือ (PWA)

- **iPhone (Safari):** ปุ่มแชร์ → *Add to Home Screen*
- **Android (Chrome):** เมนู ⋮ → *Install app / Add to Home screen*

## 7) ดาวน์โหลดรูป (ไม่เด้งไป Google Drive)

- ปุ่มลอย **ดาวน์โหลด** กลางล่างของหน้าแกลลอรี่ กดแล้วเลือกได้ว่าจะโหลด: รูปที่เลือก / รูปของฉัน (จากการค้นหาใบหน้า) / ทั้งหมวด / ทั้งงาน
- แอปดึงไฟล์ต้นฉบับผ่าน Drive API แล้วบันทึกลงเครื่องเอง ไม่เปิดหน้า Drive
- **ไฟล์ ZIP:** รูปเยอะจะแบ่งเป็นหลายไฟล์ (ชุดละไม่เกิน ~150 MB / 80 รูป) กันมือถือค้าง
- **บันทึกลงอัลบั้ม:** (แสดงเมื่ออุปกรณ์รองรับ เช่น iPhone/Android) เตรียมรูปแล้วกดทีละชุด เลือก “บันทึกรูปภาพ” รูปเข้าอัลบั้มตรงๆ
- ในหน้าดูรูปเต็มจอมีปุ่มดาวน์โหลดต้นฉบับ และปุ่มบันทึกลงอัลบั้มต่อรูป
- ถ้าโหลดไม่ได้ ให้ตรวจ: โฟลเดอร์แชร์เป็น Anyone with the link, API Key ถูกต้อง และไม่ได้ Restrict จนใช้กับโดเมนนี้ไม่ได้

## 8) ค้นหาใบหน้าของตัวเองด้วย AI

ปุ่ม **ค้นหารูปของฉันด้วย AI** (ใต้ชื่องาน) ลูกค้าถ่ายเซลฟี่หรือเลือกรูปหน้าตัวเอง 1-3 รูป ระบบจะสร้างแท็บ **รูปของฉัน** ขึ้นมา

**วิธีทำงาน:** ใช้ face-api (TensorFlow.js) ทำงานในเบราว์เซอร์ล้วน ไม่มีเซิร์ฟเวอร์ ไม่เสียค่าใช้จ่าย

1. **ช่างภาพสร้างดัชนีล่วงหน้า (แนะนำ):** หน้า Admin → โปรเจกต์ → ปุ่ม **ดัชนีใบหน้า** → เริ่มสร้าง (ทำบนคอมพิวเตอร์ เปิดหน้าค้างไว้) ระบบอ่านใบหน้าทุกรูป บันทึกเป็นตัวเลขลง Firestore (`projects/{id}/faces`) ลูกค้าจะค้นหาได้ทันที
2. **รูปที่เพิ่มหลังสร้างดัชนี:** ลูกค้าจะสแกนเฉพาะรูปใหม่บนเครื่องตัวเองอัตโนมัติ (แคชไว้ใน IndexedDB) หรือช่างภาพกด “เริ่มสร้าง / อัปเดต” ซ้ำเพื่อเพิ่มรูปใหม่เข้าดัชนี
3. ลูกค้าปรับ **ความแม่นยำ** ได้ (เข้มงวด / ปกติ / กว้าง) ถ้าไม่เจอรูปตัวเองให้ลอง “กว้าง” หรือเพิ่มรูปอ้างอิงหลายมุม

**ความเป็นส่วนตัว:** รูปเซลฟี่ของลูกค้าประมวลผลในเครื่องและไม่ถูกอัปโหลด ดัชนีเก็บเฉพาะตัวเลข 128 ค่าต่อใบหน้า (ไม่มีรูป) แต่ข้อมูลใบหน้าถือเป็นข้อมูลส่วนบุคคลที่อ่อนไหว ควรแจ้งลูกค้า/แขกในงานและขอความยินยอม (PDPA) และลบโปรเจกต์เมื่อหมดความจำเป็น (การลบโปรเจกต์จะลบดัชนีใบหน้าด้วย)

**ข้อจำกัด:** AI อาจพลาดได้ (ใบหน้าเล็ก/เอียงมาก/หันข้าง/แว่นดำ/หน้ากาก) และโหลดโมเดลครั้งแรกประมาณ 12 MB แนะนำให้ลูกค้าใช้ Wi-Fi ความเร็วสแกนบนมือถือประมาณ 0.3-2 วินาทีต่อรูป

## ข้อควรรู้

- ไม่มีระบบล็อกอินทุกหน้า ใครรู้ URL `/admin` ก็เข้าจัดการได้ จึงไม่ควรเผยแพร่ลิงก์นี้
- Google Drive API Key ฟรี มีโควตาต่อวัน ตั้ง Restrict ที่ข้อ 1 เพื่อกันคนอื่นนำคีย์ไปใช้
- ดาวน์โหลดหลายร้อยรูปพร้อมกันบนมือถืออาจกินหน่วยความจำ แนะนำโหลดทีละหมวด หรือใช้โหมด “บันทึกลงอัลบั้ม”
- บน Android การติดตั้ง PWA จะเปิดที่หน้าแรก (`/` = Admin) ส่วน iPhone จะเปิดหน้าที่กด Add to Home Screen
