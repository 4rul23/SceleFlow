# Validasi Kurikulum SI (Sistem Informasi) Semester 1–8 vs CourseViz IS
**Validator:** V-SI (`validasi-si`, task-10) · **Tanggal fetch:** 2026-12-09 · **Scope:** SI saja, exhaustif sem1–8 + pilihan. Source tidak diedit; satu-satunya artefak workspace: laporan ini.
**Sumber app:** `packages/shared/src/curriculum.ts` — `FASILKOM_CURRICULUM.si` mulai L1229 (`targetCredits: 144` L1233), courses L1235–L2183, blok SI berakhir L2185 (prodi berikutnya `ai:` L2187).
**Sumber pembanding:** CourseViz `https://course.csui.dev/?prodi=IS` via `curl.exe` (HTTP 200, 59.115 byte). SSR HTML-nya saja tidak cukup (lihat §6), dataset lengkap IS didekode dari JS chunk halaman — lihat Metode.
## Verdict ringkas
**VALID vs CourseViz secara substantif: 60/60 mata kuliah cocok (kode, nama inti, SKS, semester/section, kategori, prasyarat; + grup untuk 28 pilihan). Mismatch substantif = 0.**
Tiga catatan yang **bukan** mismatch app-vs-CourseViz, tapi wajib dibaca sebelum menyebut data "valid" tanpa kualifikasi:
1. **28 nama beda format mentah** — CourseViz menulis sufiks Inggris dalam kurung, app memakai nama Indonesia saja (nama Inggris sebagian ada di `aliases`). Inti nama identik 60/60 setelah sufiks `(...)` dibuang.
2. **Sem8 vs klaim resmi:** app == CourseViz sama-sama hanya TA Individu. Klaim sebelumnya bahwa halaman resmi SI menulis "TA Individu **ATAU** TA Kelompok" **tidak dapat dikonfirmasi dari CourseViz IS** (kode TA Kelompok `CSGE604098` tidak ada di dataset IS, meski ada di dataset CS/AI CourseViz). Vs resmi = mismatch warisan CourseViz per riset sebelumnya; vs CourseViz = match. Lihat §4.1.
3. **Aritmetika 144 tidak tercapai persis:** wajib 116 SKS + semua pilihan 3 SKS-an → butuh 28 SKS pilihan = 9,33 MK, mustahil persis. Terdekat 143 (9 pilihan) atau 146 (10 pilihan). Katalog total 200 SKS. Lihat §4.2.
Ditambah 1 anomali bersama app+CourseViz: kode `CSCE6042780` (11 karakter, semua kode lain 10) — cocok antar-sumber, anomali vs konvensi kode. Lihat §4.3.
## 1. Hitungan verdict
| Pemeriksaan | Dicek | Match substantif | Mismatch substantif | Catatan |
|---|---|---|---|---|
| Kode (app-only / CourseViz-only) | 60 union | 60 | 0 | app-only 0, CourseViz-only 0 |
| Nama inti (sufiks `(English)` CV dibuang) | 60 | 60 | 0 | string mentah identik hanya 32/60; 28 beda format (§3) |
| SKS (`credits`) | 60 | 60 | 0 |  |
| Semester/section wajib (CV section-logic vs `recommendedSemester`+section app) | 32 | 32 | 0 | CV tidak punya field semester; section diturunkan fungsi resmi CV (§6) |
| Section pilihan (CV `Pilihan` vs app `category=pilihan`) | 28 | 28 | 0 |  |
| Kategori (`wajib_ui/fasilkom/prodi/pilihan` ↔ `Wajib Universitas/Fakultas/Program Studi/Pilihan`) | 60 | 60 | 0 |  |
| Prasyarat (set kode; urutan juga identik) | 60 | 60 | 0 | 37 MK punya prasyarat, 23 tanpa; urutan list sama persis 60/60 |
| Grup pilihan (`electiveGroup` app ↔ grup CV dari digit kode ke-9) | 28 | 28 | 0 | TI 9, SI&A 9, Sistem Perusahaan 5, Arsitektur&Infra 2, Komputasi 1, Kepribadian 1, Lainnya 1 |
| **Total field-check** | **388** | **388** | **0** | 60×6 + 28 grup |

