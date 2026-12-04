# Audit & Peta Integrasi SLCM UI (`slcm.ui.ac.id`) ke SceleFlow

Dokumen ini merangkum hasil inspeksi read-only portal akademik **SLCM / SATU UI** (`https://slcm.ui.ac.id/akademik/student/home`), hasil uji koneksi `httpx` tanpa spoofing `User-Agent`, katalog endpoint JSON yang tersedia, serta rancangan integrasi ke **SceleFlow** (`apps/api` Python FastAPI + `apps/web` React).

---

## 1. Ringkasan Arsitektur & Autentikasi SLCM

- **Frontend Stack**: SPA berbasis **Nuxt 3 + Vuetify** (aset di bawah `/akademik/_nuxt/...`).
- **Sistem Autentikasi**: **Keycloak OIDC PKCE (`S256`)** pada realm `main`:
  1. Akses unauthenticated ke `https://slcm.ui.ac.id/akademik/student/home` diarahkan ke `https://login.ui.ac.id/realms/main/protocol/openid-connect/auth?client_id=slcm-akademik&response_type=code&scope=openid&code_challenge_method=S256`.
  2. Setelah login SSO UI berhasil, Keycloak mengembalikan `code` & `state` ke callback `/akademik/student/home`.
  3. Frontend menukar `code` melalui `POST https://login.ui.ac.id/realms/main/protocol/openid-connect/token` untuk memperoleh `access_token`, `refresh_token`, dan `id_token`.
  4. Frontend mengambil profil & token aplikasi melalui `GET https://slcm.ui.ac.id/akademik/api/user`.

---

## 2. Temuan Uji `httpx` Murni & Batasan Tanpa `User-Agent` Spoofing

Uji empiris dilakukan menggunakan `httpx.AsyncClient` standar (`User-Agent` bawaan `python-httpx/0.29.0`) tanpa manipulasi `User-Agent` maupun headless browser:

| Target | Perilaku dengan `python-httpx/0.29.0` (Tanpa Spoof UA) | Implikasi |
|---|---|---|
| `login.ui.ac.id` (Keycloak OIDC PKCE auth + token exchange) | **Berhasil (`200 OK`)** — form login, `code`, dan token OIDC berhasil didapat. | Auth Keycloak bersih tanpa spoof UA. |
| `slcm.ui.ac.id` (`/akademik/student/home` & `/akademik/api/user`) | **Diblokir `nginx`** — mengembalikan loop redirect **`302 -> https://slcm.ui.ac.id`** meskipun mengirim header `Accept` standar. | Scraping server-side langsung via `httpx` standar tertahan filter `nginx` jika tanpa spoof `User-Agent`. |
| `POST /akademik/api/notifications` | Mengembalikan payload yang mencatat `metadata.details.user_agent`. | **Dieksklusi** sesuai batasan bebas `User-Agent`. |

### Transport Integrasi yang Direkomendasikan (Zero UA Spoofing & Zero Headless Browser)
- **User-Assisted Snapshot Import (`POST /api/slcm/import`)**:
  - Pengguna login secara normal di browser pribadinya ke `https://slcm.ui.ac.id`.
  - Menggunakan **bookmarklet / script read-only same-origin** (atau jembatan ekstensi browser di fase berikutnya), browser mengambil endpoint read-only `/akademik/api/...` yang diizinkan lalu mengirim/mem-paste JSON snapshot ke endpoint SceleFlow `POST /api/slcm/import`.
  - **Keunggulan**: 0 penyimpanan password SSO UI, 0 spoofing `User-Agent`, 0 headless browser, dan kebal terhadap filter `302` `nginx`.

---

## 3. Struktur Halaman & Menu Read-Only SLCM

Hasil navigasi read-only dari `/akademik/student/home`:

1. **`/akademik/student/home` (`Beranda`)**
   - Banner identitas (`Nama - NPM (org_code)`, `Program Studi | Tahun Ajaran Term`).
   - Tab `Informasi` (`Berita & Pengumuman`) dan tab `Notifikasi` *(dieksklusi)*.
