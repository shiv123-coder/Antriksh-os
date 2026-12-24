from functools import lru_cache
from typing import List

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    firebase_credentials_path: str = "./firebase-service-account.json"
    firebase_credentials_json: str = ""
    gee_credentials_path: str = "./gee-service-account.json"
    gee_credentials_json: str = ""
    cloudinary_url: str = ""
    firebase_storage_bucket: str = ""
    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    model_weights_path: str = "./weights/aether_sar.pth"
    model_weights_fallback_path: str = "./aether_sar.pth"
    max_infer_dim: int = 512
    use_half_precision: bool = True
    device: str = "auto"
    host: str = "0.0.0.0"
    port: int = 8000

    @property
    def cors_origin_list(self) -> List[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
