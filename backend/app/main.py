from io import BytesIO

from fastapi import Depends, FastAPI, Header, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, engine, get_db
from .domain_service import build_dropout_assessment
from .course_service import build_guidance, import_courses_from_excel
from .ml_service import dropout_model_service
from .gpa_service import predict_semester_gpa
from .models import Course, EarlyWarningNotification, Intervention, ModelVersion, Prediction, SemesterGpaPrediction, Student, User
from .security import create_access_token, decode_access_token, hash_password, verify_password
from .warning_service import process_early_warning
from .seed import ensure_admin_seed, ensure_courses_seed
from .schemas import (
    AuthResponse,
    CourseCreate,
    CourseGuidanceRequest,
    CourseGuidanceResponse,
    CourseImportResponse,
    CourseRead,
    CourseUpdate,
    FullReportResponse,
    InterventionCreate,
    InterventionRead,
    PredictionRead,
    SelfStudentSubmit,
    StudentCreate,
    StudentRead,
    StudentTimelineEvent,
    StudentTrackingResponse,
    StudentUpdate,
    StudentWithPrediction,
    TrainModelRequest,
    TrainModelResponse,
    UserLoginRequest,
    UserRead,
    UserRegisterRequest,
    EarlyWarningListResponse,
    EarlyWarningNotificationRead,
    GpaPredictionRead,
    GpaPredictionRequest,
)


STAFF_ROLES = {"admin", "faculty"}

Base.metadata.create_all(bind=engine)
ensure_admin_seed()
ensure_courses_seed()

app = FastAPI(title=settings.app_name, debug=settings.debug)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _latest_prediction(student: Student) -> Prediction | None:
    if not student.predictions:
        return None
    return sorted(student.predictions, key=lambda p: p.predicted_at, reverse=True)[0]


def _get_user_by_token(authorization: str | None, db: Session) -> User:
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Missing bearer token.")
    token = authorization.split(" ", 1)[1]
    email = decode_access_token(token)
    if not email:
        raise HTTPException(status_code=401, detail="Invalid or expired token.")
    user = db.query(User).filter(User.email == email).first()
    if not user:
        raise HTTPException(status_code=401, detail="User not found.")
    return user


def get_current_user(
    authorization: str | None = Header(default=None),
    db: Session = Depends(get_db),
) -> User:
    return _get_user_by_token(authorization, db)


