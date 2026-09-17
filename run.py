import os
import sys
import subprocess
import webbrowser
import time

BASE_DIR = os.path.dirname(os.path.abspath(__file__))

# Auto-detect and switch to .venv interpreter if running outside it
venv_python = os.path.join(BASE_DIR, ".venv", "Scripts", "python.exe")
if os.path.exists(venv_python) and os.path.abspath(sys.executable).lower() != os.path.abspath(venv_python).lower():
    sys.exit(subprocess.call([venv_python] + sys.argv))

BACKEND_DIR = os.path.join(BASE_DIR, "backend")
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")
FRONTEND_DIST = os.path.join(FRONTEND_DIR, "dist")

print("=" * 70)
print("LogiPulse AI: Multi-Echelon Supply Chain & Demand Optimizer")
print("=" * 70)

# Check if frontend is built
if not os.path.exists(FRONTEND_DIST):
    print("Frontend build not found. Building production bundle...")
    subprocess.run(["npm", "run", "build"], cwd=FRONTEND_DIR, shell=True, check=True)

print("Starting FastAPI + Uvicorn server on http://127.0.0.1:8000 ...")
sys.path.insert(0, BACKEND_DIR)
import uvicorn
from main import app

if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=8000)
