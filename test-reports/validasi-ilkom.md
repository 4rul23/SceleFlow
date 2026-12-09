# Validasi Data Kurikulum ILKOM (Semester 1–8 + Pilihan) vs CourseViz

- **Tanggal validasi:** 2026-12-09
- **Sumber app:** `packages/shared/src/curriculum.ts` — `FASILKOM_CURRICULUM.ilkom` (baris 124–1228; blok `si:` mulai baris 1229), `targetCredits: 144` (baris 128)
- **Sumber pembanding:** CourseViz `https://course.csui.dev/?prodi=CS` (di-fetch dengan `curl.exe`, HTTP 200) — katalog lengkap di-decode dari chunk JS halaman (lihat §2)
- **Cakupan:** hanya prodi Ilmu Komputer reguler (`CS`). `CS_KKI` di CourseViz **tidak** ada di app — perbedaan out-of-scope, bukan bug (lihat §5)

## 1. Verdict

### VALID WITH NOTES

Tidak ditemukan mismatch substantif pada kode, SKS, penempatan semester, kategori, maupun prasyarat keras (hard prerequisites) untuk satu pun dari 70 mata kuliah. Catatan hanya berupa singkatan nama MPK di app (3 mata kuliah, semantik identik) dan representasi pilihan/gate SKS yang ekuivalen (lihat §4–§5).

| Aspek | Hasil |
|---|---|
| Total mata kuliah diperiksa | 70 (app) vs 70 (CourseViz CS), 70 cocok berdasarkan kode |
| Kode hilang (di app, tidak ada di CourseViz) | 0 |
| Kode ekstra (di CourseViz, tidak ada di app) | 0 |
| Nama: persis sama | 67 |
| Nama: beda bentuk singkatan saja (MPK) | 3 — `UIGE600003`, `UIGE600004`, `UIGE600007` |
| Nama: beda substantif | 0 |
| SKS mismatch | 0 |
| Semester mismatch | 0 |
| Kategori mismatch | 0 |
| Prasyarat keras mismatch | 0 mata kuliah (81 edge di kedua sisi, identik per mata kuliah) |
| Gate minimum 100 SKS | 3 di CourseViz (string pseudo-prasyarat) = 3 di app (`minCredits: 100`), mata kuliah yang sama |
| Soft prerequisites | App: tidak ada satu pun di ILKOM. CourseViz CS: field `softPrerequisites` tidak ada di katalog (0/70) — paritas, bukan mismatch |
| Duplikat `id`/`code` di app | 0 |

Ringkasan kategori (kedua sisi identik jumlahnya): `wajib_ui`/`Wajib Universitas` = 3, `wajib_fasilkom`/`Wajib Fakultas` = 17, `wajib_prodi`/`Wajib Program Studi` = 12, `pilihan`/`Pilihan` = 38.

### Aritmetika target 144 SKS

- Wajib (Sem 1–8): **32 mata kuliah, 118 SKS** → sisa untuk mencapai `targetCredits: 144` (baris 128) = **26 SKS dari pilihan**.
- Pool pilihan: 38 mata kuliah, 123 SKS (distribusi SKS: 1×1, 26×3, 11×4).
- Subset-sum eksak 26 SKS **dapat dicapai** (20.906.600 kombinasi); butuh 7–9 mata kuliah pilihan. Contoh: CSCE604021 (Game Development, 3 SKS), CSCE604226 (Pemrograman Kompetitif, 3 SKS), CSCE604227 (Pemrograman Sistem, 3 SKS), CSCE604028 (Software Product Line Engineering, 3 SKS), CSCE604029 (Topik Khusus Ilmu Komputer, 3 SKS), CSCE604230 (Bioinformatika, 3 SKS), CSCE604123 (Pemrograman Fungsional, 4 SKS), CSCE604222 (Pemrograman Logika, 4 SKS) = 26 SKS.
- Jadi katalog app memungkinkan mahasiswa mencapai tepat 144 SKS (118 wajib + 26 pilihan).

## 2. Metode

### 2.1 Ekstraksi data app

