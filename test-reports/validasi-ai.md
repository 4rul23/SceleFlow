# Validasi Data Kurikulum AI/KA (Kecerdasan Artifisial) Semester 1–8

- **App key:** `ai` · **Display:** Kecerdasan Artifisial
- **Sumber app:** `packages/shared/src/curriculum.ts`, blok `FASILKOM_CURRICULUM.ai` (baris 2187–2903), `targetCredits: 144` (baris 2191)
- **Sumber pembanding:** CourseViz https://course.csui.dev/?prodi=AI (diambil via `curl.exe`, lihat Metode)
- **Tanggal pengambilan:** 2026-12-09 (Asia/Bangkok)
- **Status task:** task-11 (validasi subagent V-AI)

## Jawaban singkat

**Versus CourseViz: VALID — identik.** Seluruh 46 mata kuliah katalog AI di app
(31 wajib + 15 pilihan) sama persis dengan katalog AI CourseViz pada kode, nama,
SKS, semester (wajib), dan kategori. Tidak ada mata kuliah app-only maupun
CourseViz-only.

**Versus daftar resmi KA (klaim riset sebelumnya): BELUM VALID pada 2 mata kuliah.**
App mendaftarkan **kedua** Tugas Akhir (Individu 6 SKS *dan* Proyek Kelompok 4 SKS)
sebagai `wajib_fasilkom` mandiri, ditambah **Komputer dan Masyarakat (3 SKS)**.
Kursus-kursus ini juga ada di CourseViz, jadi ini warisan katalog CourseViz — bukan
kesalahan salin app. Aritmetika klaim resmi terverifikasi dari ekstraksi kami:
121 SKS wajib terdaftar − 4 (TA Kelompok) − 3 (Komas) = **114 SKS / 29 MK**, persis
angka “resmi” yang diklaim. Status resmi Komas sendiri masih UNVERIFIED dari sumber
primer dalam validasi ini (lihat Keterbatasan).

**Aritmetika target 144:** katalog terdaftar berjumlah 168 SKS (121 wajib + 47
pilihan) — itu total katalog, bukan beban yang harus ditempuh. Untuk mencapai 144,
mahasiswa butuh pilihan tambahan 23 SKS bila kedua TA + Komas dihitung, 27 SKS pada
jalur tunggal app (TA Individu + Komas = 117), atau 30 SKS pada jalur resmi
(114). Rumus `remainingCredits` app (`curriculum.ts:3571-3574`) berbasis SKS
*completed+taking* aktual terhadap 144, jadi **tidak otomatis double-count TA** —
kecuali bila pengguna menandai kedua TA sebagai selesai. Risiko nyatanya adalah
label “31 wajib”: lulusan jalur tunggal akan selamanya tampak belum menyelesaikan
satu MK wajib (TA alternatifnya), karena app tidak punya struktur *either/or* untuk TA.

---

## 1. Verdict per jenis mismatch

| Aspek yang dibandingkan | Hasil (app vs CourseViz `?prodi=AI`) | Jumlah mismatch |
|---|---|---|
| Jumlah MK katalog | App 46 (31 wajib + 15 pilihan) = CourseViz 46 (31 wajib + 15 pilihan, 168 SKS) | 0 |
| Himpunan kode MK | Identik; app-only = ∅, CourseViz-only = ∅ | 0 |
| Nama MK (string persis) | Identik untuk 46/46 kode | 0 |
| SKS per MK | Identik untuk 46/46 kode | 0 |
| Semester rekomendasi (wajib) | Identik untuk 31/31 MK wajib | 0 |
| Kategori | Identik 46/46 setelah pemetaan `Wajib Universitas→wajib_ui`, `Wajib Fakultas→wajib_fasilkom`, `Wajib Program Studi→wajib_prodi`, `Pilihan→pilihan` | 0 |
| Prasyarat (graf) | Himpunan tak-berubah identik; lihat catatan representasi §3 | 0 semantik |
| Prasyarat (field mentah) | 6 MK berbeda representasi hard/soft; 3 MK berbeda representasi aturan pseudo | 9 representasional |
| Duplikat kode/id | Tidak ada di app maupun CourseViz | 0 |
| Prasyarat menggantung (dangling) | Tidak ada di app; di CourseViz hanya 3 pseudo-rule (bukan kode MK) | 0 |
| Ekstra vs daftar resmi KA (klaim riset sebelumnya, bukan CourseViz) | TA Proyek Kelompok (4 SKS) + Komputer dan Masyarakat (3 SKS) | **2 MK / 7 SKS** |
| Struktur TA ganda | Keduanya `wajib_fasilkom` mandiri di app **dan** di CourseViz; tanpa penanda alternatif | 1 isu desain (terburuk) |

