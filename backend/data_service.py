import os
import sqlite3
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import random
from database import get_db

SAMPLE_PRODUCTS = [
    {"product_id": "P101", "product_name": "UltraHD Smart TV 55-inch", "category": "Electronics", "unit_cost": 320.0, "selling_price": 549.99, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.22, "lead_time": 14},
    {"product_id": "P102", "product_name": "ProSound Wireless ANC Headphones", "category": "Electronics", "unit_cost": 45.0, "selling_price": 109.99, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.18, "lead_time": 7},
    {"product_id": "P103", "product_name": "Quantum Gaming Laptop 16-inch", "category": "Electronics", "unit_cost": 650.0, "selling_price": 1199.00, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.25, "lead_time": 21},
    {"product_id": "P104", "product_name": "4K Action Waterproof Camera", "category": "Electronics", "unit_cost": 85.0, "selling_price": 179.99, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.19, "lead_time": 10},
    {"product_id": "P201", "product_name": "Ergonomic Lumbar Office Mesh Chair", "category": "Furniture", "unit_cost": 95.0, "selling_price": 229.00, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.20, "lead_time": 15},
    {"product_id": "P202", "product_name": "Dual-Motor Electric Standing Desk 60-inch", "category": "Furniture", "unit_cost": 175.0, "selling_price": 389.00, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.24, "lead_time": 20},
    {"product_id": "P203", "product_name": "Modular Modular Bookshelf Oak", "category": "Furniture", "unit_cost": 38.0, "selling_price": 89.99, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.16, "lead_time": 12},
    {"product_id": "P301", "product_name": "All-Weather Technical Trail Jacket", "category": "Apparel", "unit_cost": 28.0, "selling_price": 79.99, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.15, "lead_time": 10},
    {"product_id": "P302", "product_name": "Breathable Marathon Running Shoes", "category": "Apparel", "unit_cost": 24.0, "selling_price": 69.99, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.16, "lead_time": 8},
    {"product_id": "P303", "product_name": "Thermal Micro-Fleece Pullover", "category": "Apparel", "unit_cost": 15.0, "selling_price": 44.99, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.14, "lead_time": 7},
    {"product_id": "P401", "product_name": "Smart LiDAR Robot Vacuum Cleaner", "category": "Home Appliances", "unit_cost": 140.0, "selling_price": 299.99, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.20, "lead_time": 14},
    {"product_id": "P402", "product_name": "15-Bar Precision Espresso Machine", "category": "Home Appliances", "unit_cost": 115.0, "selling_price": 259.99, "supplier_id": "SUP-GLOBAL", "holding_cost_rate": 0.20, "lead_time": 14},
]

SAMPLE_WAREHOUSES = [
    {"warehouse_id": "SUP-GLOBAL", "warehouse_name": "Global Component Supplier Hub", "location": "Shanghai / Incheon Hub", "echelon_level": "Supplier", "capacity": 500000, "lead_time": 25, "latitude": 31.2304, "longitude": 121.4737},
    {"warehouse_id": "MFR-CENTRAL", "warehouse_name": "Apex Central Manufacturing & Assembly", "location": "Austin, TX", "echelon_level": "Manufacturer", "capacity": 250000, "lead_time": 15, "latitude": 30.2672, "longitude": -97.7431},
    {"warehouse_id": "CW-01", "warehouse_name": "North American Central Distribution Hub", "location": "Chicago, IL", "echelon_level": "Central Warehouse", "capacity": 150000, "lead_time": 10, "latitude": 41.8781, "longitude": -87.6298},
    {"warehouse_id": "RW-EAST", "warehouse_name": "East Coast Regional Fulfillment Depot", "location": "Newark, NJ", "echelon_level": "Regional Warehouse", "capacity": 50000, "lead_time": 5, "latitude": 40.7357, "longitude": -74.1724},
    {"warehouse_id": "RW-WEST", "warehouse_name": "West Coast Regional Fulfillment Depot", "location": "Reno, NV", "echelon_level": "Regional Warehouse", "capacity": 50000, "lead_time": 5, "latitude": 39.5296, "longitude": -119.8138},
    {"warehouse_id": "RET-NY01", "warehouse_name": "Manhattan Flagship Store #01", "location": "New York, NY", "echelon_level": "Retail Store", "capacity": 10000, "lead_time": 2, "latitude": 40.7580, "longitude": -73.9855},
    {"warehouse_id": "RET-LA01", "warehouse_name": "Los Angeles Flagship Store #02", "location": "Los Angeles, CA", "echelon_level": "Retail Store", "capacity": 10000, "lead_time": 2, "latitude": 34.0522, "longitude": -118.2437},
]