Script Python (di `%TEMP%`, tidak di repo) membaca `packages/shared/src/curriculum.ts`, membatasi blok `ilkom:` (baris 124) sampai sebelum `si:` (baris 1229), lalu mem-parse setiap blok mata kuliah (diawali field `id:`) dan mengekstrak: `id`, `code`, `shortName`, `name`, `aliases`, `credits`, `recommendedSemester`, `category`, `prerequisites`, `softPrerequisites`, `minCredits`, `minSemester`, `electiveGroup`, beserta nomor baris awal blok. Hasil: **70 blok, tidak ada field inti yang kosong, tidak ada duplikat `id`/`code`**. Semua `prerequisites`/`softPrerequisites` yang dirujuk memakai `id` yang ada di katalog ILKOM (0 orphan).

### 2.2 Fetch CourseViz (curl, bukan web_fetch)

`curl.exe https://course.csui.dev/?prodi=CS` → HTTP 200, 59.115 byte. HTML SSR **hanya me-render Semester 1** (section `data-section="1"`, 6 artikel `data-code`) karena section lain lazy; tombol navigasi SSR tetap memuat ringkasan per semester (Sem1 6/18, Sem2 5/19, Sem3 5/18, Sem4 5/18, Sem5 5/17, Sem6 2/9, Sem7 2/9, Sem8 2/10) dan intro menyebut 38 mata kuliah pilihan.

Data katalog lengkap ditemukan ter-encode (substitusi karakter printable-ASCII + `JSON.parse`) di dalam chunk halaman `app/page-d79441b0e934c546.js` (variabel `o` untuk CS). Snippet decode tersebut dieksekusi dengan Node untuk mendapatkan JSON katalog CS: 70 entri, masing-masing tepat 5 field (`code`, `name`, `credits`, `state`, `prerequisites` — prasyarat berupa **kode**, daftar penuh tanpa truncasi tampilan "+N lainnya"). Chunk detail BRP (`118.4d918de9d39859db.js`, description/topics/learningOutcomes) juga di-decode untuk memastikan kelengkapan, tetapi field-field tersebut di luar ruang lingkup perbandingan yang diminta (app tidak dibandingkan pada description).

### 2.3 Penempatan semester CourseViz

Katalog CourseViz tidak menyimpan field semester; penempatan semester dilakukan client-side oleh fungsi di chunk `646-3a05448dc36efd03.js` (untuk `CS` berbasis pencocokan nama, mis. "kalkulus 1" → Sem 1; mata kuliah ber-`state` Pilihan selalu ke grup pilihan). Aturan ini **direplikasi persis** di Python. Validasi replikasi:

- Reproduksi cocok persis dengan tombol navigasi SSR: Sem1 6/18, Sem2 5/19, Sem3 5/18, Sem4 5/18, Sem5 5/17, Sem6 2/9, Sem7 2/9, Sem8 2/10, Pilihan 38/123.
- 6 artikel Semester 1 pada SSR (kode, judul `<h3 title>`, SKS, label kategori) cocok 6/6 dengan katalog ter-decode.
- Tidak ada mata kuliah wajib yang jatuh ke grup pilihan oleh aturan nama.

### 2.4 Batasan

- Prasyarat **tidak** diambil dari teks kartu SSR (yang bisa terpotong tampilan), melainkan dari katalog JSON ter-decode yang memuat daftar kode prasyarat penuh; tidak ada data prasyarat yang dikarang.
- `shortName` app adalah label tampilan internal (CourseViz punya peta singkatan tampilan sendiri di chunk 646, bukan data kurikulum) — tidak dibandingkan.
- Deskripsi/topics/learning outcomes CourseViz (chunk 118) tidak dibandingkan dengan `description` app; di luar pertanyaan validasi ini.
- Gate "100 SKS" di CourseViz tampil sebagai string pseudo-prasyarat (`"100 SKS"`, `"Mahasiswa sudah mengumpulkan 100 SKS"`) di daftar `prerequisites`; di app direpresentasikan sebagai `minCredits: 100`. Keduanya diperlakukan sebagai gate ekuivalen, bukan prasyarat mata kuliah (lihat §4.3).

## 3. Tabel per semester

