import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, Field

from app.core.auth import require_approved_user
from app.core.supabase import supabase

router = APIRouter(prefix="/api/investigations", tags=["investigations"])

AI_SERVICE_URL = os.getenv("AI_SERVICE_URL", "http://127.0.0.1:8001").rstrip("/")
STORAGE_BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "mpid-photos")
DEFAULT_MATCH_THRESHOLD = float(os.getenv("MATCH_SIMILARITY_THRESHOLD", "0.45"))

AI_TIMEOUT = httpx.Timeout(
    connect=10.0,
    read=60.0,
    write=30.0,
    pool=10.0,
)

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


class ReviewUpdateRequest(BaseModel):
    review_status: Literal["pending", "possible_match", "not_a_match", "escalated"]
    review_notes: Optional[str] = Field(None, max_length=1000)


async def _extract_query_embedding(
    filename: str,
    file_bytes: bytes,
    content_type: str,
) -> List[float]:
    url = f"{AI_SERVICE_URL}/embed"
    files = {"file": (filename, file_bytes, content_type)}

    try:
        async with httpx.AsyncClient(timeout=AI_TIMEOUT) as client:
            response = await client.post(url, files=files)
    except httpx.ConnectError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                f"Unable to connect to AI service at {AI_SERVICE_URL}. "
                "Ensure the Colab AI service and tunnel are running."
            ),
        )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="AI service timed out while processing investigation photograph.",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Error communicating with AI service: {exc}",
        )

    if response.is_error:
        try:
            detail = response.json().get("detail", response.text)
        except Exception:
            detail = response.text
        raise HTTPException(status_code=response.status_code, detail=detail)

    embedding = response.json()
    if not isinstance(embedding, list) or len(embedding) == 0:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI service did not return a valid face embedding.",
        )
    return embedding


async def _rank_against_cases(
    query_embedding: List[float],
    candidates: Dict[str, List[List[float]]],
    top_k: int,
) -> List[Dict[str, Any]]:
    url = f"{AI_SERVICE_URL}/rank"
    payload = {
        "query_embedding": query_embedding,
        "candidates": candidates,
        "top_k": top_k,
    }

    try:
        async with httpx.AsyncClient(timeout=AI_TIMEOUT) as client:
            response = await client.post(url, json=payload)
    except httpx.ConnectError:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=(
                f"Unable to connect to AI service at {AI_SERVICE_URL}. "
                "Ensure the Colab AI service and tunnel are running."
            ),
        )
    except httpx.TimeoutException:
        raise HTTPException(
            status_code=status.HTTP_504_GATEWAY_TIMEOUT,
            detail="AI service timed out while ranking candidate cases.",
        )
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Error communicating with AI service: {exc}",
        )

    if response.is_error:
        try:
            detail = response.json().get("detail", response.text)
        except Exception:
            detail = response.text
        raise HTTPException(status_code=response.status_code, detail=detail)

    ranked = response.json()
    if not isinstance(ranked, list):
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail="AI service returned an unexpected ranking format.",
        )
    return ranked


def _create_signed_photo_url(storage_path: Optional[str]) -> Optional[str]:
    if not storage_path:
        return None
    try:
        signed = supabase.storage.from_(STORAGE_BUCKET).create_signed_url(
            storage_path, 3600
        )
        if isinstance(signed, dict):
            return signed.get("signedURL") or signed.get("signedUrl")
    except Exception:
        return None
    return None


