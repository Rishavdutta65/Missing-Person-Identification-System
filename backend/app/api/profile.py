from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.core.auth import require_approved_user
from app.core.supabase import supabase

router = APIRouter(prefix="/api/profile", tags=["profile"])


class ProfileUpdateRequest(BaseModel):
    full_name: str = Field(..., min_length=1, max_length=150)
    phone: Optional[str] = Field(None, max_length=40)
    designation: Optional[str] = Field(None, max_length=120)
    organization: Optional[str] = Field(None, max_length=150)


@router.patch("")
async def update_my_profile(
    payload: ProfileUpdateRequest,
    current_user: dict = Depends(require_approved_user),
) -> Dict[str, Any]:
    """Allow an approved user (or admin) to update their own profile details."""
    cleaned_name = payload.full_name.strip()
    if not cleaned_name:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Full name cannot be empty.",
        )

    update_data = {
        "full_name": cleaned_name,
        "phone": payload.phone.strip() if payload.phone and payload.phone.strip() else None,
        "designation": (
            payload.designation.strip()
            if payload.designation and payload.designation.strip()
            else None
        ),
        "organization": (
            payload.organization.strip()
            if payload.organization and payload.organization.strip()
            else None
        ),
    }

    try:
        res = (
            supabase.table("profiles")
            .update(update_data)
            .eq("user_id", current_user["user_id"])
            .execute()
        )
        updated = (res.data or [None])[0]
        if not updated:
            raise RuntimeError("Profile row was not updated.")
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to update profile: {exc}",
        )

    return {
        "user_id": current_user["user_id"],
        "full_name": updated.get("full_name"),
        "email": updated.get("email") or current_user.get("email"),
        "phone": updated.get("phone"),
        "organization": updated.get("organization"),
        "designation": updated.get("designation"),
        "role": updated.get("role") or current_user.get("role", "authorized_user"),
        "approval_status": updated.get("approval_status") or current_user.get("approval_status"),
    }