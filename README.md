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
   ├─ pages/  Admin.jsx (ด่านล็อกอิน + จัดการ), Gallery.jsx
   └─ components/  ThemePicker, QRModal, Lightbox, Masonry, Contact, ProjectForm, Icon, Toast,
                DownloadSheet, FaceSearch, FaceIndexModal, Login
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

## 2) ตั้งค่า Firebase (ฐานข้อมูล + ล็อกอินช่างภาพ)

**ใครต้องล็อกอิน:** เฉพาะช่างภาพ/ทีม (หน้า `/` และ `/admin`) ส่วนลูกค้าที่สแกน QR หรือเปิดลิงก์ `/live`, `/gallery/...` **ไม่ต้องล็อกอิน**

1. https://console.firebase.google.com → Add project
2. **Build → Firestore Database → Create database** (Production mode)
3. **Project settings (ไอคอนเฟือง) → Your apps → Web (`</>`)** → Register app → คัดลอก `firebaseConfig` ไปวางใน `src/lib/firebaseConfig.js`
4. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable**
5. แท็บ **Users → Add user** สร้างบัญชีช่างภาพ (อีเมล + รหัสผ่าน) ตามจำนวนคนในทีม
6. แท็บ **Settings → User actions** ปิด **Enable create (sign-up)** เพื่อกันคนอื่นสมัครบัญชีเอง
7. ใส่อีเมลของทีมใน `src/lib/config.js` ที่ `ADMIN_EMAILS`
8. แท็บ **Firestore → Rules** วางกฎนี้ (แก้อีเมลให้ตรง) แล้วกด Publish:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {

    function isAdmin() {
      return request.auth != null
        && request.auth.token.email in ['you@example.com'];
    }

    // ลูกค้าอ่านได้ (ไม่ต้องล็อกอิน) ช่างภาพเท่านั้นที่เขียนได้
    match /projects/{pid} {
      allow read: if true;
      allow write: if isAdmin();
      match /faces/{fid} {
        allow read: if true;
        allow write: if isAdmin();
      }
    }
    match /settings/{sid} {
      allow read: if true;
      allow write: if isAdmin();
    }

    // สถิติ: ลูกค้าเพิ่มตัวนับได้ทีละน้อยเท่านั้น ช่างภาพเท่านั้นที่อ่าน/ลบได้
    match /stats/{pid} {
      function okStats(d, p) {
        return d.keys().hasOnly(['views','visitors','downloads','downloadedPhotos','faceSearches','lastViewAt'])
          && d.get('views', 0) - p.get('views', 0) <= 1
          && d.get('visitors', 0) - p.get('visitors', 0) <= 1
          && d.get('downloads', 0) - p.get('downloads', 0) <= 1
          && d.get('downloadedPhotos', 0) - p.get('downloadedPhotos', 0) <= 1000
          && d.get('faceSearches', 0) - p.get('faceSearches', 0) <= 1;
      }
      allow read, delete: if isAdmin();
      allow create: if isAdmin() || okStats(request.resource.data, {});
      allow update: if isAdmin() || okStats(request.resource.data, resource.data);
    }
  }
}
```

เมื่อใช้กฎนี้ คนที่เปิด DevTools หรือรู้ URL `/admin` จะเข้าหน้าล็อกอิน และแก้/ลบโปรเจกต์ไม่ได้ถ้าไม่มีบัญชีช่างภาพ (ลูกค้าอาจกดเพิ่มตัวเลขสถิติได้ทีละน้อยเท่านั้น)

## 2.1) ปิดแกลลอรี่ / วันหมดอายุ / ห้ามดาวน์โหลด

ตั้งต่อโปรเจกต์ในฟอร์มสร้าง/แก้ไข หรือกดปุ่ม **ปิดแกลลอรี่** ที่การ์ดโปรเจกต์ ลูกค้าที่เปิดลิงก์จะเห็นหน้า “ปิดอยู่ชั่วคราว” หรือ “หมดอายุแล้ว” พร้อมช่องทางติดต่อสตูดิโอ ช่างภาพที่ล็อกอินอยู่กด “ดูแบบช่างภาพ” เพื่อตรวจสอบได้

⚠️ นี่คือการควบคุมที่หน้าเว็บ ไม่ใช่การล็อกไฟล์ใน Google Drive คนที่มีลิงก์โฟลเดอร์ Drive โดยตรงยังเปิดได้ ถ้าต้องการล็อกจริงให้ปิดการแชร์โฟลเดอร์ใน Drive ด้วย

เว็บทั้งหมดใส่ `noindex` และ `robots.txt` กัน Google เก็บลิงก์แล้ว (ลิงก์ที่คนอื่นเอาไปโพสต์สาธารณะอาจยังถูกพบได้)

## 2.2) สถิติ

การ์ดโปรเจกต์ใน Admin แสดง จำนวนครั้งที่เปิดดู (นับ 1 ครั้งต่อเซสชัน) / จำนวนเครื่องที่เคยเข้า / จำนวนครั้งและจำนวนรูปที่ดาวน์โหลด / จำนวนครั้งที่ค้นหาใบหน้า ไม่นับตอนช่างภาพที่ล็อกอินเปิดดูเอง ตัวเลขเป็นค่าประมาณ (ลูกค้าที่บล็อกสคริปต์หรือใช้โหมดส่วนตัวอาจไม่ถูกนับ)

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
- **ปุ่มในแอป:** หน้าล็อกอินมีปุ่ม **ติดตั้งเป็นแอปบนมือถือ** Android/Chrome กดแล้วเด้งหน้าต่างติดตั้งทันที ส่วน iPhone จะแสดงขั้นตอน (iOS ไม่อนุญาตให้เว็บสั่งติดตั้งเอง) ปุ่มจะหายไปเมื่อเปิดจากแอปที่ติดตั้งแล้ว
- ต้องเปิดผ่าน HTTPS (Vercel มีให้) และไม่ใช่เบราว์เซอร์ในแอป LINE/Facebook ถึงจะติดตั้งได้ แอปที่ติดตั้งจะเปิดที่หน้าแรก `/` (หน้าล็อกอินของช่างภาพ)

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

**ความยินยอม:** ก่อนค้นหา ลูกค้าต้องติ๊กยอมรับข้อความ PDPA (จำไว้ในเครื่อง กด “ถอนความยินยอม” ได้) ฝั่ง Admin ต้องติ๊กยืนยันว่าแจ้งแขกแล้วก่อนสร้างดัชนี และมีปุ่ม **ลบดัชนีใบหน้า** ของโปรเจกต์ (ข้อมูลที่ลูกค้าแคชไว้ในเครื่องตัวเองจะไม่ถูกลบจากระยะไกล)

**ความเป็นส่วนตัว:** รูปเซลฟี่ของลูกค้าประมวลผลในเครื่องและไม่ถูกอัปโหลด ดัชนีเก็บเฉพาะตัวเลข 128 ค่าต่อใบหน้า (ไม่มีรูป) แต่ข้อมูลใบหน้าถือเป็นข้อมูลส่วนบุคคลที่อ่อนไหว ควรแจ้งลูกค้า/แขกในงานและขอความยินยอม (PDPA) และลบโปรเจกต์เมื่อหมดความจำเป็น (การลบโปรเจกต์จะลบดัชนีใบหน้าด้วย)

**ข้อจำกัด:** AI อาจพลาดได้ (ใบหน้าเล็ก/เอียงมาก/หันข้าง/แว่นดำ/หน้ากาก) และโหลดโมเดลครั้งแรกประมาณ 12 MB แนะนำให้ลูกค้าใช้ Wi-Fi ความเร็วสแกนบนมือถือประมาณ 0.3-2 วินาทีต่อรูป

## ข้อควรรู้

- ช่างภาพล็อกอินด้วยอีเมล/รหัสผ่าน (Firebase Auth) ลูกค้าไม่ต้องล็อกอิน ถ้าเปลี่ยนทีมงาน ให้แก้ทั้ง `ADMIN_EMAILS` ใน config.js และรายชื่อในกฎ Firestore
- Google Drive API Key ฟรี มีโควตาต่อวัน ตั้ง Restrict ที่ข้อ 1 เพื่อกันคนอื่นนำคีย์ไปใช้
- ดาวน์โหลดหลายร้อยรูปพร้อมกันบนมือถืออาจกินหน่วยความจำ แนะนำโหลดทีละหมวด หรือใช้โหมด “บันทึกลงอัลบั้ม”
- บน Android การติดตั้ง PWA จะเปิดที่หน้าแรก (`/` = Admin) ส่วน iPhone จะเปิดหน้าที่กด Add to Home Screen