def _build_investigation_response(
    investigation: Dict[str, Any],
    results_rows: List[Dict[str, Any]],
    cases_by_id: Dict[str, Dict[str, Any]],
    photos_by_case_id: Dict[str, Dict[str, Any]],
) -> Dict[str, Any]:
    filters = investigation.get("filters") or {}
    candidates: List[Dict[str, Any]] = []

    for row in sorted(results_rows, key=lambda r: r.get("rank", 9999)):
        cid = str(row["candidate_case_id"])
        case_data = cases_by_id.get(cid, {})
        photo_data = photos_by_case_id.get(cid, {})
        candidates.append(
            {
                "result_id": row["id"],
                "rank": row["rank"],
                "similarity_score": row["similarity_score"],
                "review_status": row.get("review_status", "pending"),
                "review_notes": row.get("review_notes"),
                "reviewed_at": row.get("reviewed_at"),
                "case_id": cid,
                "case_number": case_data.get("case_number", "Unknown"),
                "person_name": case_data.get("person_name", "Unknown"),
                "age": case_data.get("age"),
                "gender": case_data.get("gender"),
                "last_seen_location": case_data.get("last_seen_location"),
                "last_seen_at": case_data.get("last_seen_at"),
                "description": case_data.get("description"),
                "case_status": case_data.get("status"),
                "reference_photo_url": _create_signed_photo_url(
                    photo_data.get("storage_path")
                ),
            }
        )

    return {
        "investigation_id": investigation["id"],
        "status": investigation["status"],
        "created_at": investigation["created_at"],
        "investigation_photo_url": _create_signed_photo_url(
            investigation.get("storage_path")
        ),
        "match_found": len(candidates) > 0,
        "threshold_used": filters.get("threshold", DEFAULT_MATCH_THRESHOLD),
        "checked_cases_count": filters.get("checked_cases_count", 0),
        "highest_score_observed": filters.get("highest_score_observed"),
        "advisory_notice": (
            "Similarity scores are ranking signals for human review only, "
            "not proof of identity or a probability that two photos show the same person."
        ),
        "candidates": candidates,
    }


