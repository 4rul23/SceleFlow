# Riset Sistem & Aturan Akademik Fasilkom UI — Grounding untuk Evaluasi SceleFlow

**Objek riset:** lingkungan akademik nyata mahasiswa Fasilkom UI (SIAK-NG/IRS, jatah SKS & sodok, herregistrasi, PA, Gasal/Genap, probasi/cuti/putus studi, UKT).
**Fungsi dokumen:** membumikan (ground) evaluasi app di `C:\Users\lenovo\Downloads\project_ddp` — khususnya klaim "Aturan Akademik UI & Fasilkom" di README dan logika sodok di `packages/shared/src/curriculum.ts`.
**Status bukti:** label per klaim — **CONFIRMED** = terverifikasi dari sumber primer yang di-fetch langsung sesi ini; **HISTORICAL** = benar untuk periodenya, belum tentu berlaku kini; **UNVERIFIED** = dicurigai/ditemukan via snippet, belum terkonfirmasi primer. Tanggal akses: sesi riset ini (2026); catatan kegagalan akses ada di §7.

Sumber primer terkuat yang berhasil diambil utuh: **Peraturan Rektor UI No. 1 Tahun 2024 tentang Penyelenggaraan Program Sarjana** (47 halaman, teks penuh diolah) — ini dokumen pengatur utama hampir semua aturan di bawah. URL: https://sa.ui.ac.id/wp-content/uploads/2024/10/2024-PR-1-TENTANG-PENYELENGGARAAN-PROGRAM-SARJANA.pdf

---

## 1. Systems Map — sistem yang benar-benar dipakai mahasiswa

| Sistem | Fungsi nyata bagi mahasiswa Fasilkom | Bukti (status) |
|---|---|---|
| **SSO UI (CAS)** `sso.ui.ac.id/cas/login` | Satu gerbang login semua layanan UI. Halaman login menampilkan "Masukkan username dan password UI Anda", tautan *Login Akun SSO Mahasiswa Baru* dan *Pendaftaran Office 365*. Password SSO juga dipakai alur ganti password via `profile.ui.ac.id` (redirect ke SSO `changepassword`). | CONFIRMED — https://sso.ui.ac.id/ di-fetch sesi ini |
| **SIAK-NG** `siakng.ui.ac.id` → CNAME ke `academic.ui.ac.id` | Sistem Informasi Akademik Next Generation: (a) **pengisian IRS** (Isian Rencana Studi = KRS) tiap semester, (b) melihat status persetujuan PA & konfirmasi pembayaran, (c) menu **mata kuliah spesial** (bimbingan/TA: usul pembimbing, diverifikasi sekretariat akademik), (d) meneruskan IRS bermasalah (prasyarat lintas prodi, SKS lebih) ke Wakil Dekan dengan catatan PA, (e) operator fakultas memutakhirkan status (cuti/tidak aktif) di sistem yang sama. Regulasi menyebutnya generik "sistem informasi akademik": Registrasi Akademik = "pembimbingan, pengisian, dan pengesahan mata kuliah pada IRS melalui sistem informasi akademik" (Pasal 1 angka 27); PA "menyetujui IRS Mahasiswa dalam sistem informasi akademik" (Pasal 17 ayat 3c). DNS check sesi ini: `siakng.ui.ac.id` CNAME → `academic.ui.ac.id`, tetapi `academic.ui.ac.id` **tidak punya record A/AAAA yang menjawab** saat dicek — kemungkinan sedang migrasi/nonaktif. | CONFIRMED (fungsi dari PR 2024 + Wiki PA) / UNVERIFIED (status hidup-matinya host saat ini; ada snippet pengumuman FEB UI bahwa mulai Gasal 2026/2027 SIAK-NG tidak lagi dipakai — belum terkonfirmasi primer) |
| **SLCM** `slcm.ui.ac.id` (Student Life Cycle Management) | Terdaftar di halaman layanan mahasiswa Fasilkom sebagai portal siklus hidup mahasiswa. Diduga pengganti/pelengkap SIAK-NG (lihat catatan migrasi di atas) — isi menunya tidak bisa diverifikasi tanpa login. | CONFIRMED (terdaftar) — https://cs.ui.ac.id/mahasiswa/ |
| **SCELE** `scele.cs.ui.ac.id` (Moodle) | E-learning Fasilkom Depok: materi, tugas, kuis, nilai komponen BRP. **Di luar cakupan riset ini** — dibahas task-6. | CONFIRMED (terdaftar) — https://cs.ui.ac.id/mahasiswa/ |
| **Email UI** | Halaman layanan mahasiswa Fasilkom mendaftar tiga pintu: `webmail.ui.ac.id` ("Sistem Webmail Universitas Indonesia"), `gmail.ui.ac.id` (Google Apps UI), `office365.ui.ac.id`. Format alamat persis (@ui.ac.id vs varian NPM) **tidak terverifikasi** sesi ini. | CONFIRMED (pintu layanan) / UNVERIFIED (format alamat) — https://cs.ui.ac.id/mahasiswa/ |
| **KTM (Kartu Tanda Mahasiswa)** | Kartu identitas mahasiswa UI. Upaya fetch halaman resmi KTM dari ui.ac.id gagal sesi ini (WAF `Request Rejected`/koneksi putus berulang) dan mesin pencari rate-limited — **belum terverifikasi primer**: kapan terbit, apakah terkait herregistrasi, bentuk fisik/digital. | UNVERIFIED |
| **Dekanat & admin fakultas Fasilkom** | Struktur terverifikasi: Dekan (Wisnu Jatmiko); **Wakil Dekan Bidang Pendidikan, Penelitian, dan Kemahasiswaan** (Achmad Nizar Hidayanto) — pejabat yang menerima eskalasi IRS & memberi izin SKS di atas jatah; Wakil Dekan Bidang Sumber Daya, Ventura, dan Administrasi Umum; Kaprodi Sarjana IK/SI/KA; **Manajer Administrasi Akademik, Kemahasiswaan, dan Alumni** + Asisten Manajer Pendidikan/Kemahasiswaan. Di regulasi: cuti disetujui **Dekan** (Pasal 52), operator SIAK fakultas memutakhirkan status, revisi nilai lewat Dekan/Wadek bidang akademik (Pasal 39 ayat 5). | CONFIRMED — https://cs.ui.ac.id/manajemen/ + PR 2024 |
| **"BAAK"** | Istilah lama Biro Administrasi Akademik & Kemahasiswaan. PR 2024 sengaja generik: "pimpinan unit kerja tingkat UI yang menyelenggarakan urusan di bidang pendidikan" (mis. untuk verifikasi revisi nilai, rekomendasi reaktivasi). Nama unit pusat terkini (Direktorat Pendidikan?) tidak berhasil diverifikasi primer sesi ini. Untuk UI-vs-fakultas: keputusan harian (persetujuan IRS, cuti, SKS lebih) ada di **PA → Wadek/Kaprodi → Dekan fakultas**, bukan biro pusat. | CONFIRMED (pembagian wewenang di PR) / UNVERIFIED (nama unit pusat terkini) |

