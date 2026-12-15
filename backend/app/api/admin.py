import os
from typing import Any, Dict, List, Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.core.auth import require_admin_user
from app.core.supabase import supabase

router = APIRouter(prefix="/api/admin", tags=["admin"])

STORAGE_BUCKET = os.getenv("SUPABASE_STORAGE_BUCKET", "mpid-photos")


class RegistrationDecisionRequest(BaseModel):
    approval_status: Literal["pending", "approved", "rejected"]
    role: Optional[Literal["authorized_user", "admin"]] = None


def _create_signed_url(storage_path: Optional[str]) -> Optional[str]:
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


@router.get("/registrations")
async def list_registrations(
    admin_user: dict = Depends(require_admin_user),
) -> List[Dict[str, Any]]:
    """List all user registration requests and authorized users with signed ID proof URLs."""
    try:
        res = (
            supabase.table("profiles")
            .select(
                "user_id, full_name, email, phone, organization, "
                "designation, id_proof_path, role, approval_status, created_at"
            )
            .order("created_at", desc=True)
            .execute()
        )
        rows = res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to fetch user registrations: {exc}",
        )

    results: List[Dict[str, Any]] = []
    for row in rows:
        results.append(
            {
                **row,
                "id_proof_url": _create_signed_url(row.get("id_proof_path")),
            }
        )
    return results


@router.patch("/registrations/{target_user_id}")
async def update_registration_status(
    target_user_id: str,
    payload: RegistrationDecisionRequest,
    admin_user: dict = Depends(require_admin_user),
) -> Dict[str, Any]:
    """Approve/reject a user registration or update their role (Admin only)."""
    if target_user_id == admin_user["user_id"]:
        if payload.approval_status != "approved" or (
            payload.role is not None and payload.role != "admin"
        ):
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="You cannot reject or demote your own Admin account.",
            )

    update_fields: Dict[str, Any] = {
        "approval_status": payload.approval_status,
    }
    if payload.role is not None:
        update_fields["role"] = payload.role

    try:
        res = (
            supabase.table("profiles")
            .update(update_fields)
            .eq("user_id", target_user_id)
            .execute()
        )
        updated = (res.data or [None])[0]
        if not updated:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User profile not found.",
            )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update user approval status: {exc}",
        )

    return {
        **updated,
        "id_proof_url": _create_signed_url(updated.get("id_proof_path")),
    }


@router.delete("/registrations/{target_user_id}")
async def permanently_delete_user_registration(
    target_user_id: str,
    admin_user: dict = Depends(require_admin_user),
) -> Dict[str, Any]:
    """
    Permanently delete a user registration/profile, their stored ID proof,
    and their Supabase Auth account (Admin only; cannot delete self).
    Any cases/investigations created by that user are safely reassigned to the Admin
    so historical case records are never lost or broken.
    """
    if target_user_id == admin_user["user_id"]:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="You cannot permanently delete your own Admin account.",
        )

    try:
        prof_res = (
            supabase.table("profiles")
            .select("user_id, full_name, email, id_proof_path")
            .eq("user_id", target_user_id)
            .limit(1)
            .execute()
        )
        rows = prof_res.data or []
        if not rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="User profile not found.",
            )
        profile = rows[0]

        # 1. Remove stored ID proof from private Storage if present
        id_proof_path = profile.get("id_proof_path")
        if id_proof_path:
            try:
                supabase.storage.from_(STORAGE_BUCKET).remove([id_proof_path])
            except Exception:
                pass

        # 2. Reassign or clear foreign-key references so deletion never fails
        admin_id = admin_user["user_id"]
        supabase.table("cases").update({"registered_by": admin_id}).eq(
            "registered_by", target_user_id
        ).execute()
        supabase.table("cases").update({"archived_by": None}).eq(
            "archived_by", target_user_id
        ).execute()
        supabase.table("case_photos").update({"uploaded_by": None}).eq(
            "uploaded_by", target_user_id
        ).execute()
        supabase.table("investigations").update({"submitted_by": admin_id}).eq(
            "submitted_by", target_user_id
        ).execute()
        supabase.table("investigation_results").update({"reviewed_by": None}).eq(
            "reviewed_by", target_user_id
        ).execute()
        supabase.table("archived_cases").update({"archived_by": admin_id}).eq(
            "archived_by", target_user_id
        ).execute()

        # 3. Delete profile row and Supabase Auth user
        supabase.table("profiles").delete().eq("user_id", target_user_id).execute()
        try:
            supabase.auth.admin.delete_user(target_user_id)
        except Exception:
            pass
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to permanently delete user: {exc}",
        )

    return {
        "message": f"User {profile.get('full_name') or target_user_id} and their ID proof were permanently deleted.",
        "user_id": target_user_id,
    }