Baris diurutkan berdasar kode agar kedua sisi dapat dibandingkan langsung. Status `OK` berarti kode, nama, dan SKS identik serta (untuk wajib) `recommendedSemester` app = section CourseViz dan kategori app = pemetaan `state` CourseViz (`Wajib Universitas→wajib_ui`, `Wajib Fakultas→wajib_fasilkom`, `Wajib Program Studi→wajib_prodi`, `Pilihan→pilihan`).

### Semester 1 — 6 mata kuliah, 18 SKS — **MATCH**

| Kode | Nama (app) | SKS app | Nama (CourseViz) | SKS CV | Status |
|---|---|---|---|---|---|
| CSCM601150 | Pengantar Sistem Digital | 4 | Pengantar Sistem Digital | 4 | OK |
| CSGE601010 | Matematika Diskret 1 | 3 | Matematika Diskret 1 | 3 | OK |
| CSGE601012 | Kalkulus 1 | 3 | Kalkulus 1 | 3 | OK |
| CSGE601020 | Dasar-Dasar Pemrograman 1 | 4 | Dasar-Dasar Pemrograman 1 | 4 | OK |
| UIGE600003 | MPK Bahasa Inggris | 2 | Mata Kuliah Pengembangan Kepribadian (MPK) Bahasa Inggris | 2 | OK — nama app singkatan MPK (lihat §4.1) |
| UIGE600004 | MPK Agama | 2 | Mata Kuliah Pengembangan Kepribadian (MPK) Agama | 2 | OK — nama app singkatan MPK (lihat §4.1) |

### Semester 2 — 5 mata kuliah, 19 SKS — **MATCH**

| Kode | Nama (app) | SKS app | Nama (CourseViz) | SKS CV | Status |
|---|---|---|---|---|---|
| CSCM601213 | Kalkulus 2 | 3 | Kalkulus 2 | 3 | OK |
| CSCM601252 | Pengantar Organisasi Komputer | 3 | Pengantar Organisasi Komputer | 3 | OK |
| CSGE601011 | Matematika Diskret 2 | 3 | Matematika Diskret 2 | 3 | OK |
| CSGE601021 | Dasar-Dasar Pemrograman 2 | 4 | Dasar-Dasar Pemrograman 2 | 4 | OK |
| UIGE600007 | MPK Terintegrasi | 6 | Mata Kuliah Pengembangan Kepribadian (MPK) Terintegrasi | 6 | OK — nama app singkatan MPK (lihat §4.1) |

### Semester 3 — 5 mata kuliah, 18 SKS — **MATCH**

| Kode | Nama (app) | SKS app | Nama (CourseViz) | SKS CV | Status |
|---|---|---|---|---|---|
| CSCM602013 | Statistika dan Probabilitas | 3 | Statistika dan Probabilitas | 3 | OK |
| CSCM602055 | Sistem Operasi | 4 | Sistem Operasi | 4 | OK |
| CSGE602012 | Aljabar Linier | 3 | Aljabar Linier | 3 | OK |
| CSGE602022 | Pemrograman Berbasis Platform | 4 | Pemrograman Berbasis Platform | 4 | OK |
| CSGE602040 | Struktur Data dan Algoritma | 4 | Struktur Data dan Algoritma | 4 | OK |

### Semester 4 — 5 mata kuliah, 18 SKS — **MATCH**

| Kode | Nama (app) | SKS app | Nama (CourseViz) | SKS CV | Status |
|---|---|---|---|---|---|
| CSCM602223 | Pemrograman Lanjut | 4 | Pemrograman Lanjut | 4 | OK |
| CSCM602241 | Teori Bahasa & Automata | 4 | Teori Bahasa & Automata | 4 | OK |
| CSGE602023 | Pengantar Keamanan Perangkat Lunak | 3 | Pengantar Keamanan Perangkat Lunak | 3 | OK |
| CSGE602024 | Sistem Interaksi | 3 | Sistem Interaksi | 3 | OK |
| CSGE602070 | Basis Data | 4 | Basis Data | 4 | OK |

### Semester 5 — 5 mata kuliah, 17 SKS — **MATCH**

