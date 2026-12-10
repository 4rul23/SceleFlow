<div align="center">

# SceleFlow

**Aplikasi bantu mahasiswa Fasilkom UI untuk menyinkronkan SCELE, memantau tugas, menghitung nilai BRP dan target IPK, serta merencanakan ambil atau sodok matkul lewat peta graf kurikulum.**

<p>
  <img src="https://img.shields.io/badge/React-19-149eca?style=flat-square&logo=react&logoColor=white" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8-646cff?style=flat-square&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/TypeScript-Strict-3178c6?style=flat-square&logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Tailwind%20CSS-v4-06b6d4?style=flat-square&logo=tailwindcss&logoColor=white" alt="Tailwind CSS v4" />
  <img src="https://img.shields.io/badge/FastAPI-Python%203.11+-009688?style=flat-square&logo=fastapi&logoColor=white" alt="FastAPI" />
  <img src="https://img.shields.io/badge/SQLite-Local%20DB-003b57?style=flat-square&logo=sqlite&logoColor=white" alt="SQLite" />
</p>

<p>
  <a href="#fitur-utama">Fitur Utama</a> ·
  <a href="#pratinjau">Pratinjau</a> ·
  <a href="#arsitektur">Arsitektur</a> ·
  <a href="#instalasi">Instalasi</a> ·
  <a href="#endpoint-api">Endpoint API</a> ·
  <a href="#kontributor">Kontributor</a>
</p>

<br />

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/assets/hero-curriculum-dark.png" />
  <source media="(prefers-color-scheme: light)" srcset="docs/assets/hero-curriculum-light.png" />
  <img src="docs/assets/hero-curriculum-dark.png" alt="SceleFlow Peta Graf Kurikulum Fasilkom UI" width="100%" />
</picture>

</div>

---

## Fitur Utama

### Peta Graf Kurikulum & Perencana Sodok IRS (`/curriculum`)