## 2. Tabel per semester: App vs CourseViz

Semester CourseViz diambil dari fungsi pemetaan semester AI di chunk
`646-3a05448dc36efd03.js` (modul 4546): daftar kode eksplisit per semester 1–8,
MK di luar daftar itu → seksi `pilihan`. Pilihan AI di CourseViz ber-state
`Pilihan` (15 MK, 47 SKS); di app ke-15 pilihan ber-`recommendedSemester: 6` —
ini penanda awal ketersediaan, **bukan** beban Semester 6.

| Semester | App (wajib) | CourseViz (wajib) | Kode per semester (identik) | Verdict |
|---|---|---|---|---|
| 1 | 6 MK / 20 SKS | 6 MK / 20 SKS | `CSGE601020` DDP 1 (4), `CSAM601011` Kalkulus Univariat (4), `CSAM601010` LSD (4), `CSAM601012` Struktur Linear (4), `UIGE600004` MPK Agama (2), `UIGE600003` MPK Bahasa Inggris (2) | ✅ MATCH |
| 2 | 5 MK / 20 SKS | 5 MK / 20 SKS | `CSGE601021` DDP 2 (4), `CSGE602040` SDA (4), `CSAM601022` Desain Produk KA (3), `CSAM601014` Probabilitas dan Statistika (3), `UIGE600007` MPK Terintegrasi (6) | ✅ MATCH |
| 3 | 5 MK / 18 SKS | 5 MK / 18 SKS | `CSGE602070` Basis Data (4), `CSAM602013` Kalkulus Multivariat (3), `CSAM602131` Representasi Pengetahuan dan Penalaran (3), `CSAM602150` Pengantar Arsitektur Komputer dan Sistem Operasi (4), `CSAM602130` Sains Data dan Pemelajaran Mesin (4) | ✅ MATCH |
| 4 | 5 MK / 20 SKS | 5 MK / 20 SKS | `CSAM602232` Pemelajaran Dalam (4), `CSAM602241` Pencarian dan Optimisasi (4), `CSAM602233` Penglihatan Komputer (4), `CSAM602251` Rekayasa dan Operasi Sistem KA (4), `CSAM602271` Rekayasa Data (4) | ✅ MATCH |
| 5 | 5 MK / 18 SKS | 5 MK / 18 SKS | `CSAM603090` Etika KA (3), `CSAM603152` Jaringan Sistem Komputer (4), `CSAM603135` Kecerdasan Artifisial Generatif (4), `CSGE603091` MPPI (3), `CSAM603134` Pengolahan Bahasa Manusia (4) | ✅ MATCH |
| 6 (wajib) | 1 MK / 6 SKS | 1 MK / 6 SKS | `CSAM603223` Proyek Pengembangan Produk KA (6) | ✅ MATCH |
| 6 (pilihan) | 15 MK / 47 SKS (`recommendedSemester: 6`) | 15 MK / 47 SKS (seksi Pilihan) | Lihat §4 | ✅ MATCH |
| 7 | 2 MK / 9 SKS | 2 MK / 9 SKS | `CSGE604097` Kerja Praktik (6), `CSGE614093` Komputer dan Masyarakat (3) | ✅ MATCH vs CourseViz · ⚠️ Komas dipertanyakan vs resmi (§5) |
| 8 | 2 MK / 10 SKS | 2 MK / 10 SKS | `CSGE604099` Tugas Akhir Individu (6), `CSGE604098` Tugas Akhir Proyek Kelompok (4) | ✅ MATCH vs CourseViz · ❌ TA ganda vs resmi (§5) |
| **Total wajib** | **31 MK / 121 SKS** | **31 MK / 121 SKS** | — | ✅ MATCH vs CourseViz |
| **Total katalog** | **46 MK / 168 SKS** | **46 MK / 168 SKS** | target app 144 SKS (`curriculum.ts:2191`) | — |

