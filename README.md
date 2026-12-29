# PrepLens AI — Live Avatar AI Mock Interview Platform

A full-stack, resume-grounded AI interview studio built for **AI & GenAI Engineering** portfolios. Candidates choose their target role, experience goal (`Beginner / Student`, `Looking for Internship`, `Entry-Level`, or `Full-Time Job`), optionally upload their resume (parsed **in memory**), interview with a **Beyond Presence live AI avatar (Path A)**, and receive a calibrated score report with a **missing-skills matrix**, transcript evidence, and weekly study plan powered by **Groq**.

> Guests can jump straight into a **3-minute Demo Interview** without logging in. Logged-in users unlock resume parsing, full skill-gap reports, transcript evidence, and a persistent progress dashboard.

---

## Architecture

```text
React (Vite + Tailwind + Recharts)
        │  REST (JWT auth + multipart resume upload)
        ▼
FastAPI Backend
  ├── Auth Service (bcrypt + JWT)
  ├── Resume Parser (in-memory PDF/DOCX/TXT — zero disk writes)
  ├── Competency Matrix (6 roles × 4 experience tiers)
  ├── Interview Planner & LangChain ChatGroq (chat history + model fallback + prompt compaction)
  ├── Beyond Presence REST Client (Path A: dynamic Managed Agent + embed URL + transcript sync)
  └── Evaluator & Skill-Gap Engine (structured JSON rubric + verbatim quote evidence)
        │
        ▼
SQLAlchemy → Neon Serverless PostgreSQL (local development and production)
```

---

## Key Features

- **Demo Mode (No Login):** Public 3-minute trial interview with IP rate limiting to protect live avatar credits, ending with a score preview that encourages sign-up.
- **Role & Goal Calibration:** Tailors difficulty, rubric grading, and required skills across:
  - *GenAI / LLM Engineer*, *AI Engineer*, *ML Engineer*, *Data Scientist*, *Backend (Python/FastAPI)*, *Full-Stack (React + Python)*
  - *Beginner / Student*, *Looking for Internship*, *Entry-Level / New Grad*, *Full-Time Job*
- **Beyond Presence Path A + Automatic Practice Fallback:** Automatically creates a dynamic Beyond Presence managed agent (`https://api.bey.dev/v1/agents`) and embeds `https://bey.chat/{agent_id}`. If keys aren't configured yet (or if you want to save avatar minutes), it seamlessly runs **Interactive Voice / Text Practice Mode** using Groq + browser Web Speech API.
- **Groq-Required Resume Analysis:** Uploaded resumes are read in memory, then Groq extracts their structured skills and projects. If Groq is unavailable or returns unusable data, the upload fails clearly instead of using keyword or heuristic extraction.
- **Groq via LangChain:** Resume extraction, interview planning, chat replies, and evaluation each call `ChatGroq` directly in their own feature function. Structured tasks use `with_structured_output(..., method="json_mode")` with a Pydantic model beside the code that uses it.
- **Groq-Generated Evaluation & History Dashboard:** Groq evaluates the transcript against the chosen role and level, using resume skills as context. The app validates the JSON report before saving the score, 4-dimension radar data, skill gaps, transcript quotes, and study plan. If Groq cannot produce a complete report, the interview stays open so scoring can be retried.

---

## Local Setup

### 1. Backend (FastAPI)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements-dev.txt
cp .env.example .env
```

Edit `backend/.env` and add your keys (never commit `.env`):
- `DATABASE_URL` — your Neon PostgreSQL connection string (required for local development and production)
- `GROQ_API_KEY` — from https://console.groq.com
- `BEY_API_KEY` and `BEY_AVATAR_ID` — from https://beyondpresence.ai (leave blank to run Interactive Practice Mode locally)

Run the API server:

```bash
uvicorn app.main:app --reload --port 8000
```

### 2. Frontend (React + Vite + Tailwind)

```bash
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`. Vite proxies `/api` requests straight to `http://localhost:8000`.

### 3. Run Backend Tests

```bash
cd backend
pytest -v
```

Configuration tests run without a database. To run the API smoke tests, set `TEST_DATABASE_URL` to a separate PostgreSQL test database or Neon test branch; the smoke tests skip when it is absent. Never point `TEST_DATABASE_URL` at your production database.

---

## Free Production Deployment (Neon + Render + Vercel)

The app requires PostgreSQL in every environment. Render's free web service has an ephemeral filesystem, so application data belongs in a separate persistent database.

1. **Database — Neon Serverless Postgres (Free 1 GB, no 30-day expiry):**
   - Create a free project at https://neon.tech and copy the connection string (`postgresql://...?sslmode=require`).
2. **Backend — Render (Free Web Service):**
   - Connect your GitHub repo using the included `render.yaml`.
   - Set environment variables: `DATABASE_URL` (the Neon PostgreSQL connection string, kept secret), `GROQ_API_KEY`, `BEY_API_KEY`, `BEY_AVATAR_ID`, and `CORS_ORIGINS` (your Vercel URL). The backend requires PostgreSQL in every environment.
   - Note: resumes are parsed **in memory**, so nothing is saved to Render's ephemeral disk.
3. **Frontend — Vercel (Free):**
   - Import the `frontend/` directory in Vercel (`frontend/vercel.json` handles SPA routing).
   - Set `VITE_API_BASE_URL` to your Render backend URL (e.g., `https://preplens-ai-backend.onrender.com`).

---

## Suggested Resume Bullet Points

- Built **PrepLens AI**, a full-stack live AI mock interview platform (**FastAPI, React, Tailwind, PostgreSQL/Neon, Beyond Presence, LangChain, Groq**) supporting unauthenticated demo trials and authenticated resume-grounded sessions.
- Engineered a **LangChain ChatGroq evaluation pipeline** with structured JSON scoring, model fallback, token-budget compaction, and a role × level competency matrix outputting **evidence-backed skill gaps** and personalized study plans.
- Implemented **in-memory PDF/DOCX resume parsing** and Beyond Presence Managed Agent orchestration to run cleanly on ephemeral cloud infrastructure (Render + Vercel + Neon).
