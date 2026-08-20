import os
import re
import uuid

import fitz  # PyMuPDF

UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "uploads")
CHUNK_SIZE = 1000  # characters per chunk
CHUNK_OVERLAP = 100


class DocumentProcessingError(Exception):
    pass


def save_upload_file(filename: str, content: bytes) -> str:
    os.makedirs(UPLOAD_DIR, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex}_{os.path.basename(filename)}"
    path = os.path.join(UPLOAD_DIR, safe_name)
    with open(path, "wb") as f:
        f.write(content)
    return path


def clean_text(text: str) -> str:
    text = text.replace("\x00", "")
    text = re.sub(r"[ \t]+", " ", text)
    text = re.sub(r"\n{3,}", "\n\n", text)
    return text.strip()


def extract_text_and_page_count(file_path: str) -> tuple[str, int]:
    try:
        doc = fitz.open(file_path)
    except Exception as exc:
        raise DocumentProcessingError(f"Could not open PDF: {exc}") from exc

    try:
        page_count = doc.page_count
        pages_text = [page.get_text() for page in doc]
    except Exception as exc:
        raise DocumentProcessingError(f"Could not read PDF content: {exc}") from exc
    finally:
        doc.close()

    return "\n\n".join(pages_text), page_count


def chunk_text(text: str, chunk_size: int = CHUNK_SIZE, overlap: int = CHUNK_OVERLAP) -> list[str]:
    chunks = []
    start = 0
    length = len(text)

    while start < length:
        end = min(start + chunk_size, length)
        chunk = text[start:end].strip()
        if chunk:
            chunks.append(chunk)
        if end == length:
            break
        start = end - overlap

    return chunks


def process_pdf(filename: str, content: bytes) -> dict:
    file_path = save_upload_file(filename, content)

    raw_text, page_count = extract_text_and_page_count(file_path)
    cleaned = clean_text(raw_text)

    if not cleaned:
        raise DocumentProcessingError("No extractable text found in PDF (empty or scanned/image-only PDF)")

    chunks = chunk_text(cleaned)

    return {
        "file_path": file_path,
        "page_count": page_count,
        "chunks": chunks,
    }