## 3. Perbedaan representasi prasyarat (9 MK, bukan mismatch semantik)

CourseViz memakai semantik: `prerequisites` = **semua** prasyarat (hard ∪ lunak),
`softPrerequisites` = himpunan bagian yang lunak (chunk 646, fungsi `f(e,t) =
!!e.softPrerequisites?.includes(t)` menandai sisi lunak). App memisah:
`prerequisites` = hard saja, `softPrerequisites` = lunak saja. Setelah dinormalisasi
ke (hard ∪ lunak, lunak), **kedua graf identik untuk seluruh 46 MK**.

| MK (app id, baris id) | App: hard / lunak | CourseViz: prerequisites / softPrerequisites | Penilaian |
|---|---|---|---|
| `probstat` — Probabilitas dan Statistika, `curriculum.ts:2327` | hard `[lsd]` / lunak `[kaluni]` | pre `[CSAM601010, CSAM601011]` / soft `[CSAM601011]` | Representasional; union identik |
| `kalmul` — Kalkulus Multivariat, `:2373` | hard `[kaluni]` / lunak `[struklin]` | pre `[CSAM601011, CSAM601012]` / soft `[CSAM601012]` | Representasional; union identik |
| `roska` — Rekayasa dan Operasi Sistem KA, `:2474` | hard `[dpka, pakso]` / lunak `[sdpm]` | pre `[CSAM601022, CSAM602150, CSAM602130]` / soft `[CSAM602130]` | Representasional; union identik |
| `eka` — Etika KA, `:2507` | hard `[]` / lunak `[roska]` | pre `[CSAM602251]` / soft `[CSAM602251]` | Representasional*; perhatikan di bawah |
| `kag` — Kecerdasan Artifisial Generatif, `:2534` | hard `[pemdal]` / lunak `[roska]` | pre `[CSAM602232, CSAM602251]` / soft `[CSAM602251]` | Representasional; union identik |
| `pppk` — Proyek Pengembangan Produk KA, `:2586` | hard `[roska, jsk]` / lunak `[eka, kag, rekdat]` | pre `[CSAM602251, CSAM603152, CSAM603090, CSAM603135, CSAM602271]` / soft `[CSAM603090, CSAM603135, CSAM602271]` | Representasional; union identik |
| `mppi` — MPPI, `:2548` | `prerequisites: []`, `minSemester: 5` | pseudo `prerequisites: ["Semester 5"]` | Ekuivalen (CourseViz menerjemahkan jadi “minimal semester 5”) |
| `kp` — Kerja Praktik, `:2605` | `prerequisites: []`, `minCredits: 97` | pseudo `prerequisites: ["97 SKS"]` | Ekuivalen (“minimal 97 SKS”) |
| `komas` — Komputer dan Masyarakat, `:2619` | `prerequisites: []`, `minSemester: 7` | pseudo `prerequisites: ["Semester 7"]` | Ekuivalen (“minimal semester 7”) |

\* `eka` adalah satu-satunya kasus di mana perbedaan representasi bisa berimplikasi
perilaku bila pembaca menafsirkan field `prerequisites` CourseViz sebagai hard:
Etika KA tidak punya hard prereq di app (hanya lunak `roska`), sehingga app
mengizinkannya diambil bersamaan dengan ROSKA (dengan status at-risk), sedangkan
pembacaan harfiah field CourseViz akan menampilkan ROSKA sebagai prasyarat biasa.
Karena CourseViz sendiri menandai ROSKA sebagai `softPrerequisites` untuk MK ini,
semantiknya lunak di kedua sumber — bukan mismatch data.

## 4. Pilihan (15 MK / 47 SKS) — identik

Himpunan pilihan app = himpunan pilihan CourseViz, nama/SKS/prasyarat semantik
identik; grup elektif app (`Pengolahan Informasi Cerdas` 12, `Pemrograman &
Rekayasa Perangkat Lunak` 1, `Komputasi & Algoritma` 1, `Teknologi Informasi` 1)
tidak punya padanan di CourseViz (CourseViz hanya punya seksi Pilihan datar).

