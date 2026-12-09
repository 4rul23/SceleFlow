"""Pydantic v2 request/response schemas matching @ddp/shared."""

from __future__ import annotations

from typing import Annotated, Any, Literal
from urllib.parse import urlparse

from pydantic import (
    BaseModel,
    BeforeValidator,
    ConfigDict,
    Field,
    field_validator,
)

from app.services.gpa import LetterGrade

DataSource = Literal["manual", "lms"]
AssignmentStatus = Literal["todo", "in_progress", "done"]
LmsProvider = Literal["moodle", "canvas", "google_classroom", "custom"]
LmsConnectionStatus = Literal["disconnected", "connected", "error"]
RubricComponentCategory = Literal[
    "kuis",
    "tugas",
    "kelompok",
    "praktikum",
    "uts",
    "uas",
    "partisipasi",
    "lainnya",
]
RubricGradeMode = Literal["projected", "accumulated", "manual"]


def _strip_str(value: Any) -> Any:
    if isinstance(value, str):
        return value.strip()
    return value


def _validate_http_url(value: Any) -> Any:
    if not isinstance(value, str):
        return value
    cleaned = value.strip()
    parsed = urlparse(cleaned)
    if parsed.scheme not in ("http", "https") or not parsed.netloc:
        raise ValueError("URL tidak valid")
    return cleaned


TrimmedStr = Annotated[str, BeforeValidator(_strip_str)]
TrimmedOptionalStr = Annotated[str | None, BeforeValidator(_strip_str)]
HttpUrlStr = Annotated[str, BeforeValidator(_validate_http_url)]


class CamelModel(BaseModel):
    """Base schema supporting both snake_case and camelCase input/output."""

    model_config = ConfigDict(populate_by_name=True)


class CourseRubricSubItem(CamelModel):
    id: str
    name: TrimmedStr = Field(min_length=1, max_length=120)
    score: float | None = Field(default=None, ge=0, le=100)
    lms_grade_item_id: str | None = Field(default=None, alias="lmsGradeItemId")


class CourseRubricComponent(CamelModel):
    id: str
    name: TrimmedStr = Field(min_length=1, max_length=120)
    category: RubricComponentCategory
    weight: float = Field(ge=0, le=100)
    frequency_note: TrimmedStr = Field(
        default="", max_length=60, alias="frequencyNote"
    )
    score: float | None = Field(default=None, ge=0, le=100)
    items: list[CourseRubricSubItem] = Field(default_factory=list, max_length=30)


class CourseRubric(CamelModel):
    template_key: TrimmedStr = Field(
        default="custom", max_length=40, alias="templateKey"
    )
    max_score_cap: float = Field(
        default=100, ge=1, le=100, alias="maxScoreCap"
    )
    grade_mode: RubricGradeMode = Field(default="projected", alias="gradeMode")
    components: list[CourseRubricComponent] = Field(max_length=20)


class LmsGradeItem(CamelModel):
    id: str
    name: str
    item_module: str | None = Field(default=None, alias="itemModule")
    # Moodle grade_items.iteminstance: activity instance id for mod items
    # (assign/quiz/...). This is the name-proof link between a synced
    # assignment (whose lmsAssignmentId is the instance id) and its grade
    # item; absent for manual/calculated items.
    item_instance: str | None = Field(default=None, alias="itemInstance")
    score: float | None = None
    max_score: float | None = Field(default=None, alias="maxScore")
    percentage: float | None = None


class Course(CamelModel):
    id: str
    code: str
    name: str
    semester: int
    semester_label: str | None = Field(default=None, alias="semesterLabel")
    is_current_semester: bool = Field(alias="isCurrentSemester")
    is_excluded: bool = Field(default=False, alias="isExcluded")
    credits: int
    numeric_score: float | None = Field(default=None, alias="numericScore")
    letter_grade: LetterGrade | None = Field(default=None, alias="letterGrade")
    grade_point: float | None = Field(default=None, alias="gradePoint")
    source: DataSource
    lms_course_id: str | None = Field(default=None, alias="lmsCourseId")
    updated_at: int = Field(alias="updatedAt")
    rubric: CourseRubric | None = None
    lms_grade_items: list[LmsGradeItem] = Field(
        default_factory=list, alias="lmsGradeItems"
    )


