import sqlite3
import os
import sys
import json
import time
from datetime import datetime
from typing import Dict, Any, Optional

import config

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DB_DIR, exist_ok=True)
DEFAULT_SQLITE_PATH = os.path.join(DB_DIR, "supply_chain.db")

def resolve_db_path() -> str:
    """Resolves the active database file path from config.DATABASE_URL."""
    db_url = config.DATABASE_URL or ""
    if db_url.startswith("sqlite:///"):
        rel_path = db_url.replace("sqlite:///", "")
        if os.path.isabs(rel_path):
            return rel_path
        return os.path.join(BASE_DIR, rel_path)
    return DEFAULT_SQLITE_PATH

DB_PATH = resolve_db_path()

def get_db():
    """
    Returns an active database connection.
    Supports SQLite by default, and can be extended to external SQL engines via DATABASE_URL.
    """
    conn = sqlite3.connect(resolve_db_path(), timeout=30.0)
    conn.row_factory = sqlite3.Row
    return conn

def get_app_setting(key: str, default: Optional[str] = None) -> Optional[str]:
    """Retrieves an application configuration value from the app_settings table."""
    try:
        conn = get_db()
        cursor = conn.cursor()
        cursor.execute("SELECT value FROM app_settings WHERE key = ?", (key,))
        row = cursor.fetchone()
        conn.close()
        return row[0] if row else default
    except Exception:
        return default

def set_app_setting(key: str, value: str):
    """Sets or updates an application configuration value in app_settings."""
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("""
        INSERT INTO app_settings (key, value) VALUES (?, ?)
        ON CONFLICT(key) DO UPDATE SET value = excluded.value
    """, (key, str(value)))
    conn.commit()
    conn.close()

def check_db_health() -> Dict[str, Any]:
    """
    Performs comprehensive database health diagnosis, telemetry metrics,
    latency benchmarking, and table record counts.
    """
    start_time = time.time()
    db_file = resolve_db_path()
    engine_name = "PostgreSQL" if config.is_postgres() else "SQLite"
    
    try:
        conn = get_db()
        cursor = conn.cursor()
        
        # Ping
        cursor.execute("SELECT 1")
        cursor.fetchone()
        latency_ms = round((time.time() - start_time) * 1000, 2)

        # Count tables
        cursor.execute("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'")
        tables = [r[0] for r in cursor.fetchall()]
        
        # Row counts across primary entities
        counts = {}
        for t in ["sales", "inventory", "products", "warehouses", "forecasts", "inventory_recommendations", "replenishment_orders", "model_runs", "users"]:
            if t in tables:
                try:
                    cursor.execute(f"SELECT COUNT(*) FROM {t}")
                    counts[t] = cursor.fetchone()[0]
                except Exception:
                    counts[t] = 0
            else:
                counts[t] = 0

        conn.close()

        # Disk size
        size_bytes = os.path.getsize(db_file) if os.path.exists(db_file) else 0
        size_mb = round(size_bytes / (1024 * 1024), 2)

        return {
            "status": "healthy",
            "connected": True,
            "engine": engine_name,
            "dialect": "sqlite" if not config.is_postgres() else "postgresql",
            "database_target": os.path.basename(db_file) if not config.is_postgres() else config.DATABASE_URL.split("@")[-1],
            "database_path": db_file,
            "latency_ms": latency_ms,
            "size_bytes": size_bytes,
            "size_formatted": f"{size_mb} MB" if size_mb >= 1.0 else f"{round(size_bytes / 1024, 1)} KB",
            "total_tables": len(tables),
            "table_names": tables,
            "record_counts": counts,
            "total_records": sum(counts.values()),
            "last_checked": datetime.now().isoformat()
        }
    except Exception as e:
        return {
            "status": "unhealthy",
            "connected": False,
            "engine": engine_name,
            "error": str(e),
            "latency_ms": round((time.time() - start_time) * 1000, 2),
            "last_checked": datetime.now().isoformat()
        }

def export_database_dump() -> str:
    """Generates an SQL dump string of all database schema and data for backup or migration."""
    conn = get_db()
    dump_lines = []
    for line in conn.iterdump():
        dump_lines.append(line)
    conn.close()
    return "\n".join(dump_lines)