2. **`/akademik/ringkasan` (`Akademis -> Ringkasan`)**
   - Data mahasiswa (`NIK`, `NPM`, `Nama`, `Angkatan`, `Program Studi`, `Pembimbing Akademis`, `Status Akademis`), `Total SKS Lulus`, `Total Mutu`, `IPK`, `SKS Diperoleh`.
   - Tabel `Statistik Nilai` dan ringkasan per term & kumulatif (`MK`, `SKS A`, `SKS L`, `Mutu`, `IP`, `IPT`, `IPK`, `SKS Diperoleh`).
3. **`/akademik/history` (`Akademis -> Riwayat`)**
   - Tab `Berdasarkan Term`, `Berdasarkan Mata Kuliah`, `Transfer SKS`, `Evaluasi Kurikulum`.
   - Kolom: `Kode MK`, `Kurikulum`, `Nama MK`, `Kelas`, `SKS`, `Status IRS`, `N. Akhir`, `N. Huruf`, status `EDOM`.
4. **`/akademik/academic-status` (`Akademis -> Status Akademis`)**
   - Riwayat status keaktifan per periode (`Periode`, `Status Akademis`).
5. **`/akademik/kalender-akademik` (`Kalender Akademik`)**
   - Jadwal periode (`Tanggal`, `# Hari`, `Ditetapkan Oleh`, `Jenis Kegiatan/Deskripsi`).
6. **`/akademik/course-plan/summary` (`IRS -> Lihat IRS`)**
   - Header `Status IRS`, `Max SKS`, `Persetujuan IRS`, `IP Terakhir`.
   - Tabel `Mata Kuliah Dipilih` (`Kode MK`, `Nama MK`, `SKS`, `Jenis Kelas`, `Tanggal Pengisian`, `Penyelenggara`, `Total SKS`).
7. **`/akademik/schedule/class` (`Jadwal -> Jadwal Kuliah`)**
   - Tab `Kelas Internal`, `Kelas Bersama`, `Kelas Eksternal` (`Nama Kelas`, `Bahasa`, `Periode`, `Jadwal`, `Dosen`).
8. **`/akademik/schedule/examination` (`Jadwal -> Jadwal Ujian`)**
   - Tab `Kelas Internal`, `Kelas Bersama`, `Kelas Eksternal` (`Mata Kuliah`, `Tipe`, `Tanggal Ujian`, `Waktu`, `Ruang`).
9. **`/akademik/perkuliahan/presence` (`Perkuliahan -> Presensi`)**
   - Daftar kelas per periode untuk pemantauan kehadiran (`Kode`, `Nama Mata Kuliah`, `Nama Kelas`, `SKS`, `Pengajar`).

---

## 4. Katalog Endpoint `/akademik/api/...` (23 Read-Only Bersih + 1 Eksklusi)

Semua endpoint berikut teramati mengembalikan HTTP `200` pada sesi terautentikasi:

### A. Profil, Identitas & Ringkasan Akademik
| Method & Endpoint | Field Kunci JSON (`data`) |
|---|---|
| `GET /akademik/api/user` | `userInfo` (`academic_year`, `current_term`, `current_year`, `full_name`, `id_number`, `org_code`, `org_name`, `program_code`, `program_name`, `role`, `role_list`, `strata_name`, `term_type`, `username`), `userToken` |
| `GET /akademik/api/user/organization-info` | `academic_year`, `current_term`, `current_year`, `is_short_term`, `number_of_terms`, `org_name`, `program_code`, `program_name`, `strata_code`, `strata_name`, `term_type` |
| `GET /akademik/api/student/{npm}/info/{org_code}` | `student_id`, `student_name`, `term`, `year` |
| `GET /akademik/api/student-summary/student-photo?npm=...` | Binary image foto mahasiswa |
| `GET /akademik/api/student-summary/data?angkatan=&lang=&npm=&org=&source=` | `angkatan`, `jml_sks`, `kd_st`, `nama`, `nik`, `no_ijazah`, `no_ijazah_nasional`, `npm`, `org`, `peminatan`, `period`, `predikat_lulus`, `prg_p`, `prodi`, `quit`, `rank`, `sks_block`, `status`, `term`, `term_ke`, `thn` |
| `GET /akademik/api/student-summary/supervisor?angkatan=&lang=&npm=&org=&source=` | Array objek `{ pembimbing }` |
| `GET /akademik/api/student-summary/statistics?angkatan=&lang=&npm=&org=&source=` | Array objek `{ freq, score }` (distribusi nilai huruf) |
| `GET /akademik/api/student-summary/academic-status?angkatan=&lang=&npm=&org=&source=` | Array `{ nclass, status_code, status_name, status_name_ing, term, year }` |
| `GET /akademik/api/student-summary/history-course?angkatan=&lang=&npm=&org=&source=` | Array riwayat mata kuliah (`data`) |
| `POST /akademik/api/v1/academic-status` | `student_name`, `statuses[]` (`status_en`, `status_id`, `term`, `year`) |

