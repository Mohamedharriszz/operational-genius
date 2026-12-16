from pathlib import Path
from collections import Counter
import json
import re
import hashlib
import math

from pypdf import PdfReader

BASE_DIR = Path(__file__).resolve().parent.parent
KNOWLEDGE_DIR = BASE_DIR / "knowledge_base"
UPLOAD_DIR = KNOWLEDGE_DIR / "documents"
STORE_DIR = KNOWLEDGE_DIR / "vector_store"

UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
STORE_DIR.mkdir(parents=True, exist_ok=True)

METADATA_FILE = STORE_DIR / "metadata.json"
TOKEN_PATTERN = re.compile(r"[a-z0-9]+")


def extract_document(path: Path):
    suffix = path.suffix.lower()
    pages = []

    if suffix == ".pdf":
        reader = PdfReader(str(path))
        for page_number, page in enumerate(reader.pages, start=1):
            text = page.extract_text() or ""
            if text.strip():
                pages.append({"page": page_number, "text": text})

    elif suffix in {".txt", ".md"}:
        text = path.read_text(encoding="utf-8", errors="replace")
        if text.strip():
            pages.append({"page": 1, "text": text})

    else:
        raise ValueError("Only PDF, TXT and MD documents are supported.")

    return pages


def chunk_text(text: str, chunk_size: int = 1000, overlap: int = 150):
    text = re.sub(r"\s+", " ", text).strip()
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


def tokenize(text: str):
    return TOKEN_PATTERN.findall(text.lower())


def ingest_document(path: Path):
    pages = extract_document(path)
    chunks_to_add = []

    for page in pages:
        for chunk_number, chunk in enumerate(chunk_text(page["text"]), start=1):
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

    metadata = [
        item for item in load_metadata()
        if item.get("document") != path.name
    ]
    all_records = metadata + chunks_to_add
    save_metadata(all_records)

    return {
        "document": path.name,
        "pages_with_text": len(pages),
        "chunks_added": len(chunks_to_add),
        "total_chunks": len(all_records),
        "retrieval_engine": "BM25 lexical retrieval"
    }


def search_knowledge(query: str, top_k: int = 5):
    query_terms = tokenize(query)
    if not query_terms:
        raise ValueError("Search query must contain searchable words.")

    metadata = load_metadata()
    if not metadata:
        return []

    documents = []
    document_frequency = Counter()
    total_length = 0

    for item in metadata:
        terms = tokenize(item.get("text", ""))
        counts = Counter(terms)
        documents.append((item, counts, len(terms)))
        total_length += len(terms)
        document_frequency.update(counts.keys())

    document_count = len(documents)
    average_length = total_length / max(document_count, 1)
    query_counts = Counter(query_terms)
    k1 = 1.5
    b = 0.75
    ranked = []

    for item, term_counts, doc_length in documents:
        score = 0.0
        for term, query_frequency in query_counts.items():
            frequency = term_counts.get(term, 0)
            if not frequency:
                continue

            df = document_frequency[term]
            inverse_frequency = math.log(
                1.0 + (document_count - df + 0.5) / (df + 0.5)
            )
            denominator = frequency + k1 * (
                1.0 - b + b * doc_length / max(average_length, 1.0)
            )
            score += inverse_frequency * (
                frequency * (k1 + 1.0) / denominator
            ) * query_frequency

        if score > 0:
            result = item.copy()
            # Preserve the existing response field while keeping the score
            # bounded between zero and one for easy display.
            result["similarity"] = round(score / (score + 1.0), 4)
            result["retrieval_score"] = round(score, 4)
            ranked.append(result)

    ranked.sort(key=lambda result: result["retrieval_score"], reverse=True)
    return ranked[:max(1, min(top_k, 10))]


def knowledge_status():
    metadata = load_metadata()
    documents = sorted(set(
        item["document"] for item in metadata if item.get("document")
    ))

    return {
        "indexed": bool(metadata),
        "document_count": len(documents),
        "chunk_count": len(metadata),
        "documents": documents,
        "retrieval_engine": "BM25 lexical retrieval",
        "embedding_model": None
    }
