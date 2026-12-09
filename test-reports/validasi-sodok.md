# Validasi Data & Logika Sodok/Prasyarat — Semua Prodi (task-12, V-SODOK)

**Pertanyaan:** "data sodokannya (prasyarat + aturan sodok) semua udah valid nggak?"
**Jawaban singkat: BELUM — valid sebagian.** Graf prasyarat sebagai *data* bersih
(0 orphan, 0 cycle, 0 duplikat, 0 mismatch section di 176 course), tetapi *logika*
sodok punya 1 bug struktural (semua pilihan terkunci di semester yang direkomendasikan),
1 mismatch regulasi berat (TA), dan beberapa penyimpangan aturan-ber-vs-regulasi.
Rincian + bukti programatik dan kasus sintetis di bawah.

**Objek:** `packages/shared/src/curriculum.ts` (3.661 baris) — `FASILKOM_CURRICULUM`
(`:120-2903`), `evaluateCurriculum` (`:3196-3584`), `getDependencyGraphForCourse`
(`:3586-3661`), `getCourseOfferedTerm` (`:2968-2993`), `isOfferedInSemester` (`:2995-3001`),
`getMaxSksFromIps` (`:2927-2936`), `isPassingLetterGrade` (`:2956-2960`),
`NO_SODOK_MIN_SEMESTER = 6` (`:45`).

**Metode:**
- Part A: script audit (`%TEMP%\audit_sodok.mts`, output `%TEMP%\audit_sodok.json/.txt`)
  di-run dengan **tsx** (tersedia di `node_modules/.bin/tsx`, node v24.18.0) yang
  mengimpor `FASILKOM_CURRICULUM` asli — bukan reimplementasi. Pemetaan id→baris &
  section (`// Semester N`) dilakukan dengan scan teks file yang sama.
- Part B: pembacaan kode `evaluateCurriculum` baris per baris + perbandingan vs fakta
  regulasi di `test-reports/research-akademik-sistem.md` (PR UI 1/2024) dan
  `test-reports/research-kurikulum-journey.md` (CourseViz vs halaman resmi).
- Part C: script kasus sintetis (`%TEMP%\cases_sodok.mts`, output `%TEMP%\cases_sodok.txt`)
  menjalankan **`evaluateCurriculum` asli** via tsx terhadap `Course` sintetis
  (bentuk sesuai `packages/shared/src/schemas.ts:25-42`). Tidak ada reimplementasi python.
- CourseViz live: `curl.exe https://course.csui.dev/?prodi=CS|IS|AI` — ketiga URL
  mengembalikan **HTML identik byte-per-byte** (sha256 sama, 59.115 byte): server
  mengabaikan `?prodi=` (SSR default CS, hanya Sem 1 ter-render); data prodi lain
  dimuat JS klien. Chunk JS yang diunduh memuat daftar kode AI & CS_KKI per semester
  (terverifikasi cocok dengan app, §A.8) dan logika "(lunak)"/`softPrerequisites`,
  tetapi daftar prasyarat per-course versi live tidak terekstrak via curl pada sesi ini.
  Untuk daftar prasyarat CourseViz dipakai verifikasi task-7 di
  `research-kurikulum-journey.md` §3/§5 (sudah terverifikasi per MK sesi riset itu).

---

## PART A — Konsistensi internal graf (176 course: ILKOM 70 + SI 60 + AI 46)

### A.1 Ringkasan hitungan per check

| Check | ILKOM (70) | SI (60) | AI (46) | Total |
|---|---|---|---|---|
| Course terdaftar | 32 wajib + 38 pilihan | 32 wajib + 28 pilihan | 31 wajib + 15 pilihan | **176** |
| Edge prasyarat keras | 81 | 50 | 57 | 188 |
| Edge prasyarat lunak | 0 | 0 | 8 | 8 |
| **1. Orphan hard** (prasyarat tak resolves) | **0** | **0** | **0** | **0** |
| **1. Orphan soft** | 0 | 0 | **0** | **0** |
| **2. Self-prerequisite** | 0 | 0 | 0 | 0 |
| **2. Duplikat dalam satu course** (hard/soft/overlap hard∩soft) | 0/0/0 | 0/0/0 | 0/0/0 | 0 |
| **3. Cycle graf keras** (DFS) | **0** | **0** | **0** | **0** |
| Cycle graf keras+lunak | 0 | 0 | 0 | 0 |
| **4. Prasyarat `recommendedSemester` ≥ course** | 0 | **1** | 0 | 1 |
| **5. Duplikat `code` dalam prodi** | 0 | 0 | 0 | 0 |
| Duplikat `id` dalam prodi | 0 | 0 | 0 | 0 |
| Duplikat `id` **lintas prodi** | — | — | — | 35 id (informasional, §A.5) |
| **5. `recommendedSemester` ≠ section `// Semester N`** | 0 | 0 | 0 | 0 |
| **7. Course dgn `minCredits`/`minSemester`** | 3 | **0** | 3 | 6 |

