@echo off
echo 🐍 PathFinder Backend Development Server
echo.
echo Starting Uvicorn at http://127.0.0.1:8000
echo.
echo Ensure backend/.env exists with GEMINI_API_KEY set.
echo.
venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000 --reload