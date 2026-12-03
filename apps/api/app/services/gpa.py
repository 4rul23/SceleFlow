"""UI Fasilkom GPA calculation and grade conversion helpers."""

from __future__ import annotations

import math
import sqlite3
from typing import Any, Literal, Mapping, Sequence

LetterGrade = Literal["A", "A-", "B+", "B", "B-", "C+", "C", "D", "E"]

GRADE_SCALE: dict[LetterGrade, float] = {
    "A": 4.0,
    "A-": 3.7,
    "B+": 3.3,
    "B": 3.0,
    "B-": 2.7,
    "C+": 2.3,
    "C": 2.0,
    "D": 1.0,
    "E": 0.0,
}

LETTER_GRADES: tuple[LetterGrade, ...] = (
    "A",
    "A-",
    "B+",
    "B",
    "B-",
    "C+",
    "C",
    "D",
    "E",
)

_SCORE_THRESHOLDS: tuple[tuple[float, LetterGrade], ...] = (
    (85.0, "A"),
    (80.0, "A-"),
    (75.0, "B+"),
    (70.0, "B"),
    (65.0, "B-"),
    (60.0, "C+"),
    (55.0, "C"),
    (40.0, "D"),
    (0.0, "E"),
)


def score_to_letter(score: float) -> LetterGrade:
    """Convert numeric score (0-100) into UI letter grade."""
    clamped = max(0.0, min(100.0, float(score)))
    for minimum, letter in _SCORE_THRESHOLDS:
        if clamped >= minimum:
            return letter
    return "E"


def letter_to_grade_point(letter: str) -> float | None:
    """Return grade point for a letter grade string, or None if invalid."""
    normalized = letter.strip().upper()
    if normalized in GRADE_SCALE:
        return GRADE_SCALE[normalized]  # type: ignore[index]
    return None


def resolve_course_grade(
    numeric_score: float | None = None,
    letter_grade: LetterGrade | str | None = None,
) -> dict[str, Any]:
    """Resolve numericScore, letterGrade, and gradePoint from score or letter."""
    if numeric_score is not None and math.isfinite(numeric_score):
        letter = score_to_letter(numeric_score)
        return {
            "numericScore": round(float(numeric_score), 2),
            "letterGrade": letter,
            "gradePoint": GRADE_SCALE[letter],
        }

    if letter_grade is not None:
        normalized = str(letter_grade).strip().upper()
        if normalized in GRADE_SCALE:
            return {
                "numericScore": None,
                "letterGrade": normalized,
                "gradePoint": GRADE_SCALE[normalized],  # type: ignore[index]
            }

    return {
        "numericScore": None,
        "letterGrade": None,
        "gradePoint": None,
    }


def _extract_field(item: Any, camel: str, snake: str) -> Any:
    if isinstance(item, sqlite3.Row):
        keys = item.keys()
        if camel in keys:
            return item[camel]
        if snake in keys:
            return item[snake]
        return None
    if isinstance(item, Mapping):
        if camel in item:
            return item[camel]
        return item.get(snake)
    if hasattr(item, snake):
        return getattr(item, snake)
    return getattr(item, camel, None)


def calculate_gpa(courses: Sequence[Any]) -> dict[str, Any]:
    """Compute weighted GPA summary matching @ddp/shared calculateGpa."""
    total_credits = 0.0
    graded_credits = 0.0
    weighted_points = 0.0

    for course in courses:
        credits = _extract_field(course, "credits", "credits")
        if (
            credits is None
            or isinstance(credits, bool)
            or not isinstance(credits, (int, float))
            or not math.isfinite(credits)
            or credits <= 0
        ):
            continue

        total_credits += credits
        grade_point = _extract_field(course, "gradePoint", "grade_point")
        if (
            grade_point is not None
            and not isinstance(grade_point, bool)
            and isinstance(grade_point, (int, float))
            and math.isfinite(grade_point)
        ):
            graded_credits += credits
            weighted_points += credits * grade_point

    gpa = round(weighted_points / graded_credits, 2) if graded_credits > 0 else 0
    return {
        "gpa": gpa,
        "totalCredits": int(total_credits) if total_credits.is_integer() else total_credits,
        "gradedCredits": int(graded_credits) if graded_credits.is_integer() else graded_credits,
    }


def predict_required_gpa(
    current_gpa: float,
    completed_credits: float,
    target_gpa: float,
    upcoming_credits: float,
) -> float | None:
    """Predict required GPA across upcoming credits to hit target cumulative GPA."""
    values = (current_gpa, completed_credits, target_gpa, upcoming_credits)
    if any(
        isinstance(v, bool)
        or not isinstance(v, (int, float))
        or not math.isfinite(v)
        for v in values
    ):
        return None
    if (
        completed_credits < 0
        or upcoming_credits <= 0
        or current_gpa < 0
        or current_gpa > 4
        or target_gpa < 0
        or target_gpa > 4
    ):
        return None

    total_credits_after = completed_credits + upcoming_credits
    required_points = target_gpa * total_credits_after - current_gpa * completed_credits
    return round(required_points / upcoming_credits, 2)
