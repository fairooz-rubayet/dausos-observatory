from pydantic_settings import BaseSettings
from pathlib import Path

class Settings(BaseSettings):
    app_name: str = "DAUSOS OBSERVATORY"
    demo_mode: bool = True  # Safe default: no live capture/system changes
    data_dir: Path = Path(__file__).resolve().parents[2] / "data"
    db_path: Path = Path(__file__).resolve().parents[2] / "data" / "observatory.db"
    allow_live_capture: bool = False  # Requires explicit opt-in + privileges

    class Config:
        env_prefix = "DAUSOS_"

settings = Settings()
settings.data_dir.mkdir(parents=True, exist_ok=True)
