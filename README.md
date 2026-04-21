# GEO Agent

GEO Agent is a hackathon MVP that audits a brand's Share of Model, captures live evidence from Tavily and Perplexity, and generates CEO-ready GEO recommendations and content artifacts with OpenAI.

## Stack

- Frontend: `React + Vite + MUI`
- Backend: `FastAPI`
- Live APIs: `OpenAI`, `Tavily`, `Perplexity`

## Project Structure

```text
backend/
  app/
    main.py
    config.py
    schemas.py
    services/geo_agent.py
frontend/
  src/
    App.tsx
    components/
```

## Backend Setup

1. Activate your existing virtual environment.
2. Install Python dependencies:

```bash
pip install -r backend/requirements.txt
```

3. Create the backend environment file:

```bash
cp backend/.env.example backend/.env
```

4. Either enable **mock mode** (no paid keys) or fill in live keys:

**Option A — Mock data for UI / demos**

- Set `MOCK_OPENAI=true` in `backend/.env`.
- You do **not** need `OPENAI_API_KEY`, `TAVILY_API_KEY`, or `PERPLEXITY_API_KEY`.
- `GET /health` includes `mock_openai` so you can confirm the flag is loaded (restart after changing `.env`).

**Option B — Live APIs**

- `OPENAI_API_KEY`
- `TAVILY_API_KEY`
- `PERPLEXITY_API_KEY`

5. Start the API:

```bash
uvicorn app.main:app --app-dir backend --reload --port 8000
```

## Frontend Setup

1. Install Node.js if it is not already available on your machine.
2. Install frontend dependencies:

```bash
cd frontend
npm install
```

3. Create the frontend environment file:

```bash
cp .env.example .env
```

4. Start the app:

```bash
npm run dev
```

## Single-Service Deployment

This project is configured so the FastAPI app can serve the built React frontend from the same public URL.

### Local Production-Style Run

1. Build the frontend:

```bash
cd frontend
npm install
npm run build
```

2. Start the backend from the repo root:

```bash
cd ..
source venv3/bin/activate
uvicorn app.main:app --app-dir backend --reload --port 8000
```

3. Open:

```text
http://localhost:8000
```

### Deploy To Render With One Public URL

1. Push the repository to GitHub.
2. In Render, create a new `Blueprint` or `Web Service` from the repo.
3. Render will use `render.yaml` and the root `Dockerfile`.
4. Add environment variables:

- For production with live data: `OPENAI_API_KEY`, `TAVILY_API_KEY`, `PERPLEXITY_API_KEY`, and `APP_ENV=production`.
- Optional: `OPENAI_MODEL`, `PERPLEXITY_MODEL`.
- For a **static demo** without keys: set `MOCK_OPENAI=true` (omit or ignore the three API keys).

5. Deploy and use the single public URL Render gives you.

## Core API Routes

- `POST /api/generate-queries`
- `POST /api/audit-som`
- `POST /api/analyze-competitors`
- `POST /api/generate-content`
- `POST /api/full-report`

## Notes

- With `MOCK_OPENAI=false` (default), all audit routes call live OpenAI, Tavily, and Perplexity; missing keys or upstream errors surface as HTTP errors.
- With `MOCK_OPENAI=true`, the backend returns a canned `FullReportResponse` built in `backend/app/services/mock_full_report.py` (no external calls).
- In local dev, the frontend uses `http://localhost:8000` by default.
- In production, the frontend calls the same origin, so one deployment can serve both UI and API.
