# centralize all the settings for the application
import os
from dotenv import load_dotenv
from datetime import timedelta
from typing import Optional

load_dotenv()

class Settings:
    # Database
    DATABASE_URL: str = os.getenv("DATABASE_URL", "sqlite+aiosqlite:///./feedback.db")
    
    # JWT Settings
    _secret_key: Optional[str] = os.getenv("SECRET_KEY")
    if not _secret_key:
        raise ValueError("SECRET_KEY environment variable is required")
    SECRET_KEY: str = _secret_key
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "1440")) 
    
    # Rate Limiting
    MAX_LOGIN_ATTEMPTS: int = 3
    LOCKOUT_DURATION_MINUTES: int = 30
    RESET_WINDOW_MINUTES: int = 15
    
    # Password Reset
    PASSWORD_RESET_TOKEN_EXPIRE_MINUTES: int = 15
    
    # Email Settings
    MAIL_USERNAME: str = os.getenv("MAIL_USERNAME", "")
    MAIL_PASSWORD: str = os.getenv("MAIL_PASSWORD", "")
    MAIL_FROM: str = os.getenv("MAIL_FROM", "noreply@feedback.com")
    MAIL_PORT: int = int(os.getenv("MAIL_PORT", "587"))
    MAIL_SERVER: str = os.getenv("MAIL_SERVER", "smtp.gmail.com")
    MAIL_TLS: bool = True
    MAIL_SSL: bool = False
    
    # Google OAuth Settings
    _google_client_id: Optional[str] = os.getenv("GOOGLE_CLIENT_ID")
    if not _google_client_id:
        raise ValueError("GOOGLE_CLIENT_ID environment variable is required")
    GOOGLE_CLIENT_ID: str = _google_client_id
    
    _google_client_secret: Optional[str] = os.getenv("GOOGLE_CLIENT_SECRET")
    if not _google_client_secret:
        raise ValueError("GOOGLE_CLIENT_SECRET environment variable is required")
    GOOGLE_CLIENT_SECRET: str = _google_client_secret
    
    _google_redirect_uri: Optional[str] = os.getenv("GOOGLE_REDIRECT_URI")
    if not _google_redirect_uri:
        raise ValueError("GOOGLE_REDIRECT_URI environment variable is required")
    GOOGLE_REDIRECT_URI: str = _google_redirect_uri
    
    # Frontend URL for redirects and email links
    _frontend_url: Optional[str] = os.getenv("FRONTEND_URL")
    if not _frontend_url:
        raise ValueError("FRONTEND_URL environment variable is required")
    FRONTEND_URL: str = _frontend_url
    
    # AudD API Configuration
    _audd_api_key: Optional[str] = os.getenv("AUDD_API_KEY")
    if not _audd_api_key:
        raise ValueError("AUDD_API_KEY environment variable is required")
    AUDD_API_KEY: str = _audd_api_key
    
    CORS_ORIGINS: list = ["*"]

settings = Settings() 