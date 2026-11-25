# AI Service - Missing Person Identification System (MPID)

FastAPI-based service dedicated to face detection, biometric embedding extraction, and candidate similarity ranking using the InsightFace deep learning framework.

---

## Service Endpoints

### 1. `GET /health`
Returns the operational health of the AI service and whether the InsightFace model is resident in memory.

**Response:**
```json
{
  "status": "healthy",
  "service": "ai-service",
  "model_loaded": true,
  "model_name": "buffalo_l",
  "detail": "Model ready for face embedding"
}
```

---

### 2. `POST /embed`
Accepts a single uploaded image file via `multipart/form-data`, decodes it in memory, extracts a normalized 512-D face embedding using InsightFace (`buffalo_l`), and returns the embedding as a JSON list.

- **Content-Type**: `multipart/form-data`
- **Body parameter**: `file` (binary image)
- **Success Response (HTTP 200)**: `[0.0124, -0.0512, 0.0891, ...]` (512 floats)
- **Error Responses (HTTP 400)**:
  - If image file is unreadable or empty.
  - If 0 faces are detected: `"No face detected in the uploaded image. Exactly one face is required."`
  - If >1 faces are detected: `"Multiple faces detected (X). Exactly one face is required."`
- **Error Response (HTTP 503)**:
  - If called when the vision model is not loaded in the runtime environment.

**Example `curl`**:
```bash
curl -X POST "http://localhost:8001/embed" \
  -F "file=@/path/to/face_photo.jpg"
```

---

### 3. `POST /rank`
Ranks candidate cases/profiles by computing the cosine similarity between a probe query embedding and candidate embedding vectors.

- **Content-Type**: `application/json`
- **Request Body**:
```json
{
  "query_embedding": [0.0124, -0.0512, 0.0891],
  "candidates": {
    "case_001": [0.0130, -0.0505, 0.0880],
    "case_002": [
      [0.0110, -0.0490, 0.0870],
      [0.0125, -0.0510, 0.0895]
    ],
    "case_003": [-0.0520, 0.0810, -0.0210]
  },
  "top_k": 5
}
```
*Note: `candidates` also accepts a list of items `[{"candidate_id": "...", "embedding": [...]}]`.*

- **Response (HTTP 200)**:
```json
[
  {
    "candidate_id": "case_002",
    "similarity_score": 0.998412
  },
  {
    "candidate_id": "case_001",
    "similarity_score": 0.996154
  },
  {
    "candidate_id": "case_003",
    "similarity_score": 0.124501
  }
]
```

**Example `curl`**:
```bash
curl -X POST "http://localhost:8001/rank" \
  -H "Content-Type: application/json" \
  -d '{
    "query_embedding": [0.1, 0.2, 0.3],
    "candidates": {
      "person_A": [0.11, 0.19, 0.31],
      "person_B": [-0.1, -0.2, -0.3]
    },
    "top_k": 2
  }'
```

---

## Running the Service

### Option A: Running in Google Colab (Recommended for InsightFace GPU/CPU)

Because InsightFace models (`buffalo_l`) require deep learning runtimes (`onnxruntime`, `insightface`) and automatic weight downloads, running in Google Colab provides instant GPU acceleration and eliminates local compilation dependencies:

1. In a Colab notebook cell:
   ```bash
   !git clone <YOUR_REPO_URL>
   %cd major_project/ai-service
   !pip install -r requirements.txt
   !pip install pyngrok
   ```

2. Start the service with a public tunnel (e.g., ngrok or Cloudflare tunnel):
   ```python
   from pyngrok import ngrok
   import uvicorn
   import nest_asyncio

   nest_asyncio.apply()
   public_url = ngrok.connect(8001)
   print("AI Service Public URL:", public_url)

   uvicorn.run("app.main:app", host="0.0.0.0", port=8001)
   ```

3. Provide the resulting URL (e.g. `https://xxxx.ngrok-free.app`) to the FastAPI backend as `AI_SERVICE_URL`.

---

### Option B: Running Locally on Linux (Testing & API Mode)

1. Navigate to `ai-service`:
   ```bash
   cd ai-service
   ```

2. If using Python virtual environment:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install fastapi "uvicorn[standard]" pydantic python-multipart
   # Optional: install opencv-python-headless, insightface, onnxruntime if local weights are desired
   ```

3. Start the server:
   ```bash
   uvicorn app.main:app --host 0.0.0.0 --port 8001 --reload
   ```

4. Verify health:
   ```bash
   curl http://localhost:8001/health
   ```
   Interactive API docs are available at `http://localhost:8001/docs`.
