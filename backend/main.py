from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlmodel import SQLModel
from contextlib import asynccontextmanager
from app.db.database import engine
from app.models.user import User  # Import User to register with metadata
from app.api.api import api_router

async def create_db_and_tables():
    """Create database and tables"""
    async with engine.begin() as conn:
        await conn.run_sync(SQLModel.metadata.create_all)

@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup
    await create_db_and_tables()
    print("Connected to database and created tables")
    
    yield
    
    # Shutdown
    print("Disconnected from database")

app = FastAPI(
    title="Feedback - Song Identification API",
    description="API for song identification and performance monitoring",
    version="1.0.0",
    lifespan=lifespan
)

# Configure CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include API router
app.include_router(api_router, prefix="/api/v1")

@app.get("/")
async def root():
    return {"message": "Feedback API is running!"}



if __name__ == "__main__":
    import asyncio
    asyncio.run(create_db_and_tables())

