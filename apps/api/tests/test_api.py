"""Comprehensive backend test suite for SceleFlow Python/FastAPI API."""

from __future__ import annotations

import asyncio
import json
import sqlite3
import time
import uuid
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs

import httpx
import pytest
from fastapi.testclient import TestClient
from pydantic import ValidationError

from app.db import (
    db_session,
    ensure_db_schema_ready,
    reset_schema_cache,
    resolve_database_path,
)
from app.main import app
from app.schemas import (
    Assignment,
    Course,
    CreateAssignmentInput,
    CreateCourseInput,
    LmsSettingsInput,
    SceleLoginInput,
    SceleTokenInput,
    UpdateAssignmentInput,
    UpdateCourseInput,
)
from app.services import scele_adapter as scele_mod
from app.services import sso_ui as sso_mod
from app.services.gpa import (
    GRADE_SCALE,
    LETTER_GRADES,
    calculate_gpa,
    letter_to_grade_point,
    predict_required_gpa,
    resolve_course_grade,
    score_to_letter,
)
from app.services.rubric import (
    RUBRIC_PRESETS,
    evaluate_course_rubric,
    filter_meaningful_lms_grade_items,
    get_component_effective_evaluation,
    get_default_course_rubric,
    hydrate_rubric_with_lms_items,
    infer_default_fasilkom_credits,
    is_practice_or_non_graded_item,
    is_single_item_exam_component,
    resolve_effective_rubric,
    validate_course_rubric,
    validate_lms_grade_items,
)
from app.services.scele_adapter import (
    SceleAdapter,
    SceleAuthError,
    clean_assignment_title,
    clean_course_name,
    detect_current_semester,
    extract_course_code,
    find_matching_grade_item,
    flatten_moodle_params,
    is_pre_semester_non_credit_course,
    is_standard_fasilkom_semester1_course,
    normalize_event_key,
    normalize_task_title_key,
    parse_academic_term,
    parse_entry_year_from_npm,
    parse_scele_student_identity,
)
from app.services.sso_ui import (
    SSO_SESSION_COOKIE_NAME,
    build_service_url,
    build_sso_login_url,
    build_sso_logout_url,
    get_initials,
    parse_cas_validate_xml,
    sanitize_next_path,
)
from app.services.ui_org_map import resolve_ui_org


