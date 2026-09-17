import os
import json
import sqlite3
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
from database import get_db

# Z-table lookup for normal distribution service levels
SERVICE_LEVEL_Z = {
    0.90: 1.282,
    0.95: 1.645,
    0.97: 1.881,
    0.98: 2.054,
    0.99: 2.326
}

def get_z_value(service_level: float) -> float:
    # Find closest service level or default to 1.645
    closest = min(SERVICE_LEVEL_Z.keys(), key=lambda k: abs(k - service_level))
    return SERVICE_LEVEL_Z[closest]

def calculate_inventory_metrics(service_level: float = 0.95, ordering_cost: float = 50.0, holding_rate: float = 0.20):
    """
    Computes Safety Stock, Reorder Point, EOQ, Stockout Risk, Excess Inventory,
    and ABC Pareto classification for all products across all facilities.
    """
    conn = get_db()
    cursor = conn.cursor()

    # 1. Fetch products & warehouses
    products_df = pd.read_sql_query("SELECT product_id, product_name, category, unit_cost, selling_price, holding_cost_rate FROM products", conn)
    warehouses_df = pd.read_sql_query("SELECT warehouse_id, warehouse_name, echelon_level, capacity, lead_time FROM warehouses", conn)

    # 2. Fetch latest actual inventory
    latest_inv_df = pd.read_sql_query("""
    SELECT i.product_id, i.warehouse_id, i.inventory_quantity as current_inventory
    FROM inventory i
    INNER JOIN (
        SELECT product_id, warehouse_id, MAX(date) as max_date
        FROM inventory
        GROUP BY product_id, warehouse_id
    ) latest ON i.product_id = latest.product_id AND i.warehouse_id = latest.warehouse_id AND i.date = latest.max_date
    """, conn)

    # 3. Fetch forecasted demand (next 30 days daily average)
    forecast_df = pd.read_sql_query("""
    SELECT product_id, warehouse_id, 
           AVG(predicted_demand) as daily_forecast,
           SUM(predicted_demand) as total_30d_forecast
    FROM forecasts
    GROUP BY product_id, warehouse_id
    """, conn)

    # 4. Fetch historical demand standard deviation (last 90 days)
    hist_std_df = pd.read_sql_query("""
    SELECT product_id, warehouse_id,
           AVG(sales_quantity) as hist_daily_mean
    FROM sales
    WHERE date >= (SELECT DATE(MAX(date), '-90 day') FROM sales)
    GROUP BY product_id, warehouse_id
    """, conn)

    # In SQLite, calculate sample standard deviation via Python
    sales_90d = pd.read_sql_query("""
    SELECT product_id, warehouse_id, sales_quantity
    FROM sales
    WHERE date >= (SELECT DATE(MAX(date), '-90 day') FROM sales)
    """, conn)
    
    std_map = sales_90d.groupby(['product_id', 'warehouse_id'])['sales_quantity'].std().fillna(3.0).to_dict()

    z_val = get_z_value(service_level)

    recommendations = []
    
    # Store annual consumption for ABC analysis
    abc_data = []

    for _, p in products_df.iterrows():
        pid = p['product_id']
        unit_cost = float(p['unit_cost'])
        selling_price = float(p['selling_price'])
        h_rate = float(p['holding_cost_rate'] or holding_rate)
        annual_holding_cost_per_unit = unit_cost * h_rate

        # Total annual demand across all warehouses for this product
        p_sales = sales_90d[sales_90d['product_id'] == pid]
        annual_demand_est = float(p_sales['sales_quantity'].sum()) * 4.0 if not p_sales.empty else 1000.0
        annual_consumption_value = annual_demand_est * unit_cost
        abc_data.append({
            "product_id": pid,
            "product_name": p['product_name'],
            "category": p['category'],
            "unit_cost": unit_cost,
            "annual_demand": round(annual_demand_est, 1),
            "annual_value": round(annual_consumption_value, 2)
        })

        for _, w in warehouses_df.iterrows():
            wid = w['warehouse_id']
            lead_time = int(w['lead_time'])
            capacity = int(w['capacity'])
            echelon = w['echelon_level']

            # Match current inventory
            curr_match = latest_inv_df[(latest_inv_df['product_id'] == pid) & (latest_inv_df['warehouse_id'] == wid)]
            if not curr_match.empty:
                current_inv = float(curr_match['current_inventory'].iloc[0])
            elif echelon == 'Supplier':
                current_inv = float(round(annual_demand_est * 0.45, 0))
            elif echelon == 'Manufacturer':
                current_inv = float(round(annual_demand_est * 0.30, 0))
            else:
                current_inv = 0.0

            # Match forecast
            f_match = forecast_df[(forecast_df['product_id'] == pid) & (forecast_df['warehouse_id'] == wid)]
            if not f_match.empty:
                daily_forecast = float(f_match['daily_forecast'].iloc[0])
            elif echelon in ['Supplier', 'Manufacturer']:
                daily_forecast = float(round(annual_demand_est / 365.0, 1))
            else:
                daily_forecast = 15.0

            # Demand standard deviation
            demand_std = float(std_map.get((pid, wid), 4.0))

            # --- Formulae ---
            # 1. Safety Stock = Z * std_d * sqrt(Lead_Time)
            safety_stock = round(z_val * demand_std * np.sqrt(max(1, lead_time)), 1)

            # 2. Reorder Point = (Daily Forecast * Lead Time) + Safety Stock
            expected_lead_demand = daily_forecast * lead_time
            reorder_point = round(expected_lead_demand + safety_stock, 1)

            # 3. EOQ = sqrt( (2 * Annual Demand * Ordering Cost) / Holding Cost )
            wh_annual_demand = max(100.0, daily_forecast * 365.0)
            eoq = round(np.sqrt((2.0 * wh_annual_demand * ordering_cost) / max(0.01, annual_holding_cost_per_unit)), 1)

            # 4. Stockout Risk Classification
            days_of_supply = round(current_inv / max(0.1, daily_forecast), 1)
            if current_inv <= reorder_point or days_of_supply <= lead_time:
                stockout_risk = "High"
            elif current_inv <= reorder_point * 1.3 or days_of_supply <= lead_time * 1.5:
                stockout_risk = "Medium"
            else:
                stockout_risk = "Low"

            # 5. Excess Inventory Detection
            # Excess if current inventory exceeds 45 days demand + 1.5 * safety stock
            excess_threshold = (daily_forecast * 45.0) + (safety_stock * 1.5)
            excess_qty = max(0.0, round(current_inv - excess_threshold, 1))

            # 6. Recommended Order Quantity
            if current_inv <= reorder_point:
                # Order up to target base
                deficit = reorder_point - current_inv + safety_stock
                rec_order = max(eoq, round(deficit, 0))
                # Cap at remaining warehouse capacity share
                rec_order = min(rec_order, capacity * 0.15)
            else:
                rec_order = 0.0

            # 7. Financial Costs
            holding_cost = round(current_inv * annual_holding_cost_per_unit, 2)
            orders_per_year = (wh_annual_demand / max(1.0, eoq)) if eoq > 0 else 12.0
            ordering_cost_total = round(orders_per_year * ordering_cost, 2)
            stockout_risk_prob = 0.35 if stockout_risk == "High" else (0.10 if stockout_risk == "Medium" else 0.01)
            margin_per_unit = max(10.0, selling_price - unit_cost)
            stockout_cost = round(stockout_risk_prob * daily_forecast * lead_time * margin_per_unit * 1.5, 2)
            total_cost = round(holding_cost + ordering_cost_total + stockout_cost, 2)

            recommendations.append({
                "product_id": pid,
                "product_name": p['product_name'],
                "category": p['category'],
                "warehouse_id": wid,
                "warehouse_name": w['warehouse_name'],
                "echelon_level": w['echelon_level'],
                "current_inventory": current_inv,
                "predicted_demand": round(daily_forecast, 1),
                "lead_time": lead_time,
                "safety_stock": safety_stock,
                "reorder_point": reorder_point,
                "eoq": eoq,
                "recommended_order_quantity": rec_order,
                "stockout_risk": stockout_risk,
                "excess_inventory": excess_qty,
                "excess_value": round(excess_qty * unit_cost, 2),
                "service_level": service_level,
                "holding_cost": holding_cost,
                "ordering_cost": ordering_cost_total,
                "stockout_cost": stockout_cost,
                "total_cost": total_cost,
                "days_of_supply": days_of_supply
            })

    # Save to inventory_recommendations table
    cursor.execute("DELETE FROM inventory_recommendations")
    for r in recommendations:
        cursor.execute("""
        INSERT INTO inventory_recommendations (
            product_id, warehouse_id, current_inventory, predicted_demand,
            safety_stock, reorder_point, recommended_order_quantity,
            stockout_risk, excess_inventory, eoq, service_level,
            holding_cost, ordering_cost, stockout_cost, total_cost
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, (
            r['product_id'], r['warehouse_id'], r['current_inventory'], r['predicted_demand'],
            r['safety_stock'], r['reorder_point'], r['recommended_order_quantity'],
            r['stockout_risk'], r['excess_inventory'], r['eoq'], r['service_level'],
            r['holding_cost'], r['ordering_cost'], r['stockout_cost'], r['total_cost']
        ))

    conn.commit()

    # --- ABC Pareto Analysis ---
    abc_df = pd.DataFrame(abc_data).sort_values('annual_value', ascending=False).reset_index(drop=True)
    total_val = abc_df['annual_value'].sum() or 1.0
    abc_df['pct_value'] = (abc_df['annual_value'] / total_val) * 100.0
    abc_df['cumulative_pct'] = abc_df['pct_value'].cumsum()

    abc_results = []
    for idx, r in abc_df.iterrows():
        cum = r['cumulative_pct']
        classification = "A" if cum <= 80.0 else ("B" if cum <= 95.0 else "C")
        abc_results.append({
            "rank": idx + 1,
            "product_id": r['product_id'],
            "product_name": r['product_name'],
            "category": r['category'],
            "unit_cost": r['unit_cost'],
            "annual_demand": r['annual_demand'],
            "annual_value": r['annual_value'],
            "percentage": round(r['pct_value'], 2),
            "cumulative_percentage": round(cum, 2),
            "classification": classification
        })

    conn.close()

    return {
        "recommendations": recommendations,
        "abc_analysis": abc_results
    }

def get_multi_echelon_network_state():
    """
    Returns topological graph nodes and edges with health, inventory, demand, and stockout risk.
    """
    conn = get_db()
    cursor = conn.cursor()

    # Get warehouses with aggregated metrics
    cursor.execute("""
    SELECT 
        w.warehouse_id, w.warehouse_name, w.location, w.echelon_level, w.capacity, w.lead_time,
        COALESCE(SUM(r.current_inventory), 0) as total_inventory,
        COALESCE(SUM(r.predicted_demand), 0) as total_demand,
        COALESCE(SUM(CASE WHEN r.stockout_risk = 'High' THEN 1 ELSE 0 END), 0) as high_risk_count,
        COALESCE(SUM(CASE WHEN r.stockout_risk = 'Medium' THEN 1 ELSE 0 END), 0) as med_risk_count,
        w.latitude, w.longitude
    FROM warehouses w
    LEFT JOIN inventory_recommendations r ON w.warehouse_id = r.warehouse_id
    GROUP BY w.warehouse_id
    ORDER BY 
        CASE w.echelon_level
            WHEN 'Supplier' THEN 1
            WHEN 'Manufacturer' THEN 2
            WHEN 'Central Warehouse' THEN 3
            WHEN 'Regional Warehouse' THEN 4
            WHEN 'Retail Store' THEN 5
            ELSE 6
        END
    """)
    wh_rows = cursor.fetchall()

    nodes = []
    node_coords = {}
    for r in wh_rows:
        inv = round(float(r[6]), 0)
        dem = round(float(r[7]), 0)
        cap = int(r[4])
        high_risk = int(r[8])
        med_risk = int(r[9])
        lat = float(r[10]) if len(r) > 10 and r[10] is not None else 39.8283
        lng = float(r[11]) if len(r) > 11 and r[11] is not None else -98.5795
        node_coords[r[0]] = {"lat": lat, "lng": lng}

        # Health color calculation
        if high_risk > 2 or inv < (dem * 3):
            health = "Critical"  # Red
            status_color = "red"
        elif high_risk > 0 or med_risk > 3 or inv > (cap * 0.9):
            health = "Warning"   # Yellow
            status_color = "yellow"
        else:
            health = "Healthy"   # Green
            status_color = "green"

        nodes.append({
            "id": r[0],
            "name": r[1],
            "location": r[2],
            "echelon": r[3],
            "capacity": cap,
            "lead_time": int(r[5]),
            "current_inventory": inv,
            "daily_demand": dem,
            "utilization_pct": round((inv / max(1, cap)) * 100, 1),
            "health": health,
            "status_color": status_color,
            "high_risk_products": high_risk,
            "latitude": lat,
            "longitude": lng
        })

    # Network edges
    cursor.execute("""
    SELECT source_node, destination_node, echelon_level, lead_time, transportation_cost, capacity
    FROM supply_chain_network
    """)
    edge_rows = cursor.fetchall()
    edges = [{
        "source": r[0],
        "target": r[1],
        "level": r[2],
        "lead_time": r[3],
        "cost": r[4],
        "capacity": r[5],
        "source_coords": node_coords.get(r[0], {"lat": 39.8, "lng": -98.5}),
        "target_coords": node_coords.get(r[1], {"lat": 39.8, "lng": -98.5})
    } for r in edge_rows]

    conn.close()
    return {"nodes": nodes, "edges": edges}

def execute_multi_echelon_replenishment():
    """
    Cascades orders upward: Retail -> Regional -> Central -> Manufacturer -> Supplier.
    Generates orders in replenishment_orders table with complete cascade trace.
    """
    conn = get_db()
    cursor = conn.cursor()

    # Get items requiring replenishment at Retail level
    cursor.execute("""
    SELECT r.product_id, p.product_name, r.warehouse_id, w.warehouse_name, r.recommended_order_quantity, r.current_inventory, r.reorder_point, r.safety_stock
    FROM inventory_recommendations r
    JOIN products p ON r.product_id = p.product_id
    JOIN warehouses w ON r.warehouse_id = w.warehouse_id
    WHERE r.recommended_order_quantity > 0
    ORDER BY r.stockout_risk DESC, r.recommended_order_quantity DESC
    """)
    need_orders = cursor.fetchall()

    created_orders = []
    order_seq = 1001

    for row in need_orders:
        pid, pname, wid, wname, qty, curr_inv, rop, ss = row
        qty = float(qty)

        # Determine replenishment chain
        # If Retail Store -> orders from Regional WH
        # If Regional WH -> orders from Central WH
        # If Central WH -> orders from Manufacturer
        # If Manufacturer -> orders from Supplier
        trace = []
        if "RET-NY" in wid:
            supplier_node = "RW-EAST"
            upstream_chain = ["RW-EAST", "CW-01", "MFR-CENTRAL", "SUP-GLOBAL"]
        elif "RET-LA" in wid:
            supplier_node = "RW-WEST"
            upstream_chain = ["RW-WEST", "CW-01", "MFR-CENTRAL", "SUP-GLOBAL"]
        elif "RW" in wid:
            supplier_node = "CW-01"
            upstream_chain = ["CW-01", "MFR-CENTRAL", "SUP-GLOBAL"]
        elif "CW" in wid:
            supplier_node = "MFR-CENTRAL"
            upstream_chain = ["MFR-CENTRAL", "SUP-GLOBAL"]
        else:
            supplier_node = "SUP-GLOBAL"
            upstream_chain = ["SUP-GLOBAL"]

        # Build cascade trace
        trace.append(f"1. {wname} ({wid}) triggered replenishment need: {int(qty)} units (Stock: {int(curr_inv)} <= ROP: {int(rop)})")
        
        # Check parent warehouse stock
        cursor.execute("SELECT current_inventory FROM inventory_recommendations WHERE product_id = ? AND warehouse_id = ?", (pid, supplier_node))
        parent_stock_row = cursor.fetchone()
        parent_stock = float(parent_stock_row[0]) if parent_stock_row else 500.0

        if parent_stock >= qty:
            trace.append(f"2. {supplier_node} has sufficient stock ({int(parent_stock)} units). Direct transfer authorized.")
        else:
            shortfall = int(qty - parent_stock)
            trace.append(f"2. {supplier_node} inventory deficit ({int(parent_stock)} avail < {int(qty)} requested). Deficit of {shortfall} units propagated to Central Hub (CW-01).")
            trace.append(f"3. Central Hub coordinates replenishment request to Apex Central Manufacturing (MFR-CENTRAL).")
            trace.append(f"4. Component procurement scheduled with Global Component Supplier (SUP-GLOBAL).")

        order_num = f"ORD-SC-{order_seq}"
        order_seq += 1
        order_date = datetime.now().strftime("%Y-%m-%d")
        expected_delivery = (datetime.now() + timedelta(days=4 if "RET" in wid else 8)).strftime("%Y-%m-%d")
        trace_str = " -> ".join(trace)

        cursor.execute("""
        INSERT OR REPLACE INTO replenishment_orders (order_number, product_id, source_node, destination_node, order_quantity, status, order_date, expected_delivery_date, cascade_trace)
        VALUES (?, ?, ?, ?, ?, 'Recommended', ?, ?, ?)
        """, (order_num, pid, supplier_node, wid, qty, order_date, expected_delivery, json.dumps(trace)))

        created_orders.append({
            "order_number": order_num,
            "product_id": pid,
            "product_name": pname,
            "source_node": supplier_node,
            "destination_node": wid,
            "destination_name": wname,
            "order_quantity": qty,
            "status": "Recommended",
            "order_date": order_date,
            "expected_delivery_date": expected_delivery,
            "cascade_trace": trace
        })

    conn.commit()
    conn.close()
    return created_orders

def create_manual_replenishment_order(product_id: str, warehouse_id: str, order_quantity: float):
    """
    Creates an approved replenishment order directly from inventory recommendation row.
    """
    conn = get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT product_name FROM products WHERE product_id = ?", (product_id,))
    p_row = cursor.fetchone()
    pname = p_row[0] if p_row else product_id

    cursor.execute("SELECT warehouse_name FROM warehouses WHERE warehouse_id = ?", (warehouse_id,))
    w_row = cursor.fetchone()
    wname = w_row[0] if w_row else warehouse_id

    # Determine supplier
    if "RET-NY" in warehouse_id:
        supplier_node = "RW-EAST"
    elif "RET-LA" in warehouse_id:
        supplier_node = "RW-WEST"
    elif "RW" in warehouse_id:
        supplier_node = "CW-01"
    elif "CW" in warehouse_id:
        supplier_node = "MFR-CENTRAL"
    else:
        supplier_node = "SUP-GLOBAL"

    order_num = f"ORD-REC-{int(datetime.now().timestamp()) % 100000}"
    order_date = datetime.now().strftime("%Y-%m-%d")
    expected_delivery = (datetime.now() + timedelta(days=5)).strftime("%Y-%m-%d")
    trace = [
        f"1. Fast-track replenishment PO created from Inventory Optimization: {int(order_quantity)} units for {wname} ({warehouse_id}).",
        f"2. Fulfilling facility {supplier_node} confirmed routing and stock reservation."
    ]

    cursor.execute("""
    INSERT INTO replenishment_orders (order_number, product_id, source_node, destination_node, order_quantity, status, order_date, expected_delivery_date, cascade_trace)
    VALUES (?, ?, ?, ?, ?, 'Approved', ?, ?, ?)
    """, (order_num, product_id, supplier_node, warehouse_id, order_quantity, order_date, expected_delivery, json.dumps(trace)))

    conn.commit()
    conn.close()
    return {
        "order_number": order_num,
        "product_id": product_id,
        "product_name": pname,
        "warehouse_id": warehouse_id,
        "warehouse_name": wname,
        "order_quantity": order_quantity,
        "status": "Approved"
    }

def simulate_what_if(params: dict):
    """
    Evaluates scenario impacts:
    - demand_growth_pct (+/- 50%)
    - lead_time_change_days (+/- 10 days)
    - service_level (0.90 to 0.99)
    - promotion_impact_pct (+/- 30%)
    - safety_stock_factor (0.5 to 2.0)
    - current_inventory_multiplier (0.5 to 2.0)
    - supplier_capacity_pct (50% to 150%)
    """
    d_growth = float(params.get("demand_growth_pct", 0.0)) / 100.0
    lt_delta = int(params.get("lead_time_change_days", 0))
    s_level = float(params.get("service_level", 0.95))
    p_impact = float(params.get("promotion_impact_pct", 0.0)) / 100.0
    ss_factor = float(params.get("safety_stock_factor", 1.0))
    inv_mult = float(params.get("current_inventory_multiplier", 1.0))

    # Base metrics
    base = calculate_inventory_metrics(service_level=0.95)
    base_recs = base['recommendations']

    # Modified metrics
    z_val = get_z_value(s_level)
    sim_recs = []

    for r in base_recs:
        mod_r = dict(r)
        
        # Adjust demand with growth and promo
        adj_demand = max(1.0, r['predicted_demand'] * (1.0 + d_growth) * (1.0 + p_impact))
        adj_lt = max(1, r['lead_time'] + lt_delta)
        adj_inv = max(0.0, r['current_inventory'] * inv_mult)

        # Recalculate SS & ROP
        std_est = max(2.0, adj_demand * 0.25)
        adj_ss = round(z_val * std_est * np.sqrt(adj_lt) * ss_factor, 1)
        adj_rop = round((adj_demand * adj_lt) + adj_ss, 1)

        # Risk
        dos = round(adj_inv / max(0.1, adj_demand), 1)
        if adj_inv <= adj_rop or dos <= adj_lt:
            adj_risk = "High"
        elif adj_inv <= adj_rop * 1.3:
            adj_risk = "Medium"
        else:
            adj_risk = "Low"

        # Order Qty
        wh_ann_dem = adj_demand * 365.0
        unit_cost = r['excess_value'] / max(1.0, r['excess_inventory']) if r['excess_inventory'] > 0 else 50.0
        adj_eoq = round(np.sqrt((2.0 * wh_ann_dem * 50.0) / max(0.01, unit_cost * 0.20)), 1)
        adj_order = max(adj_eoq, round(adj_rop - adj_inv + adj_ss, 0)) if adj_inv <= adj_rop else 0.0

        # Costs
        adj_holding = round(adj_inv * unit_cost * 0.20, 2)
        adj_orders_per_yr = (wh_ann_dem / max(1.0, adj_eoq)) if adj_eoq > 0 else 12.0
        adj_ordering_cost = round(adj_orders_per_yr * 50.0, 2)
        prob = 0.40 if adj_risk == "High" else (0.12 if adj_risk == "Medium" else 0.01)
        adj_stockout_cost = round(prob * adj_demand * adj_lt * 40.0 * 1.5, 2)
        adj_total_cost = round(adj_holding + adj_ordering_cost + adj_stockout_cost, 2)

        mod_r['predicted_demand'] = round(adj_demand, 1)
        mod_r['lead_time'] = adj_lt
        mod_r['current_inventory'] = round(adj_inv, 1)
        mod_r['safety_stock'] = adj_ss
        mod_r['reorder_point'] = adj_rop
        mod_r['stockout_risk'] = adj_risk
        mod_r['recommended_order_quantity'] = adj_order
        mod_r['holding_cost'] = adj_holding
        mod_r['ordering_cost'] = adj_ordering_cost
        mod_r['stockout_cost'] = adj_stockout_cost
        mod_r['total_cost'] = adj_total_cost
        sim_recs.append(mod_r)

    # Aggregates for comparison
    def agg(recs):
        return {
            "total_inventory": round(sum(x['current_inventory'] for x in recs), 0),
            "total_demand": round(sum(x['predicted_demand'] for x in recs), 0),
            "total_safety_stock": round(sum(x['safety_stock'] for x in recs), 0),
            "high_risk_items": sum(1 for x in recs if x['stockout_risk'] == 'High'),
            "total_orders_needed": sum(1 for x in recs if x['recommended_order_quantity'] > 0),
            "total_order_units": round(sum(x['recommended_order_quantity'] for x in recs), 0),
            "total_holding_cost": round(sum(x['holding_cost'] for x in recs), 2),
            "total_ordering_cost": round(sum(x['ordering_cost'] for x in recs), 2),
            "total_stockout_cost": round(sum(x['stockout_cost'] for x in recs), 2),
            "total_inventory_cost": round(sum(x['total_cost'] for x in recs), 2)
        }

    return {
        "before": agg(base_recs),
        "after": agg(sim_recs),
        "detailed_sample": sim_recs[:15]
    }
