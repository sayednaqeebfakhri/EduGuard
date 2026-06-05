from dataclasses import dataclass
from datetime import datetime
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score
from sklearn.model_selection import train_test_split

from .config import settings
from .models import Student


@dataclass
class TrainingResult:
    model_name: str
    trained_samples: int
    accuracy: float
    version: str
    file_path: str


class DropoutModelService:
    def __init__(self):
        self.model: LogisticRegression | RandomForestClassifier | None = None
        self.model_name = "rule_based_fallback"
        self.model_version = "rule_based_fallback"
        self.model_dir = Path(settings.model_dir)
        self.model_dir.mkdir(parents=True, exist_ok=True)
        self._load_latest_model_if_exists()

    def _load_latest_model_if_exists(self):
        files = sorted(self.model_dir.glob("dropout_model_*.joblib"))
        if not files:
            return
        latest = files[-1]
        self.model = joblib.load(latest)
        self.model_name = "RandomForestClassifier"
        self.model_version = latest.stem.replace("dropout_model_", "")

    def _save_model(self, model: RandomForestClassifier) -> tuple[str, str]:
        version = datetime.utcnow().strftime("%Y%m%d%H%M%S")
        file_path = self.model_dir / f"dropout_model_{version}.joblib"
        joblib.dump(model, file_path)
        return version, str(file_path)

    @staticmethod
    def _feature_vector(student: Student) -> list[float]:
        assignment_rate = (
            student.assignments_completed / student.total_assignments if student.total_assignments > 0 else 0
        )
        return [
            student.gpa,
            student.attendance_rate,
            assignment_rate * 100,
            float(student.failed_courses),
            float(student.prerequisite_gaps),
            student.study_hours_per_week,
            float(student.financial_stress_level),
            float(student.family_support_level),
        ]

    @staticmethod
    def _rule_probability(features: list[float]) -> float:
        gpa, attendance, assignment_pct, failed, prereq, study_hours, financial_stress, family_support = features
        risk = 0.0
        risk += 0.30 if gpa < 2.3 else 0.0
        risk += 0.25 if attendance < 75 else 0.0
        risk += 0.15 if assignment_pct < 70 else 0.0
        risk += min(failed * 0.06, 0.18)
        risk += min(prereq * 0.05, 0.15)
        risk += 0.08 if study_hours < 8 else 0.0
        risk += (financial_stress / 10) * 0.12
        risk -= (family_support / 10) * 0.10
        return float(np.clip(risk, 0.01, 0.99))

    def _build_synthetic_dataset(self, synthetic_size: int) -> tuple[np.ndarray, np.ndarray]:
        rng = np.random.default_rng(42)
        gpa = rng.uniform(1.5, 4.0, synthetic_size)
        attendance = rng.uniform(40, 100, synthetic_size)
        assignment_pct = rng.uniform(20, 100, synthetic_size)
        failed = rng.integers(0, 6, synthetic_size)
        prereq = rng.integers(0, 5, synthetic_size)
        study_hours = rng.uniform(2, 35, synthetic_size)
        financial_stress = rng.integers(0, 11, synthetic_size)
        family_support = rng.integers(0, 11, synthetic_size)

        X = np.column_stack([gpa, attendance, assignment_pct, failed, prereq, study_hours, financial_stress, family_support])
        base_risk = (
            (gpa < 2.4).astype(int)
            + (attendance < 75).astype(int)
            + (assignment_pct < 70).astype(int)
            + (failed >= 2).astype(int)
            + (prereq >= 1).astype(int)
            + (study_hours < 8).astype(int)
            + (financial_stress >= 7).astype(int)
            + (family_support <= 3).astype(int)
        )
        y = (base_risk >= 3).astype(int)
        return X, y

    def _build_dataset_from_csv(self, dataset_path: str) -> tuple[np.ndarray, np.ndarray]:
        df = pd.read_csv(dataset_path)
        required_cols = [
            "gpa",
            "attendance_rate",
            "assignment_rate",
            "failed_courses",
            "prerequisite_gaps",
            "study_hours_per_week",
            "financial_stress_level",
            "family_support_level",
            "dropout_label",
        ]
        missing = [col for col in required_cols if col not in df.columns]
        if missing:
            raise ValueError(f"Dataset missing columns: {', '.join(missing)}")
        X = df[
            [
                "gpa",
                "attendance_rate",
                "assignment_rate",
                "failed_courses",
                "prerequisite_gaps",
                "study_hours_per_week",
                "financial_stress_level",
                "family_support_level",
            ]
        ].to_numpy(dtype=float)
        y = df["dropout_label"].to_numpy(dtype=int)
        return X, y

    def train(self, synthetic_size: int, dataset_path: str | None = None) -> TrainingResult:
        if dataset_path:
            X, y = self._build_dataset_from_csv(dataset_path)
            trained_samples = len(y)
        else:
            X, y = self._build_synthetic_dataset(synthetic_size)
            trained_samples = synthetic_size

        X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.25, random_state=42)
        clf = RandomForestClassifier(n_estimators=200, random_state=42)
        clf.fit(X_train, y_train)
        preds = clf.predict(X_test)
        accuracy = accuracy_score(y_test, preds)

        self.model = clf
        self.model_name = "RandomForestClassifier"
        version, file_path = self._save_model(clf)
        self.model_version = version
        return TrainingResult(self.model_name, trained_samples, float(accuracy), version, file_path)

    def predict_probability(self, student: Student) -> float:
        features = self._feature_vector(student)
        if self.model is None:
            return self._rule_probability(features)
        proba = self.model.predict_proba(np.array([features]))[0][1]
        return float(np.clip(proba, 0.01, 0.99))


dropout_model_service = DropoutModelService()