### B. IRS & Riwayat Nilai (KHS)
| Method & Endpoint | Field Kunci JSON (`data`) |
|---|---|
| `GET /akademik/api/course-plan/me/summary?lang=` | `kode_mahasiswa`, `kode_organisasi`, `kode_program`, `angkatan`, `kode_kurikulum`, `year`, `term`, `status_akademis`, `status_administrasi`, `max_credits_from_program`, `status` (`kode_status`, `nama_status_id`), `batas_sks`, `ip_terakhir`, `total_sks`, `nclass`, `daftar_mata_kuliah[]` (`kode_mata_kuliah`, `nama_mata_kuliah_id`, `nama_mata_kuliah_en`, `is_special`, `jumlah_sks`, `kode_kelas_mata_kuliah`, `nama_kelas_mata_kuliah`, `jenis_kelas`, `waktu_isi`, `is_dropped`, `nama_organisasi_id`) |
| `GET /akademik/api/course-plan/print-data?current_term=&current_year=&id_number=&org_code=` | `student` (`student_number`, `name`, `year`, `term`, `counselor_name`, `counselor`), `course_plan[]` (`course_code`, `curr_code`, `course_name_id`, `credit`, `class_code`, `class_name`, `class_type`, `status`, `special_flag`, `dropped_flag`) |
| `POST /akademik/api/v1/history/by-term` | `data[].classes[]`: `id_transfer`, `year`, `term`, `class_code`, `status`, `irs_str_code`, `fl_drop`, `edom`, `course_code`, `curr_code`, `f_score`, `sks`, `l_score`, `quality`, `value`, `class_name`, `course_name_id`, `course_name_en`, `credit`, `special_course_flag`, `irs_status_id`, `done`, `show_score` |

### C. Kalender Akademik, Jadwal, Presensi & Berita
| Method & Endpoint | Field Kunci JSON (`data`) |
|---|---|
| `GET /akademik/api/v1/academic-calendar/future-periods?org=&term=&year=` | Array `{ periode, term, year }` |
| `GET /akademik/api/v1/academic-calendar/enhanced?org=&source=&term=&year=` | Array `{ term, kdorg, tahun_ajaran, code, type_id, type_en, desc, start, end, nday, leftdays, orgname_id, orgcode }` |
| `GET /akademik/api/jenis-event` | Array `{ kd_event, keterangan, keterangan_ing, flag_override, active }` |
| `GET /akademik/api/v1/class/period` | Array `{ year, term, period, code }` |
| `GET /akademik/api/v1/shared/all-periods` | Array `{ year, term, period, value }` |
| `GET /akademik/api/v1/class/table?lang=&term=&type=&year=` | Array `{ classcode, classname, classlang, coursecode, currcode, orgcode, coursename, forterm, sks, special, periods, dates_rooms, lecturers }` |
| `GET /akademik/api/examination/schedule?periode=` | `{ internals[], externals[] }` (`id`, `class_code`, `class_name`, `course_name_id`, `course_code`, `room_code`, `room`, `date`, `raw_date`, `t0`, `t1`, `type_code`, `type`, `source`) |
| `GET /akademik/api/student-attendance/attendance-periods` | Array `{ term, year }` |
| `GET /akademik/api/student-attendance/enrolled-classes` (`?term=&year=`) | Array `{ class_code, class_name, course_code, course_name, course_name_en, hide_lecturer, lecturers, sks }` |
| `POST /akademik/api/berita/berita-user-org` | Array `{ id, tanggal, tanggal_akhir, scope, title, content, username, flag_mhs }` |