| Kode | Nama (app) | SKS app | Nama (CourseViz) | SKS CV | Status |
|---|---|---|---|---|---|
| CSCM603117 | Analisis Numerik | 3 | Analisis Numerik | 3 | OK |
| CSCM603125 | Rekayasa Perangkat Lunak | 3 | Rekayasa Perangkat Lunak | 3 | OK |
| CSCM603142 | Desain dan Analisis Algoritma | 4 | Desain dan Analisis Algoritma | 4 | OK |
| CSCM603154 | Jaringan Komputer | 3 | Jaringan Komputer | 3 | OK |
| CSGE603130 | Kecerdasan Artifisial dan Sains Data Dasar | 4 | Kecerdasan Artifisial dan Sains Data Dasar | 4 | OK |

### Semester 6 — 2 mata kuliah, 9 SKS — **MATCH**

| Kode | Nama (app) | SKS app | Nama (CourseViz) | SKS CV | Status |
|---|---|---|---|---|---|
| CSCM603228 | Proyek Perangkat Lunak | 6 | Proyek Perangkat Lunak | 6 | OK |
| CSGE603091 | Metodologi Penelitian dan Penulisan Ilmiah | 3 | Metodologi Penelitian dan Penulisan Ilmiah | 3 | OK |

### Semester 7 — 2 mata kuliah, 9 SKS — **MATCH**

| Kode | Nama (app) | SKS app | Nama (CourseViz) | SKS CV | Status |
|---|---|---|---|---|---|
| CSGE604097 | Kerja Praktik | 6 | Kerja Praktik | 6 | OK |
| CSGE614093 | Komputer & Masyarakat | 3 | Komputer & Masyarakat | 3 | OK |

### Semester 8 — 2 mata kuliah, 10 SKS — **MATCH**

| Kode | Nama (app) | SKS app | Nama (CourseViz) | SKS CV | Status |
|---|---|---|---|---|---|
| CSGE604098 | Tugas Akhir Proyek Kelompok | 4 | Tugas Akhir Proyek Kelompok | 4 | OK |
| CSGE604099 | Tugas Akhir Individu | 6 | Tugas Akhir Individu | 6 | OK |

### Pilihan — 38 mata kuliah, 123 SKS — **MATCH**

Catatan representasi: di app seluruh pilihan memakai `recommendedSemester: 6` (semester terawal yang diizinkan), sedangkan CourseViz mengelompokkannya sebagai pilihan berlabel "Semester 6 hingga 8" untuk CS. Ini perbedaan representasi, bukan mismatch penempatan (lihat §4.2). Urutan baris berdasar kode, sama seperti tabel semester wajib di atas.

