import os
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Literal, Optional
from uuid import uuid4

import httpx
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile, status
from pydantic import BaseModel, Field

from app.core.auth import require_approved_user
from app.core.supabase import supabase

router = APIRouter(prefix="/api/cases", tags=["cases"])

AI_SERVICE_URL = os.getenv("AI_SERVICE_URL", "http://127.0.0.1:8001").rstrip("/")
STORAGE_BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "mpid-photos")

AI_TIMEOUT = httpx.Timeout(
    connect=10.0,
    read=60.0,
    write=30.0,
    pool=10.0,
)

ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}


class CaseUpdateRequest(BaseModel):
    status: Optional[
        Literal["active", "pending", "under_review", "completed", "resolved", "failed"]
    ] = None
    condition_notes: Optional[str] = Field(None, max_length=1500)
    last_seen_location: Optional[str] = Field(None, max_length=250)
    description: Optional[str] = Field(None, max_length=2000)


async def _extract_embedding_from_ai(
    filename: str,
    file_bytes: bytes,
    content_type: str,
) -> List[float]:
    """Send image bytes to the AI service /embed endpoint and return the 512-D vector."""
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
            detail="AI service timed out while processing the reference photograph.",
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


def _create_signed_photo_url(storage_path: Optional[str]) -> Optional[str]:
    """Generate a temporary 1-hour signed URL for a private Storage file."""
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


def _format_case_response(
    case: Dict[str, Any],
    photo: Optional[Dict[str, Any]],
) -> Dict[str, Any]:
    photo_url = (
        _create_signed_photo_url(photo.get("storage_path")) if photo else None
    )
    has_embedding = bool(
        photo
        and isinstance(photo.get("embedding"), list)
        and len(photo["embedding"]) > 0
    )
    return {
        **case,
        "photo_url": photo_url,
        "has_embedding": has_embedding,
        "embedding_model": photo.get("embedding_model") if photo else None,
    }


@router.get("")
async def list_cases(
    current_user: dict = Depends(require_approved_user),
) -> List[Dict[str, Any]]:
    """Return all non-archived missing-person cases with reference photo metadata."""
    try:
        cases_res = (
            supabase.table("cases")
            .select(
                "id, case_number, person_name, age, gender, "
                "last_seen_location, last_seen_at, description, condition_notes, "
                "status, registered_by, created_at, updated_at"
            )
            .neq("status", "archived")
            .order("created_at", desc=True)
            .execute()
        )
        cases = cases_res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to fetch cases from database: {exc}",
        )

    if not cases:
        return []

    case_ids = [row["id"] for row in cases]
    photos_by_case: Dict[str, Dict[str, Any]] = {}

    try:
        photos_res = (
            supabase.table("case_photos")
            .select(
                "id, case_id, storage_path, photo_type, "
                "embedding_model, embedding, created_at"
            )
            .in_("case_id", case_ids)
            .order("created_at", desc=False)
            .execute()
        )
        for photo in photos_res.data or []:
            cid = photo["case_id"]
            if cid not in photos_by_case:
                photos_by_case[cid] = photo
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to fetch case photos from database: {exc}",
        )

    return [
        _format_case_response(case, photos_by_case.get(case["id"]))
        for case in cases
    ]


@router.post("", status_code=status.HTTP_201_CREATED)
async def create_case(
    person_name: str = Form(...),
    case_number: Optional[str] = Form(None),
    age: Optional[str] = Form(None),
    gender: Optional[str] = Form(None),
    last_seen_location: Optional[str] = Form(None),
    last_seen_at: Optional[str] = Form(None),
    description: Optional[str] = Form(None),
    file: UploadFile = File(...),
    current_user: dict = Depends(require_approved_user),
) -> Dict[str, Any]:
    """Register a new missing-person case with private reference photo and 512-D embedding."""
    cleaned_name = person_name.strip()
    if not cleaned_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Person name is required.",
        )

    parsed_age: Optional[int] = None
    if age is not None and age.strip() != "":
        try:
            parsed_age = int(age.strip())
        except ValueError:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Age must be a valid whole number.",
            )
        if parsed_age < 0 or parsed_age > 130:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Age must be between 0 and 130.",
            )

    file_bytes = await file.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Reference photograph is empty.",
        )

    filename = file.filename or "reference.jpg"
    content_type = file.content_type or "image/jpeg"
    embedding = await _extract_embedding_from_ai(filename, file_bytes, content_type)

    cleaned_case_number = (case_number or "").strip()
    if not cleaned_case_number:
        year = datetime.now(timezone.utc).year
        cleaned_case_number = f"MP-{year}-{uuid4().hex[:6].upper()}"

    cleaned_last_seen_at = (
        last_seen_at.strip() if last_seen_at and last_seen_at.strip() else None
    )

    case_payload = {
        "case_number": cleaned_case_number,
        "person_name": cleaned_name,
        "age": parsed_age,
        "gender": gender.strip() if gender and gender.strip() else None,
        "last_seen_location": (
            last_seen_location.strip()
            if last_seen_location and last_seen_location.strip()
            else None
        ),
        "last_seen_at": cleaned_last_seen_at,
        "description": description.strip() if description and description.strip() else None,
        "status": "active",
        "registered_by": current_user["user_id"],
    }

    try:
        case_insert = supabase.table("cases").insert(case_payload).execute()
        created_case = (case_insert.data or [None])[0]
        if not created_case:
            raise RuntimeError("No row returned from cases insert.")
    except Exception as exc:
        message = str(exc)
        if "duplicate key" in message.lower() or "23505" in message:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail=f"Case number '{cleaned_case_number}' already exists.",
            )
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to save case in database: {exc}",
        )

    case_id = created_case["id"]
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        ext = ".jpg"
    storage_path = f"cases/{case_id}/{uuid4()}{ext}"

    uploaded_to_storage = False
    try:
        supabase.storage.from_(STORAGE_BUCKET).upload(
            path=storage_path,
            file=file_bytes,
            file_options={"content-type": content_type},
        )
        uploaded_to_storage = True

        photo_payload = {
            "case_id": case_id,
            "storage_path": storage_path,
            "photo_type": "reference",
            "uploaded_by": current_user["user_id"],
            "embedding": embedding,
            "embedding_model": "buffalo_l",
        }
        supabase.table("case_photos").insert(photo_payload).execute()
    except Exception as exc:
        if uploaded_to_storage:
            try:
                supabase.storage.from_(STORAGE_BUCKET).remove([storage_path])
            except Exception:
                pass
        try:
            supabase.table("cases").delete().eq("id", case_id).execute()
        except Exception:
            pass
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to store reference photograph or embedding: {exc}",
        )

    return {
        **created_case,
        "photo_url": _create_signed_photo_url(storage_path),
        "has_embedding": True,
        "embedding_model": "buffalo_l",
    }


