from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://shikayat:shikayat@localhost:5432/shikayat"

    # Redis
    REDIS_URL: str = "redis://localhost:6379/0"

    # Together AI
    TOGETHER_API_KEY: str = ""

    # Sarvam AI (legacy — kept for reference)
    SARVAM_API_KEY: str = ""

    # ElevenLabs
    ELEVENLABS_WEBHOOK_SECRET: str = ""

    # Storage (MinIO / S3)
    S3_ENDPOINT: str = "http://localhost:9000"
    S3_ACCESS_KEY: str = "minioadmin"
    S3_SECRET_KEY: str = "minioadmin"
    S3_BUCKET: str = "shikayat-media"
    S3_PUBLIC_ENDPOINT: str = ""  # Public URL for presigned URLs (e.g. https://api.example.com/s3)

    # Auth
    JWT_SECRET: str = "change-me"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    JWT_ALGORITHM: str = "HS256"

    # App
    APP_ENV: str = "development"
    APP_PORT: int = 8000

    model_config = {"env_file": ".env", "env_file_encoding": "utf-8"}


settings = Settings()
