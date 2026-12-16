from pathlib import Path
from typing import List
import json
import re
import hashlib

import numpy as np
import faiss
from pypdf import PdfReader

BASE_DIR = Path(__file__).resolve().parent.parent
KNOWLEDGE_DIR = BASE_DIR / "knowledge_base"
UPLOAD_DIR = KNOWLEDGE_DIR / "documents"
STORE_DIR = KNOWLEDGE_DIR / "vector_store"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
STORE_DIR.mkdir(parents=True, exist_ok=True)

INDEX_FILE = STORE_DIR / "knowledge.index"
METADATA_FILE = STORE_DIR / "metadata.json"

MODEL_NAME = "sentence-transformers/all-MiniLM-L6-v2"
_model = None


def get_model():
    """Load the embedding model only when an RAG operation needs it."""
    global _model
    if _model is None:
        from sentence_transformers import SentenceTransformer
        _model = SentenceTransformer(MODEL_NAME, device="cpu")
    return _model


def extract_document(path: Path):
    suffix = path.suffix.lower()
    pages = []

    if suffix == ".pdf":
        reader = PdfReader(str(path))
        for page_number, page in enumerate(reader.pages, start=1):
            text = page.extract_text() or ""
            if text.strip():
                pages.append({
                    "page": page_number,
                    "text": text
                })

    elif suffix in {".txt", ".md"}:
        text = path.read_text(encoding="utf-8", errors="replace")
        if text.strip():
            pages.append({"page": 1, "text": text})

    else:
        raise ValueError("Only PDF, TXT and MD documents are supported.")

    return pages


def chunk_text(text: str, chunk_size: int = 1000, overlap: int = 150):
    text = re.sub(r"\\s+", " ", text).strip()

    if not text:
        return []

    chunks = []
    start = 0

    while start < len(text):
        end = min(start + chunk_size, len(text))

        if end < len(text):
            boundary = text.rfind(" ", start + int(chunk_size * 0.7), end)
            if boundary > start:
                end = boundary

        piece = text[start:end].strip()
        if piece:
            chunks.append(piece)

        if end >= len(text):
            break

        start = max(end - overlap, start + 1)

    return chunks


def load_metadata():
    if not METADATA_FILE.exists():
        return []

    return json.loads(METADATA_FILE.read_text(encoding="utf-8"))


def save_metadata(metadata):
    METADATA_FILE.write_text(
        json.dumps(metadata, indent=2, ensure_ascii=False),
        encoding="utf-8"
    )


def load_index():
    if INDEX_FILE.exists():
        return faiss.read_index(str(INDEX_FILE))
    return None


def ingest_document(path: Path):
    pages = extract_document(path)
    chunks_to_add = []

    for page in pages:
        for chunk_number, chunk in enumerate(
            chunk_text(page["text"]), start=1
        ):
            chunk_id = hashlib.sha256(
                f"{path.name}:{page['page']}:{chunk_number}:{chunk}".encode()
            ).hexdigest()[:20]

            chunks_to_add.append({
                "chunk_id": chunk_id,
                "document": path.name,
                "page": page["page"],
                "chunk_number": chunk_number,
                "text": chunk
            })

    if not chunks_to_add:
        raise ValueError("No readable text found in this document.")

    metadata = load_metadata()

    # Replacing a document with the same name avoids duplicate records.
    metadata = [
        item for item in metadata
        if item.get("document") != path.name
    ]

    # Rebuild index from existing records plus new chunks.
    all_records = metadata + chunks_to_add

    model = get_model()
    vectors = model.encode(
        [item["text"] for item in all_records],
        convert_to_numpy=True,
        normalize_embeddings=True,
        show_progress_bar=False
    ).astype("float32")

    index = faiss.IndexFlatIP(vectors.shape[1])
    index.add(vectors)

    faiss.write_index(index, str(INDEX_FILE))
    save_metadata(all_records)

    return {
        "document": path.name,
        "pages_with_text": len(pages),
        "chunks_added": len(chunks_to_add),
        "total_chunks": len(all_records),
        "embedding_model": MODEL_NAME
    }


def search_knowledge(query: str, top_k: int = 5):
    if not query or not query.strip():
        raise ValueError("Search query cannot be empty.")

    index = load_index()
    metadata = load_metadata()

    if index is None or not metadata:
        return []

    model = get_model()
    vector = model.encode(
        [query],
        convert_to_numpy=True,
        normalize_embeddings=True
    ).astype("float32")

    scores, positions = index.search(
        vector, min(top_k, len(metadata))
    )

    results = []

    for score, position in zip(scores[0], positions[0]):
        if position < 0:
            continue

        item = metadata[int(position)].copy()
        item["similarity"] = round(float(score), 4)
        results.append(item)

    return results


def knowledge_status():
    metadata = load_metadata()
    documents = sorted(set(
        item["document"] for item in metadata
    ))

    return {
        "indexed": bool(metadata),
        "document_count": len(documents),
        "chunk_count": len(metadata),
        "documents": documents,
        "embedding_model": MODEL_NAME
    }
