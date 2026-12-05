import type { Course } from "./schemas.js";

export type FasilkomProgramKey = "ilkom" | "si";

export type CurriculumCategory =
  | "wajib_ui"
  | "wajib_fasilkom"
  | "wajib_prodi"
  | "pilihan";

export type CurriculumCourseStatus =
  | "completed"
  | "taking"
  | "sodok_now"
  | "sodok_next"
  | "available"
  | "locked";

export interface CurriculumCourse {
  id: string;
  code: string;
  shortName: string;
  name: string;
  aliases: string[];
  credits: number;
  recommendedSemester: number;
  category: CurriculumCategory;
  prerequisites: string[];
  minCredits?: number;
  description: string;
}

export interface CurriculumProgramCatalog {
  key: FasilkomProgramKey;
  name: string;
  shortName: string;
  targetCredits: number;
  courses: CurriculumCourse[];
}

export interface EvaluatedCurriculumCourse {
  course: CurriculumCourse;
  status: CurriculumCourseStatus;
  matchedAccountCourse: Course | null;
  isManuallyCompleted: boolean;
  isPlannedSodok: boolean;
  metPrereqIds: string[];
  takingPrereqIds: string[];
  missingPrereqIds: string[];
  missingMinCredits: number;
  unlocksIds: string[];
}

export interface CurriculumEvaluationSummary {
  programKey: FasilkomProgramKey;
  currentSemester: number;
  targetCredits: number;
  completedCredits: number;
  takingCredits: number;
  plannedSodokCredits: number;
  totalActiveOrCompletedCredits: number;
  remainingCredits: number;
  completedCount: number;
  takingCount: number;
  sodokNowCount: number;
  sodokNextCount: number;
  availableCount: number;
  lockedCount: number;
  plannedSodokCount: number;
  unlockedNextSemesterCount: number;
}

export interface CurriculumEvaluationResult {
  program: CurriculumProgramCatalog;
  currentSemester: number;
  items: EvaluatedCurriculumCourse[];
  byId: Record<string, EvaluatedCurriculumCourse>;
  bySemester: Record<number, EvaluatedCurriculumCourse[]>;
  unlockedByPlanIds: string[];
  summary: CurriculumEvaluationSummary;
}

export interface EvaluateCurriculumOptions {
  catalog: CurriculumProgramCatalog;
  accountCourses: ReadonlyArray<Course>;
  currentSemester?: number;
  manualCompletedIds?: ReadonlySet<string> | ReadonlyArray<string>;
  plannedSodokIds?: ReadonlySet<string> | ReadonlyArray<string>;
}

export interface CurriculumDependencyGraph {
  directPrereqs: string[];
  allPrereqs: string[];
  directUnlocks: string[];
  allUnlocks: string[];
}

export const FASILKOM_CURRICULUM: Record<
  FasilkomProgramKey,
  CurriculumProgramCatalog