Pemeriksaan internal app (tanpa CV):
- Komentar section vs isi aktual: **semua cocok** — S1 `(7)`=7, S2 `(5)`=5, S3 `(5)`=5, S4 `(5)`=5, S5 `(4)`=4, S6 `(3)`=3, S7 `(2)`=2, S8 `(1)`=1, `// Pilihan SI (28)`=28; sub-grup pilihan TI (9), SI&A (9), Sistem Perusahaan (5), Arsitektur & Infrastruktur (2), Komputasi & Algoritma (1), Kepribadian & Keterampilan Berkarya (1), Lainnya (1) juga cocok (L1235, L1350, L1435, L1506, L1583, L1645, L1698, L1731, L1746–L2169).
- Duplikat kode di SI: **0**. Prasyarat yatim (id prasyarat tidak ada di blok SI): **0**.
- `softPrerequisites` / `minCredits` / `minSemester`: **0 MK SI** yang memakainya (dan dataset CV IS juga tidak punya field `softPrerequisites` — kelima field CV hanya `code,name,credits,state,prerequisites`).
- `recommendedSemester` semua pilihan = 6 (28 MK, L1748–L2170) — konsisten app-internal; di CV pilihan tidak punya semester wajib (section `Pilihan`, label UI "Semester 5 hingga 8" untuk IS per fungsi `d()` di chunk 646).

## 2. Tabel per-semester (app vs CourseViz)
| Sem | App: MK / SKS (line course pertama–terakhir) | CourseViz: MK / SKS | Kode (urutan app) | Verdict |
|---|---|---|---|---|
| 1 | 7 / 20 (L1236–L1332) | 7 / 20 | `UIGE600004, UIGE600003, CSGE601012, CSGE601010, CSGE601020, CSIM601190, CSIM601191` | **MATCH** |
| 2 | 5 / 19 (L1351–L1415) | 5 / 19 | `UIGE600006, CSGE601021, CSGE601011, CSIM601251, CSIM601280` | **MATCH** |
| 3 | 5 / 18 (L1436–L1492) | 5 / 18 | `CSGE602022, CSGE602040, CSGE602012, CSIM602155, CSIM102113` | **MATCH** |
| 4 | 5 / 17 (L1507–L1563) | 5 / 17 | `CSGE602023, CSGE602024, CSGE602070, CSIM602263, CSIM602281` | **MATCH** |
| 5 | 4 / 14 (L1584–L1631) | 4 / 14 | `CSIM603026, CSIM603183, CSIM603182, CSIM603154` | **MATCH** |
| 6 | 3 / 13 (L1646–L1680) | 3 / 13 | `CSGE603091, CSGE603130, CSIM603229` | **MATCH** |
| 7 | 2 / 9 (L1699–L1717) | 2 / 9 | `CSGE614093, CSGE604097` | **MATCH** |
| 8 | 1 / 6 (L1732–L1732) | 1 / 6 | `CSGE604099` | **MATCH** |
| Pilihan | 28 / 84 (L1748–L2170) | 28 / 84 | `CSIE604274, CSIE604171, CSCE604174, CSIE604271, CSIE604276, CSIE604378, CSIE604279, CSIE604273, CSCE604179, CSIE604284, CSIE604186, CSIE604181, CSIE604183, CSIE604180, CSCE604180, CSIE604285, CSIE604182, CSIE604080, CSIE604160, CSIE604161, CSIE604163, CSIE604262, CSIE604165, CSCE604156, CSCE604258, CSCE604243, CSIE604290, CSCE6042780` | **MATCH** |

Rincian SKS wajib: S1 20 + S2 19 + S3 18 + S4 17 + S5 14 + S6 13 + S7 9 + S8 6 = **116 SKS / 32 MK**. Pilihan katalog: 28 × 3 = **84 SKS**. Total terdaftar 60 MK / 200 SKS; `targetCredits` app = 144 (L1233).

### Grup pilihan (app `electiveGroup` == grup CourseViz)
| Grup | MK | SKS | Kode |
|---|---|---|---|
| Teknologi Informasi | 9 | 27 | `CSIE604274, CSIE604171, CSCE604174, CSIE604271, CSIE604276, CSIE604378, CSIE604279, CSIE604273, CSCE604179` |
| Sistem Informasi & Aplikasi | 9 | 27 | `CSIE604284, CSIE604186, CSIE604181, CSIE604183, CSIE604180, CSCE604180, CSIE604285, CSIE604182, CSIE604080` |
| Sistem Perusahaan | 5 | 15 | `CSIE604160, CSIE604161, CSIE604163, CSIE604262, CSIE604165` |
| Arsitektur & Infrastruktur | 2 | 6 | `CSCE604156, CSCE604258` |
| Komputasi & Algoritma | 1 | 3 | `CSCE604243` |
| Kepribadian & Keterampilan Berkarya | 1 | 3 | `CSIE604290` |
| Lainnya | 1 | 3 | `CSCE6042780` |

