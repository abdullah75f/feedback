from fastapi import APIRouter
from app.api.endpoints import users, auth, songs, live_sessions

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["authentication"])
api_router.include_router(users.router, prefix="/users", tags=["users"]) 
api_router.include_router(songs.router, prefix="/songs", tags=["songs"]) 
api_router.include_router(live_sessions.router, prefix="/live-sessions", tags=["live-sessions"]) 