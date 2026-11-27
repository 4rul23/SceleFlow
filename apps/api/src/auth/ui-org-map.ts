const FASILKOM_PROGRAM_MAP: Record<
  string,
  { faculty: string; studyProgram: string }
> = {
  "01.00.12.01": {
    faculty: "Fakultas Ilmu Komputer",
    studyProgram: "Ilmu Komputer (S1 Reguler)",
  },
  "02.00.12.01": {
    faculty: "Fakultas Ilmu Komputer",
    studyProgram: "Sistem Informasi (S1 Reguler)",
  },
  "01.01.12.01": {
    faculty: "Fakultas Ilmu Komputer",
    studyProgram: "Ilmu Komputer (S1 KKI)",
  },
  "02.01.12.01": {
    faculty: "Fakultas Ilmu Komputer",
    studyProgram: "Sistem Informasi (S1 Paralel/Ekstensi)",
  },
  "03.00.12.01": {
    faculty: "Fakultas Ilmu Komputer",
    studyProgram: "Ilmu Komputer (S2 Magister)",
  },
  "04.00.12.01": {
    faculty: "Fakultas Ilmu Komputer",
    studyProgram: "Teknologi Informasi (S2 Magister)",
  },
  "05.00.12.01": {
    faculty: "Fakultas Ilmu Komputer",
    studyProgram: "Ilmu Komputer (S3 Doktor)",
  },
};

const FACULTY_CODE_MAP: Record<string, string> = {
  "01": "Fakultas Kedokteran",
  "02": "Fakultas Kedokteran Gigi",
  "03": "Fakultas Matematika dan Ilmu Pengetahuan Alam",
  "04": "Fakultas Teknik",
  "05": "Fakultas Hukum",
  "06": "Fakultas Ekonomi dan Bisnis",
  "07": "Fakultas Ilmu Pengetahuan Budaya",
  "08": "Fakultas Psikologi",
  "09": "Fakultas Ilmu Sosial dan Ilmu Politik",
  "10": "Fakultas Kesehatan Masyarakat",
  "11": "Fakultas Ilmu Keperawatan",
  "12": "Fakultas Ilmu Komputer",
  "13": "Fakultas Farmasi",
  "14": "Fakultas Ilmu Administrasi",
  "15": "Program Pendidikan Vokasi",
};

export function resolveUiOrg(kdOrg: string | null | undefined): {
  faculty: string | null;
  studyProgram: string | null;
} {
  if (!kdOrg) {
    return { faculty: null, studyProgram: null };
  }

  const normalized = kdOrg.trim();
  if (!normalized) {
    return { faculty: null, studyProgram: null };
  }

  const exact = FASILKOM_PROGRAM_MAP[normalized];
  if (exact) {
    return exact;
  }

  const parts = normalized.split(".");
  if (parts.length >= 3) {
    const faculty = FACULTY_CODE_MAP[parts[2]] ?? null;
    return { faculty, studyProgram: null };
  }

  return { faculty: null, studyProgram: null };
}
