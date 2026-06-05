from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    app_name: str = "EduGuard API"
    debug: bool = True
    api_prefix: str = "/api/v1"
    database_url: str = "sqlite:///./eduguard.db"
    allowed_origins: str = "http://localhost:5173"
    jwt_secret_key: str = "change-me-in-production"
    jwt_algorithm: str = "HS256"
    access_token_expire_minutes: int = 60 * 8
    model_dir: str = "./trained_models"

    admin_email: str = "admin@eduguard.it"
    admin_password: str = "eduguard@2026complete"
    admin_full_name: str = "EduGuard Administrator"

    smtp_host: str = ""
    smtp_port: int = 587
    smtp_user: str = ""
    smtp_password: str = ""
    smtp_from: str = "EduGuard <noreply@eduguard.local>"
    smtp_use_tls: bool = True
    enable_early_warning_email: bool = True

    model_config = SettingsConfigDict(env_file=".env", env_file_encoding="utf-8")

    @property
    def cors_origins(self) -> list[str]:
        return [origin.strip() for origin in self.allowed_origins.split(",") if origin.strip()]


settings = Settings()

