# EduGuard ML Model — How It Works & Real-World Comparison

This document explains what happens when you click **Train Model Now** on the Admin Dashboard → **ML Model** tab, and how that differs from production machine-learning systems.

---

## 1. What you see in the UI

**Location:** Admin Dashboard → sidebar → **ML Model**

**Controls:**
- **Synthetic dataset size** — number of fake training rows (200–5000, default 1000)
- **Train Model Now** — starts training

**Success message example:**
```text
Trained RandomForestClassifier:20260519080707 on 1000 samples (accuracy 89.6%)
```

| Part of message | Meaning |
|-----------------|--------|
| `RandomForestClassifier` | Algorithm used (scikit-learn ensemble of decision trees) |
| `20260519080707` | Version timestamp (`YYYYMMDDHHMMSS` UTC) when the model file was saved |
| `1000 samples` | How many synthetic rows were generated for training |
| `89.6% accuracy` | Score on a held-out 25% test split of that same synthetic data |

---

## 2. End-to-end flow (this project)

```mermaid
sequenceDiagram
    participant Admin as Admin UI
    participant API as FastAPI /models/train
    participant ML as DropoutModelService
    participant Disk as trained_models/
    participant DB as model_versions table

    Admin->>API: POST { use_synthetic_data: true, synthetic_size: 1000 }
    API->>ML: train(1000, dataset_path=None)
    ML->>ML: Generate synthetic X, y (numpy)
    ML->>ML: train_test_split (75% / 25%)
    ML->>ML: RandomForestClassifier.fit()
    ML->>ML: accuracy on test set
    ML->>Disk: dropout_model_20260519080707.joblib
    ML->>ML: Load model into memory (self.model)
    API->>DB: Insert ModelVersion row
    API->>Admin: { model_name, trained_samples, accuracy }
```

### Step-by-step

1. **Button click** — `AdminDashboard.tsx` calls `trainModel()` → `POST /api/v1/models/train` with JWT (admin/staff only).

2. **Synthetic data generation** — Because `use_synthetic_data: true`, the backend does **not** use real student records. It invents random but plausible values for 8 features (`ml_service.py` → `_build_synthetic_dataset`):
   - GPA, attendance %, assignment completion %, failed courses, prerequisite gaps, study hours/week, financial stress (0–10), family support (0–10)

3. **Labels are rule-based, not real outcomes** — Each synthetic row gets a dropout label `y` by counting how many “bad” signals apply (low GPA, low attendance, etc.). If ≥ 3 signals → labelled dropout (`1`), else not (`0`). The Random Forest learns to mimic these rules, not real historical dropouts.

4. **Training** — 75% train / 25% test split, `RandomForestClassifier(n_estimators=200)`, then `accuracy_score` on the test portion.

5. **Persistence**
   - File: `backend/trained_models/dropout_model_<version>.joblib`
   - Database row in `model_versions` (name, version, path, sample count, accuracy, timestamp)

6. **In-memory reload** — The new model replaces `dropout_model_service.model` immediately. On server restart, the **latest** `.joblib` file in `trained_models/` is loaded automatically.

---

## 3. How predictions use the model

When a student profile is saved or a prediction is triggered, `_run_prediction()` in `main.py`:

1. Builds an 8-number feature vector from the student record (`_feature_vector`).
2. Calls `dropout_model_service.predict_probability(student)`:
   - **If a trained model exists:** `model.predict_proba()` → dropout probability (class `1`).
   - **If no model file exists:** falls back to a **hand-written rule formula** (`_rule_probability`) — weighted thresholds on GPA, attendance, etc.
3. Converts probability → risk level (`low` / `medium` / `high`), builds factors, recommendations, guidance, and explanation (mostly rule-based text in `domain_service.py`).

**When predictions run with the new model:**

| Event | New prediction? |
|-------|-----------------|
| Student submits/updates profile (`POST /me/student`) | Yes |
| Admin creates student | Yes |
| Admin clicks explicit predict (`POST /students/{id}/predict`) | Yes |
| Admin clicks **Train Model** | No — existing stored predictions are **not** auto-refreshed |
| Admin edits student (`PUT /students/{id}`) | No — only data update, prediction unchanged |

So after training, risk scores change only when a **new** prediction is generated for that student.

---

## 4. Fallback mode (before first train)

If you never train, or `trained_models/` is empty:

- Predictions still work via **rule-based fallback** (not ML).
- The UI message about “1000 samples” never appears until you train once.

---

## 5. Optional real-data path (not exposed in UI)

