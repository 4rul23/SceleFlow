# Evaluasi Persona Mahasiswa — SceleFlow sebagai Mahasiswa Semester 1 Fasilkom UI

**Persona:** Mahasiswa baru S1 Ilmu Komputer, minggu ke-2 di UI Depok (Gasal 2025/2026).
**Tanggal evaluasi:** 2026-12-09 · **Evaluator:** Research Subagent R4 (`persona-student`), task-8.
**Metode:** Baca kode sebagai pengguna (README, `slcm.md`, semua route, data demo/preview, `demo_account.py`, komponen aktivasi SCELE), lalu verifikasi klaim dunia-nyata ke sumber resmi UI via fetch langsung. Catatan metode: `web_search` (Tavily keyless) gagal HTTP 429 dan `web_fetch` gagal konfigurasi provider pada sesi ini; verifikasi dilakukan dengan mengambil langsung URL resmi di bawah ini — hasilnya dikutip apa adanya, tidak dilebih-lebihkan.

**Sumber dunia-nyata yang terverifikasi sesi ini:**

- SCELE Fasilkom adalah portal Moodle resmi dengan menu "SIAK Portal", "Panduan Kurikulum Sarjana IK 2024", "Pengumuman Akademis", dan login — <https://scele.cs.ui.ac.id/>
- SSO UI adalah halaman login CAS (`/cas/login` di sso.ui.ac.id) dengan username/password UI — <https://sso.ui.ac.id/>
- SLCM/SATU UI (`slcm.ui.ac.id/akademik`) memakai Keycloak `login.ui.ac.id` realm `main`, client `slcm-akademik` (`slcm.md:10-14`); halaman riilnya memuat Ringkasan (Pembimbing Akademis, IPK, Total SKS Lulus), Lihat IRS (Status IRS, Max SKS, Persetujuan IRS, IP Terakhir), Kalender Akademik, Jadwal Kuliah/Ujian, dan Presensi (`slcm.md:43-61`).
- Kurikulum IK reguler: 32 wajib + 38 pilihan dalam 8 semester; Semester 1 = 6 mata kuliah, 18 SKS — <https://course.csui.dev/> (juga dinyatakan di `README.md:42`).

---

## 1. Persona Snapshot

### Siapa saya

Saya angkatan 2025, baru selesai masa orientasi (MOP/OKK) dan minggu ke-2 kuliah. Saya tinggal antara tiga tempat: **SCELE** (quiz/lab/tugas tiap matkul), **SIAK-NG/SLCM** (IRS, jadwal, nilai resmi), dan grup angkatan di WhatsApp/Discord. HP saya selalu di tangan; laptop hanya dibuka untuk ngoding lab. Orang tua/UKT masih jadi urusan cicilan semesteran. Saya belum pernah IRS-an sendiri — kakak tingkat yang mengajari "sodok" itu apa sambil bercanda tapi serius.

### Timeline semester saya (dan momen-momen yang menentukan)

| Fase | Momen | Yang saya rasakan |
|---|---|---|
| Minggu 1 | Orientasi, dapat jadwal kuliah & mulai pre-class quiz | Bingung semua portal; takut salah klik |
| Minggu 2–7 | Kuliah berjalan: pre-class quiz sebelum kelas, lab DDP, laporan praktikum | Lupa satu quiz = nilai kuis jebol |
| Minggu 8 | UTS | Panik massal; baru sadar bobot UTS/UAS besar |
| Minggu 9–14 | Pasca-UTS, TP/proyek menumpuk, kumpul nilai | Cek "IP saya berapa ya?" tiap hari |
| Akhir semester | Nilai keluar → **bagi IP** | Satu semester penentu jatah SKS berikutnya |
| Libur antar-semester | **Herregistrasi → IRS-an (sodok planning)** | War SKS, minta persetujuan PA, takut salah ambil |
| Semester berikutnya | IRS disetujui, kelas mulai | realised: rencana ≠ jadwal riil |

### Top 8 pain points nyata