@router.get("")
async def list_investigations(
    current_user: dict = Depends(require_approved_user),
) -> List[Dict[str, Any]]:
    """Return recent investigations with their ranked candidates and review statuses."""
    try:
        inv_res = (
            supabase.table("investigations")
            .select("id, storage_path, submitted_by, status, filters, created_at")
            .order("created_at", desc=True)
            .limit(30)
            .execute()
        )
        investigations = inv_res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch investigations: {exc}",
        )

    if not investigations:
        return []

    inv_ids = [inv["id"] for inv in investigations]

    try:
        res_query = (
            supabase.table("investigation_results")
            .select(
                "id, investigation_id, candidate_case_id, similarity_score, "
                "rank, review_status, review_notes, reviewed_at"
            )
            .in_("investigation_id", inv_ids)
            .order("rank", desc=False)
            .execute()
        )
        all_results = res_query.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to fetch investigation results: {exc}",
        )

    results_by_inv: Dict[str, List[Dict[str, Any]]] = {}
    case_ids_set = set()
    for r in all_results:
        inv_id = str(r["investigation_id"])
        results_by_inv.setdefault(inv_id, []).append(r)
        case_ids_set.add(str(r["candidate_case_id"]))

    cases_by_id: Dict[str, Dict[str, Any]] = {}
    photos_by_case_id: Dict[str, Dict[str, Any]] = {}

    if case_ids_set:
        case_ids = list(case_ids_set)
        try:
            cases_res = (
                supabase.table("cases")
                .select(
                    "id, case_number, person_name, age, gender, "
                    "last_seen_location, last_seen_at, description, status"
                )
                .in_("id", case_ids)
                .execute()
            )
            for c in cases_res.data or []:
                cases_by_id[str(c["id"])] = c

            photos_res = (
                supabase.table("case_photos")
                .select("case_id, storage_path, created_at")
                .in_("case_id", case_ids)
                .order("created_at", desc=False)
                .execute()
            )
            for p in photos_res.data or []:
                cid = str(p["case_id"])
                if cid not in photos_by_case_id:
                    photos_by_case_id[cid] = p
        except Exception as exc:
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail=f"Failed to fetch candidate case details: {exc}",
            )

    return [
        _build_investigation_response(
            inv,
            results_by_inv.get(str(inv["id"]), []),
            cases_by_id,
            photos_by_case_id,
        )
        for inv in investigations
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_investigation(
    file: UploadFile = File(...),
    min_similarity: Optional[str] = Form(None),
    top_k: Optional[str] = Form("5"),
    current_user: dict = Depends(require_approved_user),
) -> Dict[str, Any]:
    """Create a new investigation and rank against open cases."""
    threshold = DEFAULT_MATCH_THRESHOLD
    if min_similarity is not None and min_similarity.strip() != "":
        try:
            threshold = float(min_similarity.strip())
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Minimum similarity threshold must be a number.",
            )
        if threshold < 0.0 or threshold > 1.0:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Minimum similarity threshold must be between 0.0 and 1.0.",
            )

    parsed_top_k = 5
    if top_k is not None and top_k.strip() != "":
        try:
            parsed_top_k = int(top_k.strip())
        except ValueError:
            parsed_top_k = 5
    parsed_top_k = max(1, min(parsed_top_k, 20))

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded investigation photograph is empty.",
        )

    filename = file.filename or "investigation.jpg"
    content_type = file.content_type or "image/jpeg"

    query_embedding = await _extract_query_embedding(filename, file_bytes, content_type)

    try:
        active_cases_res = (
            supabase.table("cases")
            .select(
                "id, case_number, person_name, age, gender, "
                "last_seen_location, last_seen_at, description, status"
            )
            .in_("status", ["active", "pending", "under_review"])
            .execute()
        )
        active_cases = active_cases_res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to load registered cases: {exc}",
        )

    if not active_cases:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="No active missing-person cases are available for matching.",
        )

    cases_by_id = {str(c["id"]): c for c in active_cases}
    active_case_ids = list(cases_by_id.keys())

    try:
        photos_res = (
            supabase.table("case_photos")
            .select("case_id, storage_path, embedding, created_at")
            .in_("case_id", active_case_ids)
            .order("created_at", desc=False)
            .execute()
        )
        photo_rows = photos_res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to load registered face embeddings: {exc}",
        )

    candidates_map: Dict[str, List[List[float]]] = {}
    photos_by_case_id: Dict[str, Dict[str, Any]] = {}

    for photo in photo_rows:
        cid = str(photo["case_id"])
        if cid not in photos_by_case_id:
            photos_by_case_id[cid] = photo
        emb = photo.get("embedding")
        if isinstance(emb, list) and len(emb) > 0:
            candidates_map.setdefault(cid, []).append(emb)

    if not candidates_map:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Open cases exist, but none have stored face embeddings.",
        )

    ranked_all = await _rank_against_cases(
        query_embedding=query_embedding,
        candidates=candidates_map,
        top_k=len(candidates_map),
    )

    highest_score = max(
        (float(item.get("similarity_score", -1.0)) for item in ranked_all),
        default=None,
    )

    qualified = [
        item
        for item in ranked_all
        if float(item.get("similarity_score", -1.0)) >= threshold
    ][:parsed_top_k]

    investigation_id = str(uuid4())
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        ext = ".jpg"
    storage_path = f"investigations/{investigation_id}/{uuid4()}{ext}"

    uploaded_to_storage = False
    created_investigation: Optional[Dict[str, Any]] = None

    try:
        supabase.storage.from_(STORAGE_BUCKET).upload(
            path=storage_path,
            file=file_bytes,
            file_options={"content-type": content_type},
        )
        uploaded_to_storage = True

        inv_payload = {
            "id": investigation_id,
            "storage_path": storage_path,
            "submitted_by": current_user["user_id"],
            "status": "completed",
            "filters": {
                "threshold": threshold,
                "top_k": parsed_top_k,
                "checked_cases_count": len(candidates_map),
                "match_found": len(qualified) > 0,
                "highest_score_observed": highest_score,
            },
        }
        inv_insert = supabase.table("investigations").insert(inv_payload).execute()
        created_investigation = (inv_insert.data or [None])[0]
        if not created_investigation:
            raise RuntimeError("No row returned from investigations insert.")

        inserted_results: List[Dict[str, Any]] = []
        if qualified:
            result_rows = [
                {
                    "investigation_id": investigation_id,
                    "candidate_case_id": item["candidate_id"],
                    "similarity_score": float(item["similarity_score"]),
                    "rank": idx + 1,
                    "review_status": "pending",
                }
                for idx, item in enumerate(qualified)
            ]
            res_insert = (
                supabase.table("investigation_results").insert(result_rows).execute()
            )
            inserted_results = res_insert.data or []
    except Exception as exc:
        if created_investigation:
            try:
                supabase.table("investigations").delete().eq(
                    "id", investigation_id
                ).execute()
            except Exception:
                pass
        if uploaded_to_storage:
            try:
                supabase.storage.from_(STORAGE_BUCKET).remove([storage_path])
            except Exception:
                pass
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save investigation results: {exc}",
        )

    return _build_investigation_response(
        created_investigation,
        inserted_results,
        cases_by_id,
        photos_by_case_id,
    )


