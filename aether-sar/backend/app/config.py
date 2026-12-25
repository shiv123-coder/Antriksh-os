from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    firebase_project_id: str = "antariksh-os"
    firebase_credentials_path: str = "./firebase-service-account.json"
    firebase_credentials_json: str = ""
    gee_credentials_path: str = "./gee-service-account.json"
    gee_credentials_json: str = ""
    cloudinary_url: str = ""
    firebase_storage_bucket: str = ""
    cors_origins: str = (
        "http://localhost:3000,http://127.0.0.1:3000,"
        "https://www.antrikshos.xyz,https://antrikshos.xyz,https://antriksh-os.vercel.app"
    )
    model_weights_path: str = "./weights/aether_sar.onnx"
    model_weights_fallback_path: str = "./aether_sar.pth"
    max_infer_dim: int = 512
    use_half_precision: bool = True
    device: str = "auto"
    host: str = "0.0.0.0"
    port: int = 8000

    # Security & reliability controls
    enable_api_docs: bool = True
    allow_dev_auth_bypass: bool = False
    max_image_bytes: int = 10 * 1024 * 1024
    max_request_body_bytes: int = 15 * 1024 * 1024
    max_concurrent_inferences: int = 2
    rate_limit_requests: int = 30
    rate_limit_window_seconds: int = 60

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
