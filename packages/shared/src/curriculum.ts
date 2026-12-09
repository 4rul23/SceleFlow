import type { Course } from "./schemas.js";

export type FasilkomProgramKey = "ilkom" | "si" | "ai";

export type CurriculumCategory =
  | "wajib_ui"
  | "wajib_fasilkom"
  | "wajib_prodi"
  | "pilihan";

export type CurriculumCourseStatus =
  | "completed"
  | "taking"
  | "sodok"
  | "available"
  | "locked";

export type OfferedTerm = "both" | "odd" | "even";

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
  softPrerequisites?: string[];
  minCredits?: number;
  minSemester?: number;
  electiveGroup?: string;
  /**
   * Special Semester-1 item (EPT), not a regular course: rendered as a
   * done/not-done status with a direct letter grade, excluded from the
   * course tiles/graph and from sodok evaluation, but worth 2 SKS.
   */
  isEpt?: boolean;
  description: string;
}

export interface CurriculumProgramCatalog {
  key: FasilkomProgramKey;
  name: string;
  shortName: string;
  targetCredits: number;
  courses: CurriculumCourse[];
}

export const NO_SODOK_MIN_SEMESTER = 6;

export interface EvaluatedCurriculumCourse {
  course: CurriculumCourse;
  status: CurriculumCourseStatus;
  matchedAccountCourse: Course | null;
  isManuallyCompleted: boolean;
  isPlannedSodok: boolean;
  isNextSemesterCompulsory: boolean;
  isSodokBlockedSem6Plus: boolean;
  offeredTerm: OfferedTerm;
  blockedByTermParity: boolean;
  metPrereqIds: string[];
  takingPrereqIds: string[];
  missingPrereqIds: string[];
  metSoftPrereqIds: string[];
  takingSoftPrereqIds: string[];
  missingSoftPrereqIds: string[];
  atRiskPrereqIds: string[];
  failedPrereqIds: string[];
  isDeferredCompulsory: boolean;
  hasTakingPrereq: boolean;
  missingMinCredits: number;
  missingMinSemester: boolean;
  unlocksIds: string[];
}

