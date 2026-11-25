from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple, Union

try:
    import cv2
except ImportError:
    cv2 = None

try:
    import numpy as np
except ImportError:
    np = None

try:
    from insightface.app import FaceAnalysis
except ImportError:
    FaceAnalysis = None


def load_model(name: str = "buffalo_l", providers: Optional[List[str]] = None, det_size: Tuple[int, int] = (640, 640)):
    """Load the pretrained face-analysis model on CPU (or GPU if configured)."""
    if FaceAnalysis is None:
        raise RuntimeError(
            "InsightFace is not installed. Please install dependencies from requirements.txt."
        )
    if providers is None:
        providers = ["CPUExecutionProvider"]

    app = FaceAnalysis(
        name=name,
        providers=providers,
    )
    app.prepare(ctx_id=-1, det_size=det_size)
    return app


def extract_embedding(image_path, app):
    """Return a normalized embedding for exactly one detected face, else None."""
    if cv2 is None or np is None:
        raise RuntimeError("OpenCV and NumPy are required for image processing.")
    image = cv2.imread(str(image_path))
    if image is None:
        return None

    faces = app.get(image)
    if len(faces) != 1:
        return None

    return faces[0].normed_embedding.astype(np.float32)


def extract_embedding_from_array(image_array, app) -> Tuple[Optional[Any], Optional[str]]:
    """
    Return a normalized embedding for exactly one detected face in an in-memory BGR image.

    Returns:
        tuple: (embedding, error_message)
        - If exactly one face is detected, returns (normed_embedding, None).
        - If 0, multiple faces, or invalid data, returns (None, error_description).
    """
    if image_array is None or getattr(image_array, "size", 0) == 0:
        return None, "Image data could not be decoded or is empty."

    faces = app.get(image_array)
    if len(faces) == 0:
        return None, "No face detected in the uploaded image. Exactly one face is required."
    if len(faces) > 1:
        return None, f"Multiple faces detected ({len(faces)}). Exactly one face is required."

    return faces[0].normed_embedding.astype(np.float32), None


def build_gallery_from_folders(gallery_root, app):
    """
    For a folder-per-person layout:
        gallery_root/person_folder/image.jpg
    """
    gallery_root = Path(gallery_root)
    valid_extensions = {".jpg", ".jpeg", ".png", ".webp"}
    gallery = {}
    skipped = []

    for person_dir in sorted(p for p in gallery_root.iterdir() if p.is_dir()):
        embeddings = []

        for image_path in sorted(person_dir.rglob("*")):
            if image_path.suffix.lower() not in valid_extensions:
                continue

            embedding = extract_embedding(image_path, app)
            if embedding is None:
                skipped.append(str(image_path))
            else:
                embeddings.append(embedding)

        if embeddings:
            gallery[person_dir.name] = embeddings

    return gallery, skipped


def build_gallery_from_images(image_root, app):
    """
    For a shared folder with one image per candidate.
    Each image filename stem becomes the candidate ID.
    """
    image_root = Path(image_root)
    valid_extensions = {".jpg", ".jpeg", ".png", ".webp"}
    gallery = {}
    skipped = []

    for image_path in sorted(image_root.rglob("*")):
        if not image_path.is_file() or image_path.suffix.lower() not in valid_extensions:
            continue

        embedding = extract_embedding(image_path, app)
        if embedding is None:
            skipped.append(str(image_path))
        else:
            gallery[image_path.stem] = [embedding]

    return gallery, skipped


def rank_candidates(query_image_path, gallery, app, top_k=5):
    """
    Rank candidate folders by their highest cosine similarity to the query.
    Results are candidate rankings for human review, not confirmed identities.
    """
    query_embedding = extract_embedding(query_image_path, app)
    if query_embedding is None:
        raise ValueError("Query image must contain exactly one detectable face.")

    results = []

    for candidate_folder, embeddings in gallery.items():
        if not embeddings:
            continue

        gallery_matrix = np.stack(embeddings)
        best_score = float(np.max(gallery_matrix @ query_embedding))

        results.append({
            "candidate_folder": candidate_folder,
            "similarity_score": best_score,
        })

    results.sort(key=lambda item: item["similarity_score"], reverse=True)
    return results[:top_k]


def rank_embeddings(
    query_embedding: Union[List[float], Any],
    candidates: Dict[str, Any],
    top_k: Optional[int] = 5,
) -> List[Dict[str, Any]]:
    """
    Rank candidate IDs by cosine similarity against a query embedding vector.

    Args:
        query_embedding: 1D array or list of floats representing the query embedding.
        candidates: dict mapping candidate_id to:
                    - a single embedding (list/array of floats), OR
                    - a list of embeddings (multiple vectors for the candidate).
        top_k: Optional integer limit for top results (returns all if None or <= 0).

    Returns:
        List of dicts: [{"candidate_id": str, "similarity_score": float}, ...] sorted by similarity_score desc.
    """
    if np is not None:
        query_vec = np.asarray(query_embedding, dtype=np.float32)
        q_norm = np.linalg.norm(query_vec)
        if q_norm > 0:
            query_vec = query_vec / q_norm

        results = []

        for candidate_id, emb_data in candidates.items():
            if emb_data is None:
                continue

            arr = np.asarray(emb_data, dtype=np.float32)
            if arr.ndim == 1:
                embeddings_list = [arr]
            elif arr.ndim == 2:
                embeddings_list = [arr[i] for i in range(arr.shape[0])]
            else:
                continue

            if not embeddings_list:
                continue

            normed_list = []
            for e in embeddings_list:
                e_norm = np.linalg.norm(e)
                if e_norm > 0:
                    normed_list.append(e / e_norm)
                else:
                    normed_list.append(e)

            gallery_matrix = np.stack(normed_list)
            best_score = float(np.max(gallery_matrix @ query_vec))

            results.append({
                "candidate_id": str(candidate_id),
                "similarity_score": round(best_score, 6),
            })
    else:
        # Fallback pure-python implementation when numpy is not available
        import math

        def _dot(v1, v2):
            return sum(x * y for x, y in zip(v1, v2))

        def _norm(v):
            return math.sqrt(sum(x * x for x in v))

        q_norm = _norm(query_embedding)
        if q_norm == 0:
            return []
        q_unit = [x / q_norm for x in query_embedding]

        results = []
        for candidate_id, emb_data in candidates.items():
            if not emb_data:
                continue
            # Handle single embedding or list of embeddings
            if isinstance(emb_data[0], (int, float)):
                embeddings_list = [emb_data]
            else:
                embeddings_list = emb_data

            scores = []
            for e in embeddings_list:
                en = _norm(e)
                if en > 0:
                    e_unit = [x / en for x in e]
                    scores.append(_dot(q_unit, e_unit))
            if scores:
                results.append({
                    "candidate_id": str(candidate_id),
                    "similarity_score": round(max(scores), 6),
                })

    results.sort(key=lambda item: item["similarity_score"], reverse=True)
    if top_k is not None and top_k > 0:
        results = results[:top_k]
    return results