@router.patch("/{case_id}")
async def update_case(
    case_id: str,
    payload: CaseUpdateRequest,
    current_user: dict = Depends(require_approved_user),
) -> Dict[str, Any]:
    """Update a case's status, current condition notes, location, or description."""
    try:
        existing_res = (
            supabase.table("cases")
            .select("id, status")
            .eq("id", case_id)
            .neq("status", "archived")
            .limit(1)
            .execute()
        )
        if not (existing_res.data or []):
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Active or closed case not found.",
            )

        update_fields: Dict[str, Any] = {
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        if payload.status is not None:
            update_fields["status"] = payload.status
        if payload.condition_notes is not None:
            update_fields["condition_notes"] = (
                payload.condition_notes.strip()
                if payload.condition_notes.strip()
                else None
            )
        if payload.last_seen_location is not None:
            update_fields["last_seen_location"] = (
                payload.last_seen_location.strip()
                if payload.last_seen_location.strip()
                else None
            )
        if payload.description is not None:
            update_fields["description"] = (
                payload.description.strip()
                if payload.description.strip()
                else None
            )

        updated_res = (
            supabase.table("cases")
            .update(update_fields)
            .eq("id", case_id)
            .execute()
        )
        updated_case = (updated_res.data or [None])[0]
        if not updated_case:
            raise RuntimeError("No row returned after case update.")

        photo_res = (
            supabase.table("case_photos")
            .select(
                "id, case_id, storage_path, photo_type, "
                "embedding_model, embedding, created_at"
            )
            .eq("case_id", case_id)
            .order("created_at", desc=False)
            .limit(1)
            .execute()
        )
        photo = (photo_res.data or [None])[0]
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update case: {exc}",
        )

    return _format_case_response(updated_case, photo)


@router.delete("/{case_id}")
async def soft_archive_case(
    case_id: str,
    reason: Optional[str] = Query(None, max_length=300),
    current_user: dict = Depends(require_approved_user),
) -> Dict[str, Any]:
    """
    Soft-delete a case by copying a full snapshot into `archived_cases`
    and marking `cases.status = 'archived'` so historical records stay safe.
    """
    now_iso = datetime.now(timezone.utc).isoformat()
    cleaned_reason = (
        reason.strip() if reason and reason.strip() else "Archived by authorized user"
    )

    try:
        case_res = (
            supabase.table("cases")
            .select(
                "id, case_number, person_name, age, gender, "
                "last_seen_location, last_seen_at, description, condition_notes, "
                "status, registered_by, created_at, updated_at"
            )
            .eq("id", case_id)
            .neq("status", "archived")
            .limit(1)
            .execute()
        )
        case_rows = case_res.data or []
        if not case_rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Case not found or already archived.",
            )
        case = case_rows[0]

        photo_res = (
            supabase.table("case_photos")
            .select("storage_path, photo_type, embedding_model")
            .eq("case_id", case_id)
            .order("created_at", desc=False)
            .limit(1)
            .execute()
        )
        photo = (photo_res.data or [None])[0]

        snapshot = {
            **case,
            "storage_path": photo.get("storage_path") if photo else None,
            "photo_type": photo.get("photo_type") if photo else None,
            "embedding_model": photo.get("embedding_model") if photo else None,
        }

        supabase.table("archived_cases").insert(
            {
                "original_case_id": case_id,
                "case_number": case["case_number"],
                "person_name": case["person_name"],
                "case_snapshot": snapshot,
                "archive_reason": cleaned_reason,
                "archived_by": current_user["user_id"],
                "archived_at": now_iso,
            }
        ).execute()

        supabase.table("cases").update(
            {
                "status": "archived",
                "archived_at": now_iso,
                "archived_by": current_user["user_id"],
                "updated_at": now_iso,
            }
        ).eq("id", case_id).execute()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to archive case: {exc}",
        )

    return {
        "message": f"Case {case['case_number']} deleted from active list and saved in Archived Cases.",
        "case_id": case_id,
    }