## 3. Daftar mismatch
### 3.1 Mismatch substantif (kode/nama inti/SKS/semester/kategori/prasyarat/grup)
**Tidak ada. 0 item.** App-only: 0. CourseViz-only: 0.

### 3.2 Beda format nama mentah (28) — bukan mismatch substantif
Pola tunggal: nama CourseViz = `<nama app> (<English>)`; app = nama Indonesia saja. Sufiks Inggris ada di `aliases` app untuk 14 dari 27 pilihan ini (sisanya tidak, atau beda ejaan dekat seperti `Advanced Database` vs `Advanced Databases`, `E-Commerce` vs `E-commerce`); tidak memengaruhi identitas MK. Satu kasus wajib: `UIGE600006` CV `MPKT (MPKT)` vs app `MPKT` (L1351).
| Kode | App line | Nama app (`name`) | Nama CourseViz |
|---|---|---|---|
| `UIGE600006` | L1351 | MPKT | MPKT (MPKT) |
| `CSIE604274` | L1748 | Administrasi Sistem | Administrasi Sistem (System Administration) |
| `CSIE604171` | L1762 | Arsitektur Perusahaan | Arsitektur Perusahaan (Enterprise Architecture) |
| `CSCE604174` | L1780 | Basis Data Lanjut | Basis Data Lanjut (Advanced Databases) |
| `CSIE604271` | L1794 | Inteligensi Bisnis | Inteligensi Bisnis (Business Intelligence) |
| `CSIE604276` | L1808 | Manajemen Infrastruktur | Manajemen Infrastruktur (Infrastructure Management) |
| `CSIE604378` | L1822 | Manajemen Layanan TI | Manajemen Layanan TI (IT Service Management) |
| `CSIE604279` | L1840 | Pembangunan TIK untuk Negara Berkembang | Pembangunan TIK untuk Negara Berkembang (ICT for Development) |
| `CSIE604273` | L1857 | Pengelolaan Data Besar | Pengelolaan Data Besar (Big Data Management) |
| `CSIE604284` | L1887 | Analitika Media Sosial | Analitika Media Sosial (Social Media Analytics) |
| `CSIE604186` | L1901 | Aspek Legal Keamanan Informasi dan SI/TI | Aspek Legal Keamanan Informasi dan SI/TI (Legal Aspects of Information Security and Information Technology) |
| `CSIE604181` | L1915 | Dasar-dasar Audit SI | Dasar-dasar Audit SI (Introduction to IS Audit) |
| `CSIE604183` | L1929 | Keamanan Siber Level Strategis Perusahaan | Keamanan Siber Level Strategis Perusahaan (Strategic Cybersecurity) |
| `CSIE604180` | L1946 | Manajemen Pengetahuan | Manajemen Pengetahuan (Knowledge Management) |
| `CSCE604180` | L1960 | Pemasaran Media Digital | Pemasaran Media Digital (Digital Media Marketing) |
| `CSIE604285` | L1974 | Sistem Informasi Sumber Daya Manusia | Sistem Informasi Sumber Daya Manusia (Human Resource Information Systems) |
| `CSIE604182` | L1992 | Tata Kelola SI/TI | Tata Kelola SI/TI (IT Governance) |
| `CSIE604080` | L2012 | Topik Khusus SI | Topik Khusus SI (Special Topics on IS) |
| `CSIE604160` | L2028 | E-dagang | E-dagang (E-commerce) |
| `CSIE604161` | L2042 | Kesehatan Elektronik | Kesehatan Elektronik (E-health) |
| `CSIE604163` | L2056 | Manajemen Hubungan Pelanggan | Manajemen Hubungan Pelanggan (Customer Relationship Management) |
| `CSIE604262` | L2070 | Manajemen Proses Bisnis | Manajemen Proses Bisnis (Business Process Management) |
| `CSIE604165` | L2084 | Manajemen Rantai Suplai | Manajemen Rantai Suplai (Supply Chain Management) |
| `CSCE604156` | L2104 | Forensik Digital | Forensik Digital (Digital Forensics) |
| `CSCE604258` | L2118 | Peretasan secara Etis | Peretasan secara Etis (Ethical Hacking) |
| `CSCE604243` | L2134 | Kriptografi dan Keamanan Informasi | Kriptografi dan Keamanan Informasi (Cryptography & Information Security) |
| `CSIE604290` | L2154 | Kewirausahaan SI/TI | Kewirausahaan SI/TI (Technopreneurship) |
| `CSCE6042780` | L2170 | Pengelolaan Produk Digital | Pengelolaan Produk Digital (Digital Product Management) |

