# Research R3 — Kurikulum & Student Journey Fasilkom UI vs SceleFlow

**Scope:** Ilmu Komputer (ILKOM/CS), Sistem Informasi (SI/IS), Kecerdasan Artifisial (KA/AI).
**Metode:** `web_search` (Tavily keyless, sering 429) + fetch langsung via `curl` dan
r.jina.ai reader (tool `web_fetch` di sesi ini error: *multiple usable web providers are
registered*). Tanggal akses: 2026-12-09.

> **Temuan infrastruktur penting di awal:** `course.cs.ui.ac.id` **tidak ter-resolve**
> (`curl: (6) Could not resolve host: course.cs.ui.ac.id`, 2026-12-09). Situs peta kurikulum
> yang hidup adalah **CourseViz di [course.csui.dev](https://course.csui.dev/)** — dan justru
> itulah sumber yang diklaim README app. `akademik.ui.ac.id` juga NXDOMAIN (Google DoH,
> Status 3); `www.ui.ac.id` tidak terjangkau langsung dari jaringan riset ini (curl 000,
> resolve 152.118.147.93), tetapi subdomain UI lain (`cs.ui.ac.id`, `eng.ui.ac.id`,
> `wiki.cs.ui.ac.id` via reader) bisa diakses.

Sumber utama yang dipakai berulang:

- CourseViz: <https://course.csui.dev/?prodi=CS> · `?prodi=IS` · `?prodi=AI`
  (halaman menampilkan "32 mata kuliah wajib … ditambah 38 mata kuliah pilihan" untuk IK,
  dst., dengan total per semester)
- Halaman prodi resmi: [cs.ui.ac.id/sarjana-ilmu-komputer](https://cs.ui.ac.id/sarjana-ilmu-komputer/) ·
  [sarjana-sistem-informasi](https://cs.ui.ac.id/sarjana-sistem-informasi/) ·
  [sarjana-kecerdasan-artifisial](https://cs.ui.ac.id/sarjana-kecerdasan-artifisial/)
- [Peraturan Rektor UI No. 1/2024 tentang Penyelenggaraan Program Sarjana](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf)
  (berlaku untuk mahasiswa terdaftar Gasal 2024/2025+, Pasal 64)
- [Wiki Fasilkom — Panduan Pembimbing Akademis](https://wiki.cs.ui.ac.id/mediawiki/index.php/Panduan_Pembimbing_Akademis)
  (vintage Genap 2017/2018 — dipakai hanya untuk mekanisme lama yang masih struktural,
  diberi label vintage)

---

## 1. Per prodi: total SKS, struktur, distinctive upper years

### 1.1 ILKOM — 144 SKS, 8 semester, 32 wajib terdaftar + 38 pilihan (katalog)

Fakta resmi:

- "proses pembelajaran setara dengan **144 satuan kredit semester (SKS)** yang dapat
  diselesaikan dalam waktu empat tahun … minimum 144 SKS"; kurikulum "dirancang untuk
  dapat diselesaikan dalam **delapan semester**". ([cs.ui.ac.id/sarjana-ilmu-komputer](https://cs.ui.ac.id/sarjana-ilmu-komputer/))
- Beban belajar program sarjana "paling sedikit **144 sks**" dan TA **4–6 SKS**
  (PR UI 1/2024 Pasal 24). Masa tempuh kurikulum 8 semester; masa studi maksimum
  **14 semester** (Pasal 26) — *catatan drift:* FAQ lama di halaman yang sama masih
  menyebut maksimum 12 semester; PR 2024 yang lebih baru menyebut 14.
- Daftar wajib resmi per semester (halaman prodi, tanpa kode/SKS di halaman itu):
  S1: MPKA, MPKBI, Kalkulus 1, MD1, DDP1, PSD · S2: MPKT, MD2, DDP2, POK, Kalkulus 2 ·
  S3: PBP, SDA, ALIN, OS, STATPROB · S4: BASDAT, SISTER, PKPL, TBA, PROGJUT ·
  S5: KASDAT, JARKOM, ANUM, DAA, RPL · S6: MPPI, PPL, **Pilihan** ·
  S7: KOMAS, KP, **Pilihan** · S8: **TA Individu ATAU TA Kelompok**, Pilihan.
  ([cs.ui.ac.id/sarjana-ilmu-komputer](https://cs.ui.ac.id/sarjana-ilmu-komputer/))

Struktur SKS per semester (CourseViz, identik dengan transkripsi app — lihat §5):

| Sem | MK wajib terdaftar | SKS wajib terdaftar | Isi khas |
|---|---|---|---|
| 1 | 6 | **18** | paket tetap (lihat §2) |
| 2 | 5 | 19 | MPKT 6 SKS mendominasi |
| 3 | 5 | 18 | SDA, PBP, OS |
| 4 | 5 | 18 | Basdat, TBA, Adpro |
| 5 | 5 | 17 | DAA, KASDAD, Anum |
| 6 | 2 | 9 | MPPI + PPL (6 SKS) + mulai **Pilihan** |
| 7 | 2 | 9 | KOMAS + **KP (6 SKS)** + Pilihan |
| 8 | 2 | 10 | TA Individu (6) **atau** TA Kelompok (4) + Pilihan |

([course.csui.dev/?prodi=CS](https://course.csui.dev/?prodi=CS))

Aritmetika kelulusan ILKOM:

- Jumlah "wajib terdaftar" = 32 karena **kedua alternatif TA dicantumkan keduanya**
  (TA Individu 6 + TA Kelompok 4 = 10 SKS di S8). Jalur tunggal (pilih TA Individu)
  = 32−1 = 31 MK, 118−4 = **114 SKS wajib**.
- Sisa menuju 144 = **30 SKS pilihan** (jalur TA Individu) atau 34 SKS (jalur TA Kelompok).
  Katalog pilihan ILKOM = 38 MK dengan total katalog SKS 123 (36+36+18+14+6+7+3+3 per
  kelompok bidang di CourseViz) — mahasiswa mengambil subset ±30 SKS.
  ([course.csui.dev/?prodi=CS](https://course.csui.dev/?prodi=CS))

Distinctive upper years ILKOM:

- **KP — Kerja Praktik (6 SKS, S7):** prasyarat "Mahasiswa sudah mengumpulkan **100 SKS**"
  (CourseViz, kode CSGE604097). Sumber sekunder Fasilkom (katalog perpustakaan fakultas)
  menegaskan: KP wajib di semester VII dengan syarat minimal 100 SKS, dan kebijakan
  fakultas mengizinkan KP saat libur semester genap agar tidak mengganggu semester VII.
  (lontar.cs.ui.ac.id via DDG, 2026-12-09)
- **MPPI (S6) → TA (S8):** TA Individu 6 SKS *atau* TA Proyek Kelompok 4 SKS; mata kuliah
  spesial yang belum selesai berkode **BS** dan tidak dihitung ke SKS/IPS/IPK
  (PR 1/2024 Pasal 40(1)).
- **Pilihan berbasis lab riset:** halaman resmi ILKOM menyatakan ada 6 laboratorium +
  1 pusat penelitian yang relevan untuk IK, dan peta relevansi pilihan↔lab dimaksudkan
  membantu mahasiswa tingkat akhir memilih TA. ([cs.ui.ac.id/sarjana-ilmu-komputer](https://cs.ui.ac.id/sarjana-ilmu-komputer/))

### 1.2 SI — 144 SKS, 32 wajib (semua jalur tunggal, hanya 1 TA terdaftar) + 28 pilihan

Fakta resmi:

- "pembelajaran setara dengan **144 SKS** … dalam waktu empat tahun", gelar S.Kom,
  dirancang 8 semester. ([cs.ui.ac.id/sarjana-sistem-informasi](https://cs.ui.ac.id/sarjana-sistem-informasi/))
- Daftar resmi per semester: S1 (7): MPK Agama, MPK B. Inggris, Kalkulus, MD1, DDP1,
  MANBIS, KOMBISTEK · S2: MPKT, DDP2, MD2, DDAK, PPSI · S3: PBP, SDA, ALIN, PSO,
  Pengantar Statistika · S4: PKPL, SISTER, BASDAT, SIPA, MANPRO · S5: APAP, APSI/Anaperancis,
  MSI, JARKOMDAT, Pilihan · S6: PROPENSI, MPPI, KASDD, Pilihan · S7: KOMAS, KP, Pilihan ·
  S8: **TA Penelitian Individu ATAU TA Proyek Kelompok**, Pilihan.
  ([cs.ui.ac.id/sarjana-sistem-informasi](https://cs.ui.ac.id/sarjana-sistem-informasi/))

Struktur SKS per semester (CourseViz):

| Sem | MK wajib | SKS | Isi khas |
|---|---|---|---|
| 1 | 7 | **20** | paket tetap + Manbis/Kombistek |
| 2 | 5 | 19 | MPKT 6 SKS |
| 3 | 5 | 18 | Pengstat 4 SKS |
| 4 | 5 | 17 | SIPA 4 SKS |
| 5 | 4 | 14 | APAP 4, JKD 4 + Pilihan mulai lebih awal |
| 6 | 3 | 13 | PROPENSI 6 SKS + KASDD |
| 7 | 2 | 9 | KOMAS + KP 6 SKS |
| 8 | 1 | 6 | TA Individu (**hanya satu entri di CourseViz**) |

([course.csui.dev/?prodi=IS](https://course.csui.dev/?prodi=IS))

Aritmetika & ketegangan SI:

- Total wajib terdaftar = 116 SKS; kebutuhan ke 144 = **28 SKS pilihan**, tetapi
  **28 MK pilihan SI di katalog semuanya 3 SKS** → 116+27=143 atau 116+30=146.
  Ini *bukan* kontradiksi (syaratnya minimum 144, Pasal 24(1) PR 1/2024) tetapi
  menunjukkan salah satu dari: (a) SKS APAP/JKD di CourseViz (masing-masing 4) lebih
  besar dari dokumen kurikulum lama, atau (b) ada komponen 1–2 SKS di luar katalog
  CourseViz. **UNVERIFIED** — butuh bukti penawaran SIAK untuk memastikan.
- Dokumen tertua yang bisa diverifikasi penuh, **Kurikulum OBE 2020 SI**
  ([kurikulumSI-OBE-v6-270820.pdf](https://cs.ui.ac.id/wp-content/uploads/2020/10/kurikulumSI-OBE-v6-270820.pdf)),
  memakai skema berbeda: Wajib UI 9 + Wajib Fakultas 48 + Wajib Prodi 43 +
  Pilihan Bidang Minat 24 + Pilihan Bebas 20 = 144; S1=20, S2=18 (MPKT UIGE600006
  **5 SKS**, bukan 6), S3=17 (termasuk MPPI CSGE602091 di S3!), S4=20 (APAP
  CSIM602221 **3 SKS**), S5=16 (JKD **3 SKS**). **Kesimpulan: PDF 2020 adalah revisi
  lama.** App + CourseViz + halaman prodi terkini konsisten satu sama lain
  (MPPI pindah ke S6, APAP berkode CSIM603026, MPKT 6 SKS); jangan vonis app salah
  berdasarkan PDF 2020 saja.
- Perbedaan resmi vs CourseViz/app: halaman prodi resmi menulis S8 SI =
  "TA Penelitian Individu **ATAU** TA Proyek Kelompok", sedangkan CourseViz/app SI
  hanya mendaftarkan **TA Individu** (S8: 1 MK, 6 SKS). Ini **MISMATCH kecil vs sumber
  resmi**, mewarisi omission CourseViz. (Bandingkan §5, baris SI-TA.)

### 1.3 KA (Prodiska) — prodi terbaru, kurikulum berbahasa Inggris, wajib resmi 114 SKS terhitung

Fakta resmi ([cs.ui.ac.id/sarjana-kecerdasan-artifisial](https://cs.ui.ac.id/sarjana-kecerdasan-artifisial/)):

- Gelar **S.Kom**, durasi **4 tahun (8 semester)**. Halaman resmi **tidak menyatakan
  angka 144** secara eksplisit di teks yang terambil — total 144 untuk KA adalah
  inferensi dari PR 1/2024 Pasal 24(1) (minimum 144 untuk semua sarjana) + target app.
- Kurikulum wajib resmi terdaftar per kelompok (nama Inggris + SKS):
  *Mathematical Foundations*: Logic and Discrete Structures (4), Univariate Calculus (4),
  Multivariate Calculus (3), Linear Structure (4), Statistics and Probability (3) = 18 ·
  *Programming Foundations*: PF1 (4), PF2 (4), DSA (4) = 12 ·
  *General Requirements*: Religion (2), English (2), Integrated Character Development (6),
  Internship (6), Research Methodology and Scientific Writing (3), Undergraduate Thesis (6) = 25 ·
  *AI Modeling and Ethics*: AI Ethics (3), Data Science and Machine Learning (4),
  Knowledge Representation and Reasoning (3), Search and Optimization (4), Deep Learning (4),
  Computer Vision (4), Natural Language Processing (4), Generative AI (4) = 30 ·
  *Data, Systems, and Solution Development*: Databases (4), Data Engineering Foundations (4),
  Introduction to Computer Architecture and Operating Systems (4), Architecture/Engineering/
  Operations of AI Applications (4), Computer System Networks (4), AI Product Design (3),
  AI Product Development Project (6) = 29.
  **Total wajib resmi terhitung = 29 MK, 114 SKS.**
- Pilihan resmi (15 nama): AI Databases, Bioinformatics, Data & Information Visualization,
  Data Mining, Classical Machine Learning, Edge AI, Graph Machine Learning,
  Information Retrieval, Knowledge Graph, Large-scale Social Data Analytics,
  Logic Programming, Quantitative Forecasting, Reinforcement Learning, Robotics,
  Spoken Language Processing — "dapat disesuaikan atau ditambah berdasarkan perkembangan
  riset dan teknologi terbaru". ([cs.ui.ac.id/sarjana-kecerdasan-artifisial](https://cs.ui.ac.id/sarjana-kecerdasan-artifisial/))

Struktur app/CourseViz KA (untuk perbandingan): S1 6 MK/20 SKS, S2 5/20, S3 5/18,
S4 5/20, S5 5/18, S6 1/6 (Proyek Pengembangan Produk KA), S7 2/9 (KP + Kommas),
S8 2/10 (TA Individu + TA Kelompok terdaftar keduanya); pilihan 15 MK (37+4+3+3 SKS
katalog per kelompok). ([course.csui.dev/?prodi=AI](https://course.csui.dev/?prodi=AI))

Perbedaan KA vs ILKOM/SI yang terbukti:

1. **Bobot matematika lebih berat & lebih awal:** Logic 4 SKS (ILKOM Matdis1 hanya 3),
   Univariate Calculus 4 (vs Kalkulus 1: 3), Linear Structure 4 di **S1** (ILKOM: Alin 3 SKS di S3).
2. **Tanpa PSD/POK/SO/TBA/DAA sebagai mata kuliah terpisah** — digabung menjadi
   *Introduction to Computer Architecture and Operating Systems* (4 SKS) dan
   *Computer System Networks* (4 SKS).
3. **AI bukan "pilihan" melainkan inti wajib sejak S3** (SDPM→Pemdal/Pengkom/Penopt→
   KAG/PBM/EKA), ditambah **AI Ethics sebagai wajib tersendiri** dan
   *Generative AI* sebagai wajib (bukan pilihan seperti di ILKOM).
4. **Proyek produk AI 6 SKS di S6** (padanan PPL ILKOM / PROPENSI SI) dan Internship 6 SKS.
5. **Prasyarat lunak eksplisit** — CourseViz menandai "(lunak)" khusus di KA (lihat §3);
   ILKOM/SI tidak memakai penanda lunak di CourseViz.
6. Halaman resmi **tidak mencantumkan Komputer & Masyarakat** sebagai wajib KA, dan
   hanya mencantumkan **satu** Undergraduate Thesis (6 SKS) — bandingkan app yang
   menambahkan Komas (3 SKS) + mendaftarkan TA Kelompok sebagai MK terpisah (§5).

---

## 2. Semester 1 ILKOM reality (kode terverifikasi)

Enam mata kuliah, 18 SKS — **kode dan SKS terkonfirmasi identik** di tiga sumber
independen: CourseViz (SSR), Kurikulum OBE 2020 SI untuk subset bersama, dan
halaman prodi resmi (nama, tanpa kode):

| Kode | Nama | SKS | Kategori (CourseViz) |
|---|---|---|---|
| CSGE601020 | Dasar-Dasar Pemrograman 1 | 4 | Wajib Fakultas |
| CSGE601012 | Kalkulus 1 | 3 | Wajib Fakultas |
| CSGE601010 | Matematika Diskret 1 | 3 | Wajib Fakultas |
| CSCM601150 | Pengantar Sistem Digital | 4 | Wajib Program Studi |
| UIGE600004 | MPK Agama | 2 | Wajib UI |
| UIGE600003 | MPK Bahasa Inggris | 2 | Wajib UI |
| **Total** | | **18** | |

Sumber: [course.csui.dev/?prodi=CS](https://course.csui.dev/?prodi=CS) (SSR memuat
`data-code="CSGE601020"`, `CSGE601012`, `CSGE601010`, `CSCM601150`, `UIGE600004`,
`UIGE600003` dengan label kategori di atas; nav semester: "Semester 1: 6 mata kuliah,
18 SKS"); nama-nama yang sama di [halaman ILKOM resmi](https://cs.ui.ac.id/sarjana-ilmu-komputer/)
("Semester 1 MPK Agama (MPKA) MPK B. Inggris (MPKBI) Kalkulus 1 (KALKULUS1)
Matematika Diskret 1 (MD1) Dasar-Dasar Pemrograman 1 (DDP1) Pengantar Sistem Digital (PSD)").

Verifikasi kode yang diminta:

- **`CSGE601020` = DDP 1** ✓ (CourseViz + PF1Demo Fasilkom memakai kode yang sama
  untuk *Programming Foundations 1 (CSGE601020)*).
- **`CSGE601010` = Matematika Diskret 1** ✓ (bukan Matdis 2).
- **`CSGE601011` = Matematika Diskret 2** (S2, 3 SKS, di CourseViz "Tanpa prasyarat").
  **Bukan Kalkulus 1.** Kalkulus 1 yang benar = **`CSGE601012`** (3 SKS).
  PDF kurikulum SI 2020 menegaskan hal yang sama secara eksplisit:
  `CSGE601012 Kalkulus 1 3` dan `CSGE601011 Matematika Diskret 2 3`.
  ([kurikulumSI-OBE-v6-270820.pdf](https://cs.ui.ac.id/wp-content/uploads/2020/10/kurikulumSI-OBE-v6-270820.pdf))
  Terdapat kode lama yang bertabrakan: app sendiri mendokumentasikan
  *"Guard legacy CSGE601011 (old Kalkulus 1 code vs new Matdis 2 code)"*
  ([curriculum.ts:3128](packages/shared/src/curriculum.ts#L3128)) — artinya kode
  601011 pernah dipakai untuk Kalkulus 1 pada kurikulum lama, kini dipakai Matdis 2.
- **Pancasila/Kewarganegaraan/olahraga/seni di S1?** Tidak ada sebagai MK tersendiri
  di S1 ILKOM pada daftar resmi/CourseViz. Kebutuhan UI tersebut terpenuhi lewat
  MPKA (2) + MPKBI (2) di S1 dan **MPKT 6 SKS di S2** (label CourseViz: *MPK Terintegrasi*,
  kode UIGE600007 untuk ILKOM/KA; UIGE600006 untuk SI).
- **Semester 1 bersifat paket:** "Pada semester pertama, setiap mahasiswa diharuskan
  mengambil semua mata kuliah yang sudah ditentukan."
  ([cs.ui.ac.id/sarjana-ilmu-komputer](https://cs.ui.ac.id/sarjana-ilmu-komputer/))

Semester 1 KA (untuk kontras): DDP1 CSGE601020 (4) + Kalkulus Univariat CSAM601011 (4) +
Logika dan Struktur Diskret CSAM601010 (4) + Struktur Linear CSAM601012 (4) + Agama
UIGE600004 (2) + B. Inggris UIGE600003 (2) = **6 MK, 20 SKS**
([course.csui.dev/?prodi=AI](https://course.csui.dev/?prodi=AI)) — cocok dengan daftar
resmi KA di §1.3, dan **bukan** daftar ILKOM.

Semester 1 SI: 7 MK, 20 SKS = ILKOM-S1 minus PSD, plus Manajemen Bisnis CSIM601190 (3)
dan Komunikasi Bisnis dan Teknis CSIM601191 (3); Kalkulus di PDF lama berkode
CSGE601012 dan bernama "Kalkulus 1" (halaman resmi terkini menuliskannya "Kalkulus (KALKULUS)").
([course.csui.dev/?prodi=IS](https://course.csui.dev/?prodi=IS) ·
[kurikulumSI-OBE-v6-270820.pdf](https://cs.ui.ac.id/wp-content/uploads/2020/10/kurikulumSI-OBE-v6-270820.pdf))

---

## 3. Prasyarat DAG reality: keras vs lunak, ambang C, sodok, mengulang

### 3.1 Dua jenis prasyarat di CourseViz/app

- **Prasyarat keras ("Prasyarat X"):** MK tidak bisa diambil sebelum prasyarat lulus.
  Contoh ILKOM: DDP2 ← DDP1; SDA ← DDP1; PBP ← DDP1; SO ← POK; POK ← PSD;
  Statprob ← Kalkulus 1 + MD1; TBA ← MD1 + MD2; KASDAD ← Statprob + SDA + Alin;
  PPL ← RPL + Basdat + Adpro; TA ← MPPI. ([course.csui.dev/?prodi=CS](https://course.csui.dev/?prodi=CS))
  Catatan non-intuitif yang terverifikasi: **Matdis 2 berprasyarat "tidak ada"**
  (tidak mensyaratkan Matdis 1), tetapi TBA mensyaratkan keduanya.
- **Prasyarat lunak ("(lunak)"):** hanya ditandai CourseViz untuk **KA**, misalnya
  Probstat ← LSD (keras) + KalUni (lunak); Kalmul ← KalUni + StrukLin (lunak);
  ROSKA ← DPKA + PAKSO + SDPM (lunak); EKA ← ROSKA (lunak saja);
  KAG ← PemDal + ROSKA (lunak); PPPK ← ROSKA + JSK + EKA/KAG/RekDat (lunak).
  ([course.csui.dev/?prodi=AI](https://course.csui.dev/?prodi=AI))
  App menranskripsikan keenamnya persis sebagai `softPrerequisites`
  ([curriculum.ts:2336](packages/shared/src/curriculum.ts#L2336),
  [:2382](packages/shared/src/curriculum.ts#L2382),
  [:2487](packages/shared/src/curriculum.ts#L2487),
  [:2516](packages/shared/src/curriculum.ts#L2516),
  [:2543](packages/shared/src/curriculum.ts#L2543),
  [:2598](packages/shared/src/curriculum.ts#L2598)) — tetapi dengan perilaku lebih
  ketat dari makna "lunak" pada umumnya: soft yang hilang tetap membuat status
  **locked** ([curriculum.ts:3386-3390](packages/shared/src/curriculum.ts#L3386-L3390));
  bedanya hanya "sudah pernah diambil (walau gagal) = soft terpenuhi"
  ([curriculum.ts:3344-3345](packages/shared/src/curriculum.ts#L3344-L3345)).
  **UNVERIFIED** apakah SIAK benar-benar memblokir soft-prereq; label "(lunak)" di
  CourseViz mengimplikasikan boleh ditempuh bersamaan/belum lulus.
- **Prasyarat non-MK:** KP ILKOM/SI "Prasyarat 100 SKS" ([course.csui.dev/?prodi=CS](https://course.csui.dev/?prodi=CS));
  KP KA "**Prasyarat 97 SKS**" ([course.csui.dev/?prodi=AI](https://course.csui.dev/?prodi=AI));
  Komas ILKOM "Mahasiswa sudah mengumpulkan 100 SKS"; Komas KA "Prasyarat Semester 7";
  MPPI KA "Prasyarat Semester 5". App mengkodekannya sebagai `minCredits`/`minSemester`
  ([curriculum.ts:584](packages/shared/src/curriculum.ts#L584),
  [:603](packages/shared/src/curriculum.ts#L603),
  [:2561](packages/shared/src/curriculum.ts#L2561),
  [:2614](packages/shared/src/curriculum.ts#L2614),
  [:2633](packages/shared/src/curriculum.ts#L2633)) — MATCH dengan CourseViz.

### 3.2 "Minimal C" — yang sebenarnya diatur peraturan

PR UI 1/2024 **tidak** menulis kalimat "prasyarat minimal C" secara eksplisit untuk
pemenuhan prasyarat sebuah MK; yang diatur adalah:

- Evaluasi hasil belajar / putus studi dihitung **hanya dari MK dengan nilai minimal C**:
  akhir S2 ≥24 SKS, S4 ≥48, S6 ≥72, S8 ≥96, S10 ≥120, dan akhir masa studi seluruh
  beban belajar selesai "dengan nilai minimal C" (Pasal 56).
- IPK "memperhitungkan semua mata kuliah … dengan nilai minimal C" (Pasal 41(4)).
- Lulus sarjana mensyaratkan IPK ≥ 2,00 (Pasal 48(3)(d)).
  ([PR UI 1/2024](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf))

Implikasi praktisnya (dan yang diimplementasikan app sebagai
`PASSING_LETTER_GRADES = A…C`, `FAILED = D,E`
[curriculum.ts:2938-2948](packages/shared/src/curriculum.ts#L2938-L2948)):
nilai **D/E tidak memenuhi** prasyarat maupun evaluasi. Panduan PA Fasilkom (vintage
2017/18, mekanisme struktural masih sama) menegaskan hal yang sama:
"Yang diperhitungkan dalam evaluasi hanya mata kuliah dengan nilai minimal C."
([wiki.cs.ui.ac.id](https://wiki.cs.ui.ac.id/mediawiki/index.php/Panduan_Pembimbing_Akademis))

### 3.3 Mengulang (retake) — aturan tidak ramah "perbaiki nilai"

- PR 1/2024 Pasal 40(5): "Dalam hal Mahasiswa mengambil ulang mata kuliah, maka
  **nilai kelulusan mata kuliah tersebut didasarkan pada nilai terakhir** yang diperoleh."
- Panduan PA Fasilkom merinci konsekuensi yang lebih tajam (perlu dicantumkan apa
  adanya, vintage 2017/18):
  (a) mengulang MK yang belum lulus (D/E) → diambil nilai terakhir;
  (b) mengulang MK yang **sudah lulus (C atau lebih baik)** → **semua nilai ikut
  diperhitungkan untuk IPK**, tetapi status lulus mengikuti MK terakhir:
  *"Jika mahasiswa memperoleh C … dan mengambil lagi namun memperoleh D, maka
  statusnya belum lulus untuk mata kuliah tersebut."*
  ([wiki.cs.ui.ac.id](https://wiki.cs.ui.ac.id/mediawiki/index.php/Panduan_Pembimbing_Akademis))
- Cum laude mensyaratkan **tanpa mengulang mata kuliah** (PR 1/2024 Pasal 48(6)(c)) —
  mengulang demi IPK menutup predikat tertinggi apa pun hasil akhirnya.
- Semua MK yang diambil termasuk yang diulang **tetap tercantum di transkrip**
  (Pasal 46(3)).

### 3.4 Sodok — definisi operasional & pagarnya

"Sodok" adalah slang kampus Fasilkom untuk **mengambil MK lebih awal dari semester
rekomendasi kurikulum** (bukan istilah di PR). Tidak ditemukan definisi resmi
terindeks untuk kata ini (pencarian DDG 2026-12-09 nihil untuk situs resmi);
yang bisa diverifikasi adalah mekanisme di baliknya:

- Pengambilan MK dibatasi **jatah SKS oleh IPS semester terakhir berstatus Aktif**
  (Pasal 18(2)) dengan tabel Pasal 19(2) PR 1/2024:
  IPS <2,00 → **12** · 2,00–2,49 → **15** · 2,50–2,99 → **18** · 3,00–3,49 → **21** ·
  ≥3,50 → **24 SKS**. Sem 1–2 maksimum 20 SKS; Sem 3+ maksimum 24; Semester Antara maks 9.
- Tabel yang sama **persis** diimplementasikan app
  ([curriculum.ts:2927-2936](packages/shared/src/curriculum.ts#L2927-L2936)) — **MATCH**.
- Halaman prodi resmi juga menyatakan hal yang sama secara naratif: S1 semua MK
  ditentukan; semester berikutnya maks SKS ditentukan IPS sebelumnya; mahasiswa
  berprestasi baik dapat meminta PA melebihi jatah. ([cs.ui.ac.id/sarjana-ilmu-komputer](https://cs.ui.ac.id/sarjana-ilmu-komputer/))
- **Implikasi sodok:** hanya mahasiswa dengan IPS ≥3,00 (jatah ≥21 dari paket ±18–20)
  yang punya ruang ±3–6 SKS untuk menyodok 1 MK; IPS <3,00 praktis tidak bisa sodok
  tanpa menunda MK wajib paket.
- App menambahkan pagar sendiri yang **tidak bersumber dari PR/CourseViz**:
  MK rekomendasi **Semester ≥6 tidak bisa disodok** sama sekali
  (`NO_SODOK_MIN_SEMESTER = 6`, [curriculum.ts:45](packages/shared/src/curriculum.ts#L45);
  status sodok hanya untuk rekomendasi ≥ current+2 **dan** <6,
  [curriculum.ts:3402-3413](packages/shared/src/curriculum.ts#L3402-L3413)).
  Ditambah pagar paritas Gasal/Genap dari digit ke-8 kode
  ([curriculum.ts:2976-2980](packages/shared/src/curriculum.ts#L2976-L2980):
  '0'=both, '1'=odd, '2'=even) — mekanisme ini **UNVERIFIED** terhadap penawaran
  SIAK aktual (CourseViz tidak mengkodekan paritas penawaran).
  Verdict sodok-app: **MATCH pada jatah SKS & prasyarat keras; UNVERIFIED pada
  pagar Sem-6 dan digit-ke-8.**
- Titik gesek nyata sodok/IRS di SIAK (vintage tapi struktural): SIAK **belum bisa
  menangani prasyarat lintas prodi** — MK yang sama-sama lulus dari prodi lain
  (mis. DDAK SI → Sistem Operasi ILKOM) dianggap belum memenuhi prasyarat oleh
  sistem; IRS tidak ditolak tetapi diteruskan ke Wakil Dekan dengan catatan PA.
  ([wiki.cs.ui.ac.id](https://wiki.cs.ui.ac.id/mediawiki/index.php/Panduan_Pembimbing_Akademis), poin 15–16)
- Kelebihan SKS karena terdesak evaluasi juga harus lewat persetujuan Wakil Dekan
  pada masa add/drop (poin 6 wiki yang sama) — ini jalur resmi "sodok paksa" di UI.

---

## 4. Student journey harian/semester & pain points

Timeline maba → IRS berikutnya (yang bertanda ✓ punya sumber eksternal; sisanya
label eksplisit sebagai konteks umum/app):

| Tahap | Realita | Sumber |
|---|---|---|
| Masuk UI | Jalur SNBT/SIMAK UI (tes) dan SNBP/PPKB/SJP (tanpa tes) berlaku juga untuk KA; Fasilkom **tidak menerima mahasiswa pindahan** dari PT lain. | [KA resmi](https://cs.ui.ac.id/sarjana-kecerdasan-artifisial/) · FAQ [ILKOM](https://cs.ui.ac.id/sarjana-ilmu-komputer/) |
| Pra-kuliah maba | **DDP-0 oleh ARUNG** (program pembekalan maba Fasilkom): Python dari nol, miniquiz berulang, mentor kakak tingkat, materi "mirip banget sama pas DDP1" — testimoni mahasiswa '25 (ILKOM & SI). Ini bukti anekdotal, bukan dokumen resmi fakultas. | [ddp0.csui.dev](https://ddp0.csui.dev/) |
| Herregistrasi + IRS S1 | Registrasi administrasi (bayar) + registrasi akademik (isi IRS) sesuai Kalender Akademik; IRS yang belum dibayar sampai batas akhir **dibatalkan** (Pasal 11(6)); sejak Gasal 2016/17 IRS boleh diisi dulu dengan status "Menunggu Konfirmasi Pembayaran" sampai PA menyetujui (wiki PA poin 1, vintage). | [PR 1/2024 Pasal 11](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf) · [wiki PA](https://wiki.cs.ui.ac.id/mediawiki/index.php/Panduan_Pembimbing_Akademis) |
| S1 paket | Semua MK S1 ditentukan kurikulum, tidak ada pilihan (ILKOM 18 SKS / SI 20 / KA 20). | [ILKOM resmi](https://cs.ui.ac.id/sarjana-ilmu-komputer/) |
| Kuliah 16 minggu | 1 SKS = 45 jam/semester dalam 16 minggu (Pasal 23); semester ≥16 minggu termasuk UTS/UAS (Pasal 39). Bentuk belajar: terbimbing + penugasan terstruktur + mandiri (Pasal 25) — beban mandiri adalah bagian definisi SKS, bukan opsional. | [PR 1/2024](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf) |
| LMS & lab | SCELE adalah LMS Fasilkom ([scele.cs.ui.ac.id](https://scele.cs.ui.ac.id/)); sistem asisten lab **SIasisten** ada di [siasisten.cs.ui.ac.id](https://siasisten.cs.ui.ac.id/login) (keberadaan terverifikasi; detail alur di balik login tidak diperiksa). Kaitannya dengan app: app demo memodelkan DDP1 dengan **Lab 10× + Kuis 4× + TP 4×** dan PSD **Lab 6×** — pola ini *app-internal*, belum terverifikasi ke BRP resmi per kelas. | eksistensi sistem via DDG |
| Presensi | Di bawah kehadiran minimum → kode **T** dan dihitung bobot 0 di IPS (Pasal 40(4)); persentase minimum **tidak** ditetapkan PR (level fakultas/MK) — angka "75%" yang beredar **tidak** ditemukan sumber resminya di riset ini, jangan dikutip sebagai fakta. | [PR 1/2024 Pasal 40(4)](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf) |
| UTS/UAS → nilai | Nilai masuk sistem; revisi nilai hanya untuk koreksi kesalahan, paling lambat tengah semester berikutnya, lewat Dekan/Wadek (Pasal 39(4)–(5) rentang pasal penilaian). Kode BS (belum selesai, untuk KP/TA berkelanjutan) dan I (incomplete → otomatis E setelah 1 bulan) tidak masuk IPS/IPK (Pasal 40(1)(3)). | [PR 1/2024](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf) |
| IPS → IRS berikutnya | Jatah SKS ditentukan IPS semester terakhir berstatus Aktif (tidak termasuk Semester Antara), maks tabel Pasal 19(2); PA menyetujui IRS (Pasal 17–20). Mahasiswa ber-IPS rendah bisa **terkunci di bawah kebutuhan evaluasi** (contoh wiki: lulus 3 SKS di S1 → jatah 12, padahal evaluasi S2 menuntut 24 lulus ≥C → perlu rekomendasi PA + approval Wadek saat add/drop). | [PR 1/2024 Pasal 18–20](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf) · [wiki PA poin 6](https://wiki.cs.ui.ac.id/mediawiki/index.php/Panduan_Pembimbing_Akademis) |
| Evaluasi 2-semesteran | Gagal mencapai ambang lulus ≥C (24/48/72/96/120 SKS) = Putus Studi (Pasal 56), dengan kebijakan fakultas tambahan yang disetujui unit UI (Pasal 56(2)). | [PR 1/2024 Pasal 56](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf) |
| Semester Antara | Opsional, 8 minggu termasuk ujian; maks 9 SKS; bukan semester terakhir; hanya MK yang ditawarkan fakultas/prodi; syarat terdaftar aktif di genap sebelumnya (Pasal 59–62). Nilai semester pendek historis tidak dihitung dalam evaluasi genap berjalan (wiki PA poin 7, vintage — selaraskan dengan PR terbaru sebelum dipakai app). | [PR 1/2024 Pasal 59–63](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf) |
| KP → TA → lulus | KP (≥100 SKS ILKOM/SI; ≥97 KA di CourseViz) → TA 4–6 SKS (BS selama berjalan) → unggah TA ke repositori (Pasal 49) → lulus bila semua kewajiban selesai dengan **IPK ≥2,00** dan tidak melampaui masa studi maks (Pasal 48). | [PR 1/2024](https://eng.ui.ac.id/wp-content/uploads/PR-2024-NO-1-Tentang-Penyelenggaraan-Program-Sarjana-1.pdf) |

Pain points yang **tersumber** (bukan karangan):

1. **Jepit jatah-vs-evaluasi di awal studi.** Gagal di S1 (paket tetap, 18–20 SKS)
   langsung memangkas jatah S2 ke 12–15 SKS (PR Pasal 19), sementara evaluasi akhir
   S2 menuntut ≥24 SKS lulus ≥C (Pasal 56(1)(a)). Jalan keluarnya birokratis:
   rekomendasi PA + approval Wakil Dekan pada add/drop (wiki PA poin 6).
2. **Retake bisa menghapus kelulusan.** Nilai terakhir menentukan lulus/tidak
   (Pasal 40(5)); versi Fasilkom: C lalu retake dapat D = belum lulus, dan kedua
   nilai tetap masuk IPK. Ini jebakan nyata bagi strategi "ulangi untuk naikkan IPK".
3. **Prasyarat lintas prodi buta di sistem.** Lulus MK prodi sebelah tidak terbaca
   SIAK → IRS manual ke Wadek dengan catatan PA (wiki PA poin 15–16).
4. **IRS batal bila tunggakan.** Belum bayar sampai akhir periode → IRS dibatalkan;
   tunggakan → tidak bisa registrasi akademik semester berikutnya (Pasal 11(6)–(8)).
5. **Kosong dua semester = keluar otomatis**, dan masa kosong tetap terhitung masa
   studi (Pasal 21). Cuti 1–2 semester terhitung masa studi pada PR 2024
   (Pasal 51(2)) — berbeda dari wiki vintage yang menyebut cuti tidak dihitung;
   **gunakan PR 2024**.
6. **Transisi maba ke DDP1 yang curam** adalah alasan DDP-0/ARUNG ada: peserta
   melaporkan nol pengalaman coding sebelum program (testimoni, anekdotal).
   Beban "pre-class quiz / miniquiz mingguan", shift lab, kerja kelompok, asistensi —
   pada riset ini hanya terverifikasi **keberadaan sistemnya** (SCELE, SIasisten) dan
   pola mingguan pada testimoni DDP-0; frekuensi per MK tidak terverifikasi ke BRP
   resmi dan **tidak** dilaporkan sebagai fakta di sini.

---

## 5. APP GAP CHECK — klaim app vs realita

Legenda: **MATCH** = sama dengan sumber otoritatif terkini · **MISMATCH** = bertentangan ·
**UNVERIFIED** = sumber otoritatif tidak ditemukan / saling bertentangan antar-revisi.

| # | Klaim di app (file:line) | Realita (sumber) | Verdict |
|---|---|---|---|
| 1 | ILKOM "32 wajib + 38 pilihan", SI "32+28", KA "31+15" ([README.md:42](README.md#L42)); komentar katalog `// Pilihan ILKOM (38)` ([curriculum.ts:640](packages/shared/src/curriculum.ts#L640)), `SI (28)` ([:1746](packages/shared/src/curriculum.ts#L1746)), `AI (15)` ([:2670](packages/shared/src/curriculum.ts#L2670)). Total `category:"pilihan"` di file = 81 = 38+28+15. | CourseViz: IK "32 mata kuliah wajib dalam 8 semester, ditambah 38 pilihan"; IS pilihan "28 mata kuliah"; AI pilihan "15 mata kuliah". Jumlah wajib per semester CourseViz menjumlah tepat ke 32/32/31. ([csui.dev CS](https://course.csui.dev/?prodi=CS) · [IS](https://course.csui.dev/?prodi=IS) · [AI](https://course.csui.dev/?prodi=AI)) | **MATCH** (dengan catatan #2) |
| 2 | Hitungan "wajib" mendaftarkan **kedua** alternatif TA sekaligus untuk ILKOM ([curriculum.ts:610-638](packages/shared/src/curriculum.ts#L610-L638)) & KA ([:2640-2668](packages/shared/src/curriculum.ts#L2640-L2668)); resmi: TA Individu **ATAU** TA Kelompok. | Halaman resmi ILKOM S8: "Tugas Akhir Individu (TA) Pilihan **ATAU** Tugas Akhir Proyek Kelompok". CourseViz juga mendaftarkan keduanya (S8: 2 MK, 10 SKS) — jadi app setia pada CourseViz, tetapi angka "32/31 wajib" adalah **MK terdaftar**, bukan MK yang harus ditempuh (jalur tunggal: ILKOM 31 MK/114 SKS wajib; KA 30 MK/117 SKS versi app). | **MATCH vs CourseViz; menyesatkan vs resmi** — label README sebaiknya "terdaftar di peta" |
| 3 | SI hanya mendaftarkan **TA Individu** di S8 ([curriculum.ts:1731-1744](packages/shared/src/curriculum.ts#L1731-L1744), S8=1 MK). | Halaman resmi SI S8: "Tugas Akhir (TA) Penelitian Individu Pilihan **ATAU** Tugas Akhir (TA) Proyek Kelompok Pilihan". CourseViz IS juga hanya 1 MK/6 SKS di S8 — omission diwarisi app. | **MISMATCH vs resmi** (warisan CourseViz) |
| 4 | KA menambahkan **Komputer & Masyarakat** 3 SKS wajib S7 ([curriculum.ts:2619-2636](packages/shared/src/curriculum.ts#L2619-L2636)). | Daftar wajib resmi KA ([cs.ui.ac.id](https://cs.ui.ac.id/sarjana-kecerdasan-artifisial/)) tidak memuat Komas; total resmi terhitung 114 SKS/29 MK. App KA = 114 + Komas 3 = 117 SKS jalur tunggal. CourseViz AI memang memuat Komas ("Prasyarat Semester 7") — tidak jelas apakah ini persyaratan Fasilkom bersama atau tambahan CourseViz. | **MISMATCH vs daftar resmi KA** (=MATCH vs CourseViz); UNVERIFIED status resminya |
| 5 | `targetCredits: 144` untuk ketiga prodi ([curriculum.ts:128](packages/shared/src/curriculum.ts#L128), [:1233](packages/shared/src/curriculum.ts#L1233), [:2191](packages/shared/src/curriculum.ts#L2191)). | ILKOM & SI resmi: 144 SKS eksplisit. KA resmi: tidak menyebut 144; PR 1/2024 Pasal 24(1) mewajibkan minimum 144 untuk sarjana UI. | **MATCH** (KA via PR, bukan halaman prodinya) |
| 6 | Semester 1 ILKOM katalog: DDP1 4 `CSGE601020`, Kalkulus 1 3 `CSGE601012`, Matdis 1 3 `CSGE601010`, PSD 4 `CSCM601150`, Agama 2 `UIGE600004`, B.Inggris 2 `UIGE600003` ([curriculum.ts:131-226](packages/shared/src/curriculum.ts#L131-L226)) = 18 SKS. | Identik CourseViz + PDF SI 2020 (subset bersama) + nama di halaman resmi (§2). | **MATCH** |
| 7 | Kode lama `CSGE601011` dijaga sebagai kode Kalkulus 1 lama yang **bukan** Matdis 2 ([curriculum.ts:3128-3133](packages/shared/src/curriculum.ts#L3128-L3133)). | CourseViz & PDF 2020: `CSGE601011` = Matdis 2; Kalkulus 1 = `CSGE601012`. | **MATCH** (guard benar & perlu) |
| 8 | Demo web S1: Kalkulus 1 berkode **`CSGE601011`** 3 SKS ([demo-semester1.ts:134](apps/web/src/data/demo-semester1.ts#L134)). | Kode itu kini milik Matdis 2 (S2). Kalkulus 1 = `CSGE601012`. Lihat juga baris 7 (app sendiri tahu). | **MISMATCH** (memakai kode legacy yang sudah bertabrakan) |
| 9 | Demo web S1 memuat **MPKT `UIGE600001` 4 SKS di Semester 1** ([demo-semester1.ts:157-179](apps/web/src/data/demo-semester1.ts#L157-L179)) dan **tidak memuat MPK Agama**. | S1 ILKOM resmi/CourseViz: Agama `UIGE600004` 2 SKS di S1; MPKT ada di **S2** (`UIGE600007` 6 SKS ILKOM/KA, `UIGE600006` SI). | **MISMATCH** (MK salah semester, kode & SKS salah, Agama hilang) |
| 10 | Demo web S1: Bahasa Inggris berkode **`UIGE600002`** ([demo-semester1.ts:182](apps/web/src/data/demo-semester1.ts#L182)). | Resmi/CourseViz/PDF: `UIGE600003` 2 SKS. (App katalog sendiri memakai 003 sebagai kode utama + 002 sebagai alias di [curriculum.ts:181](packages/shared/src/curriculum.ts#L181).) | **MISMATCH** |
| 11 | Demo web S1 kategori: DDP 1, Matdis 1, PSD semuanya **"Wajib Prodi"** ([demo-semester1.ts:65](apps/web/src/data/demo-semester1.ts#L65), [:89](apps/web/src/data/demo-semester1.ts#L89), [:113](apps/web/src/data/demo-semester1.ts#L113)); Kalkulus "Wajib Fakultas". | CourseViz: DDP1/Matdis1/Kalkulus1 = **Wajib Fakultas**; PSD = Wajib Program Studi. Katalog app sendiri: ddp1/matdis1 `wajib_fasilkom`, psd `wajib_prodi` ([curriculum.ts:139](packages/shared/src/curriculum.ts#L139), [:203](packages/shared/src/curriculum.ts#L203), [:222](packages/shared/src/curriculum.ts#L222)). | **MISMATCH** (demo ≠ katalog app sendiri ≠ CourseViz) |
| 12 | Demo web S1 total = 4+3+4+3+4+2 = **20 SKS** ([demo-semester1.ts:59-204](apps/web/src/data/demo-semester1.ts#L59-L204)). | ILKOM S1 resmi = **18 SKS**. (20 SKS adalah total S1 **SI/KA**, prodi lain!) | **MISMATCH** |
| 13 | `preview-dashboard.ts` & `preview-all-time.ts` memakai data yang sama: mengimpor `DEMO_SEMESTER1_COURSES` ([preview-dashboard.ts:8-13](apps/web/src/data/preview-dashboard.ts#L8-L13), [preview-all-time.ts:8-11](apps/web/src/data/preview-all-time.ts#L8-L11), pemetaan courses [:83-90](apps/web/src/data/preview-all-time.ts#L83-L90)). | Seluruh kesalahan baris 8–12 ikut terbawa ke dashboard preview & statistik all-time (termasuk total "20 SKS" pada ringkasan semester). | **MISMATCH turunan** (sumber tunggal demo-semester1.ts) |
| 14 | Akun demo API: 6 MK S1 ILKOM — DDP1 `CSGE601020` 4 ([demo_account.py:29-31](apps/api/app/services/demo_account.py#L29-L31)), Kalkulus `CSGE601012` 3 ([:119-121](apps/api/app/services/demo_account.py#L119-L121)), Matdis1 `CSGE601010` 3 ([:201-203](apps/api/app/services/demo_account.py#L201-L203)), PSD `CSCM601150` 4 ([:275-277](apps/api/app/services/demo_account.py#L275-L277)), Agama `UIGE600004` 2 ([:373-375](apps/api/app/services/demo_account.py#L373-L375)), B.Inggris `UIGE600003` 2 ([:441-443](apps/api/app/services/demo_account.py#L441-L443)). Klaim README/docstring: 6 MK selesai, 18 SKS, IP 3,73 ([README.md:243](README.md#L243), [demo_account.py:659](apps/api/app/services/demo_account.py#L659)). | Kode+SKS identik §2 (18 SKS). IP 3,73: tidak bisa diverifikasi eksternal (data sintetis), tetapi konsisten internal: rerata komponen 78–94 menghasilkan huruf A/A−/B+ dengan bobot 4/3/3/4/2/2 → ±3,7. `is_current_semester=0` ([demo_account.py:584](apps/api/app/services/demo_account.py#L584)) konsisten dengan narasi "sudah menyelesaikan Semester 1". | **MATCH** untuk kode/SKS/struktur; IP **MATCH internal, UNVERIFIED eksternal** (memang data demo) |
| 15 | Aturan "lulus prasyarat minimal C; D/E berisiko/gagal" ([README.md:44](README.md#L44); [curriculum.ts:2938-2948](packages/shared/src/curriculum.ts#L2938-L2948)). | PR 1/2024 Pasal 56 & 41(4): hanya MK ≥C yang dihitung dalam evaluasi/IPK; Pasal 40(5): kelulusan dari nilai terakhir. | **MATCH** (di app: C lulus-penuh karena `PASSING` memuat `C,C+,B-…A`; D/E gagal) |
| 16 | Soft prereq ditandai garis putus-putus & diperlakukan lebih lunak ([README.md:45](README.md#L45)). | CourseViz menamai "(lunak)" hanya untuk KA. Implementasi app: soft hilang tetap **locked** ([curriculum.ts:3388](packages/shared/src/curriculum.ts#L3388)); hanya "pernah diambil" yang melunakkan. | **MATCH vs CourseViz (daftar); UNVERIFIED vs SIAK** apakah soft benar-benar memblokir |
| 17 | Sodok: blokir MK rekomendasi Sem ≥6; paritas dari digit ke-8 kode ([README.md:46](README.md#L46); [curriculum.ts:45](packages/shared/src/curriculum.ts#L45), [:2976-2980](packages/shared/src/curriculum.ts#L2976-L2980)). | Jatah SKS sodok (Pasal 19) MATCH persis; **tidak ada** sumber resmi/CourseViz untuk pagar Sem-6 maupun digit-ke-8 sebagai penentu Gasal/Genap. Penawaran aktual ditentukan SIAK/fakultas per semester (Pasal 14 PR: jadwal ditetapkan fakultas/prodi sebelum semester). | Jatah **MATCH**; pagar Sem-6 & digit-8 **UNVERIFIED** (inversi app) |
| 18 | KP ILKOM: `minCredits: 100` ([curriculum.ts:584](packages/shared/src/curriculum.ts#L584)); Komas ILKOM 100 ([curriculum.ts:603](packages/shared/src/curriculum.ts#L603)); KP KA: 97 ([curriculum.ts:2614](packages/shared/src/curriculum.ts#L2614)). | CourseViz: KP CS "Prasyarat 100 SKS", Komas CS "100 SKS", KP AI "97 SKS". Lontar Fasilkom mengonfirmasi KP 100 SKS untuk IK. | **MATCH** |
| 19 | SI wajib: APAP `CSIM603026` 4 SKS S5 ([curriculum.ts:1586](packages/shared/src/curriculum.ts#L1586)), JKD `CSIM603154` 4 SKS ([:1633](packages/shared/src/curriculum.ts#L1633)), Pengstat `CSIM102113` 4 SKS S3 ([:1494](packages/shared/src/curriculum.ts#L1494)), MPKT 6 SKS. | CourseViz IS identik untuk semuanya (termasuk kode ganjil `CSIM102113` — jadi bukan typo app). PDF OBE 2020 berbeda (APAP `CSIM602221` 3, JKD 3, MPKT 5, MPPI di S3) tetapi itu revisi lama (§1.2). Aritmetika 116+prioritas-3-SKS→28 tidak bulat (§1.2). | **MATCH vs CourseViz**; vs PDF-2020 **MISMATCH revisi**; total 144 SI **UNVERIFIED** ke SIAK |
| 20 | Sumber data dinyatakan [course.csui.dev](https://course.csui.dev/) ([README.md:42](README.md#L42), [:300](README.md#L300)). | Situs itu hidup & memang memuat seluruh katalog yang ditranskripsikan (terverifikasi per MK di riset ini). `course.cs.ui.ac.id` (domain yang disebut brief) tidak ter-resolve. | **MATCH** — dan brief domain lama perlu dikoreksi ke csui.dev |
| 21 | Roadmap mahasiswa di app berhenti di inferensi semester maks 8 (`Math.min(8,…)` [curriculum.ts:3200-3204](packages/shared/src/curriculum.ts#L3200-L3204)). | PR 1/2024: masa studi maksimum **14 semester** (Pasal 26(2)); halaman prodi lama masih menulis 12. Mahasiswa semester 9–14 (mengulang/KP molor/TA panjang) tidak termodelkan kurikulum app. | **MISMATCH cakupan** (keterbatasan desain; bukan klaim salah, tetapi gap journey nyata) |

### Ringkasan gap terpenting untuk evaluator

1. **Katalog `curriculum.ts` pada dasarnya adalah transkripsi setia CourseViz (csui.dev)**
   — jumlah MK/pilihan, kode, SKS per semester, prasyarat keras, prasyarat lunak KA,
   dan ambang KP/Komas cocok. Risiko utamanya bukan salah salin, melainkan
   **CourseViz sendiri menyimpang dari halaman resmi di dua titik**: SI S8 tanpa TA
   Kelompok (baris 3) dan KA +Komas (baris 4); plus penghitungan "wajib" yang
   mendaftarkan kedua alternatif TA sekaligus (baris 2).
2. **Data demo web S1 (`demo-semester1.ts`) adalah sumber mismatch terbesar**:
   kode Kalkulus legacy `CSGE601011`, MPKT 4 SKS di S1 menggantikan Agama,
   Inggris `UIGE600002`, kategori tertukar, total 20 SKS (milik SI/KA) untuk ILKOM
   yang seharusnya 18. `preview-dashboard.ts` & `preview-all-time.ts` mewarisinya
   karena mengimpor sumber yang sama (baris 13) — sementara **akun demo API justru
   benar** (baris 14). Dua persona demo "Semester 1 ILKOM" di app saat ini
   **tidak konsisten satu sama lain**.
3. **Aturan akademik yang diimplementasikan app sebagian besar benar** (jatah SKS
   Pasal 19 persis; minimum C; 144 SKS; KP 100/97), dengan dua invensi yang belum
   terbukti di sumber resmi: pagar sodok Sem-6 dan paritas digit-ke-8 (baris 17),
   serta soft-prereq yang tetap memblokir (baris 16).
4. **Sumber lama yang menyesatkan jika dipakai sebagai ground truth tunggal**:
   PDF Kurikulum OBE 2020 SI (revisi lama), FAQ halaman prodi (maks 12 semester),
   dan wiki PA 2017/18 untuk detail yang sudah diganti PR 1/2024 (cuti, masa studi).
   Untuk keputusan desain app, hierarki yang dipakai riset ini:
   PR UI 1/2024 > halaman prodi resmi terkini > CourseViz > PDF/wiki vintage.

---

## 6. Keterbatasan riset ini

- `web_search` (Tavily) mengembalikan HTTP 429 berulang; pencarian tambahan dilakukan
  via DuckDuckGo HTML yang dirender r.jina.ai. Hasil DDG dipakai hanya untuk
  menemukan sumber primer, bukan sebagai bukti final (kecuali snippet Lontar untuk
  syarat KP 100 SKS, yang juga terkonfirmasi CourseViz).
- `www.ui.ac.id` & `course.cs.ui.ac.id` tidak terjangkau langsung dari jaringan riset;
  kegagalan resolve `course.cs.ui.ac.id` diverifikasi dengan curl (2026-12-09) —
  kemungkinan domain lama sudah tidak aktif, tetapi tidak dibuktikan lebih jauh
  (mis. riwayat DNS).
- Detail penawaran SIAK per semester (Gasal/Genap aktual, kelas dibuka/tidak),
  BRP per kelas (frekuensi lab/kuis resmi), dan definisi resmi "sodok" sebagai
  istilah fakultas **tidak ditemukan** di sumber publik yang dapat diakses —
  dinilai UNVERIFIED di atas, bukan diisi dengan tebakan.
- Halaman resmi ILKOM/SI tidak memuat kode/SKS; kode+SKS bersandar pada CourseViz
  yang dikrosscek silang dengan PDF SI 2020 untuk MK bersama. Untuk KA, SKS
  bersandar pada halaman resmi KA sendiri (Bahasa Inggris) + CourseViz untuk kode.
