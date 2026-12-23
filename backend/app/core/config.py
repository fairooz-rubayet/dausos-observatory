from pydantic_settings import BaseSettings
from pathlib import Path

class Settings(BaseSettings):
    app_name: str = "DAUSOS OBSERVATORY"
    demo_mode: bool = True  # Safe default: no live capture/system changes
    data_dir: Path = Path(__file__).resolve().parents[2] / "data"
    db_path: Path = Path(__file__).resolve().parents[2] / "data" / "observatory.db"
    allow_live_capture: bool = False  # Requires explicit opt-in + privileges

    # QuantumGuard ARM64 test node (SSH key auth only; no passwords)
    arm64_node_host: str = "10.20.115.139"
    arm64_node_user: str = "user"
    arm64_node_port: int = 22
    arm64_node_ssh_key: str = str(Path.home() / ".ssh" / "qg_arm64_node_ed25519")
    arm64_node_known_hosts: str = str(Path.home() / ".ssh" / "known_hosts_qg_arm64")
    arm64_node_connect_timeout: int = 8
    arm64_node_cmd_timeout: int = 30
    arm64_node_e2e_timeout: int = 180

    class Config:
        env_prefix = "DAUSOS_"

settings = Settings()
settings.data_dir.mkdir(parents=True, exist_ok=True)
