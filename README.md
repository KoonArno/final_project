# 🎓 Face Attendance System

ระบบเช็คชื่อเข้าเรียนด้วยใบหน้า (Face Recognition Attendance System) ที่ใช้ AI ในการตรวจสอบตัวตนผ่านการจดจำใบหน้า พร้อมระบบ Geofencing เพื่อยืนยันว่าอยู่ในสถานที่ที่กำหนด

## 📐 สถาปัตยกรรมระบบ (Architecture)

```
┌──────────────────────────────────────────────────────────────────────────┐
│                         Docker Compose Network                          │
│                                                                         │
│  ┌─────────────┐    ┌──────────────┐    ┌────────────┐    ┌──────────┐  │
│  │  PostgreSQL  │◄───│   API (Node)  │◄───│  Web Admin  │    │    AI    │  │
│  │   :5432      │    │   :8000       │───►│  (React)    │    │ (FastAPI)│  │
│  │              │    │   Express     │    │   :3000     │    │  :5001   │  │
│  │              │    │   Prisma ORM  │───►│   MUI       │    │ DeepFace │  │
│  └─────────────┘    └──────┬───────┘    └────────────┘    └────┬─────┘  │
│                            │                                    │        │
│                            └────────────────────────────────────┘        │
└──────────────────────────────────────────────────────────────────────────┘
                            ▲
                            │  HTTP (REST API)
                    ┌───────┴────────┐
                    │  Mobile App    │
                    │  (Flutter)     │
                    │  Camera + GPS  │
                    └────────────────┘
```

## 📂 โครงสร้างโปรเจค

| โฟลเดอร์  | เทคโนโลยี                                           | คำอธิบาย                    |
| --------- | --------------------------------------------------- | --------------------------- |
| `ai/`     | Python, FastAPI, DeepFace (Facenet512 + RetinaFace) | AI Service สำหรับจดจำใบหน้า |
| `api/`    | Node.js, Express, Prisma ORM                        | REST API หลักของระบบ        |
| `web/`    | React (CRA), Material UI, React Router              | หน้า Admin Dashboard        |
| `mobile/` | Flutter (Dart), Camera, Geolocator, ML Kit          | แอปมือถือสำหรับเช็คชื่อ     |

## ✨ ฟีเจอร์หลัก

- **🔐 ระบบ Authentication** — JWT Token สำหรับ Admin และ User
- **👤 จัดการผู้ใช้ (Users)** — CRUD, Import จาก CSV/XLSX
- **📚 จัดการรายวิชา (Subjects)** — สร้างวิชา, ลงทะเบียนนักศึกษา
- **🗓 จัดการตารางสอน (Class Schedules)** — ตั้งค่าวัน-เวลาเรียน
- **📍 Geofencing** — กำหนดพื้นที่ที่อนุญาตให้เช็คชื่อ
- **🧠 ตรวจจับใบหน้า (Face Recognition)** — ลงทะเบียนและยืนยันตัวตนด้วย DeepFace
- **📊 รายงานการเข้าเรียน** — ดูรายงานรายวัน แยกตามสถานะ Present/Late/Not Checked In
- **🔎 Liveness Detection** — ตรวจสอบว่าเป็นใบหน้าจริง (ผ่าน Google ML Kit)

---

## 🔧 สิ่งที่ต้องติดตั้งก่อน (Prerequisites)

### สำหรับรันผ่าน Docker (แนะนำ ✅)

