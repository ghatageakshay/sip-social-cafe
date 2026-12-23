import os
from pathlib import Path
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parents[2]
load_dotenv(BASE_DIR / ".env")


def _with_scheme(value: str, default_scheme: str = "https") -> str:
    value = value.strip().rstrip("/")
    return value if "://" in value else f"{default_scheme}://{value}"


class Settings:
    PROJECT_NAME: str = os.getenv("CAFE_NAME", "Nukkad Cafe")
    API_VERSION: str = "1.0.0"

    # Database
    DB_HOST: str = os.getenv("DB_HOST", "localhost")
    DB_PORT: int = int(os.getenv("DB_PORT", "5432"))
    DB_NAME: str = os.getenv("DB_NAME", "Cafe-management")
    DB_USER: str = os.getenv("DB_USER", "postgres")
    DB_PASSWORD: str = os.getenv("DB_PASSWORD", "")

    # CORS & URLs
    CORS_ORIGINS: list[str] = [
        _with_scheme(origin, "http" if origin.strip().startswith(("localhost", "127.0.0.1")) else "https")
        for origin in os.getenv(
            "CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
        ).split(",")
        if origin.strip()
    ]
    FRONTEND_BASE_URL: str = _with_scheme(os.getenv("FRONTEND_BASE_URL", "http://localhost:5173"))

    # Auth / JWT
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "dev-only-fable-cafe-change-me-in-env-2026")
    JWT_ALGORITHM: str = os.getenv("JWT_ALGORITHM", "HS256")
    JWT_EXPIRE_MINUTES: int = int(os.getenv("JWT_EXPIRE_MINUTES", "720"))

    # Billing
    DEFAULT_TAX_RATE: float = float(os.getenv("DEFAULT_TAX_RATE", "0.05"))

    # Menu catalog assets are shipped with the app. Runtime uploads can use a
    # separate persistent mount so it never masks those versioned files.
    UPLOAD_DIR: Path = Path(os.getenv("UPLOAD_DIR", str(BASE_DIR / "uploads")))
    RUNTIME_UPLOAD_DIR: Path = Path(os.getenv("RUNTIME_UPLOAD_DIR", str(UPLOAD_DIR / "runtime")))
    SEED_DEMO_DATA: bool = os.getenv("SEED_DEMO_DATA", "true").lower() in {"1", "true", "yes"}

    # Optional Cloudinary
    CLOUDINARY_CLOUD_NAME: str = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    CLOUDINARY_API_KEY: str = os.getenv("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET: str = os.getenv("CLOUDINARY_API_SECRET", "")


settings = Settings()
settings.UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
settings.RUNTIME_UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