**Tidak ada satu pun orphan, self-prereq, duplikat-prasyarat, cycle, duplikat
kode/id (dalam prodi), atau mismatch section.** Grafnya DAG yang sehat di ketiga prodi.

### A.2 Satu-satunya pelanggaran check #4 (prasyarat sesemester)

| Course | Prasyarat | Semester | Baris |
|---|---|---|---|
| SI `analitika_medsos` "Analitika Media Sosial" (`CSIE604284`, pilihan, rec 6) | `kasdad` (`CSGE603130`, wajib rec 6) | 6 = 6 (EQUAL, bukan later) | course `:1888`, prasyarat `:1664` |

Tidak ada prasyarat di semester **lebih tinggi** dari course-nya di prodi mana pun.
Kasus SI ini "bekerja" hanya karena pilihan baru terbuka setelah Sem 6 (lihat bug
pilihan di Part B) — sodok murni mustahil untuknya. Tetap ditandai **suspicious**:
kursus pilihan yang mensyaratkan wajib sesemester seharusnya prasyaratnya ≤ rec−1.

### A.3 SKS per semester (wajib Sem 1–8) & pilihan

| Sem | ILKOM wajib (MK/SKS) | SI wajib | AI wajib |
|---|---|---|---|
| 1 | 6 / 18 | 7 / 20 | 6 / 20 |
| 2 | 5 / 19 | 5 / 19 | 5 / 20 |
| 3 | 5 / 18 | 5 / 18 | 5 / 18 |
| 4 | 5 / 18 | 5 / 17 | 5 / 20 |
| 5 | 5 / 17 | 4 / 14 | 5 / 18 |
| 6 | 2 / 9 | 3 / 13 | 1 / 6 |
| 7 | 2 / 9 | 2 / 9 | 2 / 9 |
| 8 | 2 / 10 | 1 / 6 | 2 / 10 |
| **Total terdaftar** | **32 / 118** | **32 / 116** | **31 / 121** |

| Prodi | Pilihan (katalog) | Total SKS katalog | Nilai SKS pilihan | `recommendedSemester` semua pilihan | Kelompok bidang (ringkas) |
|---|---|---|---|---|---|
| ILKOM | 38 | 123 | 1, 3, 4 | **6 (semua)** | RPL 11, PIC 11, TI 6, Arsitektur 4, Matkom 2, Algoritma 2, SI&Aplikasi 1, KKK 1 |
| SI | 28 | 84 | 3 (semua) | **6 (semua)** | TI 9, SI&Aplikasi 9, Perusahaan 5, Arsitektur 2, Algoritma 1, KKK 1, Lainnya 1 |
| AI | 15 | 47 | 3, 4 | **6 (semua)** | PIC 12, RPL 1, Algoritma 1, TI 1 |

Fakta penting untuk Part B: **seluruh 81 pilihan di ketiga prodi ber-`recommendedSemester: 6`**,
diletakkan di bawah header `// Pilihan …` setelah section Sem 8 (`:640`, `:1746`, `:2670`).
Section header Sem 1–8 cocok semua dengan `recommendedSemester` (`// Semester N (count)`
di SI/AI juga cocok dengan jumlah wajib per section di atas).

### A.4 Aritmetika target 144 per prodi

`targetCredits: 144` ketiga prodi (`:128`, `:1233`, `:2191`) — MATCH PR 1/2024 Pasal 24(1)
(minimum 144 SKS, bukan pas-pasan).

| Prodi | Wajib terdaftar | Jalur tunggal (satu TA) | Sisa pilihan utk 144 (jalur tunggal) | Tepat 144 bisa dicapai? (subset-sum atas katalog pilihan) |
|---|---|---|---|---|
| ILKOM | 118 (TA Indiv 6 + TA Kelompok 4 **keduanya**) | 114 (buang TA Kelompok 4) | 30 | **Ya** (ada pilihan 1/3/4 SKS) |
| SI | 116 (hanya TA Individu terdaftar) | 116 | 28 | **Tidak** — semua pilihan 3 SKS: 116+27=**143**, 116+30=**146** |
| AI | 121 (TA Indiv 6 + TA Kelompok 4 **keduanya**) | 117 (buang TA Kelompok 4) | 27 | **Ya** (pilihan 3/4 SKS) |

**Masalah TA double-count:** ILKOM & AI mendaftarkan *kedua* alternatif TA sebagai wajib
(ILKOM `ta_individu` `:610` 6 SKS + `ta_kelompok` `:623` 4 SKS; AI `:2640`/`:2653`),
padahal resmi TA Individu **ATAU** TA Kelompok (research-kurikulum §5 baris 2, MATCH vs
CourseViz tetapi menyesatkan vs halaman resmi). Konsekuensi di app: progres "wajib
terdaftar 118 SKS" melebihkan beban riil 4 SKS, dan user bisa menandai **kedua TA
selesai** (10 SKS terhitung ke 144) tanpa penolakan apa pun di `evaluateCurriculum`.
SI sebaliknya hanya mendaftarkan TA Individu (`:1733`, 6 SKS) — halaman resmi SI
mencantumkan TA Kelompok juga (research-kurikulum §5 baris 3: omission warisan CourseViz).
Untuk SI, "tidak bisa tepat 144" bukan pelanggaran (syaratnya *minimum* 144 → 146 sah),
tetapi `remainingCredits` (`:3571-3574`) akan menampilkan sisa 1 SKS setelah 143 yang
tidak bisa ditutup tanpa loncat ke 146 — perlu dicatat sebagai quirk data, bukan bug logika.

