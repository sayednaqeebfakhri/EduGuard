"""Course parsing and registration-guidance logic.

The BSIT pre-requisite spreadsheet stores prerequisites as free-form text
(e.g. ``IT-102: Computer Programming``, ``IT-103 Object Oriented Programming,
IT-235 Operating Systems``, ``Instructor's Permission``, ``Concurrent``, ...).
We extract the structured pieces we need (course codes + flags) and persist
both the raw text and the parsed list.
"""

from __future__ import annotations

import math
import re
from dataclasses import dataclass
from typing import Iterable

from sqlalchemy.orm import Session

from .models import Course, Prediction, Student

# Matches course codes like IT-102, MA-101, ST-101, T-233 (typo in source), IT-292 etc.
_CODE_RE = re.compile(r"\b([A-Z]{1,3})-?(\d{3})\b")
_PERMISSION_RE = re.compile(r"instructor'?s?\s*permission", re.IGNORECASE)
_CONCURRENT_RE = re.compile(r"concurrent", re.IGNORECASE)


def normalize_code(raw: str) -> str:
    """Normalise a course code to the ``XX-NNN`` form used elsewhere."""
    if raw is None:
        return ""
    cleaned = str(raw).strip().upper().replace(" ", "")
    match = _CODE_RE.search(cleaned)
    if not match:
        return cleaned
    prefix, number = match.groups()
    return f"{prefix}-{number}"


def parse_credit_hours(value: object) -> tuple[int, str | None]:
    """Convert credit-hour cells like ``3`` or ``"2+1"`` to a total int.

    Returns ``(total_int, original_text_or_None)``.
    """
    if value is None:
        return 0, None
    if isinstance(value, (int, float)) and not (isinstance(value, float) and math.isnan(value)):
        return int(value), None
    text = str(value).strip()
    if not text or text.lower() == "nan":
        return 0, None
    if "+" in text:
        parts = [p.strip() for p in text.split("+") if p.strip()]
        total = 0
        for part in parts:
            try:
                total += int(float(part))
            except ValueError:
                continue
        return total, text
    try:
        return int(float(text)), text if not text.isdigit() else None
    except ValueError:
        return 0, text


def parse_prerequisites(text: object) -> tuple[list[str], bool]:
    """Extract course codes from a prerequisite cell.

    Returns ``(codes, instructor_permission_required)``.
    """
    if text is None:
        return [], False
    if isinstance(text, float) and math.isnan(text):
        return [], False
    raw = str(text).strip()
    if not raw or raw.lower() == "nan":
        return [], False

    permission = bool(_PERMISSION_RE.search(raw))
    codes: list[str] = []
    seen: set[str] = set()
    for prefix, number in _CODE_RE.findall(raw):
        code = f"{prefix}-{number}"
        if code not in seen:
            seen.add(code)
            codes.append(code)
    return codes, permission


def parse_semester(value: object) -> int | None:
    if value is None:
        return None
    if isinstance(value, float) and math.isnan(value):
        return None
    try:
        sem = int(float(value))
    except (TypeError, ValueError):
        return None
    if 1 <= sem <= 8:
        return sem
    return None


def parse_difficulty(value: object) -> float | None:
    if value is None:
        return None
    if isinstance(value, float) and math.isnan(value):
        return None
    try:
        d = float(value)
    except (TypeError, ValueError):
        return None
    if 0 <= d <= 5:
        return d
    return None


# ---------------------------------------------------------------------------
# Excel import
# ---------------------------------------------------------------------------


@dataclass
class ImportStats:
    inserted: int = 0
    updated: int = 0
    skipped: int = 0
    total: int = 0