| Kode | Nama | SKS |
|---|---|---|
| `CSAE604236` | Analitika Data Sosial | 3 |
| `CSAE604131` | Graf Pengetahuan | 3 |
| `CSAE604034` | Kecerdasan Artifisial Tepi | 3 |
| `CSEA604031` | Pemelajaran Mesin Graf | 3 |
| `CSAE604030` | Pemelajaran Mesin Klasik | 3 |
| `CSAE604233` | Pemelajaran Penguatan | 3 |
| `CSAE604032` | Pemrosesan Bahasa Lisan | 3 |
| `CSAE604037` | Penambangan Data | 3 |
| `CSAE604033` | Peramalan Kuantitatif | 3 |
| `CSAE604232` | Robotika | 3 |
| `CSAE604135` | Temu-Balik Informasi | 4 |
| `CSAE604035` | Visualisasi Data dan Informasi | 3 |
| `CSAE604222` | Pemrograman Logika | 4 |
| `CSAE604240` | Bioinformatika | 3 |
| `CSAE604070` | Basis Data Kecerdasan Artifisial | 3 |

## 5. Temuan terburuk: TA ganda + Komas (vs klaim resmi 29 MK / 114 SKS)

### 5.1 Bukti app

- `ta_individu` — `CSGE604099`, 6 SKS, `wajib_fasilkom`, Sem 8, prasyarat `[mppi]`
  (`curriculum.ts:2639-2651`, id di `:2640`). Tanpa `electiveGroup`/penanda alternatif.
- `ta_kelompok` — `CSGE604098`, 4 SKS, `wajib_fasilkom`, Sem 8, prasyarat `[mppi]`
  (`curriculum.ts:2652-2668`, id di `:2653`). Juga tanpa penanda alternatif, tanpa
  `minCredits`/`minSemester` khusus.
- `komas` — `CSGE614093`, 3 SKS, `wajib_fasilkom`, Sem 7, `minSemester: 7`
  (`curriculum.ts:2618-2636`, id di `:2619`).

Keduanya adalah MK wajib independen dalam model data; tidak ada struktur
“pilih salah satu”. Pola yang sama dipakai blok ILKOM (`curriculum.ts:610,623`),
sementara SI hanya mendaftarkan `ta_individu` (`:1733`) — pola ini meniru katalog
CourseViz per program, bukan struktur resmi either/or.

### 5.2 Bukti CourseViz

Blob data AI CourseViz (lihat Metode) memuat persis ketiga MK di atas dengan
state `Wajib Fakultas`: `CSGE604099` Tugas Akhir Individu 6 SKS (pre `CSGE603091`),
`CSGE604098` Tugas Akhir Proyek Kelompok 4 SKS (pre `CSGE603091`),
`CSGE614093` Komputer dan Masyarakat 3 SKS (pre `Semester 7`); dan fungsi
semester AI menempatkan `CSGE614093` di Semester 7 serta kedua TA di Semester 8.
Jadi **pertanyaan “apakah app mengarang?” — tidak. CourseViz juga mendaftarkan
keduanya sebagai wajib.** Perbedaan hanya terhadap daftar resmi KA.

### 5.3 Aritmetika (terverifikasi dari ekstraksi sendiri)

| Skenario | MK wajib terhitung | SKS wajib | SKS pilihan agar total 144 |
|---|---|---|---|
| Terdaftar di app/CourseViz (kedua TA + Komas) | 31 | 121 | 23 |
| Jalur tunggal app: TA Individu saja (+ Komas) | 30 | 117 | 27 |
| Jalur tunggal app: TA Kelompok saja (+ Komas) | 30 | 115 | 29 |
| **Resmi (klaim riset sebelumnya): TA Individu saja, tanpa Komas** | **29** | **114** | **30** |
| Alternatif keliru: buang TA Individu + Komas | 29 | 112 | 32 |