- [Docker Desktop](https://www.docker.com/products/docker-desktop/) (v20+)
- [Docker Compose](https://docs.docker.com/compose/) (มากับ Docker Desktop อยู่แล้ว)

### สำหรับรันแบบ Local (Development)

- **Node.js** v18+ — สำหรับ `api/` และ `web/`
- **Python** 3.10+ — สำหรับ `ai/`
- **PostgreSQL** 15+ — ฐานข้อมูล
- **Flutter SDK** 3.9+ — สำหรับ `mobile/`
- **Android Studio / Xcode** — สำหรับรัน Emulator หรือ Physical Device

---

## 🚀 วิธีรัน (Run Instructions)

---

### วิธีที่ 1: รันทั้งระบบด้วย Docker Compose (แนะนำ)

> **เหมาะสำหรับ**: ทดสอบระบบทั้งหมดพร้อมกัน (ยกเว้น Mobile App)

```bash
# 1. Clone โปรเจค
git clone <repository-url>
cd face-attendance-system

# 2. รันทุก Service ด้วยคำสั่งเดียว
docker compose up --build
```

Docker Compose จะสร้างและรัน **4 services** ดังนี้:

| Service | Container Name | Port   | คำอธิบาย                                     |
| ------- | -------------- | ------ | -------------------------------------------- |
| `db`    | `postgres_db`  | `5432` | PostgreSQL Database                          |
| `ai`    | `ai_service`   | `5001` | AI Face Recognition Service                  |
| `api`   | `api_service`  | `8000` | REST API (จะรัน `prisma db push` ก่อน start) |
| `web`   | `web_service`  | `3000` | React Admin Dashboard                        |

**เปิดใช้งาน:**

- Admin Dashboard: [http://localhost:3000](http://localhost:3000)
- API: [http://localhost:8000](http://localhost:8000)
- AI Service: [http://localhost:5001](http://localhost:5001)

```bash
# หยุดระบบ
docker compose down

# หยุดและลบ Volume (ลบข้อมูล DB ด้วย)
docker compose down -v
```

---

### วิธีที่ 2: รันแต่ละส่วนแยกกัน (Local Development)

---

#### 📦 1. Database (PostgreSQL)

```bash
# --- ตัวเลือก A: ใช้ Docker สำหรับ DB อย่างเดียว ---
docker run -d \
  --name postgres_db \
  -e POSTGRES_USER=admin \
  -e POSTGRES_PASSWORD=password123 \
  -e POSTGRES_DB=attendance_db \
  -p 5432:5432 \
  postgres:15-alpine

# --- ตัวเลือก B: ใช้ PostgreSQL ที่ติดตั้งเอง ---
# สร้างฐานข้อมูลชื่อ attendance_db
# ตั้ง user: admin, password: password123
```

**ตรวจสอบ:** ลองเชื่อมต่อด้วย `psql` หรือ pgAdmin ที่ `localhost:5432`

##### 🦫 เชื่อมต่อ Database ผ่าน DBeaver

1. เปิด DBeaver → คลิก **New Database Connection** (ไอคอนปลั๊ก + มุมซ้ายบน)
2. เลือก **PostgreSQL** → กด **Next**
3. กรอกข้อมูลดังนี้:

| ช่อง         | ค่า             |
| ------------ | --------------- |
| **Host**     | `localhost`     |
| **Port**     | `5432`          |
| **Database** | `attendance_db` |
| **Username** | `admin`         |
| **Password** | `password123`   |

4. กด **Test Connection** เพื่อทดสอบ (ถ้าถูกขอให้ดาวน์โหลด Driver ให้กด **Download**)
5. ถ้าขึ้น ✅ **Connected** แล้วกด **Finish**

> 💡 **Tip:** ถ้าใช้ Docker Compose ให้แน่ใจว่า container `postgres_db` กำลังรันอยู่ก่อน (`docker compose up db`)

**ตารางที่จะเห็นใน DBeaver** (หลังจากรัน `prisma db push` แล้ว):

```
attendance_db
 └── public
      ├── admins
      ├── users
      ├── subjects
      ├── class_schedules
      ├── geofences
      ├── attendance_logs
      └── _prisma_migrations
```

---

#### 🧠 2. AI Service (`ai/`)

> Python FastAPI + DeepFace (Facenet512) + RetinaFace detector  
> **Port:** `5001`

```bash
# 1. เข้าโฟลเดอร์
cd ai

# 2. สร้าง Virtual Environment
python -m venv venv

# 3. เปิดใช้งาน Virtual Environment
# --- Windows ---
.\venv\Scripts\activate
# --- macOS/Linux ---
source venv/bin/activate

# 4. ติดตั้ง Dependencies
pip install -r requirements.txt
```

**ไฟล์ `requirements.txt` ประกอบด้วย:**

```
fastapi
uvicorn[standard]
deepface
opencv-python-headless
numpy
tf-keras
python-multipart
retina-face
```

> ⚠️ **หมายเหตุ:** การติดตั้ง `deepface` และ `tf-keras` จะดาวน์โหลด TensorFlow (~400MB+) และ Model Facenet512 (~100MB) อาจใช้เวลานาน

```bash
# 5. รัน AI Service
uvicorn app:app --host 0.0.0.0 --port 5001

# หรือรันแบบ Reload (สำหรับ dev)
uvicorn app:app --host 0.0.0.0 --port 5001 --reload
```

**ตรวจสอบ:** เปิด [http://localhost:5001](http://localhost:5001) จะเห็นข้อความ:

```json
{
  "message": "AI Service (FastAPI/DeepFace with Facenet512 Model & retinaface Detector) is Running! 🧠"
}
```

**Endpoints:**

| Method | Path                     | คำอธิบาย                                      |
| ------ | ------------------------ | --------------------------------------------- |
| `GET`  | `/`                      | Health Check                                  |
| `POST` | `/register-face`         | ลงทะเบียนใบหน้า (สกัด Embedding จาก 1 รูป)    |
| `POST` | `/register-face-average` | ลงทะเบียนใบหน้า (เฉลี่ย Embedding จากหลายรูป) |
| `POST` | `/verify-face`           | เปรียบเทียบใบหน้ากับ Embedding ที่เก็บไว้     |

---

#### ⚙️ 3. API Service (`api/`)

> Node.js + Express + Prisma ORM  
> **Port:** `8000`

```bash
# 1. เข้าโฟลเดอร์
cd api

# 2. ติดตั้ง Dependencies
npm install

# 3. ตั้งค่า Environment Variables
# สร้างไฟล์ .env ในโฟลเดอร์ api/
```

**สร้างไฟล์ `.env`:**

```env
DATABASE_URL="postgresql://admin:password123@localhost:5432/attendance_db"
AI_API_URL="http://localhost:5001"
JWT_SECRET="your-very-secret-key-change-this-in-prod"
TZ="Asia/Bangkok"
```

```bash
# 4. สร้างตารางในฐานข้อมูล (Prisma)
npx prisma generate
npx prisma db push

# (ถ้าต้องการดูฐานข้อมูลผ่าน GUI)
npx prisma studio

# 5. รัน API Server
npm run dev     # Development (ใช้ nodemon, auto-restart เมื่อแก้ไข)
# หรือ
npm start       # Production
```

**ตรวจสอบ:** เปิด [http://localhost:8000](http://localhost:8000)

**Database Schema (Prisma):**

| ตาราง             | คำอธิบาย                                         |
| ----------------- | ------------------------------------------------ |
| `admins`          | ข้อมูล Admin (email, password)                   |
| `users`           | ข้อมูลผู้ใช้/นักศึกษา (username, face_embedding) |
| `subjects`        | รายวิชา                                          |
| `class_schedules` | ตารางสอน (วัน, เวลาเริ่ม-จบ, ช่วงวันที่)         |
| `geofences`       | พื้นที่อนุญาต (lat, lng, radius)                 |
| `attendance_logs` | บันทึกการเช็คชื่อ                                |

**API Endpoints หลัก:**

| กลุ่ม          | Method   | Path                               | Auth  |
| -------------- | -------- | ---------------------------------- | ----- |
| **Admin Auth** | `POST`   | `/admin/register`                  | ❌    |
|                | `POST`   | `/admin/login`                     | ❌    |
| **Users**      | `GET`    | `/users`                           | Admin |
|                | `POST`   | `/users`                           | Admin |
|                | `PUT`    | `/users/:id`                       | Admin |
|                | `DELETE` | `/users/:id`                       | Admin |
| **Subjects**   | `GET`    | `/admin/subjects`                  | Admin |
|                | `POST`   | `/admin/subjects`                  | Admin |
|                | `GET`    | `/admin/subjects/:id/details`      | Admin |
|                | `POST`   | `/admin/subjects/:id/import-users` | Admin |
| **Schedules**  | `GET`    | `/admin/subjects/:id/schedules`    | Admin |
|                | `POST`   | `/admin/subjects/:id/schedules`    | Admin |
| **Geofences**  | `GET`    | `/geofences`                       | Admin |
|                | `POST`   | `/geofences`                       | Admin |
| **Attendance** | `GET`    | `/admin/attendance-logs`           | Admin |
|                | `GET`    | `/admin/subjects/:id/daily-roster` | Admin |
| **Mobile**     | `POST`   | `/login`                           | ❌    |
|                | `GET`    | `/courses`                         | User  |
|                | `GET`    | `/check-geofence`                  | User  |
|                | `POST`   | `/check-in`                        | User  |
|                | `POST`   | `/register-face-average`           | User  |

---

#### 🌐 4. Web Admin Dashboard (`web/`)

> React (Create React App) + Material UI + React Router  
> **Port:** `3000`

```bash
# 1. เข้าโฟลเดอร์
cd web

# 2. ติดตั้ง Dependencies
npm install

# 3. รัน Development Server
npm start
```

**ตรวจสอบ:** เบราว์เซอร์จะเปิด [http://localhost:3000](http://localhost:3000) อัตโนมัติ

> ⚠️ **หมายเหตุ:** Web App จะเรียก API ที่ `http://localhost:8000` — ดูการตั้งค่าใน Source Code (เช่นไฟล์ `auth.js` หรือ component ต่างๆ)

**หน้าจอหลัก:**

| หน้า            | Path            | คำอธิบาย                                                       |
| --------------- | --------------- | -------------------------------------------------------------- |
| Login           | `/login`        | หน้าเข้าสู่ระบบสำหรับ Admin                                    |
| Dashboard       | `/`             | หน้า Dashboard หลัก                                            |
| Users           | `/users`        | จัดการผู้ใช้ (CRUD, ดูสถานะใบหน้า)                             |
| Subjects        | `/subjects`     | จัดการรายวิชา                                                  |
| Subject Detail  | `/subjects/:id` | ดูรายละเอียด, ลงทะเบียนนักศึกษา, Import CSV/XLSX, ตั้งตารางสอน |
| Geofences       | `/geofences`    | จัดการพื้นที่ Geofence                                         |
| Attendance Logs | `/logs`         | ดูบันทึกการเช็คชื่อ                                            |

**การสร้าง Admin คนแรก:**

```bash
# เรียก API สร้าง Admin ผ่าน curl หรือ Postman
curl -X POST http://localhost:8000/admin/register \
  -H "Content-Type: application/json" \
  -d '{"email": "admin@example.com", "password": "123456", "fullName": "Admin"}'
```

---

#### 📱 5. Mobile App (`mobile/`)

> Flutter + Camera + Geolocator + Google ML Kit Face Detection  
> **SDK:** Dart ^3.9.2

```bash
# 1. เข้าโฟลเดอร์
cd mobile

# 2. ตรวจสอบ Flutter SDK
flutter doctor

# 3. ติดตั้ง Dependencies
flutter pub get
```

**⚠️ ตั้งค่า API URL ก่อนรัน:**

แก้ไขไฟล์ `lib/main.dart` บรรทัดที่ 20:

```dart
// สำหรับ Android Emulator
const String apiUrl = 'http://10.0.2.2:8000';

// สำหรับ iOS Simulator
const String apiUrl = 'http://localhost:8000';

// สำหรับ Physical Device (ใช้ IP คอมจริง)
const String apiUrl = 'http://192.168.x.x:8000';
```

```bash
# 4. รันบน Emulator หรือ Device
flutter run

# รันบน Android
flutter run -d android

# รันบน iOS
flutter run -d ios

# รันบน Chrome (Web)
flutter run -d chrome
```

**Dependencies หลักของ Mobile:**

| Package                       | คำอธิบาย                      |
| ----------------------------- | ----------------------------- |
| `camera`                      | ถ่ายรูปใบหน้าสำหรับเช็คชื่อ   |
| `geolocator`                  | ดึงตำแหน่ง GPS                |
| `google_mlkit_face_detection` | ตรวจสอบ Liveness (ใบหน้าจริง) |
| `shared_preferences`          | เก็บ Token และข้อมูล Login    |
| `http`                        | เรียก API                     |
| `image_picker`                | เลือกรูปภาพ                   |
| `screen_brightness`           | ปรับความสว่างจอตอนถ่ายรูป     |

**Flow การใช้งาน Mobile App:**

```
Login → Register Face (ถ่ายรูปหลายมุม)
     → Select Subject (เลือกวิชา)
     → Verify Location (ตรวจ GPS + Geofence)
     → Check-in (ถ่ายรูป + Liveness Check + Face Verify)
```

**สิทธิ์ที่ต้อง Grant บน Android/iOS:**

- 📷 Camera
- 📍 Location (GPS)

---

## 🗂 Environment Variables สรุป

| ตัวแปร              | ตำแหน่ง              | ค่า Default                                                   | คำอธิบาย                         |
| ------------------- | -------------------- | ------------------------------------------------------------- | -------------------------------- |
| `DATABASE_URL`      | `api/.env`           | `postgresql://admin:password123@localhost:5432/attendance_db` | Connection string ของ PostgreSQL |
| `AI_API_URL`        | `api/.env`           | `http://localhost:5001`                                       | URL ของ AI Service               |
| `JWT_SECRET`        | `api/.env`           | `your-very-secret-key-change-this-in-prod`                    | Secret key สำหรับสร้าง JWT Token |
| `TZ`                | `api/.env`           | `Asia/Bangkok`                                                | Timezone                         |
| `POSTGRES_USER`     | `docker-compose.yml` | `admin`                                                       | Username ของ PostgreSQL          |
| `POSTGRES_PASSWORD` | `docker-compose.yml` | `password123`                                                 | Password ของ PostgreSQL          |
| `POSTGRES_DB`       | `docker-compose.yml` | `attendance_db`                                               | ชื่อ Database                    |

---

## 📋 ลำดับการ Start แต่ละ Service (สำหรับรัน Local)

```
1. PostgreSQL (Database)        ← ต้องพร้อมก่อน
2. AI Service (ai/)             ← ลำดับเท่ากับ API ก็ได้
3. API Service (api/)           ← รัน prisma db push ก่อน start
4. Web Admin Dashboard (web/)   ← เรียก API
5. Mobile App (mobile/)         ← เรียก API
```

---

## 🛠 คำสั่งที่มีประโยชน์

```bash
# ดู Database ผ่าน Prisma Studio (GUI)
cd api && npx prisma studio

# Reset Database (ลบข้อมูลทั้งหมด แล้วสร้างตารางใหม่)
cd api && npx prisma db push --force-reset

# ดู Docker logs
docker compose logs -f api
docker compose logs -f ai

# สร้าง Prisma Client ใหม่ (หลังแก้ schema.prisma)
cd api && npx prisma generate

# Build Docker images ใหม่
docker compose build --no-cache
```

---

## 📝 License

ISC