@router.get("/archived-cases")
async def list_archived_cases(
    admin_user: dict = Depends(require_admin_user),
) -> List[Dict[str, Any]]:
    """Return all soft-deleted/archived case snapshots for Admin review."""
    try:
        res = (
            supabase.table("archived_cases")
            .select(
                "id, original_case_id, case_number, person_name, "
                "case_snapshot, archive_reason, archived_by, archived_at"
            )
            .order("archived_at", desc=True)
            .execute()
        )
        rows = res.data or []
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Unable to fetch archived cases: {exc}",
        )

    results: List[Dict[str, Any]] = []
    for row in rows:
        snapshot = row.get("case_snapshot") or {}
        photo_path = snapshot.get("storage_path")
        results.append(
            {
                **row,
                "photo_url": _create_signed_url(photo_path),
            }
        )
    return results


@router.post("/archived-cases/{case_id}/restore")
async def restore_archived_case(
    case_id: str,
    admin_user: dict = Depends(require_admin_user),
) -> Dict[str, Any]:
    """Restore an archived case back to active status (Admin only)."""
    try:
        res = (
            supabase.table("cases")
            .update(
                {
                    "status": "active",
                    "archived_at": None,
                    "archived_by": None,
                }
            )
            .eq("id", case_id)
            .execute()
        )
        restored = (res.data or [None])[0]
        if not restored:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Archived case not found.",
            )

        supabase.table("archived_cases").delete().eq(
            "original_case_id", case_id
        ).execute()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to restore archived case: {exc}",
        )

    return {
        "message": f"Case {restored.get('case_number')} restored to active status.",
        "case_id": case_id,
    }


@router.delete("/archived-cases/{case_id}")
async def permanently_delete_archived_case(
    case_id: str,
    admin_user: dict = Depends(require_admin_user),
) -> Dict[str, Any]:
    """Permanently delete an archived case from Supabase DB and Storage."""
    try:
        case_res = (
            supabase.table("cases")
            .select("id, case_number, status")
            .eq("id", case_id)
            .limit(1)
            .execute()
        )
        case_rows = case_res.data or []
        if not case_rows:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail="Case not found.",
            )
        case = case_rows[0]
        if case.get("status") != "archived":
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="Only archived cases can be permanently deleted.",
            )

        storage_paths: List[str] = []

        photos_res = (
            supabase.table("case_photos")
            .select("storage_path")
            .eq("case_id", case_id)
            .execute()
        )
        for photo in photos_res.data or []:
            path = photo.get("storage_path")
            if path:
                storage_paths.append(path)

        arch_res = (
            supabase.table("archived_cases")
            .select("case_snapshot")
            .eq("original_case_id", case_id)
            .execute()
        )
        for arch in arch_res.data or []:
            snapshot = arch.get("case_snapshot") or {}
            snap_path = snapshot.get("storage_path")
            if snap_path:
                storage_paths.append(snap_path)

        unique_paths = list(dict.fromkeys(storage_paths))
        if unique_paths:
            supabase.storage.from_(STORAGE_BUCKET).remove(unique_paths)

        supabase.table("investigation_results").delete().eq(
            "candidate_case_id", case_id
        ).execute()

        supabase.table("archived_cases").delete().eq(
            "original_case_id", case_id
        ).execute()

        supabase.table("cases").delete().eq("id", case_id).execute()
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to permanently delete case: {exc}",
        )

    return {
        "message": (
            f"Case {case.get('case_number')} and its stored photograph(s) "
            "were permanently deleted from the database and storage."
        ),
        "case_id": case_id,
    }