### D. Endpoint yang Dieksklusi
- `POST /akademik/api/notifications` — memiliki `metadata.details.user_agent` di respons JSON-nya (dieksklusi).

---

## 5. Peta Integrasi ke SceleFlow

### Tier 1 — Siap Diintegrasikan Sekarang (Nilai Tinggi, Perubahan Terukur)

#### 1. Eliminasi Heuristik SKS, Semester Aktif & Audit Sem-1 (`Lihat IRS`)
- **Masalah SceleFlow saat ini**:
  - `apps/api/app/services/rubric.py` (`infer_default_fasilkom_credits`) dan `apps/api/app/services/scele_adapter.py` (`detect_current_semester`, `is_pre_semester_non_credit_course`, `is_standard_fasilkom_semester1_course`, `extract_course_code`) masih mengandalkan pola teks/regex untuk menebak SKS dan memisahkan matkul reguler vs *Kelas Materi*.
- **Solusi dengan SLCM**:
  - Ambil daftar resmi `daftar_mata_kuliah` (`kode_mata_kuliah`, `jumlah_sks`, `nama_kelas_mata_kuliah`, `is_dropped`, `batas_sks`, `year`, `term`) dari `/akademik/api/course-plan/me/summary`.
  - Kunci `credits` (SKS resmi), `semester_label`, `is_current_semester`, dan status `Kelas Materi` (`is_excluded = 1` jika bukan matkul IRS / berstatus drop) secara akurat.

#### 2. Nilai Resmi KHS & Riwayat IPK Multi-Semester (`Riwayat` + `Ringkasan`)
- **Masalah SceleFlow saat ini**:
  - `apps/api/app/services/sync_service.py` (`_run_scele_sync`) menimpa `numeric_score`, `letter_grade`, dan `grade_point` menggunakan rata-rata gradebook SCELE setiap kali sinkronisasi berjalan.
  - `apps/web/src/routes/all-time.tsx` hanya bisa menghitung IPK kumulatif dari matkul lokal/SCELE yang tersedia.
- **Solusi dengan SLCM**:
  - Hydrate nilai final (`f_score`, `l_score`, `quality`, `value`) dari `POST /akademik/api/v1/history/by-term` serta ringkasan resmi (`jml_sks`, `sks_block`, `status`, `statistics`, `supervisor`) dari `/akademik/api/student-summary/*`.
  - Tandai sumber nilai sebagai `grade_source = 'slcm_official'` agar sinkronisasi SCELE hanya memperbarui breakdown kuis/lab/tugas (`lms_grade_items_json`) dan daftar tugas tanpa menimpa nilai final resmi.
  - Di frontend: tampilkan badge **`Resmi SLCM`** vs **`Estimasi SCELE`** pada `apps/web/src/routes/gpa.tsx`, tampilkan `IPK Resmi` + `Total SKS Lulus` + distribusi nilai huruf di `apps/web/src/routes/all-time.tsx`, dan perkuat ringkasan term aktif di `apps/web/src/routes/index.tsx`.

#### 3. Milestone Kalender Akademik Resmi (`Kalender Akademik`)
- Simpan event dari `/akademik/api/v1/academic-calendar/enhanced` ke tabel khusus sehingga batas waktu IRS, Add/Drop, UTS/UAS, dan batas pengisian nilai tampil sebagai banner pengingat terpisah di `apps/web/src/routes/assignments.tsx` (tanpa mencampur persentase progres tugas SCELE).

