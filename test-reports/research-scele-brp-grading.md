# Riset Realitas SCELE / SSO UI / BRP / Penilaian — Grounding Evaluasi SceleFlow

**Task:** task-6 (Research SCELE SSO BRP grading reality) · **Tanggal riset:** 2026-12-09
**Workspace:** `C:\Users\lenovo\Downloads\project_ddp` · **Sifat:** riset web + baca kode app, **tanpa edit source**.

## Metode & keterbatasan (jujur soal akses)

- `web_search` (Tavily keyless) **gagal HTTP 429** di seluruh sesi (dicoba berulang) dan `web_fetch` error konfigurasi provider (*multiple usable web providers*). Keduanya tidak menghasilkan bukti.
- Bukti primer diambil lewat fetch langsung (`curl`/python) ke sumber resmi/publik, semuanya terverifikasi hidup pada 2026-12-09:
  - `https://scele.cs.ui.ac.id/` dan `/login/index.php` — halaman login SCELE.
  - `https://sso.ui.ac.id/cas2/login?service=...` dan probe `/cas2/serviceValidate` dengan tiket invalid.
  - Peraturan Rektor UI No. 1/2024 tentang Penyelenggaraan Program Sarjana (PDF di `eng.ui.ac.id`) — **sumber otoritatif utama skala nilai**.
  - Buku Pedoman Akademik Program Sarjana FMIPA UI (PDF di `sci-ui.id`) — pembanding level fakultas.
  - Contoh BRP UI: `BRP-Tugas-Akhir-1.pdf` di `physics.ui.ac.id`; "Ringkasan BRP-Buku Panduan MTI 2023" di `cs.ui.ac.id`.
  - WP REST API `cs.ui.ac.id/wp-json/wp/v2/media|search` untuk mencari BRP/pedoman publik Fasilkom (hasil negatif, lihat §3).
  - Klien publik third-party: `scele-cli` (Andrew4Coding/scele-cli), `ui-sso-message-board` (outrowed), SusunJadwal backend (ristekoss — sistem mahasiswa Fasilkom UI), listing Sceless di Chrome Web Store.
  - `https://siasisten.cs.ui.ac.id/login` — sistem asisten lab Fasilkom.
- `www.ui.ac.id` di belakang bot-wall (F5 TS challenge) untuk klien riset ini — halaman pedoman di domain utama tidak bisa diambil; PDF peraturan di subdomain fakultas (`eng.ui.ac.id`, `sci-ui.id`) bisa. Wayback CDX sedang *Temporarily Offline* (teramati langsung) sehingga arsip URL tidak bisa dipakai.
- Kode app yang dibaca penuh: `apps/api/app/services/gpa.py`, `rubric.py`, `sso_ui.py`, `scele_adapter.py` (bagian relevan), `demo_account.py` (bagian rubrik demo), `packages/shared/src/gpa.ts`, `rubric.ts`. Semua referensi `file:line` merujuk ke file-file ini di workspace.
- Laporan saudara yang sudah ada dipakai sebagai cross-check silang (bukan sebagai bukti primer): [research-kurikulum-journey.md](research-kurikulum-journey.md), [research-akademik-sistem.md](research-akademik-sistem.md), [persona-student-evaluation.md](persona-student-evaluation.md), [static-audit.md](static-audit.md).

**Definisi verdict tabel mismatch (§5):** `MATCH` = nilai/konsep app cocok dengan sumber otoritatif/publik terverifikasi. `MISMATCH` = app bertentangan dengan sumber terverifikasi (termasuk konflik app-vs-app dan konsep app yang tidak ada di dunia nyata bila disajikan sebagai resmi). `UNVERIFIED` = tidak ditemukan sumber otoritatif publik yang membenarkan/menolak — **jangan dianggap benar**, hanya belum bisa dibuktikan.

**Headline:** Skala huruf & bobot app **MATCH persis** dengan Peraturan Rektor UI 1/2024. Bobot per-komponen preset BRP app **tidak ada sumber publik yang bisa memverifikasi** (BRP Fasilkom S1 tidak dipublikasikan) — semua `UNVERIFIED`, ditambah satu anomali serius: preset DDP1 berjumlah **105%**, dan rubrik demo di `demo_account.py` berbeda dari preset untuk matkul yang sama.

---

## 1. Realitas SCELE (`scele.cs.ui.ac.id`)

### 1.1 Identitas: Moodle LMS Fasilkom UI di production

