import re
import datetime
from typing import Dict, Any, Tuple, List, Optional
import pandas as pd
import numpy as np
from database import get_db

DATE_SYNONYMS = [
    "date", "order_date", "orderdate", "transaction_date", "trans_date", "sale_date",
    "sales_date", "time", "timestamp", "datetime", "day", "period", "invoice_date", "posting_date"
]

PRODUCT_SYNONYMS = [
    "product_id", "productid", "product", "sku", "item_id", "itemid", "item", "item_code",
    "product_code", "material_id", "part_number", "part_no", "article_id", "product_name",
    "item_description", "prod_id"
]

WAREHOUSE_SYNONYMS = [
    "warehouse_id", "warehouseid", "warehouse", "location_id", "locationid", "location",
    "facility_id", "facility", "site_id", "site", "depot_id", "depot", "plant_id", "plant",
    "store_id", "store", "dc_id", "dc", "distribution_center", "hub", "node"
]

QUANTITY_SYNONYMS = [
    "sales_quantity", "salesquantity", "quantity", "qty", "units", "units_sold", "demand",
    "volume", "sales_volume", "amount_sold", "order_quantity", "order_qty", "count", "sold",
    "sales", "qty_sold"
]

PRICE_SYNONYMS = [
    "price", "unit_price", "selling_price", "sale_price", "rate", "cost", "unit_cost",
    "amount", "revenue", "sales_amount"
]

PROMOTION_SYNONYMS = [
    "promotion", "promo", "is_promotion", "is_promo", "discount", "on_sale", "campaign"
]

HOLIDAY_SYNONYMS = [
    "holiday", "is_holiday", "special_day", "event", "is_event"
]

def _clean_str(s: str) -> str:
    return re.sub(r"[^a-z0-9]", "", str(s).lower().strip())

def identify_column(columns: List[str], synonyms: List[str], df: Optional[pd.DataFrame] = None, col_type: str = "any") -> Optional[str]:
    """Finds matching column using exact match, normalized match, or substring match."""
    norm_synonyms = [_clean_str(syn) for syn in synonyms]
    col_map = {c: _clean_str(c) for c in columns}

    # 1. Exact cleaned match
    for col, clean_col in col_map.items():
        if clean_col in norm_synonyms:
            return col

    # 2. Substring match
    for col, clean_col in col_map.items():
        for syn in norm_synonyms:
            if syn in clean_col or clean_col in syn:
                return col

    # 3. Content heuristic fallback if df provided
    if df is not None:
        if col_type == "date":
            for col in columns:
                sample = df[col].dropna().head(10).astype(str)
                date_like = sum(1 for v in sample if re.search(r"\d{4}[-/]\d{1,2}[-/]\d{1,2}|\d{1,2}[-/]\d{1,2}[-/]\d{2,4}", v))
                if date_like >= 5 and len(sample) > 0:
                    return col
        elif col_type == "numeric":
            for col in columns:
                if pd.api.types.is_numeric_dtype(df[col]):
                    return col

    return None

