# EduPilot AI

Curriculum-grounded AI teaching assistant. **Step 1: skeleton only** — FastAPI backend with a health
endpoint, React/Vite/Tailwind frontend that calls it. No auth, no PDF processing, no Gemini, no DB yet.

## Prerequisites

- Python 3.10+
- Node.js 18+

## 1. Environment file

```powershell
copy .env.example .env
```

Then open `.env` and paste your key after `GEMINI_API_KEY=` (not used yet — it just proves the loader works).

## 2. Backend setup

```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

If PowerShell blocks activation, run once:
`Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass`

## 3. Start the backend

From `edupilot-ai/backend`, with the venv active:

```powershell
uvicorn main:app --reload --port 8000
```

Check: http://127.0.0.1:8000/api/health

## 4. Frontend setup

In a **second terminal**:

```powershell
cd frontend
npm install
```

## 5. Start the frontend

```powershell
npm run dev
```

Open: **http://localhost:5173**

## Expected result

A green card reading **"Backend connected"** with:

```json
{
  "status": "ok",
  "service": "EduPilot AI",
  "gemini_key_loaded": false
}
```

`gemini_key_loaded` becomes `true` once you put a key in `.env` and restart uvicorn.

## Project layout

```
edupilot-ai/
├── backend/
│   ├── main.py
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/StatusCard.jsx
│   │   ├── pages/HealthPage.jsx
│   │   ├── api.js
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── index.css
│   ├── index.html
│   ├── package.json
│   ├── postcss.config.js
│   ├── tailwind.config.js
│   └── vite.config.js
├── uploads/
├── .env.example
└── .gitignore
```
