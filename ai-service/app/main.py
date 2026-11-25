"""
MPID AI Service API Layer
Provides FastAPI endpoints for facial feature extraction and candidate ranking.
Designed for execution in Google Colab or production servers with InsightFace.
"""
from contextlib import asynccontextmanager
from typing import Any, Dict, List, Optional, Union

from fastapi import FastAPI, HTTPException, Request, status
try:
    import multipart  # noqa: F401
    from fastapi import File, UploadFile
    has_multipart = True
except ImportError:
    has_multipart = False
from pydantic import BaseModel, Field

from app.mpid_ai import (
    load_model,
    extract_embedding_from_array,
    rank_embeddings,
    cv2,
    np,
)

# Global model instance resident in memory, loaded once during application startup
model_app: Any = None
model_load_error: Optional[str] = None


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the InsightFace model once at service startup, and clean up on shutdown."""
    global model_app, model_load_error
    try:
        model_app = load_model()
        model_load_error = None
        print("INFO: [MPID AI Service] InsightFace model initialized successfully.")
    except Exception as exc:
        model_app = None
        model_load_error = str(exc)
        print(f"NOTICE: [MPID AI Service] Model could not be loaded at startup: {exc}")
        print("NOTICE: [MPID AI Service] Running in API mode. /rank and /health are fully operational.")
    yield
    model_app = None


app = FastAPI(
    title="MPID AI Service",
    description="Facial feature extraction and candidate ranking service for Missing Person Identification System",
    version="0.1.0",
    lifespan=lifespan,
)


class CandidateItem(BaseModel):
    candidate_id: str = Field(..., description="Unique candidate identifier")
    embedding: Optional[List[float]] = Field(None, description="Single 512-D face embedding vector")
    embeddings: Optional[List[List[float]]] = Field(None, description="List of 512-D face embedding vectors")


class RankRequest(BaseModel):
    query_embedding: List[float] = Field(..., description="Query face embedding vector to compare against")
    candidates: Union[
        Dict[str, Union[List[float], List[List[float]]]],
        List[CandidateItem],
    ] = Field(
        ...,
        description="Candidate IDs mapped to embedding vectors, or a list of candidate items",
    )
    top_k: Optional[int] = Field(5, description="Maximum number of top ranked candidates to return", ge=1)


class RankResult(BaseModel):
    candidate_id: str = Field(..., description="Candidate identifier")
    similarity_score: float = Field(..., description="Cosine similarity score (higher is more similar)")


@app.get("/health")
async def health_check():
    """Report service health, model load status, and runtime environment details."""
    is_loaded = model_app is not None
    return {
        "status": "healthy",
        "service": "ai-service",
        "model_loaded": is_loaded,
        "model_name": "buffalo_l" if is_loaded else None,
        "detail": "Model ready for face embedding" if is_loaded else (model_load_error or "Model not loaded"),
    }


if has_multipart:
    @app.post("/embed", response_model=List[float])
    async def embed_image(file: UploadFile = File(...)) -> List[float]:
        """
        Accept one uploaded image, decode it in memory, extract a normalized embedding
        using the InsightFace model, and return the embedding as a JSON list.

        Returns HTTP 400 if:
          - Uploaded file is empty or unreadable
          - No face is detected in the image
          - Multiple faces are detected in the image (exactly one required)

        Returns HTTP 503 if the InsightFace model is not loaded in this environment.
        """
        if model_app is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail=(
                    f"Face analysis model is not loaded: {model_load_error or 'Ensure InsightFace is installed (e.g., in Google Colab).'}"
                ),
            )

        if cv2 is None or np is None:
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="OpenCV and NumPy are required for in-memory image processing.",
            )

        contents = await file.read()
        if not contents:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file is empty.",
            )

        try:
            nparr = np.frombuffer(contents, np.uint8)
            img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Failed to decode image from memory buffer: {exc}",
            )

        if img is None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Uploaded file is not a valid or readable image.",
            )

        embedding, error = extract_embedding_from_array(img, model_app)
        if error is not None:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=error,
            )

        return embedding.tolist()
else:
    @app.post("/embed", response_model=List[float])
    async def embed_image_fallback(request: Request) -> List[float]:
        """Fallback route when python-multipart is not installed in the local environment."""
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="python-multipart is required for multipart file uploads. Please install dependencies from requirements.txt.",
        )


@app.post("/rank", response_model=List[RankResult])
async def rank_endpoint(request: RankRequest) -> List[RankResult]:
    """
    Rank candidate IDs by cosine similarity against a query embedding vector.
    Accepts candidate IDs with their embedding vectors and optional top_k.
    Returns candidate IDs with scores, highest first.
    """
    if not request.query_embedding:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="query_embedding cannot be empty.",
        )

    # Normalize candidate input into a dictionary: candidate_id -> embeddings
    gallery: Dict[str, Any] = {}
    if isinstance(request.candidates, dict):
        gallery = request.candidates
    elif isinstance(request.candidates, list):
        for item in request.candidates:
            if item.embeddings is not None:
                gallery[item.candidate_id] = item.embeddings
            elif item.embedding is not None:
                gallery[item.candidate_id] = [item.embedding]
            else:
                continue

    if not gallery:
        return []

    try:
        ranked = rank_embeddings(
            query_embedding=request.query_embedding,
            candidates=gallery,
            top_k=request.top_k or 5,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Candidate ranking computation failed: {exc}",
        )

    return [RankResult(**item) for item in ranked]