def normalize_and_ingest_dataframe(df: pd.DataFrame, source_filename: str = "uploaded_data") -> Dict[str, Any]:
    """
    Intelligently maps arbitrary columns from any uploaded file to the supply chain sales schema:
    [date, product_id, warehouse_id, sales_quantity, price, promotion, holiday]
    
    If columns are missing or named unusually, auto-infers, auto-synthesizes, and registers
    any new products/warehouses into the database so downstream ML models can process it seamlessly.
    """
    if df.empty:
        raise ValueError("Uploaded file contains no rows.")

    raw_columns = list(df.columns)
    mapped_info = {}

    # Match primary required attributes
    date_col = identify_column(raw_columns, DATE_SYNONYMS, df, col_type="date")
    product_col = identify_column(raw_columns, PRODUCT_SYNONYMS, df, col_type="any")
    wh_col = identify_column(raw_columns, WAREHOUSE_SYNONYMS, df, col_type="any")
    qty_col = identify_column(raw_columns, QUANTITY_SYNONYMS, df, col_type="numeric")
    price_col = identify_column(raw_columns, PRICE_SYNONYMS, df)
    promo_col = identify_column(raw_columns, PROMOTION_SYNONYMS, df)
    holiday_col = identify_column(raw_columns, HOLIDAY_SYNONYMS, df)

    mapped_info["date"] = date_col or "Auto-Generated (Chronological)"
    mapped_info["product_id"] = product_col or "Inferred / Default SKU"
    mapped_info["warehouse_id"] = wh_col or "Assigned to Network Hubs"
    mapped_info["sales_quantity"] = qty_col or "Inferred from Numeric"
    if price_col: mapped_info["price"] = price_col
    if promo_col: mapped_info["promotion"] = promo_col
    if holiday_col: mapped_info["holiday"] = holiday_col

    conn = get_db()
    cursor = conn.cursor()

    # Get known warehouses and products to map or auto-register
    cursor.execute("SELECT warehouse_id FROM warehouses")
    known_warehouses = set(r[0] for r in cursor.fetchall())
    default_wh = list(known_warehouses) if known_warehouses else ["CW-01", "RW-EAST", "RW-WEST"]

    cursor.execute("SELECT product_id FROM products")
    known_products = set(r[0] for r in cursor.fetchall())

    new_products_to_add = set()
    new_warehouses_to_add = set()

    total_rows = len(df)
    today = datetime.date.today()

    rows_to_insert = []
    for idx, row in df.iterrows():
        # 1. Date resolution
        if date_col and pd.notna(row.get(date_col)):
            raw_date = str(row[date_col]).strip()
            try:
                parsed_date = pd.to_datetime(raw_date).strftime("%Y-%m-%d")
            except Exception:
                # Fallback to calculated offset
                parsed_date = (today - datetime.timedelta(days=(total_rows - idx) % 180)).strftime("%Y-%m-%d")
        else:
            parsed_date = (today - datetime.timedelta(days=(total_rows - idx) % 180)).strftime("%Y-%m-%d")

        # 2. Product ID resolution
        if product_col and pd.notna(row.get(product_col)):
            pid = str(row[product_col]).strip()
            if not pid or pid.lower() == "nan":
                pid = "SKU-AUTO-01"
        else:
            pid = f"SKU-GEN-{(idx % 5) + 1:02d}"

        if pid not in known_products and pid not in new_products_to_add:
            new_products_to_add.add(pid)

        # 3. Warehouse ID resolution
        if wh_col and pd.notna(row.get(wh_col)):
            wid = str(row[wh_col]).strip()
            if not wid or wid.lower() == "nan":
                wid = default_wh[idx % len(default_wh)]
        else:
            wid = default_wh[idx % len(default_wh)]

        if wid not in known_warehouses and wid not in new_warehouses_to_add:
            new_warehouses_to_add.add(wid)

        # 4. Quantity resolution
        if qty_col and pd.notna(row.get(qty_col)):
            try:
                qty_val = float(row[qty_col])
                qty = max(0.0, qty_val)
            except Exception:
                qty = 1.0
        else:
            # Look for any numeric cell
            qty = 1.0
            for c in raw_columns:
                if pd.api.types.is_numeric_dtype(df[c]) and pd.notna(row[c]):
                    try:
                        qty = max(0.0, float(row[c]))
                        break
                    except Exception:
                        pass

        # 5. Price resolution
        price = 50.0
        if price_col and pd.notna(row.get(price_col)):
            try:
                price = max(1.0, float(str(row[price_col]).replace("$", "").replace(",", "")))
            except Exception:
                price = 50.0

        # 6. Promotion & Holiday
        promo = 0
        if promo_col and pd.notna(row.get(promo_col)):
            val = str(row[promo_col]).lower()
            promo = 1 if val in ["1", "true", "yes", "y", "promo"] else 0

        holiday = 0
        if holiday_col and pd.notna(row.get(holiday_col)):
            val = str(row[holiday_col]).lower()
            holiday = 1 if val in ["1", "true", "yes", "y", "holiday"] else 0

        rows_to_insert.append((parsed_date, pid, wid, qty, price, promo, holiday))

    # Auto-register new products
    for pid in new_products_to_add:
        cursor.execute("""
        INSERT OR IGNORE INTO products (product_id, product_name, category, unit_cost, selling_price, supplier_id, holding_cost_rate, active)
        VALUES (?, ?, 'Imported Products', 35.0, 75.0, 'SUP-GLOBAL', 0.20, 1)
        """, (pid, f"Product {pid}"))

    # Auto-register new warehouses with approximate coordinates
    for wid in new_warehouses_to_add:
        cursor.execute("""
        INSERT OR IGNORE INTO warehouses (warehouse_id, warehouse_name, location, echelon_level, capacity, lead_time, latitude, longitude)
        VALUES (?, ?, 'Custom Location', 'Regional Warehouse', 50000, 5, 39.8283, -98.5795)
        """, (wid, f"Facility {wid}"))

    # Batch insert into sales
    cursor.executemany("""
    INSERT INTO sales (date, product_id, warehouse_id, sales_quantity, price, promotion, holiday)
    VALUES (?, ?, ?, ?, ?, ?, ?)
    """, rows_to_insert)

    conn.commit()
    conn.close()

    return {
        "status": "success",
        "rows_ingested": len(rows_to_insert),
        "source_file": source_filename,
        "mapped_schema": mapped_info,
        "new_products_created": len(new_products_to_add),
        "new_warehouses_created": len(new_warehouses_to_add),
        "message": f"Successfully ingested {len(rows_to_insert)} records with smart column mapping from '{source_filename}'."
    }
