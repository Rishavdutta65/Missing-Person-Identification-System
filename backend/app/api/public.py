import os
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import uuid4

from fastapi import APIRouter, File, Form, HTTPException, UploadFile, status

from app.core.supabase import supabase

router = APIRouter(prefix="/api/public", tags=["public"])

STORAGE_BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "mpid-photos")
ALLOWED_ID_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".pdf"}
MAX_ID_PROOF_BYTES = 5 * 1024 * 1024  # 5 MB

CLOSED_STATUSES = {"completed", "resolved", "failed"}


def _human_case_status(raw_status: str) -> str:
    mapping = {
        "active": "Active",
        "pending": "Active (Pending)",
        "under_review": "Under Review",
        "completed": "Closed (Resolved)",
        "resolved": "Closed (Resolved)",
        "failed": "Closed (Unresolved)",
    }
    return mapping.get(raw_status, "Active")


@router.get("/track/{case_number}")
async def track_case_public(case_number: str) -> Dict[str, Any]:
    """
    Public read-only tracking endpoint.
    Returns ONLY limited non-sensitive status and high-level milestones.
    Archived (deleted) cases are excluded.
    """
    cleaned = case_number.strip()
    if not cleaned:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please enter a valid case number.",
        )

    try:
        res = (
            supabase.table("cases")
            .select("id, case_number, status, created_at, updated_at")
            .ilike("case_number", cleaned)
            .neq("status", "archived")
            .limit(1)
            .execute()
        )
        rows = res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to look up case status: {exc}",
        )

    if not rows:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"No active or closed public case found for '{cleaned}'.",
        )

    case = rows[0]
    case_id = case["id"]
    raw_status = case.get("status") or "active"
    is_closed = raw_status in CLOSED_STATUSES

    # Check if biometric embedding exists (without exposing photo or embedding)
    biometrics_ready = False
    try:
        photo_res = (
            supabase.table("case_photos")
            .select("id, created_at")
            .eq("case_id", case_id)
            .limit(1)
            .execute()
        )
        photo_rows = photo_res.data or []
        biometrics_ready = len(photo_rows) > 0
        biometrics_time: Optional[str] = (
            photo_rows[0].get("created_at") if biometrics_ready else None
        )
    except Exception:
        biometrics_time = None

    # Check if any investigation comparison has run (without exposing scores/matches)
    investigation_time: Optional[str] = None
    has_investigation_activity = False
    try:
        inv_res = (
            supabase.table("investigation_results")
            .select("created_at")
            .eq("candidate_case_id", case_id)
            .order("created_at", desc=True)
            .limit(1)
            .execute()
        )
        inv_rows = inv_res.data or []
        if inv_rows:
            has_investigation_activity = True
            investigation_time = inv_rows[0].get("created_at")
    except Exception:
        pass

    milestones: List[Dict[str, Any]] = [
        {
            "title": "Case Registered",
            "description": "Missing-person case has been logged by an authorized officer.",
            "state": "completed",
            "timestamp": case.get("created_at"),
        },
        {
            "title": "Biometrics Ready",
            "description": (
                "Reference photograph biometric representation prepared securely."
                if biometrics_ready
                else "Awaiting biometric reference processing."
            ),
            "state": "completed" if biometrics_ready else "current",
            "timestamp": biometrics_time,
        },
        {
            "title": "Investigation Active / Under Review",
            "description": (
                "Investigation activity recorded and monitored by authorized personnel."
                if has_investigation_activity or raw_status == "under_review"
                else "Case is active in the matching database."
            ),
            "state": (
                "completed"
                if is_closed
                else ("current" if biometrics_ready else "upcoming")
            ),
            "timestamp": investigation_time or case.get("updated_at"),
        },
        {
            "title": "Closed",
            "description": (
                f"Case marked as {_human_case_status(raw_status)}."
                if is_closed
                else "Pending official investigative conclusion."
            ),
            "state": "completed" if is_closed else "upcoming",
            "timestamp": case.get("updated_at") if is_closed else None,
        },
    ]

    return {
        "case_number": case["case_number"],
        "status": _human_case_status(raw_status),
        "is_closed": is_closed,
        "last_updated": case.get("updated_at") or case.get("created_at"),
        "milestones": milestones,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register_authorized_user(
    full_name: str = Form(...),
    email: str = Form(...),
    password: str = Form(...),
    phone: str = Form(...),
    designation: str = Form(...),
    organization: Optional[str] = Form(None),
    id_proof: UploadFile = File(...),
) -> Dict[str, Any]:
    """
    Register a new authorized-user request:
    1. Validate fields and ID proof upload.
    2. Create Supabase Auth user (auto-confirmed, blocked by profiles.approval_status='pending').
    3. Store ID proof privately in `mpid-photos` bucket under `id-proofs/`.
    4. Create `profiles` row with role='authorized_user' and approval_status='pending'.
    """
    cleaned_name = full_name.strip()
    cleaned_email = email.strip().lower()
    cleaned_phone = phone.strip()
    cleaned_designation = designation.strip()
    cleaned_org = organization.strip() if organization and organization.strip() else None

    if not cleaned_name or not cleaned_email or not cleaned_phone or not cleaned_designation:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Full name, email, phone number, and designation are required.",
        )

    if len(password) < 8:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Password must be at least 8 characters long.",
        )

    file_bytes = await id_proof.read()
    if not file_bytes:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Proof of identity file is required.",
        )
    if len(file_bytes) > MAX_ID_PROOF_BYTES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Proof of identity file must be 5 MB or smaller.",
        )

    filename = id_proof.filename or "id_proof.jpg"
    ext = Path(filename).suffix.lower()
    if ext not in ALLOWED_ID_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Proof of identity must be a JPG, PNG, WebP, or PDF file.",
        )

    # 1. Create auth user via Admin API (avoids Supabase email rate-limit blocks)
    created_user_id: Optional[str] = None
    try:
        auth_res = supabase.auth.admin.create_user(
            {
                "email": cleaned_email,
                "password": password,
                "email_confirm": True,
                "user_metadata": {"full_name": cleaned_name},
            }
        )
        if not auth_res.user:
            raise RuntimeError("Supabase did not return a user object.")
        created_user_id = str(auth_res.user.id)
    except Exception as exc:
        msg = str(exc).lower()
        if "already" in msg or "registered" in msg or "exists" in msg:
            raise HTTPException(
                status_code=status.HTTP_409_CONFLICT,
                detail="An account with this email address already exists.",
            )
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unable to create registration account: {exc}",
        )

    storage_path = f"id-proofs/{created_user_id}/{uuid4()}{ext}"
    content_type = id_proof.content_type or "application/octet-stream"
    uploaded_to_storage = False

    try:
        supabase.storage.from_(STORAGE_BUCKET).upload(
            path=storage_path,
            file=file_bytes,
            file_options={"content-type": content_type},
        )
        uploaded_to_storage = True

        supabase.table("profiles").insert(
            {
                "user_id": created_user_id,
                "full_name": cleaned_name,
                "email": cleaned_email,
                "phone": cleaned_phone,
                "designation": cleaned_designation,
                "organization": cleaned_org,
                "id_proof_path": storage_path,
                "role": "authorized_user",
                "approval_status": "pending",
            }
        ).execute()
    except Exception as exc:
        if uploaded_to_storage:
            try:
                supabase.storage.from_(STORAGE_BUCKET).remove([storage_path])
            except Exception:
                pass
        if created_user_id:
            try:
                supabase.auth.admin.delete_user(created_user_id)
            except Exception:
                pass
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to complete registration request: {exc}",
        )

    return {
        "message": (
            "Registration submitted successfully! Your account is now pending Admin approval. "
            "You will be able to sign in with your chosen password once approved."
        ),
        "email": cleaned_email,
        "approval_status": "pending",
    }