### Siapa menyetujui apa

| Aktor | Wewenang nyata | Dasar |
|---|---|---|
| **Mahasiswa** | Mengisi IRS di sistem informasi akademik; mengajukan cuti **sebelum** Registrasi Administrasi; mengajukan mata kuliah spesial + usul pembimbing | PR Pasal 20(1), 52(1); Wiki PA no. 13 (HISTORICAL) |
| **Pembimbing Akademik (PA/DPA)** — dosen tetap gelar ≥ S2, ditetapkan Dekan atas usul Kaprodi (Pasal 17) | Mengarahkan penyusunan rencana studi, **mempertimbangkan jumlah SKS yang boleh diambil**, **menyetujui IRS**, mendampingi studi. Semua IRS yang diteruskan ke Wadek **wajib diberi catatan PA** (pemenuhan prasyarat, copy komunikasi) | CONFIRMED — PR Pasal 17, 20; Wiki PA no. 15–16 (HISTORICAL) |
| **Wakil Dekan bidang akademik** | Memberi approval pengisian SKS **lebih** dari jatah (diajukan saat add/drop jika SIAK membatasi); mempertimbangkan izin maks 24 SKS bagi mahasiswa terancam Putus Studi atas usulan Kaprodi | CONFIRMED — PR Pasal 19(3); Wiki PA no. 6 (HISTORICAL) |
| **Kaprodi / penanggung jawab prodi** | Mengusulkan penunjukan PA & izin SKS terancam PS; mengajukan status Putus Studi ke Dekan→Rektor | CONFIRMED — PR Pasal 17(1), 19(3), 58 |
| **Sekretariat akademik fakultas** | Verifikasi pembimbing mata kuliah spesial berdasarkan formulir persetujuan dosen; operator memutakhirkan status cuti/tidak aktif | HISTORICAL detail (Wiki PA no. 13); CONFIRMED mekanisme status (PR Pasal 52(2), 54(2)) |

---

## 2. Siklus IRS/KRS, "sodok", dan jatah SKS

### 2.1 Definisi formal (Peraturan Rektor 1/2024)

