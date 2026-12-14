import os
from typing import Dict, List, Optional, Union

import httpx
from fastapi import (
    Depends,
    FastAPI,
    File,
    HTTPException,
    UploadFile,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.api.admin import router as admin_router
from app.api.cases import router as cases_router
from app.api.investigations import router as investigations_router
from app.api.profile import router as profile_router
from app.api.public import router as public_router
from app.core.auth import require_approved_user


# Base URL for the separate AI Service, default to local loopback
AI_SERVICE_URL = os.getenv(
    "AI_SERVICE_URL",
    "http://127.0.0.1:8001",
).rstrip("/")

# Allowed browser origins for local frontend development
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:5173,http://127.0.0.1:5173",
    ).split(",")
    if origin.strip()
]

# Reasonable HTTP timeout configuration for AI operations
AI_TIMEOUT = httpx.Timeout(
    connect=10.0,
    read=60.0,
    write=30.0,
    pool=10.0,
)

app = FastAPI(
    title="Missing Person Identification System - Backend API",
    description="Backend API service for Missing Person Identification System",
    version="0.1.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(public_router)
app.include_router(profile_router)
app.include_router(admin_router)
app.include_router(cases_router)
app.include_router(investigations_router)


class CandidateItem(BaseModel):
    candidate_id: str = Field(
        ...,
        description="Unique candidate identifier",
    )
    embedding: Optional[List[float]] = Field(
        None,
        description="Single 512-D face embedding vector",
    )
    embeddings: Optional[List[List[float]]] = Field(
        None,
        description="List of 512-D face embedding vectors",
    )


class RankRequest(BaseModel):
    query_embedding: List[float] = Field(
        ...,
        description="Query face embedding vector to compare against",
    )
    candidates: Union[
        Dict[str, Union[List[float], List[List[float]]]],
        List[CandidateItem],
    ] = Field(
        ...,
        description="Candidate IDs mapped to embedding vectors, or a list of candidate items",
    )
    top_k: Optional[int] = Field(
        5,
        description="Maximum number of top ranked candidates to return",
        ge=1,
    )


class RankResult(BaseModel):
    candidate_id: str = Field(
        ...,
        description="Candidate identifier",
    )
    similarity_score: float = Field(
        ...,
        description="Cosine similarity score (higher is more similar)",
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


@app.get("/api/auth/me")
async def auth_me(
    current_user: dict = Depends(require_approved_user),
) -> dict:
    """
    Returns the signed-in user's profile only if their Supabase
    access token is valid and their profile is approved.
    """
    return current_user


@app.post("/api/ai/embed", response_model=List[float])
async def proxy_embed(
    file: UploadFile = File(...),
    current_user: dict = Depends(require_approved_user),
) -> List[float]:
    """
    Accept an uploaded image and forward it to the AI service's /embed endpoint.
    Returns the extracted normalized 512-D embedding vector.
    Does not persist or save the image file or embedding to disk or database.
    """
    file_bytes = await file.read()

    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded file is empty.",
        )

    url = f"{AI_SERVICE_URL}/embed"
    files = {
        "file": (
            file.filename or "upload.jpg",
            file_bytes,
            file.content_type or "application/octet-stream",
        )
    }

    try:
        async with httpx.AsyncClient(timeout=AI_TIMEOUT) as client:
            upstream_response = await client.post(url, files=files)

    except httpx.ConnectError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                f"Unable to connect to AI service at {AI_SERVICE_URL}. "
                "Ensure the AI service is running."
            ),
        )

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="AI service timed out while processing image embedding.",
        )

    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Error communicating with AI service: {exc}",
        )

    # Forward error responses from the upstream AI service
    if upstream_response.is_error:
        try:
            error_data = upstream_response.json()
            detail = error_data.get("detail", upstream_response.text)
        except Exception:
            detail = upstream_response.text

        raise HTTPException(
            status_code=upstream_response.status_code,
            detail=detail,
        )

    return upstream_response.json()


@app.post("/api/ai/rank", response_model=List[RankResult])
async def proxy_rank(
    request: RankRequest,
    current_user: dict = Depends(require_approved_user),
) -> List[RankResult]:
    """
    Accept and forward a candidate ranking request to the AI service's /rank endpoint.
    Returns ranked candidate IDs and similarity scores.
    """
    url = f"{AI_SERVICE_URL}/rank"

    try:
        async with httpx.AsyncClient(timeout=AI_TIMEOUT) as client:
            upstream_response = await client.post(
                url,
                json=request.model_dump(),
            )

    except httpx.ConnectError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                f"Unable to connect to AI service at {AI_SERVICE_URL}. "
                "Ensure the AI service is running."
            ),
        )

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="AI service timed out while calculating candidate rankings.",
        )

    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Error communicating with AI service: {exc}",
        )

    # Forward error responses from the upstream AI service
    if upstream_response.is_error:
        try:
            error_data = upstream_response.json()
            detail = error_data.get("detail", upstream_response.text)
        except Exception:
            detail = upstream_response.text

        raise HTTPException(
            status_code=upstream_response.status_code,
            detail=detail,
        )

    return upstream_response.json()