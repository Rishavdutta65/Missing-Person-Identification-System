import os
from getpass import getpass
from pathlib import Path

import httpx
from dotenv import load_dotenv
from supabase import create_client

# Load backend/.env
load_dotenv(Path(__file__).resolve().parent / ".env")

supabase_url = os.getenv("SUPABASE_URL")
publishable_key = os.getenv("SUPABASE_PUBLISHABLE_KEY")

if not supabase_url or not publishable_key:
    raise RuntimeError(
        "Set SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY in backend/.env"
    )

email = input("Test user's email: ").strip()
password = getpass("Test user's password: ")
image_path = input("Path to a non-sensitive test image: ").strip()

# Sign in to Supabase Auth
supabase = create_client(supabase_url, publishable_key)
session = supabase.auth.sign_in_with_password(
    {"email": email, "password": password}
)
access_token = session.session.access_token

# Send the image to the protected backend endpoint
with open(image_path, "rb") as image_file:
    response = httpx.post(
        "http://127.0.0.1:8000/api/ai/embed",
        headers={"Authorization": f"Bearer {access_token}"},
        files={
            "file": (
                Path(image_path).name,
                image_file,
                "application/octet-stream",
            )
        },
        timeout=90.0,
    )

print("Backend status:", response.status_code)

if response.is_success:
    embedding = response.json()
    print("Embedding received:", isinstance(embedding, list))
    print("Embedding dimensions:", len(embedding) if isinstance(embedding, list) else "unexpected response")
else:
    print("Backend response:", response.text)