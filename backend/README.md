# Backend Service - Missing Person Identification System

FastAPI-based backend service.

## Structure

```
backend/
├── .venv/               # Isolated Python virtual environment
├── app/
│   ├── __init__.py
│   ├── main.py          # FastAPI application entry point & AI proxy endpoints
│   ├── api/             # API routes and endpoints (for future phases)
│   ├── core/            # Configuration and security settings (for future phases)
│   ├── models/          # Database models (for future phases)
│   ├── schemas/         # Pydantic request/response schemas (for future phases)
│   └── services/        # Business logic (for future phases)
├── tests/               # Unit and integration tests
├── .env.example         # Template for environment variables
├── README.md            # Backend documentation and setup guide
└── requirements.txt     # Python backend dependencies
```

## Setup & Running Instructions

### Prerequisites
- Python 3.12 installed on your system.

---

### Configuration (`AI_SERVICE_URL`)

The backend connects to the independent AI service via HTTP. Configure the AI service URL using the `AI_SERVICE_URL` environment variable:

- **Local AI Service (default)**: `http://127.0.0.1:8001`
- **Remote / Colab Tunnel (e.g. ngrok / cloudflared / custom host)**: Set `AI_SERVICE_URL` to your remote endpoint without hardcoding it in the codebase.

You can set it inline when starting the server or via your environment:
```bash
export AI_SERVICE_URL="http://127.0.0.1:8001"
```

---

### On Linux / macOS

1. **Navigate to the backend directory**:
   ```bash
   cd backend
   ```

2. **Create the virtual environment**:
   ```bash
   python3 -m venv .venv
   ```
   > *Note for Debian/Ubuntu/Linux Mint:* If `ensurepip` is not installed, install the system package:
   > ```bash
   > sudo apt install python3.12-venv
   > ```
   > Alternatively, bootstrap `pip` directly inside `.venv` without global changes:
   > ```bash
   > python3 -m venv --without-pip .venv
   > curl -sSL https://bootstrap.pypa.io/get-pip.py -o /tmp/get-pip.py
   > .venv/bin/python3 /tmp/get-pip.py
   > rm /tmp/get-pip.py
   > ```

3. **Activate the virtual environment**:
   ```bash
   source .venv/bin/activate
   ```

4. **Install dependencies**:
   ```bash
   pip install -r requirements.txt
   ```

5. **Start the development server**:
   ```bash
   uvicorn app.main:app --reload --port 8000
   ```
   Or with a custom AI service URL:
   ```bash
   AI_SERVICE_URL="http://127.0.0.1:8001" uvicorn app.main:app --reload --port 8000
   ```

---

### On Windows

1. **Navigate to the backend directory**:
   ```cmd
   cd backend
   ```

2. **Create the virtual environment**:
   ```cmd
   python -m venv .venv
   ```

3. **Activate the virtual environment**:
   - In **PowerShell**:
     ```powershell
     .\.venv\Scripts\Activate.ps1
     ```
     *(If script execution is restricted, run: `Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser`)*
   - In **Command Prompt (cmd.exe)**:
     ```cmd
     .\.venv\Scripts\activate.bat
     ```

4. **Install dependencies**:
   ```cmd
   pip install -r requirements.txt
   ```

5. **Start the development server**:
   - In **PowerShell**:
     ```powershell
     $env:AI_SERVICE_URL="http://127.0.0.1:8001"; uvicorn app.main:app --reload --port 8000
     ```
   - In **Command Prompt (cmd.exe)**:
     ```cmd
     set AI_SERVICE_URL=http://127.0.0.1:8001
     uvicorn app.main:app --reload --port 8000
     ```

---

## Available Endpoints

- `GET /` — Health and welcome message confirming backend is running.
- `GET /health` — Service health status (`{"status": "ok", "service": "backend"}`).
- `POST /api/ai/embed` — Proxies multipart image upload (`field: file`) to AI Service `/embed`. Returns 512-D float embedding vector.
- `POST /api/ai/rank` — Proxies JSON payload (`query_embedding`, `candidates`, `top_k`) to AI Service `/rank`. Returns ranked candidates and similarity scores.
- Interactive API Docs (Swagger UI): `http://localhost:8000/docs`
- Alternative API Docs (ReDoc): `http://localhost:8000/redoc`