- **IRS** = "rencana kegiatan akademik yang akan dilakukan oleh seorang Mahasiswa selama Semester tertentu" (Pasal 1 angka 28). Di percakapan mahasiswa UI istilah ini setara KRS.
- **Registrasi Akademik** = pembimbingan + pengisian + pengesahan IRS melalui sistem informasi akademik (angka 27). **Registrasi Administrasi** = pembayaran biaya pendidikan (angka 26). Keduanya wajib untuk status **Aktif** (Pasal 16 ayat 1a).
- **"IRS diisi oleh Mahasiswa dan disetujui oleh Pembimbing Akademik"** (Pasal 20 ayat 1). Prosedur rinci didelegasikan ke pedoman Rektor (ayat 2) — pedoman itu tidak ditemukan terbuka sesi ini.
- Kalender Akademik (Pasal 13) **wajib** memuat antara lain: jadwal Registrasi Administrasi & Akademik mahasiswa lama, periode perkuliahan, periode ujian, **batas akhir penetapan lulusan & pendaftaran wisuda**, jadwal Evaluasi Internal Semester (EVISEM)/Tahunan (EVITAH). Dokumen kalender 2026/2027 resmi ada di https://www.ui.ac.id/wp-content/uploads/2026/06/SK_-Kalender-Akademik-2026-2027.pdf tetapi **hasil scan gambar tanpa lapisan teks** dan tak bisa di-OCR sesi ini → tanggal persis 2025/2026 maupun 2026/2027 **UNVERIFIED**.

### 2.2 Urutan & waktu dalam satu siklus (pola)

Pola terverifikasi dari Wiki PA Fasilkom (untuk Genap 2017/2018, halaman terakhir diubah 22 Januari 2018 — **HISTORICAL**, dipakai sebagai pola, bukan tanggal kini):

1. **Pengisian IRS (regol)** dibuka **sebelum/ditumpang** periode pembayaran. Sejak Gasal 2016/2017 mahasiswa boleh mengisi IRS **dulu sebelum membayar**; periode pembayaran lebih panjang daripada periode pengisian IRS.
2. Setelah mahasiswa mengisi dan **PA menyetujui**, IRS berstatus: **"Menunggu Konfirmasi Pembayaran"** (belum bayar) atau **"Disetujui"** (sudah membayar).
3. **Periode add/drop** menyusul (pada contoh 2018: 5–9 Feb, 5 hari) — jendela ubah/tambah mata kuliah, termasuk pengisian SKS lebih yang dibatasi SIAK di masa regol (dengan approval Wadek).
4. Konsekuensi telat/tidak registrasi: lihat §2.5.

Artinya secara UX nyata: ada **tiga fase terpisah** (isi → persetujuan PA → pembayaran; lalu add/drop), bukan satu tombol "simpan rencana" yang bebas kapan pun.

### 2.3 Jatah SKS — tabel resmi (CONFIRMED, PR Pasal 18–19)

Basisnya **IPS semester terakhir berstatus Aktif, tidak termasuk Semester Antara** (Pasal 18 ayat 2):

| IPS semester sebelumnya | Maks SKS boleh diambil |
|---|---|
| < 2,00 | **12** |
| 2,00 – 2,49 | **15** |
| 2,50 – 2,99 | **18** |
| 3,00 – 3,49 | **21** |
| 3,50 – 4,00 | **24** |

Aturan pendamping di pasal yang sama:

- **Pasal 19(1):** beban maksimum yang *wajib* diambil — semester 1–2 maks **20 SKS**; semester 3 dst. paling banyak **24 SKS**. (Redaksi "maksimum yang wajib diambil" ambigu untuk tafsir paket-vs-total; yang jelas: tidak ada tier IPS yang memberi >24, dan cap 20 untuk sem 1–2 tidak muncul di tabel tier.)
- **Pasal 19(3) — pengecualian:** mahasiswa **terancam Putus Studi** dapat diizinkan Wadek bidang akademik mengambil paling banyak 24 SKS atas usulan Kaprodi. Ini satu-satunya jalur "melebihi jatah" di PR 2024. (Tweet lama @UI_SIAKNG 2014 menyebut "+3 SKS berdasarkan kesepakatan Manajer Pendidikan Fakultas" — **HISTORICAL**, tidak ada padanannya sebagai aturan umum di PR 2024.)
- **Pasal 19(4):** batas maksimum **Semester Antara = 9 SKS**.
- Tabel tier yang sama persis sudah disosialisasikan SIAK-NG sejak 2014 (snippet @UI_SIAKNG) — tabel ini stabil lintas regulasi.

### 2.4 "Sodok" — definisi mahasiswa vs regulasi

