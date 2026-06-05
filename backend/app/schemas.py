from datetime import datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator

from .validators import validate_full_name, validate_password


class StudentBase(BaseModel):
    student_id: str
    full_name: str
    email: EmailStr
    department: str
    year: int = Field(ge=1, le=8)
    gpa: float = Field(ge=0, le=4)
    attendance_rate: float = Field(ge=0, le=100)
    assignments_completed: int = Field(ge=0)
    total_assignments: int = Field(ge=0)
    failed_courses: int = Field(ge=0, default=0)
    prerequisite_gaps: int = Field(ge=0, default=0)
    study_hours_per_week: float = Field(ge=0, default=0)
    financial_stress_level: int = Field(ge=0, le=10, default=0)
    family_support_level: int = Field(ge=0, le=10, default=0)


class StudentCreate(StudentBase):
    pass


class StudentUpdate(BaseModel):
    full_name: str | None = None
    email: EmailStr | None = None
    department: str | None = None
    year: int | None = Field(default=None, ge=1, le=8)
    gpa: float | None = Field(default=None, ge=0, le=4)
    attendance_rate: float | None = Field(default=None, ge=0, le=100)
    assignments_completed: int | None = Field(default=None, ge=0)
    total_assignments: int | None = Field(default=None, ge=0)
    failed_courses: int | None = Field(default=None, ge=0)
    prerequisite_gaps: int | None = Field(default=None, ge=0)
    study_hours_per_week: float | None = Field(default=None, ge=0)
    financial_stress_level: int | None = Field(default=None, ge=0, le=10)
    family_support_level: int | None = Field(default=None, ge=0, le=10)


