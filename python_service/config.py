import os
import logging
from pydantic_settings import BaseSettings, SettingsConfigDict

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)

logger = logging.getLogger("OpportunityOS_Py")

class Settings(BaseSettings):
    # App General
    PORT: int = 8000
    HOST: str = "0.0.0.0"
    
    # Chroma DB Setup
    CHROMA_PERSIST_DIR: str = "./data/chroma_db"
    CHROMA_COLLECTION_NAME: str = "opportunity_emails"
    
    # Model Setup
    EMBEDDING_MODEL_NAME: str = "all-MiniLM-L6-v2"
    
    # Gemini Key
    GEMINI_API_KEY: str = ""
    
    # OAuth Configurations
    CLIENT_SECRETS_FILE: str = "client_secrets.json"
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore"
    )

settings = Settings()