- **"Sodok" bukan istilah formal.** Pencarian teks penuh PR 1/2024: kata "sodok" **tidak muncul sama sekali**; tidak ada pasal yang melarang/membolehkan sodok berdasarkan nomor semester. Sodok adalah slang mahasiswa Fasilkom untuk **mengambil mata kuliah yang penempatan kurikulumnya berada di semester atas lebih awal dari urutan resminya** (meloncat dari jalur paket), sepanjang gerbang-gerbang ini lolos:
  1. **Prasyarat mata kuliah itu terpenuhi** menurut kurikulum prodi, dengan nilai lulus minimum **C** (Pasal 38 ayat 12: "Nilai lulus minimal setiap mata kuliah … adalah C"; evaluasi Putus Studi hanya menghitung SKS bernilai ≥ C, Pasal 56). Mekanisme prasyarat dirinci kurikulum/pedoman prodi, bukan PR ini.
  2. **Total SKS ≤ jatah** menurut IPS semester sebelumnya (tabel §2.3) — SIAK menegakkan di pengisian; melebihi hanya lewat PA→Wadek (Wiki PA no. 6) / Pasal 19(3).
  3. **Mata kuliah benar-benar ditawarkan di semester target** (jadwal kuliah ditetapkan fakultas/prodi sebelum semester, Pasal 14 — termasuk paritas Gasal/Genap penawarannya).
  4. **Disetujui PA** (Pasal 20) — sodok yang menyimpang dari paket kurikulum adalah yang paling butuh catatan PA ke Wadek (Wiki PA no. 15–16).
  5. Khusus **Tugas Akhir**: hanya boleh diambil **setelah mengambil seluruh mata kuliah wajib** (Pasal 34 ayat 1) — ini satu-satunya "blokir semester atas" yang eksplisit di regulasi.
- **Tidak ditemukan dasar regulasi** untuk aturan "tidak boleh sodok ke mata kuliah semester ≥ 6" di PR 2024 maupun Wiki PA Fasilkom. Angka 6 di regulasi adalah **pos evaluasi** (akhir semester 6 wajib ≥72 SKS lulus ≥C, Pasal 56c), bukan batas sodok. Klaim app soal ini dinilai di §5 sebagai **UNVERIFIED**.

### 2.5 Konsekuensi telat/tidak registrasi (CONFIRMED, PR Pasal 21–22)

- Tidak Registrasi Administrasi **dan** Akademik → **Status Akademik kosong**; masa studi tetap dihitung; tidak wajib membayar biaya pendidikan semester itu.
- Kosong **2 semester berturut-turut → otomatis berstatus keluar** (Pasal 21 ayat 3; juga alasan Putus Studi Pasal 56g).
- Ingin aktif lagi setelah kosong: harus memenuhi syarat akademik, persetujuan fakultas + rekomendasi unit pendidikan UI, **izin pembayaran + biaya keterlambatan** ke unit keuangan, membayar biaya pendidikan, lalu lapor Wadek untuk Registrasi Akademik (Pasal 22). Add/drop & perubahan status lain paling lambat 8 minggu sejak perkuliahan dimulai (Pasal 22 ayat 2 dst., dirinci pedoman).

---

## 3. Sistem semester: Gasal/Genap, antara, cuti, probasi→putus studi, lulus

- **Semester** = satuan waktu efektif ≥16 minggu termasuk UTS/UAS (Pasal 1 angka 39); 1 SKS = 45 jam/semester dalam 16 minggu (Pasal 23). Semester reguler UI memakai label **Gasal** (ganjil) dan **Genap** (genap) — pemetaan paritas ini tercermin juga di kalender & penawaran mata kuliah.
- **Masa tempuh kurikulum dirancang 8 semester; masa studi maksimum 14 semester** (Pasal 26 ayat 1–2), dihitung untuk semua status sebelum lulus/keluar (ayat 3). Beban belajar minimum **144 SKS** (Pasal 24 ayat 1); TA 4–6 SKS (ayat 3).
- **Semester Antara** (Pasal 59–62): opsional, diselenggarakan **antara Genap dan Gasal** tahun akademik berikutnya, 8 minggu termasuk UTS/UAS, **tidak boleh jadi semester terakhir studi**, mata kuliah terbatas yang ditawarkan fakultas/prodi, maks **9 SKS** (Pasal 19 ayat 4), peserta harus aktif di Genap sebelumnya & masih punya masa studi s.d. Gasal berikutnya, mata kuliah tidak dapat ditambah/dibatalkan setelah minggu ke-2. Biaya ditetapkan fakultas & disahkan Rektor. (Detail historis Wiki PA no. 7: semester 12 dan mahasiswa cuti/kosong tahun itu tidak boleh ikut; nilai semester pendek tidak dihitung dalam evaluasi akhir Genap tahun yang sama — **HISTORICAL**, PR 2024 mendelegasikan rincian ke pedoman.)
- **Cuti** (Pasal 51–52, definisi Pasal 1 angka 42): 1–2 semester (berurutan atau tidak, total maks 2), **dihitung sebagai masa studi** (Pasal 51 ayat 2 — **perhatian:** Wiki PA 2018 menulis sebaliknya, "masa studi tidak diperhitungkan selama cuti"; untuk mahasiswa kini yang berlaku adalah kerangka PR 2024), boleh diajukan setelah ≥2 semester kegiatan akademik kecuali alasan khusus, diajukan ke **Dekan sebelum Registrasi Administrasi** dengan formulir fakultas; selama cuti tidak boleh kegiatan akademik; cuti di tengah semester berjalan → seluruh mata kuliah semester itu dihapus & terekam status Cuti (Pasal 40 ayat 6). Biaya cuti diatur Peraturan Rektor Biaya Pendidikan (Pasal 52 ayat 3); angka Wiki 2018 (SPP 25% untuk cuti terencana, 100% tak terencana) = **HISTORICAL**.
- **"Probasi" tidak dipakai PR 2024.** Mekanismenya adalah **Evaluasi Hasil Belajar yang berujung Putus Studi** (Pasal 56) — mahasiswa **dinyatakan Putus Studi** bila pada evaluasi berikut tidak mencapai ambang kumulatif SKS lulus (nilai ≥ C):

  | Akhir semester | SKS lulus minimum (≥ C) |
  |---|---|
  | 2 | 24 |
  | 4 | 48 |
  | 6 | 72 |
  | 8 | 96 |
  | 10 | 120 |
  | Akhir masa studi (14) | seluruh beban kurikulum selesai ≥ C |

  ditambah: tidak registrasi 2 semester berturut-turut. Fakultas boleh menetapkan kebijakan evaluasi tambahan dengan kriteria tertentu **setelah persetujuan unit pendidikan UI** (Pasal 56 ayat 2–3). Status keluar karena PS diusulkan Kaprodi→Dekan→ditetapkan Rektor (Pasal 58). Jadi "probasi" versi UI = checkpoint SKS-kumulatif, **bukan** IPS-per-semester di bawah angka tertentu.