NETWORK_LINKS = [
    {"source_node": "SUP-GLOBAL", "destination_node": "MFR-CENTRAL", "echelon_level": "Tier-1 Supply", "lead_time": 25, "transportation_cost": 12.50, "capacity": 500000},
    {"source_node": "MFR-CENTRAL", "destination_node": "CW-01", "echelon_level": "Tier-2 Distribution", "lead_time": 15, "transportation_cost": 8.00, "capacity": 250000},
    {"source_node": "CW-01", "destination_node": "RW-EAST", "echelon_level": "Tier-3 Regional", "lead_time": 5, "transportation_cost": 4.50, "capacity": 50000},
    {"source_node": "CW-01", "destination_node": "RW-WEST", "echelon_level": "Tier-3 Regional", "lead_time": 5, "transportation_cost": 5.00, "capacity": 50000},
    {"source_node": "RW-EAST", "destination_node": "RET-NY01", "echelon_level": "Tier-4 Last Mile Retail", "lead_time": 2, "transportation_cost": 2.00, "capacity": 10000},
    {"source_node": "RW-WEST", "destination_node": "RET-LA01", "echelon_level": "Tier-4 Last Mile Retail", "lead_time": 2, "transportation_cost": 2.20, "capacity": 10000},
]

def generate_demo_dataset():
    conn = get_db()
    cursor = conn.cursor()

    # Clear existing operational tables
    cursor.execute("DELETE FROM sales")
    cursor.execute("DELETE FROM inventory")
    cursor.execute("DELETE FROM forecasts")
    cursor.execute("DELETE FROM inventory_recommendations")
    cursor.execute("DELETE FROM products")
    cursor.execute("DELETE FROM warehouses")
    cursor.execute("DELETE FROM supply_chain_network")
    cursor.execute("DELETE FROM replenishment_orders")

    # Insert Products
    for p in SAMPLE_PRODUCTS:
        cursor.execute("""
        INSERT INTO products (product_id, product_name, category, unit_cost, selling_price, supplier_id, holding_cost_rate, active)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1)
        """, (p["product_id"], p["product_name"], p["category"], p["unit_cost"], p["selling_price"], p["supplier_id"], p["holding_cost_rate"]))

    # Insert Warehouses
    for w in SAMPLE_WAREHOUSES:
        cursor.execute("""
        INSERT INTO warehouses (warehouse_id, warehouse_name, location, echelon_level, capacity, lead_time, latitude, longitude)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, (w["warehouse_id"], w["warehouse_name"], w["location"], w["echelon_level"], w["capacity"], w["lead_time"], w.get("latitude"), w.get("longitude")))

    # Insert Network Links
    for link in NETWORK_LINKS:
        cursor.execute("""
        INSERT INTO supply_chain_network (source_node, destination_node, echelon_level, lead_time, transportation_cost, capacity)
        VALUES (?, ?, ?, ?, ?, ?)
        """, (link["source_node"], link["destination_node"], link["echelon_level"], link["lead_time"], link["transportation_cost"], link["capacity"]))

    # Generate 420 days of historical daily sales and inventory (realistic time-series)
    end_date = datetime.now().date()
    start_date = end_date - timedelta(days=420)
    
    np.random.seed(42)
    random.seed(42)

    sales_records = []
    inventory_records = []

    # Retail nodes experience direct customer demand; upstream nodes experience aggregated demand & transfers
    demand_nodes = ["RET-NY01", "RET-LA01", "RW-EAST", "RW-WEST", "CW-01"]

    base_demands = {
        "P101": 25, "P102": 55, "P103": 18, "P104": 35,
        "P201": 30, "P202": 20, "P203": 40,
        "P301": 45, "P302": 65, "P303": 50,
        "P401": 22, "P402": 28
    }

    # Tracking inventory per node & product
    current_inv_state = {}
    for p in SAMPLE_PRODUCTS:
        pid = p["product_id"]
        current_inv_state[pid] = {}
        for w in SAMPLE_WAREHOUSES:
            wid = w["warehouse_id"]
            # Set healthy initial stock
            mult = 20 if "RET" in wid else (40 if "RW" in wid else (80 if "CW" in wid else 150))
            current_inv_state[pid][wid] = base_demands[pid] * mult

    curr = start_date
    day_idx = 0

    while curr < end_date:
        date_str = curr.strftime("%Y-%m-%d")
        dow = curr.weekday()  # 0: Mon, 6: Sun
        is_weekend = 1 if dow in [5, 6] else 0
        month = curr.month

        # Holiday effects (Black Friday / Cyber Week late Nov, Christmas late Dec, Prime Days in July)
        is_holiday = 0
        if (month == 11 and 20 <= curr.day <= 28) or (month == 12 and 18 <= curr.day <= 26) or (month == 7 and 10 <= curr.day <= 15):
            is_holiday = 1

        for p in SAMPLE_PRODUCTS:
            pid = p["product_id"]
            base = base_demands[pid]

            # Promotion occurs randomly ~15% of the time, or during holidays
            is_promo = 1 if (is_holiday or (random.random() < 0.12)) else 0
            promo_boost = 1.45 if is_promo else 1.0
            holiday_boost = 1.35 if is_holiday else 1.0
            weekend_boost = 1.25 if is_weekend else 0.95
            seasonality = 1.0 + 0.18 * np.sin(2 * np.pi * (day_idx + 30) / 365.25)

            for wid in demand_nodes:
                # Echelon multiplier
                echelon_scale = 0.5 if "RET" in wid else (1.0 if "RW" in wid else 2.2)
                
                noise = np.random.normal(1.0, 0.12)
                daily_qty = max(1.0, round(base * echelon_scale * promo_boost * holiday_boost * weekend_boost * seasonality * noise))
                
                # Apply price variation (discounts during promo)
                price = round(p["selling_price"] * (0.85 if is_promo else 1.0), 2)
                
                sales_records.append((date_str, pid, wid, daily_qty, price, is_promo, is_holiday))

                # Update running inventory
                curr_stock = current_inv_state[pid][wid]
                curr_stock = max(0.0, curr_stock - daily_qty)
                
                # Periodic simulated replenishment arrived
                lead_t = 3 if "RET" in wid else (6 if "RW" in wid else 12)
                if curr_stock < (base * echelon_scale * lead_t * 1.5):
                    # Replenishment batch arrives
                    replenish_qty = round(base * echelon_scale * lead_t * 3.5)
                    curr_stock += replenish_qty
                
                current_inv_state[pid][wid] = curr_stock
                inventory_records.append((date_str, pid, wid, curr_stock))

        curr += timedelta(days=1)
        day_idx += 1

    # Insert bulk sales and inventory
    cursor.executemany("""
    INSERT INTO sales (date, product_id, warehouse_id, sales_quantity, price, promotion, holiday)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    """, sales_records)

    cursor.executemany("""
    INSERT INTO inventory (date, product_id, warehouse_id, inventory_quantity)
    VALUES (?, ?, ?, ?)
    """, inventory_records)

    conn.commit()
    conn.close()
    return {
        "status": "success",
        "message": f"Demo dataset generated with {len(SAMPLE_PRODUCTS)} products, {len(SAMPLE_WAREHOUSES)} facilities, {len(sales_records)} daily sales records, and {len(inventory_records)} inventory tracking points over 420 days."
    }

def get_data_quality_report():
    conn = get_db()
    cursor = conn.cursor()

    cursor.execute("SELECT COUNT(*), MIN(date), MAX(date) FROM sales")
    sales_row = cursor.fetchone()
    total_sales_rows = sales_row[0] if sales_row else 0
    min_date = sales_row[1] if sales_row else None
    max_date = sales_row[2] if sales_row else None

    cursor.execute("SELECT COUNT(*) FROM inventory")
    total_inv_rows = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(DISTINCT product_id) FROM products")
    total_products = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(DISTINCT warehouse_id) FROM warehouses")
    total_warehouses = cursor.fetchone()[0]

    # Negative checks
    cursor.execute("SELECT COUNT(*) FROM sales WHERE sales_quantity < 0")
    neg_sales = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM inventory WHERE inventory_quantity < 0")
    neg_inv = cursor.fetchone()[0]

    cursor.execute("SELECT COUNT(*) FROM sales WHERE date IS NULL OR product_id IS NULL OR warehouse_id IS NULL")
    missing_sales_keys = cursor.fetchone()[0]

    # Duplicate check
    cursor.execute("""
        SELECT COUNT(*) FROM (
            SELECT date, product_id, warehouse_id, COUNT(*) 
            FROM sales 
            GROUP BY date, product_id, warehouse_id 
            HAVING COUNT(*) > 1
        )
    """)
    duplicate_sales = cursor.fetchone()[0]

    conn.close()

    return {
        "total_sales_rows": total_sales_rows,
        "total_inventory_rows": total_inv_rows,
        "date_range": {"start": min_date, "end": max_date},
        "total_products": total_products,
        "total_warehouses": total_warehouses,
        "missing_values": missing_sales_keys,
        "duplicate_records": duplicate_sales,
        "negative_sales": neg_sales,
        "negative_inventory": neg_inv,
        "data_quality_score": 100.0 if (neg_sales == 0 and duplicate_sales == 0 and missing_sales_keys == 0 and total_sales_rows > 0) else 85.0
    }

def clean_data_pipeline():
    conn = get_db()
    cursor = conn.cursor()
    # Remove duplicates keeping lowest ID
    cursor.execute("""
    DELETE FROM sales 
    WHERE id NOT IN (
        SELECT MIN(id) FROM sales GROUP BY date, product_id, warehouse_id
    )
    """)
    # Fix any negative sales or inventory
    cursor.execute("UPDATE sales SET sales_quantity = 0 WHERE sales_quantity < 0")
    cursor.execute("UPDATE inventory SET inventory_quantity = 0 WHERE inventory_quantity < 0")
    conn.commit()
    conn.close()
    return {"status": "success", "message": "Data cleaned: duplicates removed and non-negative constraints enforced."}
