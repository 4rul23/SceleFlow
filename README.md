<div align="center">

# SceleFlow

**Workspace akademik mahasiswa Fasilkom UI: sinkronisasi SCELE, papan tugas terpadu, rubrik BRP & prediksi IPK, serta Peta Graf Kurikulum & perencana sodok IRS.**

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

- **Kanvas DAG 8 Semester Interaktif**: Visualisasi graf kurikulum full-width dengan kontrol pan/zoom, tata letak *barycenter* untuk meminimalkan persilangan garis, sorotan sirkuit prasyarat transitif (*upstream/downstream*), serta toggle kolom ke-9 untuk **Matkul Pilihan**.
- **Katalog 3 Prodi Fasilkom UI**: Tersinkron dengan referensi [course.csui.dev](https://course.csui.dev/) untuk **Ilmu Komputer** (32 wajib + 38 pilihan), **Sistem Informasi** (32 wajib + 28 pilihan), dan **Kecerdasan Artifisial** (31 wajib + 15 pilihan).
- **Aturan Akademik UI & Fasilkom**:
  - Standar kelulusan prasyarat minimal **C** disertai peringatan risiko untuk nilai **D/E**.
  - Dukungan prasyarat lunak (*soft prerequisites*) dengan garis putus-putus.
  - Deteksi paritas semester **Gasal/Genap** dari digit ke-8 kode mata kuliah serta blokir sodok untuk mata kuliah **Semester 6+**.
  - Perhitungan anggaran **Wajib + Sodok <= Jatah SKS** lengkap dengan simulasi tunda mata kuliah wajib.

### Sinkronisasi SSO UI & SCELE

- Autentikasi melalui **SSO UI CAS 2.0** (`/api/auth/sso/login`) atau sesi lokal, lalu hubungkan akun **SCELE** (`scele.cs.ui.ac.id`) via kredensial atau token Moodle Web Services untuk menyinkronkan daftar mata kuliah, tugas, dan komponen nilai.

### Papan Tugas Terpadu (`/assignments`)

- Konsolidasi tugas dari SCELE maupun input manual dalam satu tampilan dengan filter status (`todo`, `in_progress`, `done`), mata kuliah, jenis sumber/latihan, serta pengurutan otomatis berdasarkan tenggat waktu terdekat.

### Nilai, Rubrik BRP & Prediksi IPK (`/gpa`)

- Kelola bobot komponen **rubrik BRP Fasilkom** (`kuis`, `tugas`, `kelompok`, `praktikum`, `uts`, `uas`, `partisipasi`, `lainnya`) dalam mode kalkulasi *projected*, *accumulated*, atau *manual*, plus simulator target IPK skala `4.00`.

### Statistik Akademik (`/all-time`)

- Ringkasan historis performa akademik lintas semester: distribusi mutu nilai, performa per mata kuliah, progres penyelesaian tugas, dan komposisi SKS.

---

## Pratinjau

<table>
  <tr>
    <td width="50%">
      <a href="docs/assets/preview-overview.png">
        <img src="docs/assets/preview-overview.png" alt="Ringkasan Workspace SceleFlow" width="100%" />
      </a>
      <br />
      <strong>Ringkasan (<code>/</code>)</strong> — Kartu metrik semester aktif, status sinkronisasi SCELE, dan agenda tugas terdekat.
    </td>
    <td width="50%">
      <a href="docs/assets/preview-analytics.png">
        <img src="docs/assets/preview-analytics.png" alt="Statistik Akademik SceleFlow" width="100%" />
      </a>
      <br />
      <strong>Statistik (<code>/all-time</code>)</strong> — Grafik distribusi nilai, performa mata kuliah, status tugas, dan komposisi SKS.
    </td>
  </tr>
  <tr>
    <td width="50%">
      <a href="docs/assets/preview-assignments.png">
        <img src="docs/assets/preview-assignments.png" alt="Papan Tugas Terpadu SceleFlow" width="100%" />
      </a>
      <br />
      <strong>Tugas (<code>/assignments</code>)</strong> — Papan tugas terpadu dengan filter status, mata kuliah, dan penanda tenggat SCELE.
    </td>
    <td width="50%">
      <a href="docs/assets/preview-gpa.png">
        <img src="docs/assets/preview-gpa.png" alt="Nilai, Rubrik BRP & Prediksi IPK SceleFlow" width="100%" />
      </a>
      <br />
      <strong>Nilai &amp; IPK (<code>/gpa</code>)</strong> — Inspektor komponen rubrik BRP Fasilkom dan kalkulator target IPK skala 4.00.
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

### Tech Stack

| Layer | Teknologi | Peran |
| :--- | :--- | :--- |
| **Frontend** | `React 19`, `Vite 8`, `TypeScript`, `Tailwind CSS v4` | Antarmuka SPA, React Compiler, dan kanvas graf kurikulum |
| **Routing & State** | `TanStack Router`, `TanStack Query`, `Motion` | Routing berbasis file, cache API, dan transisi UI |
| **Backend** | `FastAPI`, `Uvicorn`, `Pydantic v2`, `httpx`, `BeautifulSoup4` | REST API, validasi skema, klien CAS SSO UI, dan adapter SCELE |
| **Database** | `SQLite` (`sqlite3`) | Penyimpanan lokal di `apps/api/local.db` dengan inisialisasi skema otomatis |
| **Shared** | `@ddp/shared` (`Zod`) | Kontrak skema bersama, kalkulator IPK/rubrik, dan katalog kurikulum |

### Struktur Direktori

```text
project_ddp/
├── apps/
│   ├── api/
│   │   ├── app/
│   │   │   ├── routers/          # auth.py, courses.py, assignments.py, lms.py
│   │   │   ├── services/         # gpa.py, rubric.py, scele_adapter.py, sso_ui.py, sync_service.py, ui_org_map.py
│   │   │   ├── db.py             # Koneksi SQLite & migrasi skema otomatis
│   │   │   ├── main.py           # Entrypoint FastAPI & /api/health
│   │   │   └── schemas.py        # Model Pydantic v2
│   │   ├── tests/                # test_api.py (pytest)
│   │   ├── package.json
│   │   ├── requirements.txt
│   │   └── run.py                # Launcher Uvicorn (--reload / port 3001)
│   └── web/
│       ├── src/
│       │   ├── components/       # curriculum/, dashboard/, assignments/, gpa/, brand/, ui/
│       │   ├── data/             # Preset data demo & pratinjau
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
│   └── assets/                   # Screenshot showcase untuk README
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

4. Jalankan server development frontend dan backend secara bersamaan:

   ```bash
   npm run dev
   ```

   Database SQLite lokal (`apps/api/local.db`) dibuat dan dimigrasi secara otomatis saat FastAPI pertama kali dijalankan—tidak perlu perintah migrasi manual.

   - **Frontend**: `http://localhost:5173`
   - **Backend API**: `http://localhost:3001`
   - **Swagger / OpenAPI Docs**: `http://localhost:3001/docs`

### Daftar Perintah

| Perintah | Deskripsi |
| :--- | :--- |
| `npm run dev` | Menjalankan frontend (`:5173`) dan API FastAPI (`:3001`) secara bersamaan |
| `npm run dev:web` | Menjalankan dev server Vite frontend saja |
| `npm run dev:api` | Menjalankan server API FastAPI (`python run.py --reload`) saja |
| `npm run build` | Membangun bundle produksi frontend (`@ddp/web`) |
| `npm run typecheck` | Menjalankan pengecekan tipe TypeScript & kompilasi Python di seluruh workspace |
| `apps/api/.venv/Scripts/pytest.exe -v` | Menjalankan suite pengujian unit & API backend (`apps/api/tests/test_api.py`) |

---

## Endpoint API

### Ringkasan Route

| Grup | Method & Path | Deskripsi |
| :--- | :--- | :--- |
| **Health** | `GET /api/health` | Status layanan API, runtime `python-fastapi`, dan timestamp |
| **Auth** | `POST /api/auth/login` *(alias `/api/auth/sso/credentials`)* | Login langsung dengan kredensial SSO UI / SCELE |
| **Auth** | `GET /api/auth/sso/login` · `GET /api/auth/sso/callback` | Alur redirect & validasi tiket SSO UI CAS 2.0 |
| **Auth** | `GET /api/auth/me` · `POST /api/auth/logout` | Cek sesi aktif pengguna dan keluar sesi |
| **Auth** | `POST /api/auth/scele/token` · `DELETE /api/auth/scele/token` | Hubungkan atau putuskan token Web Services SCELE |
| **Courses** | `GET /api/courses` (`?scope=current\|all&includeExcluded=true\|false`) | Daftar mata kuliah beserta ringkasan IPK/IPS |
| **Courses** | `POST /api/courses` · `PATCH /api/courses/{course_id}` · `DELETE /api/courses/{course_id}` | Tambah, ubah nilai/rubrik BRP, dan hapus mata kuliah |
| **Courses** | `POST /api/courses/gpa/predict` | Hitung IPK semester depan yang dibutuhkan untuk target IPK |
| **Assignments** | `GET /api/assignments` (`?status=...&courseId=...&type=...`) | Daftar tugas terfilter dan terurut berdasarkan tenggat |
| **Assignments** | `POST /api/assignments` · `PATCH /api/assignments/{assignment_id}` · `DELETE /api/assignments/{assignment_id}` | Tambah, perbarui status/tenggat, dan hapus tugas |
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
- [@kevlarson01-sketch](https://github.com/kevlarson01-sketch)

### Referensi

- Data struktur kurikulum 3 program studi Fasilkom UI mengacu pada [course.csui.dev](https://course.csui.dev/).
