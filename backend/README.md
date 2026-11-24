# Backend Service - Missing Person Identification System

FastAPI-based backend service.

## Structure

```
backend/
├── .venv/               # Isolated Python virtual environment
├── app/
│   ├── __init__.py
│   ├── main.py          # FastAPI application entry point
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
   ```cmd
   uvicorn app.main:app --reload --port 8000
   ```

---

## Available Endpoints (Foundation Phase)

- `GET /` — Health and welcome message confirming backend is running.
- `GET /health` — Service health status (`{"status": "ok", "service": "backend"}`).
- Interactive API Docs (Swagger UI): `http://localhost:8000/docs`
- Alternative API Docs (ReDoc): `http://localhost:8000/redoc`
