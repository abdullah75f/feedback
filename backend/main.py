from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import SQLModel
from contextlib import asynccontextmanager
import logging
from app.db.database import engine

logger = logging.getLogger(__name__)
from app.models.user import User
from app.models.song import Song
from app.models.performance import Performance
from app.models.confirmed_song import ConfirmedSong
from app.models.manual_upload_song import ManualUploadSong
from app.models.country_tariff import CountryTariff  

from app.api.api import api_router

from app.core.config import settings

async def create_db_and_tables():
    """Create database and tables"""
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)

@asynccontextmanager
async def lifespan(app: FastAPI):

    await create_db_and_tables()
    logger.info("Connected to database and created tables")
    
    yield
    
    logger.info("Disconnected from database")

app = FastAPI(
    title="Feedback - Song Identification API",
    description="API for song identification and performance monitoring",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(api_router, prefix="/api/v1")

@app.get("/")
async def root():
    return {"message": "Feedback API is running!"}



if __name__ == "__main__":
    import asyncio
    asyncio.run(create_db_and_tables())