def require_staff(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role not in STAFF_ROLES:
        raise HTTPException(status_code=403, detail="Staff access required.")
    return current_user


def require_admin(current_user: User = Depends(get_current_user)) -> User:
    if current_user.role != "admin":
        raise HTTPException(status_code=403, detail="Administrator access required.")
    return current_user


def _run_prediction(student: Student) -> Prediction:
    raw_probability = dropout_model_service.predict_probability(student)
    assessment = build_dropout_assessment(student, raw_probability)
    return Prediction(
        student_id=student.id,
        risk_level=assessment.risk_level,
        probability=assessment.probability,
        risk_score=assessment.risk_score,
        factors=assessment.factors,
        recommendations=assessment.recommendations,
        guidance=assessment.guidance,
        explanation=assessment.explanation,
    )


def _commit_prediction_with_warnings(db: Session, student: Student, prediction: Prediction) -> Prediction:
    previous = None
    if student.id:
        previous = (
            db.query(Prediction)
            .filter(Prediction.student_id == student.id)
            .order_by(Prediction.predicted_at.desc())
            .first()
        )
    db.add(prediction)
    db.flush()
    db.refresh(prediction)
    process_early_warning(db, student, prediction, previous)
    db.commit()
    db.refresh(prediction)
    return prediction


@app.get("/health")
def health():
    return {"status": "ok", "service": settings.app_name}


@app.post(f"{settings.api_prefix}/auth/register", response_model=AuthResponse, status_code=201)
def register(payload: UserRegisterRequest, db: Session = Depends(get_db)):
    role = payload.role.lower()
    if role == "admin":
        raise HTTPException(status_code=403, detail="Admin accounts cannot be self-registered.")
    existing = db.query(User).filter(User.email == payload.email).first()
    if existing:
        raise HTTPException(status_code=409, detail="Email already registered.")
    user = User(
        full_name=payload.full_name,
        email=payload.email,
        role=role,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)
    token = create_access_token(user.email)
    return AuthResponse(access_token=token, user=user)


@app.post(f"{settings.api_prefix}/auth/login", response_model=AuthResponse)
def login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid email or password.")
    if user.role == "admin":
        raise HTTPException(
            status_code=403,
            detail="Admins must sign in through the protected admin portal.",
        )
    token = create_access_token(user.email)
    return AuthResponse(access_token=token, user=user)


@app.post(f"{settings.api_prefix}/auth/admin/login", response_model=AuthResponse)
def admin_login(payload: UserLoginRequest, db: Session = Depends(get_db)):
    user = db.query(User).filter(User.email == payload.email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=401, detail="Invalid admin credentials.")
    if user.role != "admin":
        raise HTTPException(status_code=403, detail="This portal is restricted to administrators.")
    token = create_access_token(user.email)
    return AuthResponse(access_token=token, user=user)


@app.get(f"{settings.api_prefix}/auth/me", response_model=UserRead)
def get_me(current_user: User = Depends(get_current_user)):
    return current_user


@app.post(f"{settings.api_prefix}/models/train", response_model=TrainModelResponse)
def train_model(payload: TrainModelRequest, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    if not payload.use_synthetic_data and not payload.dataset_path:
        raise HTTPException(status_code=400, detail="Provide dataset_path when synthetic training is disabled.")
    dataset_path = None if payload.use_synthetic_data else payload.dataset_path
    result = dropout_model_service.train(payload.synthetic_size, dataset_path)
    db.add(
        ModelVersion(
            model_name=result.model_name,
            version=result.version,
            file_path=result.file_path,
            trained_samples=result.trained_samples,
            accuracy=result.accuracy,
        )
    )
    db.commit()
    return TrainModelResponse(
        message="Model trained successfully.",
        model_name=f"{result.model_name}:{result.version}",
        trained_samples=result.trained_samples,
        accuracy=result.accuracy,
    )


@app.post(f"{settings.api_prefix}/students", response_model=StudentWithPrediction, status_code=201)
def create_student(payload: StudentCreate, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    student = Student(**payload.model_dump())
    db.add(student)
    db.flush()

    prediction = _run_prediction(student)
    _commit_prediction_with_warnings(db, student, prediction)
    db.refresh(student)
    return StudentWithPrediction(student=student, latest_prediction=prediction)


@app.get(f"{settings.api_prefix}/students", response_model=list[StudentWithPrediction])
def list_students(db: Session = Depends(get_db), _: User = Depends(require_staff)):
    students = db.query(Student).order_by(Student.created_at.desc()).all()
    response: list[StudentWithPrediction] = []
    for student in students:
        response.append(StudentWithPrediction(student=student, latest_prediction=_latest_prediction(student)))
    return response


@app.put(f"{settings.api_prefix}/students/{{student_id}}", response_model=StudentWithPrediction)
def update_student(student_id: int, payload: StudentUpdate, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")
    updates = payload.model_dump(exclude_unset=True)
    for key, value in updates.items():
        setattr(student, key, value)
    db.add(student)
    db.commit()
    db.refresh(student)
    latest = _latest_prediction(student)
    return StudentWithPrediction(student=student, latest_prediction=latest)


@app.delete(f"{settings.api_prefix}/students/{{student_id}}", status_code=204)
def delete_student(student_id: int, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")
    db.delete(student)
    db.commit()
    return None


@app.post(f"{settings.api_prefix}/students/{{student_id}}/predict", response_model=PredictionRead)
def predict_student(student_id: int, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    prediction = _run_prediction(student)
    _commit_prediction_with_warnings(db, student, prediction)
    return prediction


@app.get(f"{settings.api_prefix}/students/{{student_id}}/predictions", response_model=list[PredictionRead])
def list_student_predictions(student_id: int, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")
    return (
        db.query(Prediction)
        .filter(Prediction.student_id == student_id)
        .order_by(Prediction.predicted_at.asc())
        .all()
    )


@app.get(f"{settings.api_prefix}/students/{{student_id}}/tracking", response_model=StudentTrackingResponse)
def student_tracking(student_id: int, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    predictions = (
        db.query(Prediction)
        .filter(Prediction.student_id == student_id)
        .order_by(Prediction.predicted_at.asc())
        .all()
    )
    interventions = (
        db.query(Intervention)
        .filter(Intervention.student_id == student_id)
        .order_by(Intervention.created_at.asc())
        .all()
    )

    timeline: list[StudentTimelineEvent] = []
    timeline.append(
        StudentTimelineEvent(
            kind="created",
            occurred_at=student.created_at,
            summary=f"Student record created for {student.full_name}.",
        )
    )
    for p in predictions:
        timeline.append(
            StudentTimelineEvent(
                kind="prediction",
                occurred_at=p.predicted_at,
                summary=f"Dropout risk evaluated as {p.risk_level.upper()} ({p.risk_score:.1f}%).",
                risk_level=p.risk_level,
                risk_score=p.risk_score,
                detail=p.explanation,
            )
        )
    for i in interventions:
        timeline.append(
            StudentTimelineEvent(
                kind="intervention",
                occurred_at=i.created_at,
                summary=f"Intervention recorded by {i.counselor_name} ({i.status}).",
                counselor_name=i.counselor_name,
                status=i.status,
                detail=i.note,
            )
        )

    timeline.sort(key=lambda e: e.occurred_at)

    return StudentTrackingResponse(
        student=StudentRead.model_validate(student),
        latest_prediction=_latest_prediction(student),
        predictions=predictions,
        interventions=interventions,
        timeline=timeline,
    )


@app.get(f"{settings.api_prefix}/students/{{student_id}}/interventions", response_model=list[InterventionRead])
def list_interventions(student_id: int, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")
    return db.query(Intervention).filter(Intervention.student_id == student_id).order_by(Intervention.created_at.desc()).all()


@app.post(f"{settings.api_prefix}/students/{{student_id}}/interventions", response_model=InterventionRead, status_code=201)
def create_intervention(student_id: int, payload: InterventionCreate, db: Session = Depends(get_db), _: User = Depends(require_staff)):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")
    intervention = Intervention(student_id=student_id, **payload.model_dump())
    db.add(intervention)
    db.commit()
    db.refresh(intervention)
    return intervention


def _build_report_summary(student: Student, prediction: Prediction) -> str:
    return (
        f"{student.full_name} has {prediction.risk_level.upper()} dropout risk "
        f"({prediction.risk_score:.1f}%). Recommended focus: "
        f"{'; '.join(prediction.recommendations[:3])}"
    )


def _build_pdf_report(student: Student, prediction: Prediction, summary: str) -> bytes:
    buffer = BytesIO()
    c = canvas.Canvas(buffer, pagesize=A4)
    y = 800
    c.setFont("Helvetica-Bold", 16)
    c.drawString(40, y, "EduGuard Student Risk Report")
    y -= 30
    c.setFont("Helvetica", 11)
    for line in [
        f"Student: {student.full_name} ({student.student_id})",
        f"Department: {student.department} | Semester: {student.year}",
        f"Risk Level: {prediction.risk_level.upper()} | Risk Score: {prediction.risk_score:.1f}%",
        f"Probability: {prediction.probability * 100:.1f}%",
        "",
        "Summary:",
        summary,
        "",
        "Top Recommendations:",
    ]:
        c.drawString(40, y, line)
        y -= 20
    for rec in prediction.recommendations[:5]:
        c.drawString(60, y, f"- {rec}")
        y -= 18
    c.showPage()
    c.save()
    buffer.seek(0)
    return buffer.read()


@app.get(f"{settings.api_prefix}/students/{{student_id}}/report")
def get_student_report(
    student_id: int,
    format: str = Query(default="json", pattern="^(json|pdf)$"),
    db: Session = Depends(get_db),
    _: User = Depends(require_staff),
):
    student = db.query(Student).filter(Student.id == student_id).first()
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    prediction = _latest_prediction(student)
    if not prediction:
        raise HTTPException(status_code=404, detail="No prediction available for this student.")

    return _serve_report(student, prediction, format)


def _serve_report(student: Student, prediction: Prediction, output_format: str):
    summary = _build_report_summary(student, prediction)
    if output_format == "json":
        return FullReportResponse(student=student, prediction=prediction, report_summary=summary)

    pdf_data = _build_pdf_report(student, prediction, summary)
    filename = f"eduguard_report_{student.student_id}.pdf"
    return StreamingResponse(
        BytesIO(pdf_data),
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@app.get(f"{settings.api_prefix}/me/student", response_model=StudentWithPrediction | None)
def get_my_student(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = db.query(Student).filter(Student.email == current_user.email).first()
    if not student:
        return None
    return StudentWithPrediction(student=student, latest_prediction=_latest_prediction(student))


@app.post(f"{settings.api_prefix}/me/student", response_model=StudentWithPrediction)
def upsert_my_student(
    payload: SelfStudentSubmit,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    data = payload.model_dump()
    incoming_student_id = data.pop("student_id")
    student = db.query(Student).filter(Student.email == current_user.email).first()

    if student is None:
        clash = db.query(Student).filter(Student.student_id == incoming_student_id).first()
        if clash:
            raise HTTPException(status_code=409, detail="Student ID already in use.")
        student = Student(
            student_id=incoming_student_id,
            full_name=current_user.full_name,
            email=current_user.email,
            **data,
        )
        db.add(student)
    else:
        for key, value in data.items():
            setattr(student, key, value)
        student.full_name = current_user.full_name

    db.flush()
    prediction = _run_prediction(student)
    _commit_prediction_with_warnings(db, student, prediction)
    db.refresh(student)
    return StudentWithPrediction(student=student, latest_prediction=prediction)


@app.get(f"{settings.api_prefix}/me/early-warnings", response_model=EarlyWarningListResponse)
def list_my_early_warnings(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    items = (
        db.query(EarlyWarningNotification)
        .filter(EarlyWarningNotification.user_id == current_user.id)
        .order_by(EarlyWarningNotification.created_at.desc())
        .limit(50)
        .all()
    )
    unread = sum(1 for n in items if n.read_at is None)
    return EarlyWarningListResponse(items=items, unread_count=unread)


@app.patch(f"{settings.api_prefix}/me/early-warnings/{{warning_id}}/read", response_model=EarlyWarningNotificationRead)
def mark_early_warning_read(
    warning_id: int,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from datetime import datetime

    notification = (
        db.query(EarlyWarningNotification)
        .filter(
            EarlyWarningNotification.id == warning_id,
            EarlyWarningNotification.user_id == current_user.id,
        )
        .first()
    )
    if not notification:
        raise HTTPException(status_code=404, detail="Notification not found.")
    if notification.read_at is None:
        notification.read_at = datetime.utcnow()
        db.add(notification)
        db.commit()
        db.refresh(notification)
    return notification


@app.post(f"{settings.api_prefix}/me/early-warnings/read-all")
def mark_all_early_warnings_read(
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    from datetime import datetime

    now = datetime.utcnow()
    updated = (
        db.query(EarlyWarningNotification)
        .filter(
            EarlyWarningNotification.user_id == current_user.id,
            EarlyWarningNotification.read_at.is_(None),
        )
        .update({EarlyWarningNotification.read_at: now}, synchronize_session=False)
    )
    db.commit()
    return {"marked_read": updated}


def _student_for_user(db: Session, user: User) -> Student:
    student = db.query(Student).filter(Student.email == user.email).first()
    if not student:
        raise HTTPException(status_code=404, detail="No student record found. Complete your profile first.")
    return student


@app.post(f"{settings.api_prefix}/me/gpa-prediction", response_model=GpaPredictionRead, status_code=201)
def create_gpa_prediction(
    payload: GpaPredictionRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = _student_for_user(db, current_user)
    subject_dicts = [s.model_dump() for s in payload.subjects]
    predicted_gpa, breakdown = predict_semester_gpa(subject_dicts)

    record = SemesterGpaPrediction(
        student_id=student.id,
        semester=payload.semester,
        predicted_gpa=predicted_gpa,
        subjects=breakdown,
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return record


@app.get(f"{settings.api_prefix}/me/gpa-predictions", response_model=list[GpaPredictionRead])
def list_gpa_predictions(
    semester: int | None = Query(default=None, ge=1, le=8),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = _student_for_user(db, current_user)
    q = db.query(SemesterGpaPrediction).filter(SemesterGpaPrediction.student_id == student.id)
    if semester is not None:
        q = q.filter(SemesterGpaPrediction.semester == semester)
    return q.order_by(SemesterGpaPrediction.created_at.desc()).limit(20).all()


@app.get(f"{settings.api_prefix}/me/gpa-predictions/latest", response_model=GpaPredictionRead | None)
def latest_gpa_prediction(
    semester: int = Query(..., ge=1, le=8),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = _student_for_user(db, current_user)
    return (
        db.query(SemesterGpaPrediction)
        .filter(
            SemesterGpaPrediction.student_id == student.id,
            SemesterGpaPrediction.semester == semester,
        )
        .order_by(SemesterGpaPrediction.created_at.desc())
        .first()
    )


@app.get(f"{settings.api_prefix}/me/report")
def get_my_report(
    format: str = Query(default="json", pattern="^(json|pdf)$"),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = db.query(Student).filter(Student.email == current_user.email).first()
    if not student:
        raise HTTPException(status_code=404, detail="No student record found for current user.")

    prediction = _latest_prediction(student)
    if not prediction:
        raise HTTPException(status_code=404, detail="No prediction available.")

    return _serve_report(student, prediction, format)


# ---------------------------------------------------------------------------
# Courses (admin CRUD + public read + Excel import)
# ---------------------------------------------------------------------------


def _course_or_404(db: Session, course_id: int) -> Course:
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    return course


@app.get(f"{settings.api_prefix}/courses", response_model=list[CourseRead])
def list_courses(
    semester: int | None = Query(default=None, ge=1, le=8),
    db: Session = Depends(get_db),
    _: User = Depends(get_current_user),
):
    query = db.query(Course).order_by(Course.offered_in_semester.is_(None), Course.offered_in_semester, Course.code)
    if semester is not None:
        query = query.filter(Course.offered_in_semester == semester)
    return query.all()


@app.post(f"{settings.api_prefix}/courses", response_model=CourseRead, status_code=201)
def create_course(payload: CourseCreate, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    if db.query(Course).filter(Course.code == payload.code).first():
        raise HTTPException(status_code=409, detail="Course code already exists.")
    data = payload.model_dump()
    data["instructor_permission"] = 1 if data.get("instructor_permission") else 0
    course = Course(**data)
    db.add(course)
    db.commit()
    db.refresh(course)
    return course


@app.put(f"{settings.api_prefix}/courses/{{course_id}}", response_model=CourseRead)
def update_course(
    course_id: int,
    payload: CourseUpdate,
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    course = _course_or_404(db, course_id)
    updates = payload.model_dump(exclude_unset=True)
    if "code" in updates and updates["code"] != course.code:
        clash = db.query(Course).filter(Course.code == updates["code"]).first()
        if clash:
            raise HTTPException(status_code=409, detail="Another course already uses that code.")
    if "instructor_permission" in updates:
        updates["instructor_permission"] = 1 if updates["instructor_permission"] else 0
    for key, value in updates.items():
        setattr(course, key, value)
    db.add(course)
    db.commit()
    db.refresh(course)
    return course


@app.delete(f"{settings.api_prefix}/courses/{{course_id}}", status_code=204)
def delete_course(course_id: int, db: Session = Depends(get_db), _: User = Depends(require_admin)):
    course = _course_or_404(db, course_id)
    db.delete(course)
    db.commit()
    return None


@app.post(f"{settings.api_prefix}/courses/import", response_model=CourseImportResponse)
def import_courses(
    overwrite: bool = Query(default=False),
    db: Session = Depends(get_db),
    _: User = Depends(require_admin),
):
    from .seed import _locate_default_course_file  # reuse the search logic

    path = _locate_default_course_file()
    if path is None:
        raise HTTPException(status_code=404, detail="BSIT_Pre_Requirement_List.xlsx not found on server.")
    stats = import_courses_from_excel(db, str(path), overwrite=overwrite)
    return CourseImportResponse(
        inserted=stats.inserted,
        updated=stats.updated,
        skipped=stats.skipped,
        total=stats.total,
    )


@app.post(f"{settings.api_prefix}/me/course-guidance", response_model=CourseGuidanceResponse)
def course_guidance(
    payload: CourseGuidanceRequest,
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    student = db.query(Student).filter(Student.email == current_user.email).first()
    result = build_guidance(
        db=db,
        student=student,
        passed_codes=payload.passed_courses,
        failed_codes=payload.failed_courses,
        target_semester=payload.target_semester,
        credit_limit=payload.credit_limit,
        previous_semester=payload.previous_semester,
    )
    return CourseGuidanceResponse(**result)