> = {
  ilkom: {
    key: "ilkom",
    name: "S1 Ilmu Komputer",
    shortName: "Ilmu Komputer",
    targetCredits: 144,
    courses: [
      // Semester 1
      {
        id: "ddp1",
        code: "CSGE601020",
        shortName: "DDP 1",
        name: "Dasar-Dasar Pemrograman 1",
        aliases: ["Dasar-Dasar Pemrograman 1", "DDP 1", "DDP1"],
        credits: 4,
        recommendedSemester: 1,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Pengenalan pemrograman terstruktur, tipe data, kontrol alur, fungsi, rekursi, dan struktur data dasar menggunakan Python.",
      },
      {
        id: "matdis1",
        code: "CSGE601010",
        shortName: "Matdis 1",
        name: "Matematika Diskret 1",
        aliases: [
          "Matematika Diskret 1",
          "Matematika Diskrit 1",
          "Matdis 1",
          "Matdis1",
        ],
        credits: 3,
        recommendedSemester: 1,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Logika proposisional dan predikat, teknik pembuktian, himpunan, fungsi, induksi matematika, dan kombinatorika dasar.",
      },
      {
        id: "kalkulus1",
        code: "CSGE601012",
        shortName: "Kalkulus 1",
        name: "Kalkulus 1",
        aliases: ["Kalkulus 1", "CSGE601011"],
        credits: 3,
        recommendedSemester: 1,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Bilangan riil, limit, kekontinuan, turunan, aplikasi diferensial, integral tentu, dan teknik integrasi dasar.",
      },
      {
        id: "psd",
        code: "CSGE601030",
        shortName: "PSD",
        name: "Pengantar Sistem Dijital",
        aliases: [
          "Pengantar Sistem Dijital",
          "Pengantar Sistem Digital",
          "PSD",
          "PSDI",
          "CSCM601150",
        ],
        credits: 4,
        recommendedSemester: 1,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Sistem bilangan biner, aljabar Boolean, gerbang logika, rangkaian kombinasional, sekuensial, dan dasar arsitektur prosesor.",
      },
      {
        id: "mpkt",
        code: "UIGE600001",
        shortName: "MPKT",
        name: "MPKT",
        aliases: [
          "MPKT",
          "Pengembangan Karakter & Etika",
          "MPK Terintegrasi",
        ],
        credits: 5,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Terintegrasi UI yang melatih berpikir kritis, kolaborasi lintas disiplin, dan etika.",
      },
      {
        id: "bing",
        code: "UIGE600003",
        shortName: "B. Inggris",
        name: "Bahasa Inggris",
        aliases: [
          "Bahasa Inggris",
          "Bahasa Inggris Akademik",
          "B. Inggris",
          "UIGE600002",
        ],
        credits: 2,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Keterampilan membaca literatur akademik, menulis ringkasan ilmiah, serta presentasi dalam bahasa Inggris.",
      },

      // Semester 2
      {
        id: "ddp2",
        code: "CSGE601021",
        shortName: "DDP 2",
        name: "Dasar-Dasar Pemrograman 2",
        aliases: ["Dasar-Dasar Pemrograman 2", "DDP 2", "DDP2"],
        credits: 4,
        recommendedSemester: 2,
        category: "wajib_fasilkom",
        prerequisites: ["ddp1"],
        description:
          "Pemrograman berorientasi objek (OOP) menggunakan Java, antarmuka GUI, exception handling, dan pengujian unit.",
      },
      {
        id: "matdis2",
        code: "CSGE601013",
        shortName: "Matdis 2",
        name: "Matematika Diskret 2",
        aliases: [
          "Matematika Diskret 2",
          "Matematika Diskrit 2",
          "Matdis 2",
          "Matdis2",
        ],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_fasilkom",
        prerequisites: ["matdis1"],
        description:
          "Relasi rekurensi, teori graf, pohon, jaringan aliran, serta aljabar abstrak dan teori bilangan dasar untuk komputasi.",
      },
      {
        id: "kalkulus2",
        code: "CSCM601212",
        shortName: "Kalkulus 2",
        name: "Kalkulus 2",
        aliases: ["Kalkulus 2"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_prodi",
        prerequisites: ["kalkulus1"],
        description:
          "Deret tak hingga, deret Taylor, kalkulus multivariabel, turunan parsial, serta integral lipat.",
      },
      {
        id: "pok",
        code: "CSGE602040",
        shortName: "POK",
        name: "Pengantar Organisasi Komputer",
        aliases: ["Pengantar Organisasi Komputer", "POK"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_fasilkom",
        prerequisites: ["psd"],
        description:
          "Bahasa assembly, set instruksi, datapath dan pipelining CPU, hierarki memori cache, serta antarmuka I/O.",
      },
      {
        id: "aljabar",
        code: "CSCM601213",
        shortName: "Alin",
        name: "Aljabar Linier",
        aliases: ["Aljabar Linier", "Aljabar Linear", "Alin"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Sistem persamaan linier, matriks, determinan, ruang vektor, transformasi linier, nilai eigen, dan dekomposisi matriks.",
      },
      {
        id: "agama",
        code: "UIGE600010",
        shortName: "Agama",
        name: "MPK Agama",
        aliases: ["MPK Agama", "Agama", "Pendidikan Agama"],
        credits: 2,
        recommendedSemester: 2,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Agama UI untuk membangun integritas moral, spiritualitas, dan toleransi.",
      },

      // Semester 3
      {
        id: "sda",
        code: "CSGE602022",
        shortName: "SDA",
        name: "Struktur Data & Algoritma",
        aliases: [
          "Struktur Data & Algoritma",
          "Struktur Data dan Algoritma",
          "SDA",
        ],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Analisis kompleksitas, linked list, stack, queue, tree, heap, hashing, graf, dan algoritma pencarian serta pengurutan.",
      },
      {
        id: "pbp",
        code: "CSGE602023",
        shortName: "PBP",
        name: "Pemrograman Berbasis Platform",
        aliases: ["Pemrograman Berbasis Platform", "PBP"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Pengembangan aplikasi web dan mobile modern berbasis framework, arsitektur MVC/REST, autentikasi, dan deployment.",
      },
      {
        id: "so",
        code: "CSGE602055",
        shortName: "SO",
        name: "Sistem Operasi",
        aliases: ["Sistem Operasi", "SO"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["pok"],
        description:
          "Manajemen proses dan thread, penjadwalan CPU, sinkronisasi konkurensi, deadlock, memori virtual, dan sistem berkas.",
      },
      {
        id: "statprob",
        code: "CSCM602210",
        shortName: "Statprob",
        name: "Statistika & Probabilitas",
        aliases: [
          "Statistika & Probabilitas",
          "Statistika dan Probabilitas",
          "Statprob",
        ],
        credits: 3,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["kalkulus1"],
        description:
          "Teori peluang, peubah acak diskret dan kontinu, distribusi sampling, estimasi parameter, serta uji hipotesis.",
      },
      {
        id: "basdat",
        code: "CSGE602070",
        shortName: "Basdat",
        name: "Basis Data",
        aliases: ["Basis Data", "Basdat"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Pemodelan ER, skema relasional, normalisasi, query SQL lanjut, indexing, transaksi, dan pengendalian konkurensi.",
      },

      // Semester 4
      {
        id: "adpro",
        code: "CSCM602023",
        shortName: "Adpro",
        name: "Pemrograman Lanjut",
        aliases: ["Pemrograman Lanjut", "Advanced Programming", "Adpro"],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["sda", "pbp"],
        description:
          "Design patterns, clean architecture, test-driven development, pemrograman asinkron, dan praktik DevOps modern.",
      },
      {
        id: "tba",
        code: "CSCM602212",
        shortName: "TBA",
        name: "Teori Bahasa & Automata",
        aliases: [
          "Teori Bahasa & Automata",
          "Teori Bahasa dan Automata",
          "TBA",
        ],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["matdis1", "matdis2"],
        description:
          "Finite automata, bahasa reguler, grammar bebas konteks, pushdown automata, mesin Turing, dan batas komputabilitas.",
      },
      {
        id: "sister",
        code: "CSGE602024",
        shortName: "Sister",
        name: "Sistem Interaksi",
        aliases: ["Sistem Interaksi", "Sister"],
        credits: 3,
        recommendedSemester: 4,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Prinsip interaksi manusia-komputer, riset pengguna, prototyping antarmuka, heuristik usability, dan evaluasi desain.",
      },
      {
        id: "kppl",
        code: "CSCM602050",
        shortName: "KPPL",
        name: "Pengantar Keamanan Perangkat Lunak",
        aliases: [
          "Pengantar Keamanan Perangkat Lunak",
          "Keamanan Perangkat Lunak",
          "KPPL",
        ],
        credits: 3,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["pbp"],
        description:
          "Kerentanan web dan sistem, OWASP Top 10, secure coding, autentikasi aman, serta analisis ancaman aplikasi.",
      },
      {
        id: "rpl",
        code: "CSCM602025",
        shortName: "RPL",
        name: "Rekayasa Perangkat Lunak",
        aliases: ["Rekayasa Perangkat Lunak", "RPL"],
        credits: 3,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["pbp"],
        description:
          "Siklus hidup perangkat lunak, elisitasi kebutuhan, arsitektur sistem, pengujian perangkat lunak, dan metodologi Agile.",
      },

      // Semester 5
      {
        id: "kasdad",
        code: "CSGE603021",
        shortName: "KASDAD",
        name: "Kecerdasan Artifisial & Sains Data Dasar",
        aliases: [
          "KASDAD",
          "Kecerdasan Artifisial & Sains Data Dasar",
          "Kecerdasan Artifisial dan Sains Data Dasar",
        ],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_fasilkom",
        prerequisites: ["sda", "statprob", "aljabar"],
        description:
          "Pencarian heuristik, representasi pengetahuan, regresi, klasifikasi, clustering, dan alur kerja sains data.",
      },
      {
        id: "daa",
        code: "CSCM603220",
        shortName: "DAA",
        name: "Desain & Analisis Algoritma",
        aliases: [
          "Desain & Analisis Algoritma",
          "Desain dan Analisis Algoritma",
          "DAA",
        ],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["sda", "matdis2"],
        description:
          "Divide and conquer, greedy, dynamic programming, algoritma graf lanjut, amortized analysis, dan NP-completeness.",
      },
      {
        id: "jarkom",
        code: "CSCM603152",
        shortName: "Jarkom",
        name: "Jaringan Komputer",
        aliases: ["Jaringan Komputer", "Jarkom"],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["so"],
        description:
          "Arsitektur protokol TCP/IP, HTTP, DNS, routing, pengendalian kongesti, pemrograman soket, dan keamanan jaringan.",
      },
      {
        id: "anum",
        code: "CSCM603215",
        shortName: "Anum",
        name: "Analisis Numerik",
        aliases: ["Analisis Numerik", "Anum"],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["kalkulus2", "aljabar"],
        description:
          "Galat numerik, pencarian akar persamaan, interpolasi, diferensiasi dan integrasi numerik, serta solusi sistem linier.",
      },

      // Semester 6
      {
        id: "ppl",
        code: "CSCM603228",
        shortName: "PPL",
        name: "Proyek Perangkat Lunak",
        aliases: ["Proyek Perangkat Lunak", "PPL"],
        credits: 6,
        recommendedSemester: 6,
        category: "wajib_prodi",
        prerequisites: ["rpl", "adpro"],
        minCredits: 84,
        description:
          "Proyek kolaboratif tim skala produksi dengan klien nyata menggunakan Scrum, CI/CD, code review, dan QA otomatis.",
      },
      {
        id: "mppi",
        code: "CSGE603130",
        shortName: "MPPI",
        name: "Metodologi Penelitian & Penulisan Ilmiah",
        aliases: [
          "Metodologi Penelitian & Penulisan Ilmiah",
          "Metodologi Penelitian dan Penulisan Ilmiah",
          "MPPI",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "wajib_fasilkom",
        prerequisites: [],
        minCredits: 80,
        description:
          "Perumusan masalah riset ilmu komputer, studi literatur sistematis, desain eksperimen, dan penyusunan proposal tugas akhir.",
      },
      {
        id: "kripto",
        code: "CSCE604133",
        shortName: "Kripto",
        name: "Kriptografi & Keamanan Informasi",
        aliases: [
          "Kriptografi & Keamanan Informasi",
          "Kriptografi dan Keamanan Informasi",
          "Kripto",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["matdis1"],
        description:
          "Kriptografi simetris, kunci publik, fungsi hash, tanda tangan digital, protokol pertukaran kunci, dan keamanan data.",
      },
      {
        id: "compprog",
        code: "CSCE604120",
        shortName: "CompProg",
        name: "Pemrograman Kompetitif",
        aliases: [
          "Pemrograman Kompetitif",
          "Competitive Programming",
          "CompProg",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["ddp1"],
        description:
          "Pemecahan masalah algoritmik kompetitif tingkat lanjut mencakup teori bilangan, segment tree, graf, dan optimasi DP.",
      },

      // Semester 7
      {
        id: "kp",
        code: "CSGE604091",
        shortName: "KP",
        name: "Kerja Praktik",
        aliases: ["Kerja Praktik", "KP"],
        credits: 6,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        minCredits: 90,
        description:
          "Magang atau praktik kerja profesional di industri teknologi informasi untuk menerapkan kompetensi rekayasa dan analisis.",
      },
      {
        id: "komas",
        code: "CSGE604092",
        shortName: "Komas",
        name: "Komputer & Masyarakat",
        aliases: [
          "Komputer & Masyarakat",
          "Komputer dan Masyarakat",
          "Komas",
        ],
        credits: 3,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Dampak sosial, hukum, privasi, kekayaan intelektual, dan etika profesi teknologi informasi di tengah masyarakat.",
      },
      {
        id: "ml",
        code: "CSCE604230",
        shortName: "ML",
        name: "Machine Learning",
        aliases: ["Machine Learning", "Pembelajaran Mesin", "ML"],
        credits: 3,
        recommendedSemester: 7,
        category: "pilihan",
        prerequisites: ["kasdad"],
        description:
          "Pembelajaran terawasi dan tak terawasi, neural networks, regularisasi, evaluasi model, serta implementasi modern.",
      },

      // Semester 8
      {
        id: "ta",
        code: "CSCM604999",
        shortName: "Tugas Akhir",
        name: "Tugas Akhir",
        aliases: ["Tugas Akhir", "Skripsi", "TA"],
        credits: 6,
        recommendedSemester: 8,
        category: "wajib_prodi",
        prerequisites: ["mppi"],
        minCredits: 114,
        description:
          "Penelitian mandiri atau pengembangan sistem inovatif di bawah bimbingan dosen sebagai syarat kelulusan sarjana.",
      },
    ],
  },

  si: {
    key: "si",
    name: "S1 Sistem Informasi",
    shortName: "Sistem Informasi",
    targetCredits: 144,
    courses: [
      // Semester 1
      {
        id: "ddp1",
        code: "CSGE601020",
        shortName: "DDP 1",
        name: "Dasar-Dasar Pemrograman 1",
        aliases: ["Dasar-Dasar Pemrograman 1", "DDP 1", "DDP1"],
        credits: 4,
        recommendedSemester: 1,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Pengenalan pemrograman terstruktur, tipe data, kontrol alur, fungsi, rekursi, dan struktur data dasar menggunakan Python.",
      },
      {
        id: "matdis1",
        code: "CSGE601010",
        shortName: "Matdis 1",
        name: "Matematika Diskret 1",
        aliases: [
          "Matematika Diskret 1",
          "Matematika Diskrit 1",
          "Matdis 1",
          "Matdis1",
        ],
        credits: 3,
        recommendedSemester: 1,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Logika proposisional dan predikat, teknik pembuktian, himpunan, fungsi, induksi matematika, dan kombinatorika dasar.",
      },
      {
        id: "psd",
        code: "CSGE601030",
        shortName: "PSD",
        name: "Pengantar Sistem Dijital",
        aliases: [
          "Pengantar Sistem Dijital",
          "Pengantar Sistem Digital",
          "PSD",
          "PSDI",
          "CSCM601150",
        ],
        credits: 4,
        recommendedSemester: 1,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Sistem bilangan biner, aljabar Boolean, gerbang logika, rangkaian kombinasional, sekuensial, dan dasar arsitektur komputer.",
      },
      {
        id: "mpkt",
        code: "UIGE600001",
        shortName: "MPKT",
        name: "MPKT",
        aliases: [
          "MPKT",
          "Pengembangan Karakter & Etika",
          "MPK Terintegrasi",
        ],
        credits: 5,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Terintegrasi UI yang melatih berpikir kritis, kolaborasi lintas disiplin, dan etika.",
      },
      {
        id: "bing",
        code: "UIGE600003",
        shortName: "B. Inggris",
        name: "Bahasa Inggris",
        aliases: [
          "Bahasa Inggris",
          "Bahasa Inggris Akademik",
          "B. Inggris",
          "UIGE600002",
        ],
        credits: 2,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Keterampilan membaca literatur akademik, menulis ringkasan ilmiah, serta presentasi dalam bahasa Inggris.",
      },
      {
        id: "psi",
        code: "CSIM601101",
        shortName: "PSI",
        name: "Prinsip-Prinsip Sistem Informasi",
        aliases: [
          "Prinsip-Prinsip Sistem Informasi",
          "Prinsip Sistem Informasi",
          "PSI",
        ],
        credits: 3,
        recommendedSemester: 1,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Konsep dasar sistem informasi dalam organisasi, proses bisnis, transformasi digital, dan peran strategis TI.",
      },

      // Semester 2
      {
        id: "ddp2",
        code: "CSGE601021",
        shortName: "DDP 2",
        name: "Dasar-Dasar Pemrograman 2",
        aliases: ["Dasar-Dasar Pemrograman 2", "DDP 2", "DDP2"],
        credits: 4,
        recommendedSemester: 2,
        category: "wajib_fasilkom",
        prerequisites: ["ddp1"],
        description:
          "Pemrograman berorientasi objek (OOP) menggunakan Java, antarmuka GUI, exception handling, dan pengujian unit.",
      },
      {
        id: "kalkulus1",
        code: "CSGE601012",
        shortName: "Kalkulus 1",
        name: "Kalkulus 1",
        aliases: ["Kalkulus 1", "CSGE601011"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Bilangan riil, limit, kekontinuan, turunan, aplikasi diferensial, dan integral dasar untuk pemodelan kuantitatif.",
      },
      {
        id: "manbis",
        code: "CSIM601202",
        shortName: "Manbis",
        name: "Manajemen & Bisnis",
        aliases: ["Manajemen & Bisnis", "Manajemen dan Bisnis", "Manbis"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Fungsi manajemen modern, strategi organisasi, operasional, pemasaran digital, dan dasar keuangan bisnis.",
      },
      {
        id: "agama",
        code: "UIGE600010",
        shortName: "Agama",
        name: "MPK Agama",
        aliases: ["MPK Agama", "Agama", "Pendidikan Agama"],
        credits: 2,
        recommendedSemester: 2,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Agama UI untuk membangun integritas moral, spiritualitas, dan toleransi.",
      },

      // Semester 3
      {
        id: "sda",
        code: "CSGE602022",
        shortName: "SDA",
        name: "Struktur Data & Algoritma",
        aliases: [
          "Struktur Data & Algoritma",
          "Struktur Data dan Algoritma",
          "SDA",
        ],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Analisis kompleksitas, struktur data linier, pohon, graf, hashing, dan algoritma pencarian serta pengurutan.",
      },
      {
        id: "pbp",
        code: "CSGE602023",
        shortName: "PBP",
        name: "Pemrograman Berbasis Platform",
        aliases: ["Pemrograman Berbasis Platform", "PBP"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Pengembangan aplikasi web dan mobile modern berbasis framework, arsitektur MVC/REST, autentikasi, dan deployment.",
      },
      {
        id: "basdat",
        code: "CSGE602070",
        shortName: "Basdat",
        name: "Basis Data",
        aliases: ["Basis Data", "Basdat"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Pemodelan ER, skema relasional, normalisasi, query SQL lanjut, indexing, transaksi, dan pengendalian konkurensi.",
      },
      {
        id: "statprob",
        code: "CSCM602210",
        shortName: "Statprob",
        name: "Statistika & Probabilitas",
        aliases: [
          "Statistika & Probabilitas",
          "Statistika dan Probabilitas",
          "Statprob",
        ],
        credits: 3,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["kalkulus1"],
        description:
          "Teori peluang, peubah acak diskret dan kontinu, distribusi sampling, estimasi parameter, serta uji hipotesis.",
      },
      {
        id: "apsi",
        code: "CSIM602203",
        shortName: "APSI",
        name: "Analisis & Perancangan Sistem Informasi",
        aliases: [
          "Analisis & Perancangan Sistem Informasi",
          "Analisis dan Perancangan Sistem Informasi",
          "APSI",
        ],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_prodi",
        prerequisites: ["psi"],
        description:
          "Elisitasi kebutuhan, pemodelan UML, use case, sequence diagram, serta perancangan arsitektur sistem informasi.",
      },

      // Semester 4
      {
        id: "so",
        code: "CSGE602055",
        shortName: "SO",
        name: "Sistem Operasi",
        aliases: ["Sistem Operasi", "SO"],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_fasilkom",
        prerequisites: ["psd"],
        description:
          "Manajemen proses dan thread, penjadwalan CPU, sinkronisasi konkurensi, manajemen memori, dan sistem berkas.",
      },
      {
        id: "sister",
        code: "CSGE602024",
        shortName: "Sister",
        name: "Sistem Interaksi",
        aliases: ["Sistem Interaksi", "Sister"],
        credits: 3,
        recommendedSemester: 4,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Prinsip interaksi manusia-komputer, riset pengguna, prototyping antarmuka, heuristik usability, dan evaluasi desain.",
      },
      {
        id: "apb",
        code: "CSIM602204",
        shortName: "APB",
        name: "Analisis Proses Bisnis",
        aliases: ["Analisis Proses Bisnis", "APB"],
        credits: 3,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["manbis"],
        description:
          "Pemodelan proses bisnis dengan BPMN, analisis kinerja proses, eliminasi bottleneck, dan otomasi alur kerja.",
      },
      {
        id: "manpro",
        code: "CSIM602205",
        shortName: "Manpro",
        name: "Manajemen Proyek TI",
        aliases: ["Manajemen Proyek TI", "Manpro"],
        credits: 3,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["apsi"],
        description:
          "Perencanaan cakupan, estimasi biaya dan jadwal, manajemen risiko proyek TI, serta praktik Agile dan PMBOK.",
      },

      // Semester 5
      {
        id: "jarkom",
        code: "CSCM603152",
        shortName: "Jarkom",
        name: "Jaringan Komputer",
        aliases: ["Jaringan Komputer", "Jarkom"],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["so"],
        description:
          "Arsitektur protokol TCP/IP, HTTP, DNS, routing, pengendalian kongesti, dan dasar infrastruktur jaringan perusahaan.",
      },
      {
        id: "es",
        code: "CSIM603206",
        shortName: "SE",
        name: "Sistem Enterprise",
        aliases: ["Sistem Enterprise", "Enterprise Systems", "SE"],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["apb", "basdat"],
        description:
          "Arsitektur ERP, integrasi data lintas fungsi organisasi, manajemen rantai pasok, serta implementasi sistem enterprise.",
      },
      {
        id: "tk_si",
        code: "CSIM603207",
        shortName: "TKTI",
        name: "Tata Kelola TI",
        aliases: ["Tata Kelola TI", "IT Governance", "TKTI"],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["manpro"],
        description:
          "Kerangka kerja COBIT, ITIL, keselarasan strategi bisnis-TI, audit sistem informasi, dan manajemen layanan TI.",
      },
      {
        id: "kasdad",
        code: "CSGE603021",
        shortName: "KASDAD",
        name: "Kecerdasan Artifisial & Sains Data Dasar",
        aliases: [
          "KASDAD",
          "Kecerdasan Artifisial & Sains Data Dasar",
          "Kecerdasan Artifisial dan Sains Data Dasar",
        ],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_fasilkom",
        prerequisites: ["sda", "statprob"],
        description:
          "Pencarian heuristik, representasi pengetahuan, regresi, klasifikasi, clustering, dan alur kerja sains data.",
      },

      // Semester 6
      {
        id: "propensi",
        code: "CSIM603208",
        shortName: "Propensi",
        name: "Proyek Pengembangan Sistem Informasi",
        aliases: [
          "Proyek Pengembangan Sistem Informasi",
          "Propensi",
        ],
        credits: 6,
        recommendedSemester: 6,
        category: "wajib_prodi",
        prerequisites: ["pbp", "apsi", "manpro"],
        minCredits: 84,
        description:
          "Proyek pengembangan sistem informasi menyeluruh bersama mitra industri dari fase analisis hingga deployment.",
      },
      {
        id: "mppi",
        code: "CSGE603130",
        shortName: "MPPI",
        name: "Metodologi Penelitian & Penulisan Ilmiah",
        aliases: [
          "Metodologi Penelitian & Penulisan Ilmiah",
          "Metodologi Penelitian dan Penulisan Ilmiah",
          "MPPI",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "wajib_fasilkom",
        prerequisites: [],
        minCredits: 80,
        description:
          "Perumusan masalah riset sistem informasi, desain survei dan studi kasus, serta penyusunan proposal tugas akhir.",
      },

      // Semester 7
      {
        id: "kp",
        code: "CSGE604091",
        shortName: "KP",
        name: "Kerja Praktik",
        aliases: ["Kerja Praktik", "KP"],
        credits: 6,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        minCredits: 90,
        description:
          "Magang atau praktik kerja profesional di industri teknologi informasi untuk menerapkan kompetensi analisis dan pengembangan.",
      },
      {
        id: "komas",
        code: "CSGE604092",
        shortName: "Komas",
        name: "Komputer & Masyarakat",
        aliases: [
          "Komputer & Masyarakat",
          "Komputer dan Masyarakat",
          "Komas",
        ],
        credits: 3,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Dampak sosial, hukum, privasi, kekayaan intelektual, dan etika profesi teknologi informasi di tengah masyarakat.",
      },

      // Semester 8
      {
        id: "ta",
        code: "CSIM604999",
        shortName: "Tugas Akhir",
        name: "Tugas Akhir",
        aliases: ["Tugas Akhir", "Skripsi", "TA"],
        credits: 6,
        recommendedSemester: 8,
        category: "wajib_prodi",
        prerequisites: ["mppi"],
        minCredits: 114,
        description:
          "Penelitian mandiri atau perancangan solusi sistem informasi strategis di bawah bimbingan dosen sebagai syarat kelulusan.",
      },
    ],
  },
};

export function detectFasilkomProgram(
  studyProgram?: string | null
): FasilkomProgramKey {
  if (!studyProgram) return "ilkom";
  const normalized = studyProgram.trim().toLowerCase();
  if (
    normalized.includes("sistem informasi") ||
    normalized.includes("information system") ||
    /\bsi\b/.test(normalized)
  ) {
    return "si";
  }
  return "ilkom";
}

export function getMaxSksFromIps(ips: number | null): number {
  if (ips === null || !Number.isFinite(ips)) {
    return 21;
  }
  if (ips >= 3.5) return 24;
  if (ips >= 3.0) return 21;
  if (ips >= 2.5) return 18;
  if (ips >= 2.0) return 15;
  return 12;
}

function normalizeCourseCode(raw: string): string {
  return raw.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");
}

function stripLeadingTagsAndCode(raw: string): {
  extractedCode: string | null;
  cleanedTitle: string;
} {
  let working = raw.trim();
  // Remove leading bracket tags such as [Gasal 2025/2026]
  working = working.replace(/^(?:\[[^\]]+\]\s*)+/, "");

  // Extract optional leading SIAK/SCELE course code prefix (e.g. "CSGE601020 - DDP 1")
  let extractedCode: string | null = null;
  const prefixMatch = working.match(/^([A-Z]{2,5}\d{5,6})\s*[-:]\s*(.+)$/i);
  if (prefixMatch && prefixMatch[1] && prefixMatch[2]) {
    extractedCode = normalizeCourseCode(prefixMatch[1]);
    working = prefixMatch[2].trim();
  }

  return { extractedCode, cleanedTitle: working };
}

function stripTrailingSectionTags(raw: string): string {
  let working = raw.trim();
  // Strip repeated trailing parenthetical class/section/term suffixes like (H), (A,B,C), (Kelas A)
  const patterns = [
    /\s*\(([A-Za-z](?:\s*,\s*[A-Za-z0-9]{1,3})*)\)\s*$/,
    /\s*\((?:kelas|class|paralel|reguler|reg|kki|gasal|genap|sem(?:ester)?)\s*[^)]*\)\s*$/i,
    /\s*[-:]\s*(?:kelas|class|paralel)\s+[a-z0-9,\s]+\s*$/i,
  ];

  let changed = true;
  while (changed) {
    changed = false;
    for (const pattern of patterns) {
      const next = working.replace(pattern, "").trim();
      if (next !== working && next.length > 0) {
        working = next;
        changed = true;
      }
    }
  }

  return working;
}

function normalizeCourseTitle(raw: string): {
  spaced: string;
  compact: string;
} {
  const stripped = stripTrailingSectionTags(raw);
  const spaced = stripped
    .toLowerCase()
    .replace(/&/g, " dan ")
    .replace(/[-_\u2013\u2014./,:;+]+/g, " ")
    .replace(/\bdijital\b/g, "digital")
    .replace(/\bdiskret\b/g, "diskrit")
    .replace(/\botomata\b/g, "automata")
    .replace(/\bliniar\b/g, "linier")
    .replace(/\blinear\b/g, "linier")
    .replace(/\bprobabilita\b/g, "probabilitas")
    .replace(/\bpsdi\b/g, "psd")
    .replace(/\bi\b$/g, "1")
    .replace(/\bii\b$/g, "2")
    .replace(/\s+/g, " ")
    .trim();

  return {
    spaced,
    compact: spaced.replace(/\s+/g, ""),
  };
}

function getCourseMatchRank(course: Course): number {
  const passedPast = !course.isCurrentSemester && course.letterGrade !== "E";
  if (passedPast) return 3;
  if (course.isCurrentSemester) return 2;
  return 1;
}

export function matchAccountCourse(
  curriculumCourse: CurriculumCourse,
  accountCourses: ReadonlyArray<Course>
): Course | null {
  const targetCodes = new Set<string>();
  const primaryCode = normalizeCourseCode(curriculumCourse.code);
  if (primaryCode.length >= 2) {
    targetCodes.add(primaryCode);
  }

  const targetSpacedNames = new Set<string>();
  const targetCompactNames = new Set<string>();

  const candidateStrings = [
    curriculumCourse.name,
    curriculumCourse.shortName,
    ...curriculumCourse.aliases,
  ];

  for (const label of candidateStrings) {
    const normalizedCode = normalizeCourseCode(label);
    if (normalizedCode.length >= 2 && normalizedCode.length <= 12) {
      targetCodes.add(normalizedCode);
    }
    const normTitle = normalizeCourseTitle(label);
    if (normTitle.spaced.length > 0) {
      targetSpacedNames.add(normTitle.spaced);
      targetCompactNames.add(normTitle.compact);
    }
  }

  let bestMatch: Course | null = null;
  let bestScore = -1;

  for (const accountCourse of accountCourses) {
    if (accountCourse.isExcluded) continue;

    const { extractedCode, cleanedTitle } = stripLeadingTagsAndCode(
      accountCourse.name
    );
    const normAccountCode = normalizeCourseCode(accountCourse.code);

    const codeMatches =
      (normAccountCode.length >= 2 && targetCodes.has(normAccountCode)) ||
      (extractedCode !== null && targetCodes.has(extractedCode));

    const normTitle = normalizeCourseTitle(cleanedTitle);
    const nameMatches =
      normTitle.spaced.length > 0 &&
      (targetSpacedNames.has(normTitle.spaced) ||
        targetCompactNames.has(normTitle.compact));

    if (!codeMatches && !nameMatches) continue;

    // Prefer exact code match and higher course lifecycle rank
    const matchStrength =
      getCourseMatchRank(accountCourse) * 10 + (codeMatches ? 2 : 1);

    if (
      bestMatch === null ||
      matchStrength > bestScore ||
      (matchStrength === bestScore &&
        (accountCourse.semester > bestMatch.semester ||
          (accountCourse.semester === bestMatch.semester &&
            accountCourse.updatedAt > bestMatch.updatedAt)))
    ) {
      bestMatch = accountCourse;
      bestScore = matchStrength;
    }
  }

  return bestMatch;
}

function toStringSet(
  input?: ReadonlySet<string> | ReadonlyArray<string>
): Set<string> {
  if (!input) return new Set<string>();
  return input instanceof Set ? new Set(input) : new Set(input);
}

function inferCurrentSemester(accountCourses: ReadonlyArray<Course>): number {
  const nonExcluded = accountCourses.filter((course) => !course.isExcluded);
  const currentSemCourses = nonExcluded.filter(
    (course) => course.isCurrentSemester
  );
  if (currentSemCourses.length > 0) {
    const maxSem = Math.max(...currentSemCourses.map((c) => c.semester));
    return Math.min(8, Math.max(1, maxSem));
  }
  if (nonExcluded.length > 0) {
    const maxSem = Math.max(...nonExcluded.map((c) => c.semester));
    return Math.min(8, Math.max(1, maxSem));
  }
  return 1;
}

export function evaluateCurriculum(
  options: EvaluateCurriculumOptions
): CurriculumEvaluationResult {
  const { catalog, accountCourses } = options;
  const currentSemester = Math.min(
    8,
    Math.max(1, options.currentSemester ?? inferCurrentSemester(accountCourses))
  );
  const manualCompletedSet = toStringSet(options.manualCompletedIds);
  const plannedSodokSet = toStringSet(options.plannedSodokIds);

  // Build reverse dependency map (courseId -> courses that directly require courseId)
  const unlocksMap = new Map<string, string[]>();
  for (const course of catalog.courses) {
    unlocksMap.set(course.id, []);
  }
  for (const course of catalog.courses) {
    for (const prereqId of course.prerequisites) {
      const list = unlocksMap.get(prereqId);
      if (list) {
        list.push(course.id);
      }
    }
  }

  // Pass 1: match account courses & determine completed/taking state
  const matchedById = new Map<string, Course | null>();
  const completedIds = new Set<string>();
  const takingIds = new Set<string>();

  let completedCredits = 0;
  let takingCredits = 0;

  for (const course of catalog.courses) {
    const matched = matchAccountCourse(course, accountCourses);
    matchedById.set(course.id, matched);

    const isManuallyCompleted = manualCompletedSet.has(course.id);
    const isAccountCompleted =
      matched !== null &&
      !matched.isCurrentSemester &&
      matched.letterGrade !== "E";
    const isAccountTaking =
      matched !== null && matched.isCurrentSemester && !isManuallyCompleted;

    if (isManuallyCompleted || isAccountCompleted) {
      completedIds.add(course.id);
      completedCredits += matched?.credits ?? course.credits;
    } else if (isAccountTaking) {
      takingIds.add(course.id);
      takingCredits += matched?.credits ?? course.credits;
    }
  }

  // Include non-catalog completed/taking account courses (e.g. extra electives) in SKS totals
  const matchedAccountIds = new Set<string>();
  for (const matched of matchedById.values()) {
    if (matched) matchedAccountIds.add(matched.id);
  }
  for (const accountCourse of accountCourses) {
    if (accountCourse.isExcluded || matchedAccountIds.has(accountCourse.id)) {
      continue;
    }
    if (accountCourse.isCurrentSemester) {
      takingCredits += accountCourse.credits;
    } else if (accountCourse.letterGrade !== "E") {
      completedCredits += accountCourse.credits;
    }
  }

  const creditsAfterCurrentSemester = completedCredits + takingCredits;

  // Pass 2: evaluate prerequisites, minCredits, and status for every catalog course
  const items: EvaluatedCurriculumCourse[] = [];
  const byId: Record<string, EvaluatedCurriculumCourse> = {};
  const bySemester: Record<number, EvaluatedCurriculumCourse[]> = {
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
    6: [],
    7: [],
    8: [],
  };

  let sodokNowCount = 0;
  let sodokNextCount = 0;
  let availableCount = 0;
  let lockedCount = 0;
  let plannedSodokCredits = 0;
  let plannedSodokCount = 0;

  for (const course of catalog.courses) {
    const matchedAccountCourse = matchedById.get(course.id) ?? null;
    const isManuallyCompleted = manualCompletedSet.has(course.id);
    const isCompleted = completedIds.has(course.id);
    const isTaking = takingIds.has(course.id);
    const isPlannedSodok =
      !isCompleted && !isTaking && plannedSodokSet.has(course.id);

    const metPrereqIds: string[] = [];
    const takingPrereqIds: string[] = [];
    const missingPrereqIds: string[] = [];

    for (const prereqId of course.prerequisites) {
      if (completedIds.has(prereqId)) {
        metPrereqIds.push(prereqId);
      } else if (takingIds.has(prereqId)) {
        takingPrereqIds.push(prereqId);
      } else {
        missingPrereqIds.push(prereqId);
      }
    }

    const requiredCredits = course.minCredits ?? 0;
    const missingMinCredits = Math.max(0, requiredCredits - completedCredits);

    let status: CurriculumCourseStatus;
    if (isCompleted) {
      status = "completed";
    } else if (isTaking) {
      status = "taking";
    } else if (missingPrereqIds.length > 0) {
      status = "locked";
    } else if (takingPrereqIds.length === 0 && missingMinCredits === 0) {
      status =
        course.recommendedSemester > currentSemester
          ? "sodok_now"
          : "available";
    } else if (creditsAfterCurrentSemester >= requiredCredits) {
      status = "sodok_next";
    } else {
      status = "locked";
    }

    if (status === "sodok_now") sodokNowCount += 1;
    else if (status === "sodok_next") sodokNextCount += 1;
    else if (status === "available") availableCount += 1;
    else if (status === "locked") lockedCount += 1;

    if (isPlannedSodok) {
      plannedSodokCount += 1;
      plannedSodokCredits += course.credits;
    }

    const evaluated: EvaluatedCurriculumCourse = {
      course,
      status,
      matchedAccountCourse,
      isManuallyCompleted,
      isPlannedSodok,
      metPrereqIds,
      takingPrereqIds,
      missingPrereqIds,
      missingMinCredits,
      unlocksIds: unlocksMap.get(course.id) ?? [],
    };

    items.push(evaluated);
    byId[course.id] = evaluated;
    const semBucket = bySemester[course.recommendedSemester];
    if (semBucket) {
      semBucket.push(evaluated);
    } else {
      bySemester[course.recommendedSemester] = [evaluated];
    }
  }

  // Compute courses newly unlocked after finishing current semester + planned sodok courses
  const unlockedWithoutPlan = new Set<string>();
  const unlockedWithPlan = new Set<string>();
  const creditsWithPlan = creditsAfterCurrentSemester + plannedSodokCredits;

  for (const item of items) {
    if (
      item.status === "completed" ||
      item.status === "taking" ||
      item.isPlannedSodok
    ) {
      continue;
    }

    const requiredCredits = item.course.minCredits ?? 0;
    const prereqsMetWithoutPlan = item.course.prerequisites.every(
      (id) => completedIds.has(id) || takingIds.has(id)
    );
    if (prereqsMetWithoutPlan && creditsAfterCurrentSemester >= requiredCredits) {
      unlockedWithoutPlan.add(item.course.id);
    }

    const prereqsMetWithPlan = item.course.prerequisites.every(
      (id) =>
        completedIds.has(id) || takingIds.has(id) || plannedSodokSet.has(id)
    );
    if (prereqsMetWithPlan && creditsWithPlan >= requiredCredits) {
      unlockedWithPlan.add(item.course.id);
    }
  }

  const unlockedByPlanIds: string[] = [];
  for (const id of unlockedWithPlan) {
    if (!unlockedWithoutPlan.has(id)) {
      unlockedByPlanIds.push(id);
    }
  }

  const totalActiveOrCompletedCredits = completedCredits + takingCredits;

  return {
    program: catalog,
    currentSemester,
    items,
    byId,
    bySemester,
    unlockedByPlanIds,
    summary: {
      programKey: catalog.key,
      currentSemester,
      targetCredits: catalog.targetCredits,
      completedCredits,
      takingCredits,
      plannedSodokCredits,
      totalActiveOrCompletedCredits,
      remainingCredits: Math.max(
        0,
        catalog.targetCredits - totalActiveOrCompletedCredits
      ),
      completedCount: completedIds.size,
      takingCount: takingIds.size,
      sodokNowCount,
      sodokNextCount,
      availableCount,
      lockedCount,
      plannedSodokCount,
      unlockedNextSemesterCount: unlockedByPlanIds.length,
    },
  };
}

export function getDependencyGraphForCourse(
  catalog: CurriculumProgramCatalog,
  courseId: string
): CurriculumDependencyGraph {
  const courseById = new Map<string, CurriculumCourse>();
  const unlocksById = new Map<string, string[]>();

  for (const course of catalog.courses) {
    courseById.set(course.id, course);
    unlocksById.set(course.id, []);
  }

  for (const course of catalog.courses) {
    for (const prereqId of course.prerequisites) {
      const list = unlocksById.get(prereqId);
      if (list) {
        list.push(course.id);
      }
    }
  }

  const target = courseById.get(courseId);
  if (!target) {
    return {
      directPrereqs: [],
      allPrereqs: [],
      directUnlocks: [],
      allUnlocks: [],
    };
  }

  const directPrereqs = target.prerequisites.filter((id) => courseById.has(id));
  const directUnlocks = [...(unlocksById.get(courseId) ?? [])];

  const allPrereqs: string[] = [];
  const visitedPrereqs = new Set<string>([courseId]);
  const prereqQueue = [...directPrereqs];
  while (prereqQueue.length > 0) {
    const nextId = prereqQueue.shift();
    if (!nextId || visitedPrereqs.has(nextId)) continue;
    visitedPrereqs.add(nextId);
    allPrereqs.push(nextId);
    const node = courseById.get(nextId);
    if (node) {
      for (const parentId of node.prerequisites) {
        if (!visitedPrereqs.has(parentId) && courseById.has(parentId)) {
          prereqQueue.push(parentId);
        }
      }
    }
  }

  const allUnlocks: string[] = [];
  const visitedUnlocks = new Set<string>([courseId]);
  const unlockQueue = [...directUnlocks];
  while (unlockQueue.length > 0) {
    const nextId = unlockQueue.shift();
    if (!nextId || visitedUnlocks.has(nextId)) continue;
    visitedUnlocks.add(nextId);
    allUnlocks.push(nextId);
    for (const childId of unlocksById.get(nextId) ?? []) {
      if (!visitedUnlocks.has(childId)) {
        unlockQueue.push(childId);
      }
    }
  }

  return {
    directPrereqs,
    allPrereqs,
    directUnlocks,
    allUnlocks,
  };
}