The API supports training on a CSV when `use_synthetic_data: false` and `dataset_path` is set. Required columns:

```text
gpa, attendance_rate, assignment_rate, failed_courses, prerequisite_gaps,
study_hours_per_week, financial_stress_level, family_support_level, dropout_label
```

The Admin UI always sends `use_synthetic_data: true`, so this path is backend-only today.

---

## 6. EduGuard (this project) vs real-world ML

| Topic | EduGuard (current) | Real-world production ML |
|-------|-------------------|---------------------------|
| **Training data** | Random synthetic data with rule-generated labels | Years of real student records; strict privacy (FERPA/GDPR), anonymization, consent |
| **Labels** | Derived from the same rules the fallback uses | Actual outcomes: did the student drop out, withdraw, or persist? Often delayed by semesters |
| **Feature source** | Self-reported form fields | LMS (Canvas/Moodle), SIS, attendance systems, billing, advising notes — ETL pipelines |
| **Who trains** | Any staff/admin clicks a button in the app | Data scientists / MLOps; often scheduled jobs, not manual clicks |
| **Where training runs** | Inside the FastAPI process on the app server | Separate training cluster (Airflow, Kubeflow, SageMaker, Vertex AI, Databricks) |
| **Model registry** | One folder + SQLite `model_versions` table | MLflow, Weights & Biases, SageMaker Model Registry — versioning, lineage, approvals |
| **Metrics shown** | Single **accuracy** on a random synthetic test split | Precision/recall, ROC-AUC, calibration, fairness across demographics, business KPIs |
| **Validation** | None beyond hold-out split on synthetic data | Cross-validation, temporal splits (train on past cohorts, test on future), A/B tests |
| **Deployment** | Overwrite in-memory model + save `.joblib` | Blue/green or canary deploy, feature stores, API versioning, rollback in seconds |
| **Retraining trigger** | Manual button | Weekly/monthly schedule, or drift detection when data distribution shifts |
| **Prediction refresh** | Only on explicit student save/predict | Batch scoring nightly + real-time on events; all scores versioned |
| **Explainability** | Rule-based factor flags + template text | SHAP, LIME, model cards, auditor-facing documentation |
| **Monitoring** | None | Track latency, error rate, score drift, alert if accuracy drops on live outcomes |
| **Compliance** | Demo/education project | Model governance, bias audits, human review for high-stakes decisions |
| **Compute time** | ~1–3 seconds for 1000 rows on one machine | Minutes to hours on large datasets; GPU optional |

---

## 7. Why accuracy looks “good” (~90%) here

The synthetic labels are **created using explicit rules**, and the Random Forest is trained to predict those same patterns. The model is largely **learning the rules that generated the data** — not discovering unknown dropout causes from real life.

In production:

- Real dropout is **rare** (class imbalance) — accuracy alone is misleading.
- Data is **noisy** — students leave for reasons not in the form.
- You would optimize for **recall on high-risk students** (catch at-risk students early) while controlling false alarms.

---

## 8. What the message does *not* tell you

The success line does **not** mean:

- Real EduGuard students were used in training
- All student risk cards were updated
- The model is validated for your university
- The model is “production ready”

It only confirms: a new Random Forest was fit on synthetic data, saved to disk, registered in the DB, and loaded for **future** predictions.

---

## 9. Code map (quick reference)

| Piece | File |
|-------|------|
| Admin ML tab UI | `frontend/src/pages/AdminDashboard.tsx` |
| Train API client | `frontend/src/lib/api.ts` → `trainModel()` |
| Train endpoint | `backend/app/main.py` → `POST /models/train` |
| ML logic | `backend/app/ml_service.py` |
| Prediction assembly | `backend/app/main.py` → `_run_prediction()` |
| Risk factors & text | `backend/app/domain_service.py` |
| Model files | `backend/trained_models/dropout_model_*.joblib` |
| Version history DB | `backend/app/models.py` → `ModelVersion` |

---

## 10. Summary

**In EduGuard:** Clicking **Train Model** generates fake labelled data, trains a Random Forest in-process, saves a timestamped file, shows accuracy on that fake test set, and uses the model for the next predictions when students are saved or re-scored.

**In a real project:** Training is offline, data-driven, heavily validated, deployed through a pipeline, monitored continuously, and tied to actual student outcomes — with the UI showing model version, metrics, and approval status rather than a single accuracy line from synthetic data.

---

*Last updated to match EduGuard codebase behaviour as of the current implementation.*
