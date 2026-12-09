# Validasi Data Matkul + Sodok Sem 1–8 — Sintesis

**Pertanyaan:** data matkulnya udah valid kah? data sodokannya valid nggak? data semester 1–8 gimana?
**Metode:** 4 subagent validator — ekstraksi programatik 176 course dari `packages/shared/src/curriculum.ts` (baris 124–2904) vs katalog CourseViz (course.csui.dev) yang didecode dari JS chunk (SSR hanya render Sem 1), + audit graph & synthetic-case test pada `evaluateCurriculum` asli. Detail: [validasi-ilkom.md](validasi-ilkom.md) · [validasi-si.md](validasi-si.md) · [validasi-ai.md](validasi-ai.md) · [validasi-sodok.md](validasi-sodok.md)

## Jawaban singkat

- **Data matkul (kode, nama, SKS, semester, kategori, prasyarat) Semester 1–8: VALID** untuk ketiga prodi lawan CourseViz — sumber yang memang diklaim README. 176/176 course terverifikasi, **0 mismatch substantif** di ketiganya.
- **Data/graf sodok (edge prasyarat): BERSIH** — 0 orphan, 0 cycle, 0 self-prereq, 0 duplikat.
- **Logic/rule sodok-nya: BELUM VALID PENUH** — ada 1 bug berat (pilihan terkunci di semester rekomendasinya sendiri) + beberapa mismatch regulasi & rule invented yang belum terbukti.
- Catatan penting: "valid vs CourseViz" ≠ "valid vs regulasi resmi" — CourseViz sendiri mewariskan 2 artefak (aritmetika SI dan TA ganda AI) yang ikut terbawa ke app.

## Per-semester (app = CourseViz, semua ✅)

### ILKOM — 70 MK (32 wajib + 38 pilihan), VALID WITH NOTES, 0 mismatch substantif
| Sem | MK/SKS | Verdict |
|---|---|---|
| 1 | 6 / 18 | ✅ identik |
| 2 | 5 / 19 | ✅ identik |
| 3 | 5 / 18 | ✅ identik |
| 4 | 5 / 18 | ✅ identik |
| 5 | 5 / 17 | ✅ identik |
| 6 | 2 / 9 | ✅ identik |
| 7 | 2 / 9 | ✅ identik |
| 8 | 2 / 10 | ✅ identik |
| Pilihan | 38 / 123 | ✅ identik |

Total wajib 118 SKS → butuh tepat 26 SKS pilihan untuk 144 (subset-sum eksak bisa). Prasyarat keras 81 edge = 81 edge identik. Catatan minor: 3 nama MPK disingkat ("MPK Agama" vs nama penuh), pilihan seragam `recommendedSemester: 6`, gate 100 SKS direpresentasikan sebagai `minCredits: 100` (ekuivalen dengan pseudo-prasyarat CourseViz).

### SI — 60 MK (32 wajib + 28 pilihan), VALID vs CourseViz, 0 mismatch substantif
| Sem | MK/SKS | Verdict |
|---|---|---|
| 1 | 7 / 20 | ✅ |
| 2 | 5 / 19 | ✅ |
| 3 | 5 / 18 | ✅ |
| 4 | 5 / 17 | ✅ |
| 5 | 4 / 14 | ✅ |
| 6 | 3 / 13 | ✅ |
| 7 | 2 / 9 | ✅ |
| 8 | 1 / 6 | ✅ vs CourseViz (lihat catatan TA) |
| Pilihan | 28 / 84 (semua 3 SKS, grup 9/9/5/2/1/1/1) | ✅ |

Artefak warisan: wajib 116 SKS + pilihan 3-SKS-an → butuh 28 SKS = 9,33 MK — **tepat 144 tidak bisa** (terdekat 143/146). Sem 8 hanya TA Individu; klaim resmi "Individu ATAU Kelompok" tidak terkonfirmasi dari CourseViz IS (kode TA Kelompok `CSGE604098` ada di CS/AI, tidak di IS) — vs CourseViz MATCH, vs resmi UNRESOLVED. Komentar section app `(7)…(1)` semua benar; 0 gate `minCredits/minSemester` di SI (KP & Komas SI polos tanpa gerbang).