### A.5 Duplikat id lintas prodi (informasional, bukan invalid)

35 id dipakai ulang antar-katalog (`ddp1`, `agama`, `bing`, `ddp2`, `mpkt`, `sda`,
`basdat`, `mppi`, `kp`, `komas`, `ta_individu`, … semuanya di 2–3 prodi). Ini aman
selama evaluasi selalu per-katalog (`evaluateCurriculum({catalog})`), tetapi berarti
id bukan pengenal global — jangan pernah menggabungkan ketiga katalog ke satu graf.

### A.6 Gerbang `minCredits` / `minSemester` (check #7) — hanya 6 course

| Prodi | Course (baris) | Gate | Nilai | Masuk akal? |
|---|---|---|---|---|
| ILKOM | `kp` Kerja Praktik (`CSGE604097`, rec 7, `:575`) | minCredits | **100** | Ya — MATCH CourseViz "Prasyarat 100 SKS" + Lontar Fasilkom (research-kurikulum §5#18) |
| ILKOM | `komas` (`CSGE614093`, rec 7, `:589`) | minCredits | **100** | Ya — MATCH CourseViz |
| ILKOM | `topik_ik` pilihan (`CSCE604029`, rec 6, `:793`) | minCredits | 100 | Plausibel (topik khusus tingkat akhir); tidak terverifikasi sumbernya di riset — tandai UNVERIFIED ringan |
| SI | *(tidak ada satu pun)* | — | — | **Tidak konsisten**: SI `kp` (`:1718`) & `komas` (`:1700`) **tanpa gate sama sekali** (`prerequisites: []`, tanpa `minCredits`) — padahal_course yang sama di ILKOM/AI bergate |
| AI | `mppi` (`CSGE603091`, rec 5, `:2548`) | minSemester | **5** | Ya — MATCH CourseViz "Prasyarat Semester 5" |
| AI | `kp` (`CSGE604097`, rec 7, `:2605`) | minCredits | **97** | Ya — MATCH CourseViz AI "Prasyarat 97 SKS" (beda dari ILKOM 100, memang begitu di sumber) |
| AI | `komas` (`CSGE614093`, rec 7, `:2619`) | minSemester | **7** | Ya — MATCH CourseViz AI "Prasyarat Semester 7" |

Catatan: **TA di semua prodi tidak punya gate khusus** — hanya berprasyarat keras `mppi`
(ILKOM `:610-638`, SI `:1733-1744`, AI `:2640-2668`). Tidak ada `minCredits`/`minSemester`
di TA mana pun. (Implikasi regulasi di Part B #11.)

Prasyarat lunak hanya ada di AI (8 edge, 6 course) — cocok dgn CourseViz yang menandai
"(lunak)" hanya untuk KA (research-kurikulum §3.1):

| Course AI | Keras | Lunak |
|---|---|---|
| `probstat` rec2 (`:2327`) | `lsd` | `kaluni` |
| `kalmul` rec3 (`:2373`) | `kaluni` | `struklin` |
| `roska` rec4 (`:2474`) | `dpka`, `pakso` | `sdpm` |
| `eka` rec5 (`:2507`) | — | `roska` |
| `kag` rec5 (`:2534`) | `pemdal` | `roska` |
| `pppk` rec6 (`:2586`) | `roska`, `jsk` | `eka`, `kag`, `rekdat` |

### A.7 Paritas penawaran (digit ke-8) — distribusi & pengecualian

`getCourseOfferedTerm` (`:2968-2993`): `UIGE*` dan `CSGE603130` → `both`; selain itu
`code[7]` `'0'→both, '1'→odd, '2'→even`; untuk **wajib** yang inferensinya bertabrakan
dengan paritas `recommendedSemester`, dipaksa `both` (`:2983-2990`).

| Prodi | both | odd | even | Wajib yang dipaksa `both` krn tabrakan |
|---|---|---|---|---|
| ILKOM (70) | 32 | 18 | 20 | 0 |
| SI (60) | 22 | 21 | 17 | 1 (`kasdad` `CSGE603130` digit `1`=odd vs rec 6 genap — juga special-case `:2971`) |
| AI (46) | 27 | 8 | 11 | 0 |

Artinya hampir semua kode wajib memang ter-encode konsisten dengan semester
rekomendasinya (digit ke-8 mayoritas `0`), dan konfliknya nyaris tak pernah muncul —
heuristik ini tidak teruji di data wajib; risiko utamanya di **pilihan** (tidak dipaksa
`both`, jadi murni digit-8) yang tak bisa diverifikasi ke penawaran SIAK aktual (§B #7).

### A.8 Cross-check CourseViz live (curl sesi ini)

- `?prodi=CS|IS|AI` → HTML identik (server abaikan query); SSR hanya Sem 1 CS.
- Chunk JS CourseViz memuat daftar kode AI per semester; daftar Sem 1 AI
  `[CSAM601011, CSAM601010, CSAM601012, CSGE601020, UIGE600004, UIGE600003]` dan
  Sem 2 `[UIGE600007, CSAM601014, CSGE602040, CSAM601022, CSGE601021]` **persis sama**
  dengan katalog app AI (mis. `probstat`=`CSAM601014` rec 2 `:2327`, `mppi`=`CSGE603091`
  masuk daftar Sem 5, `CSAM603223` satu-satunya Sem 6, KP/Komas Sem 7, kedua TA Sem 8).
- Chunk juga mengonfirmasi struktur data CourseViz memakai field yang sama
  (`prerequisites`, `softPrerequisites`, ekstraksi `(\d+) SKS` / `semester (\d+)` utk
  gate non-MK) — app menranskripsikan field-field itu apa adanya.
- Daftar prasyarat per-course CourseViz lengkap **tidak** bisa diekstrak via curl sesi
  ini (data dimuat klien dari flight payload yang tak terjangkau header RSC biasa);
  dipakai verifikasi task-7 (research-kurikulum §3, §5): prasyarat keras contoh
  terverifikasi (DDP2←DDP1, SDA/PBP←DDP1, SO←POK←PSD, Statprob←Kalkulus1+MD1,
  TBA←MD1+MD2, KASDAD←Statprob+SDA+Alin, PPL←RPL+Basdat+Adpro, TA←MPPI) dan **Matdis 2
  tanpa prasyarat** — semuanya cocok dengan katalog app (mis. `matdis2` `:275`
  `prerequisites: []`). Tidak ditemukan pertentangan daftar-prasyarat app vs CourseViz
  pada butir yang terverifikasi kedua belah pihak.

---

## PART B — Validasi logika vs kode & regulasi

Fakta regulasi pembanding (PR UI 1/2024 via research-akademik): sodok bukan istilah
formal; gerbang nyatanya = prasyarat lulus **min C** (Pasal 38(12)) + total ≤ **jatah
menurut IPS semester lampau** (Pasal 18(2)/19(2): <2→12, 2–2,49→15, 2,5–2,99→18,
3–3,49→21, ≥3,5→24; sem 1–2 cap 20 Pasal 19(1)a) + MK **ditawarkan** semester itu
(Pasal 14) + **disetujui PA** (Pasal 20); TA hanya setelah **seluruh wajib diambil**
(Pasal 34(1)). Tidak ada aturan "dilarang sodok ke Sem ≥6" di PR maupun Wiki PA.

| # | Aturan (implementasi) | Verdict | Bukti (file:line + kasus Part C) |
|---|---|---|---|
| 1 | Hard prereq terpenuhi bila **completed** — implementasi: MK lampau **bukan-D/E**, termasuk huruf **null** dan `manualCompletedIds` (`:3239-3253`, `:3324-3326`). Set lulus A..C ada (`:2938-2946`) tetapi hanya dipakai utk flag gagal, **bukan** syarat completed. | **BUG-LOGIKA** (desain VALID, impl MISMATCH sebagian) | Kasus (h): `ddp1` lampau `letterGrade:null` → `completed`, `ddp2` available, `sda` sodok. Nilai belum keluar ≠ lulus ≥C (cf. research-akademik §5#8). |
| 2 | Hard prereq **D/E lampau** → `failedPrereqIds`, dependent **locked** | **VALID** | `:3332-3336`, `:3386-3390`; kasus (b) D & (c) E: `ddp2/sda/pbp` locked, `failed=[ddp1]`, SKS completed tak memasukkan D/E. |
| 3 | Hard prereq **sedang diambil (taking)** dihitung terpenuhi utk target berikutnya (`:3327-3328`); wajar utk perencanaan Sem depan | **VALID** (dengan catatan #4) | Kasus (a2): `so` available dgn prereq `pok` taking; `basdat/kppl/rpl` sodok dgn prereq `ddp2` taking. |
| 4 | Taking berhuruf D/E → `atRiskPrereqIds` ditandai (`:3264-3266`, `:3329-3331`) tetapi **tidak memengaruhi status** di cabang man pun (`:3391-3413`) | **BUG-LOGIKA (ringan)** | Kasus (c2): `ddp1` taking D → `ddp2` tetap **available**, `sda` tetap **sodok**, meski `atRisk=[ddp1]`. App tahu risiko tapi tak bertindak. |
| 5 | **Soft prereq**: hilang (tak pernah diambil) → **locked sama seperti hard** (`:3386-3390`); pernah diambil walau **gagal E** → terpenuhi (`:3344-3345` `everTakenPastIds`); sedang diambil → terpenuhi | **UNVERIFIED-INVENTED** (ketat) + perilaku tak konsisten dgn label "lunak" | Kasus (d): AI `probstat` locked krn soft `kaluni` hilang (padahal next-sem compulsory & hard `lsd` lulus); `eka` (hard kosong) locked krn soft `roska` hilang. Kasus (d2): `kaluni` E lampau → soft "met", `probstat` available. "Lunak" versi app = "boleh gagal, tak boleh belum pernah" — tak ada dasar di CourseViz/SIAK bahwa soft memblokir (research-kurikulum §3.1). |
| 6 | `getDependencyGraphForCourse` menggabungkan hard+soft (`getAllPrereqIds` `:3189-3194`, dipakai `:3617-3619`) | **BUG-LOGIKA (ringan)** / kehilangan informasi | Kasus (k): graph `eka` `directPrereqs=['roska']` padahal roska **soft-only**; `roska` direct menyertakan `sdpm` (soft) tanpa penanda. Traversal-nya sendiri aman (visited-set, cycle-safe `:3622-3653`). |
| 7 | **Paritas Gasal/Genap dari digit ke-8 kode** (`code[7]`, `:2976-2980`); UIGE & `CSGE603130` dipaksa both (`:2971`); wajib yang tabrakan dipaksa both (`:2983-2990`) | **UNVERIFIED-INVENTED** | Penawaran nyata diputuskan jadwal fakultas/prodi (PR Pasal 14), bukan digit kode; CourseViz tak mengkodekan paritas penawaran. Daftar pengecualian (`:2971`) + pemaksa-both (`:2983-2990`) adalah bukti kode sendiri tak percaya penuh pada heuristiknya. |
| 8 | Paritas **hanya ditegakkan di cabang sodok** (`:3406-3408`) & loop `unlockedByPlan` (`:3489`); cabang `available` (next-sem `:3391-3395`, overdue `:3396-3401`) **tanpa cek paritas** | **BUG-LOGIKA** | Kasus (f2): current=6→target 7 (**ganjil**), pilihan `compprog` (even) **dan** `pemfung` (odd) **keduanya available**. Untuk wajib dampaknya kecil (target=rec ⇒ paritas cocok by construction), untuk pilihan pasca-Sem-6 paritas hilang total. |
| 9 | **Blokir sodok Sem ≥6**: `NO_SODOK_MIN_SEMESTER=6` (`:45`); course rec≥6 & belum waktunya & bukan next-sem-compulsory → locked sebelum cek lain (`:3364-3369`, `:3384-3385`); sodok hanya utk `current+2 ≤ rec < 6` (`:3402-3413`) | **UNVERIFIED-INVENTED** | Tak ada dasar di PR 1/2024 / Wiki PA (angka 6 = pos evaluasi 72 SKS Pasal 56c, bukan batas sodok — research-akademik §2.4/§5#5). Bekerja sesuai desainnya (kasus e: MPPI/PPL/pilihan/TA/KP locked dari Sem 3), tetapi disajikan sebagai "aturan UI & Fasilkom" tanpa sumber. |
| 10 | **Efek samping #9 pada pilihan (semua rec=6)**: `isNextSemesterCompulsory` mengecualikan `pilihan` (`:3360-3363`), sehingga di current=5 (target **6**) pilihan tetap `isSodokBlockedSem6Plus` → **locked**; baru terbuka di current≥6 lewat cabang overdue tanpa paritas (#8) | **BUG-LOGIKA (berat)** | Kasus (f): ILKOM current=5 target=6 → `mppi`/`ppl` available, **semua pilihan locked** (`game_dev` dkk `sem6PlusBlocked=true`) padahal semester targetnya persis 6. Mahasiswa tak bisa merencanakan pilihan Sem 6 di Sem 5 — padahal Sem 6 adalah satu-satunya semester rekomendasi pilihan di ketiga prodi. Kasus (l2) SI sama. |
| 11 | **TA**: hanya prasyarat `mppi`, tanpa cek "semua wajib selesai", tanpa gate SKS/semester; kedua alternatif TA bisa **available bersamaan** | **MISMATCH-REGULASI** | PR Pasal 34(1): TA hanya setelah mengambil seluruh MK wajib. Kasus (g): current=7, hanya `mppi` selesai (3 SKS completed!) → `ta_individu` **dan** `ta_kelompok` keduanya **available**. Di jalur normal #9 menutupi sebagian (dari Sem ≤6 TA terkunci), tetapi di Sem 7→8 bug ini telanjang. |
| 12 | **Jatah SKS**: tabel `getMaxSksFromIps` (`:2927-2936`) identik Pasal 19(2) — tetapi `evaluateCurriculum` **tidak menerima IPS sama sekali** (`EvaluateCurriculumOptions` `:104-111`); fungsi itu tak dipanggil di dalam evaluasi. `ips=null → 21` (`:2928-2930`). | Tabel **VALID**; integrasi **MISMATCH-REGULASI** + **GAP** | Status `sodok` (`:3409-3410`) hanya cek prasyarat/paritas/gate — tak ada cek total ≤ jatah, tak ada konsep PA approve/add-drop (research-akademik §5#9/#15). Null→21 melanggar cap sem 1–2 = 20 (Pasal 19(1)a). Di web, IPS yg dipakai adalah semester berjalan, bukan semester lampau final (research-akademik §5#2) — salah basis, di luar file ini. |
| 13 | `minCredits`: gate status memakai `completed+taking` (`creditsMetForTarget` `:3375`) sementara field `missingMinCredits` memakai completed saja (`:3355`); cabang next-sem/sodok memakai versi taking, cabang overdue menerima salah satu (`:3398-3399`) | **BUG-LOGIKA (ringan)** | Kasus (j): `kp` ILKOM completed 93 (<100, `missingMinCredits=7`) → status tetap **available** krn +taking Sem 6 = 102. Field & status bertentangan; asumsi "taking pasti lulus" tak dinyatakan. Data gate-nya sendiri VALID utk ILKOM/AI (100/97), **hilang di SI** (§A.6). |
| 14 | `minSemester`: status memakai `targetSemester ≥ minSemester` (`:3373-3374`), field `missingMinSemester` memakai `currentSemester` (`:3356-3358`) | **BUG-LOGIKA (ringan)** | AI `mppi` (minSem 5) di current=4: status available utk target 5, tetapi `missingMinSemester=true`. Inkonsisten semantik antar-field; tak mengubah status akhir di jalur normal. |
| 15 | Sodok mensyaratkan: prasyarat tak-missing (taking boleh), ditawarkan di target, `creditsMetForTarget`, `minSemesterMetForTarget`, `current+2 ≤ rec < 6` (`:3402-3413`) | **VALID secara struktur** (selain #7/#9/#12) | Sodok sungguhan terbukti: kasus (a) `aljabar/pbp/statprob/sda` sodok dari Sem 1; (a2) `basdat/kppl/rpl`; (e) `kasdad` sodok dari Sem 3 dgn prereq taking. `aljabar` sodok dgn prasyarat kosong — konsisten dgn data (`:309`, `prerequisites: []`), sama seperti `matdis2` yang terverifikasi CourseViz; bukan bug logika, dicatat sbg butir verifikasi data. |
| 16 | Langit-langit semester 8: `currentSemester/targetSemester` di-clamp 1–8 (`:3200-3204`, infer `:3173-3187`) | **GAP** (bukan bug sodok per se) | Masa studi maks 14 semester (PR Pasal 26(2)); mahasiswa Sem 9+ tak termodelkan — sodok/TA molor tak bisa dievaluasi (research-akademik §5#10). |
| 17 | Penolakan sodok krn paritas menandai `blockedByTermParity` (`:3406-3408`) | **VALID** | Kasus (a2) `tba` & (e) `anum/daa/jarkom/rpl`: prasyarat taking/lengkap tetapi odd-term di target genap → locked + flag benar. |

### Rekap trace per pertanyaan Part B.8

- *Hard prereq: passed (min C?) vs taking?* — Keduanya membuka, tetapi "passed"
  diimplementasikan sebagai *lampau & bukan D/E* (null ikut), bukan *huruf ∈ A..C*.
  Taking selalu membuka (termasuk taking-D).
- *Soft hilang tetap locked?* — **Ya, terverifikasi di kode (`:3387-3388`) dan kasus (d)**,
  untuk soft yang tak pernah diambil; soft yang pernah diambil-gagal justru lolos.
- *At-risk (D) & failed (E)?* — Failed lampau: locked + tercatat. At-risk taking:
  tercatat di `atRiskPrereqIds`, **nol efek** ke status.
- *minCredits/minSemester gating?* — Ada, tetapi berbasis target & menghitung taking
  sebagai lulus (§B#13/#14); gate SI absen total.
- *Paritas digit-8 blocking?* — Hanya di jalur sodok; di jalur available tidak.
- *Blokir Sem≥6?* — Ada (`:3366-3369`), bekerja, tanpa dasar regulasi; memblokir
  pilihan di semester rekomendasinya sendiri.
- *Sodok = prereq met + offered this term?* — Ya (`:3402-3410`), ditambah allowed-window
  `rec < 6` dan asumsi taking-lulus; **tanpa** cek jatah SKS & tanpa PA.

---

## PART C — Kasus sintetis (menjalankan `evaluateCurriculum` asli via tsx)

Metode: `%TEMP%\cases_sodok.mts` mengimpor modul asli; akun sintetis dicocokkan via
`matchAccountCourse` berdasarkan kode. Semua "options.currentSemester" eksplisit kecuali (a).

| Kasus | Skenario | Hasil aktual (status kunci) | Penilaian |
|---|---|---|---|
| (a) | ILKOM Sem 1 semua A (lampau), inferensi current=1→target 2 | Sem 2 wajib: **available** (5). Sem 3: `aljabar, pbp, statprob, sda` = **sodok**; `so` locked (prereq `pok` hilang). Sem 4 awal: locked (prereq Sem 2). Ringkasan sodok=4, available=5 | Perilaku sodok inti **bekerja**; Sem 3+ yang bisa disodok hanya yang prasyaratnya Sem 1 |
| (a2) | Sem 1 lulus + Sem 2 taking, current=2→target 3 | Sem 3 wajib available (prereq taking diterima, `so` available via `pok` taking). Sodok: `basdat, kppl, rpl` (prereq `ddp2` taking). `tba` locked `parityBlocked=true` (even di target 3) | **VALID**; paritas sodok bekerja |
| (b) | `ddp1` = D lampau, Sem 1 lain A | `ddp2, sda, pbp` **locked**, `failedPrereqIds=[ddp1]`, completedCr=14 (Sem 1 utuh 18 − 4) | **VALID** |
| (c) | `ddp1` = E lampau | `ddp2` **locked**, `failed=[ddp1]` | **VALID** |
| (c2) | `ddp1` taking dgn huruf D (at-risk) | `ddp2` **available**, `sda` **sodok**; `atRiskPrereqIds=[ddp1]` tercatat tapi tak memblokir | **BUG #4** |
| (d) | AI: `lsd` lulus, `kaluni` tak pernah diambil (current=1) | `probstat` **locked** (`missingSoft=[kaluni]`, hard terpenuhi); `eka` locked (soft `roska` hilang, hard kosong); `kalmul, roska, pppk` locked | Soft = hard utk never-taken: **#5** |
| (d2) | AI: `kaluni` gagal E lampau | `probstat` **available** (`metSoft=[kaluni]` via everTaken) | Soft gagal dihitung met: **#5** |
| (e) | ILKOM current=3→target 4 (Sem1–2 manual, Sem 3 taking) | `mppi, ppl, game_dev`(pilihan), `kp, ta_individu` semua **locked** `sem6PlusBlocked=true`. `kasdad` (rec 5) **sodok**; `anum/daa/jarkom/rpl` locked parity | Blokir Sem≥6 **bekerja** (tapi invented, #9) |
| (f) | ILKOM current=5→target **6** | Wajib Sem 6 (`mppi, ppl`) available; **pilihan locked** (`sem6PlusBlocked=true`, mis. `game_dev` dgn prereq `sda` terpenuhi) | **BUG #10 (berat)** |
| (f2) | ILKOM current=6→target 7 (ganjil) | Pilihan `compprog` (even), `pemfung` (odd), `game_dev` (both) **semuanya available** | Paritas hilang di cabang available: **#8** |
| (g) | ILKOM current=7, hanya `mppi` completed (3 SKS) | `ta_individu` **dan** `ta_kelompok` **available** (next-sem compulsory); `kp/komas` locked minCredits | **MISMATCH #11** (Pasal 34) + double-count |
| (h) | `ddp1` lampau huruf **null**, lain A | `ddp2` available, `sda` sodok; completedCr=18 penuh | **BUG #1** (null = lulus) |
| (j) | ILKOM current=6: completed 93 + taking Sem 6 (9) = 102; `kp` gate 100 | `kp` & `komas` **available** dgn `missingMinCredits=7` | **#13**: taking dihitung lulus; field≠status |
| (k) | `getDependencyGraphForCourse(ai,'eka'/'roska')` | eka direct=`[roska]` (soft), allPrereqs 10 node; roska direct=`[dpka, pakso, sdpm]` (sdpm soft ikut) | Hard/soft tak terbedakan: **#6** |
| (l) | `getMaxSksFromIps` tabel; SI `kp`; SI current=5→6 | null→21, 1.5→12, 2.0/2.49→15, 2.5→18, 3.0→21, 3.5/4.0→24. SI `kp` JSON: tanpa minCredits. SI `kasdad` available; `analitika_medsos` locked (sem6plus + prereq `kasdad` missing) | Tabel VALID, null **MISMATCH**; gate SI absen; §A.2 |
| (m) | Inspeksi signature | `EvaluateCurriculumOptions` (`:104-111`) tak punya field IPS/jatah/PA | **#12**: sodok tak pernah cek jatah |

Semua status di atas adalah output aktual modul, bukan reimplementasi — log mentah di
`%TEMP%\cases_sodok.txt`.

---

## Kesimpulan — jawaban atas pertanyaan

**"Data sodokannya semua udah valid?" — Belum. Data graf: YA. Logika sodok: SEBAGIAN.**

Yang valid (terbukti programatik): 176 course konsisten internal — 0 orphan keras/lunak,
0 cycle, 0 self/dup, 0 mismatch section; daftar prasyarat & gate KP/MPPI/Komas AI cocok
CourseViz pada butir terverifikasi; tabel jatah per IPS persis PR 1/2024; D/E lampau
mengunci dengan benar; mekanisme sodok inti (prasyarat met/taking + paritas + window
semester) berfungsi seperti desainnya.

**Item invalid, diurutkan dari yang paling merusak:**

1. **BUG-LOGIKA (berat) — pilihan tak bisa diambil di semester rekomendasinya.**
   Seluruh 81 pilihan ber-rec 6; di current=5→target 6 semuanya `locked`
   (`isSodokBlockedSem6Plus`, pilihan tak pernah `isNextSemesterCompulsory`,
   `curriculum.ts:3360-3369`). Pilihan baru muncul di current≥6 — dan di sana paritas
   tak lagi ditegakkan (kasus f/f2). Perbaikan konseptual: perlakukan pilihan rec =
   target sebagai next-semester (atau kecualikan pilihan dari blokir sem6plus bila
   rec == targetSemester), dan terapkan cek paritas di cabang available.
2. **MISMATCH-REGULASI — TA tersedia tanpa menyelesaikan semua wajib** (hanya cek
   `mppi`; kasus g: 3 SKS completed → TA available), melanggar Pasal 34(1); plus kedua
   alternatif TA (ILKOM/AI) bisa available/sekaligus terhitung — double-count 4 SKS
   terhadap target 144. Perlu gate "semua wajib non-TA completed" atau minimal
   `minCredits` jalur tunggal + eksklusivitas pilihan TA.
3. **UNVERIFIED-INVENTED + BUG-LOGIKA — soft prereq diperlakukan sekeras hard**
   untuk yang belum pernah diambil (AI: 6 course, 8 edge), tetapi lolos bila pernah
   gagal. Label "(lunak)" di CourseViz tak punya perilaku pemblokiran yang terverifikasi.
   Graph API juga melebur hard/soft (`:3189-3194`).
4. **BUG-LOGIKA — "lulus" = bukan-D/E termasuk nilai null** (`:3243-3244`): prasyarat
   terbuka sebelum nilai ≥C terkonfirmasi (kasus h). Seharusnya completed mensyaratkan
   `isPassingLetterGrade` (fungsi itu ada di `:2956` tetapi tak dipakai utk completed),
   dengan jalur manual eksplisit bila mau mengasumsikan kelulusan.
5. **MISMATCH-REGULASI/GAP — sodok tanpa cek jatah SKS, IPS, dan PA.**
   `evaluateCurriculum` tak punya input IPS (`:104-111`); `getMaxSksFromIps(null)=21`
   melanggar cap 20 SKS sem 1–2; basis IPS di web adalah semester berjalan. Status
   bernama `sodok` karenanya berarti "lolos graf + paritas", bukan "layak isi IRS" —
   harus dilabeli planner, atau ditambah cek jatah berbasis IPS semester lampau final.
6. **UNVERIFIED-INVENTED — dua aturan karangan app:** blokir sodok Sem≥6 (`:45`) dan
   paritas digit ke-8 (`:2976-2980`). Keduanya bekerja mekanis, keduanya tanpa dasar
   di PR 1/2024/Wiki PA/CourseViz yang terjangkau. Bila dipertahankan, labeli sebagai
   heuristik planner, bukan "Aturan Akademik UI & Fasilkom".
7. **BUG-LOGIKA (ringan, beruntun):** at-risk taking-D tak memblokir (#4, kasus c2);
   paritas hanya di cabang sodok (#8); `minCredits` menghitung taking sebagai lulus
   sementara `missingMinCredits` tidak (#13, kasus j); `missingMinSemester` berbasis
   current sedangkan status berbasis target (#14).
8. **Data tak konsisten (ringan):** SI `kp`/`komas` tanpa gate 100 SKS yang ada di
   ILKOM/AI (§A.6); SI tepat-144 tak terjangkau (143/146, §A.4); `analitika_medsos`
   berprasyarat wajib sesemester `kasdad` (§A.2); `topik_ik` gate 100 tak terverifikasi
   sumbernya. SI juga tak mendaftarkan TA Kelompok (warisan CourseViz, vs halaman resmi).

**Verdict akhir: TIDAK VALID PENUH — "VALID SEBAGIAN".** Fondasi datanya (graf
prasyarat 176 course) rapi dan layak dipercaya; lapisan aturan sodoknya belum —
item 1–2 di atas cukup untuk menyatakan jawaban atas pertanyaan sebagai **belum valid**,
sekaligus menunjukkan perbaikannya terarah dan terbatas (bukan rombak total).

*Artefak: script audit & kasus di `%TEMP%\audit_sodok.mts`, `%TEMP%\audit_sodok.json`,
`%TEMP%\cases_sodok.mts`, `%TEMP%\cases_sodok.txt`; HTML/chunk CourseViz di
`%TEMP%\cv_*.html`. Tidak ada source yang diubah.*
