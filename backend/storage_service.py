import os
import json
import uuid
from datetime import datetime
from typing import Dict, Any, List, Optional, Tuple
from database import get_db

STORAGE_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "storage", "uploads")
os.makedirs(STORAGE_DIR, exist_ok=True)

def init_storage_table():
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS uploaded_files (
        file_id TEXT PRIMARY KEY,
        filename TEXT NOT NULL,
        file_size INTEGER NOT NULL,
        file_type TEXT NOT NULL,
        upload_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        row_count INTEGER DEFAULT 0,
        storage_provider TEXT DEFAULT 'Local Disk / Cloud Mirror',
        local_path TEXT NOT NULL,
        mapping_summary TEXT
    )
    """)
    conn.commit()
    conn.close()

init_storage_table()

def save_uploaded_file(file_bytes: bytes, original_filename: str, row_count: int = 0, mapping_summary: Optional[Dict] = None) -> Dict[str, Any]:
    """
    Saves uploaded file into persistent storage repository and records metadata.
    """
    init_storage_table()
    file_id = str(uuid.uuid4())[:8]
    ext = os.path.splitext(original_filename)[1].lower()
    timestamp_prefix = datetime.now().strftime("%Y%m%d_%H%M%S")
    safe_name = f"{timestamp_prefix}_{file_id}{ext}"
    local_path = os.path.join(STORAGE_DIR, safe_name)

    with open(local_path, "wb") as f:
        f.write(file_bytes)

    file_size = len(file_bytes)
    mapping_str = json.dumps(mapping_summary) if mapping_summary else "{}"

    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
    INSERT INTO uploaded_files (file_id, filename, file_size, file_type, row_count, storage_provider, local_path, mapping_summary)
    VALUES (?, ?, ?, ?, ?, 'Persistent Cloud / Local Store', ?, ?)
    """, (file_id, original_filename, file_size, ext.replace(".", "").upper(), row_count, local_path, mapping_str))
    conn.commit()
    conn.close()

    return {
        "file_id": file_id,
        "filename": original_filename,
        "size_bytes": file_size,
        "upload_date": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
        "download_url": f"/api/storage/download/{file_id}"
    }

def list_uploaded_files() -> List[Dict[str, Any]]:
    init_storage_table()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
    SELECT file_id, filename, file_size, file_type, upload_date, row_count, storage_provider, mapping_summary
    FROM uploaded_files
    ORDER BY upload_date DESC
    """)
    rows = cursor.fetchall()
    conn.close()

    results = []
    for r in rows:
        mapping = {}
        try:
            mapping = json.loads(r[7]) if r[7] else {}
        except Exception:
            mapping = {}

        results.append({
            "file_id": r[0],
            "filename": r[1],
            "size_bytes": r[2],
            "formatted_size": f"{round(r[2] / 1024, 1)} KB" if r[2] < 1024*1024 else f"{round(r[2] / (1024*1024), 2)} MB",
            "file_type": r[3],
            "upload_date": str(r[4])[:19],
            "row_count": r[5],
            "provider": r[6],
            "download_url": f"/api/storage/download/{r[0]}",
            "mapping_summary": mapping
        })
    return results

def get_file_path(file_id: str) -> Optional[Tuple[str, str]]:
    init_storage_table()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT local_path, filename FROM uploaded_files WHERE file_id = ?", (file_id,))
    row = cursor.fetchone()
    conn.close()
    if row and os.path.exists(row[0]):
        return row[0], row[1]
    return None

def delete_uploaded_file(file_id: str) -> bool:
    init_storage_table()
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT local_path FROM uploaded_files WHERE file_id = ?", (file_id,))
    row = cursor.fetchone()
    if row:
        if os.path.exists(row[0]):
            try:
                os.remove(row[0])
            except Exception:
                pass
        cursor.execute("DELETE FROM uploaded_files WHERE file_id = ?", (file_id,))
        conn.commit()
        conn.close()
        return True
    conn.close()
    return False
