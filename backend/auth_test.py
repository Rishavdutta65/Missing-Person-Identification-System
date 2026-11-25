import os
from getpass import getpass

import httpx
from dotenv import load_dotenv
from supabase import create_client

load_dotenv(".env")

url = os.environ["SUPABASE_URL"]
key = os.environ["SUPABASE_PUBLISHABLE_KEY"]

email = input("Test user email: ")
password = getpass("Test user password (hidden): ")

client = create_client(url, key)

try:
    response = client.auth.sign_in_with_password({
        "email": email,
        "password": password,
    })

    session = response.session

    if not session:
        print("Sign-in failed: no session returned.")
        raise SystemExit(1)

    result = httpx.get(
        "http://127.0.0.1:8000/api/auth/me",
        headers={"Authorization": f"Bearer {session.access_token}"},
        timeout=15,
    )

    print("Backend status:", result.status_code)
    print("Backend response:", result.text)

finally:
    client.auth.sign_out()