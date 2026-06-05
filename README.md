# EduGuard

Final Year Project — student success platform with dropout risk prediction, GPA forecasting, course guidance, and an admin dashboard.

## Stack

- **Backend:** FastAPI, SQLAlchemy, SQLite, scikit-learn
- **Frontend:** React, TypeScript, Vite

## Setup

### Backend

```powershell
cd backend
python -m venv myvenv
.\myvenv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Edit .env with your own JWT secret and admin password
.\myvenv\Scripts\python -m uvicorn app.main:app --reload --port 8000
```

### Frontend

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open http://localhost:5173

## ML model

After starting the backend, sign in as admin and use **Train model** (synthetic data) to generate a dropout prediction model in `backend/trained_models/`.

## Documentation

See `docs/README_FYP_DOCUMENTS.md` and `ML-model.md` for FYP documentation and ML details.
