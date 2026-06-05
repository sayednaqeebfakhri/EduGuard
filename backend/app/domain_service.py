from dataclasses import dataclass

from .models import Student

# Final-semester / high-GPA students are unlikely dropouts — separate outlook from raw ML score.
OUTLOOK_ON_TRACK = "on_track"
OUTLOOK_LOW = "low"
OUTLOOK_MEDIUM = "medium"
OUTLOOK_HIGH = "high"

FINAL_SEMESTER_MIN = 7
GRADUATION_READY_GPA = 3.0
STRONG_GPA = 3.2


@dataclass
class DropoutAssessment:
    probability: float
    risk_level: str
    risk_score: float
    factors: dict
    recommendations: list[str]
    guidance: list[dict]
    explanation: str


def assignment_rate(student: Student) -> float:
    if student.total_assignments <= 0:
        return 0.0
    return student.assignments_completed / student.total_assignments


def build_risk_factors(student: Student) -> dict:
    ar = assignment_rate(student)
    return {
        "low_gpa": student.gpa < 2.5,
        "low_attendance": student.attendance_rate < 75,
        "low_assignments": ar < 0.7,
        "failed_courses": student.failed_courses > 0,
        "prerequisite_gaps": student.prerequisite_gaps > 0,
        "financial_stress": student.financial_stress_level >= 7,
        "low_study_hours": student.study_hours_per_week < 8,
    }


def is_graduation_ready(student: Student) -> bool:
    """
    Senior student with strong standing — course failures alone should not imply dropout.
    """
    ar = assignment_rate(student)
    critical_blockers = (
        student.gpa < GRADUATION_READY_GPA
        or student.attendance_rate < 70
        or ar < 0.65
        or student.financial_stress_level >= 8
        or student.study_hours_per_week < 6
    )
    return student.year >= FINAL_SEMESTER_MIN and not critical_blockers


def is_strong_performer(student: Student) -> bool:
    ar = assignment_rate(student)
    return (
        student.year >= 5
        and student.gpa >= STRONG_GPA
        and student.attendance_rate >= 80
        and ar >= 0.75
        and student.financial_stress_level <= 6
    )


def risk_level_from_probability(probability: float) -> str:
    if probability >= 0.7:
        return OUTLOOK_HIGH
    if probability >= 0.4:
        return OUTLOOK_MEDIUM
    return OUTLOOK_LOW


def _on_track_assessment(student: Student, raw_probability: float, factors: dict) -> DropoutAssessment:
    adjusted = min(raw_probability * 0.15, 0.12)
    factors = {
        **factors,
        "profile_type": "graduation_ready",
        "academic_outlook": OUTLOOK_ON_TRACK,
        "ml_raw_probability": round(raw_probability, 4),
        "semester_context": f"Semester {student.year} — near graduation",
    }
    failed_note = ""
    if student.failed_courses > 0:
        failed_note = (
            f" You have {student.failed_courses} failed course(s), which may need retakes "
            "but does not indicate dropout risk at your current standing."
        )
    explanation = (
        f"Graduation on track — not classified as a dropout candidate. "
        f"With CGPA {student.gpa:.2f} in semester {student.year} and stable engagement, "
        f"your profile reflects degree completion readiness rather than withdrawal risk.{failed_note}"
    )
    recommendations = [
        "You are on track to graduate. Focus on clearing any remaining degree requirements.",
        "Meet your academic advisor to confirm final-semester course planning and graduation checklist.",
    ]
    if student.failed_courses > 0:
        recommendations.append(
            "Retake or clear failed courses as required by your program — this is a graduation step, not a dropout signal."
        )
    if student.prerequisite_gaps > 0:
        recommendations.append(
            "Resolve remaining prerequisite items only if they still block required final-year courses."
        )
    guidance = [
        {
            "title": "Graduation Path",
            "detail": "Your metrics align with a completing student. Prioritize final projects, exams, and any outstanding credits.",
        },
        {
            "title": "Course Failures vs Dropout",
            "detail": "Failing or repeating a course affects GPA and timeline, but with your current CGPA and semester progress, "
            "EduGuard does not treat you as an at-risk dropout case.",
        },
    ]
    return DropoutAssessment(
        probability=adjusted,
        risk_level=OUTLOOK_ON_TRACK,
        risk_score=round(adjusted * 100, 2),
        factors=factors,
        recommendations=recommendations,
        guidance=guidance,
        explanation=explanation,
    )


