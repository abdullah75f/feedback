# Feedback

A song identification and performance monitoring application with React frontend and FastAPI backend. Feedback 

## Quick Start

### Backend
```bash
cd backend
python3.12 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
python3.12 -m uvicorn main:app --reload --host 0.0.0.0 --port 8000
```
Server runs on http://localhost:8000

### Frontend
```bash
cd frontend
npm install
npm run dev
npm run dev -- --host
```
App runs on http://localhost:5173