class CreateCourseInput(CamelModel):
    code: TrimmedStr = Field(default="", max_length=32)
    name: TrimmedStr = Field(min_length=1, max_length=160)
    semester: int = Field(default=1, ge=1, le=14)
    semester_label: TrimmedOptionalStr = Field(
        default=None, max_length=80, alias="semesterLabel"
    )
    is_current_semester: bool = Field(default=True, alias="isCurrentSemester")
    is_excluded: bool = Field(default=False, alias="isExcluded")
    # 0 credits allowed for non-course items.
    credits: int = Field(ge=0, le=12)
    numeric_score: float | None = Field(
        default=None, ge=0, le=100, alias="numericScore"
    )
    letter_grade: LetterGrade | None = Field(default=None, alias="letterGrade")
    rubric: CourseRubric | None = None


class UpdateCourseInput(CamelModel):
    code: TrimmedOptionalStr = Field(default=None, max_length=32)
    name: TrimmedOptionalStr = Field(default=None, min_length=1, max_length=160)
    semester: int | None = Field(default=None, ge=1, le=14)
    semester_label: TrimmedOptionalStr = Field(
        default=None, max_length=80, alias="semesterLabel"
    )
    is_current_semester: bool | None = Field(
        default=None, alias="isCurrentSemester"
    )
    is_excluded: bool | None = Field(default=None, alias="isExcluded")
    credits: int | None = Field(default=None, ge=0, le=12)
    numeric_score: float | None = Field(
        default=None, ge=0, le=100, alias="numericScore"
    )
    letter_grade: LetterGrade | None = Field(default=None, alias="letterGrade")
    rubric: CourseRubric | None = None

    @field_validator(
        "code",
        "name",
        "semester",
        "is_current_semester",
        "is_excluded",
        "credits",
        mode="before",
    )
    @classmethod
    def _reject_null_for_non_nullable(cls, value: Any) -> Any:
        if value is None:
            raise ValueError("Field cannot be null")
        return value


class Assignment(CamelModel):
    id: str
    course_id: str | None = Field(default=None, alias="courseId")
    course_name: str = Field(alias="courseName")
    title: str
    due_at: str | None = Field(default=None, alias="dueAt")
    status: AssignmentStatus
    source: DataSource
    lms_assignment_id: str | None = Field(default=None, alias="lmsAssignmentId")
    # Persisted link to the matched grade item (LMS grade item id, or the
    # synthetic manual:<assignmentId> for manual-score assignments). Lets
    # resolvers reconnect score<->task by id instead of by title.
    lms_grade_item_id: str | None = Field(default=None, alias="lmsGradeItemId")
    lms_url: str | None = Field(default=None, alias="lmsUrl")
    # Read-only mirror of the matched SCELE grade item (see sync persistence).
    score: float | None = None
    max_score: float | None = Field(default=None, alias="maxScore")
    updated_at: int = Field(alias="updatedAt")


class CreateAssignmentInput(CamelModel):
    course_id: TrimmedOptionalStr = Field(default=None, alias="courseId")
    course_name: TrimmedStr = Field(
        min_length=1, max_length=160, alias="courseName"
    )
    title: TrimmedStr = Field(min_length=1, max_length=200)
    due_at: TrimmedOptionalStr = Field(default=None, alias="dueAt")
    status: AssignmentStatus = "todo"
    # Manual-assignment score (ignored for LMS-mirrored assignments).
    # score > maxScore is allowed (bonus); rubric pct is capped at 100
    # during propagation while the raw pair is preserved.
    score: float | None = Field(default=None, ge=0)
    max_score: float | None = Field(default=None, gt=0, alias="maxScore")


class UpdateAssignmentInput(CamelModel):
    course_id: TrimmedOptionalStr = Field(default=None, alias="courseId")
    course_name: TrimmedOptionalStr = Field(
        default=None, min_length=1, max_length=160, alias="courseName"
    )
    title: TrimmedOptionalStr = Field(default=None, min_length=1, max_length=200)
    due_at: TrimmedOptionalStr = Field(default=None, alias="dueAt")
    status: AssignmentStatus | None = None
    # Absent vs explicit null is distinguished via model_fields_set in the
    # router: omitting score keeps the stored value, sending null clears it.
    score: float | None = Field(default=None, ge=0)
    max_score: float | None = Field(default=None, gt=0, alias="maxScore")

    @field_validator("course_name", "title", "status", mode="before")
    @classmethod
    def _reject_null_for_non_nullable(cls, value: Any) -> Any:
        if value is None:
            raise ValueError("Field cannot be null")
        return value


