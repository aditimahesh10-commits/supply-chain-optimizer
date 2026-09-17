import os
import json
import time
from typing import Dict, Any, List, Optional
from pathlib import Path
import config

try:
    import firebase_admin
    from firebase_admin import credentials, firestore
    FIREBASE_AVAILABLE = True
except ImportError:
    FIREBASE_AVAILABLE = False

BASE_DIR = Path(__file__).resolve().parent.parent
DEFAULT_KEY_NAMES = [
    "serviceAccountKey.json",
    "firebase-credentials.json",
    "firebase-service-account.json",
    "data/serviceAccountKey.json"
]

def find_service_account_file() -> Optional[str]:
    """Finds any valid serviceAccountKey.json in project root or data directory."""
    # Check env var or config first
    custom_path = os.getenv("FIREBASE_SERVICE_ACCOUNT_PATH", "").strip()
    if custom_path:
        p = Path(custom_path)
        if p.exists():
            return str(p)
        p_rel = BASE_DIR / custom_path
        if p_rel.exists():
            return str(p_rel)

    # Check database app_settings
    try:
        from database import get_app_setting
        db_path = get_app_setting("firebase_service_account_path")
        if db_path and Path(db_path).exists():
            return db_path
    except Exception:
        pass

    # Search default locations
    for name in DEFAULT_KEY_NAMES:
        candidate = BASE_DIR / name
        if candidate.exists():
            return str(candidate)

    return None

def resolve_project_id() -> Optional[str]:
    """Resolves Firebase Project ID from env, service account file, or database."""
    pid = os.getenv("FIREBASE_PROJECT_ID", "").strip()
    if pid:
        return pid

    try:
        from database import get_app_setting
        db_pid = get_app_setting("firebase_project_id")
        if db_pid and db_pid.strip():
            return db_pid.strip()
    except Exception:
        pass

    # Attempt to read project_id from service account file
    key_path = find_service_account_file()
    if key_path:
        try:
            with open(key_path, "r", encoding="utf-8") as f:
                data = json.load(f)
                if "project_id" in data:
                    return data["project_id"]
        except Exception:
            pass

    return None

def initialize_firebase():
    """Initializes Firebase Admin SDK app if not already initialized."""
    if not FIREBASE_AVAILABLE:
        return None

    if firebase_admin._apps:
        return firebase_admin.get_app()

    key_path = find_service_account_file()
    project_id = resolve_project_id()

    try:
        if key_path and os.path.exists(key_path):
            cred = credentials.Certificate(key_path)
            return firebase_admin.initialize_app(cred, {"projectId": project_id} if project_id else None)
        elif project_id:
            # Attempt initialize with default credentials or project ID
            return firebase_admin.initialize_app(options={"projectId": project_id})
        else:
            return None
    except Exception as e:
        print(f"Failed to initialize Firebase Admin app: {e}")
        return None

def get_firestore_client():
    """Returns an active Cloud Firestore client instance, or None."""
    if not FIREBASE_AVAILABLE:
        return None
    app = initialize_firebase()
    if not app:
        return None
    try:
        return firestore.client()
    except Exception as e:
        print(f"Error creating Firestore client: {e}")
        return None