def import_courses_from_excel(db: Session, path: str, *, overwrite: bool = False) -> ImportStats:
    """Read the BSIT prerequisite spreadsheet and upsert courses.

    When ``overwrite`` is ``False`` (default), existing rows are left untouched
    so an admin's manual edits aren't blown away on subsequent imports.
    """
    import pandas as pd  # local import to avoid hard dependency at module import time

    df = pd.read_excel(path)
    stats = ImportStats()
    for _, row in df.iterrows():
        code = normalize_code(row.get("Course Code"))
        if not code or not _CODE_RE.match(code):
            stats.skipped += 1
            continue
        stats.total += 1

        title = str(row.get("Course Title", "")).strip()
        credit_total, credit_text = parse_credit_hours(row.get("Credit Hours"))
        prereq_text_raw = row.get("Pre-requisite")
        prereq_text = None
        if prereq_text_raw is not None and not (
            isinstance(prereq_text_raw, float) and math.isnan(prereq_text_raw)
        ):
            prereq_text = str(prereq_text_raw).strip() or None
        prereq_codes, permission = parse_prerequisites(prereq_text_raw)
        semester = parse_semester(row.get("Offered In"))
        difficulty = parse_difficulty(row.get("Difficulty out of 5"))

        existing = db.query(Course).filter(Course.code == code).first()
        if existing is None:
            db.add(
                Course(
                    code=code,
                    title=title or code,
                    credit_hours=credit_total,
                    credit_hours_text=credit_text,
                    prerequisite_text=prereq_text,
                    prerequisite_codes=prereq_codes,
                    offered_in_semester=semester,
                    difficulty=difficulty,
                    instructor_permission=1 if permission else 0,
                )
            )
            stats.inserted += 1
        elif overwrite:
            existing.title = title or existing.title
            existing.credit_hours = credit_total
            existing.credit_hours_text = credit_text
            existing.prerequisite_text = prereq_text
            existing.prerequisite_codes = prereq_codes
            existing.offered_in_semester = semester
            existing.difficulty = difficulty
            existing.instructor_permission = 1 if permission else 0
            db.add(existing)
            stats.updated += 1
        else:
            stats.skipped += 1
    db.commit()
    return stats


# ---------------------------------------------------------------------------
# Guidance / recommendation engine
# ---------------------------------------------------------------------------


def _latest_prediction(student: Student) -> Prediction | None:
    if not student.predictions:
        return None
    return sorted(student.predictions, key=lambda p: p.predicted_at, reverse=True)[0]


def is_weak_student(student: Student | None) -> bool:
    """A student is considered weak/at-risk if either:
       - their latest dropout prediction is medium/high, OR
       - they have a low GPA (< 2.5) or many failed courses (>= 2).
    """
    if student is None:
        return False
    prediction = _latest_prediction(student)
    if prediction and prediction.risk_level in {"medium", "high"}:
        return True
    if (student.gpa or 0) < 2.5:
        return True
    if (student.failed_courses or 0) >= 2:
        return True
    return False


def _course_warning(course: Course, weak: bool) -> str | None:
    diff = course.difficulty or 0
    if weak and diff >= 4:
        return (
            f"This course is rated {diff:.0f}/5 in difficulty. Based on your current "
            "academic standing, expect to put in extra study hours and seek tutoring."
        )
    if weak and diff >= 3:
        return (
            f"This course is moderately difficult ({diff:.0f}/5). Stay consistent with "
            "weekly revision to keep up."
        )
    if diff >= 4:
        return f"High-difficulty course ({diff:.0f}/5). Plan your schedule accordingly."
    return None


def _next_default_semester(passed: set[str], all_courses: Iterable[Course]) -> int | None:
    """Heuristic: pick the lowest semester that still has at least one unpassed core course."""
    candidates: list[int] = []
    for course in all_courses:
        if course.offered_in_semester is None:
            continue
        if course.code in passed:
            continue
        candidates.append(course.offered_in_semester)
    if not candidates:
        return None
    return min(candidates)