- Halaman login SCELE (fetch langsung 2026-12-09) berjudul *"SCELE Fakultas Ilmu Komputer Universitas Indonesia: Log in to the site"*, meta keywords `moodle, SCELE Fakultas Ilmu Komputer Universitas Indonesia`, server `Apache`, cookie sesi `MoodleSession` — ciri khas instalasi Moodle, bukan LMS custom. URL: https://scele.cs.ui.ac.id/login/index.php
- `scele-cli` (klien CLI komunitas untuk SCELE) mendeskripsikan dirinya: *“Command-line client for SCELE (https://scele.cs.ui.ac.id), the Moodle instance of Fakultas Ilmu Komputer, Universitas Indonesia.”* — https://github.com/Andrew4Coding/scele-cli
- Listing Sceless (ekstensi browser UI-redesign SCELE) juga menyatakan SCELE adalah *“Moodle-based LMS at Universitas Indonesia's Faculty of Computer Science”* dan ekstensi ini *“designed exclusively for scele.cs.ui.ac.id”* — https://chromewebstore.google.com/detail/sceless/obdcjcajopoecdcenonmkfobobfpahcn

### 1.2 Apa yang hidup di SCELE (per matkul)

Peta resmi modul Moodle → pengalaman mahasiswa, dari dokumentasi web-service `scele-cli` (https://raw.githubusercontent.com/andrew4opensource/scele-cli/main/ENDPOINTS.md) dan listing Sceless:

| Aktivitas mahasiswa | Modul Moodle | Bukti |
|---|---|---|
| Materi pertemuan (slides, bacaan, video) | `resource` / `folder` / `url`, `page`, `lesson`, H5P/SCORM | scele-cli: `resources` = modules `resource`/`folder`/`url` dari `core_course_get_contents` |
| Pre-class quiz / kuis mingguan | `mod_quiz` | scele-cli `quizzes`: `mod_quiz_get_quizzes_by_courses` + attempts + best grade; Sceless: "Quiz Review" |
| Pengumpulan tugas / lab / TM | `mod_assign` | scele-cli `assignments`: `mod_assign_get_assignments`, `mod_assign_get_submission_status` |
| Nilai per komponen (kuis, lab, tugas, UTS, UAS…) | Gradebook (`gradereport`) | scele-cli `grades`: `gradereport_user_get_grade_items`; `grade-summary` membaca bobot dari `weightformatted` |
| Pengumuman dosen | Forum khusus berita (`news`) | scele-cli `announcements`: `mod_forum_get_forums_by_courses` (course 1, type `news`); Sceless: "Announcements" |
| Forum diskusi kelas | `mod_forum` | scele-cli `forums`/`thread`/`post`/`reply` |
| Deadline lintas matkul, kalender | Kalender Moodle | scele-cli `deadlines`/`calendar`: `core_calendar_get_action_events_by_timesort`; Sceless: dashboard "upcoming deadlines" + "Tasks calendar" |
| Notifikasi | `message_popup` | scele-cli `notifications`: `message_popup_get_popup_notifications` |

Artinya listing fitur inti SceleFlow (sinkron materi/tugas/kuis/nilai per komponen) memang memetakan modul nyata SCELE — bukan fiksi. Adapter app memakai fungsi WS yang sama: `core_course_get_categories`, `core_enrol_get_users_courses`, `mod_assign_get_assignments` (`scele_adapter.py:1229`), `mod_quiz_get_quizzes_by_courses` (`:1246`), `mod_assign_get_submission_status` (`:1460`), `mod_quiz_get_user_attempts` (`:1488`), `gradereport_user_get_grade_items` (`:1569`), `core_calendar_get_action_events_by_timesort` (`:1355`).

### 1.3 Pengalaman harian mahasiswa (inferensi terlabel dari bukti di atas)

- **Per matkul, per minggu:** buka halaman kursus SCELE masing-masing (6+ matkul semester 1) untuk (a) mengerjakan pre-class quiz sebelum jam kuliah, (b) mengunduh materi, (c) mengumpulkan tugas/lab sebelum tenggat, (d) membaca pengumuman/forum. Tidak ada satu halaman lintas-matkul bawaan Moodle yang setara "deadline semua matkul" — itulah sebabnya scele-cli dan Sceless sama-sama membangun agregasi lintas kursus (`today`, `deadlines --days 14` "across ALL courses"; Sceless dashboard + tasks calendar). Ini pain point nyata yang divalidasi dua alat komunitas independen.
- **Nilai terlihat per item gradebook**, bukan satu angka akhir sampai akhir semester; mahasiswa menaksir sendiri "nilai saya sekarang berapa" dari item-item itu — celah yang coba diisi fitur rubrik/proyeksi SceleFlow (valid sebagai *estimasi*, lihat §3.4 soal status projected).
- **UTS/UAS sering terbagi item** di gradebook (mis. pola nama "UTS Bag A/B" yang ditangani parser app di `rubric.py:668-670`) dan tugas lab masuk sebagai banyak item `assign` terpisah — sesuai model sub-item app. Kebijakan penggabungan bagian ujian adalah kebijakan dosen per kelas (BRP), bukan standar Moodle (lihat §3.3).
- Sistem praktikum/asisten lab berjalan **terpisah dari SCELE**: `https://siasisten.cs.ui.ac.id/login` hidup dan berjudul *"Sistem Informasi Asisten"* dengan login *"Username SSO UI / NPM"* plus tombol *"Login dengan Keycloak"* (SSO UI) — fetch langsung 2026-12-09. Artinya untuk sebagian matkul, data lab (presensi/penilaian asisten) bisa berada di SIasisten, bukan (hanya) di gradebook SCELE. App tidak punya integrasi SIasisten sama sekali (grep `siasisten` di `apps/` = 0 hasil) — lihat baris mismatch §5.

### 1.4 Token/API: cara mahasiswa (dan alat pihak ketiga) mengakses SCELE

- Browser biasa memakai sesi cookie `MoodleSession`. Akses programatik memakai **Moodle Web Services token**, yang dimint per akun:
  - Mint: `POST /login/token.php` dengan `username`, `password`, `service=moodle_mobile_app` → `{token}` lalu verifikasi `core_webservice_get_site_info` (scele-cli ENDPOINTS.md, persis).
  - Panggil: `POST /webservice/rest/server.php` dengan `wstoken`, `wsfunction`, `moodlewsrestformat=json`.
  - App mengimplementasikan persis ini: konstanta `MOODLE_MOBILE_SERVICE = "moodle_mobile_app"` (`scele_adapter.py:20`), POST ke `/login/token.php` (`:888-895`), endpoint WS (`:735-741`). **MATCH**.
- **Keterbatasan yang dihadapi mahasiswa/alat:**
  1. *Mahasiswa normal tidak pernah melihat token.* Alat pihak ketiga harus meminta kredensial SCELE sekali. Sceless menyatakannya eksplisit: *"It requires you to log in with your SCELE credentials (username and password) once. Your credentials are never stored, only the Moodle Web Service token is saved locally in your browser."* Konsekuensi keamanan inheren untuk semua klien token (termasuk SceleFlow): token ekuivalen kredensial sesi API sampai kedaluwarsa/dicabut.
  2. *Fungsi yang tersedia dibatasi service* (`moodle_mobile_app` = service bawaan Moodle Mobile). App mengantisipasi `invalidtoken`, `invalidtokenexpired`, `servicenotavailable` (`scele_adapter.py:22-28`) dan melempar `SceleAuthError` "Token sesi SCELE kedaluwarsa…" (`:773-777`) — memang perilaku nyata Moodle WS.
  3. *Bobot kategori & total akhir* tidak selalu eksplisit: scele-cli menghitung ringkasan berbobot lokal dari `weightformatted` — artinya nilai mentah per item + bobot format tersedia, tetapi **agregasi akhir (natural vs weighted mean, drop lowest, dll.) adalah konfigurasi gradebook per kursus**, bukan konstanta. Siapa pun yang menghitung "nilai akhir" di luar Moodle (termasuk SceleFlow) sedang meniru/ menaksir konfigurasi itu.
  4. *File* diunduh via URL `pluginfile.php` ber-token (`?token=…&forcedownload=1`, scele-cli) — tautan materi tanpa token tidak bisa diambil API.
- **Login SCELE ≠ SSO UI.** Halaman login yang diambil langsung hanya berisi form lokal username/password + "Forgotten your username or password?" — **tidak ada tautan CAS/SSO/OAuth/SAML** (pemeriksaan konten halaman, 2026-12-09). Jadi akun SCELE adalah akun Moodle lokal Fasilkom (disinkronkan dari data mahasiswa), terpisah dari SSO UI CAS di §2. Desain app yang menjalankan dua flow autentikasi terpisah (SSO untuk identitas + login SCELE untuk token) sesuai realitas ini.

---

## 2. SSO UI CAS (`sso.ui.ac.id/cas2`)

### 2.1 Endpoint & flow terverifikasi langsung

Fetch langsung 2026-12-09:

- `GET https://sso.ui.ac.id/cas2/login?service=https%3A%2F%2Fwww.ui.ac.id%2F` → **200**, `<title>SSO UI</title>`, header `Set-Cookie: JSESSIONID=…; Path=/cas2/; Secure; HttpOnly`, `X-Frame-Options: DENY`, CSP `frame-ancestors none`.
- Form login: `<form id="fm1" class="login" action="/cas2/login;jsessionid=…?service=…" method="post">` dengan field `username`, `password`, dan hidden `lt` (nilai `LT-…`, 38 char), `execution` (`e1s1`), `_eventId` (`submit`).
- Probe validasi: `GET /cas2/serviceValidate?service=<service>&ticket=ST-0-invalid` → **HTTP 200** XML:
  ```xml
  <cas:serviceResponse xmlns:cas='http://www.yale.edu/tp/cas'>
    <cas:authenticationFailure code='INVALID_TICKET'>ticket 'ST-0-invalid' not recognized</cas:authenticationFailure>
  </cas:serviceResponse>
  ```
  Penting: kegagalan tiket tetap HTTP 200 dengan XML failure — parser app menangani cabang ini dulu (`sso_ui.py:206-218`) sebelum sukses. **MATCH**.

Flow standar CAS 2.0 yang dikonfirmasi ketiga sumber (live + dua klien publik §2.2): browser diarahkan ke `/login?service=<callback>` → setelah login CAS me-redirect ke `<callback>?ticket=ST-…` → server aplikasi memanggil `/serviceValidate?service=<harus identik>&ticket=…` → XML `cas:authenticationSuccess` berisi `cas:user` + `cas:attributes`.

### 2.2 Dua endpoint: `/cas2` (dev) vs `/cas` (production whitelist)

Klien publik `ui-sso-message-board` (https://github.com/outrowed/ui-sso-message-board) mendokumentasikan eksplisit di README-nya:

- `https://sso.ui.ac.id/cas2` adalah endpoint development/default; saat riset itu ditulis ia menerima service URL domain arbitrer tanpa whitelist yang tampak. SusunJadwal (sistem RISTEK Fasilkom) juga memakai ini — dikonfirmasi di konfigurasi SusunJadwal: `SSO_UI_URL = "https://sso.ui.ac.id/cas2/"` (`app/__init__.py` di https://github.com/ristekoss/susunjadwal-backend).
- `https://sso.ui.ac.id/cas` adalah endpoint production yang memvalidasi service URL terhadap whitelist; service harus didaftarkan ke admin UI, hosting di `*.ui.ac.id` saja tidak cukup.

App default ke cas2 dan bisa dioverride env `SSO_CAS_BASE_URL` (`sso_ui.py:23-26`) — **MATCH untuk pengujian**, tetapi status registrasi callback SceleFlow ke `/cas` production bersifat **UNVERIFIED** (tidak ada bukti publik; dari luar tidak bisa dibuktikan tanpa kredensial).

### 2.3 Atribut CAS — verifikasi terhadap `sso_ui.py`

Parser app membaca (regex fallback `sso_ui.py:184-195`; parser XML utama `:243-254`):

| Atribut app | Ada di klien publik terverifikasi? |
|---|---|
| `user` (username SSO) | Ya — `cas:user` di kedua klien publik |
| `nama` → fallback `ldap_cn` | Ya — ui-sso-message-board: `attributes["cas:nama"] \|\| attributes["cas:cn"]`; SusunJadwal memakai `ldap_cn` sebagai nama lengkap (`app/services/auth/auth.py`: `full_name = sso_profile['attributes']['ldap_cn']`) |
| `npm` | Ya — SusunJadwal: `attributes["npm"]`, divalidasi 10 digit numerik, batch dari 2 digit pertama |
| `kd_org` | Ya — SusunJadwal: `attributes["kd_org"]` (kode fakultas/prodi, mis. pola `"04.00.01.01"`), dipakai untuk enrich faculty/study_program via `sso/additional-info.json` |
| `study_program` | Ya — SusunJadwal memakai `attributes["study_program"]` |
| `peran_user` → fallback `peran` | **Tidak teramati** di dua klien publik — UNVERIFIED |
| `fakultas` | **Tidak teramati sebagai atribut CAS**; SusunJadwal *menurunkan* faculty dari `kd_org` via JSON lokal, bukan dari atribut — UNVERIFIED sebagai nama atribut |

Sumber: SusunJadwal `sso/utils.py` (`authenticate`: verify ticket → `kd_org` enrich), `sso/cas.py` CASClientV2 (`serviceValidate`, parse `user`/`attributes`), `app/services/auth/auth.py`; ui-sso-message-board `core/src/routes/auth.ts`. URL: https://github.com/ristekoss/susunjadwal-backend , https://github.com/outrowed/ui-sso-message-board

Nuansa penting dari SusunJadwal: atribut **tidak selalu lengkap** — bila `npm`/`study_program`/`kd_org` tidak ada, SusunJadwal menjalankan *auth completion flow* (mahasiswa mengisi NPM + kd_org manual). Parser app bersifat opsional (semua atribut boleh `None`, hanya `user` wajib — `sso_ui.py:228-234`), jadi perilaku ini kompatibel.

### 2.4 Direct-credential flow app vs form CAS live

`authenticate_sso_ui_credentials` (`sso_ui.py:346-416`) men-scrape halaman login CAS, mengambil hidden `lt` + `execution`, POST `username/password/lt/execution/_eventId=submit`, menangkap `ticket` dari header redirect 302, lalu memvalidasi via `serviceValidate`. Fetch live di §2.1 membuktikan keempat nama field dan nilai `_eventId=submit` persis ada di form production cas2 saat ini, dan klien httpx yang sama dipakai untuk GET→POST sehingga cookie `JSESSIONID` (Path=/cas2/) ikut — termasuk `;jsessionid=` pada action form yang di-resolve via `urljoin` (`sso_ui.py:298-319`). **Struktur MATCH.**

Catatan kerapuhan (bukan mismatch): ini jalur non-standar dibanding redirect browser (klien publik memakai redirect + callback). Deteksi gagal-login app heuristik (`_has_cas_failure_marker`, `sso_ui.py:322-343`: cari class `errors`/`authenticationFailure`/kata "salah|credentials") dan semua exception ditelan menjadi `None` (`:415-416`) — perubahan redaksional halaman CAS bisa membuat flow ini gagal diam-diam. Logout app memakai `/logout?url=…` (`sso_ui.py:93-96`) — cocok dengan `CASClientV2.logout_redirect_param_name = 'url'` di `sso/cas.py` SusunJadwal dan repo ui-sso (`/logout?url=`). **MATCH**.

---

## 3. BRP & rubrik: apa yang resmi, apa yang tidak bisa diverifikasi

### 3.1 Apa itu BRP

- **BRP = Buku Rancangan Pengajaran** mata kuliah (judul kontemporer UI; istilah lama RPS = Rencana Pembelajaran Semester). Contoh resmi UI: *"BUKU RANCANGAN PENGAJARAN (BRP) MATA KULIAH Tugas Akhir … Universitas Indonesia"* (https://physics.ui.ac.id/wp-content/uploads/2025/08/BRP-Tugas-Akhir-1.pdf).
- Dasar hukumnya: **Peraturan Rektor UI No. 1/2024, Pasal 37 ayat (4)**: *"Bentuk dan penilaian Evaluasi Hasil Belajar diatur di dalam Buku Rancangan Pengajaran (BRP) Mata Kuliah."* (p.29 PDF PR 1/2024). Pedoman FMIPA mengulang kalimat yang sama (§3.19 ayat 4, p.64).
- Isi BRP (contoh Fisika UI): CPL Program Studi → CPMK mata kuliah → Sub-CPMK per pertemuan; tabel *Rencana Pembelajaran* per pertemuan berisi Sub-CPMK, Penilaian (Indikator + Teknik dan Kriteria), Metode Pembelajaran, Materi, dan **Bobot Penerapan (%)**; dilanjutkan *Rekapitulasi Bobot Penerapan Sub-CPMK* (bobot per sesi = bobot ÷ frekuensi) dan *Rancangan Tugas dan Latihan*.
- Di Fasilkom, dokumen BRP publik yang ditemukan hanya untuk MTI (pasca-sarjana): *"Ringkasan BRP-Buku Panduan MTI 2023"* — berisi deskripsi mata kuliah + referensi + metode (termasuk *"forum discussion via Scele"*, praktikum) **tanpa tabel bobot**. https://cs.ui.ac.id/wp-content/uploads/2023/09/Ringkasan-BRP-Buku-Panduan-MTI-2023.pdf

### 3.2 Penilaian menurut Peraturan Rektor (tanpa tabel bobot universal)

PR UI 1/2024 Pasal 38 ayat (4)–(10) (p.30):

- Penilaian berbentuk **formatif** (sebelum akhir pembelajaran: memantau, umpan balik, memperbaiki proses) dan **sumatif** (di akhir: dasar kelulusan, mengacu CPL).
- Sumatif dilakukan dalam bentuk *ujian tertulis, ujian lisan, penilaian proyek, penilaian tugas, uji kompetensi, dan/atau bentuk penilaian lain yang sejenis*.
- Mekanisme ditetapkan UI, disosialisasikan ke mahasiswa.

**Tidak ada** daftar komponen wajib maupun rentang bobot per jenis matkul (teori vs lab) di PR maupun pedoman fakultas yang ditemukan. Kategori app — `kuis, tugas, kelompok, praktikum, uts, uas, partisipasi, lainnya` (`packages/shared/src/rubric.ts:4-13`; cerminan Python dipakai di pencocokan grade item `rubric.py:719-845`) — adalah **kelas komponen yang masuk akal** terhadap bentuk formatif/sumatif di atas dan modul Moodle nyata (§1.2), tetapi bobotnya selalu per-BRP/per-kelas.

### 3.3 Hasil pencarian negatif: bobot BRP S1 Fasilkom tidak publik

Pencarian WP REST API `cs.ui.ac.id/wp-json/wp/v2/media|search` (2026-12-09) untuk `BRP`, `Pedoman Akademik`, `Rencana Pembelajaran`, `CSGE601020`, `Matdis`, `Kalkulus`, `PSD`, `Pengantar Sistem Digital` menghasilkan hanya: ringkasan BRP MTI di atas + gambar/xlsx MOOC lama. **Tidak ditemukan BRP PDF S1 Fasilkom mana pun yang memuat bobot komponen.** BRP S1 tampaknya dibagikan per kelas lewat SCELE/dosen, tidak dipublikasikan sebagai dokumen terbuka. (Wayback tidak bisa membantu saat ini — offline.)

Konsekuensi: **seluruh angka bobot preset app tidak dapat diverifikasi dari sumber otoritatif publik.** Ini bukan berarti salah — preset bisa saja disalin dari BRP resmi yang dipegang penulis (riwayat git menunjukkan commit *"fix: … Matdis BRP, single UTS/UAS, practice filter"* `2289fc7` dan *"feat: add BRP /gpa rubrics…"* `1a81a3c`, mengindikasikan pemodelan dari dokumen kelas nyata). Tetapi tanpa dokumen publik, verdict yang jujur adalah `UNVERIFIED` untuk setiap bobot (lihat tabel §5).

### 3.4 Konsep app vs konsep nyata: `projected`, `accumulated`, `maxScoreCap`

- Skema app mengenal `gradeMode: projected | accumulated | manual` (`rubric.ts:19-23`) dan `maxScoreCap` default 100 (`rubric.ts:50`); semua preset memakai `projected` + cap 100 (mis. `rubric.py:21-22`). Evaluator menghitung: `accumulatedScore = min(cap, rawAccumulated)` dan `projectedScore = min(cap, rawAccumulated/gradedWeight × min(totalWeight, cap))`; mode menentukan effective score (`rubric.py:1163-1176`, cermin TS `rubric.ts:1123-1136`).
- Konsep-konsep ini **bukan konsep UI/Moodle/BRP**: BRP menetapkan bobot final yang berjumlah 100%; gradebook Moodle mengagregasi menurut konfigurasi kategori kursus. *Projected* adalah alat peramalan app (ekstrapolasi bobot tergradasi ke bobot penuh) — berguna, tetapi bila ditampilkan tanpa label "estimasi", ia menyamar sebagai nilai resmi. **MISMATCH semantik** (bukan mismatch aritmetika).
- Anomali terkait: preset `ddp1` berbobot **10+10+15+30+40 = 105** dengan label eksplisit *"BRP DDP 1 (105%)"* (`rubric.py:393`, `rubric.ts:445`), lalu `maxScoreCap: 100` memotongnya. BRP menurut template UI berjumlah 100% (rekapitulasi bobot penerapan). 105% bisa berarti "bonus 5%" di BRP kelas tertentu — atau kesalahan salin. Tanpa BRP publiknya, perlakukan sebagai **UNVERIFIED dengan bendera anomali**. Efek komputasinya nyata: mahasiswa bisa saja melihat proyeksi terpotong cap 100 padahal komponennya memang dij jumlahkan >100 di kelas.
- *UTS/UAS tunggal vs multi-bagian:* app memaksa komponen UTS/UAS menjadi satu skor (`isSingleItemExamComponent`, `rubric.py:656-659`; penggabungan item Bag A/B dengan rasio skor mentah `sum/sumMax`, fallback rata-rata persen `:894-939`; diterapkan `:957-966`). Gradebook Moodle memang sering memecah ujian menjadi item bagian — jadi *penanganan* multi-item itu realistis — tetapi apakah dosen menggabungkan dengan jumlah mentah vs rata-rata adalah kebijakan BRP kelas: **UNVERIFIED**.
- *Rata-rata sub-item:* untuk komponen multi-item, aplikasi menghitung rata-rata dan — dalam mode accumulated — item belum dinilai berperan nol (`sum/totalCount`, `rubric.py:1074-1078,1154`; TS `rubric.ts:1011-1014,1109`). Moodle mendukung beberapa agregasi kategori (mean of graded, weighted, drop lowest…), jadi asumsi "belum dinilai = 0" maupun "abaikan" (projected app) sama-sama mungkin, tergantung konfigurasi kelas: **UNVERIFIED** per kursus.
- *Keaktifan/partisipasi & presensi:* PR 1/2024 Pasal 40 ayat (4) (p.33): mahasiswa aktif yang tidak memenuhi *jumlah minimal kehadiran* diberi kode **T** dan diperhitungkan di IPS dengan bobot 0 — tetapi **persentase minimumnya tidak ditetapkan PR** (level fakultas/matkul; laporan saudara menemukan hal sama dan menandai angka "75%" yang beredar sebagai tidak bersumber resmi). Pedoman FMIPA (p.67) mengutip SK Rektor 012A/SK/R/UI/2007: absen tanpa keterangan >25% dari jadwal → tidak boleh ikut UAS. Jadi gerbang kehadiran itu nyata, tetapi *bobot* keaktifan sebagai komponen % (mis. 5% di rubrik demo app, §5) adalah kebijakan kelas — **UNVERIFIED** sebagai konstanta.
- *Frekuensi* (pre-class quiz 12×, lab 10×, in-class 7× pada preset): tidak ada standar publik; flipped-class pre-quiz memang pola umum Fasilkom, tetapi frekuensi resmi per kelas hanya ada di BRP:SCELE kelas tersebut — **UNVERIFIED**.

### 3.5 Konflik internal app: dua "BRP" untuk matkul yang sama

Selain preset (`RUBRIC_PRESETS`), `demo_account.py` menanam rubrik demo yang **berbeda** untuk matkul yang sama (dan selalu menambah Keaktifan 5%):

| Matkul | Preset (`rubric.py`) | Demo (`demo_account.py`) |
|---|---|---|
| DDP 1 | Lab 10, Kuis 10, TP Akhir 15, UTS 30, UAS 40 = **105** (`:24-68`) | Lab 15, Kuis 10, TP&Proyek 15 (4×), UTS 25, UAS 30, Keaktifan 5 = **100** (`:34,58,72,86,95,104`) |
| Matdis 1 | Pre-quiz 12, Partisipasi/In-Post 28, UTS 30, UAS 30 = 100 (`:76-111`) | Pre-quiz 15 (8×), Kuis & In-Class 20, UTS 30, UAS 30, Keaktifan 5 = 100 (`:210,228,242,251,260`) |
| Kalkulus 1 | Tugas Ind 15, Tugas Kel 10, Kuis 15, UTS 30, UAS 30 (`:120-163`) | 15/10/15/25/30 + Keaktifan 5 (`:128,142,154,168,177,186`) |
| PSD | Lab 15, Tugas 10, Kuis 10, Proyek 15, UTS 25, UAS 25 (`:171-224`) | 15/10/10/10/25/25 + Keaktifan 5 (`:284,300,314,328,340,349,358`) |

Keduanya tidak bisa sama-sama "BRP resmi". Karena BRP asli tidak publik, konflik ini hanya bisa diputuskan oleh dokumen kelas — untuk evaluasi app, ini adalah **MISMATCH internal** yang harus diselesaikan penulis (satu sumber kebenaran + label sumber per preset).

---

## 4. Skala penilaian UI (konversi huruf, IP/IPS, IPK)

### 4.1 Tabel resmi — Peraturan Rektor UI No. 1/2024 Pasal 38

Sumber: https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf — Pasal 38 ayat (11) huruf dinyatakan sebagai `A, A-, B+, B, B-, C+, C, D, dan E` (p.30); ayat (12): ***"Nilai lulus minimal setiap mata kuliah dan Tugas Akhir adalah C."***; ayat (13) tabel konversi (p.31, OCR PDF agak berantakan urutan kolomnya tetapi seluruh pasangan angka-huruf-bobot terbaca):

| Rentang nilai angka | Huruf | Bobot |
|---|---|---|
| 85 – 100 | A | 4,00 |
| 80 – <85 | A- | 3,70 |
| 75 – <80 | B+ | 3,30 |
| 70 – <75 | B | 3,00 |
| 65 – <70 | B- | 2,70 |
| 60 – <65 | C+ | 2,30 |
| 55 – <60 | C | 2,00 |
| 40 – <55 | D | 1,00 |
| 0 – <40 | E | 0 |

Tabel **identik** muncul di Buku Pedoman Akademik Program Sarjana FMIPA UI §3.19 ayat (20) (p.65): https://sci-ui.id/wp-content/uploads/2025/01/ID-Buku-Pedoman-Akademik-Program-Sarjana-FMIPA-UI-2.pdf — termasuk pita D yang lebar (40–<55) dan E di bawah 40.

⚠️ **Perbedaan satu pasal yang harus dicatat:** pedoman FMIPA ayat (19) menyatakan nilai lulus minimal adalah **B**, sedangkan PR 1/2024 Pasal 38(12) menyatakan **C**. PR adalah regulasi tingkat universitas dan Pasal 37(3) mengikat evaluasi pada ketentuan UI *maupun* Fakultas — jadi fakultas dapat lebih ketat. Untuk Fasilkom, riset ini **tidak menemukan** pernyataan lulus-minimal di sumber publik Fasilkom; jangan kutip salah satu sebagai "aturan Fasilkom" tanpa dokumen fakultasnya. Yang pasti: ada gerbang lulus di bawah huruf tertentu, dan app **tidak memodelkannya** (§5).

### 4.2 IPS (IP semester) vs IPK (kumulatif)

PR 1/2024 Pasal 41 (p.33):

- Ayat (1): hasil tiap semester dinyatakan dengan **IPS**.
- Ayat (2): hasil akhir masa studi dinyatakan dengan **IPK**.
- Ayat (3): penghitungan IPS dikecualikan bagi matkul berkode **BS** (belum selesai) dan **I** (incomplete).
- Ayat (4): penghitungan IPK memperhitungkan semua matkul di UI dengan **nilai minimal C** (yaitu yang lulus) dari semester pertama sampai terakhir, kecuali BS dan I.
- Ayat (5): IPS/IPK hanya dihitung dari matkul berpenilaian indeks prestasi (huruf).
- Ayat (7): ketentuan lebih lanjut penghitungan diatur pedoman yang disahkan Rektor — yaitu rata-rata terbobot SKS per matkul berhuruf.

Pasal 40 (p.32–33) pelengkap: BS tidak dihitung dalam sks/IPS/IPK (ayat 1); I tidak dihitung di IPS dan **berubah menjadi E paling lambat 1 bulan** setelah batas pemasukan nilai (ayat 3); tidak memenuhi minimum kehadiran → kode **T**, diperhitungkan di IPS dengan bobot 0 (ayat 4); *mengulang matkul → nilai kelulusan berdasarkan nilai terakhir* (ayat 5).

Formula app (`calculateGpa`: total bobot = Σ SKS×bobot huruf ÷ Σ SKS tergradasi, dibulatkan 2 desimal — `gpa.py:111-144`, `gpa.ts:89-118`) cocok dengan konsep rata-rata terbobot SKS ini. Yang tidak dimodelkan app: eksklusi BS/I, kode T, gerbang lulus-minimal, dan aturan nilai-terakhir-untuk-mengulang (di layer GPA/shared). Perhitungan *required GPA* (`predictRequiredGpa`, `gpa.py:147-174`) adalah derivasi aritmetika app — benar secara matematis, bukan konsep resmi.

---

## 5. Tabel Mismatch App vs Realita

Referensi app: `gpa.py` = `apps/api/app/services/gpa.py`, `rubric.py` = `apps/api/app/services/rubric.py`, `sso_ui.py` = `apps/api/app/services/sso_ui.py`, `scele_adapter.py` = `apps/api/app/services/scele_adapter.py`, `demo_account.py` = `apps/api/app/services/demo_account.py`, `gpa.ts`/`rubric.ts` = `packages/shared/src/`. Preset TS identik dengan Python (diverifikasi pasangan barisnya; static-audit juga menemukan 35 bobot/35 ID identik — [static-audit.md](static-audit.md)).

| # | Komponen | Nilai app (file:line) | Nilai realita + sumber | Verdict |
|---|---|---|---|---|
| 1 | Set huruf A, A-, B+, B, B-, C+, C, D, E | `gpa.py:9-21`; `gpa.ts:1-11` | Huruf sama persis — PR 1/2024 Pasal 38(11) (https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf p.30) | **MATCH** |
| 2 | Bobot huruf A 4.0, A- 3.7, B+ 3.3, B 3.0, B- 2.7, C+ 2.3, C 2.0, D 1.0, E 0.0 | `gpa.py:11-21`; `gpa.ts:1-11` | Tabel identik — PR 1/2024 Pasal 38(13) p.31; FMIPA pedoman §3.19(20) p.65 (https://sci-ui.id/wp-content/uploads/2025/01/ID-Buku-Pedoman-Akademik-Program-Sarjana-FMIPA-UI-2.pdf) | **MATCH** |
| 3 | Ambang angka 85/80/75/70/65/60/55/40/0 (A/A-/B+/B/B-/C+/C/D/E) | `gpa.py:35-45`; `gpa.ts:27-37` | Rentang resmi sama, termasuk D 40–<55 & E <40 — PR 1/2024 Pasal 38(13) | **MATCH** |
| 4 | IP = rata-rata terbobot SKS atas matkul tergradasi, 2 desimal | `gpa.py:111-144` (inti `:139`); `gpa.ts:89-118` | IPS/IPK = rata-rata matkul berhuruf (PR Pasal 41); detail formula di pedoman Rektor (Pasal 41(7)) — konsep cocok, pembulatan 2 desimal pilihan app | **MATCH** |
| 5 | `predictRequiredGpa` (SKS mendatang untuk capai target IPK) | `gpa.py:147-174`; `gpa.ts:120-145` | Tidak ada konsep resmi; derivasi matematis murni | **UNVERIFIED** (alat app, bukan aturan UI) |
| 6 | Gerbang lulus minimal | **Tidak ada** — `resolveCourseGrade` mengembalikan huruf untuk skor berapa pun (`gpa.py:65-91`) | Lulus minimal **C** (PR Pasal 38(12)); pedoman FMIPA menyatakan **B** (§3.19(19)) — ber strata UI/fakultas; Fasilkom tidak ditemukan publik. Di bawah ambang = tidak lulus (wajib ulang), bukan sekadar bobot kecil di IPK | **MISMATCH** (omisi) |
| 7 | Kode khusus BS / I / T dalam hitung IPS-IPK | Tidak ditangani (`gpa.py`/`gpa.ts` hanya kenal gradePoint numerik) | BS & I dikecualikan; I→E setelah 1 bulan; T dihitung bobot 0 — PR Pasal 40(1),(3),(4) & 41(3) | **MISMATCH** (omisi) |
| 8 | Mengulang matkul: hanya nilai terakhir yang berlaku | Tidak ada logika dedup/retake di layer GPA (`gpa.py:111-144`) | PR Pasal 40(5): nilai kelulusan = nilai terakhir | **MISMATCH** (omisi di layer GPA/shared) |
| 9 | Preset `ddp1`: Lab 10 + Kuis 10 + TP Akhir (kelompok) 15 + UTS 30 + UAS 40 = **105**, cap 100 | `rubric.py:19-70`; label `BRP DDP 1 (105%)` `rubric.py:393`; TS `rubric.ts:69-120,445` | Tidak ada BRP DDP 1 publik yang bisa dicek; template BRP UI berjumlah 100% (BRP Fisika UI, rekapitulasi bobot). Aturan: bentuk & penilaian diatur BRP matkul — PR Pasal 37(4) | **UNVERIFIED** + anomali total 105% |
| 10 | Preset `matdis1`: Pre-Class Quiz 12 + Partisipasi & In/Post-Class 28 + UTS 30 + UAS 30 = 100 | `rubric.py:71-113`; `rubric.ts:121-163` | BRP Matdis 1 tidak publik (pencarian WP API cs.ui.ac.id nihil); pola komponen masuk akal vs PR Pasal 38(7) | **UNVERIFIED** (bobot & frekuensi 12×/7×) |
| 11 | Preset `kalkulus1`: Tugas Ind 15 + Tugas Kel 10 + Kuis 15 + UTS 30 + UAS 30 | `rubric.py:114-165`; `rubric.ts:164-215` | BRP Kalkulus 1 tidak publik | **UNVERIFIED** |
| 12 | Preset `psd`: Lab 15 + Tugas Mandiri 10 + Kuis 10 + Proyek 15 + UTS 25 + UAS 25 | `rubric.py:166-226`; `rubric.ts:216-276` | BRP PSD tidak publik | **UNVERIFIED** |
| 13 | Preset `mpkt`: Kelompok/Proyek 35 + Esai&Individu 25 + Partisipasi 15 + Evaluasi(UAS) 25 | `rubric.py:227-269`; `rubric.ts:277-319` | BRP MPKT tidak publik | **UNVERIFIED** |
| 14 | Preset `bing`: Tugas&Esai 30 + Presentasi Kel 20 + UTS 25 + UAS 25 | `rubric.py:270-312`; `rubric.ts:320-362` | BRP B. Inggris tidak publik | **UNVERIFIED** |
| 15 | Preset generik `exam-task` (40/30/30, fallback semua matkul tak dikenal) | `rubric.py:313-346,559`; `rubric.ts:363-396,540` | Template karangan app (tidak diklaim BRP) — template BRP per matkul selalu spesifik dosen/tim | **UNVERIFIED** (generik, risiko lebih rendah) |
| 16 | Preset generik `project-lab` (25/35/20/20) | `rubric.py:347-390`; `rubric.ts:397-440` | Sama seperti #15 | **UNVERIFIED** |
| 17 | Rubrik demo DDP 1: Lab 15, Kuis 10, TP&Proyek 15 (4×), UTS 25, UAS 30, Keaktifan 5 = 100 | `demo_account.py:38,58,72,86,95,104` | Bertentangan dengan preset `ddp1` app sendiri (#9: 10/10/15/30/40=105, tanpa keaktifan). BRP asli tak publik | **MISMATCH** (app-vs-app) |
| 18 | Rubrik demo Matdis 1: Pre-quiz 15 (8×), Kuis&In-Class 20, UTS 30, UAS 30, Keaktifan 5 | `demo_account.py:210,228,242,251,260` | Bertentangan dengan preset `matdis1` (#10: 12/28/30/30) | **MISMATCH** (app-vs-app) |
| 19 | Rubrik demo Kalkulus 1: 15/10/15/25/30 + Keaktifan 5 | `demo_account.py:128,142,154,168,177,186` | Bertentangan dengan preset `kalkulus1` (#11), khususnya UTS 25 vs 30 & keaktifan | **MISMATCH** (app-vs-app) |
| 20 | Rubrik demo PSD: 15/10/10/10/25/25 + Keaktifan 5 | `demo_account.py:284,300,314,328,340,349,358` | Bertentangan dengan preset `psd` (#12: proyek 15, tanpa keaktifan) | **MISMATCH** (app-vs-app) |
| 21 | Kategori komponen kuis/tugas/kelompok/praktikum/uts/uas/partisipasi/lainnya | `rubric.ts:4-13`; pencocokan `rubric.py:719-845` | Kelas bentuk penilaian sejalan PR Pasal 38(4),(7) (formatif/sumatif: tugas, proyek, ujian) & modul Moodle nyata | **MATCH** (sebagai kelas; bobotnya tetap #9–#16) |
| 22 | `gradeMode projected` (default semua preset) + `maxScoreCap` sebagai semantik nilai | `rubric.py:21-22` (tiap preset), evaluator `:1163-1176`; `rubric.ts:19-23,1123-1136` | Tidak dikenal PR/BRP/gradebook Moodle: BRP menetapkan bobot final 100%, Moodle mengagregasi per konfigurasi kategori. Projected = peramalan app | **MISMATCH** semantik (berguna bila dilabeli estimasi, bukan nilai resmi) |
| 23 | UTS/UAS dipaksa satu item; gabungan Bag A/B via Σskor/Σmaks | `rubric.py:656-659,894-939,957-966` | Gradebook Moodle lazim memecah ujian per bagian; cara dosen menggabungkan diatur BRP kelas — tidak publik | **UNVERIFIED** |
| 24 | Sub-item: rata-rata; accumulated memperlakukan belum-dinilai sebagai 0 (`sum/totalCount`) | `rubric.py:1055-1086,1140-1154`; `rubric.ts:987-1014,1098-1110` | Moodle mendukung mean-of-graded/weighted/drop-lowest per konfigurasi kursus; kebijakan kelas tidak publik | **UNVERIFIED** |
| 25 | Frekuensi preset (mis. lab 10×, pre-quiz 12×, in-class 7×) | `rubric.py:29,81,90` dkk.; TS padanan | Ditetapkan BRP per kelas; tidak ada standar publik/fakultas | **UNVERIFIED** |
| 26 | Base CAS default `https://sso.ui.ac.id/cas2` | `sso_ui.py:23-26` | Endpoint hidup (200, title "SSO UI", fetch 2026-12-09); SusunJadwal memakai URL identik (`SSO_UI_URL`); ui-sso-message-board default sama | **MATCH** |
| 27 | Login `?service=` + validasi `/serviceValidate` dgn service identik; failure XML 200 | `sso_ui.py:87-90,258-282` | Live probe: tiket invalid → HTTP 200 `authenticationFailure INVALID_TICKET`; flow identik di kedua klien publik | **MATCH** |
| 28 | Atribut `nama`/`ldap_cn`, `npm`, `kd_org`, `study_program`, `user` | `sso_ui.py:184-195,243-254` | SusunJadwal (`sso/utils.py`, `app/services/auth/auth.py`): `ldap_cn`, `npm` (10 digit), `kd_org`, `study_program`; ui-sso: `cas:nama`/`cas:cn` | **MATCH** |
| 29 | Atribut `peran_user`/`peran` dan `fakultas` | `sso_ui.py:190-195,249-254` | Tidak teramati di klien publik mana pun; fakultas diturunkan SusunJadwal dari `kd_org` | **UNVERIFIED** |
| 30 | Direct POST kredensial dgn `lt`, `execution`, `_eventId=submit`, tiket dari 302 | `sso_ui.py:346-416` (field `:366-381`) | Form live cas2 memuat persis field tsb (`lt=LT-…`, `execution=e1s1`, `_eventId=submit`, action `/cas2/login;jsessionid=…`) — fetch langsung | **MATCH** (struktur; rapuh terhadap perubahan halaman) |
| 31 | Logout CAS `/logout?url=` | `sso_ui.py:93-96` | CASClientV2 SusunJadwal: `logout_redirect_param_name='url'`; ui-sso repo sama | **MATCH** |
| 32 | Deploy production di `/cas` (bukan cas2) | App default cas2, override env `SSO_CAS_BASE_URL` (`sso_ui.py:23`) | `/cas` production = whitelist service terdaftar (ui-sso README); pendaftaran callback SceleFlow tidak ada bukti publik | **UNVERIFIED** (registrasi) |
| 33 | Base SCELE `https://scele.cs.ui.ac.id` = Moodle Fasilkom | `scele_adapter.py:735` (endpoint), `db.py:137`, `routers/lms.py:30` | Live: title & cookie `MoodleSession`, meta Moodle — fetch langsung | **MATCH** |
| 34 | Mint token `POST /login/token.php`, `service=moodle_mobile_app` | `scele_adapter.py:20,888-895` | scele-cli ENDPOINTS.md persis cara yang sama (https://github.com/Andrew4Coding/scele-cli) | **MATCH** |
| 35 | WS `POST /webservice/rest/server.php` (`wstoken`+`wsfunction`+`moodlewsrestformat=json`) | `scele_adapter.py:735-741` | Identik dengan scele-cli | **MATCH** |
| 36 | Nilai per komponen via `gradereport_user_get_grade_items` | `scele_adapter.py:1569` | scele-cli `grades` memakai fungsi yang sama | **MATCH** |
| 37 | Login SCELE = akun lokal Moodle (bukan SSO UI) | Dua flow terpisah di app (`sso_ui.py` vs `scele_adapter.login`) | Halaman login SCELE live: form lokal saja, tanpa tautan CAS/SSO/OAuth — fetch langsung | **MATCH** |
| 38 | Cakupan data lab/praktikum | Hanya SCELE; **tanpa SIasisten** (grep `siasisten` di `apps/` = 0) | SIasisten hidup di https://siasisten.cs.ui.ac.id/login ("Sistem Informasi Asisten", login SSO UI/NPM + Keycloak) — data lab sebagian matkul bisa di sana | **MISMATCH** (celah cakupan; bila penilaian lab kelas tertentu di SIasisten, sinkron SCELE melewatkannya) |

**Rekap verdict (38 baris): MATCH 15 · MISMATCH 9 · UNVERIFIED 14.**

- MATCH = #1,2,3,4,21,26,27,28,30,31,33,34,35,36,37
- MISMATCH = #6,7,8,17,18,19,20,22,38
- UNVERIFIED = #5,9,10,11,12,13,14,15,16,23,24,25,29,32

Catatan hitung: #9 memuat anomali 105% di dalam verdict UNVERIFIED (bobot tak bisa diverifikasi; total ≠100 adalah kejanggalan terpisah). #22 adalah mismatch *semantik/labeling*, bukan aritmetika — evaluator app konsisten internal (Python & TS identik).

---

## 6. Kesimpulan grounding untuk evaluasi SceleFlow

1. **Fondasi akademik app kuat di tempat yang paling mudah dibuktikan salah:** set huruf, bobot huruf, ambang angka, dan rata-rata terbobot SKS adalah salinan persis Peraturan Rektor UI 1/2024 Pasal 38 & 41. Tidak ada satu pun angka skala yang karangan.
2. **Lapisan BRP adalah titik lemah epistemik app:** PR Pasal 37(4) menempatkan bobot di BRP per matkul, dan BRP S1 Fasilkom tidak tersedia publik — sehingga 8 preset + semua frekuensi + kebijakan gabung ujian/agregasi sub-item berstatus UNVERIFIED. Dua inkonsistensi harus dibenahi penulis sendiri: (a) total DDP1 105% vs cap 100, (b) rubrik demo ≠ preset untuk 4 matkul yang sama. Rekomendasi jujur: labeli setiap preset "estimasi kelas … — bukan BRP resmi terverifikasi" sampai dokumennya bisa dikutip, dan jadikan satu model (preset *atau* demo) sebagai kanonis.
3. **Semantik `projected` harus dilabeli peramalan**, bukan nilai: tidak ada padanan resmi istilah itu; mahasiswa yang membacanya sebagai "nilai saya sekarang" akan tertipu di awal semester (saat gradedWeight kecil, proyeksi liar).
4. **Gerbang kelulusan & kode khusus hilang dari model GPA:** di bawah C (PR) / B (pedoman FMIPA) mata kuliah tidak lulus dan tidak masuk IPK; BS/I dikecualikan; I menjadi E; T berbobot 0; ulang memakai nilai terakhir. Tanpa ini, simulator IPK app bisa optimistis untuk kasus D/E berulang dan remedi.
5. **Integrasi teknis SCELE & SSO adalah bagian app yang paling terverifikasi:** mint token, endpoint WS, fungsi grade report, flow CAS cas2, nama atribut inti, dan field form direct-login semuanya cocok dengan server live dan klien publik independen (scele-cli, SusunJadwal, ui-sso-message-board). Risiko nyatanya bukan salah alamat, melainkan kerapuhan scraping form CAS dan umur token — keduanya sudah diantisipasi sebagian di kode.
6. **SIasisten adalah blind spot:** praktikum Fasilkom punya rumah kedua selain SCELE. Klaim "semua nilai lab terpantau" tidak bisa dibuat tanpa integrasi/pemeriksaan SIasisten per matkul.

## Sumber

Diakses 2026-12-09 kecuali dinyatakan lain. `web_search`/`web_fetch` tidak berfungsi pada sesi ini (HTTP 429 / konflik provider) — semua URL di bawah diambil/fetch langsung.

**Regulasi & dokumen resmi UI**
- Peraturan Rektor Universitas Indonesia No. 1 Tahun 2024 tentang Penyelenggaraan Program Sarjana — Pasal 37 (BRP), Pasal 38 (huruf, lulus minimal, konversi), Pasal 40–41 (BS/I/T, IPS/IPK): https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf
- Buku Pedoman Akademik Program Sarjana FMIPA UI — §3.19 Evaluasi Hasil Belajar (p.63–67), tabel konversi p.65: https://sci-ui.id/wp-content/uploads/2025/01/ID-Buku-Pedoman-Akademik-Program-Sarjana-FMIPA-UI-2.pdf
- BRP Tugas Akhir (contoh struktur BRP UI: CPL/CPMK, Bobot Penerapan %, Rekapitulasi Bobot): https://physics.ui.ac.id/wp-content/uploads/2025/08/BRP-Tugas-Akhir-1.pdf
- Ringkasan BRP–Buku Panduan MTI 2023 (satu-satunya BRP publik di cs.ui.ac.id; deskripsi+referensi, tanpa bobot): https://cs.ui.ac.id/wp-content/uploads/2023/09/Ringkasan-BRP-Buku-Panduan-MTI-2023.pdf
- Fasilkom UI (homepage & sarjana; tidak memuat BRP/pedoman bobot): https://cs.ui.ac.id/ , https://cs.ui.ac.id/sarjana-ilmu-komputer/

**Server live (fetch langsung)**
- SCELE login (Moodle, akun lokal, tanpa SSO): https://scele.cs.ui.ac.id/login/index.php
- SSO UI CAS login cas2 (form `lt/execution/_eventId=submit`): https://sso.ui.ac.id/cas2/login?service=https%3A%2F%2Fwww.ui.ac.id%2F
- SIasisten Fasilkom: https://siasisten.cs.ui.ac.id/login

**Klien publik independen (pembanding implementasi)**
- scele-cli — peta endpoint WS SCELE (token mint, fungsi grade/quiz/assign/forum): https://github.com/Andrew4Coding/scele-cli ; https://raw.githubusercontent.com/andrew4opensource/scele-cli/main/ENDPOINTS.md
- SusunJadwal backend (RISTEK Fasilkom) — CAS client v2, atribut `ldap_cn/npm/kd_org/study_program`, config `SSO_UI_URL`: https://github.com/ristekoss/susunjadwal-backend
- ui-sso-message-board — dokumentasi cas2 (dev) vs cas (production whitelist), atribut `cas:nama/cn`: https://github.com/outrowed/ui-sso-message-board
- Sceless (Chrome Web Store) — fitur & pernyataan model token SCELE: https://chromewebstore.google.com/detail/sceless/obdcjcajopoecdcenonmkfobobfpahcn

**Kode app yang dirujuk (workspace ini)**
- `apps/api/app/services/gpa.py`, `rubric.py`, `sso_ui.py`, `scele_adapter.py`, `demo_account.py`; `packages/shared/src/gpa.ts`, `rubric.ts`; riwayat git: `2289fc7`, `1a81a3c`.