def _strong_performer_assessment(student: Student, raw_probability: float, factors: dict) -> DropoutAssessment:
    adjusted = min(raw_probability, 0.22)
    level = OUTLOOK_LOW
    factors = {
        **factors,
        "profile_type": "strong_performer",
        "academic_outlook": OUTLOOK_LOW,
        "ml_raw_probability": round(raw_probability, 4),
    }
    explanation = (
        f"Low dropout concern ({adjusted * 100:.1f}% adjusted score). "
        f"Strong academic performance (CGPA {student.gpa:.2f}) outweighs isolated risk flags."
    )
    recommendations = generate_recommendations(student, factors)
    if not any(factors.get(k) for k in ("low_gpa", "low_attendance", "low_assignments")):
        recommendations.insert(
            0,
            "Continue your current study habits — your profile shows consistent academic strength.",
        )
    guidance = generate_academic_guidance(student)
    return DropoutAssessment(
        probability=adjusted,
        risk_level=level,
        risk_score=round(adjusted * 100, 2),
        factors=factors,
        recommendations=recommendations,
        guidance=guidance,
        explanation=explanation,
    )


def build_dropout_assessment(student: Student, raw_probability: float) -> DropoutAssessment:
    """
    Apply academic context after ML/rule probability so seniors with high CGPA
    are not mislabeled as dropout risks.
    """
    factors = build_risk_factors(student)

    if is_graduation_ready(student):
        return _on_track_assessment(student, raw_probability, factors)

    if is_strong_performer(student):
        return _strong_performer_assessment(student, raw_probability, factors)

    level = risk_level_from_probability(raw_probability)
    factors = {**factors, "profile_type": "standard", "academic_outlook": level, "ml_raw_probability": round(raw_probability, 4)}
    return DropoutAssessment(
        probability=raw_probability,
        risk_level=level,
        risk_score=round(raw_probability * 100, 2),
        factors=factors,
        recommendations=generate_recommendations(student, factors),
        guidance=generate_academic_guidance(student),
        explanation=explain_risk(level, raw_probability, factors),
    )


def generate_recommendations(student: Student, factors: dict) -> list[str]:
    recommendations: list[str] = []
    if factors.get("low_attendance"):
        recommendations.append("Improve class attendance to at least 85% with a weekly attendance plan.")
    if factors.get("low_gpa"):
        recommendations.append("Schedule faculty mentoring and dedicate focused revision sessions for core subjects.")
    if factors.get("low_assignments"):
        recommendations.append("Submit pending assignments weekly and use a progress tracker.")
    if factors.get("failed_courses"):
        recommendations.append("Retake failed courses in the next available semester with tutoring support.")
    if factors.get("prerequisite_gaps"):
        recommendations.append("Complete prerequisite courses before enrolling in advanced courses.")
    if factors.get("financial_stress"):
        recommendations.append("Contact student support services for scholarships/financial aid counseling.")
    if factors.get("low_study_hours"):
        recommendations.append("Increase study time to at least 10-12 hours per week.")
    if not recommendations:
        recommendations.append("Maintain current performance and continue periodic progress monitoring.")
    return recommendations


def generate_academic_guidance(student: Student) -> list[dict]:
    guidance: list[dict] = []
    if student.failed_courses > 0:
        guidance.append(
            {
                "title": "Retake Failed Courses",
                "detail": f"Plan retake for {student.failed_courses} failed course(s) before graduation-critical terms.",
            }
        )
    if student.prerequisite_gaps > 0:
        guidance.append(
            {
                "title": "Resolve Prerequisite Gaps",
                "detail": f"You have {student.prerequisite_gaps} missing prerequisite course(s); resolve these to avoid future semester delays.",
            }
        )
    guidance.append(
        {
            "title": "Suggested Study Strategy",
            "detail": "Use a 2:1 weekly cycle: two sessions for weak subjects and one for revision/tests.",
        }
    )
    if student.gpa < 2.5:
        guidance.append(
            {
                "title": "Academic Recovery Plan",
                "detail": "Limit course load next term and prioritize foundational subjects to improve GPA quickly.",
            }
        )
    return guidance


def explain_risk(level: str, probability: float, factors: dict) -> str:
    factor_keys = {
        "low_gpa",
        "low_attendance",
        "low_assignments",
        "failed_courses",
        "prerequisite_gaps",
        "financial_stress",
        "low_study_hours",
    }
    active = [name.replace("_", " ") for name, on in factors.items() if on and name in factor_keys]
    if not active:
        return f"Risk level is {level.upper()} with {probability * 100:.1f}% probability based on stable academic indicators."
    return (
        f"Risk level is {level.upper()} ({probability * 100:.1f}% probability). "
        f"Primary drivers: {', '.join(active)}."
    )
