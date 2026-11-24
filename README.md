# Missing Person Identification System

A working prototype designed to facilitate missing person reporting, search, and automated facial recognition matching.

## Architecture Overview

The system is organized into modular services to ensure clean separation of concerns:

```
major_project/
├── frontend/        # User interface built with React, Vite, and TypeScript
├── backend/         # Core API server built with Python and FastAPI
├── ai-service/      # Standalone service for AI face recognition and embedding matching
├── docs/            # System architecture, API documentation, and specifications
├── .gitignore       # Root Git ignore rules across frontend, backend, and AI service
└── README.md        # Project foundation and documentation index
```

### Directory Purposes

- **`frontend/`**: Single-Page Application (SPA) powered by React 19, TypeScript, and Vite. Handles user workflows including report submissions, case tracking, search, and administrative views.
- **`backend/`**: FastAPI REST API providing endpoints for case management, data validation, database persistence (Supabase / PostgreSQL), authentication, and coordination with the AI service.
- **`ai-service/`**: Dedicated Python service for computer vision and deep learning tasks (face detection, alignment, embedding extraction, and similarity matching). Kept independent from the backend for scalability and modularity.
- **`docs/`**: Centralized documentation including architecture diagrams, API specs, database schemas, and developer guides.

## Technology Stack

| Layer | Technology | Status |
|---|---|---|
| **Frontend** | React 19 + TypeScript + Vite | Initialized & verified |
| **Backend** | Python 3.12 + FastAPI + Uvicorn | Initialized (foundation structure) |
| **Database** | PostgreSQL (Supabase) | Planned for future phase |
| **AI Service** | Python Deep Learning / Computer Vision | Planned for future phase |

## Quick Start

### 1. Frontend Development

```bash
cd frontend
npm install
npm run dev
```
The frontend will start at `http://localhost:5173`.

### 2. Backend API (Preview)

```bash
cd backend
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```
API documentation will be available at `http://localhost:8000/docs`.

### 3. AI Service

AI dependencies and model pipelines will be integrated in subsequent project phases.
