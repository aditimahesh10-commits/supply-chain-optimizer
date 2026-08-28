import sqlite3
import os
import json
from datetime import datetime

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DB_DIR = os.path.join(BASE_DIR, "data")
os.makedirs(DB_DIR, exist_ok=True)
DB_PATH = os.path.join(DB_DIR, "supply_chain.db")

def get_db():
    conn = sqlite3.connect(DB_PATH, timeout=30.0)
    conn.row_factory = sqlite3.Row
    return conn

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
        lead_time INTEGER NOT NULL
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
    print("Database initialized successfully at:", DB_PATH)