class SceleLoginInput(CamelModel):
    username: TrimmedStr = Field(min_length=1)
    password: str = Field(min_length=1)
    base_url: HttpUrlStr = Field(
        default="https://scele.cs.ui.ac.id", alias="baseUrl"
    )
    auto_sync_interval_minutes: int = Field(
        default=30, ge=0, le=360, alias="autoSyncIntervalMinutes"
    )


class SceleTokenInput(CamelModel):
    base_url: HttpUrlStr = Field(
        default="https://scele.cs.ui.ac.id", alias="baseUrl"
    )
    token: TrimmedStr = Field(min_length=8, max_length=256)
    auto_sync_interval_minutes: int = Field(
        default=30, ge=0, le=1440, alias="autoSyncIntervalMinutes"
    )


class LmsSettingsInput(CamelModel):
    auto_sync_interval_minutes: Literal[0, 15, 30, 60] = Field(
        alias="autoSyncIntervalMinutes"
    )


class GpaSummary(CamelModel):
    gpa: float
    total_credits: int = Field(alias="totalCredits")
    graded_credits: int = Field(alias="gradedCredits")


class CoursesListResponse(CamelModel):
    courses: list[Course]
    summary: GpaSummary
    active_semester_label: str | None = Field(
        default=None, alias="activeSemesterLabel"
    )
    current_semester_summary: GpaSummary = Field(alias="currentSemesterSummary")
    all_time_summary: GpaSummary = Field(alias="allTimeSummary")
    excluded_count: int | None = Field(default=None, alias="excludedCount")


class SupportedLmsProviderInfo(CamelModel):
    id: LmsProvider
    label: str
    description: str


class LmsStatusResponse(CamelModel):
    connected: bool
    provider: LmsProvider | None = None
    base_url: str | None = Field(default=None, alias="baseUrl")
    username: str | None = None
    full_name: str | None = Field(default=None, alias="fullName")
    active_semester_label: str | None = Field(
        default=None, alias="activeSemesterLabel"
    )
    auto_sync_interval_minutes: int = Field(alias="autoSyncIntervalMinutes")
    status: LmsConnectionStatus
    last_synced_at: int | None = Field(default=None, alias="lastSyncedAt")
    last_error: str | None = Field(default=None, alias="lastError")
    supported_providers: list[SupportedLmsProviderInfo] = Field(
        alias="supportedProviders"
    )
    note: str


class LmsSyncResponse(CamelModel):
    ok: bool
    code: str | None = None
    message: str
    active_semester_label: str | None = Field(
        default=None, alias="activeSemesterLabel"
    )
    synced_courses: int | None = Field(default=None, alias="syncedCourses")
    synced_assignments: int | None = Field(
        default=None, alias="syncedAssignments"
    )
    graded_courses: int | None = Field(default=None, alias="gradedCourses")
    synced_at: int | None = Field(default=None, alias="syncedAt")


class SsoUser(CamelModel):
    id: str
    username: str
    full_name: str = Field(alias="fullName")
    npm: str | None = None
    kd_org: str | None = Field(default=None, alias="kdOrg")
    faculty: str | None = None
    study_program: str | None = Field(default=None, alias="studyProgram")
    role: str
    initials: str
    last_login_at: int = Field(alias="lastLoginAt")


class AuthMeResponse(CamelModel):
    authenticated: bool
    user: SsoUser | None = None
    sso_login_url: str = Field(alias="ssoLoginUrl")
    cas_base_url: str = Field(alias="casBaseUrl")


class AuthLogoutResponse(CamelModel):
    ok: bool
    sso_logout_url: str = Field(alias="ssoLogoutUrl")


FasilkomProgramKey = Literal["ilkom", "si", "ai"]


class CurriculumPlanInput(CamelModel):
    program_key: FasilkomProgramKey = Field(alias="programKey")
    current_semester: int | None = Field(
        default=None, ge=1, le=8, alias="currentSemester"
    )
    manual_completed_ids: list[str] = Field(
        default_factory=list, max_length=200, alias="manualCompletedIds"
    )
    planned_sodok_ids: list[str] = Field(
        default_factory=list, max_length=200, alias="plannedSodokIds"
    )
    deferred_compulsory_ids: list[str] = Field(
        default_factory=list, max_length=200, alias="deferredCompulsoryIds"
    )