| # | Momen | Pain point | Workaround saya sekarang | Severity |
|---|---|---|---|---|
| 1 | Tiap malam sebelum kuliah | **Pre-class quiz SCELE** tenggat sebelum jam kelas, tersebar di 6 matkul — satu terlewat, komponen kuis (sering 10–20% BRP) anjlok | Buka SCELE satu-satu tiap matkul, screenshot deadline ke grup | **Kritis** |
| 2 | Tiap minggu | **Lab + laporan praktikum** DDP/PSD: asistensi, revisi, tenggat berkas berurutan | Kalender Google manual + ingatan + tanya di grup | Tinggi |
| 3 | Musim IRS | **Sodok planning**: "IP saya cukup untuk berapa SKS? Matkul ini bisa disodok nggak? Prasyaratnya sudah C belum? Gasal/Genapnya kapan?" — jawaban tersebar di Panduan Kurikulum, grup angkatan, dan SIAK | Excel kakak tingkat + tanya PA + hitung manual | **Kritis** |
| 4 | Awal semester | **Persetujuan PA & status IRS**: sudah disetujui belum, Max SKS resmi berapa — info ini ada di SLCM "Lihat IRS" (`slcm.md:53-55`), bukan di SCELE | Refresh SLCM berkali-kali, chat PA | Tinggi |
| 5 | Sepanjang semester | **IP anxiety**: "Kalau UAS jelek, IP saya jatuh ke berapa? Tahun depan jatah SKS saya menyusut tidak?" | Kalkulator IPK online acak + spreadsheet teman | Tinggi |
| 6 | Awal semester | **Jadwal kuliah & bentrok**: jam/ruang/dosen dari SLCM Jadwal (`slcm.md:56-57`) tidak pernah sejalan dengan daftar tugas | Screenshot jadwal ke wallpaper HP | Sedang |
| 7 | Sepanjang semester | **Pengumuman SCELE** (perubahan jadwal, kuis ditunda, ruangan pindah) tenggelam di tiap matkul | Scroll pengumuman manual; sering ketinggalan info | Sedang–Tinggi |
| 8 | Awal semester | **Herregistrasi/UKT**: tenggat bayar & status administrasi menentukan boleh IRS atau tidak; SLCM sendiri mengeksklusi data finansial dari integrasi (`slcm.md:167`) | Info dari orang tua + pengumuman BAAK | Sedang (tapi konsekuensinya besar) |

---

## 2. Feature-by-Feature Verdict

Skala trust: 1 = "ini demo mainan", 5 = "saya percaya pakai tiap hari tanpa cek ulang".