Hanya pengurangan TA Kelompok (4) + Komas (3) yang menghasilkan tepat **29 MK /
114 SKS**; ini menguatkan bahwa pada daftar resmi, TA yang dipertahankan adalah
**Tugas Akhir Individu (6 SKS)** (“Undergraduate Thesis”), dan TA Kelompok +
Komas adalah tambahan katalog. Angka 114 juga konsisten dengan penjumlahan
kelompok resmi pada riset sebelumnya
(`test-reports/research-kurikulum-journey.md:141-161`).

### 5.4 Apakah mahasiswa double-count TA?

- **Di aritmetika kredit: tidak otomatis.** `remainingCredits` app =
  `targetCredits (144) − (completedCredits + takingCredits)`
  (`curriculum.ts:3563,3571-3574`), yaitu dari transkrip aktual pengguna. Mahasiswa
  jalur resmi (114 wajib resmi + 30 pilihan = 144) mencapai sisa 0 meskipun TA
  Kelompok/Komas belum selesai.
- **Di representasi beban wajib: ya, menyesatkan.** Mahasiswa tersebut akan tampil
  belum menyelesaikan 1–2 MK `wajib_fasilkom` selamanya (TA alternatif, dan Komas
  bila tidak diambil), dan label katalog “31 wajib” melebih-lebihkan MK yang harus
  ditempuh (jalur tunggal: 30 versi app, 29 versi resmi).
- **Double-count hanya terjadi bila pengguna menandai kedua TA selesai** — model
  data tidak mencegahnya karena keduanya MK wajib biasa yang bisa ter-match dari
  transkrip/manual completion. Dampaknya terbatas pada tampilan progres diri
  (bukan berkas resmi), tetapi tetap keluhan validitas data.

Rekomendasi tindak lanjut (di luar cakupan validasi, tanpa mengubah source):
tandai pasangan TA sebagai alternatif (mis. satu grup wajib-pilih-satu) dan
putuskan status Komas KA dari sumber resmi Fasilkom; pertimbangkan label
“31 MK terdaftar di peta” alih-alih “31 wajib”.

## 6. Metode

Seluruh scratch disimpan di `$env:TEMP` (`C:\Users\lenovo\AppData\Local\Temp`);
source tidak diubah.

1. **Ekstraksi app (programatik).** Skrip Python membaca
   `packages/shared/src/curriculum.ts` baris 2187–2903 (blok `ai`, batas blok
   diverifikasi terhadap kunci top-level berikutnya dan penutup di `:2901-2903`),
   lalu mem-parsing setiap objek MK: `id, code, shortName, name, credits,
   recommendedSemester, category, prerequisites, softPrerequisites, minCredits,
   minSemester, electiveGroup` + nomor baris. Hasil: 46 MK; agregasi per semester/
   kategori dihitung dari JSON hasil ekstraksi (bukan hitung manual). Interface
   fields diverifikasi di `:20-35`.
2. **Pengambilan CourseViz.** `curl.exe -sL -A "Mozilla/5.0"
   "https://course.csui.dev/?prodi=AI"` → 59.115 byte HTML. **SSR HTML bukan data
   AI**: halaman ter-render default CS/Ilmu Komputer (hanya seksi 1, 6 artikel CS;
   script inline awal membaca `?prodi=` dan memilih program secara client-side;
   nav semester SSR menunjukkan hitungan CS). Karena itu data AI diburu di chunk JS.