@pytest.fixture(autouse=True)
def isolated_temp_db(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """Point DATABASE_URL at an isolated temp SQLite file for every test."""
    db_file = tmp_path / "test_sceleflow.db"
    monkeypatch.setenv("DATABASE_URL", str(db_file))
    reset_schema_cache()
    ensure_db_schema_ready()
    yield db_file
    reset_schema_cache()


@pytest.fixture()
def client(isolated_temp_db: Path) -> TestClient:
    """Return a FastAPI TestClient wired to the isolated temporary DB."""
    with TestClient(app) as test_client:
        yield test_client


def _patch_httpx_mock_transport(
    monkeypatch: pytest.MonkeyPatch,
    module: Any,
    handler: Any,
) -> None:
    """Replace httpx.AsyncClient in a module with one backed by MockTransport."""
    transport = httpx.MockTransport(handler)
    real_async_client = httpx.AsyncClient

    def _client_factory(*args: Any, **kwargs: Any) -> httpx.AsyncClient:
        kwargs["transport"] = transport
        return real_async_client(*args, **kwargs)

    monkeypatch.setattr(module.httpx, "AsyncClient", _client_factory)


# ---------------------------------------------------------------------------
# 1. Database path resolution, auto-migration, and backfill
# ---------------------------------------------------------------------------


def test_resolve_database_path_variants(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    monkeypatch.delenv("DATABASE_URL", raising=False)
    default_path = resolve_database_path()
    assert default_path.name == "local.db"
    assert default_path.parent.name == "api"

    win_uri = f"file:///{tmp_path.as_posix().lstrip('/')}/custom.db"
    assert resolve_database_path(win_uri) == (tmp_path / "custom.db").resolve()

    rel_uri = "file:./relative_test.db"
    assert resolve_database_path(rel_uri) == Path("./relative_test.db").resolve()


def test_db_schema_auto_migration_and_scele_token_backfill(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    legacy_db = tmp_path / "legacy.db"
    conn = sqlite3.connect(str(legacy_db))
    try:
        conn.execute(
            """
            CREATE TABLE courses (
                id TEXT PRIMARY KEY NOT NULL,
                name TEXT NOT NULL,
                credits INTEGER NOT NULL,
                updated_at INTEGER NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE users (
                id TEXT PRIMARY KEY NOT NULL,
                username TEXT NOT NULL,
                full_name TEXT NOT NULL,
                last_login_at INTEGER NOT NULL,
                created_at INTEGER NOT NULL
            )
            """
        )
        conn.execute(
            """
            CREATE TABLE lms_connections (
                id TEXT PRIMARY KEY NOT NULL,
                provider TEXT NOT NULL,
                base_url TEXT NOT NULL,
                username TEXT,
                lms_user_id INTEGER,
                token TEXT,
                status TEXT NOT NULL DEFAULT 'connected'
            )
            """
        )
        conn.execute(
            "INSERT INTO users (id, username, full_name, last_login_at, created_at) VALUES (?, ?, ?, ?, ?)",
            ("u-1", "Budi.Santoso", "Budi Santoso", 1000, 1000),
        )
        conn.execute(
            "INSERT INTO lms_connections (id, provider, base_url, username, lms_user_id, token, status) VALUES (?, ?, ?, ?, ?, ?, ?)",
            (
                "scele-primary",
                "moodle",
                "https://scele.cs.ui.ac.id",
                "budi.santoso",
                4242,
                "tok-backfill-123456",
                "connected",
            ),
        )
        conn.commit()
    finally:
        conn.close()

    monkeypatch.setenv("DATABASE_URL", str(legacy_db))
    reset_schema_cache()
    ensure_db_schema_ready()

    with db_session() as migrated:
        tables = {
            row["name"]
            for row in migrated.execute(
                "SELECT name FROM sqlite_master WHERE type = 'table'"
            ).fetchall()
        }
        assert {"courses", "assignments", "lms_connections", "users", "sessions", "curriculum_plans"} <= tables

        course_cols = {
            row["name"]
            for row in migrated.execute("PRAGMA table_info(courses)").fetchall()
        }
        assert {
            "code",
            "semester",
            "semester_label",
            "is_current_semester",
            "is_excluded",
            "rubric_json",
            "lms_grade_items_json",
        } <= course_cols

        user_row = migrated.execute(
            "SELECT scele_token, scele_user_id, scele_base_url FROM users WHERE id = 'u-1'"
        ).fetchone()
        assert user_row is not None
        assert user_row["scele_token"] == "tok-backfill-123456"
        assert user_row["scele_user_id"] == 4242
        assert user_row["scele_base_url"] == "https://scele.cs.ui.ac.id"


# ---------------------------------------------------------------------------
# 2. GPA & Rubric sub-items partial-grading math
# ---------------------------------------------------------------------------


def test_gpa_conversions_summary_and_prediction() -> None:
    assert LETTER_GRADES[0] == "A"
    assert GRADE_SCALE["A-"] == 3.7
    assert score_to_letter(85.0) == "A"
    assert score_to_letter(84.99) == "A-"
    assert score_to_letter(80.0) == "A-"
    assert score_to_letter(75.0) == "B+"
    assert score_to_letter(70.0) == "B"
    assert score_to_letter(65.0) == "B-"
    assert score_to_letter(60.0) == "C+"
    assert score_to_letter(55.0) == "C"
    assert score_to_letter(40.0) == "D"
    assert score_to_letter(39.9) == "E"
    assert score_to_letter(-10) == "E"
    assert score_to_letter(120) == "A"

    assert letter_to_grade_point(" b+ ") == 3.3
    assert letter_to_grade_point("Z") is None

    resolved_num = resolve_course_grade(numeric_score=87.456)
    assert resolved_num == {"numericScore": 87.46, "letterGrade": "A", "gradePoint": 4.0}

    resolved_let = resolve_course_grade(letter_grade="a-")
    assert resolved_let == {"numericScore": None, "letterGrade": "A-", "gradePoint": 3.7}

    summary = calculate_gpa(
        [
            {"credits": 4, "gradePoint": 4.0},
            {"credits": 3, "gradePoint": 3.3},
            {"credits": 3, "gradePoint": None},  # ungraded included in totalCredits only
            {"credits": 0, "gradePoint": 4.0},   # ignored
        ]
    )
    assert summary == {"gpa": 3.7, "totalCredits": 10, "gradedCredits": 7}

    assert predict_required_gpa(3.5, 20, 3.7, 20) == 3.9
    assert predict_required_gpa(3.5, 20, 4.5, 20) is None
    assert predict_required_gpa(3.5, 20, 3.7, 0) is None


def test_rubric_presets_subitems_partial_grading_and_hydration() -> None:
    assert infer_default_fasilkom_credits("Dasar-Dasar Pemrograman 1", "CSGE601020") == 4
    assert infer_default_fasilkom_credits("Bahasa Inggris Akademik", "UIGE600003") == 2
    assert infer_default_fasilkom_credits("Kalkulus 1", "CSGE601011") == 3

    ddp1 = get_default_course_rubric("Dasar-Dasar Pemrograman 1", "CSGE601020")
    assert ddp1["templateKey"] == "ddp1"
    assert sum(c["weight"] for c in ddp1["components"]) == 105
    assert ddp1["maxScoreCap"] == 100

    # Partial grading across 10 sub-items in a 20%-weight component (2 graded at 90 and 80)
    partial_comp = {
        "id": "matdis1-prequiz",
        "name": "Pre-Class Quiz",
        "category": "kuis",
        "weight": 20,
        "frequencyNote": "10x",
        "score": None,
        "items": [
            {"id": f"q-{i}", "name": f"Kuis {i}", "score": s, "lmsGradeItemId": None}
            for i, s in enumerate([90, 80, None, None, None, None, None, None, None, None], start=1)
        ],
    }
    comp_eval = get_component_effective_evaluation(partial_comp)
    assert comp_eval["hasSubItems"] is True
    assert comp_eval["totalCount"] == 10
    assert comp_eval["gradedCount"] == 2
    assert comp_eval["averageScore"] == 85.0
    assert comp_eval["gradedWeight"] == 4.0  # 20 * (2/10)
    assert comp_eval["contribution"] == 3.4  # (170 / 10) * 0.2

    rubric = {
        "templateKey": "matdis1",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            partial_comp,
            {
                "id": "matdis1-uts",
                "name": "UTS",
                "category": "uts",
                "weight": 80,
                "frequencyNote": "1x",
                "score": None,
                "items": [],
            },
        ],
    }
    evaluated = evaluate_course_rubric(rubric)
    assert evaluated["totalWeight"] == 100.0
    assert evaluated["gradedWeight"] == 4.0
    assert evaluated["ungradedWeight"] == 96.0
    assert evaluated["rawAccumulated"] == 3.4
    assert evaluated["projectedScore"] == 85.0
    assert evaluated["letterGrade"] == "A"
    assert evaluated["gradePoint"] == 4.0

    # Accumulated mode & cap
    acc_rubric = {
        "templateKey": "ddp1",
        "maxScoreCap": 100,
        "gradeMode": "accumulated",
        "components": [
            {"id": "c1", "name": "UTS", "category": "uts", "weight": 50, "frequencyNote": "1x", "score": 100, "items": []},
            {"id": "c2", "name": "UAS", "category": "uas", "weight": 55, "frequencyNote": "1x", "score": 100, "items": []},
        ],
    }
    acc_eval = evaluate_course_rubric(acc_rubric)
    assert acc_eval["rawAccumulated"] == 105.0
    assert acc_eval["accumulatedScore"] == 100.0
    assert acc_eval["effectiveScore"] == 100.0
    assert all(req["status"] == "secured" for req in acc_eval["requiredRemainingFor"])

    # Hydrate rubric with LMS grade items (filtering out Course total)
    lms_items = [
        {"id": "1", "name": "Pre-Class Quiz 1", "itemModule": "quiz", "score": 9.0, "maxScore": 10.0, "percentage": 90.0},
        {"id": "2", "name": "Pre-Class Quiz 2", "itemModule": "quiz", "score": 8.0, "maxScore": 10.0, "percentage": 80.0},
        {"id": "99", "name": "Course total", "itemModule": None, "score": 85.0, "maxScore": 100.0, "percentage": 85.0},
    ]
    hydrated = hydrate_rubric_with_lms_items(RUBRIC_PRESETS["matdis1"], lms_items)
    prequiz = next(c for c in hydrated["components"] if c["id"] == "matdis1-prequiz")
    assert len(prequiz["items"]) == 12  # 2 matched + 10 planned slots
    assert prequiz["items"][0]["score"] == 90.0
    assert prequiz["items"][1]["score"] == 80.0
    assert prequiz["items"][2]["score"] is None
    assert prequiz["score"] == 85.0

    effective = resolve_effective_rubric(
        {"name": "Matematika Diskret 1", "code": "CSGE601010", "rubric": None, "lmsGradeItems": lms_items}
    )
    assert effective["templateKey"] == "matdis1"
    validated = validate_course_rubric(effective)
    assert validated.template_key == "matdis1"
    validated_items = validate_lms_grade_items(lms_items)
    assert len(validated_items) == 3


def test_matdis1_preset_practice_filtering_and_single_item_exam_hydration() -> None:
    matdis1 = RUBRIC_PRESETS["matdis1"]
    assert [(c["id"], c["weight"], c["frequencyNote"]) for c in matdis1["components"]] == [
        ("matdis1-prequiz", 12, "12x"),
        ("matdis1-inclass", 28, "7x"),
        ("matdis1-uts", 30, "1x"),
        ("matdis1-uas", 30, "1x"),
    ]
    assert sum(c["weight"] for c in matdis1["components"]) == 100

    assert is_single_item_exam_component({"category": "uts"}) is True
    assert is_single_item_exam_component({"category": "uas"}) is True
    assert is_single_item_exam_component({"category": "kuis"}) is False

    assert is_practice_or_non_graded_item("LATIHAN - Pemanasan UTS 2022", "quiz") is True
    assert is_practice_or_non_graded_item("LATIHAN - UTS 2021", "quiz") is True
    assert is_practice_or_non_graded_item("GUI: Three Challenges (from slide)", "assign") is True
    assert is_practice_or_non_graded_item("Lab 09-Tito", "assign") is True
    assert is_practice_or_non_graded_item("Lab 09 - Tito Harland", "assign") is True
    assert is_practice_or_non_graded_item("[Kelas F] Latihan 1: Turunan", "assign") is True
    assert is_practice_or_non_graded_item("kelas E, latihan due jam 10.50", "assign") is True
    assert is_practice_or_non_graded_item("UTS Gasal 2025/2026", "quiz") is True
    assert is_practice_or_non_graded_item("Quiz 1: Numbering System - Rabu, 4 Feb 2026 pk. 08.00 WIB", "quiz") is True
    assert is_practice_or_non_graded_item("Intro to PSD", "hvp") is True
    assert is_practice_or_non_graded_item("Ujian Tengah Semester (UTS)", "quiz") is False
    assert is_practice_or_non_graded_item("Lab 09", "assign") is False

    mixed_items = [
        {"id": "1", "name": "LATIHAN - Pemanasan UTS 2022", "itemModule": "quiz", "score": None, "maxScore": 10.0, "percentage": None},
        {"id": "2", "name": "LATIHAN - UTS 2021", "itemModule": "quiz", "score": None, "maxScore": 100.0, "percentage": None},
        {"id": "3", "name": "GUI: Three Challenges (from slide)", "itemModule": "assign", "score": None, "maxScore": 100.0, "percentage": None},
        {"id": "4", "name": "Lab 09-Tito", "itemModule": "assign", "score": None, "maxScore": 100.0, "percentage": None},
        {"id": "5", "name": "Latihan UTS Bagian B - PSD A & C", "itemModule": "quiz", "score": 10.0, "maxScore": 10.0, "percentage": 100.0},
        {"id": "6", "name": "Ujian Tengah Semester (UTS)", "itemModule": "quiz", "score": 88.0, "maxScore": 100.0, "percentage": 88.0},
        {"id": "7", "name": "Lab 00", "itemModule": "assign", "score": 100.0, "maxScore": 100.0, "percentage": 100.0},
        {"id": "8", "name": "Lab 09", "itemModule": "assign", "score": None, "maxScore": 100.0, "percentage": None},
        {"id": "9", "name": "Tugas Individu 1 - Sistem Bilangan", "itemModule": "assign", "score": 94.0, "maxScore": 100.0, "percentage": 94.0},
        {"id": "10", "name": "Tugas Individu 4 - Integral Tentu", "itemModule": "assign", "score": None, "maxScore": 100.0, "percentage": None},
    ]
    meaningful = filter_meaningful_lms_grade_items(mixed_items)
    assert [item["name"] for item in meaningful] == [
        "Ujian Tengah Semester (UTS)",
        "Lab 00",
        "Lab 09",
        "Tugas Individu 1 - Sistem Bilangan",
        "Tugas Individu 4 - Integral Tentu",
    ]

    psd_uts_items = [
        {"id": "45344", "name": "UTS Bag. A - Jumat, 16 Oktober 2026 - pk. 08:45 - 10:45 WIB", "itemModule": "quiz", "score": None, "maxScore": 80.0, "percentage": None},
        {"id": "47164", "name": "UTS Bag. A - Kamis, 15 Oktober 2026 - pk. 16:00 - 18:00 WIB", "itemModule": "quiz", "score": 68.79, "maxScore": 80.0, "percentage": 85.99},
        {"id": "45345", "name": "UTS Bag B - Kamis, 15 Oktober 2026 - pk. 18:05 - 18:35 WIB", "itemModule": "quiz", "score": 12.0, "maxScore": 12.0, "percentage": 100.0},
        {"id": "47165", "name": "UTS Bag B - Jumat, 16 Oktober 2026 - pk. 10:50 - 11:20 WIB", "itemModule": "quiz", "score": None, "maxScore": 12.0, "percentage": None},
        {"id": "47077", "name": "Latihan UTS Bagian B - PSD A & C", "itemModule": "quiz", "score": 10.0, "maxScore": 10.0, "percentage": 100.0},
    ]
    hydrated_psd = hydrate_rubric_with_lms_items(RUBRIC_PRESETS["psd"], psd_uts_items)
    psd_uts = next(c for c in hydrated_psd["components"] if c["id"] == "psd-uts")
    psd_uas = next(c for c in hydrated_psd["components"] if c["id"] == "psd-uas")
    assert psd_uts["items"] == []
    assert psd_uts["frequencyNote"] == "1x"
    assert psd_uts["score"] == 87.82
    assert psd_uas["items"] == []
    assert psd_uas["frequencyNote"] == "1x"
    assert psd_uas["score"] is None


# ---------------------------------------------------------------------------
# 3. Pydantic camelCase schemas
# ---------------------------------------------------------------------------


def test_pydantic_camelcase_schemas_and_validators() -> None:
    course_in = CreateCourseInput.model_validate(
        {
            "code": " CSGE601020 ",
            "name": "  Dasar Pemrograman 1  ",
            "semester": 1,
            "semesterLabel": "Gasal 2025/2026",
            "isCurrentSemester": True,
            "isExcluded": False,
            "credits": 4,
            "numericScore": 88.5,
        }
    )
    assert course_in.code == "CSGE601020"
    assert course_in.name == "Dasar Pemrograman 1"
    assert course_in.semester_label == "Gasal 2025/2026"

    with pytest.raises(ValidationError):
        UpdateCourseInput.model_validate({"name": None})
    with pytest.raises(ValidationError):
        UpdateCourseInput.model_validate({"credits": None})

    assign_in = CreateAssignmentInput.model_validate(
        {"courseName": "  DDP 1 ", "title": " Lab 01 ", "status": "todo"}
    )
    assert assign_in.course_name == "DDP 1"
    assert assign_in.title == "Lab 01"

    with pytest.raises(ValidationError):
        UpdateAssignmentInput.model_validate({"title": None})

    with pytest.raises(ValidationError):
        SceleLoginInput.model_validate({"username": "u", "password": "p", "baseUrl": "ftp://invalid"})

    tok_in = SceleTokenInput.model_validate(
        {"token": " 1234567890abcdef ", "autoSyncIntervalMinutes": 15}
    )
    assert tok_in.token == "1234567890abcdef"
    assert tok_in.base_url == "https://scele.cs.ui.ac.id"

    settings_in = LmsSettingsInput.model_validate({"autoSyncIntervalMinutes": 60})
    assert settings_in.auto_sync_interval_minutes == 60

    # 0 credits is valid for non-course items.
    ept_in = CreateCourseInput.model_validate(
        {
            "code": "EPT",
            "name": "EPT (English Proficiency Test)",
            "semester": 1,
            "credits": 0,
            "letterGrade": "A-",
        }
    )
    assert ept_in.credits == 0
    assert ept_in.letter_grade == "A-"

    dto = Course.model_validate(
        {
            "id": "c1",
            "code": "CSGE601020",
            "name": "DDP 1",
            "semester": 1,
            "semesterLabel": "Gasal 2025/2026",
            "isCurrentSemester": True,
            "isExcluded": False,
            "credits": 4,
            "numericScore": 90.0,
            "letterGrade": "A",
            "gradePoint": 4.0,
            "source": "manual",
            "lmsCourseId": None,
            "updatedAt": 123456,
        }
    ).model_dump(by_alias=True)
    assert "isCurrentSemester" in dto
    assert "lmsGradeItems" in dto
    assert "numericScore" in dto

    # Assignment DTO exposes the read-only grade mirror, defaulting to null.
    assignment_dto = Assignment.model_validate(
        {
            "id": "a1",
            "courseName": "Kalkulus 1",
            "title": "PR 1",
            "status": "todo",
            "source": "manual",
            "updatedAt": 123456,
        }
    ).model_dump(by_alias=True)
    assert assignment_dto["score"] is None
    assert assignment_dto["maxScore"] is None


# ---------------------------------------------------------------------------
# 4. CAS XML parsing, SSO helpers, and resolve_ui_org
# ---------------------------------------------------------------------------


def test_resolve_ui_org_and_sso_helpers() -> None:
    assert resolve_ui_org("01.00.12.01") == {
        "faculty": "Fakultas Ilmu Komputer",
        "studyProgram": "Ilmu Komputer (S1 Reguler)",
    }
    assert resolve_ui_org("02.00.12.01") == {
        "faculty": "Fakultas Ilmu Komputer",
        "studyProgram": "Sistem Informasi (S1 Reguler)",
    }
    assert resolve_ui_org("01.00.04.01") == {
        "faculty": "Fakultas Teknik",
        "studyProgram": None,
    }
    assert resolve_ui_org(None) == {"faculty": None, "studyProgram": None}
    assert resolve_ui_org("   ") == {"faculty": None, "studyProgram": None}

    assert sanitize_next_path("/gpa?tab=1") == "/gpa?tab=1"
    assert sanitize_next_path("//evil.example") == "/"
    assert sanitize_next_path("https://evil.example") == "/"
    assert sanitize_next_path("/bad\\path") == "/"
    assert sanitize_next_path("/bad\npath") == "/"

    assert get_initials("Muhammad Khiyarul Gulam", "muhammad.khiyarul") == "MK"
    assert get_initials("Budi", "budi") == "BU"

    svc_url = build_service_url("http://localhost:5173/api/auth/sso/callback", "/gpa")
    assert "next=%2Fgpa" in svc_url
    assert "/login?service=" in build_sso_login_url(svc_url)
    assert "/logout?url=" in build_sso_logout_url("http://localhost:5173")


def test_cas_xml_parsing_variants() -> None:
    valid_xml = """
    <cas:serviceResponse xmlns:cas="http://www.yale.edu/tp/cas">
      <cas:authenticationSuccess>
        <cas:user>muhammad.khiyarul</cas:user>
        <cas:attributes>
          <cas:nama>Muhammad Khiyarul &amp; Co</cas:nama>
          <cas:npm>2606748704</cas:npm>
          <cas:kd_org>01.00.12.01</cas:kd_org>
          <cas:peran_user>mahasiswa</cas:peran_user>
        </cas:attributes>
      </cas:authenticationSuccess>
    </cas:serviceResponse>
    """
    parsed = parse_cas_validate_xml(valid_xml)
    assert parsed["ok"] is True
    assert parsed["user"] == "muhammad.khiyarul"
    assert parsed["nama"] == "Muhammad Khiyarul & Co"
    assert parsed["npm"] == "2606748704"
    assert parsed["kdOrg"] == "01.00.12.01"
    assert parsed["role"] == "mahasiswa"

    # Unbound namespace prefix fallback
    unbound_xml = """
    <cas:serviceResponse>
      <cas:authenticationSuccess>
        <cas:user>andi.wijaya</cas:user>
        <cas:attributes>
          <cas:ldap_cn>Andi Wijaya</cas:ldap_cn>
          <cas:npm>2506123456</cas:npm>
        </cas:attributes>
      </cas:authenticationSuccess>
    </cas:serviceResponse>
    """
    parsed_unbound = parse_cas_validate_xml(unbound_xml)
    assert parsed_unbound["ok"] is True
    assert parsed_unbound["user"] == "andi.wijaya"
    assert parsed_unbound["nama"] == "Andi Wijaya"

    fail_xml = """
    <cas:serviceResponse xmlns:cas="http://www.yale.edu/tp/cas">
      <cas:authenticationFailure code="INVALID_TICKET">Ticket expired</cas:authenticationFailure>
    </cas:serviceResponse>
    """
    parsed_fail = parse_cas_validate_xml(fail_xml)
    assert parsed_fail == {
        "ok": False,
        "code": "INVALID_TICKET",
        "message": "Ticket expired",
    }

    missing_user_xml = """
    <cas:serviceResponse xmlns:cas="http://www.yale.edu/tp/cas">
      <cas:authenticationSuccess><cas:attributes></cas:attributes></cas:authenticationSuccess>
    </cas:serviceResponse>
    """
    assert parse_cas_validate_xml(missing_user_xml)["code"] == "MISSING_USER"
    assert parse_cas_validate_xml("<invalid>")[ "code"] == "INVALID_RESPONSE"


# ---------------------------------------------------------------------------
# 5. SCELE helpers, quiz sync & httpx.MockTransport adapter tests
# ---------------------------------------------------------------------------


def test_scele_helper_functions() -> None:
    ident = parse_scele_student_identity(
        {"fullname": "Muhammad Khiyarul Gulam - 2606748704", "username": "muhammad.khiyarul"}
    )
    assert ident == {"npm": "2606748704", "cleanFullName": "Muhammad Khiyarul Gulam"}

    flat = flatten_moodle_params({"courseids": [101, 102], "nested": {"flag": True}})
    assert flat == {"courseids[0]": "101", "courseids[1]": "102", "nested[flag]": "1"}

    assert parse_entry_year_from_npm("2606748704") == 2026
    assert parse_entry_year_from_npm("invalid") is None

    assert is_pre_semester_non_credit_course("Matrikulasi Math 101", "") is True
    assert is_standard_fasilkom_semester1_course("Dasar-Dasar Pemrograman 1", "CSGE601020") is True
    assert is_standard_fasilkom_semester1_course("Analisis Algoritma", "CSCM602223") is False

    term = parse_academic_term("Semester Gasal 2026/2027")
    assert term is not None
    assert term["label"] == "Gasal 2026/2027"
    assert term["order"] == 1

    detected = detect_current_semester(
        [
            {"id": 1, "fullname": "DDP 1 (Gasal 2026/2027)", "category": 10},
            {"id": 2, "fullname": "Kalkulus 1", "category": 11},
        ],
        {
            10: {"id": 10, "name": "Gasal 2026/2027"},
            11: {"id": 11, "name": "Genap 2025/2026"},
        },
    )
    assert detected["activeSemesterLabel"] == "Gasal 2026/2027"

    assert extract_course_code({"shortname": "CSGE601020-A", "fullname": "DDP 1"}) == "CSGE601020"
    assert clean_course_name({"fullname": "[Reg] Dasar-Dasar Pemrograman 1 Gasal 2026/2027"}) == "Dasar-Dasar Pemrograman 1"
    assert clean_assignment_title("Lab 01 &amp;   Setup", "Fallback") == "Lab 01 & Setup"
    assert normalize_event_key("Kuis 1: Pengenalan!") == "kuis1pengenalan"

    # normalizeTaskTitleKey mirror (assignments.tsx): spaces preserved,
    # punctuation/underscores become separators, trailing due/closes dropped.
    assert normalize_task_title_key("Kuis 1: Pengenalan!") == "kuis 1 pengenalan"
    assert normalize_task_title_key("Tugas Besar is due") == "tugas besar"
    assert normalize_task_title_key("Lab_01 closes") == "lab 01"

    grade_items = [
        {"id": "1", "name": "Course total", "score": 85.0, "maxScore": 100.0},
        {"id": "802", "name": "Pre-Class Quiz 2", "score": 8.0, "maxScore": 10.0},
        {"id": "803", "name": "Kuis 1", "score": None, "maxScore": 10.0},
        {"id": "804", "name": "Kuis 1", "score": 9.5, "maxScore": 10.0},
    ]
    # ID match (gradequiz- suffix) wins over title.
    assert find_matching_grade_item("gradequiz-802", "anything", grade_items)["score"] == 8.0
    assert find_matching_grade_item("802", "anything", grade_items)["score"] == 8.0
    # Title fallback prefers the graded duplicate; "Course total" is skipped.
    assert find_matching_grade_item("quiz-999", "Kuis 1!", grade_items)["id"] == "804"
    assert find_matching_grade_item("x", "Course total", grade_items) is None
    assert find_matching_grade_item("901", "Lab 01", grade_items) is None

    # Instance match (itemmodule + iteminstance) is name-proof and beats a
    # different item whose title happens to match exactly.
    instance_items = [
        {"id": "9001", "name": "Totally Different Lab", "itemModule": "assign", "itemInstance": "901", "score": 77.0, "maxScore": 100.0},
        {"id": "9002", "name": "Lab 01", "itemModule": "assign", "itemInstance": 902, "score": 88.0, "maxScore": 100.0},
        {"id": "9003", "name": "Quiz Right", "itemModule": "quiz", "itemInstance": 902, "score": 66.0, "maxScore": 100.0},
    ]
    assert find_matching_grade_item("901", "Lab 01", instance_items)["id"] == "9001"
    # quiz-902 resolves by quiz instance, not the assign item sharing the id.
    assert find_matching_grade_item("quiz-902", "Lab 01", instance_items)["id"] == "9003"

    # Prefix tiers: long assignment titles against short grade-item names.
    assert find_matching_grade_item(
        "quiz-1", "UTS Dasar-Dasar Pemrograman 1", [{"id": "u1", "name": "UTS", "score": 86.0}]
    )["id"] == "u1"
    assert find_matching_grade_item(
        "x",
        "Lab 01 - Tito Harland",
        [
            {"id": "l0", "name": "Lab", "score": 50.0},
            {"id": "l1", "name": "Lab 01", "score": None},
            {"id": "l2", "name": "Lab 01", "score": 90.0},
        ],
    )["id"] == "l2"
    # Reverse prefix: grade-item name carries the longer title.
    assert find_matching_grade_item(
        "x", "Lab 09", [{"id": "l9", "name": "Lab 09 Tito Harland", "score": 70.0}]
    )["id"] == "l9"
    # Stem tier ignores zero padding and leading context words.
    assert find_matching_grade_item(
        "55",
        "Praktikum Lab 1 Perdana",
        [{"id": "ls", "name": "Lab 01", "itemModule": "assign", "score": 91.0}],
    )["id"] == "ls"
    # Combined/range titles must not silently take the first item's score.
    assert find_matching_grade_item(
        "x",
        "Praktikum Lab 1 - 6 & Tugas Mandiri 1 - 4",
        [
            {"id": "c1", "name": "Lab 1", "score": 80.0},
            {"id": "c2", "name": "Tugas Mandiri 1", "score": 81.0},
        ],
    ) is None
    # Stored link wins over every title heuristic.
    assert find_matching_grade_item(
        None, "nope", [{"id": "m1", "name": "Other", "score": 5.0}], lms_grade_item_id="m1"
    )["score"] == 5.0


def test_scele_adapter_with_mock_transport(monkeypatch: pytest.MonkeyPatch) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/login/token.php":
            body = parse_qs(request.content.decode())
            if body.get("password") == ["wrong"]:
                return httpx.Response(
                    200, json={"error": "Invalid login", "errorcode": "invalidlogin"}
                )
            return httpx.Response(200, json={"token": "mock-moodle-token-123"})

        if request.url.path == "/webservice/rest/server.php":
            body = parse_qs(request.content.decode())
            wsfunc = (body.get("wsfunction") or [""])[0]
            if body.get("wstoken") == ["bad-token"]:
                return httpx.Response(
                    200, json={"exception": "moodle_exception", "errorcode": "invalidtoken", "message": "Invalid token"}
                )

            if wsfunc == "core_webservice_get_site_info":
                return httpx.Response(
                    200,
                    json={
                        "userid": 77,
                        "username": "muhammad.khiyarul",
                        "fullname": "Muhammad Khiyarul - 2606748704",
                    },
                )
            if wsfunc == "core_user_get_users_by_field":
                return httpx.Response(200, json=[{"id": 77, "idnumber": "2606748704"}])
            if wsfunc == "core_course_get_categories":
                return httpx.Response(
                    200, json=[{"id": 5, "name": "Gasal 2026/2027", "parent": 0}]
                )
            if wsfunc == "core_enrol_get_users_courses":
                return httpx.Response(
                    200,
                    json=[
                        {
                            "id": 201,
                            "shortname": "CSGE601020-2026",
                            "fullname": "Dasar-Dasar Pemrograman 1 (Gasal 2026/2027)",
                            "category": 5,
                            "hidden": False,
                        }
                    ],
                )
            if wsfunc == "mod_assign_get_assignments":
                return httpx.Response(
                    200,
                    json={
                        "courses": [
                            {
                                "id": 201,
                                "assignments": [
                                    {"id": 901, "cmid": 5001, "name": "Lab 01", "duedate": 1790000000}
                                ],
                            }
                        ]
                    },
                )
            if wsfunc == "mod_quiz_get_quizzes_by_courses":
                return httpx.Response(
                    200,
                    json={
                        "quizzes": [
                            {
                                "id": 301,
                                "course": 201,
                                "coursemodule": 6001,
                                "name": "Kuis 1",
                                "timeclose": 1790100000,
                            }
                        ]
                    },
                )
            if wsfunc == "core_calendar_get_action_events_by_timesort":
                return httpx.Response(
                    200,
                    json={
                        "events": [
                            # Duplicate quiz should be skipped
                            {
                                "id": 1,
                                "modulename": "quiz",
                                "instance": 301,
                                "name": "Kuis 1",
                                "course": {"id": 201},
                                "timesort": 1790100000,
                            }
                        ]
                    },
                )
            if wsfunc == "mod_assign_get_submission_status":
                return httpx.Response(
                    200, json={"lastattempt": {"submission": {"status": "submitted"}}}
                )
            if wsfunc == "mod_quiz_get_user_attempts":
                return httpx.Response(200, json={"attempts": [{"id": 1, "state": "finished"}]})
            if wsfunc == "gradereport_user_get_grade_items":
                return httpx.Response(
                    200,
                    json={
                        "usergrades": [
                            {
                                "gradeitems": [
                                    {
                                        "id": 801,
                                        "itemtype": "mod",
                                        "itemmodule": "quiz",
                                        "itemname": "Kuis 1",
                                        "graderaw": 9.5,
                                        "grademax": 10.0,
                                        "percentageformatted": "95.0 %",
                                    },
                                    {
                                        "id": 802,
                                        "itemtype": "mod",
                                        "itemmodule": "quiz",
                                        "itemname": "Pre-Class Quiz 2",
                                        "graderaw": 8.0,
                                        "grademax": 10.0,
                                        "percentageformatted": "80.0 %",
                                    },
                                    {
                                        "id": 899,
                                        "itemtype": "course",
                                        "itemname": "Course total",
                                        "graderaw": 88.0,
                                        "grademax": 100.0,
                                    },
                                ]
                            }
                        ]
                    },
                )
        return httpx.Response(404, text="Not found")

    _patch_httpx_mock_transport(monkeypatch, scele_mod, handler)
    adapter = SceleAdapter()

    with pytest.raises(SceleAuthError):
        asyncio.run(adapter.login("https://scele.cs.ui.ac.id", "user", "wrong"))

    login_ok = asyncio.run(adapter.login("https://scele.cs.ui.ac.id/", "muhammad.khiyarul", "secret"))
    assert login_ok["token"] == "mock-moodle-token-123"
    assert login_ok["userId"] == 77
    assert login_ok["npm"] == "2606748704"

    with pytest.raises(SceleAuthError):
        asyncio.run(adapter.login_with_token("https://scele.cs.ui.ac.id", "bad-token"))

    sync_res = asyncio.run(
        adapter.fetch_sync_data(
            "https://scele.cs.ui.ac.id",
            token="mock-moodle-token-123",
            user_id=77,
            entry_year=2026,
        )
    )
    assert sync_res["activeSemesterLabel"] == "Gasal 2026/2027"
    assert len(sync_res["courses"]) == 1
    assert sync_res["courses"][0]["numericScore"] == 88.0
    assert len(sync_res["courses"][0]["lmsGradeItems"]) == 2

    by_id = {a["lmsAssignmentId"]: a for a in sync_res["assignments"]}
    assert by_id["901"]["status"] == "done"
    assert by_id["quiz-301"]["status"] == "done"
    # Backfilled from gradebook quiz items
    assert "gradequiz-802" in by_id
    assert by_id["gradequiz-802"]["status"] == "done"
    assert len(by_id) == 3

    # Score mirror: raw grade-item graderaw/grademax, never a percentage.
    # gradequiz-<id> backfill mirrors its own grade item (802: 8.0/10.0).
    assert by_id["gradequiz-802"]["score"] == 8.0
    assert by_id["gradequiz-802"]["maxScore"] == 10.0
    # quiz-301 has no ID match; title fallback matches grade item 801 "Kuis 1".
    assert by_id["quiz-301"]["score"] == 9.5
    assert by_id["quiz-301"]["maxScore"] == 10.0
    # Lab 01 (901) has no matching grade item -> mirror stays null.
    assert by_id["901"]["score"] is None
    assert by_id["901"]["maxScore"] is None


# ---------------------------------------------------------------------------
# 6. FastAPI TestClient CRUD & Error Parity
# ---------------------------------------------------------------------------


def test_health_docs_and_error_parity(client: TestClient) -> None:
    health = client.get("/api/health")
    assert health.status_code == 200
    body = health.json()
    assert body["ok"] is True
    assert body["service"] == "api"
    assert body["runtime"] == "python-fastapi"

    docs = client.get("/docs")
    assert docs.status_code == 200
    assert "Swagger UI" in docs.text or "swagger-ui" in docs.text

    not_found = client.get("/api/does-not-exist")
    assert not_found.status_code == 404
    assert not_found.json() == {"error": "Endpoint tidak ditemukan"}


def test_courses_crud_rubric_and_gpa_predict(client: TestClient) -> None:
    # Invalid scope
    bad_scope = client.get("/api/courses?scope=invalid")
    assert bad_scope.status_code == 400
    assert "error" in bad_scope.json()

    # Create course with rubric (projected mode auto-computes grade)
    create_res = client.post(
        "/api/courses",
        json={
            "code": "CSGE601020",
            "name": "Dasar-Dasar Pemrograman 1",
            "semester": 1,
            "semesterLabel": "Gasal 2026/2027",
            "isCurrentSemester": True,
            "credits": 4,
            "rubric": {
                "templateKey": "ddp1",
                "maxScoreCap": 100,
                "gradeMode": "projected",
                "components": [
                    {
                        "id": "lab",
                        "name": "Praktikum Lab",
                        "category": "praktikum",
                        "weight": 10,
                        "frequencyNote": "10x",
                        "score": None,
                        "items": [
                            {"id": "l1", "name": "Lab 1", "score": 92, "lmsGradeItemId": None},
                            {"id": "l2", "name": "Lab 2", "score": 88, "lmsGradeItemId": None},
                        ],
                    },
                    {
                        "id": "uts",
                        "name": "UTS",
                        "category": "uts",
                        "weight": 30,
                        "frequencyNote": "1x",
                        "score": 84,
                        "items": [],
                    },
                    {
                        "id": "uas",
                        "name": "UAS",
                        "category": "uas",
                        "weight": 60,
                        "frequencyNote": "1x",
                        "score": None,
                        "items": [],
                    },
                ],
            },
        },
    )
    assert create_res.status_code == 201
    course = create_res.json()["course"]
    course_id = course["id"]
    assert course["letterGrade"] in ("A", "A-")
    assert course["rubric"]["components"][0]["items"][0]["score"] == 92

    # List courses (both "" and "/")
    list_res = client.get("/api/courses/?scope=current")
    assert list_res.status_code == 200
    payload = list_res.json()
    assert len(payload["courses"]) == 1
    assert payload["currentSemesterSummary"]["totalCredits"] == 4
    assert payload["allTimeSummary"]["totalCredits"] == 4

    # Update course
    put_res = client.put(
        f"/api/courses/{course_id}",
        json={"numericScore": 91.0, "isExcluded": False},
    )
    assert put_res.status_code == 200
    assert put_res.json()["course"]["letterGrade"] == "A"

    # Missing course -> 404
    assert client.put("/api/courses/missing-id", json={"credits": 3}).status_code == 404

    # GPA Predict
    pred_ok = client.post(
        "/api/courses/gpa/predict",
        json={"currentGpa": 3.5, "completedCredits": 20, "targetGpa": 3.7, "upcomingCredits": 20},
    )
    assert pred_ok.status_code == 200
    assert pred_ok.json() == {"requiredGpa": 3.9}

    pred_bad = client.post(
        "/api/courses/gpa/predict",
        json={"currentGpa": 3.5, "completedCredits": 20, "targetGpa": 3.7, "upcomingCredits": 0},
    )
    assert pred_bad.status_code == 400
    assert "error" in pred_bad.json()

    # Delete course
    del_res = client.delete(f"/api/courses/{course_id}")
    assert del_res.status_code == 200
    assert del_res.json() == {"deleted": True, "id": course_id}
    assert client.delete(f"/api/courses/{course_id}").status_code == 404


def test_assignments_crud_and_filters(client: TestClient) -> None:
    c_res = client.post(
        "/api/courses",
        json={"code": "CSCM601150", "name": "Kalkulus 1", "credits": 3},
    )
    course_id = c_res.json()["course"]["id"]

    bad_fk = client.post(
        "/api/assignments",
        json={"courseId": "nonexistent", "courseName": "Kalkulus 1", "title": "PR 1"},
    )
    assert bad_fk.status_code == 400

    a_res = client.post(
        "/api/assignments",
        json={
            "courseId": course_id,
            "courseName": "Kalkulus 1",
            "title": "PR 1",
            "dueAt": "2026-10-01T23:59:00Z",
            "status": "todo",
        },
    )
    assert a_res.status_code == 201
    assignment_id = a_res.json()["assignment"]["id"]
    # Manual assignments have no grade-item mirror: score stays null.
    assert a_res.json()["assignment"]["score"] is None
    assert a_res.json()["assignment"]["maxScore"] is None

    # Insert an LMS quiz assignment directly to test `type=quiz` filter
    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO assignments (
                id, course_id, course_name, title, due_at, status, source, lms_assignment_id, lms_url, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'lms', ?, NULL, ?)
            """,
            ("a-quiz-1", course_id, "Kalkulus 1", "Kuis 1", None, "done", "quiz-101", int(time.time() * 1000)),
        )

    assert client.get("/api/assignments?status=bogus").status_code == 400
    assert len(client.get(f"/api/assignments?courseId={course_id}&status=todo").json()["assignments"]) == 1
    assert len(client.get("/api/assignments?type=quiz").json()["assignments"]) == 1
    assert len(client.get("/api/assignments?type=manual").json()["assignments"]) == 1

    upd = client.patch(f"/api/assignments/{assignment_id}", json={"status": "done"})
    assert upd.status_code == 200
    assert upd.json()["assignment"]["status"] == "done"
    # Manual update cannot set a score; the mirror stays null.
    assert upd.json()["assignment"]["score"] is None
    assert upd.json()["assignment"]["maxScore"] is None

    assert client.delete(f"/api/assignments/{assignment_id}").status_code == 200
    assert client.delete(f"/api/assignments/{assignment_id}").status_code == 404


def test_auth_and_lms_routes(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Unauthenticated /me
    me_unauth = client.get("/api/auth/me")
    assert me_unauth.status_code == 200
    assert me_unauth.json()["authenticated"] is False

    # SSO login redirect
    sso_redir = client.get("/api/auth/sso/login?next=/gpa", follow_redirects=False)
    assert sso_redir.status_code == 302
    assert "sso.ui.ac.id/cas2/login" in sso_redir.headers["location"]

    # Callback missing ticket
    cb_missing = client.get("/api/auth/sso/callback", follow_redirects=False)
    assert cb_missing.status_code == 302
    assert "sso_error=missing_ticket" in cb_missing.headers["location"]

    # Mock CAS validation in sso_ui module for /api/auth/sso/callback
    def cas_handler(request: httpx.Request) -> httpx.Response:
        if "/serviceValidate" in request.url.path:
            return httpx.Response(
                200,
                text="""
                <cas:serviceResponse xmlns:cas="http://www.yale.edu/tp/cas">
                  <cas:authenticationSuccess>
                    <cas:user>muhammad.khiyarul</cas:user>
                    <cas:attributes>
                      <cas:nama>Muhammad Khiyarul Gulam</cas:nama>
                      <cas:npm>2606748704</cas:npm>
                      <cas:kd_org>01.00.12.01</cas:kd_org>
                    </cas:attributes>
                  </cas:authenticationSuccess>
                </cas:serviceResponse>
                """,
            )
        return httpx.Response(404)

    _patch_httpx_mock_transport(monkeypatch, sso_mod, cas_handler)

    cb_ok = client.get(
        "/api/auth/sso/callback?ticket=ST-MOCK-123&next=/assignments",
        follow_redirects=False,
    )
    assert cb_ok.status_code == 302
    assert cb_ok.headers["location"].endswith("/assignments")
    cookie_val = cb_ok.cookies.get(SSO_SESSION_COOKIE_NAME)
    assert cookie_val

    me_auth = client.get("/api/auth/me")
    assert me_auth.status_code == 200
    me_data = me_auth.json()
    assert me_data["authenticated"] is True
    assert me_data["user"]["username"] == "muhammad.khiyarul"
    assert me_data["user"]["studyProgram"] == "Ilmu Komputer (S1 Reguler)"

    # LMS disconnected initially
    status_init = client.get("/api/lms/status")
    assert status_init.status_code == 200
    assert status_init.json()["connected"] is False

    sync_disconn = client.post("/api/lms/sync")
    assert sync_disconn.status_code == 400
    assert sync_disconn.json()["code"] == "LMS_NOT_CONNECTED"

    # Mock SCELE token connect & sync
    async def mock_login_with_token(*, base_url: str, token: str) -> dict[str, Any]:
        return {
            "token": token,
            "userId": 77,
            "username": "muhammad.khiyarul",
            "fullName": "Muhammad Khiyarul Gulam",
            "baseUrl": base_url.rstrip("/"),
            "npm": "2606748704",
            "cleanFullName": "Muhammad Khiyarul Gulam",
        }

    async def mock_fetch_sync_data(**_kwargs: Any) -> dict[str, Any]:
        return {
            "activeSemesterLabel": "Gasal 2026/2027",
            "courses": [
                {
                    "lmsCourseId": "555",
                    "code": "CSGE601010",
                    "name": "Matematika Diskret 1",
                    "semester": 1,
                    "semesterLabel": "Gasal 2026/2027",
                    "isCurrentSemester": True,
                    "isPreEntryAudit": False,
                    "credits": 3,
                    "numericScore": 90.0,
                    "lmsGradeItems": [
                        {
                            "id": "g1",
                            "name": "Pre-Class Quiz 1",
                            "itemModule": "quiz",
                            "score": 9.0,
                            "maxScore": 10.0,
                            "percentage": 90.0,
                        }
                    ],
                }
            ],
            "assignments": [
                {
                    "lmsAssignmentId": "quiz-701",
                    "lmsCourseId": "555",
                    "courseName": "Matematika Diskret 1",
                    "title": "Pre-Class Quiz 1",
                    "dueAt": None,
                    "status": "done",
                    "lmsUrl": "https://scele.cs.ui.ac.id/mod/quiz/view.php?id=701",
                }
            ],
            "syncedAt": int(time.time() * 1000),
        }

    monkeypatch.setattr(scele_mod.scele_adapter, "login_with_token", mock_login_with_token)
    monkeypatch.setattr(scele_mod.scele_adapter, "fetch_sync_data", mock_fetch_sync_data)

    tok_res = client.post(
        "/api/lms/scele/token",
        json={"token": "mock-token-abcdef123456", "autoSyncIntervalMinutes": 30},
    )
    assert tok_res.status_code == 200
    assert tok_res.json()["ok"] is True
    assert tok_res.json()["status"]["connected"] is True

    # Settings update
    set_res = client.put("/api/lms/settings", json={"autoSyncIntervalMinutes": 15})
    assert set_res.status_code == 200
    assert set_res.json()["status"]["autoSyncIntervalMinutes"] == 15

    # Manual sync
    sync_ok = client.post("/api/lms/sync")
    assert sync_ok.status_code == 200
    assert sync_ok.json()["ok"] is True

    # The mocked synced assignment carries no score keys; sync_service must
    # match it (normalized title, same course) against grade item g1 and
    # persist the raw mirror 9.0/10.0.
    with db_session() as conn:
        synced_row = conn.execute(
            "SELECT score, max_score, lms_grade_item_id FROM assignments WHERE lms_assignment_id = 'quiz-701'"
        ).fetchone()
    assert synced_row is not None
    assert synced_row["score"] == 9.0
    assert synced_row["max_score"] == 10.0
    assert synced_row["lms_grade_item_id"] == "g1"

    # A later sync whose producer returns lmsGradeItems=None (e.g. the
    # gradebook fetch failed transiently) must preserve stored grade
    # items and the course numeric score instead of wiping them.
    async def mock_fetch_sync_data_partial(**_kwargs: Any) -> dict[str, Any]:
        return {
            "activeSemesterLabel": "Gasal 2026/2027",
            "courses": [
                {
                    "lmsCourseId": "555",
                    "code": "CSGE601010",
                    "name": "Matematika Diskret 1",
                    "semester": 1,
                    "semesterLabel": "Gasal 2026/2027",
                    "isCurrentSemester": True,
                    "isPreEntryAudit": False,
                    "credits": 3,
                    "numericScore": None,
                    "lmsGradeItems": None,
                }
            ],
            "assignments": [],
            "syncedAt": int(time.time() * 1000),
        }

    monkeypatch.setattr(scele_mod.scele_adapter, "fetch_sync_data", mock_fetch_sync_data_partial)
    assert client.post("/api/lms/sync").status_code == 200
    with db_session() as conn:
        preserved_course = conn.execute(
            "SELECT numeric_score, lms_grade_items_json FROM courses WHERE lms_course_id = '555'"
        ).fetchone()
    assert preserved_course is not None
    assert preserved_course["numeric_score"] == 90.0
    assert json.loads(preserved_course["lms_grade_items_json"])[0]["id"] == "g1"

    # Auto-hydration when lms_connections row is deleted while user still has scele_token
    with db_session() as conn:
        conn.execute("DELETE FROM lms_connections")
    hydrated_status = client.get("/api/lms/status")
    assert hydrated_status.status_code == 200
    assert hydrated_status.json()["connected"] is True

    # Disconnect & logout
    disc = client.delete("/api/lms/disconnect")
    assert disc.status_code == 200
    assert disc.json()["status"]["connected"] is False

    out = client.post("/api/auth/logout")
    assert out.status_code == 200
    assert out.json()["ok"] is True
    assert client.get("/api/auth/me").json()["authenticated"] is False


def test_demo_account_login_isolation_and_gpa(client: TestClient) -> None:
    # Seed a real unauthenticated course (`owner_id IS NULL`) first
    real_res = client.post(
        "/api/courses",
        json={
            "code": "CSGE999999",
            "name": "Matkul Akun Asli",
            "semester": 1,
            "isCurrentSemester": True,
            "credits": 2,
        },
    )
    assert real_res.status_code == 201
    real_course_id = real_res.json()["course"]["id"]

    # 1. One-click demo login (`/api/auth/demo`)
    demo_res = client.post("/api/auth/demo")
    assert demo_res.status_code == 200
    demo_payload = demo_res.json()
    assert demo_payload["authenticated"] is True
    assert demo_payload["isDemo"] is True
    assert demo_payload["user"]["username"] == "demo.ilkom"
    assert demo_payload["user"]["studyProgram"] == "S1 Ilmu Komputer"

    # Demo session sees 5 completed Sem 1 Ilkom courses + EPT (18 SKS, IP 3.73) and NOT real_course_id
    cur_res = client.get("/api/courses?scope=current")
    assert cur_res.status_code == 200
    cur_data = cur_res.json()
    regular_courses = [c for c in cur_data["courses"] if c["code"] != "EPT"]
    ept_courses = [c for c in cur_data["courses"] if c["code"] == "EPT"]
    assert len(regular_courses) == 5
    assert len(ept_courses) == 1
    # EPT replaces MPK Bahasa Inggris: 2 SKS, direct letter grade, no numeric score/rubric.
    ept = ept_courses[0]
    assert ept["name"] == "EPT (English Proficiency Test)"
    assert ept["credits"] == 2
    assert ept["numericScore"] is None
    assert ept["letterGrade"] == "A-"
    assert ept["rubric"] is None
    assert all(c["code"] != "UIGE600003" for c in cur_data["courses"])
    assert all(not c["isCurrentSemester"] for c in cur_data["courses"])
    assert all(c["id"] != real_course_id for c in cur_data["courses"])
    assert cur_data["summary"]["totalCredits"] == 18
    assert 3.6 <= cur_data["summary"]["gpa"] <= 3.8
    assert cur_data["summary"]["gpa"] == 3.73

    # Demo assignments: 20 tasks (4 per regular course; EPT has none), all 100% done
    asgn_res = client.get("/api/assignments")
    assert asgn_res.status_code == 200
    asgn_list = asgn_res.json()["assignments"]
    assert len(asgn_list) == 20
    assert all(a["status"] == "done" for a in asgn_list)

    # Seeded scores (demo-v5): long assignment titles are matched to the
    # course's short grade-item names by normalized word-boundary prefix,
    # so the stored score/maxScore mirror is populated at seed time.
    # Deterministic coverage is 19/20 -- only the combined PSD title
    # ("Praktikum Lab 1 - 6 & Tugas Mandiri 1 - 4") has no prefix match.
    scored_asgn = [a for a in asgn_list if a["score"] is not None]
    assert len(scored_asgn) >= 15
    assert len(scored_asgn) == 19
    assert all(a["maxScore"] == 100.0 for a in scored_asgn)
    ddp1_for_asgn = next(c for c in regular_courses if c["code"] == "CSGE601020")
    uts_grade_item = next(
        item
        for item in ddp1_for_asgn["lmsGradeItems"]
        if normalize_task_title_key(item["name"]) == "uts"
    )
    assert uts_grade_item["score"] == 86.0
    uts_asgn = next(
        a for a in asgn_list if a["title"].startswith("UTS Dasar-Dasar Pemrograman 1")
    )
    assert uts_asgn["score"] == uts_grade_item["score"]
    assert uts_asgn["maxScore"] == uts_grade_item["maxScore"]

    # Verify demo-v5 rubric enrichment: 100% weight, 5% Keaktifan, explicit sub-items & lmsGradeItems
    for course in regular_courses:
        assert str(course["lmsCourseId"]).startswith("demo-v5:")
        rubric = course["rubric"]
        assert rubric is not None
        components = rubric["components"]
        assert sum(comp["weight"] for comp in components) == 100.0
        keaktifan = [
            comp for comp in components if comp["category"] == "partisipasi"
        ]
        assert len(keaktifan) == 1
        assert keaktifan[0]["name"] == "Keaktifan"
        assert keaktifan[0]["weight"] == 5.0
        assert len(course["lmsGradeItems"]) > 0
        grade_item_ids = {item["id"] for item in course["lmsGradeItems"]}
        for comp in components:
            assert len(comp["items"]) >= 1
            scores = [item["score"] for item in comp["items"] if item["score"] is not None]
            assert len(scores) == len(comp["items"])
            assert comp["score"] == round(sum(scores) / len(scores), 2)
            for sub in comp["items"]:
                assert sub["lmsGradeItemId"] in grade_item_ids

    ddp1 = next(c for c in regular_courses if c["code"] == "CSGE601020")
    # Seeded numerics pinned from _DEMO_COURSES components (weighted rubric
    # evaluation): DDP1 = 87.76 (A), Kalkulus 1 = 77.7 (B+). Ranges assert the
    # demo rows are back at seed values, not mutated/shared-DB leftovers.
    assert 85 <= ddp1["numericScore"] <= 90
    assert ddp1["numericScore"] == 87.76
    assert ddp1["letterGrade"] == "A"
    kalkulus = next(c for c in regular_courses if c["code"] == "CSGE601012")
    assert 70 <= kalkulus["numericScore"] <= 82
    assert kalkulus["numericScore"] == 77.7
    assert kalkulus["letterGrade"] == "B+"
    ddp1_item_names = {
        sub["name"]
        for comp in ddp1["rubric"]["components"]
        for sub in comp["items"]
    }
    assert {"Lab 00", "Lab 09", "Kuis 1", "Kuis 2", "Keaktifan Kelas & Diskusi"} <= ddp1_item_names

    # Demo LMS status connected without mutating lms_connections table
    lms_res = client.get("/api/lms/status")
    assert lms_res.status_code == 200
    assert lms_res.json()["connected"] is True
    with db_session() as conn:
        assert conn.execute("SELECT COUNT(*) FROM lms_connections").fetchone()[0] == 0

    # Logout restores non-demo view cleanly (real course visible, demo courses hidden)
    out = client.post("/api/auth/logout")
    assert out.status_code == 200
    non_demo_courses = client.get("/api/courses?scope=all").json()["courses"]
    assert [c["id"] for c in non_demo_courses] == [real_course_id]

    # Simulate legacy demo-v1 rows in SQLite and verify next demo login auto-upgrades to demo-v5
    # without touching owner_id IS NULL rows
    with db_session() as conn:
        conn.execute(
            "UPDATE courses SET lms_course_id = NULL, rubric_json = NULL, lms_grade_items_json = '[]' WHERE owner_id = 'demo-ilkom-sem1'"
        )
        conn.execute(
            "DELETE FROM assignments WHERE owner_id = 'demo-ilkom-sem1' AND id > 'demo-sem1-asgn-16'"
        )

    # 2. Credential login (`demo.ilkom` / `demo123`) via `/api/auth/login`
    cred_res = client.post(
        "/api/auth/login",
        json={"username": "demo.ilkom", "password": "demo123"},
    )
    assert cred_res.status_code == 200
    assert cred_res.json()["user"]["username"] == "demo.ilkom"
    upgraded_courses = client.get("/api/courses?scope=all").json()["courses"]
    assert len(upgraded_courses) == 6
    assert all(str(c["lmsCourseId"]).startswith("demo-v5:") for c in upgraded_courses)
    upgraded_regular = [c for c in upgraded_courses if c["code"] != "EPT"]
    assert len(upgraded_regular) == 5
    assert all(len(c["lmsGradeItems"]) > 0 for c in upgraded_regular)
    upgraded_asgn = client.get("/api/assignments").json()["assignments"]
    assert len(upgraded_asgn) == 20
    assert len([a for a in upgraded_asgn if a["score"] is not None]) == 19

    # Real user course (owner_id IS NULL) remains untouched after upgrade
    client.post("/api/auth/logout")
    after_real = client.get("/api/courses?scope=all").json()["courses"]
    assert [c["id"] for c in after_real] == [real_course_id]


def test_curriculum_plan_sqlite_persistence_and_isolation(
    client: TestClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    # Unauthenticated requests -> 401
    assert client.get("/api/curriculum/plan?program=ilkom").status_code == 401
    assert (
        client.put(
            "/api/curriculum/plan",
            json={
                "programKey": "ilkom",
                "currentSemester": 2,
                "manualCompletedIds": ["ddp1"],
                "plannedSodokIds": ["statprob"],
                "deferredCompulsoryIds": [],
            },
        ).status_code
        == 401
    )

    # Login as demo user
    assert client.post("/api/auth/demo").status_code == 200

    # Invalid program query -> 400
    assert client.get("/api/curriculum/plan?program=unknown").status_code == 400

    # Initial GET returns empty default plan
    init_res = client.get("/api/curriculum/plan?program=ilkom")
    assert init_res.status_code == 200
    assert init_res.json() == {
        "programKey": "ilkom",
        "currentSemester": None,
        "manualCompletedIds": [],
        "plannedSodokIds": [],
        "deferredCompulsoryIds": [],
        "updatedAt": None,
    }

    # PUT upserts and deduplicates while preserving order
    save_res = client.put(
        "/api/curriculum/plan",
        json={
            "programKey": "ilkom",
            "currentSemester": 2,
            "manualCompletedIds": ["ddp1", "matdis1", "ddp1", " "],
            "plannedSodokIds": ["statprob", "strukdat", "statprob"],
            "deferredCompulsoryIds": ["mpkt"],
        },
    )
    assert save_res.status_code == 200
    saved = save_res.json()
    assert saved["programKey"] == "ilkom"
    assert saved["currentSemester"] == 2
    assert saved["manualCompletedIds"] == ["ddp1", "matdis1"]
    assert saved["plannedSodokIds"] == ["statprob", "strukdat"]
    assert saved["deferredCompulsoryIds"] == ["mpkt"]
    assert isinstance(saved["updatedAt"], int)

    # Reload GET returns persisted SQLite row
    reload_res = client.get("/api/curriculum/plan?program=ilkom")
    assert reload_res.status_code == 200
    assert reload_res.json() == saved

    # Separate programKey (`si`) for same user is independent
    si_init = client.get("/api/curriculum/plan?program=si")
    assert si_init.status_code == 200
    assert si_init.json()["plannedSodokIds"] == []

    si_save = client.put(
        "/api/curriculum/plan",
        json={
            "programKey": "si",
            "currentSemester": 3,
            "manualCompletedIds": [],
            "plannedSodokIds": ["pbd"],
            "deferredCompulsoryIds": [],
        },
    )
    assert si_save.status_code == 200
    assert client.get("/api/curriculum/plan?program=ilkom").json()["plannedSodokIds"] == [
        "statprob",
        "strukdat",
    ]
    assert client.get("/api/curriculum/plan?program=si").json()["plannedSodokIds"] == ["pbd"]

    # Switch to a real authenticated user via CAS callback -> isolated from demo user
    client.post("/api/auth/logout")

    def cas_handler(request: httpx.Request) -> httpx.Response:
        if "/serviceValidate" in request.url.path:
            return httpx.Response(
                200,
                text="""
                <cas:serviceResponse xmlns:cas="http://www.yale.edu/tp/cas">
                  <cas:authenticationSuccess>
                    <cas:user>real.student</cas:user>
                    <cas:attributes>
                      <cas:nama>Real Student</cas:nama>
                      <cas:npm>2506111222</cas:npm>
                      <cas:kd_org>01.00.12.01</cas:kd_org>
                    </cas:attributes>
                  </cas:authenticationSuccess>
                </cas:serviceResponse>
                """,
            )
        return httpx.Response(404)

    _patch_httpx_mock_transport(monkeypatch, sso_mod, cas_handler)
    cb = client.get(
        "/api/auth/sso/callback?ticket=ST-PLAN-1&next=/curriculum",
        follow_redirects=False,
    )
    assert cb.status_code == 302

    real_init = client.get("/api/curriculum/plan?program=ilkom")
    assert real_init.status_code == 200
    assert real_init.json()["plannedSodokIds"] == []

    assert (
        client.put(
            "/api/curriculum/plan",
            json={
                "programKey": "ilkom",
                "currentSemester": 4,
                "manualCompletedIds": ["basdat"],
                "plannedSodokIds": ["jarkom"],
                "deferredCompulsoryIds": [],
            },
        ).status_code
        == 200
    )

    # Demo user's saved plan remains unchanged
    assert client.post("/api/auth/demo").status_code == 200
    demo_after = client.get("/api/curriculum/plan?program=ilkom")
    assert demo_after.status_code == 200
    assert demo_after.json()["plannedSodokIds"] == ["statprob", "strukdat"]
    assert demo_after.json()["currentSemester"] == 2


def test_rubric_score_edit_syncs_to_grade_items_and_assignment(
    client: TestClient,
) -> None:
    """One-source rule: editing a rubric sub-item score updates the
    course numericScore/IPK, the linked LMS grade item, and the tugas
    DTO score immediately (no resync), in percentages -> raw conversion.
    """
    create_res = client.post(
        "/api/courses",
        json={
            "code": "CSGE602070",
            "name": "Basis Data",
            "semester": 3,
            "semesterLabel": "Gasal 2026/2027",
            "isCurrentSemester": True,
            "credits": 4,
        },
    )
    assert create_res.status_code == 201
    course_id = create_res.json()["course"]["id"]

    grade_items = [
        {
            "id": "801",
            "name": "Kuis 1",
            "itemModule": "quiz",
            "score": 5.0,
            "maxScore": 10.0,
            "percentage": 50.0,
        }
    ]
    with db_session() as conn:
        conn.execute(
            "UPDATE courses SET lms_grade_items_json = ? WHERE id = ?",
            (json.dumps(grade_items), course_id),
        )
        conn.execute(
            """
            INSERT INTO assignments (
                id, course_id, course_name, title, due_at, status, source,
                lms_assignment_id, lms_url, score, max_score, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'lms', ?, NULL, ?, ?, ?)
            """,
            (
                "a-rubric-sync-1",
                course_id,
                "Basis Data",
                "Kuis 1",
                None,
                "done",
                "gradequiz-801",
                5.0,
                10.0,
                int(time.time() * 1000),
            ),
        )

    def _fetch_assignment() -> dict[str, Any]:
        res = client.get("/api/assignments")
        assert res.status_code == 200
        return next(
            a
            for a in res.json()["assignments"]
            if a["id"] == "a-rubric-sync-1"
        )

    def _fetch_course() -> dict[str, Any]:
        res = client.get("/api/courses?scope=all")
        assert res.status_code == 200
        return next(c for c in res.json()["courses"] if c["id"] == course_id)

    def _rubric_payload(score: Any, grade_mode: str = "projected") -> dict[str, Any]:
        return {
            "rubric": {
                "templateKey": "custom",
                "maxScoreCap": 100,
                "gradeMode": grade_mode,
                "components": [
                    {
                        "id": "kuis-1",
                        "name": "Kuis",
                        "category": "kuis",
                        "weight": 100,
                        "frequencyNote": "1x",
                        "score": None,
                        "items": [
                            {
                                "id": "sub-801",
                                "name": "Kuis 1",
                                "score": score,
                                "lmsGradeItemId": "801",
                            }
                        ],
                    }
                ],
            }
        }

    # Baseline: live grade item (5.0/10.0) mirrors into the tugas DTO.
    initial = _fetch_assignment()
    assert initial["score"] == 5.0
    assert initial["maxScore"] == 10.0

    # Rubric edit: sub-item 90% -> course score A, grade item 9.0/10.0,
    # and the assignment DTO follows immediately (snapshot still 5.0).
    patch_res = client.patch(
        f"/api/courses/{course_id}", json=_rubric_payload(90)
    )
    assert patch_res.status_code == 200
    patched_course = patch_res.json()["course"]
    assert patched_course["numericScore"] == 90.0
    assert patched_course["letterGrade"] == "A"

    synced_item = _fetch_course()["lmsGradeItems"][0]
    assert synced_item["id"] == "801"
    assert synced_item["score"] == 9.0
    assert synced_item["percentage"] == 90.0
    assert synced_item["maxScore"] == 10.0

    synced_assignment = _fetch_assignment()
    assert synced_assignment["score"] == 9.0
    assert synced_assignment["maxScore"] == 10.0

    # Clearing the sub-item score ungrades the grade item and the tugas.
    clear_res = client.patch(
        f"/api/courses/{course_id}", json=_rubric_payload(None)
    )
    assert clear_res.status_code == 200
    assert clear_res.json()["course"]["numericScore"] is None

    cleared_item = _fetch_course()["lmsGradeItems"][0]
    assert cleared_item["score"] is None
    assert cleared_item["percentage"] is None

    cleared_assignment = _fetch_assignment()
    assert cleared_assignment["score"] is None
    assert cleared_assignment["maxScore"] == 10.0

    # Manual grade mode: course grade only, no sync-back into grade items.
    manual_res = client.patch(
        f"/api/courses/{course_id}",
        json={**_rubric_payload(80, grade_mode="manual"), "numericScore": 70.0},
    )
    assert manual_res.status_code == 200
    assert manual_res.json()["course"]["numericScore"] == 70.0
    assert _fetch_course()["lmsGradeItems"][0]["score"] is None
    assert _fetch_assignment()["score"] is None


# ---------------------------------------------------------------------------
# 7. Manual assignment score propagation into course rubric / IPK
# ---------------------------------------------------------------------------


def _fetch_course_by_id(client: TestClient, course_id: str) -> dict[str, Any]:
    res = client.get("/api/courses?scope=all")
    assert res.status_code == 200
    return next(c for c in res.json()["courses"] if c["id"] == course_id)


def _rubric_subitem(course: dict[str, Any], subitem_id: str) -> dict[str, Any]:
    for component in course["rubric"]["components"]:
        for item in component["items"]:
            if item["id"] == subitem_id:
                return item
    raise AssertionError(f"rubric sub-item {subitem_id} not found")


def test_manual_assignment_score_propagates_to_rubric_and_ipk(
    client: TestClient,
) -> None:
    create_res = client.post(
        "/api/courses",
        json={
            "code": "CSGE601020",
            "name": "Dasar-Dasar Pemrograman 1",
            "semester": 1,
            "semesterLabel": "Gasal 2026/2027",
            "isCurrentSemester": True,
            "credits": 4,
            "rubric": {
                "templateKey": "custom",
                "maxScoreCap": 100,
                "gradeMode": "projected",
                "components": [
                    {
                        "id": "k1",
                        "name": "Kuis",
                        "category": "kuis",
                        "weight": 100,
                        "frequencyNote": "4x",
                        "score": None,
                        "items": [
                            {
                                "id": "q1",
                                "name": "Kuis 1",
                                "score": None,
                                "lmsGradeItemId": None,
                            }
                        ],
                    }
                ],
            },
        },
    )
    assert create_res.status_code == 201
    course_id = create_res.json()["course"]["id"]

    # Create a manual assignment whose title matches the planned slot q1:
    # 18/20 = 90% must flow into the rubric sub-item and the course grade.
    a_res = client.post(
        "/api/assignments",
        json={
            "courseId": course_id,
            "courseName": "Dasar-Dasar Pemrograman 1",
            "title": "Kuis 1",
            "score": 18,
            "maxScore": 20,
        },
    )
    assert a_res.status_code == 201
    assignment = a_res.json()["assignment"]
    assignment_id = assignment["id"]
    assert assignment["score"] == 18
    assert assignment["maxScore"] == 20

    course = _fetch_course_by_id(client, course_id)
    subitem = _rubric_subitem(course, "q1")
    assert subitem["score"] == 90
    assert subitem["lmsGradeItemId"] == f"manual:{assignment_id}"
    assert course["numericScore"] == 90
    assert course["letterGrade"] == "A"
    assert course["gradePoint"] == 4.0

    synthetic = [
        item
        for item in course["lmsGradeItems"]
        if item["id"] == f"manual:{assignment_id}"
    ]
    assert len(synthetic) == 1
    assert synthetic[0]["score"] == 18
    assert synthetic[0]["maxScore"] == 20
    assert synthetic[0]["percentage"] == 90
    assert synthetic[0]["itemModule"] == "quiz"

    # The live list DTO resolves the score from the synthetic grade item.
    listed = client.get("/api/assignments").json()["assignments"]
    live = next(a for a in listed if a["id"] == assignment_id)
    assert live["score"] == 18
    assert live["maxScore"] == 20

    # Score-only PATCH keeps maxScore and recomputes the course grade:
    # 10/20 = 50% -> numeric 50, letter D.
    patch_res = client.patch(
        f"/api/assignments/{assignment_id}", json={"score": 10}
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["assignment"]["score"] == 10
    assert patch_res.json()["assignment"]["maxScore"] == 20

    course = _fetch_course_by_id(client, course_id)
    assert _rubric_subitem(course, "q1")["score"] == 50
    assert course["numericScore"] == 50
    assert course["letterGrade"] == "D"

    # Explicit null clears the score: the planned slot stays but is
    # unlinked/unscored, the synthetic grade item is gone, grade resets.
    clear_res = client.patch(
        f"/api/assignments/{assignment_id}", json={"score": None}
    )
    assert clear_res.status_code == 200
    assert clear_res.json()["assignment"]["score"] is None

    course = _fetch_course_by_id(client, course_id)
    subitem = _rubric_subitem(course, "q1")
    assert subitem["score"] is None
    assert subitem["lmsGradeItemId"] is None
    assert course["numericScore"] is None
    assert course["letterGrade"] is None
    assert all(
        item["id"] != f"manual:{assignment_id}"
        for item in course["lmsGradeItems"]
    )

    # Re-adding a score relinks the planned slot, then deleting the
    # assignment removes every trace of the synthetic link.
    readd_res = client.patch(
        f"/api/assignments/{assignment_id}", json={"score": 18}
    )
    assert readd_res.status_code == 200
    course = _fetch_course_by_id(client, course_id)
    assert _rubric_subitem(course, "q1")["score"] == 90
    assert _rubric_subitem(course, "q1")["lmsGradeItemId"] == (
        f"manual:{assignment_id}"
    )

    assert client.delete(f"/api/assignments/{assignment_id}").status_code == 200
    course = _fetch_course_by_id(client, course_id)
    subitem = _rubric_subitem(course, "q1")
    assert subitem["score"] is None
    assert subitem["lmsGradeItemId"] is None
    assert course["numericScore"] is None
    assert course["letterGrade"] is None
    assert all(
        item["id"] != f"manual:{assignment_id}"
        for item in course["lmsGradeItems"]
    )


def test_manual_assignment_score_respects_manual_course_grade(
    client: TestClient,
) -> None:
    # Rubric-less manual course graded by an explicit letter only.
    create_res = client.post(
        "/api/courses",
        json={
            "code": "UIGE600003",
            "name": "Bahasa Inggris Akademik",
            "semester": 1,
            "isCurrentSemester": True,
            "credits": 2,
            "letterGrade": "B+",
        },
    )
    assert create_res.status_code == 201
    course = create_res.json()["course"]
    course_id = course["id"]
    assert course["letterGrade"] == "B+"
    assert course["gradePoint"] == 3.3
    assert course["rubric"] is None

    # Score without maxScore defaults the stored max to 100. The course
    # grade must stay untouched (manual mode), while the synthetic grade
    # item is still stored as the display source.
    a_res = client.post(
        "/api/assignments",
        json={
            "courseId": course_id,
            "courseName": "Bahasa Inggris Akademik",
            "title": "Tugas Mandiri 1",
            "score": 80,
        },
    )
    assert a_res.status_code == 201
    assignment = a_res.json()["assignment"]
    assert assignment["score"] == 80
    assert assignment["maxScore"] == 100

    course = _fetch_course_by_id(client, course_id)
    assert course["letterGrade"] == "B+"
    assert course["gradePoint"] == 3.3
    assert course["numericScore"] is None
    assert course["rubric"] is None
    synthetic = [
        item
        for item in course["lmsGradeItems"]
        if item["id"] == f"manual:{assignment['id']}"
    ]
    assert len(synthetic) == 1
    assert synthetic[0]["score"] == 80
    assert synthetic[0]["maxScore"] == 100
    assert synthetic[0]["percentage"] == 80


def test_lms_assignment_ignores_payload_score(client: TestClient) -> None:
    c_res = client.post(
        "/api/courses",
        json={"code": "CSCM601150", "name": "Kalkulus 1", "credits": 3},
    )
    assert c_res.status_code == 201
    course_id = c_res.json()["course"]["id"]

    with db_session() as conn:
        conn.execute(
            """
            INSERT INTO assignments (
                id, course_id, course_name, title, due_at, status, source,
                lms_assignment_id, lms_url, score, max_score, updated_at
            ) VALUES (?, ?, ?, ?, ?, ?, 'lms', ?, NULL, ?, ?, ?)
            """,
            (
                "a-lms-score-1",
                course_id,
                "Kalkulus 1",
                "Kuis 1",
                None,
                "done",
                "quiz-101",
                7.0,
                10.0,
                int(time.time() * 1000),
            ),
        )

    # A score in the payload is ignored for LMS rows: the SCELE mirror
    # (7.0/10.0) is kept as-is and nothing errors.
    patch_res = client.patch(
        "/api/assignments/a-lms-score-1",
        json={"score": 99, "maxScore": 100},
    )
    assert patch_res.status_code == 200
    patched = patch_res.json()["assignment"]
    assert patched["score"] == 7.0
    assert patched["maxScore"] == 10.0

    with db_session() as conn:
        row = conn.execute(
            "SELECT score, max_score FROM assignments WHERE id = 'a-lms-score-1'"
        ).fetchone()
    assert row["score"] == 7.0
    assert row["max_score"] == 10.0


def test_manual_assignment_zero_score_is_graded_not_waiting(
    client: TestClient,
) -> None:
    """score=0 is a real grade (E, counts as graded) — distinct from null (waiting)."""
    create_res = client.post(
        "/api/courses",
        json={
            "code": "CSGE601020",
            "name": "Dasar-Dasar Pemrograman 1",
            "semester": 1,
            "credits": 4,
            "rubric": {
                "templateKey": "custom",
                "maxScoreCap": 100,
                "gradeMode": "projected",
                "components": [
                    {
                        "id": "k1",
                        "name": "Kuis",
                        "category": "kuis",
                        "weight": 100,
                        "frequencyNote": "4x",
                        "score": None,
                        "items": [
                            {
                                "id": "q1",
                                "name": "Kuis 1",
                                "score": None,
                                "lmsGradeItemId": None,
                            }
                        ],
                    }
                ],
            },
        },
    )
    assert create_res.status_code == 201
    course_id = create_res.json()["course"]["id"]

    # Before any score: waiting state (null everywhere, no grade yet).
    before = _fetch_course_by_id(client, course_id)
    assert _rubric_subitem(before, "q1")["score"] is None
    assert before["numericScore"] is None
    assert before["letterGrade"] is None

    # score=0/maxScore=100 is GRADED: DTO keeps 0.0, sub-item becomes 0,
    # and the course resolves to numeric 0 / letter E (not "waiting").
    a_res = client.post(
        "/api/assignments",
        json={
            "courseId": course_id,
            "courseName": "Dasar-Dasar Pemrograman 1",
            "title": "Kuis 1",
            "status": "done",
            "score": 0,
            "maxScore": 100,
        },
    )
    assert a_res.status_code == 201
    assert a_res.json()["assignment"]["score"] == 0

    after_zero = _fetch_course_by_id(client, course_id)
    assert _rubric_subitem(after_zero, "q1")["score"] == 0
    assert after_zero["numericScore"] == 0
    assert after_zero["letterGrade"] == "E"
    assert after_zero["gradePoint"] == 0.0

    # Clearing back to null returns to the waiting state (no grade).
    assignment_id = a_res.json()["assignment"]["id"]
    patch_res = client.patch(
        f"/api/assignments/{assignment_id}", json={"score": None}
    )
    assert patch_res.status_code == 200
    assert patch_res.json()["assignment"]["score"] is None
    after_clear = _fetch_course_by_id(client, course_id)
    assert _rubric_subitem(after_clear, "q1")["score"] is None
    assert after_clear["numericScore"] is None
    assert after_clear["letterGrade"] is None


def test_extract_grade_items_captures_item_instance() -> None:
    extracted = scele_mod._extract_course_grade_items(
        {
            "usergrades": [
                {
                    "gradeitems": [
                        {"id": 8012, "itemtype": "mod", "itemmodule": "assign", "itemname": "Lab 01", "iteminstance": 901, "graderaw": 88, "grademax": 100},
                        {"id": 8013, "itemtype": "mod", "itemmodule": "quiz", "itemname": "Kuis 1", "iteminstance": "0902", "graderaw": 9, "grademax": 10},
                        {"id": 8014, "itemtype": "manual", "itemname": "Bonus Manual", "graderaw": 5, "grademax": 10},
                        {"id": 99, "itemtype": "course", "itemname": "Course total", "graderaw": 80, "grademax": 100},
                    ]
                }
            ]
        }
    )
    assert [item["itemInstance"] for item in extracted] == ["901", "902", None]
    assert extracted[0]["itemModule"] == "assign"


def test_adapter_backfills_assign_grade_items_and_none_on_grade_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    state = {"fail_grades": False}

    async def fake_call(
        base_url: str,
        token: str,
        wsfunction: str,
        params: Any = None,
        client: Any = None,
    ) -> Any:
        if wsfunction == "core_course_get_categories":
            return [{"id": 5, "name": "Gasal 2026/2027", "parent": 0}]
        if wsfunction == "core_enrol_get_users_courses":
            return [
                {
                    "id": 201,
                    "shortname": "CSGE601020-2026",
                    "fullname": "Dasar-Dasar Pemrograman 1 (Gasal 2026/2027)",
                    "category": 5,
                    "hidden": False,
                }
            ]
        if wsfunction == "mod_assign_get_assignments":
            return {"courses": []}
        if wsfunction == "mod_quiz_get_quizzes_by_courses":
            return {"quizzes": []}
        if wsfunction == "core_calendar_get_action_events_by_timesort":
            return {"events": []}
        if wsfunction == "gradereport_user_get_grade_items":
            if state["fail_grades"]:
                raise RuntimeError("gradebook boom")
            return {
                "usergrades": [
                    {
                        "gradeitems": [
                            {"id": 9001, "itemtype": "mod", "itemmodule": "assign", "itemname": "Lab 07", "iteminstance": 777, "graderaw": 88, "grademax": 100},
                            {"id": 9002, "itemtype": "mod", "itemmodule": "quiz", "itemname": "Kuis 9", "iteminstance": 888, "graderaw": 9, "grademax": 10},
                        ]
                    }
                ]
            }
        return {}

    monkeypatch.setattr(scele_mod, "_call_moodle_ws", fake_call)
    adapter = SceleAdapter()

    res = asyncio.run(
        adapter.fetch_sync_data(
            "https://scele.cs.ui.ac.id", token="t", user_id=77, entry_year=2026
        )
    )
    by_id = {a["lmsAssignmentId"]: a for a in res["assignments"]}
    # Assign grade items are backfilled too (not only quizzes), keyed by
    # the Moodle instance id with the stable grade-item link attached.
    assert by_id["777"]["score"] == 88
    assert by_id["777"]["lmsGradeItemId"] == "9001"
    assert by_id["777"]["status"] == "done"
    assert by_id["gradequiz-9002"]["score"] == 9
    assert res["courses"][0]["lmsGradeItems"][0]["itemInstance"] == "777"

    # Gradebook failure must surface as None (preserve stored items at
    # sync), never as an empty list that would wipe them.
    state["fail_grades"] = True
    res_fail = asyncio.run(
        adapter.fetch_sync_data(
            "https://scele.cs.ui.ac.id", token="t", user_id=77, entry_year=2026
        )
    )
    assert res_fail["courses"][0]["lmsGradeItems"] is None
    assert res_fail["courses"][0]["numericScore"] is None


def test_refresh_stored_rubric_and_soft_practice_exemption() -> None:
    from app.services.rubric import refresh_rubric_scores_from_grade_items

    rubric = {
        "templateKey": "custom",
        "maxScoreCap": 100,
        "gradeMode": "projected",
        "components": [
            {
                "id": "lab",
                "name": "Praktikum Lab",
                "category": "praktikum",
                "weight": 15,
                "frequencyNote": "10x",
                "score": None,
                "items": [
                    {"id": "slot-1", "name": "Lab 1", "score": None, "lmsGradeItemId": None},
                    {"id": "lms-8001", "name": "Lab 2", "score": 50, "lmsGradeItemId": "8001"},
                    {"id": "manual-x", "name": "Extra Manual", "score": 70, "lmsGradeItemId": "manual:abc"},
                ],
            },
            {
                "id": "uts",
                "name": "UTS",
                "category": "uts",
                "weight": 25,
                "frequencyNote": "1x",
                "score": 60,
                "items": [],
            },
        ],
    }
    grade_items = [
        {"id": "8001", "name": "Lab 2", "itemModule": "assign", "score": 9, "maxScore": 10, "percentage": 90},
        {"id": "8002", "name": "Lab 01", "itemModule": "assign", "score": 80, "maxScore": 100, "percentage": 80},
        {"id": "8003", "name": "UTS Bag A", "itemModule": "quiz", "score": 68.79, "maxScore": 80, "percentage": 85.99},
        {"id": "8004", "name": "UTS Bag B", "itemModule": "quiz", "score": 12, "maxScore": 12, "percentage": 100},
    ]
    refreshed = refresh_rubric_scores_from_grade_items(rubric, grade_items)
    lab_items = refreshed["components"][0]["items"]
    # Planned slot adopts the zero-padded Lab 01 grade item by stem.
    assert lab_items[0]["score"] == 80
    assert lab_items[0]["lmsGradeItemId"] == "8002"
    # Already-linked sub-item follows the current LMS percentage.
    assert lab_items[1]["score"] == 90
    # Manual synthetic sub-items are never touched by LMS refresh.
    assert lab_items[2]["score"] == 70
    assert lab_items[2]["lmsGradeItemId"] == "manual:abc"
    # Single-exam component recombines its bag items (raw-weighted).
    assert refreshed["components"][1]["score"] == 87.82
    validate_course_rubric(refreshed)

    # Manual gradeMode: stored scores are the source of truth, unchanged.
    manual_rubric = {**rubric, "gradeMode": "manual"}
    manual_refreshed = refresh_rubric_scores_from_grade_items(manual_rubric, grade_items)
    assert manual_refreshed["components"][0]["items"][0]["score"] is None
    assert manual_refreshed["components"][1]["score"] == 60

    # Soft practice patterns (lab name suffix) only drop while ungraded;
    # hard patterns (latihan/past-year) drop even when graded.
    kept = filter_meaningful_lms_grade_items(
        [
            {"id": "1", "name": "Lab 09 - Tito", "itemModule": "assign", "score": 88, "maxScore": 100, "percentage": 88},
            {"id": "2", "name": "Latihan UTS Bagian B", "itemModule": "quiz", "score": 10, "maxScore": 10, "percentage": 100},
            {"id": "3", "name": "Lab 10 - Andi", "itemModule": "assign", "score": None, "maxScore": 100, "percentage": None},
            {"id": "4", "name": "Lab 11", "itemModule": "assign", "score": None, "maxScore": 100, "percentage": None},
        ]
    )
    assert [item["name"] for item in kept] == ["Lab 09 - Tito", "Lab 11"]
    assert is_practice_or_non_graded_item("Lab 09 - Tito", "assign", has_score=True) is False
    assert is_practice_or_non_graded_item("Lab 09 - Tito", "assign", has_score=False) is True
    assert is_practice_or_non_graded_item("Latihan UTS", "quiz", has_score=True) is True


def test_exam_component_sync_back_to_grade_items() -> None:
    from app.routers.courses import _sync_rubric_scores_to_grade_items

    def make_items() -> list[dict[str, Any]]:
        return [
            {"id": "a1", "name": "UTS Bag A", "itemModule": "quiz", "score": 68.79, "maxScore": 80, "percentage": 85.99},
            {"id": "a2", "name": "UTS Bag B", "itemModule": "quiz", "score": 12, "maxScore": 12, "percentage": 100},
            {"id": "u1", "name": "UAS", "itemModule": "quiz", "score": 70, "maxScore": 100, "percentage": 70},
            {"id": "p1", "name": "UTS Gasal 2024", "itemModule": "quiz", "score": 50, "maxScore": 100, "percentage": 50},
        ]

    def rubric_with(uts_score: Any) -> dict[str, Any]:
        return {
            "components": [
                {"id": "uts", "name": "UTS", "category": "uts", "weight": 25, "frequencyNote": "1x", "score": uts_score, "items": []},
                {"id": "uas", "name": "UAS", "category": "uas", "weight": 30, "frequencyNote": "1x", "score": 70, "items": []},
            ]
        }

    by_id = lambda items: {item["id"]: item for item in items}  # noqa: E731

    # Unchanged combined score (87.82): bag items must not be flattened.
    unchanged = by_id(_sync_rubric_scores_to_grade_items(rubric_with(87.82), make_items()))
    assert unchanged["a1"]["score"] == 68.79
    assert unchanged["a2"]["score"] == 12

    # Edited exam score distributes its percentage to every UTS bag item;
    # UAS and past-year noise items stay untouched.
    edited = by_id(_sync_rubric_scores_to_grade_items(rubric_with(90), make_items()))
    assert edited["a1"]["score"] == 72.0
    assert edited["a1"]["percentage"] == 90
    assert edited["a2"]["score"] == 10.8
    assert edited["a2"]["percentage"] == 90
    assert edited["u1"]["score"] == 70
    assert edited["p1"]["score"] == 50

    # Clearing the exam component clears its bag items only.
    cleared = by_id(_sync_rubric_scores_to_grade_items(rubric_with(None), make_items()))
    assert cleared["a1"]["score"] is None
    assert cleared["a2"]["percentage"] is None
    assert cleared["u1"]["score"] == 70