## 4. Isu khusus
### 4.1 Semester 8 — TA Individu saja (app L1731–L1744)
- App: hanya `CSGE604099` "Tugas Akhir Individu", 6 SKS, wajib_fasilkom, `recommendedSemester: 8`, prasyarat `[mppi]` → `CSGE603091` (L1732–L1744).
- CourseViz IS (dataset `c` terdekode): entri identik persis — `CSGE604099`, "Tugas Akhir Individu", 6, "Wajib Fakultas", prerequisites `[CSGE603091]`. **Tidak ada** `CSGE604098` di dataset IS.
- Kontrol silang di sumber yang sama: `CSGE604098` "Tugas Akhir Proyek Kelompok", 4 SKS, prasyarat `[CSGE603091]`, **ada** di dataset CS (IK) dan AI CourseViz, **tidak ada** di IS. Jadi kelalaian (bila resmi memang mewajibkan/mengizinkan alternatif kelompok untuk SI) adalah milik CourseViz IS dan diwarisi app mentah-mentah — app setia pada CourseViz.
- Klaim resmi sebelumnya (riset di `test-reports/research-kurikulum-journey.md:101,115,136–138,422`, mengutip halaman prodi `cs.ui.ac.id/sarjana-sistem-informasi`): S8 SI = "TA Penelitian Individu **ATAU** TA Proyek Kelompok". **Verdict:** vs CourseViz = **MATCH** (klaim "CourseViz juga hanya 1 MK/6 SKS" terkonfirmasi exhaustif dari dataset terdekode); vs halaman resmi = **MISMATCH yang diwarisi dari CourseViz (UNRESOLVED dari bukti CourseViz saja)** — CourseViz tidak bisa membuktikan/menolak teks resmi, ia hanya membuktikan CourseViz sendiri tidak memuat TA Kelompok untuk IS. Jangan vonis app salah-sem8 berdasarkan CourseViz; vonisnya hanya sah vs sumber resmi di luar scope fetch ini.

### 4.2 Aritmetika pilihan menuju 144
- Wajib terdaftar: 32 MK = **116 SKS**. Kebutuhan ke `targetCredits` 144 (L1233): **28 SKS pilihan**.
- Semua 28 pilihan SI di app **dan** CourseViz = 3 SKS (28×3=84). 28 bukan kelipatan 3 → **144 persis tidak dapat dicapai** pada jalur wajib-diatas (TA Individu 6 SKS): terdekat 116+27=**143** (ambil 9 pilihan) atau 116+30=**146** (10 pilihan). Mengambil semua katalog = 200 SKS (bukan definisi kelulusan; pilihan memang subset).
- Ini bukan kontradiksi bila 144 dibaca sebagai minimum (PR UI 1/2024 Pasal 24(1) per riset sebelumnya) — 146 memenuhi minimum. Tetapi bila UI app menampilkan progres "persis 144" sebagai target tunggal, aritmetika katalog saat ini tidak akan pernah hijau persis pada jalur individu. Catatan kondisional (hipotesis, **bukan** bukti CourseViz IS): bila jalur TA Kelompok 4 SKS menggantikan Individu 6 SKS, wajib menjadi 114 dan sisa 30 SKS = tepat 10 pilihan — aritmetika resmi §4.1 akan konsisten, tetapi jalur itu tidak ada di CourseViz IS maupun app.