@router.patch("/{investigation_id}/results/{result_id}")
async def review_candidate_result(
    investigation_id: str,
    result_id: str,
    payload: ReviewUpdateRequest,
    current_user: dict = Depends(require_approved_user),
) -> Dict[str, Any]:
    """Record a human investigator's verification decision on a ranked candidate."""
    now_iso = datetime.now(timezone.utc).isoformat()
    cleaned_notes = (
        payload.review_notes.strip()
        if payload.review_notes and payload.review_notes.strip()
        else None
    )

    try:
        existing = (
            supabase.table("investigation_results")
            .select("id, investigation_id")
            .eq("id", result_id)
            .eq("investigation_id", investigation_id)
            .maybe_single()
            .execute()
        )
        if not existing.data:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Candidate result not found for this investigation.",
            )

        updated_res = (
            supabase.table("investigation_results")
            .update(
                {
                    "review_status": payload.review_status,
                    "review_notes": cleaned_notes,
                    "reviewed_by": current_user["user_id"],
                    "reviewed_at": now_iso,
                }
            )
            .eq("id", result_id)
            .execute()
        )
        updated_row = (updated_res.data or [None])[0]

        all_rows_res = (
            supabase.table("investigation_results")
            .select("review_status")
            .eq("investigation_id", investigation_id)
            .execute()
        )
        any_reviewed = any(
            row.get("review_status") != "pending"
            for row in (all_rows_res.data or [])
        )
        supabase.table("investigations").update(
            {"status": "reviewed" if any_reviewed else "completed"}
        ).eq("id", investigation_id).execute()

    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to record human review decision: {exc}",
        )

    return {
        "result_id": result_id,
        "investigation_id": investigation_id,
        "review_status": updated_row.get("review_status") if updated_row else payload.review_status,
        "review_notes": updated_row.get("review_notes") if updated_row else cleaned_notes,
        "reviewed_at": updated_row.get("reviewed_at") if updated_row else now_iso,
        "investigation_status": "reviewed" if any_reviewed else "completed",
    }


@router.delete("/{investigation_id}")
async def delete_investigation_permanently(
    investigation_id: str,
    current_user: dict = Depends(require_approved_user),
) -> Dict[str, Any]:
    """
    Permanently delete an investigation record, its results (via cascade),
    and its uploaded investigation image from Supabase Storage.
    """
    try:
        inv_res = (
            supabase.table("investigations")
            .select("id, storage_path")
            .eq("id", investigation_id)
            .limit(1)
            .execute()
        )
        rows = inv_res.data or []
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Investigation not found.",
            )

        storage_path = rows[0].get("storage_path")
        if storage_path:
            try:
                supabase.storage.from_(STORAGE_BUCKET).remove([storage_path])
            except Exception:
                pass

        supabase.table("investigations").delete().eq("id", investigation_id).execute()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to permanently delete investigation: {exc}",
        )

    return {
        "message": "Investigation and its stored image were permanently deleted.",
        "investigation_id": investigation_id,
    }