def test_firestore_connection() -> Dict[str, Any]:
    """Tests connectivity to Cloud Firestore database."""
    if not FIREBASE_AVAILABLE:
        return {
            "success": False,
            "status": "missing_sdk",
            "message": "firebase-admin Python package is not installed."
        }

    key_path = find_service_account_file()
    project_id = resolve_project_id()

    if not key_path and not project_id:
        return {
            "success": False,
            "status": "not_configured",
            "message": "No Firebase credentials or Project ID found. Add serviceAccountKey.json or set FIREBASE_PROJECT_ID."
        }

    start_time = time.time()
    try:
        client = get_firestore_client()
        if not client:
            return {
                "success": False,
                "status": "auth_error",
                "message": "Could not initialize Firestore client. Verify serviceAccountKey.json permissions."
            }

        # Ping test document
        doc_ref = client.collection("_system_telemetry").document("ping_test")
        doc_ref.set({
            "timestamp": firestore.SERVER_TIMESTAMP,
            "platform": "Multi-Echelon AI Supply Chain Optimizer",
            "status": "operational"
        })
        snap = doc_ref.get()
        latency_ms = int((time.time() - start_time) * 1000)

        return {
            "success": True,
            "status": "connected",
            "project_id": project_id or "default",
            "service_account": os.path.basename(key_path) if key_path else "Application Default Credentials",
            "latency_ms": latency_ms,
            "message": f"Successfully read and wrote to Cloud Firestore in {latency_ms}ms."
        }
    except Exception as e:
        return {
            "success": False,
            "status": "error",
            "message": f"Firestore connection failed: {str(e)}"
        }

def get_firestore_status() -> Dict[str, Any]:
    """Returns the current state and metrics of Cloud Firestore integration."""
    key_path = find_service_account_file()
    project_id = resolve_project_id()
    configured = bool(key_path or project_id)

    status_data = {
        "sdk_available": FIREBASE_AVAILABLE,
        "configured": configured,
        "project_id": project_id,
        "service_account_file": os.path.basename(key_path) if key_path else None,
        "service_account_path": key_path,
        "active_collections": ["products", "warehouses", "sales", "inventory", "forecasts", "replenishment_orders", "inventory_recommendations"],
        "connection": "unknown"
    }

    if configured and FIREBASE_AVAILABLE:
        try:
            client = get_firestore_client()
            if client:
                status_data["connection"] = "ready"
            else:
                status_data["connection"] = "pending_credentials"
        except Exception:
            status_data["connection"] = "error"
    else:
        status_data["connection"] = "not_configured"

    return status_data

def sync_database_to_firestore(max_records_per_table: int = 1000) -> Dict[str, Any]:
    """
    Synchronizes records from local SQLite operational database into Cloud Firestore collections.
    Collections: products, warehouses, sales, inventory, forecasts, replenishment_orders, inventory_recommendations.
    """
    client = get_firestore_client()
    if not client:
        return {
            "success": False,
            "message": "Cloud Firestore client not initialized. Ensure valid serviceAccountKey.json is provided."
        }

    from database import get_db
    conn = get_db()
    cursor = conn.cursor()

    synced_summary = {}
    total_docs = 0

    tables_to_sync = [
        ("products", "product_id"),
        ("warehouses", "warehouse_id"),
        ("inventory_recommendations", "id"),
        ("replenishment_orders", "order_number"),
        ("sales", "id"),
        ("inventory", "id"),
        ("forecasts", "id")
    ]

    for table, id_col in tables_to_sync:
        try:
            cursor.execute(f"SELECT * FROM {table} LIMIT ?", (max_records_per_table,))
            rows = [dict(r) for r in cursor.fetchall()]
            if not rows:
                synced_summary[table] = 0
                continue

            batch = client.batch()
            col_ref = client.collection(table)
            count = 0

            for r in rows:
                doc_id = str(r.get(id_col) or f"{table}_{count}")
                doc_ref = col_ref.document(doc_id)
                # Convert timestamps/dates to string if necessary
                clean_record = {k: v for k, v in r.items()}
                batch.set(doc_ref, clean_record)
                count += 1
                # Commit in batches of 400 (Firestore max 500 per batch)
                if count % 400 == 0:
                    batch.commit()
                    batch = client.batch()

            batch.commit()
            synced_summary[table] = count
            total_docs += count
        except Exception as err:
            synced_summary[table] = f"Error: {str(err)}"

    conn.close()

    return {
        "success": True,
        "total_documents_synced": total_docs,
        "collections": synced_summary,
        "synced_at": time.strftime("%Y-%m-%d %H:%M:%S")
    }