### 4.3 Anomali kode bersama: `CSCE6042780` (Pengelolaan Produk Digital, app L2170)
- Satu-satunya kode SI berpanjang **11 karakter**; 59 kode lain (app dan CV) berpanjang 10. Kode ini **identik di app dan CourseViz**, jadi bukan mismatch antar-sumber. Konsekuensi teknisnya sudah konsisten dua sisi: fungsi grup CourseViz mengembalikan "Lainnya" untuk kode non-10-digit, dan app juga mengelompokkannya ke `Lainnya` (L2180). Tetap layak ditandai: bila kode resmi SIAK ternyata `CSCE604278` (10 digit), kedua sumber mewarisi typo yang sama; fetch ini tidak dapat membuktikan kode resmi.

### 4.4 Hal yang sengaja tidak divonis
- `shortName` app (mis. "Manbis", "KBT") tidak ada padanannya di CourseViz (field CV hanya `code,name,credits,state,prerequisites`) — tidak dicek, bukan mismatch.
- `aliases`/`description`/`electiveGroup` teks bebas app di luar grup terstruktur tidak dibandingkan kata-per-kata; `electiveGroup` dibandingkan via logika digit kode CV dan cocok 28/28.
- Aturan sodok/penawaran per term (Gasal/Genap), syarat KRS, dan logika `evaluateCurriculum` di luar scope validasi data ini (ranah task-12).

