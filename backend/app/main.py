from fastapi import FastAPI

app = FastAPI(
    title="Missing Person Identification System - Backend API",
    description="Backend API service for Missing Person Identification System",
    version="0.1.0",
)


@app.get("/")
async def root() -> dict[str, str]:
    return {
        "message": "Missing Person Identification System API is running",
        "status": "healthy",
    }


@app.get("/health")
async def health_check() -> dict[str, str]:
    return {
        "status": "ok",
        "service": "backend",
    }