- **Status akademik lain** (Pasal 16): aktif, kosong, tidak aktif (bayar tapi tidak isi IRS — IRS dibatalkan, biaya tidak kembali, Pasal 54), cuti, kuliah di luar UI, overseas.
- **Yudisium/wisuda (dasar):** kelulusan ditetapkan lewat rapat penetapan kelulusan tingkat UI **dan** tingkat Fakultas (dipimpin Dekan), ≥2 kali per semester sesuai Kalender Akademik (Pasal 48 ayat 1–2). Syarat lulus: aktif administratif+akademik semester itu, tidak melampaui masa studi maks, kewajiban administratif beres, semua kewajiban kurikulum selesai dengan **IPK ≥ 2,00** (Pasal 48 ayat 3). Predikat: 2,76–3,00 memuaskan; 3,01–3,60 sangat memuaskan; 3,61–3,90 dengan pujian; 3,91–4,00 pujian tertinggi — cum laude mensyaratkan selesai dalam masa tempuh (8 sem), aktif berturut-turut, tanpa mengulang (Pasal 48 ayat 5–6). Ijazah+transkrip+SKPI diterbitkan setelah kewajiban administrasi & pelunasan biaya beres (Pasal 44–47).

---

## 4. Uang & friksi administrasi (herregistrasi, UKT)

- **Herregistrasi** dalam bahasa regulasi terurai dua kewajiban: Registrasi Administrasi (= pembayaran biaya pendidikan) + Registrasi Akademik (= IRS disahkan PA). Urutan praktisnya (§2.2): isi IRS → PA setuju → bayar dalam periode pembayaran yang lebih panjang → status "Disetujui"; ubahan hanya di masa add/drop. Keterlambatan: denda keterlambatan + izin berjenjang (§2.5); ketidakhadiran dua semester → keluar otomatis.
- **Istilah biaya kini: UKT** (bukan "BOP" yang historis). Dasar: Peraturan Rektor No. 2 Tahun 2025 tentang Biaya Pendidikan (dirujuk SK UKT 2026: Rektor menetapkan besaran UKT & IPI tiap awal tahun akademik). "BOP" adalah istilah era sebelumnya; dokumen resmi 2026 yang ditemukan memakai **UKT** dan **IPI** (Iuran Pengembangan Institusi, untuk jalur tertentu, mis. kerja sama). Penggunaan "UKT/BOP" bergantian di percakapan mahasiswa = **UNVERIFIED** sebagai istilah resmi terkini.
- **Tarif UKT Fasilkom 2026/2027 jalur SNBP/SNBT** (SK Rektor 297/SK/R/UI/2026, lampiran — CONFIRMED dari PDF resmi): Ilmu Komputer UKT 1–9 = Rp500rb, 1jt, 2jt, 4jt, 6jt, 7,5jt, 10jt, 12,5jt, 14,6jt; Sistem Informasi maks UKT 9 = Rp14jt; Kecerdasan Artifisial s.d. UKT 11 = Rp18,3jt. Status overseas kena biaya registrasi Rp1.100.000/semester. Ini tarif **angkatan baru jalur nasional** — tarif mahasiswa lama mengikuti SK tahun masuknya masing-masing (prinsip UKT per angkatan; verifikasi perangkatan di luar cakupan). Kanal pembayaran resmi (bank/virtual account) tidak berhasil diverifikasi primer sesi ini.
- Friksi nyata yang terdokumentasi: (1) jendela pengisian IRS pendek & berkompetisi ("SIAK War" — kelas penuh, sistem membatasi SKS) sehingga add/drop & approval Wadek jadi jalur koreksi; (2) status IRS menggantung di "Menunggu Konfirmasi Pembayaran" sampai UKT lunas; (3) prasyarat **lintas prodi tidak ditangani SIAK** (contoh Wiki: Matdas MIPA→Statprob, DAK SI→SO Ilkom dianggap belum memenuhi) sehingga PA wajib meneruskan ke Wadek dengan catatan — friksi sistem nyata yang relevan untuk app perencana.