| Kode | Nama (app) | SKS app | Nama (CourseViz) | SKS CV | Status |
|---|---|---|---|---|---|
| CSCE604021 | Game Development | 3 | Game Development | 3 | OK |
| CSCE604028 | Software Product Line Engineering | 3 | Software Product Line Engineering | 3 | OK |
| CSCE604029 | Topik Khusus Ilmu Komputer | 3 | Topik Khusus Ilmu Komputer | 3 | OK |
| CSCE604031 | Pengolahan Bahasa Manusia | 3 | Pengolahan Bahasa Manusia | 3 | OK |
| CSCE604032 | Pemrosesan Bahasa Lisan | 3 | Pemrosesan Bahasa Lisan | 3 | OK |
| CSCE604036 | Representasi Pengetahuan dan Penalaran | 3 | Representasi Pengetahuan dan Penalaran | 3 | OK |
| CSCE604037 | Penambangan Data | 3 | Penambangan Data | 3 | OK |
| CSCE604038 | Deep Learning | 4 | Deep Learning | 4 | OK |
| CSCE604045 | Geometri Komputasional | 3 | Geometri Komputasional | 3 | OK |
| CSCE604078 | Internet of Things | 3 | Internet of Things | 3 | OK |
| CSCE604111 | Simulasi dan Pemodelan | 3 | Simulasi dan Pemodelan | 3 | OK |
| CSCE604123 | Pemrograman Fungsional | 4 | Pemrograman Fungsional | 4 | OK |
| CSCE604126 | Penjaminan Mutu Perangkat Lunak | 4 | Penjaminan Mutu Perangkat Lunak | 4 | OK |
| CSCE604128 | Teknik Kompilator | 4 | Teknik Kompilator | 4 | OK |
| CSCE604131 | Graf Pengetahuan | 3 | Graf Pengetahuan | 3 | OK |
| CSCE604133 | Computer Vision | 3 | Computer Vision | 3 | OK |
| CSCE604135 | Temu-balik Informasi | 4 | Temu-balik Informasi | 4 | OK |
| CSCE604151 | Sistem Tertanam | 3 | Sistem Tertanam | 3 | OK |
| CSCE604156 | Forensik Digital | 4 | Forensik Digital | 4 | OK |
| CSCE604172 | Komputasi Awan | 3 | Komputasi Awan | 3 | OK |
| CSCE604174 | Basis Data Lanjut | 3 | Basis Data Lanjut | 3 | OK |
| CSCE604179 | Teknologi Mobile | 3 | Teknologi Mobile | 3 | OK |
| CSCE604183 | Pengajaran Berbantuan Komputer | 3 | Pengajaran Berbantuan Komputer | 3 | OK |
| CSCE604212 | Persamaan Differensial | 3 | Persamaan Differensial | 3 | OK |
| CSCE604222 | Pemrograman Logika | 4 | Pemrograman Logika | 4 | OK |
| CSCE604225 | Praktikum Pemrograman Kompetitif | 1 | Praktikum Pemrograman Kompetitif | 1 | OK |
| CSCE604226 | Pemrograman Kompetitif | 3 | Pemrograman Kompetitif | 3 | OK |
| CSCE604227 | Pemrograman Sistem | 3 | Pemrograman Sistem | 3 | OK |
| CSCE604229 | Pemrograman Paralel | 4 | Pemrograman Paralel | 4 | OK |
| CSCE604230 | Bioinformatika | 3 | Bioinformatika | 3 | OK |
| CSCE604232 | Robotika | 3 | Robotika | 3 | OK |
| CSCE604235 | Pemelajaran Mesin | 4 | Pemelajaran Mesin | 4 | OK |
| CSCE604243 | Kriptografi dan Keamanan Informasi | 4 | Kriptografi dan Keamanan Informasi | 4 | OK |
| CSCE604254 | Sistem Terdistribusi | 3 | Sistem Terdistribusi | 3 | OK |
| CSCE604258 | Ethical Hacking | 4 | Ethical Hacking | 4 | OK |
| CSCE604271 | Arsitektur Aplikasi Web | 3 | Arsitektur Aplikasi Web | 3 | OK |
| CSIE604274 | Administrasi Sistem | 3 | Administrasi Sistem | 3 | OK |
| CSIE604290 | Technopreneurship | 3 | Technopreneurship | 3 | OK |

## 4. Detail mismatch & catatan

### 4.1 Nama: 3 singkatan MPK (bukan mismatch substantif)

- `UIGE600004` — app: "MPK Agama" (`curriculum.ts:158`) vs CourseViz: "Mata Kuliah Pengembangan Kepribadian (MPK) Agama". App memakai singkatan "MPK …"; nama penuh CourseViz hanya mengeja kepanjangan MPK (Mata Kuliah Pengembangan Kepribadian). Mata kuliah, kode, SKS (2), semester, dan kategori (wajib_ui) sama. `aliases` app untuk ketiga mata kuliah ini tidak memuat bentuk panjang CourseViz, tetapi tidak ada ambiguitas identitas (kode sama).
- `UIGE600003` — app: "MPK Bahasa Inggris" (`curriculum.ts:171`) vs CourseViz: "Mata Kuliah Pengembangan Kepribadian (MPK) Bahasa Inggris". App memakai singkatan "MPK …"; nama penuh CourseViz hanya mengeja kepanjangan MPK (Mata Kuliah Pengembangan Kepribadian). Mata kuliah, kode, SKS (2), semester, dan kategori (wajib_ui) sama. `aliases` app untuk ketiga mata kuliah ini tidak memuat bentuk panjang CourseViz, tetapi tidak ada ambiguitas identitas (kode sama).
- `UIGE600007` — app: "MPK Terintegrasi" (`curriculum.ts:256`) vs CourseViz: "Mata Kuliah Pengembangan Kepribadian (MPK) Terintegrasi". App memakai singkatan "MPK …"; nama penuh CourseViz hanya mengeja kepanjangan MPK (Mata Kuliah Pengembangan Kepribadian). Mata kuliah, kode, SKS (6), semester, dan kategori (wajib_ui) sama. `aliases` app untuk ketiga mata kuliah ini tidak memuat bentuk panjang CourseViz, tetapi tidak ada ambiguitas identitas (kode sama).