## 5. Lampiran: 60 MK app (line, SKS, kategori, prasyarat terpetakan ke kode)
Prasyarat app ditulis sebagai id; kolom kanan = id→kode (blok SI) dan harus sama dengan `prerequisites` CourseViz (terverifikasi 60/60 termasuk urutan).
| Kode | Line | Nama app | SKS | Sem app | Kategori app | Prasyarat (kode) |
|---|---|---|---|---|---|---|
| `UIGE600004` | L1236 | MPK Agama | 2 | 1 | wajib_ui | — |
| `UIGE600003` | L1249 | MPK B. Inggris | 2 | 1 | wajib_ui | — |
| `CSGE601012` | L1269 | Kalkulus 1 | 3 | 1 | wajib_fasilkom | — |
| `CSGE601010` | L1282 | Matematika Diskret 1 | 3 | 1 | wajib_fasilkom | — |
| `CSGE601020` | L1300 | Dasar-Dasar Pemrograman 1 | 4 | 1 | wajib_fasilkom | — |
| `CSIM601190` | L1313 | Manajemen Bisnis | 3 | 1 | wajib_prodi | — |
| `CSIM601191` | L1332 | Komunikasi Bisnis dan Teknis | 3 | 1 | wajib_prodi | — |
| `UIGE600006` | L1351 | MPKT | 6 | 2 | wajib_ui | — |
| `CSGE601021` | L1370 | Dasar-Dasar Pemrograman 2 | 4 | 2 | wajib_fasilkom | CSGE601020 |
| `CSGE601011` | L1383 | Matematika Diskret 2 | 3 | 2 | wajib_fasilkom | — |
| `CSIM601251` | L1402 | Dasar-Dasar Arsitektur Komputer | 3 | 2 | wajib_prodi | — |
| `CSIM601280` | L1415 | Prinsip-prinsip Sistem Informasi | 3 | 2 | wajib_prodi | — |
| `CSGE602022` | L1436 | Pemrograman Berbasis Platform | 4 | 3 | wajib_fasilkom | CSGE601020 |
| `CSGE602040` | L1449 | Struktur Data & Algoritma | 4 | 3 | wajib_fasilkom | CSGE601020 |
| `CSGE602012` | L1466 | Aljabar Linier | 3 | 3 | wajib_fasilkom | — |
| `CSIM602155` | L1479 | Pengantar Sistem Operasi | 3 | 3 | wajib_prodi | CSIM601251 |
| `CSIM102113` | L1492 | Pengantar Statistika | 4 | 3 | wajib_prodi | CSGE601012, CSGE601010 |
| `CSGE602023` | L1507 | Pengantar Keamanan Perangkat Lunak | 3 | 4 | wajib_fasilkom | CSGE601021 |
| `CSGE602024` | L1524 | Sistem Interaksi | 3 | 4 | wajib_fasilkom | CSGE602022 |
| `CSGE602070` | L1537 | Basis Data | 4 | 4 | wajib_fasilkom | CSGE601021 |
| `CSIM602263` | L1550 | Sistem Informasi Perusahaan dan Akuntansi | 4 | 4 | wajib_prodi | CSIM601190 |
| `CSIM602281` | L1563 | Manajemen Proyek Teknologi Informasi | 3 | 4 | wajib_prodi | CSIM601280, CSIM601190 |
| `CSIM603026` | L1584 | Arsitektur dan Pemrograman Aplikasi Perusahaan | 4 | 5 | wajib_prodi | CSGE602040 |
| `CSIM603183` | L1600 | Analisis dan Perancangan Sistem Informasi | 3 | 5 | wajib_prodi | CSGE602070, CSIM601280 |
| `CSIM603182` | L1618 | Manajemen Sistem Informasi | 3 | 5 | wajib_prodi | CSIM601280 |
| `CSIM603154` | L1631 | Jaringan Komunikasi dan Data | 4 | 5 | wajib_prodi | CSIM602155 |
| `CSGE603091` | L1646 | Metodologi Penelitian & Penulisan Ilmiah | 3 | 6 | wajib_fasilkom | — |
| `CSGE603130` | L1663 | Kecerdasan Artifisial & Sains Data Dasar | 4 | 6 | wajib_fasilkom | CSIM102113, CSGE602012, CSGE602040 |
| `CSIM603229` | L1680 | Proyek Pengembangan Sistem Informasi | 6 | 6 | wajib_prodi | CSGE602024, CSGE602070, CSIM603183, CSIM603026 |
| `CSGE614093` | L1699 | Komputer dan Masyarakat | 3 | 7 | wajib_fasilkom | — |
| `CSGE604097` | L1717 | Kerja Praktik | 6 | 7 | wajib_fasilkom | — |
| `CSGE604099` | L1732 | Tugas Akhir Individu | 6 | 8 | wajib_fasilkom | CSGE603091 |
| `CSIE604274` | L1748 | Administrasi Sistem | 3 | 6 | pilihan / Teknologi Informasi | CSIM603154 |
| `CSIE604171` | L1762 | Arsitektur Perusahaan | 3 | 6 | pilihan / Teknologi Informasi | CSIM603182 |
| `CSCE604174` | L1780 | Basis Data Lanjut | 3 | 6 | pilihan / Teknologi Informasi | CSGE602070 |
| `CSIE604271` | L1794 | Inteligensi Bisnis | 3 | 6 | pilihan / Teknologi Informasi | CSGE602070 |
| `CSIE604276` | L1808 | Manajemen Infrastruktur | 3 | 6 | pilihan / Teknologi Informasi | CSIM603154, CSGE602070 |
| `CSIE604378` | L1822 | Manajemen Layanan TI | 3 | 6 | pilihan / Teknologi Informasi | CSIM603154 |
| `CSIE604279` | L1840 | Pembangunan TIK untuk Negara Berkembang | 3 | 6 | pilihan / Teknologi Informasi | CSIM601280 |
| `CSIE604273` | L1857 | Pengelolaan Data Besar | 3 | 6 | pilihan / Teknologi Informasi | — |
| `CSCE604179` | L1871 | Teknologi Mobile | 3 | 6 | pilihan / Teknologi Informasi | CSIM603154 |
| `CSIE604284` | L1887 | Analitika Media Sosial | 3 | 6 | pilihan / Sistem Informasi & Aplikasi | CSGE603130 |
| `CSIE604186` | L1901 | Aspek Legal Keamanan Informasi dan SI/TI | 3 | 6 | pilihan / Sistem Informasi & Aplikasi | — |
| `CSIE604181` | L1915 | Dasar-dasar Audit SI | 3 | 6 | pilihan / Sistem Informasi & Aplikasi | CSIM603154, CSIM601280, CSGE602070 |
| `CSIE604183` | L1929 | Keamanan Siber Level Strategis Perusahaan | 3 | 6 | pilihan / Sistem Informasi & Aplikasi | CSIM603182 |
| `CSIE604180` | L1946 | Manajemen Pengetahuan | 3 | 6 | pilihan / Sistem Informasi & Aplikasi | — |
| `CSCE604180` | L1960 | Pemasaran Media Digital | 3 | 6 | pilihan / Sistem Informasi & Aplikasi | — |
| `CSIE604285` | L1974 | Sistem Informasi Sumber Daya Manusia | 3 | 6 | pilihan / Sistem Informasi & Aplikasi | CSIM602263 |
| `CSIE604182` | L1992 | Tata Kelola SI/TI | 3 | 6 | pilihan / Sistem Informasi & Aplikasi | CSIM603182 |
| `CSIE604080` | L2012 | Topik Khusus SI | 3 | 6 | pilihan / Sistem Informasi & Aplikasi | — |
| `CSIE604160` | L2028 | E-dagang | 3 | 6 | pilihan / Sistem Perusahaan | — |
| `CSIE604161` | L2042 | Kesehatan Elektronik | 3 | 6 | pilihan / Sistem Perusahaan | CSIM602263 |
| `CSIE604163` | L2056 | Manajemen Hubungan Pelanggan | 3 | 6 | pilihan / Sistem Perusahaan | CSIM602263 |
| `CSIE604262` | L2070 | Manajemen Proses Bisnis | 3 | 6 | pilihan / Sistem Perusahaan | CSIM603183 |
| `CSIE604165` | L2084 | Manajemen Rantai Suplai | 3 | 6 | pilihan / Sistem Perusahaan | CSIM602263 |
| `CSCE604156` | L2104 | Forensik Digital | 3 | 6 | pilihan / Arsitektur & Infrastruktur | CSIM603154 |
| `CSCE604258` | L2118 | Peretasan secara Etis | 3 | 6 | pilihan / Arsitektur & Infrastruktur | CSGE601020 |
| `CSCE604243` | L2134 | Kriptografi dan Keamanan Informasi | 3 | 6 | pilihan / Komputasi & Algoritma | CSGE601010, CSGE601011, CSIM603154 |
| `CSIE604290` | L2154 | Kewirausahaan SI/TI | 3 | 6 | pilihan / Kepribadian & Keterampilan Berkarya | — |
| `CSCE6042780` | L2170 | Pengelolaan Produk Digital | 3 | 6 | pilihan / Lainnya | — |

