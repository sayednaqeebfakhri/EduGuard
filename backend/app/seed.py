import os
from pathlib import Path

from sqlalchemy.orm import Session

from .config import settings
from .database import SessionLocal
from .models import Course, User
from .security import hash_password


def ensure_admin_seed() -> None:
    db: Session = SessionLocal()
    try:
        admin = db.query(User).filter(User.email == settings.admin_email).first()
        if admin:
            updated = False
            if admin.role != "admin":
                admin.role = "admin"
                updated = True
            if admin.full_name != settings.admin_full_name:
                admin.full_name = settings.admin_full_name
                updated = True
            if updated:
                db.add(admin)
                db.commit()
            return

        admin = User(
            full_name=settings.admin_full_name,
            email=settings.admin_email,
            role="admin",
            password_hash=hash_password(settings.admin_password),
        )
        db.add(admin)
        db.commit()
    finally:
        db.close()


_DEFAULT_COURSE_FILE_CANDIDATES = (
    Path(__file__).resolve().parents[2] / "files" / "BSIT_Pre_Requirement_List.xlsx",
    Path(__file__).resolve().parents[1] / "files" / "BSIT_Pre_Requirement_List.xlsx",
)


def _locate_default_course_file() -> Path | None:
    env_path = os.environ.get("COURSE_SEED_FILE")
    if env_path:
        p = Path(env_path)
        if p.exists():
            return p
    for candidate in _DEFAULT_COURSE_FILE_CANDIDATES:
        if candidate.exists():
            return candidate
    return None


def ensure_courses_seed() -> None:
    """Populate the courses table from the BSIT prerequisite spreadsheet
    the first time the application starts. Subsequent runs leave existing
    rows alone so admin edits aren't overwritten.
    """
    path = _locate_default_course_file()
    if path is None:
        return

    db: Session = SessionLocal()
    try:
        if db.query(Course).count() > 0:
            return
        from .course_service import import_courses_from_excel

        import_courses_from_excel(db, str(path), overwrite=False)
    except Exception as exc:
        print(f"[seed] Skipping course seed: {exc}")
    finally:
        db.close()