### AI/KA — 46 MK (31 wajib terdaftar + 15 pilihan), VALID/identik vs CourseViz
| Sem | MK/SKS | Verdict |
|---|---|---|
| 1 | 6 / 20 | ✅ |
| 2 | 5 / 20 | ✅ |
| 3 | 5 / 18 | ✅ |
| 4 | 5 / 20 | ✅ |
| 5 | 5 / 18 | ✅ |
| 6 | 1 / 6 wajib + Pilihan 15 / 47 | ✅ |
| 7 | 2 / 9 | ✅* |
| 8 | 2 / 10 | ✅* |

*TA ganda warisan CourseViz: app mendaftarkan TA Individu (6) **dan** TA Kelompok (4) sebagai wajib tanpa penanda alternatif, plus Komas (3) — padahal hitungan resmi = 121 − 4 − 3 = **29 MK / 114 SKS**. Jalur tunggal app = 30 MK/117 SKS, butuh 27 pilihan ke 144. Efek UI: lulusan jalur tunggal selamanya tampak kurang 1 MK wajib. 6 MK AI beda representasi soft/hard saja (union identik); gate setara (MPPI minSem 5, KP 97 SKS, Komas minSem 7) ✅.

## Sodok — data bersih, logic belum

**Graph data (176 course):** orphan hard 0 · orphan soft 0 · self-prereq 0 · duplikat prasyarat 0 · **cycle 0** (keras & keras+lunak) · duplikat code/id 0 · mismatch `recommendedSemester` vs section 0. Satu pelanggaran kecil: SI `analitika_medsos` (pilihan Sem 6) berprasyarat `kasdad` yang juga Sem 6. Gate `minCredits/minSemester` hanya di 6 course (ILKOM: KP/Komas/Topik IK = 100 SKS; AI: MPPI/KP/Komas) — SI nol gate.

**Rule sodok vs regulasi + bug logic (terbukti via synthetic cases pada modul asli):**
1. **BUG BERAT:** semua 81 pilihan ber-`recommendedSemester: 6`, tapi saat current=5 → target 6 semuanya `locked` oleh `isSodokBlockedSem6Plus` (`curriculum.ts:3360-3369`) — pilihan tidak bisa direncanakan di semester rekomendasinya sendiri. Baru terbuka saat current ≥6, dan di sana cek paritas malah hilang.
2. **TA available bermodal MPPI saja** (3 SKS completed → TA Individu + Kelompok keduanya available) — langgar Pasal 34 PR 1/2024 (TA setelah semua wajib) + double-count.
3. Soft prereq (6 MK AI): diperlakukan keras bila belum pernah diambil, tapi lolos bila pernah gagal (E); dependency-graph API melebur hard/soft.
4. Status "completed" = bukan D/E termasuk nilai **null** (`:3243-3244`) — prasyarat terbuka sebelum nilai keluar.
5. Sodok tidak cek jatah SKS/IPS/PA sama sekali; `getMaxSksFromIps(null)` = 21 langgar cap 20 SKS untuk Sem 1–2. Blokir Sem ≥6 dan paritas digit ke-8 kode tetap **UNVERIFIED** (tidak ada di PR 1/2024).
6. Ringan: D yang sedang diambil tidak memblokir downstream; inkonsistensi `minCredits` (taking dihitung lulus untuk gate, tapi `missingMinCredits` tidak — KP available dengan missing=7).

## Kesimpulan

| Yang ditanya | Jawaban |
|---|---|
| Data matkul Sem 1–8? | **Valid** (176/176 vs CourseViz; ILKOM 70/70, SI 60/60, AI 46/46 — 0 mismatch substantif) |
| Data sodok (prasyarat/graph)? | **Valid & bersih** (0 orphan/cycle/self-loop; edge identik CourseViz) |
| Rule/logic sodok? | **Belum valid penuh** — bug pilihan-terkunci di Sem 6, TA tanpa gerbang Pasal 34, soft-prereq & null-grade quirks, aturan Sem≥6/paritas belum terbukti regulasinya |
| Valid vs regulasi resmi? | Sebagian — warisan CourseViz (SI 144 mustahil persis, TA ganda AI, TA Kelompok SI unresolved) + basis IPS & cap SKS ala app menyimpang dari PR 1/2024 |