## 6. Metode & limitasi
### Metode
1. **App:** ekstraksi programatik Python (scratch di `$env:TEMP\extract_si.py` → `si_app.json/txt`) atas slice `curriculum.ts` L1229–L2185: semua objek course diparsing untuk `id,code,shortName,name,credits,recommendedSemester,category,electiveGroup,prerequisites,softPrerequisites,minCredits,minSemester` + nomor line awal objek. Hasil: 60 course. Blok tidak diedit.
2. **CourseViz fetch:** `curl.exe -sL -A "Mozilla/5.0" "https://course.csui.dev/?prodi=IS"` → HTTP 200, 59.115 byte (`vsi_cv_is.html` di TEMP). Ukuran `?prodi=CS` identik (59.115) — petunjuk SSR mengabaikan query.
3. **SSR (terbatas, diverifikasi):** `<title>` "Peta Kurikulum Fasilkom UI - CS & IS Curriculum Map"; `<h1>` SSR = "Ilmu Komputer (IK)" (bukan SI); hanya `data-section="1"` dengan 6 `article[data-code]` Semester 1 IK (`CSGE601020, CSGE601012, UIGE600004, UIGE600003, CSGE601010, CSCM601150`) dan teks header "32 mata kuliah wajib … ditambah 38 mata kuliah pilihan". `__next_f` SSR memuat `searchParams:{}`. **Kesimpulan: SSR saja tidak dapat memvalidasi IS** — ia default IK + lazy per-section. Ini sebabnya dataset JS di bawah dipakai; tidak ada data IS yang dikarang dari SSR.
4. **JS chunk hunt:** seluruh 12 chunk yang dirujuk SSR diunduh ke TEMP (`vsi_chunk1..12.js`). Chunk halaman `app/page-d79441b0e934c546.js` memuat lima dataset ter-obfuscate (`JSON.parse('...'.replace(/[ -~]/g, e => ALPHABET[e.charCodeAt(0)-32]))`, substitusi ASCII→ASCII) dengan pemetaan eksplisit `y={CS:o, IS:c, AI:u, CS_KKI:…, IS_KKI:…}`. Dataset IS = variabel `c`: didekode dengan mereplikasi substitusi persis (alfabet 95 karakter diekstrak dari chunk yang sama), lalu `json.loads` — bersih, 60 entri, tanpa edit manual.
5. **Semester & grup CourseViz:** dataset IS tidak punya field semester. Penempatan section adalah fungsi resmi situs di chunk `646-3a05448dc36efd03.js` (modul 4546, fungsi section `r`): untuk non-CS/AI/KKI (termasuk IS) section ditentukan urutan substring nama (S1: mpk+agama/inggris, kalkulus, matdis 1, DDP 1, manajemen bisnis, komunikasi bisnis; S2: mpkt/terintegrasi, DDP 2, matdis 2, arsitektur komputer, prinsip sistem informasi; S3: PBP, struktur data, aljabar, sistem operasi, statistika/stat; S4: keamanan perangkat lunak, sistem interaksi, basis data, perusahaan dan akuntansi, manajemen proyek; S5: APAP, analisis dan perancangan, manajemen sistem informasi, jaringan komunikasi; S6: proyek pengembangan/propensi, metodologi penelitian, sains data dasar/kecerdasan artifisial; S7: komputer dan masyarakat, kerja praktik; S8: tugas akhir/penelitian/kelompok; state Pilihan → `pilihan` lebih dulu). Fungsi ini direplikasi verbatim di Python dan dibandingkan ke `recommendedSemester`+section app. Grup pilihan mengikuti fungsi `l()` situs yang sama: digit ke-9 kode (indeks 8, hanya bila panjang=10) → {1 Matematika & Komputasi Ilmiah, 2 Pemrograman & RPL, 3 Pengolahan Informasi Cerdas, 4 Komputasi & Algoritma, 5 Arsitektur & Infrastruktur, 6 Sistem Perusahaan, 7 Teknologi Informasi, 8 Sistem Informasi & Aplikasi, 9 Kepribadian & Keterampilan Berkarya}, selain itu "Lainnya".
6. **Pembandingan:** per kode union app∪CV: nama (mentah + ternormalisasi tanpa sufiks `(...)`), SKS, kategori (pemetaan 4 nilai), semester/section, prasyarat sebagai set kode (dan cek urutan), grup pilihan. Semua skrip scratch berada di `$env:TEMP` dengan prefix nama unik `vsi_*` (agent paralel ILKOM/AI memakai TEMP yang sama — tabrakan nama file generik terdeteksi dini dan dihindari).