def init_db():
    conn = get_db()
    cursor = conn.cursor()

    # Users
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        name TEXT NOT NULL,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        role TEXT NOT NULL CHECK(role IN ('admin', 'analyst')),
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """)

    # Products
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS products (
        product_id TEXT PRIMARY KEY,
        product_name TEXT NOT NULL,
        category TEXT NOT NULL,
        unit_cost REAL NOT NULL,
        selling_price REAL NOT NULL,
        supplier_id TEXT NOT NULL,
        holding_cost_rate REAL DEFAULT 0.20,
        active INTEGER DEFAULT 1
    )
    """)

    # Warehouses
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS warehouses (
        warehouse_id TEXT PRIMARY KEY,
        warehouse_name TEXT NOT NULL,
        location TEXT NOT NULL,
        echelon_level TEXT NOT NULL,
        capacity INTEGER NOT NULL,
        lead_time INTEGER NOT NULL,
        latitude REAL,
        longitude REAL
    )
    """)

    # Sales
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS sales (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        product_id TEXT NOT NULL,
        warehouse_id TEXT NOT NULL,
        sales_quantity REAL NOT NULL,
        price REAL NOT NULL,
        promotion INTEGER DEFAULT 0,
        holiday INTEGER DEFAULT 0,
        FOREIGN KEY (product_id) REFERENCES products(product_id),
        FOREIGN KEY (warehouse_id) REFERENCES warehouses(warehouse_id)
    )
    """)
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_sales_date ON sales(date)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_sales_prod_wh ON sales(product_id, warehouse_id)")

    # Inventory
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS inventory (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        date TEXT NOT NULL,
        product_id TEXT NOT NULL,
        warehouse_id TEXT NOT NULL,
        inventory_quantity REAL NOT NULL,
        FOREIGN KEY (product_id) REFERENCES products(product_id),
        FOREIGN KEY (warehouse_id) REFERENCES warehouses(warehouse_id)
    )
    """)
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_inv_date ON inventory(date)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_inv_prod_wh ON inventory(product_id, warehouse_id)")

    # Forecasts
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS forecasts (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id TEXT NOT NULL,
        warehouse_id TEXT NOT NULL,
        forecast_date TEXT NOT NULL,
        predicted_demand REAL NOT NULL,
        lower_bound REAL NOT NULL,
        upper_bound REAL NOT NULL,
        model_version TEXT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (product_id) REFERENCES products(product_id),
        FOREIGN KEY (warehouse_id) REFERENCES warehouses(warehouse_id)
    )
    """)
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_forecast_date ON forecasts(forecast_date)")
    cursor.execute("CREATE INDEX IF NOT EXISTS idx_forecast_prod_wh ON forecasts(product_id, warehouse_id)")

    # Inventory Recommendations
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS inventory_recommendations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        product_id TEXT NOT NULL,
        warehouse_id TEXT NOT NULL,
        current_inventory REAL NOT NULL,
        predicted_demand REAL NOT NULL,
        safety_stock REAL NOT NULL,
        reorder_point REAL NOT NULL,
        recommended_order_quantity REAL NOT NULL,
        stockout_risk TEXT NOT NULL,
        excess_inventory REAL DEFAULT 0,
        eoq REAL DEFAULT 0,
        service_level REAL DEFAULT 0.95,
        holding_cost REAL DEFAULT 0,
        ordering_cost REAL DEFAULT 0,
        stockout_cost REAL DEFAULT 0,
        total_cost REAL DEFAULT 0,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE(product_id, warehouse_id),
        FOREIGN KEY (product_id) REFERENCES products(product_id),
        FOREIGN KEY (warehouse_id) REFERENCES warehouses(warehouse_id)
    )
    """)

    # Model Runs
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS model_runs (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        model_name TEXT NOT NULL,
        model_version TEXT NOT NULL,
        training_date TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        training_rows INTEGER NOT NULL,
        mae REAL NOT NULL,
        rmse REAL NOT NULL,
        mape REAL NOT NULL,
        r2 REAL NOT NULL,
        parameters TEXT,
        features_importance TEXT,
        split_info TEXT,
        status TEXT NOT NULL
    )
    """)

    # Supply Chain Network
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS supply_chain_network (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        source_node TEXT NOT NULL,
        destination_node TEXT NOT NULL,
        echelon_level TEXT NOT NULL,
        lead_time INTEGER NOT NULL,
        transportation_cost REAL NOT NULL,
        capacity INTEGER NOT NULL
    )
    """)

    # Replenishment Orders
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS replenishment_orders (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        order_number TEXT UNIQUE NOT NULL,
        product_id TEXT NOT NULL,
        source_node TEXT NOT NULL,
        destination_node TEXT NOT NULL,
        order_quantity REAL NOT NULL,
        status TEXT NOT NULL DEFAULT 'Recommended',
        order_date TEXT NOT NULL,
        expected_delivery_date TEXT,
        cascade_trace TEXT
    )
    """)

    # App Settings
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS app_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL
    )
    """)

    # Insert default admin and analyst users if not exist
    cursor.execute("SELECT COUNT(*) FROM users")
    if cursor.fetchone()[0] == 0:
        import hashlib
        admin_hash = hashlib.sha256("admin123".encode()).hexdigest()
        analyst_hash = hashlib.sha256("analyst123".encode()).hexdigest()
        cursor.execute("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
                       ("Admin User", "admin@supplychain.ai", admin_hash, "admin"))
        cursor.execute("INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
                       ("Supply Chain Analyst", "analyst@supplychain.ai", analyst_hash, "analyst"))

    # Insert default settings
    default_settings = {
        "service_level": "0.95",
        "ordering_cost": "50.0",
        "holding_cost_annual_rate": "0.20",
        "stockout_cost_multiplier": "1.5",
        "n_estimators": "300",
        "max_depth": "6",
        "learning_rate": "0.05",
        "subsample": "0.8",
        "colsample_bytree": "0.8"
    }
    for k, v in default_settings.items():
        cursor.execute("INSERT OR IGNORE INTO app_settings (key, value) VALUES (?, ?)", (k, v))

    conn.commit()
    conn.close()

if __name__ == "__main__":
    init_db()
    health = check_db_health()
    print("Database Initialized:")
    print(json.dumps(health, indent=2))