#### Rancangan Teknis Backend (`apps/api/app/`)
1. **Penambahan Kolom di `courses` (`apps/api/app/db.py`)**:
   - `grade_source` (`'manual' | 'lms' | 'rubric' | 'slcm_official'`), `slcm_course_code`, `slcm_class_code`, `slcm_class_name`, `slcm_term_year`, `slcm_term`, `slcm_irs_status`, `slcm_is_dropped`, `slcm_edom_done`, `slcm_official_score`, `slcm_official_letter`, `slcm_quality`, `slcm_value`, `slcm_synced_at`.
2. **Tabel Baru di `apps/api/app/db.py`**:
   - `slcm_profiles` (NPM, prodi, angkatan, status akademis, `batas_sks`, `total_sks_irs`, `ip_terakhir`, `supervisors_json`, `statistics_json`, `statuses_json`).
   - `slcm_class_schedules` (jadwal kuliah & kelas dari `v1/class/table` + `enrolled-classes`).
   - `slcm_exam_schedules` (jadwal UTS/UAS & ruang dari `examination/schedule`).
   - `slcm_calendar_events` (kalender akademik dari `v1/academic-calendar/enhanced`).
3. **Skema & Endpoint API (`apps/api/app/schemas.py` & `routers/slcm.py`)**:
   - Tambah `POST /api/slcm/import`, `GET /api/slcm/status`, `GET /api/slcm/summary`, `DELETE /api/slcm/disconnect`.
   - **Aturan Rekonsiliasi SLCM <-> SCELE** (menghindari baris matkul ganda):
     1. Cocokkan `(UPPER(slcm_course_code), slcm_term_year, slcm_term)` -> `(UPPER(code), semester_label)` -> nama ternormalisasi (`clean_course_name`).
     2. Perbarui `_run_scele_sync` di `apps/api/app/services/sync_service.py` agar juga mencocokkan `code`/`name` terhadap baris yang sudah diimpor dari SLCM lalu mengikat `lms_course_id`, sekaligus melarang penimpaan nilai saat `grade_source == 'slcm_official'`.
     3. Jaga aturan yang sama pada `update_course` di `apps/api/app/routers/courses.py`.

---

### Tier 2 — Fase Berikutnya (Widget & Tab Baru)

1. **Tab Baru `/schedule` (`Jadwal & Presensi`) di `apps/web/src/routes/__root.tsx`**:
   - **Jadwal Kuliah Mingguan** (`/akademik/api/v1/class/table` -> hari, jam, ruang, dosen pengampu).
   - **Jadwal Ujian** (`/akademik/api/examination/schedule` -> tipe UTS/UAS, tanggal, waktu, ruang) dengan pengingat otomatis pada ikon lonceng notifikasi `__root.tsx`.
   - **Presensi Perkuliahan** (`/akademik/api/student-attendance/enrolled-classes`).
2. **Info Pembimbing Akademis & Berita Kampus**:
   - Menampilkan `Pembimbing Akademis` & `Status Akademis` di kartu akun (`apps/web/src/routes/login.tsx` & popover profil `apps/web/src/routes/__root.tsx`).
   - Feed ringkas `Berita & Pengumuman` (`/akademik/api/berita/berita-user-org`) di beranda.
3. **UX Impor SLCM Satu Klik**:
   - Kartu/modal **"Impor Snapshot SLCM"** (mengikuti pola bersih `SceleActivationCard.tsx`) berisi tombol salin bookmarklet/snippet untuk dijalankan di sesi browser `slcm.ui.ac.id` pengguna atau jembatan ekstensi MV3 di masa depan.

---

### Tier 3 — Eksklusi (Tidak Diintegrasikan)

- **Endpoint ber-`user_agent`**: `POST /akademik/api/notifications`.
- **Spoofing `User-Agent` & Headless Browser**: Dilarang di backend; tidak memaksa scraping server-side jika ditolak `nginx`.
- **Data Finansial**: `/akademik/payment` (tagihan UKT/BOP, pembayaran).
- **Aksi Tulis / Mutasi Akademik**: Pengisian/ubah/drop IRS (`/akademik/pengisian-irs`, `add-irs`, `drop-irs`), pengiriman `EDOM`, atau ubah biodata — integrasi SLCM dibatasi strictly read-only.
