from typing import Any, Dict

from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.core.supabase import supabase

bearer_scheme = HTTPBearer(auto_error=False)


def require_approved_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
) -> Dict[str, Any]:
    if credentials is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Bearer token required.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    token = credentials.credentials

    # Validate the token with Supabase Auth.
    try:
        auth_response = supabase.auth.get_user(token)
        user = auth_response.user
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid or expired access token.",
            headers={"WWW-Authenticate": "Bearer"},
        )

    # Look up the user's authorization profile.
    try:
        result = (
            supabase.table("profiles")
            .select(
                "user_id, full_name, email, phone, organization, "
                "designation, role, approval_status"
            )
            .eq("user_id", str(user.id))
            .maybe_single()
            .execute()
        )
        profile = result.data
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail="Unable to check user authorization.",
        )

    if not profile:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="No authorization profile found.",
        )

    approval_status = profile.get("approval_status")
    if approval_status == "pending":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your registration is pending Admin approval.",
        )
    if approval_status == "rejected":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Your registration request was rejected by the Admin.",
        )
    if approval_status != "approved":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="User is not approved.",
        )

    return {
        "user_id": str(user.id),
        "full_name": profile.get("full_name"),
        "email": profile.get("email") or user.email,
        "phone": profile.get("phone"),
        "organization": profile.get("organization"),
        "designation": profile.get("designation"),
        "role": profile.get("role") or "authorized_user",
        "approval_status": approval_status,
    }


def require_admin_user(
    current_user: Dict[str, Any] = Depends(require_approved_user),
) -> Dict[str, Any]:
    if current_user.get("role") != "admin":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Admin access required.",
        )
    return current_user