3. **Chunk JS.** Seluruh 14 chunk dari HTML diunduh; hanya dua yang memuat data AI:
   - `646-3a05448dc36efd03.js` (modul 4546): fungsi penentu seksi — bila state
     `Pilihan/Elective` → `pilihan`; untuk program `AI`, pemetaan kode→semester
     eksplisit (Sem1 `CSAM601011, CSAM601010, CSAM601012, CSGE601020, UIGE600004,
     UIGE600003`; Sem2 `UIGE600007, CSAM601014, CSGE602040, CSAM601022, CSGE601021`;
     Sem3 `CSAM602013, CSAM602131, CSAM602130, CSAM602150, CSGE602070`; Sem4
     `CSAM602241, CSAM602233, CSAM602232, CSAM602251, CSAM602271`; Sem5 `CSGE603091,
     CSAM603090, CSAM603134, CSAM603135, CSAM603152`; Sem6 `CSAM603223`; Sem7
     `CSGE604097, CSGE614093`; Sem8 `CSGE604099, CSGE604098`; sisanya `pilihan`),
     plus logika `softPrerequisites` dan penerjemahan pseudo-rule.
   - `app/page-d79441b0e934c546.js`: lima blob `JSON.parse("…".replace(/[ -~]/g, …))`
     (substitusi-karakter → JSON). Didekode dengan Node v24 (ekstraksi ekspresi
     `JSON.parse(…)` seimbang-kurung dari teks chunk, lalu `eval` pada ekspresi itu
     sendiri) → blob `o`=CS reguler (70 MK), `c`=SI (60), **`u`=AI (46 MK, 168 SKS)**,
     `h`=CS_KKI (25), `p`={} kosong. Blob AI berisi per kode: `name, credits, state`
     (`Wajib Universitas/Fakultas/Program Studi/Pilihan`), `prerequisites` (kode),
     `softPrerequisites` (kode). Identitas program AI pada blob `u` tak ambigu dari
     kode-kode `CSAM*`/`CSAE*` eksklusif AI.
4. **Perbandingan.** Skrip Python membandingkan per kode: nama (string persis),
   credits, semester (app `recommendedSemester` vs peta seksi CourseViz; pilihan
   dibandingkan sebagai kategori), kategori (dengan pemetaan state), dan graf
   prasyarat dinormalisasi (app hard∪lunak vs CourseViz `prerequisites`; lunak vs
   lunak; pseudo-rule CourseViz vs `minCredits/minSemester` app). Truncasi tampilan
   SSR (“+N lainnya” pada kartu) **tidak dipakai** — seluruh prasyarat diambil dari
   blob terdekode, jadi tidak ada prasyarat parsial dalam laporan ini.
5. **Klaim resmi 29/114** dicocokkan hanya secara aritmetika terhadap ekstraksi
   sendiri (§5.3) dan dirujuk silang ke dokumen riset repo yang sudah ada
   (`test-reports/research-kurikulum-journey.md:141-189,421-423`); halaman resmi
   `cs.ui.ac.id` tidak diambil ulang dalam tugas ini.

## 7. Keterbatasan

- **SSR ≠ AI.** `curl` atas `?prodi=AI` mengembalikan shell CS; seluruh klaim
  CourseViz di laporan ini bersumber dari chunk JS terdekode, bukan HTML SSR.
  Bila CourseViz mengubah hash chunk/deploy, blob dan pemetaan semester bisa
  bergeser — nama file chunk di atas adalah bukti versi yang dipakai.
- **Dekode blob memakai `eval` atas ekspresi dari chunk itu sendiri** (lingkungan
  lokal, hanya membaca). Hasilnya JSON murni (objek per kode) dan konsisten internal
  (46 kode, tanpa kode asing), sehingga risiko salah-decode rendah; substitusi
  karakter di chunk bersifat deterministik.
- **Prasyarat di CourseViz hanya level kode MK + pseudo-rule.** Tidak ada data
  “minimum semester/SKS” selain tiga pseudo-rule di atas; untuk MK lain data
  CourseViz memang tidak menyatakan syarat tambahan, dan app pun tidak menambahkan
  (kecuali pemisahan hard/lunak §3).
- **Semester pilihan bersifat konvensi representasi** yang berbeda (app: 6;
  CourseViz: seksi tersendiri). Perbandingan semester hanya bermakna untuk wajib.
- **Status resmi Komas dan TA alternatif tidak diverifikasi primer** dalam tugas
  ini (pengambilan halaman resmi di luar cakupan; `web_fetch/web_search` dinyatakan
  rusak untuk tugas ini). Vonis “vs resmi” di §5 bertumpu pada aritmetika ekstraksi
  sendiri + dokumen riset sebelumnya di repo; bila halaman resmi berubah atau
  Komas ternyata syarat Fasilkom bersama untuk KA, selisihnya menyusut dari 2 MK
  menjadi 1 MK (TA alternatif saja).
- Validasi ini membandingkan **katalog kurikulum** saja. Ia tidak memvalidasi
  pencocokan transkrip (aliases/kode lama), penawaran per term (ganjil/genap), atau
  perilaku UI di luar rumus `remainingCredits` yang dikutip.
