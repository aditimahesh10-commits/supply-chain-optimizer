import os
from pathlib import Path
from typing import Optional
from dotenv import load_dotenv

# Locate root directory and load .env
BASE_DIR = Path(__file__).resolve().parent.parent
dotenv_path = BASE_DIR / ".env"
if dotenv_path.exists():
    load_dotenv(dotenv_path=dotenv_path, override=True)
else:
    # Check if .env exists in current backend dir
    backend_env = Path(__file__).resolve().parent / ".env"
    if backend_env.exists():
        load_dotenv(dotenv_path=backend_env, override=True)

# Application Settings
GEMINI_API_KEY: Optional[str] = os.getenv("GEMINI_API_KEY", "").strip() or None
DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite:///data/supply_chain.db").strip()
GOOGLE_MAPS_API_KEY: Optional[str] = os.getenv("GOOGLE_MAPS_API_KEY", "").strip() or None
VITE_GOOGLE_MAPS_API_KEY: Optional[str] = os.getenv("VITE_GOOGLE_MAPS_API_KEY", "").strip() or None
SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-secret-key-supply-chain-ai").strip()
ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development").strip()
HOST: str = os.getenv("HOST", "127.0.0.1").strip()
PORT: int = int(os.getenv("PORT", "8000"))
LOG_LEVEL: str = os.getenv("LOG_LEVEL", "info").strip()

def mask_secret(secret: Optional[str]) -> str:
    """Returns a safely masked representation of a secret string."""
    if not secret:
        return "Not Configured"
    s = secret.strip()
    if len(s) <= 8:
        return "********"
    return f"{s[:4]}...{s[-4:]}"

def reload_config():
    """Reload environment variables from .env file at runtime."""
    global GEMINI_API_KEY, DATABASE_URL, GOOGLE_MAPS_API_KEY, VITE_GOOGLE_MAPS_API_KEY, SECRET_KEY, ENVIRONMENT
    if dotenv_path.exists():
        load_dotenv(dotenv_path=dotenv_path, override=True)
    GEMINI_API_KEY = os.getenv("GEMINI_API_KEY", "").strip() or None
    DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///data/supply_chain.db").strip()
    GOOGLE_MAPS_API_KEY = os.getenv("GOOGLE_MAPS_API_KEY", "").strip() or None
    VITE_GOOGLE_MAPS_API_KEY = os.getenv("VITE_GOOGLE_MAPS_API_KEY", "").strip() or None
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-supply-chain-ai").strip()
    ENVIRONMENT = os.getenv("ENVIRONMENT", "development").strip()

def is_gemini_configured() -> bool:
    return bool(GEMINI_API_KEY and len(GEMINI_API_KEY) > 5)

def is_postgres() -> bool:
    return DATABASE_URL.startswith("postgresql://") or DATABASE_URL.startswith("postgres://")