class StudentRead(StudentBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime
    updated_at: datetime


class GuidanceItem(BaseModel):
    title: str
    detail: str


class PredictionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    student_id: int
    risk_level: str
    risk_score: float
    probability: float
    factors: dict
    recommendations: list[str]
    guidance: list[GuidanceItem]
    explanation: str
    predicted_at: datetime


class StudentWithPrediction(BaseModel):
    student: StudentRead
    latest_prediction: PredictionRead | None = None


class TrainModelRequest(BaseModel):
    use_synthetic_data: bool = True
    synthetic_size: int = Field(default=800, ge=200, le=5000)
    dataset_path: str | None = None


class TrainModelResponse(BaseModel):
    message: str
    model_name: str
    trained_samples: int
    accuracy: float


class UserRegisterRequest(BaseModel):
    full_name: str
    email: EmailStr
    password: str = Field(min_length=8)
    role: str

    @field_validator("full_name")
    @classmethod
    def check_full_name(cls, value: str) -> str:
        error = validate_full_name(value)
        if error:
            raise ValueError(error)
        return value.strip()

    @field_validator("password")
    @classmethod
    def check_password(cls, value: str) -> str:
        error = validate_password(value)
        if error:
            raise ValueError(error)
        return value


class UserLoginRequest(BaseModel):
    email: EmailStr
    password: str


class UserRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    full_name: str
    email: EmailStr
    role: str
    created_at: datetime


class AuthResponse(BaseModel):
    access_token: str
    token_type: str = "bearer"
    user: UserRead


class EarlyWarningNotificationRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    user_id: int
    student_id: int | None
    prediction_id: int | None
    risk_level: str
    title: str
    message: str
    email_sent: bool
    read_at: datetime | None
    created_at: datetime


class EarlyWarningListResponse(BaseModel):
    items: list[EarlyWarningNotificationRead]
    unread_count: int


class InterventionCreate(BaseModel):
    counselor_name: str
    note: str
    action_plan: str
    status: str = "open"


class InterventionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    student_id: int
    counselor_name: str
    note: str
    action_plan: str
    status: str
    created_at: datetime


class FullReportResponse(BaseModel):
    student: StudentRead
    prediction: PredictionRead
    report_summary: str


class StudentTimelineEvent(BaseModel):
    kind: str  # 'prediction' | 'intervention' | 'created'
    occurred_at: datetime
    summary: str
    risk_level: str | None = None
    risk_score: float | None = None
    counselor_name: str | None = None
    status: str | None = None
    detail: str | None = None


class StudentTrackingResponse(BaseModel):
    student: StudentRead
    latest_prediction: PredictionRead | None
    predictions: list[PredictionRead]
    interventions: list[InterventionRead]
    timeline: list[StudentTimelineEvent]


class CourseBase(BaseModel):
    code: str
    title: str
    credit_hours: int = Field(ge=0, le=12)
    credit_hours_text: str | None = None
    prerequisite_text: str | None = None
    prerequisite_codes: list[str] = Field(default_factory=list)
    offered_in_semester: int | None = Field(default=None, ge=1, le=8)
    difficulty: float | None = Field(default=None, ge=0, le=5)
    instructor_permission: bool = False


class CourseCreate(CourseBase):
    pass


class CourseUpdate(BaseModel):
    code: str | None = None
    title: str | None = None
    credit_hours: int | None = Field(default=None, ge=0, le=12)
    credit_hours_text: str | None = None
    prerequisite_text: str | None = None
    prerequisite_codes: list[str] | None = None
    offered_in_semester: int | None = Field(default=None, ge=1, le=8)
    difficulty: float | None = Field(default=None, ge=0, le=5)
    instructor_permission: bool | None = None


class CourseRead(CourseBase):
    model_config = ConfigDict(from_attributes=True)
    id: int
    created_at: datetime
    updated_at: datetime


class CourseImportResponse(BaseModel):
    inserted: int
    updated: int
    skipped: int
    total: int


class CourseGuidanceRequest(BaseModel):
    passed_courses: list[str] = Field(default_factory=list)
    failed_courses: list[str] = Field(default_factory=list)
    target_semester: int | None = Field(default=None, ge=1, le=8)
    """Calendar semester being registered *for* (courses offered at that offering number)."""

    previous_semester: int | None = Field(
        default=None,
        ge=1,
        le=8,
        description="Semester the student finished before registration; echoed for advisory notes.",
    )
    credit_limit: int = Field(default=18, ge=3, le=24)


class RecommendedCourse(BaseModel):
    code: str
    title: str
    credit_hours: int
    offered_in_semester: int | None
    difficulty: float | None
    warning: str | None = None


class BlockedCourse(BaseModel):
    code: str
    title: str
    reason: str
    missing_prerequisites: list[str] = Field(default_factory=list)
    failed_prerequisites: list[str] = Field(default_factory=list)


class CourseGuidanceResponse(BaseModel):
    target_semester: int | None
    credit_limit: int
    recommended: list[RecommendedCourse]
    deferred: list[RecommendedCourse]
    blocked: list[BlockedCourse]
    total_recommended_credits: int
    weak_student: bool
    summary: str
    notes: list[str] = Field(default_factory=list)


class SelfStudentSubmit(BaseModel):
    student_id: str
    department: str
    year: int = Field(ge=1, le=8)
    gpa: float = Field(ge=0, le=4)
    attendance_rate: float = Field(ge=0, le=100)
    assignments_completed: int = Field(ge=0)
    total_assignments: int = Field(ge=0)
    failed_courses: int = Field(ge=0, default=0)
    prerequisite_gaps: int = Field(ge=0, default=0)
    study_hours_per_week: float = Field(ge=0, default=0)
    financial_stress_level: int = Field(ge=0, le=10, default=0)
    family_support_level: int = Field(ge=0, le=10, default=0)


class ScoredMarkInput(BaseModel):
    score: float = Field(ge=0)
    max_score: float = Field(default=10, gt=0, le=100)


class SubjectMarksInput(BaseModel):
    subject_name: str = Field(min_length=1, max_length=120)
    credit_hours: int = Field(default=3, ge=1, le=6)
    quizzes: list[ScoredMarkInput] = Field(min_length=1, max_length=8)
    assignments: list[ScoredMarkInput] = Field(min_length=1, max_length=12)
    midterm_mark: float = Field(ge=0, le=25)
    estimated_final_mark: float = Field(ge=0, le=50)

    @field_validator("quizzes", "assignments")
    @classmethod
    def score_not_above_max(cls, items: list[ScoredMarkInput]) -> list[ScoredMarkInput]:
        for item in items:
            if item.score > item.max_score:
                raise ValueError("Score cannot exceed the maximum marks for that item.")
        return items


class GpaPredictionRequest(BaseModel):
    semester: int = Field(ge=1, le=8)
    subjects: list[SubjectMarksInput] = Field(min_length=1, max_length=12)


class ScoredMarkRead(BaseModel):
    score: float
    max_score: float
    percentage: float


class SubjectGpaBreakdown(BaseModel):
    subject_name: str
    credit_hours: int
    quizzes: list[ScoredMarkRead]
    assignments: list[ScoredMarkRead]
    midterm_mark: float
    midterm_max: float
    midterm_percentage: float
    quiz_average: float
    assignment_average: float
    quiz_assignment_average: float
    estimated_final_mark: float
    final_exam_max: float
    final_exam_percentage: float
    projected_final: float
    projected_percentage: float
    letter_grade: str
    grade_points: float

    @model_validator(mode="before")
    @classmethod
    def backfill_final_exam_fields(cls, data):
        if isinstance(data, dict):
            projected = data.get("projected_final")
            if data.get("final_exam_percentage") is None and projected is not None:
                data["final_exam_percentage"] = projected
            if data.get("estimated_final_mark") is None and projected is not None:
                data["estimated_final_mark"] = round(float(projected) * 50 / 100, 2)
            if data.get("final_exam_max") is None:
                data["final_exam_max"] = 50.0
        return data


class GpaPredictionRead(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    student_id: int
    semester: int
    predicted_gpa: float
    subjects: list[SubjectGpaBreakdown]
    created_at: datetime

