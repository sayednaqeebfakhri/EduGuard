"""Semester GPA prediction from quiz, assignment, and midterm marks."""

# Course grade weight distribution
FINAL_WEIGHT = 0.50
MIDTERM_WEIGHT = 0.25
QUIZ_ASSIGN_WEIGHT = 0.25
MIDTERM_MAX = 25.0
FINAL_EXAM_MAX = 50.0
DEFAULT_ITEM_MAX = 10.0


def _clamp_pct(value: float) -> float:
    return max(0.0, min(100.0, value))


def _normalize_score(obtained: float, maximum: float) -> float:
    if maximum <= 0:
        return 0.0
    return _clamp_pct((obtained / maximum) * 100.0)


def _average(values: list[float]) -> float:
    if not values:
        return 0.0
    return sum(values) / len(values)


def percentage_to_letter_and_points(pct: float) -> tuple[str, float]:
    if pct >= 93:
        return "A", 4.0
    if pct >= 90:
        return "A-", 3.7
    if pct >= 87:
        return "B+", 3.3
    if pct >= 83:
        return "B", 3.0
    if pct >= 80:
        return "B-", 2.7
    if pct >= 77:
        return "C+", 2.3
    if pct >= 73:
        return "C", 2.0
    if pct >= 70:
        return "C-", 1.7
    if pct >= 60:
        return "D", 1.0
    return "F", 0.0


def _parse_scored_items(items: list[dict]) -> list[dict]:
    parsed: list[dict] = []
    for item in items:
        score = float(item.get("score", item.get("obtained", 0)))
        max_score = float(item.get("max_score", item.get("total", DEFAULT_ITEM_MAX)))
        if max_score <= 0:
            max_score = DEFAULT_ITEM_MAX
        parsed.append(
            {
                "score": score,
                "max_score": max_score,
                "percentage": round(_normalize_score(score, max_score), 2),
            }
        )
    return parsed


def _quiz_assignment_average_pct(quizzes: list[dict], assignments: list[dict]) -> float:
    """Combined quizzes + assignments bucket (25% of course grade)."""
    percentages = [q["percentage"] for q in quizzes] + [a["percentage"] for a in assignments]
    return round(_average(percentages), 2)


def project_subject_score(
    quizzes: list[dict],
    assignments: list[dict],
    midterm_mark: float,
    estimated_final_mark: float,
) -> tuple[float, float, float, float, float, float, list[dict], list[dict]]:
    """
    Return (
        projected semester percentage,
        final exam percentage,
        quiz average %,
        assignment average %,
        quiz+assignment combined average %,
        parsed quizzes,
        parsed assignments,
    )
    """
    parsed_quizzes = _parse_scored_items(quizzes)
    parsed_assignments = _parse_scored_items(assignments)

    quiz_avg = round(_average([q["percentage"] for q in parsed_quizzes]), 2) if parsed_quizzes else 0.0
    assign_avg = (
        round(_average([a["percentage"] for a in parsed_assignments]), 2) if parsed_assignments else 0.0
    )
    qa_combined = _quiz_assignment_average_pct(parsed_quizzes, parsed_assignments)

    midterm_pct = round(_normalize_score(midterm_mark, MIDTERM_MAX), 2)
    final_exam_pct = round(_normalize_score(estimated_final_mark, FINAL_EXAM_MAX), 2)

    semester_pct = _clamp_pct(
        QUIZ_ASSIGN_WEIGHT * qa_combined
        + MIDTERM_WEIGHT * midterm_pct
        + FINAL_WEIGHT * final_exam_pct
    )
    return (
        round(semester_pct, 2),
        final_exam_pct,
        quiz_avg,
        assign_avg,
        qa_combined,
        parsed_quizzes,
        parsed_assignments,
    )


def predict_semester_gpa(subjects: list[dict]) -> tuple[float, list[dict]]:
    if not subjects:
        return 0.0, []

    breakdown: list[dict] = []
    total_credits = 0
    weighted_points = 0.0

    for raw in subjects:
        name = raw["subject_name"]
        credits = int(raw.get("credit_hours") or 3)
        quizzes = list(raw.get("quizzes") or [])
        assignments = list(raw.get("assignments") or [])
        midterm = float(raw["midterm_mark"])
        estimated_final = float(raw.get("estimated_final_mark", raw.get("final_exam_mark", 0)))

        # Backward compatibility: flat lists treated as scores out of 10
        if not quizzes and raw.get("quiz_marks"):
            quizzes = [{"score": m, "max_score": DEFAULT_ITEM_MAX} for m in raw["quiz_marks"]]
        if not assignments and raw.get("assignment_marks"):
            assignments = [{"score": m, "max_score": DEFAULT_ITEM_MAX} for m in raw["assignment_marks"]]

        pct, final_pct, quiz_avg, assign_avg, qa_combined, pq, pa = project_subject_score(
            quizzes, assignments, midterm, estimated_final
        )
        letter, points = percentage_to_letter_and_points(pct)

        total_credits += credits
        weighted_points += points * credits

        breakdown.append(
            {
                "subject_name": name,
                "credit_hours": credits,
                "quizzes": pq,
                "assignments": pa,
                "midterm_mark": midterm,
                "midterm_max": MIDTERM_MAX,
                "midterm_percentage": round(_normalize_score(midterm, MIDTERM_MAX), 2),
                "quiz_average": quiz_avg,
                "assignment_average": assign_avg,
                "quiz_assignment_average": qa_combined,
                "estimated_final_mark": estimated_final,
                "final_exam_max": FINAL_EXAM_MAX,
                "final_exam_percentage": final_pct,
                "projected_final": final_pct,
                "projected_percentage": pct,
                "letter_grade": letter,
                "grade_points": points,
            }
        )

    semester_gpa = round(weighted_points / total_credits, 2) if total_credits else 0.0
    return semester_gpa, breakdown