export interface CurriculumEvaluationSummary {
  programKey: FasilkomProgramKey;
  currentSemester: number;
  targetSemester: number;
  targetCredits: number;
  completedCredits: number;
  takingCredits: number;
  plannedSodokCredits: number;
  nextSemesterCompulsoryCredits: number;
  deferredCompulsoryCredits: number;
  totalNextSemesterPlannedCredits: number;
  totalActiveOrCompletedCredits: number;
  remainingCredits: number;
  completedCount: number;
  takingCount: number;
  sodokCount: number;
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
  deferredCompulsoryIds?: ReadonlySet<string> | ReadonlyArray<string>;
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
        id: "kalkulus1",
        code: "CSGE601012",
        shortName: "Kalkulus 1",
        name: "Kalkulus 1",
        aliases: ["Kalkulus 1"],
        credits: 3,
        recommendedSemester: 1,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Bilangan riil, limit, kekontinuan, turunan, aplikasi diferensial, integral tentu, dan teknik integrasi dasar.",
      },
      {
        id: "agama",
        code: "UIGE600004",
        shortName: "Agama",
        name: "MPK Agama",
        aliases: ["MPK Agama", "Agama", "Pendidikan Agama", "UIGE600010"],
        credits: 2,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Agama UI untuk membangun integritas moral, spiritualitas, dan toleransi.",
      },
      {
        id: "ept",
        code: "EPT",
        shortName: "EPT",
        name: "EPT (English Proficiency Test)",
        aliases: [
          "EPT",
          "EPT UI",
          "English Proficiency Test",
          "MPK Bahasa Inggris",
          "MPK B. Inggris",
          "Bahasa Inggris",
          "Bahasa Inggris Akademik",
          "B. Inggris",
          "UIGE600003",
          "UIGE600002",
        ],
        credits: 2,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        isEpt: true,
        description:
          "Tes kecakapan bahasa Inggris UI khusus mahasiswa baru Semester 1. Bukan mata kuliah reguler: statusnya cukup ditandai sudah/belum selesai dengan huruf mutu langsung (A, A-, B+, dst.) tanpa skor numerik, dan menyumbang 2 SKS.",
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
        code: "CSCM601150",
        shortName: "PSD",
        name: "Pengantar Sistem Digital",
        aliases: [
          "Pengantar Sistem Digital",
          "Pengantar Sistem Dijital",
          "PSD",
          "PSDI",
          "CSGE601030",
        ],
        credits: 4,
        recommendedSemester: 1,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Sistem bilangan biner, aljabar Boolean, gerbang logika, rangkaian kombinasional, sekuensial, dan dasar arsitektur prosesor.",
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
        id: "kalkulus2",
        code: "CSCM601213",
        shortName: "Kalkulus 2",
        name: "Kalkulus 2",
        aliases: ["Kalkulus 2", "CSCM601212"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_prodi",
        prerequisites: ["kalkulus1"],
        description:
          "Deret tak hingga, deret Taylor, kalkulus multivariabel, turunan parsial, serta integral lipat.",
      },
      {
        id: "mpkt",
        code: "UIGE600007",
        shortName: "MPKT",
        name: "MPK Terintegrasi",
        aliases: [
          "MPK Terintegrasi",
          "MPKT",
          "Pengembangan Karakter & Etika",
          "UIGE600001",
          "UIGE600006",
        ],
        credits: 6,
        recommendedSemester: 2,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Terintegrasi UI yang melatih berpikir kritis, kolaborasi lintas disiplin, dan etika.",
      },
      {
        id: "matdis2",
        code: "CSGE601011",
        shortName: "Matdis 2",
        name: "Matematika Diskret 2",
        aliases: [
          "Matematika Diskret 2",
          "Matematika Diskrit 2",
          "Matdis 2",
          "Matdis2",
          "CSGE601013",
        ],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Relasi rekurensi, teori graf, pohon, jaringan aliran, serta aljabar abstrak dan teori bilangan dasar untuk komputasi.",
      },
      {
        id: "pok",
        code: "CSCM601252",
        shortName: "POK",
        name: "Pengantar Organisasi Komputer",
        aliases: ["Pengantar Organisasi Komputer", "POK"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_prodi",
        prerequisites: ["psd"],
        description:
          "Bahasa assembly, set instruksi, datapath dan pipelining CPU, hierarki memori cache, serta antarmuka I/O.",
      },

      // Semester 3
      {
        id: "aljabar",
        code: "CSGE602012",
        shortName: "Alin",
        name: "Aljabar Linier",
        aliases: ["Aljabar Linier", "Aljabar Linear", "Alin"],
        credits: 3,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Sistem persamaan linier, matriks, determinan, ruang vektor, transformasi linier, nilai eigen, dan dekomposisi matriks.",
      },
      {
        id: "pbp",
        code: "CSGE602022",
        shortName: "PBP",
        name: "Pemrograman Berbasis Platform",
        aliases: ["Pemrograman Berbasis Platform", "PBP"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["ddp1"],
        description:
          "Pengembangan aplikasi web dan mobile modern berbasis framework, arsitektur MVC/REST, autentikasi, dan deployment.",
      },
      {
        id: "so",
        code: "CSCM602055",
        shortName: "SO",
        name: "Sistem Operasi",
        aliases: ["Sistem Operasi", "SO", "CSGE602055"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_prodi",
        prerequisites: ["pok"],
        description:
          "Manajemen proses dan thread, penjadwalan CPU, sinkronisasi konkurensi, deadlock, memori virtual, dan sistem berkas.",
      },
      {
        id: "statprob",
        code: "CSCM602013",
        shortName: "Statprob",
        name: "Statistika dan Probabilitas",
        aliases: [
          "Statistika dan Probabilitas",
          "Statistika & Probabilitas",
          "Statprob",
          "CSCM602210",
        ],
        credits: 3,
        recommendedSemester: 3,
        category: "wajib_prodi",
        prerequisites: ["kalkulus1", "matdis1"],
        description:
          "Teori peluang, peubah acak diskret dan kontinu, distribusi sampling, estimasi parameter, serta uji hipotesis.",
      },
      {
        id: "sda",
        code: "CSGE602040",
        shortName: "SDA",
        name: "Struktur Data dan Algoritma",
        aliases: [
          "Struktur Data dan Algoritma",
          "Struktur Data & Algoritma",
          "SDA",
        ],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["ddp1"],
        description:
          "Analisis kompleksitas, linked list, stack, queue, tree, heap, hashing, graf, dan algoritma pencarian serta pengurutan.",
      },

      // Semester 4
      {
        id: "basdat",
        code: "CSGE602070",
        shortName: "Basdat",
        name: "Basis Data",
        aliases: ["Basis Data", "Basdat"],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Pemodelan ER, skema relasional, normalisasi, query SQL lanjut, indexing, transaksi, dan pengendalian konkurensi.",
      },
      {
        id: "adpro",
        code: "CSCM602223",
        shortName: "Adpro",
        name: "Pemrograman Lanjut",
        aliases: [
          "Pemrograman Lanjut",
          "Advanced Programming",
          "Adpro",
          "CSCM602023",
        ],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["ddp2", "pbp"],
        description:
          "Design patterns, clean architecture, test-driven development, pemrograman asinkron, dan praktik DevOps modern.",
      },
      {
        id: "kppl",
        code: "CSGE602023",
        shortName: "KPPL",
        name: "Pengantar Keamanan Perangkat Lunak",
        aliases: [
          "Pengantar Keamanan Perangkat Lunak",
          "Keamanan Perangkat Lunak",
          "KPPL",
          "CSCM602050",
        ],
        credits: 3,
        recommendedSemester: 4,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Kerentanan web dan sistem, OWASP Top 10, secure coding, autentikasi aman, serta analisis ancaman aplikasi.",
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
        prerequisites: ["pbp"],
        description:
          "Prinsip interaksi manusia-komputer, riset pengguna, prototyping antarmuka, heuristik usability, dan evaluasi desain.",
      },
      {
        id: "tba",
        code: "CSCM602241",
        shortName: "TBA",
        name: "Teori Bahasa & Automata",
        aliases: [
          "Teori Bahasa & Automata",
          "Teori Bahasa dan Automata",
          "TBA",
          "CSCM602212",
        ],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["matdis1", "matdis2"],
        description:
          "Finite automata, bahasa reguler, grammar bebas konteks, pushdown automata, mesin Turing, dan batas komputabilitas.",
      },

      // Semester 5
      {
        id: "anum",
        code: "CSCM603117",
        shortName: "Anum",
        name: "Analisis Numerik",
        aliases: ["Analisis Numerik", "Anum", "CSCM603215"],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["aljabar", "kalkulus2"],
        description:
          "Galat numerik, pencarian akar persamaan, interpolasi, diferensiasi dan integrasi numerik, serta solusi sistem linier.",
      },
      {
        id: "daa",
        code: "CSCM603142",
        shortName: "DAA",
        name: "Desain dan Analisis Algoritma",
        aliases: [
          "Desain dan Analisis Algoritma",
          "Desain & Analisis Algoritma",
          "DAA",
          "CSCM603220",
        ],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["sda"],
        description:
          "Divide and conquer, greedy, dynamic programming, algoritma graf lanjut, amortized analysis, dan NP-completeness.",
      },
      {
        id: "jarkom",
        code: "CSCM603154",
        shortName: "Jarkom",
        name: "Jaringan Komputer",
        aliases: ["Jaringan Komputer", "Jarkom", "CSCM603152"],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["ddp1", "so"],
        description:
          "Arsitektur protokol TCP/IP, HTTP, DNS, routing, pengendalian kongesti, pemrograman soket, dan keamanan jaringan.",
      },
      {
        id: "kasdad",
        code: "CSGE603130",
        shortName: "KASDAD",
        name: "Kecerdasan Artifisial dan Sains Data Dasar",
        aliases: [
          "Kecerdasan Artifisial dan Sains Data Dasar",
          "Kecerdasan Artifisial & Sains Data Dasar",
          "KASDAD",
        ],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_fasilkom",
        prerequisites: ["statprob", "sda", "aljabar"],
        description:
          "Pencarian heuristik, representasi pengetahuan, regresi, klasifikasi, clustering, dan alur kerja sains data.",
      },
      {
        id: "rpl",
        code: "CSCM603125",
        shortName: "RPL",
        name: "Rekayasa Perangkat Lunak",
        aliases: ["Rekayasa Perangkat Lunak", "RPL", "CSCM602025"],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["ddp2"],
        description:
          "Siklus hidup perangkat lunak, elisitasi kebutuhan, arsitektur sistem, pengujian perangkat lunak, dan metodologi Agile.",
      },

      // Semester 6
      {
        id: "mppi",
        code: "CSGE603091",
        shortName: "MPPI",
        name: "Metodologi Penelitian dan Penulisan Ilmiah",
        aliases: [
          "Metodologi Penelitian dan Penulisan Ilmiah",
          "Metodologi Penelitian & Penulisan Ilmiah",
          "MPPI",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Perumusan masalah riset ilmu komputer, studi literatur sistematis, desain eksperimen, dan penyusunan proposal tugas akhir.",
      },
      {
        id: "ppl",
        code: "CSCM603228",
        shortName: "PPL",
        name: "Proyek Perangkat Lunak",
        aliases: ["Proyek Perangkat Lunak", "PPL"],
        credits: 6,
        recommendedSemester: 6,
        category: "wajib_prodi",
        prerequisites: ["rpl", "basdat", "adpro"],
        description:
          "Proyek kolaboratif tim skala produksi dengan klien nyata menggunakan Scrum, CI/CD, code review, dan QA otomatis.",
      },

      // Semester 7
      {
        id: "kp",
        code: "CSGE604097",
        shortName: "KP",
        name: "Kerja Praktik",
        aliases: ["Kerja Praktik", "KP", "CSGE604091"],
        credits: 6,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        minCredits: 100,
        description:
          "Magang atau praktik kerja profesional di industri teknologi informasi untuk menerapkan kompetensi rekayasa dan analisis.",
      },
      {
        id: "komas",
        code: "CSGE614093",
        shortName: "Komas",
        name: "Komputer & Masyarakat",
        aliases: [
          "Komputer & Masyarakat",
          "Komputer dan Masyarakat",
          "Komas",
          "CSGE604092",
        ],
        credits: 3,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        minCredits: 100,
        description:
          "Dampak sosial, hukum, privasi, kekayaan intelektual, dan etika profesi teknologi informasi di tengah masyarakat.",
      },

      // Semester 8
      {
        id: "ta_individu",
        code: "CSGE604099",
        shortName: "TA Individu",
        name: "Tugas Akhir Individu",
        aliases: ["Tugas Akhir Individu", "Tugas Akhir", "Skripsi", "TA"],
        credits: 6,
        recommendedSemester: 8,
        category: "wajib_fasilkom",
        prerequisites: ["mppi"],
        description:
          "Penelitian mandiri atau pengembangan sistem inovatif secara individu di bawah bimbingan dosen sebagai syarat kelulusan sarjana.",
      },
      {
        id: "ta_kelompok",
        code: "CSGE604098",
        shortName: "TA Kelompok",
        name: "Tugas Akhir Proyek Kelompok",
        aliases: [
          "Tugas Akhir Proyek Kelompok",
          "TA Proyek Kelompok",
          "TA Kelompok",
        ],
        credits: 4,
        recommendedSemester: 8,
        category: "wajib_fasilkom",
        prerequisites: ["mppi"],
        description:
          "Proyek tugas akhir kolaboratif berbasis tim untuk merancang, mengimplementasikan, dan mengevaluasi solusi komputasi.",
      },

      // Pilihan ILKOM (38)
      // Group: Pemrograman & Rekayasa Perangkat Lunak (11)
      {
        id: "game_dev",
        code: "CSCE604021",
        shortName: "Game Dev",
        name: "Game Development",
        aliases: ["Game Development", "Game Dev"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sda"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Perancangan mekanika gim, arsitektur game engine, fisika, grafika, AI perilaku agen, serta produksi gim interaktif.",
      },
      {
        id: "pemfung",
        code: "CSCE604123",
        shortName: "Pemfung",
        name: "Pemrograman Fungsional",
        aliases: ["Pemrograman Fungsional", "Functional Programming", "Pemfung"],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sda"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Paradigma pemrograman fungsional murni, fungsi tingkat tinggi, imutabilitas, sistem tipe aljabar, monad, dan evaluasi malas.",
      },
      {
        id: "compprog",
        code: "CSCE604226",
        shortName: "CompProg",
        name: "Pemrograman Kompetitif",
        aliases: [
          "Pemrograman Kompetitif",
          "Competitive Programming",
          "CompProg",
          "CSCE604120",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sda"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Pemecahan masalah algoritmik kompetitif tingkat lanjut mencakup teori bilangan, segment tree, graf, dan optimasi DP.",
      },
      {
        id: "pemlog",
        code: "CSCE604222",
        shortName: "Pemlog",
        name: "Pemrograman Logika",
        aliases: ["Pemrograman Logika", "Logic Programming", "Pemlog"],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["matdis1", "ddp1"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Pemrograman deklaratif berbasis logika predikat, unifikasi, resolusi SLD, backtracking, dan pemecahan kendala dengan Prolog.",
      },
      {
        id: "pempar",
        code: "CSCE604229",
        shortName: "Pempar",
        name: "Pemrograman Paralel",
        aliases: ["Pemrograman Paralel", "Parallel Programming", "Pempar"],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["kalkulus2", "so", "ddp2", "aljabar"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Model komputasi paralel, multithreading, OpenMP, MPI, pemrograman GPU, serta analisis skalabilitas dan speedup.",
      },
      {
        id: "pemsis",
        code: "CSCE604227",
        shortName: "Pemsis",
        name: "Pemrograman Sistem",
        aliases: ["Pemrograman Sistem", "System Programming", "Pemsis"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["so", "sda"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Pemrograman tingkat rendah menggunakan C/POSIX, manajemen memori manual, system calls, IPC, dan kakas sistem.",
      },
      {
        id: "pmpl",
        code: "CSCE604126",
        shortName: "PMPL",
        name: "Penjaminan Mutu Perangkat Lunak",
        aliases: [
          "Penjaminan Mutu Perangkat Lunak",
          "Software Quality Assurance",
          "PMPL",
          "SQA",
        ],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["rpl"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Strategi pengujian perangkat lunak, metrik kualitas, inspeksi kode, otomasi pengujian, serta standar penjaminan mutu.",
      },
      {
        id: "prak_compprog",
        code: "CSCE604225",
        shortName: "Prak CP",
        name: "Praktikum Pemrograman Kompetitif",
        aliases: ["Praktikum Pemrograman Kompetitif", "Prak CP"],
        credits: 1,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sda"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Latihan intensif implementasi algoritma dan struktur data dalam kontes pemrograman berbatas waktu.",
      },
      {
        id: "sple",
        code: "CSCE604028",
        shortName: "SPLE",
        name: "Software Product Line Engineering",
        aliases: ["Software Product Line Engineering", "SPLE"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["rpl"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Rekayasa domain, feature modeling, pengelolaan variabilitas, dan arsitektur reuse untuk keluarga produk perangkat lunak.",
      },
      {
        id: "kompilator",
        code: "CSCE604128",
        shortName: "Kompilator",
        name: "Teknik Kompilator",
        aliases: ["Teknik Kompilator", "Compiler Techniques"],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["tba", "sda"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Analisis leksikal, parsing, analisis semantik, pembangkitan kode antara, dan optimasi kode mesin pada kompilator.",
      },
      {
        id: "topik_ik",
        code: "CSCE604029",
        shortName: "Topsus IK",
        name: "Topik Khusus Ilmu Komputer",
        aliases: ["Topik Khusus Ilmu Komputer", "Topsus IK"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        minCredits: 100,
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Kajian topik mutakhir dan riset pilihan di bidang ilmu komputer bersama dosen atau praktisi tamu.",
      },

      // Group: Pengolahan Informasi Cerdas (11)
      {
        id: "bioinfo",
        code: "CSCE604230",
        shortName: "Bioinfo",
        name: "Bioinformatika",
        aliases: ["Bioinformatika", "Bioinformatics"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["statprob", "sda"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Algoritma penyejajaran sekuens biologis, pemodelan filogenetik, analisis ekspresi gen, dan komputasi biomolekuler.",
      },
      {
        id: "comvis",
        code: "CSCE604133",
        shortName: "ComVis",
        name: "Computer Vision",
        aliases: ["Computer Vision", "Penglihatan Komputer", "ComVis"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["kasdad"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Pemrosesan citra digital, ekstraksi fitur visual, deteksi objek, segmentasi semantik, dan rekonstruksi visual.",
      },
      {
        id: "deeplearn",
        code: "CSCE604038",
        shortName: "Deep Learning",
        name: "Deep Learning",
        aliases: ["Deep Learning", "Pemelajaran Dalam"],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["kasdad"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Jaringan saraf tiruan mendalam, CNN, RNN, Transformer, optimasi gradien, dan pelatihan model skala besar.",
      },
      {
        id: "graf_pengetahuan",
        code: "CSCE604131",
        shortName: "KG",
        name: "Graf Pengetahuan",
        aliases: ["Graf Pengetahuan", "Knowledge Graph", "KG"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["matdis2", "basdat"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Representasi pengetahuan berbasis graf, RDF, ontologi OWL, query SPARQL, dan penalaran pada knowledge graph.",
      },
      {
        id: "ml",
        code: "CSCE604235",
        shortName: "ML",
        name: "Pemelajaran Mesin",
        aliases: [
          "Pemelajaran Mesin",
          "Pembelajaran Mesin",
          "Machine Learning",
          "ML",
        ],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["kasdad"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Pembelajaran terawasi dan tak terawasi, kernel methods, ensemble, regularisasi, serta evaluasi model prediktif.",
      },
      {
        id: "pbl",
        code: "CSCE604032",
        shortName: "PBL",
        name: "Pemrosesan Bahasa Lisan",
        aliases: ["Pemrosesan Bahasa Lisan", "Speech Processing", "PBL"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["kasdad"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Analisis sinyal akustik wicara, ekstraksi fitur fonetik, pengenalan suara otomatis (ASR), dan sintesis wicara.",
      },
      {
        id: "penambangan_data",
        code: "CSCE604037",
        shortName: "Data Mining",
        name: "Penambangan Data",
        aliases: ["Penambangan Data", "Data Mining"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["basdat", "kasdad"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Penemuan pola asosiasi, klastering skala besar, deteksi anomali, dan ekstraksi pengetahuan dari himpunan data masif.",
      },
      {
        id: "pbm",
        code: "CSCE604031",
        shortName: "PBM / NLP",
        name: "Pengolahan Bahasa Manusia",
        aliases: [
          "Pengolahan Bahasa Manusia",
          "Natural Language Processing",
          "NLP",
          "PBM",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["tba"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Pemodelan bahasa alami, analisis morfologi dan sintaksis, representasi semantik, serta pemrosesan teks otomatis.",
      },
      {
        id: "rpp",
        code: "CSCE604036",
        shortName: "RPP",
        name: "Representasi Pengetahuan dan Penalaran",
        aliases: [
          "Representasi Pengetahuan dan Penalaran",
          "Knowledge Representation and Reasoning",
          "RPP",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["matdis1", "matdis2"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Formalisme logika untuk representasi pengetahuan, logika deskriptif, penalaran non-monotonik, dan perencanaan otomatis.",
      },
      {
        id: "robotika",
        code: "CSCE604232",
        shortName: "Robotika",
        name: "Robotika",
        aliases: ["Robotika", "Robotics"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["pok", "kasdad"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Kinematika, persepsi sensorik, lokalisasi, pemetaan (SLAM), dan perencanaan gerak pada sistem robotika otonom.",
      },
      {
        id: "tbi",
        code: "CSCE604135",
        shortName: "TBI / IR",
        name: "Temu-balik Informasi",
        aliases: [
          "Temu-balik Informasi",
          "Temu-Balik Informasi",
          "Information Retrieval",
          "TBI",
        ],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["kasdad"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Pengindeksan dokumen, model pemeringkatan relevansi, pencarian vektor, sistem rekomendasi, dan evaluasi mesin pencari.",
      },

      // Group: Teknologi Informasi (6)
      {
        id: "admin_sis",
        code: "CSIE604274",
        shortName: "AdminSis",
        name: "Administrasi Sistem",
        aliases: ["Administrasi Sistem", "System Administration", "AdminSis"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jarkom"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Pengelolaan server Linux, otomasi konfigurasi, manajemen layanan jaringan, pemantauan sistem, dan keamanan operasional.",
      },
      {
        id: "aaw",
        code: "CSCE604271",
        shortName: "AAW",
        name: "Arsitektur Aplikasi Web",
        aliases: ["Arsitektur Aplikasi Web", "Web Application Architecture", "AAW"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jarkom", "pbp"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Perancangan arsitektur web skalabel, microservices, caching, message broker, API gateway, dan ketahanan layanan.",
      },
      {
        id: "basdat_lanjut",
        code: "CSCE604174",
        shortName: "Basdat Lanjut",
        name: "Basis Data Lanjut",
        aliases: ["Basis Data Lanjut", "Advanced Database"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["basdat"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Optimasi query lanjut, basis data terdistribusi, NoSQL, data warehouse, dan pemrosesan transaksi skala tinggi.",
      },
      {
        id: "iot",
        code: "CSCE604078",
        shortName: "IoT",
        name: "Internet of Things",
        aliases: ["Internet of Things", "IoT"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jarkom"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Arsitektur perangkat IoT, protokol komunikasi ringan (MQTT/CoAP), penginderaan, dan integrasi platform cloud.",
      },
      {
        id: "komputasi_awan",
        code: "CSCE604172",
        shortName: "Cloud",
        name: "Komputasi Awan",
        aliases: ["Komputasi Awan", "Cloud Computing"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jarkom"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Virtualisasi, kontainerisasi, orkestrasi layanan awan, arsitektur cloud-native, elastisitas, dan tata kelola biaya.",
      },
      {
        id: "tek_mobile",
        code: "CSCE604179",
        shortName: "TekMob",
        name: "Teknologi Mobile",
        aliases: ["Teknologi Mobile", "Mobile Technology", "TekMob"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jarkom"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Pengembangan aplikasi perangkat bergerak, manajemen siklus hidup, sensor perangkat, sinkronisasi luring, dan performa UI.",
      },

      // Group: Arsitektur & Infrastruktur (4)
      {
        id: "ethical_hacking",
        code: "CSCE604258",
        shortName: "Ethical Hacking",
        name: "Ethical Hacking",
        aliases: ["Ethical Hacking", "Peretasan secara Etis"],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["pok", "ddp1"],
        electiveGroup: "Arsitektur & Infrastruktur",
        description:
          "Metodologi pengujian penetrasi, pengintaian jaringan, analisis eksploitasi sistem, dan pelaporan kerentanan secara etis.",
      },
      {
        id: "forensik_digital",
        code: "CSCE604156",
        shortName: "Forensik",
        name: "Forensik Digital",
        aliases: ["Forensik Digital", "Digital Forensics"],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jarkom"],
        electiveGroup: "Arsitektur & Infrastruktur",
        description:
          "Akuisisi bukti digital, analisis sistem berkas, forensik memori dan jaringan, serta rantai penjagaan barang bukti.",
      },
      {
        id: "sisdis",
        code: "CSCE604254",
        shortName: "Sisdis",
        name: "Sistem Terdistribusi",
        aliases: ["Sistem Terdistribusi", "Distributed Systems", "Sisdis"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jarkom"],
        electiveGroup: "Arsitektur & Infrastruktur",
        description:
          "Komunikasi antar-proses terdistribusi, jam logis, konsensus terdistribusi, replikasi data, dan toleransi kesalahan.",
      },
      {
        id: "sister_tanam",
        code: "CSCE604151",
        shortName: "SisTan",
        name: "Sistem Tertanam",
        aliases: ["Sistem Tertanam", "Embedded Systems"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["pok"],
        electiveGroup: "Arsitektur & Infrastruktur",
        description:
          "Mikrokontroler, pemrograman firmware real-time, antarmuka perangkat keras, interupsi, dan kendala daya sistem tertanam.",
      },

      // Group: Matematika & Komputasi Ilmiah (2)
      {
        id: "pers_diff",
        code: "CSCE604212",
        shortName: "PersDiff",
        name: "Persamaan Differensial",
        aliases: [
          "Persamaan Differensial",
          "Persamaan Diferensial",
          "Differential Equations",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["kalkulus2", "aljabar"],
        electiveGroup: "Matematika & Komputasi Ilmiah",
        description:
          "Persamaan diferensial biasa dan parsial, metode solusi analitik dan numerik, serta pemodelan dinamika sistem.",
      },
      {
        id: "simulasi_model",
        code: "CSCE604111",
        shortName: "SimMod",
        name: "Simulasi dan Pemodelan",
        aliases: ["Simulasi dan Pemodelan", "Simulation and Modeling"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["statprob"],
        electiveGroup: "Matematika & Komputasi Ilmiah",
        description:
          "Pemodelan sistem diskret dan kontinu, simulasi Monte Carlo, pembangkitan bilangan acak, serta validasi model simulasi.",
      },

      // Group: Komputasi & Algoritma (2)
      {
        id: "geometri_komp",
        code: "CSCE604045",
        shortName: "GeomKomp",
        name: "Geometri Komputasional",
        aliases: ["Geometri Komputasional", "Computational Geometry"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sda"],
        electiveGroup: "Komputasi & Algoritma",
        description:
          "Algoritma geometris untuk convex hull, triangulasi poligon, diagram Voronoi, pencarian rentang spasial, dan perpotongan.",
      },
      {
        id: "kripto",
        code: "CSCE604243",
        shortName: "Kripto",
        name: "Kriptografi dan Keamanan Informasi",
        aliases: [
          "Kriptografi dan Keamanan Informasi",
          "Kriptografi & Keamanan Informasi",
          "Kripto",
        ],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["matdis1", "matdis2", "statprob"],
        electiveGroup: "Komputasi & Algoritma",
        description:
          "Kriptografi simetris, kunci publik, fungsi hash, tanda tangan digital, protokol pertukaran kunci, dan keamanan informasi.",
      },

      // Group: Sistem Informasi & Aplikasi (1)
      {
        id: "pbk",
        code: "CSCE604183",
        shortName: "PBK",
        name: "Pengajaran Berbantuan Komputer",
        aliases: ["Pengajaran Berbantuan Komputer", "PBK"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["pbp"],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Perancangan teknologi pembelajaran adaptif, sistem tutor cerdas, gamifikasi edukasi, dan evaluasi pengalaman belajar.",
      },

      // Group: Kepribadian & Keterampilan Berkarya (1)
      {
        id: "technopreneurship",
        code: "CSIE604290",
        shortName: "Techno",
        name: "Technopreneurship",
        aliases: ["Technopreneurship", "Kewirausahaan TI"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        electiveGroup: "Kepribadian & Keterampilan Berkarya",
        description:
          "Pengembangan ide bisnis berbasis teknologi, validasi pasar, model bisnis rintisan, dan strategi pendanaan startup.",
      },
    ],
  },

  si: {
    key: "si",
    name: "S1 Sistem Informasi",
    shortName: "Sistem Informasi",
    targetCredits: 144,
    courses: [
      // Semester 1 (7)
      {
        id: "agama",
        code: "UIGE600004",
        shortName: "Agama",
        name: "MPK Agama",
        aliases: ["MPK Agama", "Agama", "Pendidikan Agama", "UIGE600010"],
        credits: 2,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Agama UI untuk membangun integritas moral, spiritualitas, dan toleransi.",
      },
      {
        id: "ept",
        code: "EPT",
        shortName: "EPT",
        name: "EPT (English Proficiency Test)",
        aliases: [
          "EPT",
          "EPT UI",
          "English Proficiency Test",
          "MPK B. Inggris",
          "MPK Bahasa Inggris",
          "Bahasa Inggris",
          "Bahasa Inggris Akademik",
          "B. Inggris",
          "UIGE600003",
          "UIGE600002",
        ],
        credits: 2,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        isEpt: true,
        description:
          "Tes kecakapan bahasa Inggris UI khusus mahasiswa baru Semester 1. Bukan mata kuliah reguler: statusnya cukup ditandai sudah/belum selesai dengan huruf mutu langsung (A, A-, B+, dst.) tanpa skor numerik, dan menyumbang 2 SKS.",
      },
      {
        id: "kalkulus1",
        code: "CSGE601012",
        shortName: "Kalkulus 1",
        name: "Kalkulus 1",
        aliases: ["Kalkulus 1"],
        credits: 3,
        recommendedSemester: 1,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Bilangan riil, limit, kekontinuan, turunan, aplikasi diferensial, dan integral dasar untuk pemodelan kuantitatif.",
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
        id: "manbis",
        code: "CSIM601190",
        shortName: "Manbis",
        name: "Manajemen Bisnis",
        aliases: [
          "Manajemen Bisnis",
          "Manajemen & Bisnis",
          "Manajemen dan Bisnis",
          "Manbis",
          "CSIM601202",
        ],
        credits: 3,
        recommendedSemester: 1,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Fungsi manajemen modern, strategi organisasi, operasional, pemasaran digital, dan dasar keuangan bisnis.",
      },
      {
        id: "kbt",
        code: "CSIM601191",
        shortName: "KBT",
        name: "Komunikasi Bisnis dan Teknis",
        aliases: [
          "Komunikasi Bisnis dan Teknis",
          "Komunikasi Bisnis & Teknis",
          "KBT",
        ],
        credits: 3,
        recommendedSemester: 1,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Teknik komunikasi profesional lisan dan tulisan dalam konteks bisnis, dokumentasi teknis, serta presentasi pemangku kepentingan.",
      },

      // Semester 2 (5)
      {
        id: "mpkt",
        code: "UIGE600006",
        shortName: "MPKT",
        name: "MPKT",
        aliases: [
          "MPKT",
          "MPK Terintegrasi",
          "Pengembangan Karakter & Etika",
          "UIGE600007",
          "UIGE600001",
        ],
        credits: 6,
        recommendedSemester: 2,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Terintegrasi UI yang melatih berpikir kritis, kolaborasi lintas disiplin, dan etika.",
      },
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
        code: "CSGE601011",
        shortName: "Matdis 2",
        name: "Matematika Diskret 2",
        aliases: [
          "Matematika Diskret 2",
          "Matematika Diskrit 2",
          "Matdis 2",
          "Matdis2",
          "CSGE601013",
        ],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Relasi rekurensi, teori graf, pohon, jaringan aliran, serta aljabar abstrak dan teori bilangan dasar untuk komputasi.",
      },
      {
        id: "dak",
        code: "CSIM601251",
        shortName: "DAK",
        name: "Dasar-Dasar Arsitektur Komputer",
        aliases: ["Dasar-Dasar Arsitektur Komputer", "DAK"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Representasi data biner, logika digital dasar, organisasi prosesor, hierarki memori, serta arsitektur sistem komputer.",
      },
      {
        id: "psi",
        code: "CSIM601280",
        shortName: "PSI",
        name: "Prinsip-prinsip Sistem Informasi",
        aliases: [
          "Prinsip-prinsip Sistem Informasi",
          "Prinsip-Prinsip Sistem Informasi",
          "Prinsip Sistem Informasi",
          "PSI",
          "CSIM601101",
        ],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Konsep dasar sistem informasi dalam organisasi, proses bisnis, transformasi digital, dan peran strategis TI.",
      },

      // Semester 3 (5)
      {
        id: "pbp",
        code: "CSGE602022",
        shortName: "PBP",
        name: "Pemrograman Berbasis Platform",
        aliases: ["Pemrograman Berbasis Platform", "PBP"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: ["ddp1"],
        description:
          "Pengembangan aplikasi web dan mobile modern berbasis framework, arsitektur MVC/REST, autentikasi, dan deployment.",
      },
      {
        id: "sda",
        code: "CSGE602040",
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
        prerequisites: ["ddp1"],
        description:
          "Analisis kompleksitas, struktur data linier, pohon, graf, hashing, dan algoritma pencarian serta pengurutan.",
      },
      {
        id: "aljabar",
        code: "CSGE602012",
        shortName: "Alin",
        name: "Aljabar Linier",
        aliases: ["Aljabar Linier", "Aljabar Linear", "Alin"],
        credits: 3,
        recommendedSemester: 3,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Sistem persamaan linier, matriks, determinan, ruang vektor, transformasi linier, nilai eigen, dan dekomposisi matriks.",
      },
      {
        id: "pso",
        code: "CSIM602155",
        shortName: "PSO",
        name: "Pengantar Sistem Operasi",
        aliases: ["Pengantar Sistem Operasi", "PSO"],
        credits: 3,
        recommendedSemester: 3,
        category: "wajib_prodi",
        prerequisites: ["dak"],
        description:
          "Konsep inti sistem operasi, manajemen proses, penjadwalan, memori virtual, sistem berkas, dan keamanan dasar OS.",
      },
      {
        id: "pengstat",
        code: "CSIM102113",
        shortName: "Pengstat",
        name: "Pengantar Statistika",
        aliases: ["Pengantar Statistika", "Pengstat"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_prodi",
        prerequisites: ["kalkulus1", "matdis1"],
        description:
          "Statistika deskriptif, teori probabilitas, distribusi sampling, estimasi parameter, uji hipotesis, dan analisis regresi.",
      },

      // Semester 4 (5)
      {
        id: "kppl",
        code: "CSGE602023",
        shortName: "KPPL",
        name: "Pengantar Keamanan Perangkat Lunak",
        aliases: [
          "Pengantar Keamanan Perangkat Lunak",
          "Keamanan Perangkat Lunak",
          "KPPL",
        ],
        credits: 3,
        recommendedSemester: 4,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Kerentanan web dan sistem, OWASP Top 10, secure coding, autentikasi aman, serta analisis ancaman aplikasi.",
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
        prerequisites: ["pbp"],
        description:
          "Prinsip interaksi manusia-komputer, riset pengguna, prototyping antarmuka, heuristik usability, dan evaluasi desain.",
      },
      {
        id: "basdat",
        code: "CSGE602070",
        shortName: "Basdat",
        name: "Basis Data",
        aliases: ["Basis Data", "Basdat"],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_fasilkom",
        prerequisites: ["ddp2"],
        description:
          "Pemodelan ER, skema relasional, normalisasi, query SQL lanjut, indexing, transaksi, dan pengendalian konkurensi.",
      },
      {
        id: "sipa",
        code: "CSIM602263",
        shortName: "SIPA",
        name: "Sistem Informasi Perusahaan dan Akuntansi",
        aliases: ["Sistem Informasi Perusahaan dan Akuntansi", "SIPA"],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["manbis"],
        description:
          "Siklus akuntansi perusahaan, integrasi sistem ERP lintas fungsi bisnis, pengendalian internal, dan pelaporan keuangan.",
      },
      {
        id: "mpti",
        code: "CSIM602281",
        shortName: "MPTI",
        name: "Manajemen Proyek Teknologi Informasi",
        aliases: [
          "Manajemen Proyek Teknologi Informasi",
          "Manajemen Proyek TI",
          "MPTI",
          "Manpro",
          "CSIM602205",
        ],
        credits: 3,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["psi", "manbis"],
        description:
          "Perencanaan cakupan, estimasi biaya dan jadwal, manajemen risiko proyek TI, serta praktik Agile dan PMBOK.",
      },

      // Semester 5 (4)
      {
        id: "apap",
        code: "CSIM603026",
        shortName: "APAP",
        name: "Arsitektur dan Pemrograman Aplikasi Perusahaan",
        aliases: [
          "Arsitektur dan Pemrograman Aplikasi Perusahaan",
          "APAP",
        ],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["sda"],
        description:
          "Perancangan aplikasi enterprise berlapis, integrasi layanan REST/messaging, keamanan aplikasi perusahaan, dan deployment.",
      },
      {
        id: "apsi",
        code: "CSIM603183",
        shortName: "APSI",
        name: "Analisis dan Perancangan Sistem Informasi",
        aliases: [
          "Analisis dan Perancangan Sistem Informasi",
          "Analisis & Perancangan Sistem Informasi",
          "APSI",
          "CSIM602203",
        ],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["basdat", "psi"],
        description:
          "Elisitasi kebutuhan, pemodelan UML, use case, sequence diagram, serta perancangan arsitektur sistem informasi.",
      },
      {
        id: "msi",
        code: "CSIM603182",
        shortName: "MSI",
        name: "Manajemen Sistem Informasi",
        aliases: ["Manajemen Sistem Informasi", "MSI"],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["psi"],
        description:
          "Perencanaan strategis SI/TI, tata kelola informasi organisasi, portofolio aplikasi, dan evaluasi nilai investasi TI.",
      },
      {
        id: "jkd",
        code: "CSIM603154",
        shortName: "JKD",
        name: "Jaringan Komunikasi dan Data",
        aliases: ["Jaringan Komunikasi dan Data", "JKD"],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["pso"],
        description:
          "Komunikasi data, arsitektur protokol TCP/IP, routing, infrastruktur jaringan perusahaan, dan dasar keamanan jaringan.",
      },

      // Semester 6 (3)
      {
        id: "mppi",
        code: "CSGE603091",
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
        description:
          "Perumusan masalah riset sistem informasi, desain survei dan studi kasus, serta penyusunan proposal tugas akhir.",
      },
      {
        id: "kasdad",
        code: "CSGE603130",
        shortName: "KASDAD",
        name: "Kecerdasan Artifisial & Sains Data Dasar",
        aliases: [
          "Kecerdasan Artifisial & Sains Data Dasar",
          "Kecerdasan Artifisial dan Sains Data Dasar",
          "KASDAD",
        ],
        credits: 4,
        recommendedSemester: 6,
        category: "wajib_fasilkom",
        prerequisites: ["pengstat", "aljabar", "sda"],
        description:
          "Pencarian heuristik, representasi pengetahuan, regresi, klasifikasi, clustering, dan alur kerja sains data.",
      },
      {
        id: "propensi",
        code: "CSIM603229",
        shortName: "Propensi",
        name: "Proyek Pengembangan Sistem Informasi",
        aliases: [
          "Proyek Pengembangan Sistem Informasi",
          "Propensi",
          "CSIM603208",
        ],
        credits: 6,
        recommendedSemester: 6,
        category: "wajib_prodi",
        prerequisites: ["sister", "basdat", "apsi", "apap"],
        description:
          "Proyek pengembangan sistem informasi menyeluruh bersama mitra industri dari fase analisis hingga deployment.",
      },

      // Semester 7 (2)
      {
        id: "komas",
        code: "CSGE614093",
        shortName: "Komas",
        name: "Komputer dan Masyarakat",
        aliases: [
          "Komputer dan Masyarakat",
          "Komputer & Masyarakat",
          "Komas",
          "CSGE604092",
        ],
        credits: 3,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Dampak sosial, hukum, privasi, kekayaan intelektual, dan etika profesi teknologi informasi di tengah masyarakat.",
      },
      {
        id: "kp",
        code: "CSGE604097",
        shortName: "KP",
        name: "Kerja Praktik",
        aliases: ["Kerja Praktik", "KP", "CSGE604091"],
        credits: 6,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        description:
          "Magang atau praktik kerja profesional di industri teknologi informasi untuk menerapkan kompetensi analisis dan pengembangan.",
      },

      // Semester 8 (1)
      {
        id: "ta_individu",
        code: "CSGE604099",
        shortName: "TA Individu",
        name: "Tugas Akhir Individu",
        aliases: ["Tugas Akhir Individu", "Tugas Akhir", "Skripsi", "TA"],
        credits: 6,
        recommendedSemester: 8,
        category: "wajib_fasilkom",
        prerequisites: ["mppi"],
        description:
          "Penelitian mandiri atau perancangan solusi sistem informasi strategis di bawah bimbingan dosen sebagai syarat kelulusan.",
      },

      // Pilihan SI (28)
      // Group: Teknologi Informasi (9)
      {
        id: "admin_sis",
        code: "CSIE604274",
        shortName: "AdminSis",
        name: "Administrasi Sistem",
        aliases: ["Administrasi Sistem", "System Administration", "AdminSis"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jkd"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Pengelolaan server Linux, otomasi konfigurasi, manajemen layanan jaringan, pemantauan sistem, dan keamanan operasional.",
      },
      {
        id: "arsitektur_perusahaan",
        code: "CSIE604171",
        shortName: "EA",
        name: "Arsitektur Perusahaan",
        aliases: [
          "Arsitektur Perusahaan",
          "Enterprise Architecture",
          "EA",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["msi"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Perancangan kerangka kerja arsitektur enterprise (TOGAF), keselarasan bisnis dan TI, serta peta jalan transformasi digital.",
      },
      {
        id: "basdat_lanjut",
        code: "CSCE604174",
        shortName: "Basdat Lanjut",
        name: "Basis Data Lanjut",
        aliases: ["Basis Data Lanjut", "Advanced Database"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["basdat"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Optimasi query lanjut, basis data terdistribusi, NoSQL, data warehouse, dan pemrosesan transaksi skala tinggi.",
      },
      {
        id: "bi",
        code: "CSIE604271",
        shortName: "BI",
        name: "Inteligensi Bisnis",
        aliases: ["Inteligensi Bisnis", "Business Intelligence", "BI"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["basdat"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Pemodelan data warehouse, proses ETL, OLAP, dashboard eksekutif, dan analitika pendukung keputusan bisnis.",
      },
      {
        id: "man_infra",
        code: "CSIE604276",
        shortName: "ManInfra",
        name: "Manajemen Infrastruktur",
        aliases: ["Manajemen Infrastruktur", "Infrastructure Management"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jkd", "basdat"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Perencanaan kapasitas pusat data, ketersediaan tinggi, pemulihan bencana, komputasi awan, dan pengelolaan infrastruktur TI.",
      },
      {
        id: "itsm",
        code: "CSIE604378",
        shortName: "ITSM",
        name: "Manajemen Layanan TI",
        aliases: [
          "Manajemen Layanan TI",
          "IT Service Management",
          "ITSM",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jkd"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Kerangka kerja ITIL, desain katalog layanan, SLA, manajemen insiden dan perubahan, serta peningkatan layanan berkelanjutan.",
      },
      {
        id: "ict4d",
        code: "CSIE604279",
        shortName: "ICT4D",
        name: "Pembangunan TIK untuk Negara Berkembang",
        aliases: [
          "Pembangunan TIK untuk Negara Berkembang",
          "ICT4D",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["psi"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Peran teknologi informasi dalam pembangunan sosial ekonomi, inklusi digital, e-government, dan keberlanjutan di negara berkembang.",
      },
      {
        id: "big_data",
        code: "CSIE604273",
        shortName: "Big Data",
        name: "Pengelolaan Data Besar",
        aliases: ["Pengelolaan Data Besar", "Big Data"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        electiveGroup: "Teknologi Informasi",
        description:
          "Arsitektur data skala besar, pemrosesan terdistribusi, data lake, tata kelola kualitas data, dan analitika streaming.",
      },
      {
        id: "tek_mobile",
        code: "CSCE604179",
        shortName: "TekMob",
        name: "Teknologi Mobile",
        aliases: ["Teknologi Mobile", "Mobile Technology", "TekMob"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jkd"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Pengembangan aplikasi perangkat bergerak, manajemen siklus hidup, sensor perangkat, sinkronisasi luring, dan performa UI.",
      },

      // Group: Sistem Informasi & Aplikasi (9)
      {
        id: "analitika_medsos",
        code: "CSIE604284",
        shortName: "AMS",
        name: "Analitika Media Sosial",
        aliases: ["Analitika Media Sosial", "Social Media Analytics", "AMS"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["kasdad"],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Analisis jejaring sosial, penambangan opini dan sentimen, deteksi tren, serta pemanfaatan data media sosial untuk wawasan bisnis.",
      },
      {
        id: "aspek_legal",
        code: "CSIE604186",
        shortName: "Aspek Legal",
        name: "Aspek Legal Keamanan Informasi dan SI/TI",
        aliases: ["Aspek Legal Keamanan Informasi dan SI/TI", "Aspek Legal"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Regulasi pelindungan data pribadi, hukum siber, kepatuhan standar keamanan informasi, kontrak TI, dan hak kekayaan intelektual.",
      },
      {
        id: "audit_si",
        code: "CSIE604181",
        shortName: "Audit SI",
        name: "Dasar-dasar Audit SI",
        aliases: ["Dasar-dasar Audit SI", "Audit SI"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jkd", "psi", "basdat"],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Metodologi audit sistem informasi berbasis risiko, evaluasi pengendalian umum dan aplikasi, serta pelaporan temuan audit.",
      },
      {
        id: "cyber_strategis",
        code: "CSIE604183",
        shortName: "Cyber Strategis",
        name: "Keamanan Siber Level Strategis Perusahaan",
        aliases: [
          "Keamanan Siber Level Strategis Perusahaan",
          "Keamanan Siber Strategis",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["msi"],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Manajemen risiko keamanan siber, kerangka ISO 27001/NIST, kesinambungan bisnis, dan tata kelola ketahanan siber korporasi.",
      },
      {
        id: "man_pengetahuan",
        code: "CSIE604180",
        shortName: "KM",
        name: "Manajemen Pengetahuan",
        aliases: ["Manajemen Pengetahuan", "Knowledge Management", "KM"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Akuisisi, kodifikasi, berbagi, dan pemanfaatan pengetahuan organisasi menggunakan portal kolaboratif dan budaya belajar.",
      },
      {
        id: "pemasaran_digital",
        code: "CSCE604180",
        shortName: "Digital Mktg",
        name: "Pemasaran Media Digital",
        aliases: ["Pemasaran Media Digital", "Digital Marketing"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Strategi pemasaran digital, optimasi mesin pencari, analitika konversi, periklanan terprogram, dan pengukuran kampanye.",
      },
      {
        id: "sisdm",
        code: "CSIE604285",
        shortName: "SISDM",
        name: "Sistem Informasi Sumber Daya Manusia",
        aliases: [
          "Sistem Informasi Sumber Daya Manusia",
          "HRIS",
          "SISDM",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sipa"],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Otomasi proses SDM, pengelolaan talenta, penggajian, analitika tenaga kerja, dan integrasi HRIS dengan sistem perusahaan.",
      },
      {
        id: "tata_kelola",
        code: "CSIE604182",
        shortName: "TKTI",
        name: "Tata Kelola SI/TI",
        aliases: [
          "Tata Kelola SI/TI",
          "Tata Kelola TI",
          "IT Governance",
          "TKTI",
          "CSIM603207",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["msi"],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Kerangka COBIT, pengambilan keputusan TI, manajemen risiko dan kepatuhan, serta penyelarasan kinerja TI dengan sasaran bisnis.",
      },
      {
        id: "topik_si",
        code: "CSIE604080",
        shortName: "Topsus SI",
        name: "Topik Khusus SI",
        aliases: ["Topik Khusus SI", "Topsus SI"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        electiveGroup: "Sistem Informasi & Aplikasi",
        description:
          "Eksplorasi topik mutakhir di bidang sistem informasi, transformasi digital, dan tata kelola TI bersama akademisi maupun praktisi.",
      },

      // Group: Sistem Perusahaan (5)
      {
        id: "edagang",
        code: "CSIE604160",
        shortName: "E-Dagang",
        name: "E-dagang",
        aliases: ["E-dagang", "E-Dagang", "E-Commerce"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        electiveGroup: "Sistem Perusahaan",
        description:
          "Model bisnis perdagangan elektronik, sistem pembayaran digital, logistik omnichannel, serta keamanan dan kepercayaan transaksi.",
      },
      {
        id: "ehealth",
        code: "CSIE604161",
        shortName: "E-Health",
        name: "Kesehatan Elektronik",
        aliases: ["Kesehatan Elektronik", "E-Health", "e-Health"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sipa"],
        electiveGroup: "Sistem Perusahaan",
        description:
          "Sistem informasi rumah sakit, rekam medis elektronik, interoperabilitas data kesehatan (HL7/FHIR), dan telemedisin.",
      },
      {
        id: "crm",
        code: "CSIE604163",
        shortName: "CRM",
        name: "Manajemen Hubungan Pelanggan",
        aliases: ["Manajemen Hubungan Pelanggan", "CRM"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sipa"],
        electiveGroup: "Sistem Perusahaan",
        description:
          "Strategi CRM analitik dan operasional, segmentasi pelanggan, retensi, otomasi penjualan, serta pemetaan perjalanan pelanggan.",
      },
      {
        id: "bpm",
        code: "CSIE604262",
        shortName: "BPM",
        name: "Manajemen Proses Bisnis",
        aliases: ["Manajemen Proses Bisnis", "Business Process Management", "BPM"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["apsi"],
        electiveGroup: "Sistem Perusahaan",
        description:
          "Pemodelan BPMN, analisis kinerja proses, process mining, otomasi alur kerja, dan rekayasa ulang proses bisnis.",
      },
      {
        id: "scm",
        code: "CSIE604165",
        shortName: "SCM",
        name: "Manajemen Rantai Suplai",
        aliases: [
          "Manajemen Rantai Suplai",
          "Supply Chain Management",
          "SCM",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sipa"],
        electiveGroup: "Sistem Perusahaan",
        description:
          "Integrasi aliran material, informasi, dan keuangan rantai pasok, perencanaan permintaan, pengadaan, serta logistik digital.",
      },

      // Group: Arsitektur & Infrastruktur (2)
      {
        id: "forensik_digital",
        code: "CSCE604156",
        shortName: "Forensik",
        name: "Forensik Digital",
        aliases: ["Forensik Digital", "Digital Forensics"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jkd"],
        electiveGroup: "Arsitektur & Infrastruktur",
        description:
          "Akuisisi bukti digital, analisis sistem berkas, forensik memori dan jaringan, serta rantai penjagaan barang bukti.",
      },
      {
        id: "ethical_hacking",
        code: "CSCE604258",
        shortName: "Ethical Hacking",
        name: "Peretasan secara Etis",
        aliases: ["Peretasan secara Etis", "Ethical Hacking"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["ddp1"],
        electiveGroup: "Arsitektur & Infrastruktur",
        description:
          "Metodologi pengujian penetrasi, pengintaian jaringan, analisis eksploitasi sistem, dan pelaporan kerentanan secara etis.",
      },

      // Group: Komputasi & Algoritma (1)
      {
        id: "kripto",
        code: "CSCE604243",
        shortName: "Kripto",
        name: "Kriptografi dan Keamanan Informasi",
        aliases: [
          "Kriptografi dan Keamanan Informasi",
          "Kriptografi & Keamanan Informasi",
          "Kripto",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["matdis1", "matdis2", "jkd"],
        electiveGroup: "Komputasi & Algoritma",
        description:
          "Kriptografi simetris, kunci publik, fungsi hash, tanda tangan digital, protokol pertukaran kunci, dan keamanan informasi.",
      },

      // Group: Kepribadian & Keterampilan Berkarya (1)
      {
        id: "kwu_si",
        code: "CSIE604290",
        shortName: "KWU SI/TI",
        name: "Kewirausahaan SI/TI",
        aliases: ["Kewirausahaan SI/TI", "Technopreneurship"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        electiveGroup: "Kepribadian & Keterampilan Berkarya",
        description:
          "Pengembangan ide bisnis berbasis sistem informasi, validasi pelanggan, model bisnis digital, dan strategi peluncuran usaha.",
      },

      // Group: Lainnya (1)
      {
        id: "produk_digital",
        code: "CSCE6042780",
        shortName: "Produk Digital",
        name: "Pengelolaan Produk Digital",
        aliases: ["Pengelolaan Produk Digital", "Digital Product Management"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: [],
        electiveGroup: "Lainnya",
        description:
          "Penemuan produk, penyusunan peta jalan, prioritisasi fitur, metrik pertumbuhan produk digital, dan kolaborasi lintas fungsi.",
      },
    ],
  },

  ai: {
    key: "ai",
    name: "S1 Kecerdasan Artifisial",
    shortName: "Kecerdasan Artifisial",
    targetCredits: 144,
    courses: [
      // Semester 1 (6)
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
        id: "kaluni",
        code: "CSAM601011",
        shortName: "Kaluni",
        name: "Kalkulus Univariat",
        aliases: ["Kalkulus Univariat", "Kaluni", "Kalkulus 1"],
        credits: 4,
        recommendedSemester: 1,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Limit, kontinuitas, turunan, optimisasi fungsi satu peubah, integral tentu dan tak tentu, serta deret untuk pemodelan AI.",
      },
      {
        id: "lsd",
        code: "CSAM601010",
        shortName: "LSD",
        name: "Logika dan Struktur Diskret",
        aliases: ["Logika dan Struktur Diskret", "Logika & Struktur Diskret", "LSD"],
        credits: 4,
        recommendedSemester: 1,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Logika proposisional dan predikat, metode pembuktian, relasi, fungsi, induksi, teori graf, dan kombinatorika dasar.",
      },
      {
        id: "agama",
        code: "UIGE600004",
        shortName: "Agama",
        name: "MPK Agama",
        aliases: ["MPK Agama", "Agama", "Pendidikan Agama", "UIGE600010"],
        credits: 2,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Agama UI untuk membangun integritas moral, spiritualitas, dan toleransi.",
      },
      {
        id: "ept",
        code: "EPT",
        shortName: "EPT",
        name: "EPT (English Proficiency Test)",
        aliases: [
          "EPT",
          "EPT UI",
          "English Proficiency Test",
          "MPK Bahasa Inggris",
          "MPK B. Inggris",
          "Bahasa Inggris",
          "Bahasa Inggris Akademik",
          "B. Inggris",
          "UIGE600003",
          "UIGE600002",
        ],
        credits: 2,
        recommendedSemester: 1,
        category: "wajib_ui",
        prerequisites: [],
        isEpt: true,
        description:
          "Tes kecakapan bahasa Inggris UI khusus mahasiswa baru Semester 1. Bukan mata kuliah reguler: statusnya cukup ditandai sudah/belum selesai dengan huruf mutu langsung (A, A-, B+, dst.) tanpa skor numerik, dan menyumbang 2 SKS.",
      },
      {
        id: "struklin",
        code: "CSAM601012",
        shortName: "Struklin",
        name: "Struktur Linear",
        aliases: ["Struktur Linear", "Struktur Linier", "Struklin", "Aljabar Linier"],
        credits: 4,
        recommendedSemester: 1,
        category: "wajib_prodi",
        prerequisites: [],
        description:
          "Vektor, matriks, sistem persamaan linier, ruang vektor, nilai eigen, SVD, dan dekomposisi matriks untuk pemelajaran mesin.",
      },

      // Semester 2 (5)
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
        id: "dpka",
        code: "CSAM601022",
        shortName: "DPKA",
        name: "Desain Produk Kecerdasan Artifisial",
        aliases: ["Desain Produk Kecerdasan Artifisial", "DPKA"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_prodi",
        prerequisites: ["ddp1"],
        description:
          "Perancangan produk berbasis AI yang berpusat pada manusia, validasi kebutuhan pengguna, prototyping, dan interaksi manusia-AI.",
      },
      {
        id: "mpkt",
        code: "UIGE600007",
        shortName: "MPKT",
        name: "MPK Terintegrasi",
        aliases: [
          "MPK Terintegrasi",
          "MPKT",
          "Pengembangan Karakter & Etika",
          "UIGE600001",
          "UIGE600006",
        ],
        credits: 6,
        recommendedSemester: 2,
        category: "wajib_ui",
        prerequisites: [],
        description:
          "Mata Kuliah Pengembangan Kepribadian Terintegrasi UI yang melatih berpikir kritis, kolaborasi lintas disiplin, dan etika.",
      },
      {
        id: "probstat",
        code: "CSAM601014",
        shortName: "Probstat",
        name: "Probabilitas dan Statistika",
        aliases: ["Probabilitas dan Statistika", "Probabilitas & Statistika", "Probstat"],
        credits: 3,
        recommendedSemester: 2,
        category: "wajib_prodi",
        prerequisites: ["lsd"],
        softPrerequisites: ["kaluni"],
        description:
          "Ruang peluang, distribusi diskret dan kontinu, ekspektasi, estimasi statistik, dan pengujian hipotesis untuk pemodelan stokastik.",
      },
      {
        id: "sda",
        code: "CSGE602040",
        shortName: "SDA",
        name: "Struktur Data dan Algoritma",
        aliases: [
          "Struktur Data dan Algoritma",
          "Struktur Data & Algoritma",
          "SDA",
        ],
        credits: 4,
        recommendedSemester: 2,
        category: "wajib_fasilkom",
        prerequisites: ["ddp1"],
        description:
          "Analisis kompleksitas, linked list, stack, queue, tree, heap, hashing, graf, dan algoritma pencarian serta pengurutan.",
      },

      // Semester 3 (5)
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
        id: "kalmul",
        code: "CSAM602013",
        shortName: "Kalmul",
        name: "Kalkulus Multivariat",
        aliases: ["Kalkulus Multivariat", "Kalmul"],
        credits: 3,
        recommendedSemester: 3,
        category: "wajib_prodi",
        prerequisites: ["kaluni"],
        softPrerequisites: ["struklin"],
        description:
          "Fungsi peubah banyak, gradien, matriks Jacobian dan Hessian, aturan rantai multivariat, dan pengali Lagrange.",
      },
      {
        id: "pakso",
        code: "CSAM602150",
        shortName: "PAKSO",
        name: "Pengantar Arsitektur Komputer dan Sistem Operasi",
        aliases: [
          "Pengantar Arsitektur Komputer dan Sistem Operasi",
          "PAKSO",
        ],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_prodi",
        prerequisites: ["ddp1"],
        description:
          "Organisasi CPU dan memori, akselerator komputasi, proses dan konkurensi, penjadwalan, serta manajemen sumber daya OS.",
      },
      {
        id: "rpp",
        code: "CSAM602131",
        shortName: "RPP",
        name: "Representasi Pengetahuan dan Penalaran",
        aliases: [
          "Representasi Pengetahuan dan Penalaran",
          "Knowledge Representation and Reasoning",
          "RPP",
        ],
        credits: 3,
        recommendedSemester: 3,
        category: "wajib_prodi",
        prerequisites: ["lsd"],
        description:
          "Logika formal, ontologi, graf pengetahuan, penalaran deduktif dan probabilistik, serta sistem berbasis aturan.",
      },
      {
        id: "sdpm",
        code: "CSAM602130",
        shortName: "SDPM",
        name: "Sains Data dan Pemelajaran Mesin",
        aliases: ["Sains Data dan Pemelajaran Mesin", "SDPM"],
        credits: 4,
        recommendedSemester: 3,
        category: "wajib_prodi",
        prerequisites: ["struklin", "probstat", "sda"],
        description:
          "Eksplorasi data, rekayasa fitur, algoritma pemelajaran terawasi dan tak terawasi, validasi silang, dan metrik evaluasi model.",
      },

      // Semester 4 (5)
      {
        id: "pemdal",
        code: "CSAM602232",
        shortName: "Pemdal",
        name: "Pemelajaran Dalam",
        aliases: ["Pemelajaran Dalam", "Deep Learning", "Pemdal"],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["sdpm", "sda"],
        description:
          "Arsitektur neural network mendalam, backpropagation, CNN, RNN, mekanisme atensi, Transformer, dan regularisasi.",
      },
      {
        id: "penopt",
        code: "CSAM602241",
        shortName: "Penopt",
        name: "Pencarian dan Optimisasi",
        aliases: ["Pencarian dan Optimisasi", "Search and Optimization", "Penopt"],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["kalmul", "sda"],
        description:
          "Pencarian heuristik, optimisasi konveks, penurunan gradien stokastik, optimisasi kombinatorial, dan metaheuristik.",
      },
      {
        id: "pengkom",
        code: "CSAM602233",
        shortName: "Pengkom",
        name: "Penglihatan Komputer",
        aliases: ["Penglihatan Komputer", "Computer Vision", "Pengkom"],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["sdpm", "sda"],
        description:
          "Pemrosesan citra, fitur visual, klasifikasi dan deteksi objek, segmentasi semantik, serta pemahaman adegan visual.",
      },
      {
        id: "roska",
        code: "CSAM602251",
        shortName: "ROSKA",
        name: "Rekayasa dan Operasi Sistem Kecerdasan Artifisial",
        aliases: [
          "Rekayasa dan Operasi Sistem Kecerdasan Artifisial",
          "ROSKA",
          "MLOps",
        ],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["dpka", "pakso"],
        softPrerequisites: ["sdpm"],
        description:
          "Arsitektur sistem AI produksi, MLOps, versioning data dan model, deployment layanan inferensi, serta pemantauan drift.",
      },
      {
        id: "rekdat",
        code: "CSAM602271",
        shortName: "Rekdat",
        name: "Rekayasa Data",
        aliases: ["Rekayasa Data", "Data Engineering", "Rekdat"],
        credits: 4,
        recommendedSemester: 4,
        category: "wajib_prodi",
        prerequisites: ["basdat", "sdpm"],
        description:
          "Pipeline ETL/ELT, pemrosesan data terdistribusi, data lakehouse, orkestrasi alur data, dan penjaminan kualitas data.",
      },

      // Semester 5 (5)
      {
        id: "eka",
        code: "CSAM603090",
        shortName: "EKA",
        name: "Etika Kecerdasan Artifisial",
        aliases: ["Etika Kecerdasan Artifisial", "AI Ethics", "EKA"],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: [],
        softPrerequisites: ["roska"],
        description:
          "Keadilan algoritmik, transparansi dan keterjelasan (XAI), privasi data, akuntabilitas, serta tata kelola AI yang bertanggung jawab.",
      },
      {
        id: "jsk",
        code: "CSAM603152",
        shortName: "JSK",
        name: "Jaringan Sistem Komputer",
        aliases: ["Jaringan Sistem Komputer", "JSK"],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["pakso"],
        description:
          "Protokol komunikasi jaringan, sistem terdistribusi, komputasi klaster untuk pelatihan model, dan keamanan jaringan.",
      },
      {
        id: "kag",
        code: "CSAM603135",
        shortName: "KAG",
        name: "Kecerdasan Artifisial Generatif",
        aliases: ["Kecerdasan Artifisial Generatif", "Generative AI", "KAG"],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["pemdal"],
        softPrerequisites: ["roska"],
        description:
          "Model generatif mendalam, VAE, GAN, model difusi, large language models (LLM), fine-tuning, dan RAG.",
      },
      {
        id: "mppi",
        code: "CSGE603091",
        shortName: "MPPI",
        name: "Metodologi Penelitian dan Penulisan Ilmiah",
        aliases: [
          "Metodologi Penelitian dan Penulisan Ilmiah",
          "Metodologi Penelitian & Penulisan Ilmiah",
          "MPPI",
        ],
        credits: 3,
        recommendedSemester: 5,
        category: "wajib_fasilkom",
        prerequisites: [],
        minSemester: 5,
        description:
          "Perumusan masalah riset kecerdasan artifisial, studi literatur sistematis, desain eksperimen, dan penyusunan proposal tugas akhir.",
      },
      {
        id: "pbm",
        code: "CSAM603134",
        shortName: "PBM",
        name: "Pengolahan Bahasa Manusia",
        aliases: [
          "Pengolahan Bahasa Manusia",
          "Natural Language Processing",
          "PBM",
          "NLP",
        ],
        credits: 4,
        recommendedSemester: 5,
        category: "wajib_prodi",
        prerequisites: ["pemdal"],
        description:
          "Pemodelan bahasa neural, representasi kata dan konteks, pemahaman bahasa alami, penerjemahan mesin, dan sistem dialog.",
      },

      // Semester 6 (1)
      {
        id: "pppk",
        code: "CSAM603223",
        shortName: "PPPK",
        name: "Proyek Pengembangan Produk Kecerdasan Artifisial",
        aliases: [
          "Proyek Pengembangan Produk Kecerdasan Artifisial",
          "PPPK",
        ],
        credits: 6,
        recommendedSemester: 6,
        category: "wajib_prodi",
        prerequisites: ["roska", "jsk"],
        softPrerequisites: ["eka", "kag", "rekdat"],
        description:
          "Proyek kolaboratif ujung-ke-ujung dalam merancang, melatih, mengevaluasi, dan menerapkan produk AI untuk permasalahan nyata.",
      },

      // Semester 7 (2)
      {
        id: "kp",
        code: "CSGE604097",
        shortName: "KP",
        name: "Kerja Praktik",
        aliases: ["Kerja Praktik", "KP", "CSGE604091"],
        credits: 6,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        minCredits: 97,
        description:
          "Magang atau praktik kerja profesional di industri teknologi untuk menerapkan rekayasa kecerdasan artifisial dan sains data.",
      },
      {
        id: "komas",
        code: "CSGE614093",
        shortName: "Komas",
        name: "Komputer dan Masyarakat",
        aliases: [
          "Komputer dan Masyarakat",
          "Komputer & Masyarakat",
          "Komas",
          "CSGE604092",
        ],
        credits: 3,
        recommendedSemester: 7,
        category: "wajib_fasilkom",
        prerequisites: [],
        minSemester: 7,
        description:
          "Dampak sosial, hukum, privasi, kekayaan intelektual, dan etika profesi teknologi informasi dan AI di tengah masyarakat.",
      },

      // Semester 8 (2)
      {
        id: "ta_individu",
        code: "CSGE604099",
        shortName: "TA Individu",
        name: "Tugas Akhir Individu",
        aliases: ["Tugas Akhir Individu", "Tugas Akhir", "Skripsi", "TA"],
        credits: 6,
        recommendedSemester: 8,
        category: "wajib_fasilkom",
        prerequisites: ["mppi"],
        description:
          "Penelitian mandiri atau pengembangan sistem AI inovatif secara individu di bawah bimbingan dosen sebagai syarat kelulusan sarjana.",
      },
      {
        id: "ta_kelompok",
        code: "CSGE604098",
        shortName: "TA Kelompok",
        name: "Tugas Akhir Proyek Kelompok",
        aliases: [
          "Tugas Akhir Proyek Kelompok",
          "TA Proyek Kelompok",
          "TA Kelompok",
        ],
        credits: 4,
        recommendedSemester: 8,
        category: "wajib_fasilkom",
        prerequisites: ["mppi"],
        description:
          "Proyek tugas akhir kolaboratif berbasis tim untuk merancang, mengimplementasikan, dan mengevaluasi solusi kecerdasan artifisial.",
      },

      // Pilihan AI (15)
      // Group: Pengolahan Informasi Cerdas (12)
      {
        id: "ads",
        code: "CSAE604236",
        shortName: "ADS",
        name: "Analitika Data Sosial",
        aliases: ["Analitika Data Sosial", "Social Data Analytics", "ADS"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["pbm"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Analisis teks dan jejaring sosial skala besar, pemodelan opini publik, difusi informasi, dan deteksi disinformasi.",
      },
      {
        id: "graf_pengetahuan",
        code: "CSAE604131",
        shortName: "KG",
        name: "Graf Pengetahuan",
        aliases: ["Graf Pengetahuan", "Knowledge Graph", "KG"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["basdat", "rpp"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Konstruksi graf pengetahuan, penyematan graf (knowledge graph embedding), penalaran neuro-simbolik, dan integrasi dengan LLM.",
      },
      {
        id: "ka_tepi",
        code: "CSAE604034",
        shortName: "Edge AI",
        name: "Kecerdasan Artifisial Tepi",
        aliases: ["Kecerdasan Artifisial Tepi", "Edge AI"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["jsk", "roska"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Kompresi model (quantization, pruning, distillation) serta penerapan inferensi AI hemat daya pada perangkat tepi dan IoT.",
      },
      {
        id: "pmg",
        code: "CSEA604031",
        shortName: "Graph ML",
        name: "Pemelajaran Mesin Graf",
        aliases: ["Pemelajaran Mesin Graf", "Graph Machine Learning", "GNN"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["pemdal", "penopt"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Graph Neural Networks (GNN), message passing, representasi node dan graf, prediksi tautan, serta aplikasi pada data relasional.",
      },
      {
        id: "pmk",
        code: "CSAE604030",
        shortName: "PMK",
        name: "Pemelajaran Mesin Klasik",
        aliases: ["Pemelajaran Mesin Klasik", "Classical Machine Learning"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["penopt", "sdpm"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Fondasi matematis metode kernel, SVM, model probabilistik grafis, metode ensemble, dan teori generalisasi statistik.",
      },
      {
        id: "rl",
        code: "CSAE604233",
        shortName: "RL",
        name: "Pemelajaran Penguatan",
        aliases: [
          "Pemelajaran Penguatan",
          "Reinforcement Learning",
          "RL",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sdpm", "penopt", "pemdal"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Markov Decision Processes, Q-learning, policy gradient, actor-critic, dan deep reinforcement learning untuk pengambilan keputusan berurutan.",
      },
      {
        id: "pbl",
        code: "CSAE604032",
        shortName: "PBL",
        name: "Pemrosesan Bahasa Lisan",
        aliases: ["Pemrosesan Bahasa Lisan", "Speech Processing", "PBL"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["pemdal", "pbm"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Pemodelan akustik mendalam, pengenalan wicara end-to-end, sintesis suara neural, dan dialog berbasis suara.",
      },
      {
        id: "penambangan_data",
        code: "CSAE604037",
        shortName: "Data Mining",
        name: "Penambangan Data",
        aliases: ["Penambangan Data", "Data Mining"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["basdat", "sdpm"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Penemuan pola asosiasi, klastering skala besar, deteksi anomali, dan ekstraksi pengetahuan dari himpunan data masif.",
      },
      {
        id: "peramalan",
        code: "CSAE604033",
        shortName: "Peramalan",
        name: "Peramalan Kuantitatif",
        aliases: ["Peramalan Kuantitatif", "Quantitative Forecasting"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sdpm"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Analisis deret waktu (ARIMA, state-space), model deret waktu neural, serta evaluasi ketidakpastian peramalan.",
      },
      {
        id: "robotika",
        code: "CSAE604232",
        shortName: "Robotika",
        name: "Robotika",
        aliases: ["Robotika", "Robotics"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sdpm", "pakso"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Kinematika, persepsi sensorik, lokalisasi, pemetaan (SLAM), dan kontrol cerdas pada sistem robotika otonom.",
      },
      {
        id: "tbi",
        code: "CSAE604135",
        shortName: "TBI / IR",
        name: "Temu-Balik Informasi",
        aliases: [
          "Temu-Balik Informasi",
          "Temu-balik Informasi",
          "Information Retrieval",
          "TBI",
        ],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["pemdal"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Pengindeksan, dense retrieval, neural ranking, sistem rekomendasi, serta evaluasi sistem temu-balik informasi modern.",
      },
      {
        id: "visdat",
        code: "CSAE604035",
        shortName: "Visdat",
        name: "Visualisasi Data dan Informasi",
        aliases: [
          "Visualisasi Data dan Informasi",
          "Data Visualization",
          "Visdat",
        ],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["dpka", "sdpm"],
        electiveGroup: "Pengolahan Informasi Cerdas",
        description:
          "Prinsip persepsi visual, perancangan grafik interaktif, visualisasi data berdimensi tinggi, dan storytelling analitik.",
      },

      // Group: Pemrograman & Rekayasa Perangkat Lunak (1)
      {
        id: "pemlog",
        code: "CSAE604222",
        shortName: "Pemlog",
        name: "Pemrograman Logika",
        aliases: ["Pemrograman Logika", "Logic Programming", "Pemlog"],
        credits: 4,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["ddp1", "rpp"],
        electiveGroup: "Pemrograman & Rekayasa Perangkat Lunak",
        description:
          "Pemrograman deklaratif berbasis logika predikat, unifikasi, resolusi, answer set programming, dan pemecahan kendala.",
      },

      // Group: Komputasi & Algoritma (1)
      {
        id: "bioinfo",
        code: "CSAE604240",
        shortName: "Bioinfo",
        name: "Bioinformatika",
        aliases: ["Bioinformatika", "Bioinformatics"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["sdpm", "sda", "pemdal"],
        electiveGroup: "Komputasi & Algoritma",
        description:
          "Algoritma genomik, analisis sekuens dan struktur protein berbasis deep learning, serta pemodelan data biomedis.",
      },

      // Group: Teknologi Informasi (1)
      {
        id: "basdat_ka",
        code: "CSAE604070",
        shortName: "Basdat KA",
        name: "Basis Data Kecerdasan Artifisial",
        aliases: ["Basis Data Kecerdasan Artifisial", "Vector Database"],
        credits: 3,
        recommendedSemester: 6,
        category: "pilihan",
        prerequisites: ["basdat", "rekdat"],
        electiveGroup: "Teknologi Informasi",
        description:
          "Basis data vektor, pengindeksan kesamaan semantik (ANN/HNSW), manajemen fitur skala produksi, dan penyimpanan untuk beban kerja AI.",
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
    normalized.includes("kecerdasan artifisial") ||
    normalized.includes("artificial intelligence") ||
    /\bai\b/.test(normalized)
  ) {
    return "ai";
  }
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

const PASSING_LETTER_GRADES = new Set([
  "A",
  "A-",
  "B+",
  "B",
  "B-",
  "C+",
  "C",
]);

const FAILED_LETTER_GRADES = new Set(["D", "E"]);

function normalizeLetterGrade(
  letterGrade: string | null | undefined
): string {
  return (letterGrade ?? "").trim().toUpperCase();
}

export function isPassingLetterGrade(
  letterGrade: string | null | undefined
): boolean {
  return PASSING_LETTER_GRADES.has(normalizeLetterGrade(letterGrade));
}

export function isFailedLetterGrade(
  letterGrade: string | null | undefined
): boolean {
  return FAILED_LETTER_GRADES.has(normalizeLetterGrade(letterGrade));
}

export function getCourseOfferedTerm(
  course: Pick<CurriculumCourse, "code" | "recommendedSemester" | "category">
): OfferedTerm {
  if (course.code.startsWith("UIGE") || course.code === "CSGE603130") {
    return "both";
  }

  let inferred: OfferedTerm = "both";
  if (course.code.length >= 8) {
    const termChar = course.code[7];
    if (termChar === "0") inferred = "both";
    else if (termChar === "1") inferred = "odd";
    else if (termChar === "2") inferred = "even";
  }

  if (course.category !== "pilihan") {
    if (
      (inferred === "odd" && course.recommendedSemester % 2 === 0) ||
      (inferred === "even" && course.recommendedSemester % 2 === 1)
    ) {
      return "both";
    }
  }

  return inferred;
}

export function isOfferedInSemester(
  term: OfferedTerm,
  semester: number
): boolean {
  if (term === "both") return true;
  return semester % 2 === 1 ? term === "odd" : term === "even";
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
  const prefixMatch = working.match(/^([A-Z]{2,5}\d{5,7})\s*[-:]\s*(.+)$/i);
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
  const passedPast =
    !course.isCurrentSemester && !isFailedLetterGrade(course.letterGrade);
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
    const normTitle = normalizeCourseTitle(cleanedTitle);

    // Guard legacy CSGE601011 (old Kalkulus 1 code vs new Matdis 2 code)
    const isLegacyKalkulusWithMatdis2Code =
      curriculumCourse.id === "matdis2" &&
      (normAccountCode === "CSGE601011" || extractedCode === "CSGE601011") &&
      normTitle.spaced.includes("kalkulus");
    if (isLegacyKalkulusWithMatdis2Code) continue;

    const codeMatches =
      (normAccountCode.length >= 2 && targetCodes.has(normAccountCode)) ||
      (extractedCode !== null && targetCodes.has(extractedCode));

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

function getAllPrereqIds(course: CurriculumCourse): string[] {
  if (!course.softPrerequisites || course.softPrerequisites.length === 0) {
    return course.prerequisites;
  }
  return [...course.prerequisites, ...course.softPrerequisites];
}

export function evaluateCurriculum(
  options: EvaluateCurriculumOptions
): CurriculumEvaluationResult {
  const { catalog, accountCourses } = options;
  const currentSemester = Math.min(
    8,
    Math.max(1, options.currentSemester ?? inferCurrentSemester(accountCourses))
  );
  const targetSemester = Math.min(8, currentSemester + 1);
  const manualCompletedSet = toStringSet(options.manualCompletedIds);
  const plannedSodokSet = toStringSet(options.plannedSodokIds);
  const deferredCompulsorySet = toStringSet(options.deferredCompulsoryIds);

  // Build reverse dependency map (courseId -> courses that directly require courseId via hard or soft prereqs)
  const unlocksMap = new Map<string, string[]>();
  for (const course of catalog.courses) {
    unlocksMap.set(course.id, []);
  }
  for (const course of catalog.courses) {
    for (const prereqId of getAllPrereqIds(course)) {
      const list = unlocksMap.get(prereqId);
      if (list && !list.includes(course.id)) {
        list.push(course.id);
      }
    }
  }

  // Pass 1: match account courses & determine completed, everTakenPast, failedPast, taking, and atRiskTaking state
  const matchedById = new Map<string, Course | null>();
  const completedIds = new Set<string>();
  const everTakenPastIds = new Set<string>();
  const failedPastIds = new Set<string>();
  const takingIds = new Set<string>();
  const atRiskTakingIds = new Set<string>();

  let completedCredits = 0;
  let takingCredits = 0;

  for (const course of catalog.courses) {
    const matched = matchAccountCourse(course, accountCourses);
    matchedById.set(course.id, matched);

    const isManuallyCompleted = manualCompletedSet.has(course.id);
    const isAccountFailed =
      matched !== null &&
      !matched.isCurrentSemester &&
      isFailedLetterGrade(matched.letterGrade);
    const isAccountCompleted =
      matched !== null && !matched.isCurrentSemester && !isAccountFailed;
    const isAccountEverTakenPast =
      matched !== null && !matched.isCurrentSemester;
    const isAccountTaking =
      matched !== null && matched.isCurrentSemester && !isManuallyCompleted;

    if (isManuallyCompleted || isAccountCompleted) {
      completedIds.add(course.id);
      everTakenPastIds.add(course.id);
      completedCredits += matched?.credits ?? course.credits;
    } else {
      if (isAccountEverTakenPast) {
        everTakenPastIds.add(course.id);
      }
      if (isAccountFailed) {
        failedPastIds.add(course.id);
      }
      if (isAccountTaking) {
        takingIds.add(course.id);
        takingCredits += matched?.credits ?? course.credits;
        if (matched && isFailedLetterGrade(matched.letterGrade)) {
          atRiskTakingIds.add(course.id);
        }
      }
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
    } else if (!isFailedLetterGrade(accountCourse.letterGrade)) {
      completedCredits += accountCourse.credits;
    }
  }

  const creditsAfterCurrentSemester = completedCredits + takingCredits;

  // Pass 2: evaluate hard/soft prerequisites, term parity, minCredits, minSemester, and status for every catalog course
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

  let sodokCount = 0;
  let availableCount = 0;
  let lockedCount = 0;
  let plannedSodokCredits = 0;
  let plannedSodokCount = 0;
  let nextSemesterCompulsoryCredits = 0;
  let deferredCompulsoryCredits = 0;
  const activePlannedSodokIds = new Set<string>();

  for (const course of catalog.courses) {
    // EPT is a Semester-1 status item, not a regular course tile.
    if (course.isEpt) continue;
    const matchedAccountCourse = matchedById.get(course.id) ?? null;
    const isManuallyCompleted = manualCompletedSet.has(course.id);
    const isCompleted = completedIds.has(course.id);
    const isTaking = takingIds.has(course.id);

    const metPrereqIds: string[] = [];
    const takingPrereqIds: string[] = [];
    const missingPrereqIds: string[] = [];
    const atRiskPrereqIds: string[] = [];
    const failedPrereqIds: string[] = [];

    for (const prereqId of course.prerequisites) {
      if (completedIds.has(prereqId)) {
        metPrereqIds.push(prereqId);
      } else if (takingIds.has(prereqId)) {
        takingPrereqIds.push(prereqId);
        if (atRiskTakingIds.has(prereqId)) {
          atRiskPrereqIds.push(prereqId);
        }
      } else {
        missingPrereqIds.push(prereqId);
        if (failedPastIds.has(prereqId)) {
          failedPrereqIds.push(prereqId);
        }
      }
    }

    const metSoftPrereqIds: string[] = [];
    const takingSoftPrereqIds: string[] = [];
    const missingSoftPrereqIds: string[] = [];

    for (const softId of course.softPrerequisites ?? []) {
      if (completedIds.has(softId) || everTakenPastIds.has(softId)) {
        metSoftPrereqIds.push(softId);
      } else if (takingIds.has(softId)) {
        takingSoftPrereqIds.push(softId);
      } else {
        missingSoftPrereqIds.push(softId);
      }
    }

    const requiredCredits = course.minCredits ?? 0;
    const missingMinCredits = Math.max(0, requiredCredits - completedCredits);
    const missingMinSemester = Boolean(
      course.minSemester && currentSemester < course.minSemester
    );

    const isNextSemesterCompulsory =
      course.category !== "pilihan" &&
      course.recommendedSemester === targetSemester &&
      currentSemester < 8;
    const isSem6PlusCourse =
      course.recommendedSemester >= NO_SODOK_MIN_SEMESTER;
    const isSodokBlockedSem6Plus =
      isSem6PlusCourse &&
      currentSemester < course.recommendedSemester &&
      !isNextSemesterCompulsory;
    const offeredTerm = getCourseOfferedTerm(course);
    let blockedByTermParity = false;

    const minSemesterMetForTarget =
      !course.minSemester || targetSemester >= course.minSemester;
    const creditsMetForTarget = creditsAfterCurrentSemester >= requiredCredits;
    const hasTakingPrereq =
      takingPrereqIds.length > 0 || takingSoftPrereqIds.length > 0;

    let status: CurriculumCourseStatus;
    if (isCompleted) {
      status = "completed";
    } else if (isTaking) {
      status = "taking";
    } else if (isSodokBlockedSem6Plus) {
      status = "locked";
    } else if (
      missingPrereqIds.length > 0 ||
      missingSoftPrereqIds.length > 0
    ) {
      status = "locked";
    } else if (isNextSemesterCompulsory) {
      status =
        creditsMetForTarget && minSemesterMetForTarget
          ? "available"
          : "locked";
    } else if (course.recommendedSemester <= currentSemester) {
      status =
        (!hasTakingPrereq && missingMinCredits === 0 && !missingMinSemester) ||
        (creditsMetForTarget && minSemesterMetForTarget)
          ? "available"
          : "locked";
    } else if (
      course.recommendedSemester >= currentSemester + 2 &&
      course.recommendedSemester < NO_SODOK_MIN_SEMESTER
    ) {
      if (!isOfferedInSemester(offeredTerm, targetSemester)) {
        status = "locked";
        blockedByTermParity = true;
      } else if (creditsMetForTarget && minSemesterMetForTarget) {
        status = "sodok";
      } else {
        status = "locked";
      }
    } else {
      status = "locked";
    }

    const isPlannedSodok =
      status === "sodok" && plannedSodokSet.has(course.id);
    const isDeferredCompulsory =
      isNextSemesterCompulsory &&
      status === "available" &&
      deferredCompulsorySet.has(course.id);

    if (status === "sodok") sodokCount += 1;
    else if (status === "available") availableCount += 1;
    else if (status === "locked") lockedCount += 1;

    if (isPlannedSodok) {
      plannedSodokCount += 1;
      plannedSodokCredits += course.credits;
      activePlannedSodokIds.add(course.id);
    }

    if (isNextSemesterCompulsory && status === "available") {
      if (isDeferredCompulsory) {
        deferredCompulsoryCredits += course.credits;
      } else {
        nextSemesterCompulsoryCredits += course.credits;
      }
    }

    const evaluated: EvaluatedCurriculumCourse = {
      course,
      status,
      matchedAccountCourse,
      isManuallyCompleted,
      isPlannedSodok,
      isNextSemesterCompulsory,
      isSodokBlockedSem6Plus,
      offeredTerm,
      blockedByTermParity,
      metPrereqIds,
      takingPrereqIds,
      missingPrereqIds,
      metSoftPrereqIds,
      takingSoftPrereqIds,
      missingSoftPrereqIds,
      atRiskPrereqIds,
      failedPrereqIds,
      isDeferredCompulsory,
      hasTakingPrereq,
      missingMinCredits,
      missingMinSemester,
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
      item.isPlannedSodok ||
      item.isSodokBlockedSem6Plus ||
      !isOfferedInSemester(item.offeredTerm, targetSemester)
    ) {
      continue;
    }

    const requiredCredits = item.course.minCredits ?? 0;
    const minSemesterMetNext =
      !item.course.minSemester || targetSemester >= item.course.minSemester;

    const prereqsMetWithoutPlan = item.course.prerequisites.every(
      (id) => completedIds.has(id) || takingIds.has(id)
    );
    const softPrereqsMetWithoutPlan = (
      item.course.softPrerequisites ?? []
    ).every(
      (id) =>
        completedIds.has(id) || everTakenPastIds.has(id) || takingIds.has(id)
    );
    if (
      prereqsMetWithoutPlan &&
      softPrereqsMetWithoutPlan &&
      creditsAfterCurrentSemester >= requiredCredits &&
      minSemesterMetNext
    ) {
      unlockedWithoutPlan.add(item.course.id);
    }

    const prereqsMetWithPlan = item.course.prerequisites.every(
      (id) =>
        completedIds.has(id) ||
        takingIds.has(id) ||
        activePlannedSodokIds.has(id)
    );
    const softPrereqsMetWithPlan = (
      item.course.softPrerequisites ?? []
    ).every(
      (id) =>
        completedIds.has(id) ||
        everTakenPastIds.has(id) ||
        takingIds.has(id) ||
        activePlannedSodokIds.has(id)
    );
    if (
      prereqsMetWithPlan &&
      softPrereqsMetWithPlan &&
      creditsWithPlan >= requiredCredits &&
      minSemesterMetNext
    ) {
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
  const totalNextSemesterPlannedCredits =
    nextSemesterCompulsoryCredits + plannedSodokCredits;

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
      targetSemester,
      targetCredits: catalog.targetCredits,
      completedCredits,
      takingCredits,
      plannedSodokCredits,
      nextSemesterCompulsoryCredits,
      deferredCompulsoryCredits,
      totalNextSemesterPlannedCredits,
      totalActiveOrCompletedCredits,
      remainingCredits: Math.max(
        0,
        catalog.targetCredits - totalActiveOrCompletedCredits
      ),
      completedCount: completedIds.size,
      takingCount: takingIds.size,
      sodokCount,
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
    for (const prereqId of getAllPrereqIds(course)) {
      const list = unlocksById.get(prereqId);
      if (list && !list.includes(course.id)) {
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

  const directPrereqs = Array.from(
    new Set(getAllPrereqIds(target).filter((id) => courseById.has(id)))
  );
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
      for (const parentId of getAllPrereqIds(node)) {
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
