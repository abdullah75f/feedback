from fastapi import APIRouter
from app.api.endpoints import users, auth, songs, performances, dashboard, privacy, delete_user_simple, places, manual_upload

api_router = APIRouter()

api_router.include_router(auth.router, prefix="/auth", tags=["authentication"])
api_router.include_router(users.router, prefix="/users", tags=["users"]) 
api_router.include_router(songs.router, prefix="/songs", tags=["songs"])
api_router.include_router(performances.router, prefix="/performances", tags=["performances"]) 
api_router.include_router(dashboard.router, prefix="/dashboard", tags=["dashboard"]) 
api_router.include_router(privacy.router, prefix="/privacy", tags=["privacy"])
api_router.include_router(delete_user_simple.router, prefix="/privacy", tags=["privacy"])
api_router.include_router(places.router, prefix="/places", tags=["places"])
api_router.include_router(manual_upload.router, prefix="/manual-upload", tags=["manual-upload"])
 
 