### Limitasi
- **Bukan validasi vs kurikulum resmi/BAAK/SIAK.** Tolok ukur adalah CourseViz per brief. Klaim resmi Sem8 TA Kelompok dinilai hanya sejauh CourseViz dapat membuktikan ketiadaannya di peta IS — vonis vs resmi memerlukan halaman/PDF resmi (sudah ada di riset task-7, dikutip apa adanya §4.1).
- **Penempatan semester CV bersifat heuristik situs** (substring nama), bukan field otoritatif per-MK di dataset. Replikasi verbatim mengurangi risiko salah tafsir, tetapi bila nama MK ambigu (mis. substring `stat`/`penelitian`) urutan cabang fungsi menentukan hasil — cabang S6 mendahului S8 sehingga MPPI jatuh di S6, konsisten dengan app. Kecocokan 32/32 tetap dicatat sebagai match terhadap logika tampil CourseViz, bukan terhadap dokumen kurikulum.
- **Dataset ter-obfuscate** diasumsikan sebagai sumber yang sama dengan yang dirender klien (pemetaan variabel `IS:c` eksplisit di chunk yang sama; tidak ada fetch JSON/API lain di chunk halaman — pencarian `fetch(`/`.json`/`/api/` kosong). Risiko sisa: situs dapat memperbarui chunk tanpa mengubah URL prodi; fetch tanggal 2026-12-09 ini adalah snapshot.
- Nama Inggris dalam kurung CV diperlakukan sebagai anotasi, bukan bagian nama inti — dasar penilaian ini dinyatakan eksplisit di §3.2 agar pembaca dapat menolak kategori "format" bila menghendaki kesamaan string mentah (32/60 identik mentah).
- Snapshot SSR dicatat apa adanya; karena SSR mengabaikan `?prodi=IS`, bukti visual per-artikel SSR untuk IS memang **parsial secara inheren** dan tidak dipakai sebagai bukti per-MK — bukti per-MK berasal dari dataset JS yang dirender situs untuk IS. Tidak ada kode/nama/prasyarat yang diinventarisasi dari tebakan.

---
*Artefak pendukung (di luar workspace, scratch TEMP): `si_app.json`, `vsi_cv_c.json` (dataset IS terdekode), `vsi_compare.txt`, `vsi_compare2.txt`. Laporan ini satu-satunya file workspace yang ditulis validator V-SI.*