| Fitur | Pain point nyata yang dijawab | Works in app? (bukti) | Gap / mismatch | Trust |
|---|---|---|---|---|
| **Dashboard Ringkasan** (`/`) | Cek sekilas "IP saya, tugas dekat, progres" tiap pagi (pain #5, #1) | Ya, sebagai tampilan: metrik IPS/Tugas Aktif/Rata-rata/SKS di `preview-dashboard.ts:179-216`, versi lokal dihitung dari API `preview-dashboard.ts:497-551`; kartu SCELE + grafik mingguan `index.tsx:324-365` | Dashboard menjawab "berapa" bukan "apa yang harus saya lakukan hari ini": tidak ada daftar "quiz sebelum kelas besok jam 08.00" yang menonjol; grafik "Skor per Pekan" demo (`preview-dashboard.ts:241-254`) tidak punya padanan riil untuk mahasiswa baru | 3 |
| **Daftar Tugas Terpadu** (`/assignments`) | Pain #1 & #2: satu tempat untuk semua tenggat SCELE + manual, urut tenggat terdekat | Ya, inti terbaik app: gabung assignment + gradebook SCELE, dedupe ujian per matkul, filter status/matkul (`assignments.tsx:613-751`), badge "Tenggat < 48 jam" (`assignments.tsx:1119-1127`), filter demo Terbuka/Tunggu Nilai/Belum Rilis (`assignments.tsx:81-90`) | (a) Tidak ada **pengingat H-1/push** — notifikasi hanya popover dalam app (`__root.tsx:441-470`, 6 tugas teratas); mahasiswa tidak membuka app untuk diingatkan. (b) Item gradebook tanpa tenggat tampil "Gradebook SCELE" tanpa due date (`assignments.tsx:1190-1195`) — persis jenis item yang paling sering saya lupa. (c) Tidak ada tautan "kerjakan di SCELE" yang jelas untuk item gradebook (`lmsUrl: null`, `assignments.tsx:717`) | 3 |
| **Nilai, Rubrik BRP & Simulasi IPK** (`/gpa`) | Pain #5: "nilai saya berapa, butuh UAS berapa agar IP aman?" | Ya: rubrik per komponen kuis/tugas/kelompok/praktikum/UTS/UAS/partisipasi dalam mode projected/accumulated/manual (`README.md:61`; `CourseRubricInspector.tsx:57-72`), kalkulator target IPK (`gpa.tsx:749-756,1281-1302`), target default 3.75/20 SKS (`gpa.tsx:263-264`) | (a) **Angka tidak pernah berlabel sumber**: tidak ada badge "Resmi SLCM" vs "Estimasi SCELE" (diusulkan di `slcm.md:127`, belum ada di UI — grep `Resmi` di `gpa.tsx` kosong). Saya tidak bisa membedakan IPK resmi SIAK vs tebakan gradebook. (b) Bobot BRP demo sangat rapi (semua 90-an) — tidak mengajarkan apa yang terjadi saat satu komponen jeblok. (c) Mode manual vs projected mudah tertukar tanpa penjelasan dampak ke IPK | 3 |
| **Peta Graf Kurikulum & Perencana Sodok** (`/curriculum`) | Pain #3: sodok planning — fitur paling "Fasilkom" di app | Ya, substansial: DAG 8 semester + kolom pilihan (`README.md:41-42`), deteksi Gasal/Genap dari digit kode (`curriculum.ts:2968-2979`), blokir sodok Sem 6+ (`curriculum.ts:3364-3369,3384-3385`), jatah SKS dari IPS (`curriculum.ts:2927-2936`: ≥3.5→24, ≥3.0→21, ≥2.5→18, ≥2.0→15), strip "Jatah SKS Sem target · Wajib · Sisa" (`curriculum.tsx:1408-1427`), rencana tersimpan per akun (`README.md:48`) | (a) Jatah SKS dihitung dari **IPS estimasi app sendiri**, bukan `batas_sks`/`max_credits_from_program` resmi SLCM (`slcm.md:86`) — saat IRS, angka resmi PA yang menang; app tidak pernah bilang ini estimasi. (b) Prasyarat "min C" di README (`README.md:44`) vs engine yang membedakan passing A–C dan failed D/E (`curriculum.ts:2938-2948`) — aturan "D/E = risiko" tidak tampil sebagai peringatan eksplisit per matkul di strip ringkasan. (c) Tidak ada konteks **kapan IRS dibuka / tenggat persetujuan PA** — sodok direncanakan di ruang hampa kalender | **4** (tertinggi, tapi masih perlu label resmi) |
| **Statistik All-Time** (`/all-time`) | Pain #5 versi retrospektif: tren IPS, distribusi huruf | Ya: tren per semester, distribusi huruf mutu, tabel riwayat (`all-time.tsx:466-534,632-737`), pemisahan "Kelas Materi" (`all-time.tsx:739-819`) | Untuk mahasiswa semester 1 halaman ini nyaris kosong makna (satu semester). Judul "Statistik Kamu Selama di Fasilkom" (`all-time.tsx:227-232`) oversell untuk angkatan baru; lebih berguna bila enam bulan lagi | 2 (untuk semester 1) |
| **Login SSO UI (kredensial)** | Pain #4/#6: gerbang ke semua data | Ada, dual jalur: form password langsung (`login.tsx:315-380`) + redirect CAS (`login.tsx:388-397`) | **Trust breaker #1**: mahasiswa diminta mengetik password SSO UI ke app pihak ketiga. Teks "tidak disimpan" (`login.tsx:376-379`) membantu, tapi kebiasaan sehat yang diajarkan UI adalah login hanya di domain `sso.ui.ac.id` (halaman CAS resmi terverifikasi di atas). Form password di app mahasiswa-rintisan akan ditolak banyak teman saya mentah-mentah | 2 |
| **Koneksi SCELE via token manual** | Pain #1: tarik tugas+gradebook otomatis | Ada tab Token Manual dengan tautan ke `user/managetoken.php` (`SceleActivationCard.tsx:18,464-491`) | Mahasiswa semester 1 minggu ke-2 umumnya belum tahu token Moodle itu apa; placeholder "Token 32 karakter" (`SceleActivationCard.tsx:448`) tidak menjelaskan cara dapat & risiko. Jalur password (`SceleActivationCard.tsx:238-240,413-416`) lebih familiar tapi lebih menakutkan | 2 |
| **Akun demo** (`demo.ilkom/demo123`) | "Coba dulu tanpa akun asli" | Ada dan terisolasi per `owner_id` (`demo_account.py:16-24,659`; `README.md:236-243`) | **Dua demo yang berbeda saling bertabrakan** (lihat §4): preview frontend vs akun backend. Bagi mahasiswa baru ini membingungkan, bukan meyakinkan | 2 |
| **Notifikasi & pencarian global** (`__root.tsx`) | Pain #7: jangan sampai ketinggalan info | Popover pengingat dari tugas aktif (`__root.tsx:441-470,750-887`), pencarian matkul/tugas (`__root.tsx:472-519`) | Bukan push notification; tidak ada feed pengumuman SCELE sama sekali. Lonceng hanya mengulang isi `/assignments` | 2 |
| **PWA / mobile** | Realitas: mahasiswa hidup di HP | Tidak ada bukti PWA: grep `manifest|serviceWorker` di `apps/web` = 0 hasil; tidak ada `display: standalone` | Tanpa installable PWA + push, app kalah dari SCELE mobile & kalender HP di momen just-in-time (pain #1) | 1 |
| **SLCM integration** (`slcm.md`) | Pain #3, #4, #6, #8: satu sumber kebenaran resmi | **Belum diimplementasikan**: `slcm.md` adalah rancangan audit + Tier 1–3 (`slcm.md:111-168`); grep `slcm|SLCM|jadwal kuliah|presensi|herregistrasi|UKT` di `apps/web/src` = 0 hasil. Nav hanya 5 item (`__root.tsx:102-206`) | Ini gap terbesar: semua data resmi (IRS, batas SKS, calendar, jadwal, presensi, PA) sudah dipetakan endpoint-nya di `slcm.md:65-105` tapi belum hadir di app | 1 (absen) |

---

## 3. Missing Pieces — yang Mahasiswa Fasilkom Nyata Harapkan

| Kebutuhan | Status di app | Prioritas | Rasional (momen nyata) |
|---|---|---|---|
| **Countdown tenggat IRS + milestone kalender akademik** (herregistrasi, buka IRS, add/drop, UTS/UAS) | **Missing.** Diusulkan sebagai Tier 1 #3 di `slcm.md:129-130` dari endpoint `academic-calendar/enhanced` (`slcm.md:94`), belum ada route/tabelnya | **P0** | Sodok planning tanpa tanggal = latihan, bukan persiapan. Mahasiswa butuh "IRS dibuka 12 hari lagi — rencana sodokmu sudah 21/24 SKS" |
| **Label sumber nilai: Resmi SLCM vs Estimasi SCELE** | **Missing** (diusulkan `slcm.md:125-127`, belum ada) | **P0** | Tanpa label, IPK app akan dibandingkan ke SIAK dan selisih kecil saja cukup untuk membunuh kepercayaan selamanya |
| **Reminder H-1 quiz/lab + push/PWA** | **Missing.** Hanya badge <48 jam saat app dibuka (`assignments.tsx:221,1123-1124`) dan popover in-app (`__root.tsx:441-470`); tidak ada manifest/service worker | **P0** | Pain #1 terjadi di HP, malam sebelum kelas — bukan di depan laptop |
| **Jadwal kuliah mingguan + jadwal ujian** | **Missing** (endpoint terpetakan `slcm.md:98-99`, Tier 2 `/schedule` di `slcm.md:151-154`, belum dibangun) | **P1** | Mahasiswa semester 1 masih memfotokopi jadwal ke wallpaper; bentrok jadwal adalah ketakutan week-1 |
| **Presensi** | **Missing** (endpoint `slcm.md:100-101`; eksklusi data finansial di `slcm.md:167` tidak berlaku untuk presensi) | **P1** | "Saya sudah berapa kali absen di matkul ini?" adalah pertanyaan mingguan yang sah |
| **Pengumuman SCELE terpusat** | **Missing.** SCELE resmi punya feed "Pengumuman Akademis" (terverifikasi di <https://scele.cs.ui.ac.id/>); app tidak menampilkannya | **P1** | Perubahan ruangan/jadwal kuis diumumkan di sana, bukan selalu sebagai assignment |
| **Kartu PA & status persetujuan IRS** | **Missing** (data ada: `supervisor` di `slcm.md:77`, `Persetujuan IRS` di `slcm.md:54`) | **P1** | IRS-an = setengahnya menunggu PA menyetujui; app yang tidak menyebut PA terasa tidak mengenal prosesnya |
| **Retake / perbaikan nilai planning** | **Sebagian.** Pengumuman resmi SCELE yang terverifikasi sesi ini justru berjudul "KETENTUAN PERBAIKAN NILAI MATA KULIAH MPK BAHASA INGGRIS" — topik ini nyata dan berjalan. App hanya punya toggle "Kelas Materi"/exclude (`all-time.tsx:739-819`), bukan planner retake | **P2** | Untuk semester 1, retake adalah kecemasan minggu ke-9+, bukan hari pertama; penting tapi bukan pembuka |
| **Herregistrasi / UKT** | **Missing, dan memang dieksklusi secara sadar** (`slcm.md:167` Tier 3) | **P2** (sebagai tautan info tenggat saja, bukan data pembayaran) | Saya tidak butuh app kampus-rintisan memegang data UKT; saya butuh tahu "herregistrasi tutup tanggal berapa" di satu kalender yang sama |
| **Kalender akademik Gasal/Genap per term** | **Missing** (endpoint `slcm.md:93-95`) | **P1** (menyatu dengan countdown IRS di atas) | "Semester ini Gasal sampai kapan, kapan UAS" adalah konteks untuk semua halaman lain |

---

## 4. First-5-Minutes Narrative

*Saya buka SceleFlow dari tautan grup angkatan, Selasa malam minggu ke-2, di HP lalu laptop kos.*

**00:00 — Landing di `/` tanpa login.** Saya langsung melihat dashboard demo yang penuh angka: IPS, "Skor per Pekan", donut kualitas. Senang sebentar — lalu sadar tulisan kecil "Mode Demo · Semester 1" (`index.tsx:155-164`). Angka-angkanya bukan punya saya. Grafik mingguan demo (`preview-dashboard.ts:241-254`) terasa seperti contoh portofolio, bukan alat saya.

**00:45 — Toggle "Demo / Akun Saya".** Ada dua mode data (`index.tsx:181-183`). Saya tidak paham bedanya dengan "akun demo" yang disebut di README. Di `/login` tombolnya berbunyi "Masuk Akun Demo (Ilkom Sem 1 · IP 3.73)" (`login.tsx:411`) lengkap dengan kredensial tercetak (`login.tsx:413-417`). *Bounce pertama:* IP 3.73 itu terlalu sempurna untuk mahasiswa minggu ke-9 yang baru selesai UTS — dan saya menemukan dua versi demo yang tidak sama: preview frontend berisi MPKT & Bahasa Inggris Akademik dengan Kalkulus `CSGE601011` (`demo-semester1.ts:59-204`), sedangkan akun backend berisi MPK Agama & Bahasa Inggris dengan Kalkulus `CSGE601012` dan total 18 SKS ber-IP 3.73 (`demo_account.py:26-507`, `README.md:243`). Kode matkul yang sama, dua cerita berbeda. Kepercayaan saya turun di menit pertama.

**01:30 — Login.** Saya ditawari mengetik password SSO UI langsung di halaman ini (`login.tsx:321-349`) atau jalur CAS (`login.tsx:388-393`). Sebagai mahasiswa baru yang baru saja diajari "jangan kasih password SSO ke mana pun", saya memilih CAS — atau kabur ke demo. Kalimat "Password dipakai sekali … lalu tidak disimpan" (`login.tsx:376-379`) ada, tapi tidak ada penjelasan siapa yang menjalankan server ini dan datanya disimpan di mana (SQLite lokal per `README.md:142-143` — untuk app yang saya akses, "lokal" siapa?). *Bounce kedua (terbesar).*

**02:15 — "Aktifkan Sinkronisasi SCELE".** Dashboard menyuruh saya konfirmasi password lagi atau menempel "token 32 karakter" (`SceleActivationCard.tsx:448`). Saya tidak tahu token Moodle itu diambil dari mana selain tautan kecil (`SceleActivationCard.tsx:472-480`). Mahasiswa minggu ke-2 tidak punya mental model ini. Yang saya punya: SCELE yang sudah login di browser HP saya.

**03:00 — `/assignments`.** Ini bagian yang akhirnya terasa seperti untuk saya: Lab 6 DDP dalam 22 jam berlabel "Tenggat < 48 jam" (`demo-semester1.ts:214-229`), TP 2 "Sudah dikumpulkan · Belum dinilai", Kuis 2 Matdis "Tanggal kuis belum diumumkan" (`demo-semester1.ts:316-331`). Status tiga lapis ini (terbuka / tunggu nilai / belum rilis — `assignments.tsx:81-90`) persis realitas SCELE saya. Tapi begitu sadar ini data demo yang tanggalnya digeser mengikuti jam sekarang, saya bertanya: untuk data asli, siapa yang mengingatkan saya besok jam 07.00 bahwa quiz Matdis tutup sebelum kelas jam 08.00? Jawabannya: tidak ada push. *Kepercayaan naik, retensi diragukan.*

**04:00 — `/gpa`.** Saya buka rubrik DDP 1: Praktikum 15%, Kuis 10%, TP 15%, UTS 25%, UAS 30%, Keaktifan 5% (`demo_account.py:34-108`) — masuk akal dan mirip BRP yang dosen sebut di kelas. Tapi semua sub-nilai 84–94. Tidak ada satu pun contoh "Kuis 2 saya 40, apa yang terjadi pada IP saya?" Padahal justru itu pertanyaan panik saya yang asli (pain #5). Target IPK bawaan 3.75 dengan rencana 20 SKS (`gpa.tsx:263-264`) terasa seperti angka ambisius orang lain, bukan alat saya.

**04:45 — `/curriculum` (sodok sim).** Bagian yang membuat saya bertahan: strip "Jatah SKS Sem 2 · Wajib … Sisa … SKS" (`curriculum.tsx:1408-1427`) langsung menjawab pertanyaan grup angkatan saya. Toggle "Bisa Disodok" (`curriculum.tsx:62-71`) dan garis prasyarat lunak putus-putus adalah cara berpikir kakak tingkat saya, divisualkan. Tapi tidak ada satu kata pun tentang kapan IRS dibuka, apakah PA saya sudah menyetujui, atau apakah 24 SKS itu jatah resmi saya di SIAK (app menghitungnya sendiri dari IPS estimasi — `curriculum.ts:2927-2936`). Rencana yang tidak terikat tanggal dan persetujuan terasa seperti game planning, bukan persiapan IRS sungguhan. *Dan sejak momen ini saya tahu: app ini akan saya pakai lagi hanya di musim IRS — itu pun jika angkanya cocok dengan SIAK.*

---

## 5. Rekomendasi Top 10 (impact mahasiswa × effort)

| # | Rekomendasi | Momen nyata | Impact × Effort |
|---|---|---|---|
| 1 | **Label sumber di setiap angka nilai: "Resmi SLCM" vs "Estimasi SCELE"** + kolom `grade_source` (sudah dirancang `slcm.md:125-127,134`) | Momen bagi-IP: membandingkan IPK app vs SIAK (pain #5) | Impact sangat tinggi × effort sedang — prasyarat kepercayaan semua halaman nilai |
| 2 | **Countdown kalender akademik di dashboard** (herregistrasi, buka/tutup IRS, add-drop, UTS/UAS) dari endpoint yang sudah dipetakan (`slcm.md:94,129-130`) | Musim IRS & awal semester (pain #3, #8) | Impact sangat tinggi × effort sedang — mengubah sodok sim dari latihan menjadi persiapan |
| 3 | **Satu demo, satu kebenaran.** Samakan dataset preview frontend (`demo-semester1.ts`) dengan akun backend (`demo_account.py`) — kode, SKS, komposisi matkul; tampilkan label "Data contoh — bukan nilai Anda" persisten | Menit pertama (trust) | Impact tinggi × effort rendah — perbaikan termurah dengan dampak kepercayaan terbesar |
| 4 | **Jadikan CAS sebagai jalur utama; sembunyikan form password** di balik peringatan eksplisit + jelaskan siapa operator & di mana data disimpan | Login pertama (pain #4) | Impact tinggi × effort rendah — menghilangkan bounce terbesar |
| 5 | **PWA installable + push reminder H-1 untuk item berkategori Kuis/Lab** (badge <48 jam sudah ada di `assignments.tsx:221` — tinggal jadikan notifikasi) | Malam sebelum pre-class quiz (pain #1) | Impact sangat tinggi × effort sedang — pain #1 adalah pain paling sering dalam hidup mahasiswa |
| 6 | **Ringkasan "Hari Ini / Besok" di dashboard**: quiz sebelum kelas, lab besok, tenggat 48 jam — menggantikan sebagian grafik "Skor per Pekan" demo | Tiap pagi (pain #1, #2) | Impact tinggi × effort rendah–sedang |
| 7 | **Tampilkan jatah SKS resmi SLCM berdampingan dengan estimasi app**, dan tandai selisihnya ("SIAK: 21 SKS · estimasi app: 24 SKS") | IRS-an sodok (pain #3) | Impact tinggi × effort sedang (`slcm.md:86,113-118` sudah memetakan caranya) |
| 8 | **Route `/schedule`**: jadwal kuliah minggu ini + jadwal ujian + presensi ringkas per matkul (Tier 2 `slcm.md:151-154`) | Week-1 & tiap Senin (pain #6) | Impact sedang–tinggi × effort sedang |
| 9 | **Feed pengumuman SCELE** di dashboard (perubahan jadwal/ruang) | Sepanjang semester (pain #7) | Impact sedang × effort rendah–sedang (SCELE sudah punya feed resmi) |
| 10 | **Kartu PA + status persetujuan IRS** di profil & halaman kurikulum (`slcm.md:54,77,155-157`) | Musim IRS (pain #4) | Impact sedang × effort rendah setelah impor SLCM ada |

*(Dua hal sengaja tidak masuk top-10: retake planner dan info UKT — keduanya nyata tapi bukan kebutuhan semester 1 minggu ke-2, dan UKT memang dieksklusi sadar di `slcm.md:167`. Cukup tautan tenggat di kalender poin #2.)*

---

### Vonis singkat sebagai mahasiswa

SceleFlow paling kuat tepat di tempat mahasiswa Fasilkom paling membutuhkan pikiran — **sodok planning** (`/curriculum`) dan **daftar tugas tiga status** (`/assignments`). Tapi ia belum terasa seperti bagian dari hidup saya di UI: tidak ada tanggal IRS, tidak ada label resmi-vs-estimasi, tidak ada pengingat yang mengejar saya ke HP, dan jalur login-nya meminta kepercayaan yang belum layak saya berikan di minggu ke-2. Beri saya kalender resmi + label sumber + satu demo yang konsisten, dan saya akan membuka app ini setiap musim IRS tanpa disuruh.