def build_guidance(
    db: Session,
    student: Student | None,
    passed_codes: list[str],
    failed_codes: list[str],
    target_semester: int | None,
    credit_limit: int,
    *,
    previous_semester: int | None = None,
) -> dict:
    """Core guidance algorithm. Returns a JSON-serialisable dict matching
    ``CourseGuidanceResponse``.
    """
    passed = {normalize_code(c) for c in passed_codes if c}
    failed = {normalize_code(c) for c in failed_codes if c}

    courses = db.query(Course).all()
    course_by_code = {c.code: c for c in courses}
    weak = is_weak_student(student)

    if target_semester is None:
        target_semester = _next_default_semester(passed, courses)

    eligible_in_target: list[Course] = []
    eligible_other: list[Course] = []
    blocked: list[dict] = []

    for course in courses:
        if course.code in passed:
            continue
        prereq_codes = [normalize_code(c) for c in (course.prerequisite_codes or []) if c]

        failed_prereqs = [c for c in prereq_codes if c in failed]
        missing_prereqs = [c for c in prereq_codes if c not in passed and c not in failed]

        if failed_prereqs:
            blocked.append(
                {
                    "code": course.code,
                    "title": course.title,
                    "reason": (
                        f"You failed {', '.join(failed_prereqs)} which is a prerequisite. "
                        "Re-take and pass that course before registering for this one."
                    ),
                    "missing_prerequisites": missing_prereqs,
                    "failed_prerequisites": failed_prereqs,
                }
            )
            continue

        if missing_prereqs:
            # Prerequisites neither passed nor failed = student hasn't taken them yet.
            # We surface only as "blocked because missing" if the course is offered in target semester.
            if target_semester is not None and course.offered_in_semester == target_semester:
                blocked.append(
                    {
                        "code": course.code,
                        "title": course.title,
                        "reason": (
                            f"Missing prerequisite(s): {', '.join(missing_prereqs)}. "
                            "Complete them in an earlier semester first."
                        ),
                        "missing_prerequisites": missing_prereqs,
                        "failed_prerequisites": [],
                    }
                )
            continue

        # Eligible — prereqs satisfied (or none).
        if target_semester is not None and course.offered_in_semester == target_semester:
            eligible_in_target.append(course)
        elif course.offered_in_semester is not None:
            eligible_other.append(course)
        # else: elective with no semester scheduled — skip from auto-suggestions

    # Sort: easier courses first if weak, lower semester first, then code
    def _sort_key(c: Course) -> tuple:
        return (
            c.difficulty if (weak and c.difficulty is not None) else 0,
            c.offered_in_semester or 99,
            c.code,
        )

    eligible_in_target.sort(key=_sort_key)
    eligible_other.sort(key=_sort_key)

    recommended: list[dict] = []
    deferred: list[dict] = []
    total_credits = 0

    def _push(course: Course, bucket: list[dict]) -> None:
        bucket.append(
            {
                "code": course.code,
                "title": course.title,
                "credit_hours": course.credit_hours,
                "offered_in_semester": course.offered_in_semester,
                "difficulty": course.difficulty,
                "warning": _course_warning(course, weak),
            }
        )

    for course in eligible_in_target:
        ch = course.credit_hours or 0
        if total_credits + ch <= credit_limit:
            _push(course, recommended)
            total_credits += ch
        else:
            _push(course, deferred)

    # Fill remaining credits from other-semester eligible courses if no target match
    if target_semester is None or not recommended:
        for course in eligible_other:
            ch = course.credit_hours or 0
            if total_credits + ch <= credit_limit:
                _push(course, recommended)
                total_credits += ch
            else:
                _push(course, deferred)
                if total_credits >= credit_limit:
                    break

    notes: list[str] = []
    if target_semester is not None:
        notes.append(
            f"Registration semester {target_semester}: recommendations are grouped from courses catalogued "
            f"for that semester; prerequisites use the passed/failed coursework you supplied."
        )
    if (
        previous_semester is not None
        and target_semester is not None
        and previous_semester == target_semester - 1
    ):
        notes.append(
            f"Your Pass/Fail entries for semester {previous_semester} are combined with any "
            "earlier-passed courses you listed, then checked against each prerequisite chain."
        )
    if weak:
        notes.append(
            "Your recent academic profile suggests you're at risk. We've prioritised "
            "lighter and lower-difficulty courses first."
        )
    if failed:
        notes.append(
            f"You reported {len(failed)} failed course(s). Re-taking them should be a top priority "
            "before unlocking dependent advanced courses."
        )
    if not recommended:
        notes.append(
            "No eligible courses fit the credit limit. Review your prerequisites or contact "
            "your academic advisor."
        )
    if total_credits < credit_limit - 3 and recommended:
        notes.append(
            f"Only {total_credits} credit hours scheduled. You can add electives (with "
            "instructor permission where required) to reach the {limit}-credit cap.".format(
                limit=credit_limit
            )
        )

    risk_phrase = "at-risk" if weak else "good standing"
    summary = (
        f"Suggested load: {total_credits}/{credit_limit} credit hours across "
        f"{len(recommended)} course(s). Status: {risk_phrase}."
    )

    return {
        "target_semester": target_semester,
        "credit_limit": credit_limit,
        "recommended": recommended,
        "deferred": deferred,
        "blocked": blocked,
        "total_recommended_credits": total_credits,
        "weak_student": weak,
        "summary": summary,
        "notes": notes,
    }