---

## 5. APP GAP CHECK — di mana SceleFlow menyimpang dari aturan nyata

Bukti app: `packages/shared/src/curriculum.ts`, `apps/web/src/routes/curriculum.tsx`, `apps/api/app/routers/curriculum.py` + `apps/api/app/schemas.py`, dan README §Fitur Utama (baris 39–48). Verdict: **MATCH** = sesuai regulasi; **CONFIRMED MISMATCH** = bertentangan dengan sumber primer; **UNVERIFIED** = klaim app belum ketemu dasarnya (mungkin pedoman internal yang tak terjangkau); **GAP** = fitur app tidak punya padanan fase nyata.

| # | Klaim/logika app (file:line) | Aturan nyata (sumber) | Verdict |
|---|---|---|---|
| 1 | Tier jatah SKS `<2→12, ≥2→15, ≥2.5→18, ≥3→21, ≥3.5→24` — `getMaxSksFromIps` curriculum.ts:2927–2936 | PR 1/2024 Pasal 19(2) tabel identik | **MATCH** |
| 2 | "IPS" dihitung dari mata kuliah **semester berjalan** (`isCurrentSemester`) dengan fallback semua mata kuliah — curriculum.tsx:392–406; labelnya dipakai untuk jatah sem target (1408–1426) | Basis resmi = **IPS semester sebelumnya** (terakhir berstatus Aktif, tanpa Semester Antara) — PR Pasal 18(2), 19(2) | **CONFIRMED MISMATCH (basis)** — tier benar, inputnya salah semester; nilai berjalan malah belum final |
| 3 | IPS `null` → default **21 SKS** — curriculum.ts:2928–2930 | Mahasiswa sem 1 belum punya IPS; cap wajib sem 1–2 = 20 SKS — PR Pasal 19(1)a | **CONFIRMED MISMATCH** untuk sem 1–2 (21 > 20); default 21 juga tanpa dasar regulasi |
| 4 | Cap sem 1–2 (20) & cap Semester Antara (9) tidak diimplementasikan; `getMaxSksFromIps` tidak menerima parameter semester | PR Pasal 19(1)a, 19(4) | **CONFIRMED GAP** |
| 5 | Blokir sodok total untuk mata kuliah rekomendasi **semester ≥ 6**: `NO_SODOK_MIN_SEMESTER = 6` curriculum.ts:45, 3364–3369, 3404; diklaim README:46 sebagai "blokir sodok untuk mata kuliah Semester 6 ke atas" dalam daftar **"Aturan Akademik UI & Fasilkom"** | Tidak ditemukan di PR 1/2024 (teks penuh dicari: tak ada aturan sodok per-semester; angka 6 hanya pos evaluasi 72 SKS Pasal 56c) maupun Wiki PA. Satu-satunya blokir eksplisit: TA setelah semua wajib (Pasal 34) | **UNVERIFIED** sebagai aturan UI/Fasilkom — jangan disajikan sebagai aturan resmi tanpa sumber pedoman Fasilkom; efek samping: pilihan sem 6 terkunci total bagi mahasiswa sem 5 (pilihan bukan "wajib sem depan" curriculum.ts:3360–3369) |
| 6 | Paritas Gasal/Genap diturunkan dari **digit ke-8 kode mata kuliah** (`code[7]`: 0=both, 1=odd, 2=even) — curriculum.ts:2968–2993; README:46 | Penawaran ditentukan jadwal fakultas/prodi per semester (PR Pasal 14), **bukan** digit kode. Kode app sendiri mengakui inkonsistensi: wajib yang digitnya bertabrakan dengan semester rekomendasi dipaksa "both" (2983–2990) | **CONFIRMED heuristik non-otoritatif**; akurasi per mata kuliah **UNVERIFIED** (wilayah task-7 vs course.csui.dev) |
| 7 | Prasyarat lulus = huruf A..C (PASSING set curriculum.ts:2938–2946; D/E = failed 2948) — README:44 | Nilai lulus minimum C — PR Pasal 38(12) | **MATCH** untuk set hurufnya |
| 8 | Tetapi "selesai/met prasyarat" ditentukan sebagai mata kuliah lampau **bukan-D/E** — termasuk yang nilai hurufnya **kosong/belum keluar** — curriculum.ts:3243–3244, 3324–3338; prasyarat lunak terpenuhi cukup dengan **pernah diambil** walau gagal (3345) | Prasyarat mensyaratkan lulus ≥ C; nilai belum ditetapkan ≠ lulus (kode I/BS pun dikecualikan dari IPS/IPK, PR Pasal 40–41) | **CONFIRMED MISMATCH (sebagian)** — bisa membuka kunci prasyarat sebelum nilai C terkonfirmasi; soft-prereq-gagal-dianggap-met **UNVERIFIED** |
| 9 | Status "sodok" diberikan murni dari prasyarat+paritas+sem<6 (curriculum.ts:3402–3413); anggaran SKS hanya **teks peringatan** "Melebihi jatah … Butuh IPS >= 3.50 (24 SKS)" (curriculum.tsx:986–988, 1598–1602) | SIAK **menegakkan** jatah saat pengisian; lebih hanya via PA/Wadek (Wiki PA no. 6) atau pengecualian terancam PS maks 24 (PR Pasal 19(3)) | **CONFIRMED divergensi desain** (wajar untuk planner, berbahaya bila dibaca sebagai "layak IRS"); teks peringatan juga menyesatkan bila kelebihan >24 atau tier berikut bukan 24 |
| 10 | Semester dibatasi 1–8 di mana-mana: dropdown `SEMESTER_NUMBERS` curriculum.tsx:60; clamp `Math.min(8,…)` curriculum.ts:3200–3204; schema API `le=8` schemas.py:327–329 | Masa studi maks **14 semester**; evaluasi s.d. semester 10 & akhir masa studi — PR Pasal 26(2), 56 | **CONFIRMED GAP** — mahasiswa sem 9+ tak bisa dimodelkan |
| 11 | TA Individu/Kelompok hanya berprasyarat MPPI — curriculum.ts:610–638 | TA (mata kuliah spesial) hanya setelah **seluruh mata kuliah wajib** diambil — PR Pasal 34(1) | **CONFIRMED MISMATCH** (tertutup sebagian oleh blokir sem≥6 #5, tetapi di sem 7→8 tetap tersedia tanpa cek semua wajib) |
| 12 | KP & Komas mensyaratkan `minCredits: 100` — curriculum.ts:584, 603 | PR 2024 tidak mengatur ambang ini | **UNVERIFIED** (masuk akal sebagai aturan prodi; verifikasi ke course.csui.dev/pedoman prodi = task-7) |
| 13 | Target kelulusan 144 SKS — curriculum.ts:128, 1233 (`targetCredits`) | Beban belajar minimum 144 SKS — PR Pasal 24(1) | **MATCH** |
| 14 | Label Gasal/Genap dari paritas semester target — curriculum.tsx:1403–1404 | Gasal = ganjil, Genap = genap | **MATCH** |
| 15 | Tidak ada konsep **persetujuan PA**, status bayar, jendela add/drop, maupun eskalasi Wadek dalam model data (`StoredCurriculumPlan` curriculum.tsx:46–51 hanya berisi semester + 3 daftar ID) | Siklus resmi tiga fase + approval (PR Pasal 17, 20; Wiki PA no. 1, 6) | **CONFIRMED GAP** vs sistem-of-record (app = planner pribadi — acceptable bila dilabeli demikian) |
| 16 | Tidak ada indikator risiko **Putus Studi** (ambang 24/48/72/96/120 SKS ≥C), cuti, semester antara, atau status kosong — pencarian `cuti|probasi|semester antara|herregistrasi|Wadek` di `packages/shared/src` = 0 hasil; progres hanya toward 144 (curriculum.tsx:868–873) | PR Pasal 56, 21, 51, 59–62 | **CONFIRMED GAP** — mahasiswa berisiko PS tidak diperingatkan; fitur "tunda wajib" (README:47) justru bisa mendorong ke bawah ambang tanpa sinyal |
| 17 | Backend hanya menyimpan ID apa adanya (dedupe saja, curriculum.py:23–44, 101–152; skema schemas.py:325–338 hanya panjang list & rentang semester) — tidak ada validasi kelayakan sodok/jatah di server | Penegakan nyata ada di SIAK saat pengisian + PA | **CONFIRMED divergensi arsitektur** — seluruh "aturan" hidup di TS frontend; API menerima rencana tak layak apa pun |

**Ringkasan jujur:** app benar pada tulang punggung yang paling sering dikutip (tabel jatah per IPS persis PR, lulus-minimum-C, target 144, label Gasal/Genap). Yang meleset tersistematis adalah **(a)** basis IPS-nya semester berjalan bukan semester lampau, **(b)** dua aturan karangannya sendiri yang disajikan sebagai "Aturan Akademik UI & Fasilkom" (blokir sodok sem≥6; paritas digit-8) tanpa dasar di regulasi yang terjangkau, **(c)** tidak adanya lapisan birokrasi nyata (PA, bayar, add/drop, pengecualian Wadek) dan peringatan keselamatan studi (ambang Putus Studi), dan **(d)** langit-langit semester 8 yang meniadakan realita sem 9–14.

---

## 6. Implikasi evaluasi (untuk integrator)

1. Perbaiki/beri label basis IPS: jatah harus dari IPS semester **lampau yang sudah final**, dengan default aman untuk sem 1 (tanpa IPS ≠ 21).
2. Turunkan klaim README:46 — tandai blokir sem≥6 & digit-8 sebagai *heuristik planner* sampai ada pedoman Fasilkom tertulisnya, atau hapus.
3. Tambahkan mode "deadline keselamatan": hitung SKS-lulus-≥C terhadap ambang 24/48/72/96/120 dan tampilkan status risiko; ini menyentuh nyawa studi nyata, bukan kosmetik.
4. Modelkan fase nyata secara ringan: IRS direncanakan → **menunggu PA** → terkonfirmasi; plus catatan "SIAK yang memutuskan" agar planner tidak dibaca sebagai pengganti SIAK-NG/SLCM.
5. Lepaskan clamp 8 semester (minimal izinkan 9–14 untuk mode perencanaan akhir).

---

## 7. Sumber & catatan akses

**Primer berhasil di-fetch penuh sesi ini**

1. Peraturan Rektor UI No. 1/2024 tentang Penyelenggaraan Program Sarjana (PDF 47 hlm.; Pasal 1, 13–22, 24, 26, 34, 38–41, 48, 51–62 dipakai) — https://sa.ui.ac.id/wp-content/uploads/2024/10/2024-PR-1-TENTANG-PENYELENGGARAAN-PROGRAM-SARJANA.pdf
2. Wiki Fasilkom — Panduan Pembimbing Akademis (halaman terakhir diubah 22 Jan 2018; HISTORICAL untuk pola prosedural) — https://wiki.cs.ui.ac.id/mediawiki/index.php/Panduan_Pembimbing_Akademis
3. SK Rektor 297/SK/R/UI/2026 — Tarif UKT Sarjana/Vokasi jalur SNBP & SNBT TA 2026/2027 (tabel Fasilkom di lampiran) — via https://www.ui.ac.id/skbp2026/ → https://www.ui.ac.id/wp-content/uploads/2026/03/pdf-proxy-4.pdf
4. Kalender Akademik UI 2026/2027 (PDF scan, ada; isi tanggal tak terbaca) — https://www.ui.ac.id/wp-content/uploads/2026/06/SK_-Kalender-Akademik-2026-2027.pdf (didaftarkan di https://www.ui.ac.id/akademik/kalender-akademik/)
5. Layanan mahasiswa Fasilkom (SLCM, SCELE, webmail/gmail/office365, SIP, EDOM, dsb.) — https://cs.ui.ac.id/mahasiswa/
6. Manajemen Fasilkom (nama Dekan/Wadek/Kaprodi/Manajer akademik) — https://cs.ui.ac.id/manajemen/
7. SSO UI CAS login — https://sso.ui.ac.id/cas/login (via https://sso.ui.ac.id/)
8. Peta kurikulum acuan app — https://course.csui.dev/ (disebut README:42; halaman daftar semesternya terbaca sesi ini)

**Snippet pencarian (belum primer):** tweet @UI_SIAKNG 2014 (tier jatah identik; "+3 SKS" lama; password via profile.ui.ac.id); pengumuman FEB UI via Instagram (SIAK-NG berakhir mulai Gasal 2026/2027) — keduanya ditandai HISTORICAL/UNVERIFIED dalam teks.

**Catatan kegagalan akses sesi ini (agar pembaca tak mengira tidak dicoba):**

- `web_fetch` tidak dapat dipakai (error konfigurasi: banyak provider terdaftar) → fetch dilakukan via curl/PowerShell langsung; `web_search` (Tavily keyless) kena **HTTP 429** setelah batch pertama dan tidak pulih.
- `www.ui.ac.id` menolak berkali-kali (`Request Rejected`/koneksi putus, kode 000) — halaman Layanan Pendidikan, KTM, dan unit pusat pendidikan **tidak** terverifikasi primer karenanya.
- PDF Kalender Akademik adalah hasil scan gambar (12 halaman, tanpa teks) dan model sesi ini tidak bisa OCR — **tanggal Gasal/Genap 2025/2026 & 2026/2027 UNVERIFIED**.
- `academic.ui.ac.id` tak menjawab A/AAAA pada pemeriksaan DNS Google DoH sesi ini (CNAME `siakng.ui.ac.id` tetap menunjuk ke sana) — status migrasi ke SLCM **UNVERIFIED**, perlu cek ulang dari jaringan kampus.
- Pedoman Rektor pelaksana IRS (Pasal 20 ayat 2) dan pedoman Fasilkom internal (dasar mungkin aturan sodok sem≥6 versi app) tidak ditemukan terbuka — sumber utama label UNVERIFIED di §5.