Tidak ada mismatch nama substantif lain: 67 nama identik persis.

### 4.2 Pilihan: `recommendedSemester` app dipin ke 6

- Seluruh 38 mata kuliah pilihan app (mulai `curriculum.ts:643`, mis. `CSCE604021`) memiliki `recommendedSemester: 6`.
- CourseViz menempatkan pilihan pada grup tersendiri, dengan label "Semester 6 hingga 8" untuk CS (chunk 646, fungsi label pilihan) — artinya pilihan boleh diambil Sem 6–8, konsisten dengan pin terawal di app.
- Oleh karena itu penempatan pilihan dinilai **match secara desain representasi**; jika UI app menampilkan pilihan seolah khusus Sem 6, itu persoalan presentasi, bukan data kurikulum yang salah.

### 4.3 Gate minimum 100 SKS: representasi berbeda, semantik sama

- CourseViz menyimpan gate sebagai pseudo-prasyarat: `CSGE604097` (Kerja Praktik) dan `CSCE604029` (Topik Khusus Ilmu Komputer) dengan `"100 SKS"`; `CSGE614093` (Komputer & Masyarakat) dengan `"Mahasiswa sudah mengumpulkan 100 SKS"`.
- App merepresentasikannya sebagai `minCredits: 100` pada ketiga mata kuliah yang sama: Kerja Praktik `curriculum.ts:575`, Komputer & Masyarakat `curriculum.ts:589`, Topik Khusus Ilmu Komputer `curriculum.ts:793`. Tidak ada mata kuliah ILKOM lain yang memakai `minCredits`/`minSemester` di app, dan tidak ada gate lain di CourseViz. **Ekuivalen.**

### 4.4 Soft prerequisites: paritas (dua sisi sama-sama tidak punya)

- Blok ILKOM di `curriculum.ts` tidak memuat field `softPrerequisites` sama sekali (0 kemunculan; 0/70 mata kuliah).
- Katalog CourseViz CS juga tidak memuat field `softPrerequisites` (0/70 entri hanya punya 5 field di atas), walaupun UI CourseViz mendukungnya secara umum (chunk 646 membaca field opsional tersebut dan hanya menampilkan keterangan "prasyarat lunak" bila ada).
- Karena itu seluruh 81 edge prasyarat di kedua sisi bersifat keras (hard) dan himpunan prasyarat per mata kuliah identik (setelah memetakan `id` app → `code`).

## 5. Perbedaan di luar cakupan (bukan bug)

- **CS_KKI**: CourseViz menyediakan prodi `CS_KKI` (katalognya 25 mata kuliah, chunk terpisah) di samping `CS` reguler. App hanya menyediakan katalog `ilkom` reguler dan tidak mengklaim mencakup KKI, sehingga tidak dihitung sebagai kode hilang/ekstra.
- **IS/AI** di CourseViz juga ada, tetapi memang di luar pertanyaan validasi ILKOM ini (divalidasi terpisah).

## 6. Kesimpulan

Data ILKOM Semester 1–8 dan pilihan di `packages/shared/src/curriculum.ts` **valid** terhadap CourseViz `?prodi=CS`: 70/70 kode hadir di kedua sisi dengan SKS, semester, kategori, dan graf prasyarat yang identik (81 edge + 3 gate 100 SKS yang ekuivalen). Satu-satunya perbedaan adalah singkatan nama tiga mata kuliah MPK di app (yang tidak mengubah identitas) dan perbedaan representasi untuk pilihan (pin Sem 6 vs label Sem 6–8). Total wajib 118 SKS + 26 SKS pilihan mencapai tepat target 144 SKS yang dideklarasikan app.