- **Kanvas DAG 8 Semester Interaktif**: Graf kurikulum layar penuh dengan pan/zoom, tata letak *barycenter* agar garis prasyarat tidak banyak bersilangan, sorotan jalur prasyarat (*upstream* dan *downstream*), serta tombol toggle kolom ke-9 untuk **Matkul Pilihan**.
- **Data 3 Prodi Fasilkom UI**: Diambil mengacu pada [course.csui.dev](https://course.csui.dev/) untuk **Ilmu Komputer** (32 wajib + 38 pilihan), **Sistem Informasi** (32 wajib + 28 pilihan), dan **Kecerdasan Artifisial** (31 wajib + 15 pilihan).
- **Aturan & guardrail perencanaan**:
  - Syarat lulus prasyarat minimal **C** dengan peringatan risiko kalau nilai **D** atau **E**.
  - Prasyarat lunak (*soft prerequisites*) ditandai dengan garis putus-putus.
  - Deteksi semester **Gasal/Genap** dari digit ke-8 kode matkul, plus blokir sodok untuk mata kuliah **Semester 6 ke atas**. Keduanya adalah *guardrail perencanaan di dalam aplikasi*, bukan aturan resmi UI — ketentuan resmi tetap mengikuti Peraturan Rektor UI dan persetujuan PA/fakultas.
  - Hitungan batas SKS **Wajib + Sodok <= Jatah SKS** beserta simulasi menunda mata kuliah wajib.
  - Status matkul lulus manual, rencana sodok, dan matkul wajib yang ditunda tersimpan per akun di SQLite lewat `/api/curriculum/plan`.
  - **EPT khusus Semester 1**: posisinya menggantikan MPK Bahasa Inggris sebagai item khusus mahasiswa baru — statusnya cukup ditandai *sudah/belum selesai* dengan huruf mutu langsung (A, A-, dst., tanpa skor numerik), menyumbang **2 SKS**, dan tidak tampil sebagai mata kuliah reguler di peta kurikulum maupun daftar Nilai & IPK.

### Sinkronisasi SSO UI & SCELE

- Login lewat **SSO UI CAS 2.0** (`/api/auth/sso/login`), akun demo lokal, atau langsung hubungkan **SCELE** (`scele.cs.ui.ac.id`) memakai kredensial atau token Moodle Web Services untuk menarik daftar mata kuliah, tugas, dan komponen nilai.

### Daftar Tugas Terpadu (`/assignments`)

- Menggabungkan tugas dari hasil sinkronisasi SCELE dan tugas yang dibuat manual dalam satu halaman.
- Mendukung filter status (`todo`, `in_progress`, `done`), mata kuliah, serta jenis tugas, dan otomatis diurutkan berdasarkan tenggat terdekat.
- **Skor tugas manual terhubung ke nilai**: tugas/kuis manual yang tidak ada di SCELE bisa langsung diisi skor (`score`/`maxScore`) saat dibuat, dan skor itu masuk ke sub-item rubrik mata kuliah terkait — nilai course dan IPK ikut berubah, begitu pula sebaliknya (edit rubrik tercermin di tugas tanpa perlu resync).
- **State nilai selalu jelas**: *belum dinilai* (kosong) dibedakan dari *menunggu nilai* (sudah dikumpulkan) dan dari *sudah dinilai* — termasuk skor **0** yang dihitung sebagai nilai sungguhan (huruf E), bukan "belum ada nilai".
- Badge skor pada tugas bisa diklik untuk langsung membuka mata kuliah tersebut di inspector Nilai & IPK.

### Nilai, Rubrik BRP & Prediksi IPK (`/gpa`)

- Mengatur bobot komponen **rubrik BRP Fasilkom** (`kuis`, `tugas`, `kelompok`, `praktikum`, `uts`, `uas`, `partisipasi`, `lainnya`) dalam mode hitung *projected*, *accumulated*, atau *manual*, ditambah kalkulator target IPK skala `4.00`.
- **Prediksi per komponen**: untuk tiap target huruf (A, A-, B+, B), inspector menampilkan skor minimum yang dibutuhkan di **setiap komponen yang belum selesai** — sisa kuis, tugas/lab/kelompok, UTS, UAS, sampai partisipasi — berdasarkan state nilai saat ini, dengan asumsi komponen sisa lain mengikuti rata-rata nilai yang sudah masuk. Prediksi ini berlaku untuk grade item SCELE maupun tugas manual yang terhubung ke sub-item rubrik; tugas yang tidak terhubung ke mata kuliah/rubrik tidak ikut terhitung.

### Statistik Akademik (`/all-time`)

- Menampilkan catatan nilai dari semester ke semester: sebaran mutu nilai, performa tiap mata kuliah, progres tugas yang selesai, dan komposisi SKS.

---

## Pratinjau

<table>
  <tr>
    <td width="50%">
      <a href="docs/assets/preview-overview.png">
        <img src="docs/assets/preview-overview.png" alt="Ringkasan SceleFlow" width="100%" />
      </a>
      <br />
      <strong>Ringkasan (<code>/</code>)</strong>: Kartu metrik semester aktif, status sinkronisasi SCELE, dan daftar tugas terdekat.
    </td>
    <td width="50%">
      <a href="docs/assets/preview-analytics.png">
        <img src="docs/assets/preview-analytics.png" alt="Statistik Akademik SceleFlow" width="100%" />
      </a>
      <br />
      <strong>Statistik (<code>/all-time</code>)</strong>: Grafik tren IPK per semester (pratinjau Sem 1–4), sebaran nilai, performa per mata kuliah, status tugas, dan komposisi SKS.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/assets/preview-assignments.png">
        <img src="docs/assets/preview-assignments.png" alt="Papan Tugas Terpadu SceleFlow" width="100%" />
      </a>
      <br />
      <strong>Tugas (<code>/assignments</code>)</strong>: Daftar tugas dari SCELE dan input manual lengkap dengan filter status dan tenggat.
    </td>
    <td width="50%">
      <a href="docs/assets/preview-gpa.png">
        <img src="docs/assets/preview-gpa.png" alt="Nilai, Rubrik BRP & Prediksi IPK SceleFlow" width="100%" />
      </a>
      <br />
      <strong>Nilai &amp; IPK (<code>/gpa</code>)</strong>: Editor komponen rubrik BRP Fasilkom, prediksi skor minimum per komponen (kuis, tugas, UTS, UAS), dan kalkulator target IPK skala 4.00.
    </td>
  </tr>
</table>

---

## Arsitektur

```mermaid
flowchart LR
    Web["apps/web\nReact 19 · Vite 8\nTanStack Router & Query\nTailwind CSS v4"]
    Shared["packages/shared\n@ddp/shared · Skema Zod\nKurikulum & Kalkulator IPK"]
    Api["apps/api\nFastAPI · Pydantic v2\nSQLite · Auto-Sync"]
    CAS["SSO UI CAS 2.0"]
    SCELE["SCELE Moodle WS"]

    Web <-->|"JSON /api/* (Vite Proxy :5173 -> :3001)"| Api
    Web -->|"Tipe & Aturan Kurikulum"| Shared
    Api <-->|"Tiket CAS"| CAS
    Api <-->|"Sync Matkul, Tugas & Nilai"| SCELE
```

Diagram presentasi arsitektur: [Arsitektur](docs/assets/architecture-diagram.svg) · [Kurikulum & Sodok](docs/assets/curriculum-sodok-diagram.svg) · [Rubrik & GPA](docs/assets/rubric-gpa-diagram.svg)

### Tech Stack

| Layer | Teknologi | Peran |
| :--- | :--- | :--- |
| **Frontend** | `React 19`, `Vite 8`, `TypeScript`, `Tailwind CSS v4` | Antarmuka SPA, React Compiler, dan kanvas graf kurikulum |
| **Routing & State** | `TanStack Router`, `TanStack Query`, `Motion` | Routing berbasis file, cache API, dan transisi UI |
| **Backend** | `FastAPI`, `Uvicorn`, `Pydantic v2`, `httpx`, `BeautifulSoup4` | REST API, validasi payload, klien CAS SSO UI, dan adapter SCELE |
| **Database** | `SQLite` (`sqlite3`) | Penyimpanan lokal di `apps/api/local.db` dengan inisialisasi skema otomatis |
| **Shared** | `@ddp/shared` (`Zod`) | Skema bersama, kalkulator IPK/rubrik, dan data katalog kurikulum |

### Alasan Pemilihan Teknologi & Cara Kerja

- **Vite + React (`apps/web`)**: Dipilih karena tim memang sudah lebih terbiasa bekerja dengan ekosistem Vite dan React. Saat mengerjakan halaman yang punya banyak interaksi state (seperti kanvas Peta Graf Kurikulum, filter papan tugas, dan edit bobot rubrik BRP), HMR milik Vite membuat perubahan UI cepat terlihat di browser tanpa reload penuh. Navigasi memakai **TanStack Router** berbasis file di `src/routes/`, pengambilan dan cache data API ditangani **TanStack Query**, dan saat development Vite mem-proxy semua request `/api/*` dari port `5173` ke backend FastAPI di `3001`.
- **FastAPI + Python (`apps/api`)**: Sama seperti frontend, Python sudah familier bagi tim karena sesuai dengan materi DDP. Selain faktor familiaritas, fitur bawaan FastAPI memang cocok untuk kebutuhan backend SceleFlow:
  - **Dukungan `async` dengan `httpx`**: dipakai waktu menghubungi SSO UI CAS 2.0 dan SCELE Moodle Web Services agar request eksternal yang agak lambat tidak menahan request lain di server.
  - **Validasi otomatis dengan Pydantic v2 (`app/schemas.py`)**: payload seperti bobot rubrik BRP, pembaruan tugas, dan rencana kurikulum dicek tipe dan batasannya sebelum menyentuh database.
  - **Dokumentasi Swagger otomatis (`/docs`)**: membantu tim dan penguji mengetes tiap endpoint langsung dari browser tanpa perlu membuka Postman terpisah.
  - **Struktur modular lewat `APIRouter`**: endpoint dipecah berdasarkan domain (`auth.py`, `courses.py`, `assignments.py`, `lms.py`, `curriculum.py`), sehingga pembagian tugas di tim tetap rapi.
- **SQLite (`apps/api/local.db`)**: Dipakai supaya project ini bisa langsung dijalankan secara lokal tanpa perlu install atau setup server database tambahan. Skema tabel (termasuk `curriculum_plans` dan kolom `owner_id` untuk memisahkan data akun demo dari akun asli) dibuat dan dimigrasi otomatis di `app/db.py` setiap kali FastAPI dinyalakan.

### Struktur Direktori

```text
project_ddp/
├── apps/
│   ├── api/
│   │   ├── app/
│   │   │   ├── routers/          # auth.py, courses.py, assignments.py, lms.py, curriculum.py
│   │   │   ├── services/         # demo_account.py, gpa.py, rubric.py, scele_adapter.py, sso_ui.py, sync_service.py, ui_org_map.py
│   │   │   ├── db.py             # Koneksi SQLite & migrasi skema otomatis
│   │   │   ├── main.py           # Entrypoint FastAPI & /api/health
│   │   │   └── schemas.py        # Model Pydantic v2
│   │   ├── tests/                # test_api.py + test_rubric_prediction.py (pytest)
│   │   ├── package.json
│   │   ├── requirements.txt
│   │   └── run.py                # Launcher Uvicorn (--reload / port 3001)
│   └── web/
│       ├── src/
│       │   ├── components/       # curriculum/, dashboard/, assignments/, gpa/, brand/, ui/
│       │   ├── data/             # Data pratinjau & utilitas tampilan
│       │   ├── lib/              # Klien API, QueryClient, dan utilitas
│       │   ├── routes/           # index.tsx, curriculum.tsx, assignments.tsx, gpa.tsx, all-time.tsx, login.tsx
│       │   └── main.tsx
│       ├── package.json
│       └── vite.config.ts        # Dev server :5173 & proxy /api -> :3001
├── packages/
│   └── shared/
│       ├── src/                  # curriculum.ts, gpa.ts, rubric.ts, schemas.ts, index.ts
│       └── package.json
├── docs/
│   └── assets/                   # Screenshot & logo SVG SceleFlow
├── .env.example
└── package.json
```

---

## Instalasi

### Prasyarat

- **Node.js** `20+` dan **npm** `10+`
- **Python** `3.11+`

### Langkah Setup

1. Salin konfigurasi environment dari `.env.example`:

   ```bash
   cp .env.example .env
   ```

2. Install dependensi JavaScript di root workspace:

   ```bash
   npm install
   ```

3. Buat virtual environment Python di `apps/api/.venv` dan install dependensi backend:

   ```powershell
   # Windows PowerShell
   python -m venv apps/api/.venv
   apps/api/.venv/Scripts/pip.exe install -r apps/api/requirements.txt
   ```

   ```bash
   # macOS / Linux
   python3 -m venv apps/api/.venv
   apps/api/.venv/bin/pip install -r apps/api/requirements.txt
   ```

4. Aktifkan virtual environment `apps/api/.venv` terlebih dahulu (karena `apps/api/package.json` menjalankan `python run.py --reload` dari shell aktif), lalu nyalakan server frontend dan backend bersamaan:

   ```powershell
   # Windows PowerShell
   apps\api\.venv\Scripts\Activate.ps1
   npm run dev
   ```

   ```bash
   # macOS / Linux
   source apps/api/.venv/bin/activate
   npm run dev
   ```

   File database SQLite lokal (`apps/api/local.db`) dibuat dan dimigrasi otomatis saat FastAPI pertama kali dijalankan, jadi tidak perlu menjalankan perintah migrasi terpisah.

   - **Frontend**: `http://localhost:5173`
   - **Backend API**: `http://localhost:3001`
   - **Swagger / OpenAPI Docs**: `http://localhost:3001/docs`

### Akun Demo

Untuk mencoba aplikasi tanpa login SSO UI asli, pakai akun demo bawaan lewat tombol **Masuk Akun Demo** di `/login` atau login manual dengan kredensial berikut:

- **Username**: `demo.ilkom`
- **Password**: `demo123`

Akun demo memakai profil mahasiswa **S1 Ilmu Komputer** yang sudah menyelesaikan Semester 1 (5 mata kuliah + EPT selesai, total 18 SKS, IP `3.73`), lengkap dengan rincian nilai per komponen seperti Kuis, Lab, Tugas, Keaktifan 5%, UTS/UAS, dan 20 tugas berstatus `done` yang sudah berskor. Mode pratinjau tanpa login juga menampilkan data simulasi Sem 1–4 (Sem 1–3 selesai, Sem 4 pasca-UTS). Data akun demo dipisahkan lewat kolom `owner_id` di SQLite sehingga tidak tercampur dengan data pengguna SSO UI asli.

### Daftar Perintah

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan frontend (`:5173`) dan API FastAPI (`:3001`) secara bersamaan |
| `npm run dev:web` | Menjalankan dev server Vite frontend saja |
| `npm run dev:api` | Menjalankan server API FastAPI (`python run.py --reload`) saja |
| `npm run build` | Membangun bundle produksi frontend (`@ddp/web`) |
| `npm run typecheck` | Menjalankan pengecekan tipe TypeScript dan kompilasi Python di seluruh workspace |
| `apps/api/.venv/Scripts/pytest.exe -v` | Menjalankan suite test API backend (`apps/api/tests/`, termasuk prediksi per komponen) di Windows (atau `apps/api/.venv/bin/pytest -v` di macOS/Linux) |

---

## Endpoint API

### Ringkasan Route

| Grup | Method & Path | Deskripsi |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Status layanan API, runtime `python-fastapi`, dan timestamp |
| **Auth** | `POST /api/auth/login` *(alias `/api/auth/sso/credentials`)* | Login langsung dengan kredensial SSO UI / SCELE |
| **Auth** | `POST /api/auth/demo` | Masuk ke sesi akun demo terisolasi (`demo.ilkom`) |
| **Auth** | `GET /api/auth/sso/login` · `GET /api/auth/sso/callback` | Alur redirect dan validasi tiket SSO UI CAS 2.0 |
| **Auth** | `GET /api/auth/me` · `POST /api/auth/logout` | Cek sesi aktif pengguna dan keluar sesi |
| **Auth** | `POST /api/auth/scele/token` · `DELETE /api/auth/scele/token` | Hubungkan atau putuskan token Web Services SCELE |
| **Courses** | `GET /api/courses` (`?scope=current\|all&includeExcluded=true\|false`) | Daftar mata kuliah beserta ringkasan IPK/IPS |
| **Courses** | `POST /api/courses` · `PATCH /api/courses/{course_id}` · `DELETE /api/courses/{course_id}` | Tambah, ubah nilai/rubrik BRP, dan hapus mata kuliah |
| **Courses** | `POST /api/courses/gpa/predict` | Hitung IP semester depan yang dibutuhkan untuk target IPK |
| **Curriculum** | `GET /api/curriculum/plan` (`?program=ilkom\|si\|ai`) · `PUT /api/curriculum/plan` | Ambil dan simpan rencana kurikulum, matkul lulus manual, sodok, dan tunda per pengguna |
| **Assignments** | `GET /api/assignments` (`?status=...&courseId=...&type=...`) | Daftar tugas terfilter dan terurut berdasarkan tenggat |
| **Assignments** | `POST /api/assignments` · `PATCH /api/assignments/{assignment_id}` · `DELETE /api/assignments/{assignment_id}` | Tambah (termasuk skor manual `score`/`maxScore` yang terhubung ke rubrik), perbarui status/tenggat/skor, dan hapus tugas |
| **LMS** | `GET /api/lms/status` · `POST /api/lms/sync` | Status koneksi SCELE dan pemicu sinkronisasi manual |
| **LMS** | `POST /api/lms/scele/login` · `POST /api/lms/scele/token` | Autentikasi SCELE via kredensial atau token |
| **LMS** | `PATCH /api/lms/settings` · `POST /api/lms/disconnect` | Atur interval auto-sync dan putuskan koneksi LMS |

### Variabel Lingkungan (`.env.example`)

| Variabel | Default | Keterangan |
| :--- | :--- | :--- |
| `PORT` | `3001` | Port HTTP server FastAPI |
| `DATABASE_URL` | `file:local.db` | Lokasi file SQLite relatif terhadap `apps/api/` |
| `CORS_ORIGIN` | `http://localhost:5173` | Origin frontend yang diizinkan oleh middleware CORS |
| `APP_ORIGIN` | `http://localhost:5173` | Origin tujuan redirect setelah callback SSO UI CAS |
| `SSO_CAS_BASE_URL` | `https://sso.ui.ac.id/cas2` | URL dasar layanan SSO UI CAS 2.0 |
| `SSO_CALLBACK_URL` | `http://localhost:5173/api/auth/sso/callback` | URL callback yang didaftarkan sebagai parameter `service` CAS |

---

## Kontributor

- [@4rul23](https://github.com/4rul23)
- [@farrellathm](https://github.com/farrellathm)

### Referensi

- Data struktur kurikulum 3 program studi Fasilkom UI mengacu pada [course.csui.dev](https://course.csui.dev/).
