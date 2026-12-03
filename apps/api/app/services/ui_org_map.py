"""UI organizational unit (kd_org) to faculty and study program mapping."""

from __future__ import annotations

FASILKOM_PROGRAM_MAP: dict[str, dict[str, str]] = {
    "01.00.12.01": {
        "faculty": "Fakultas Ilmu Komputer",
        "studyProgram": "Ilmu Komputer (S1 Reguler)",
    },
    "02.00.12.01": {
        "faculty": "Fakultas Ilmu Komputer",
        "studyProgram": "Sistem Informasi (S1 Reguler)",
    },
    "01.01.12.01": {
        "faculty": "Fakultas Ilmu Komputer",
        "studyProgram": "Ilmu Komputer (S1 KKI)",
    },
    "02.01.12.01": {
        "faculty": "Fakultas Ilmu Komputer",
        "studyProgram": "Sistem Informasi (S1 Paralel/Ekstensi)",
    },
    "03.00.12.01": {
        "faculty": "Fakultas Ilmu Komputer",
        "studyProgram": "Ilmu Komputer (S2 Magister)",
    },
    "04.00.12.01": {
        "faculty": "Fakultas Ilmu Komputer",
        "studyProgram": "Teknologi Informasi (S2 Magister)",
    },
    "05.00.12.01": {
        "faculty": "Fakultas Ilmu Komputer",
        "studyProgram": "Ilmu Komputer (S3 Doktor)",
    },
}

FACULTY_CODE_MAP: dict[str, str] = {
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
}


def resolve_ui_org(kd_org: str | None) -> dict[str, str | None]:
    """Resolve a UI `kd_org` code into `{faculty, studyProgram}`."""
    if not kd_org:
        return {"faculty": None, "studyProgram": None}

    normalized = kd_org.strip()
    if not normalized:
        return {"faculty": None, "studyProgram": None}

    exact = FASILKOM_PROGRAM_MAP.get(normalized)
    if exact is not None:
        return {
            "faculty": exact["faculty"],
            "studyProgram": exact["studyProgram"],
        }

    parts = normalized.split(".")
    if len(parts) >= 3:
        faculty = FACULTY_CODE_MAP.get(parts[2])
        return {"faculty": faculty, "studyProgram": None}

    return {"faculty": None, "studyProgram": None}
