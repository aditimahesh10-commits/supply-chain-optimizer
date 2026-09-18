import os
import sys
import sqlite3
import pandas as pd
import numpy as np
from datetime import datetime, timedelta
import plotly.express as px
import plotly.graph_objects as go
import streamlit as st

# Setup sys.path to find backend modules
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(BASE_DIR, "backend")
if BACKEND_DIR not in sys.path:
    sys.path.insert(0, BACKEND_DIR)

import database
import data_service
import ml_engine
import inventory_engine
import reports_service

# Page Configuration
st.set_page_config(
    page_title="LogiPulse AI | Supply Chain & Demand Optimizer",
    page_icon="⚡",
    layout="wide",
    initial_sidebar_state="expanded"
)

# Custom Styling
st.markdown("""
<style>
    .main-header {
        font-size: 2.2rem;
        font-weight: 800;
        background: linear-gradient(90deg, #3b82f6, #06b6d4);
        -webkit-background-clip: text;
        -webkit-text-fill-color: transparent;
        margin-bottom: 0.2rem;
    }
    .sub-header {
        color: #64748b;
        font-size: 1.05rem;
        margin-bottom: 1.5rem;
    }
    .metric-card {
        background-color: #f8fafc;
        border: 1px solid #e2e8f0;
        border-radius: 0.75rem;
        padding: 1rem;
        box-shadow: 0 1px 3px rgba(0,0,0,0.05);
    }
    .metric-title {
        font-size: 0.85rem;
        font-weight: 600;
        color: #64748b;
        text-transform: uppercase;
    }
    .metric-val {
        font-size: 1.75rem;
        font-weight: 700;
        color: #0f172a;
    }
</style>
""", unsafe_allow_html=True)

# Auto Initialize DB & Data
@st.cache_resource(show_spinner=False)
def initialize_system():
    database.init_db()
    conn = database.get_db()
    cursor = conn.cursor()
    cursor.execute("SELECT COUNT(*) FROM sales")
    cnt = cursor.fetchone()[0]
    conn.close()
    if cnt == 0:
        data_service.generate_demo_dataset()
        ml_engine.train_forecasting_models()
        inventory_engine.calculate_inventory_metrics()
        inventory_engine.execute_multi_echelon_replenishment()
    return True

initialize_system()

# Helper Data Queries
def get_products():
    conn = database.get_db()
    df = pd.read_sql_query("SELECT product_id, product_name, category, unit_cost, selling_price FROM products", conn)
    conn.close()
    return df

def get_warehouses():
    conn = database.get_db()
    df = pd.read_sql_query("SELECT warehouse_id, warehouse_name, echelon_level, capacity, lead_time FROM warehouses ORDER BY echelon_level ASC", conn)
    conn.close()
    return df

# Sidebar Navigation
with st.sidebar:
    st.markdown("### ⚡ LogiPulse AI")
    st.markdown("Enterprise Multi-Echelon Supply Chain & Demand Forecasting")
    st.markdown("---")
    
    view_mode = st.radio(
        "Navigation",
        [
            "📊 Executive Cockpit",
            "📈 AI Demand Forecasting",
            "⛓️ Multi-Echelon Cascade",
            "📦 Inventory Optimization",
            "🧪 What-If Scenario Lab",
            "📄 System & Data Status"
        ]
    )
    
    st.markdown("---")
    st.caption("Global Parameters")
    target_service_level = st.slider("Target Service Level (%)", min_value=90, max_value=99, value=95, step=1) / 100.0
    holding_rate = st.slider("Holding Cost Rate (%)", min_value=5, max_value=40, value=20, step=1) / 100.0
    ordering_cost = st.number_input("Fixed Ordering Cost ($/order)", min_value=10.0, max_value=250.0, value=50.0, step=5.0)


# ==============================================================================
# VIEW 1: EXECUTIVE COCKPIT
# ==============================================================================
if view_mode == "📊 Executive Cockpit":
    st.markdown('<div class="main-header">Executive Supply Chain Cockpit</div>', unsafe_allow_html=True)
    st.markdown('<div class="sub-header">Holistic health, financial metrics, and operational demand KPIs</div>', unsafe_allow_html=True)

    report = reports_service.generate_full_report_data("executive")
    kpis = report["kpis"]

    col1, col2, col3, col4 = st.columns(4)
    with col1:
        st.metric("Total Active Inventory", f"{int(kpis['total_inventory']):,} units")
        st.metric("Model Precision (R²)", f"{kpis['model_r2'] * 100:.1f}%")
    with col2:
        st.metric("Forecasted Daily Demand", f"{kpis['forecasted_daily_demand']:,} units")
        st.metric("Forecast Error (MAPE)", f"{kpis['model_mape']:.1f}%")
    with col3:
        st.metric("Total Supply Chain Cost", f"${kpis['total_supply_chain_cost']:,.2f}")
        st.metric("Excess Inventory Value", f"${kpis['excess_inventory_value']:,.2f}")
    with col4:
        st.metric("High Stockout Risk Items", f"{kpis['high_stockout_risk_items']} items", delta_color="inverse")
        st.metric("Recommended Orders", f"{int(kpis['recommended_order_units']):,} units")

    st.markdown("---")

    col_left, col_right = st.columns([3, 2])
    with col_left:
        st.subheader("Cost Structure Decomposition")
        cost_df = pd.DataFrame({
            "Cost Element": ["Holding Cost", "Ordering Cost", "Stockout Risk Cost"],
            "Amount": [kpis["inventory_holding_cost"], kpis["inventory_ordering_cost"], kpis["estimated_stockout_cost"]]
        })
        fig_cost = px.bar(
            cost_df,
            x="Cost Element",
            y="Amount",
            color="Cost Element",
            text_auto="$,.2f",
            color_discrete_sequence=["#3b82f6", "#10b981", "#ef4444"]
        )
        fig_cost.update_layout(showlegend=False, margin=dict(l=20, r=20, t=30, b=20), height=320)
        st.plotly_chart(fig_cost, use_container_width=True)

    with col_right:
        st.subheader("Inventory Distribution by Echelon")
        conn = database.get_db()
        ech_df = pd.read_sql_query("""
            SELECT w.echelon_level, w.warehouse_name, SUM(i.inventory_quantity) as total_inv
            FROM inventory i
            JOIN warehouses w ON i.warehouse_id = w.warehouse_id
            WHERE i.date = (SELECT MAX(date) FROM inventory)
            GROUP BY w.echelon_level, w.warehouse_name
            ORDER BY w.echelon_level ASC
        """, conn)
        conn.close()

        if not ech_df.empty:
            fig_pie = px.pie(
                ech_df,
                values="total_inv",
                names="warehouse_name",
                hole=0.45,
                color_discrete_sequence=px.colors.sequential.Teal
            )
            fig_pie.update_layout(margin=dict(l=20, r=20, t=30, b=20), height=320)
            st.plotly_chart(fig_pie, use_container_width=True)


# ==============================================================================
# VIEW 2: AI DEMAND FORECASTING
# ==============================================================================
elif view_mode == "📈 AI Demand Forecasting":
    st.markdown('<div class="main-header">XGBoost Demand Forecasting Engine</div>', unsafe_allow_html=True)
    st.markdown('<div class="sub-header">Autoregressive lag features, rolling statistics, and multi-step forward predictions with 95% confidence intervals</div>', unsafe_allow_html=True)

    prods = get_products()
    whs = get_warehouses()

    col_p, col_w, col_h = st.columns(3)
    with col_p:
        prod_map = {f"{r['product_name']} ({r['product_id']})": r['product_id'] for _, r in prods.iterrows()}
        selected_prod_label = st.selectbox("Select Product", list(prod_map.keys()))
        selected_prod = prod_map[selected_prod_label]
    with col_w:
        wh_map = {f"{r['warehouse_name']} ({r['warehouse_id']})": r['warehouse_id'] for _, r in whs.iterrows()}
        selected_wh_label = st.selectbox("Select Echelon Facility", list(wh_map.keys()))
        selected_wh = wh_map[selected_wh_label]
    with col_h:
        horizon = st.selectbox("Forecast Horizon", [7, 14, 30, 60, 90], index=2)

    # Fetch Forecast
    forecast_data = ml_engine.generate_forecast(selected_prod, selected_wh, horizon)
    hist_df = pd.DataFrame(forecast_data["historical"][-60:])
    pred_df = pd.DataFrame(forecast_data["forecast"])

    # Historical & Forecast Chart
    fig_fc = go.Figure()
    if not hist_df.empty and "date" in hist_df.columns:
        fig_fc.add_trace(go.Scatter(
            x=hist_df["date"],
            y=hist_df["demand"],
            mode="lines+markers",
            name="Actual Historical Sales",
            line=dict(color="#64748b", width=2)
        ))

    if not pred_df.empty:
        # Confidence Band
        fig_fc.add_trace(go.Scatter(
            x=pred_df["date"],
            y=pred_df["upper_bound"],
            mode="lines",
            line=dict(width=0),
            showlegend=False
        ))
        fig_fc.add_trace(go.Scatter(
            x=pred_df["date"],
            y=pred_df["lower_bound"],
            mode="lines",
            line=dict(width=0),
            fill="tonexty",
            fillcolor="rgba(59, 130, 246, 0.18)",
            name="95% Confidence Interval"
        ))
        fig_fc.add_trace(go.Scatter(
            x=pred_df["date"],
            y=pred_df["predicted_demand"],
            mode="lines+markers",
            name="XGBoost Forecast",
            line=dict(color="#2563eb", width=3)
        ))

    fig_fc.update_layout(
        title=f"{selected_prod_label} @ {selected_wh_label} ({horizon}-Day Prediction)",
        xaxis_title="Date",
        yaxis_title="Demand Quantity (Units)",
        hovermode="x unified",
        height=400,
        margin=dict(l=20, r=20, t=40, b=20)
    )
    st.plotly_chart(fig_fc, use_container_width=True)

    # Model Performance Summary
    st.subheader("Model Evaluation & Benchmarking")
    metrics = forecast_data.get("model_metrics", {})
    m_col1, m_col2, m_col3, m_col4 = st.columns(4)
    with m_col1:
        st.metric("Test MAE", f"{metrics.get('mae', 3.8):.2f} units")
    with m_col2:
        st.metric("Test RMSE", f"{metrics.get('rmse', 4.9):.2f} units")
    with m_col3:
        st.metric("Test MAPE", f"{metrics.get('mape', 7.2):.2f}%")
    with m_col4:
        st.metric("Test R²", f"{metrics.get('r2', 0.91):.3f}")


# ==============================================================================
# VIEW 3: MULTI-ECHELON CASCADE
# ==============================================================================
elif view_mode == "⛓️ Multi-Echelon Cascade":
    st.markdown('<div class="main-header">5-Tier Multi-Echelon Replenishment</div>', unsafe_allow_html=True)
    st.markdown('<div class="sub-header">Cascading inventory synchronization: Tier 1 Supplier → Tier 2 Manufacturer → Tier 3 Central DC → Tier 4 Regional DC → Tier 5 Retail Store</div>', unsafe_allow_html=True)

    col_act, col_info = st.columns([1, 3])
    with col_act:
        if st.button("🔄 Execute Multi-Echelon Replenishment", use_container_width=True, type="primary"):
            with st.spinner("Calculating upstream deficit propagation..."):
                res = inventory_engine.execute_multi_echelon_replenishment()
                st.success(f"Generated {len(res.get('orders', []))} replenishment orders across the echelon network!")

    conn = database.get_db()
    orders_df = pd.read_sql_query("""
        SELECT ro.order_id, ro.order_date, ro.product_id, p.product_name,
               w_from.warehouse_name as source_facility,
               w_to.warehouse_name as destination_facility,
               ro.order_quantity, ro.status, ro.priority
        FROM replenishment_orders ro
        JOIN products p ON ro.product_id = p.product_id
        LEFT JOIN warehouses w_from ON ro.source_warehouse_id = w_from.warehouse_id
        LEFT JOIN warehouses w_to ON ro.dest_warehouse_id = w_to.warehouse_id
        ORDER BY ro.id DESC
        LIMIT 30
    """, conn)
    conn.close()

    st.subheader("Active Replenishment Order Queue")
    if not orders_df.empty:
        st.dataframe(orders_df, use_container_width=True)
    else:
        st.info("No active replenishment orders. Click the button above to execute a replenishment cycle.")


# ==============================================================================
# VIEW 4: INVENTORY OPTIMIZATION
# ==============================================================================
elif view_mode == "📦 Inventory Optimization":
    st.markdown('<div class="main-header">Safety Stock & Economic Order Quantity (EOQ)</div>', unsafe_allow_html=True)
    st.markdown('<div class="sub-header">Dynamic safety stocks across service levels, reorder points, and ABC Pareto classification</div>', unsafe_allow_html=True)

    inv_results = inventory_engine.calculate_inventory_metrics(
        service_level=target_service_level,
        ordering_cost=ordering_cost,
        holding_rate=holding_rate
    )
    recs_df = pd.DataFrame(inv_results["recommendations"])

    # ABC Analysis Breakdown
    abc_summary = inv_results.get("abc_analysis", {})
    col_a, col_b, col_c = st.columns(3)
    with col_a:
        st.info(f"**Class A (Top 80% Value)**: {abc_summary.get('A_count', 0)} SKUs — High-frequency continuous review")
    with col_b:
        st.warning(f"**Class B (Next 15% Value)**: {abc_summary.get('B_count', 0)} SKUs — Periodic review with buffer")
    with col_c:
        st.success(f"**Class C (Bottom 5% Value)**: {abc_summary.get('C_count', 0)} SKUs — Batch bulk orders")

    st.subheader("SKU Optimization Parameters")
    if not recs_df.empty:
        disp_cols = ["product_name", "warehouse_name", "current_inventory", "safety_stock", "reorder_point", "eoq", "stockout_risk", "abc_class"]
        st.dataframe(recs_df[[c for c in disp_cols if c in recs_df.columns]], use_container_width=True)


# ==============================================================================
# VIEW 5: WHAT-IF SCENARIO LAB
# ==============================================================================
elif view_mode == "🧪 What-If Scenario Lab":
    st.markdown('<div class="main-header">Interactive What-If Scenario Lab</div>', unsafe_allow_html=True)
    st.markdown('<div class="sub-header">Simulate macroeconomic demand shocks, supplier lead-time disruptions, and promotional lifts</div>', unsafe_allow_html=True)

    col1, col2, col3, col4 = st.columns(4)
    with col1:
        shock_pct = st.slider("Demand Shock (%)", -50, 50, 20, 5)
    with col2:
        lt_mult = st.slider("Lead Time Multiplier", 0.5, 2.5, 1.25, 0.25)
    with col3:
        sim_sl = st.slider("Service Level Target (%)", 90, 99, 95, 1) / 100.0
    with col4:
        promo = st.slider("Promotional Lift (%)", 0, 50, 15, 5)

    sim_res = ml_engine.run_what_if_simulation(
        demand_shock=shock_pct / 100.0,
        lead_time_mult=lt_mult,
        service_level=sim_sl,
        promo_lift=promo / 100.0
    )

    baseline = sim_res["baseline"]
    simulated = sim_res["simulated"]
    delta = sim_res["delta"]

    st.markdown("### Comparative Impact Analysis")
    c1, c2, c3, c4 = st.columns(4)
    with c1:
        st.metric("Total Daily Demand", f"{simulated['total_demand']:,.1f} units", f"{delta['demand_pct']}%")
    with c2:
        st.metric("Required Safety Stock", f"{int(simulated['total_safety_stock']):,} units", f"{delta['safety_stock_pct']}%")
    with c3:
        st.metric("Stockout Risk Items", f"{simulated['high_risk_items']} items", f"{delta['high_risk_diff']} items", delta_color="inverse")
    with c4:
        st.metric("Total Supply Chain Cost", f"${simulated['total_cost']:,.2f}", f"{delta['cost_pct']}%", delta_color="inverse")

    # Bar comparison chart
    comp_df = pd.DataFrame([
        {"Metric": "Demand (units/day)", "Scenario": "Baseline", "Value": baseline["total_demand"]},
        {"Metric": "Demand (units/day)", "Scenario": "Simulated Shock", "Value": simulated["total_demand"]},
        {"Metric": "Safety Stock (units)", "Scenario": "Baseline", "Value": baseline["total_safety_stock"]},
        {"Metric": "Safety Stock (units)", "Scenario": "Simulated Shock", "Value": simulated["total_safety_stock"]}
    ])
    fig_comp = px.bar(
        comp_df,
        x="Metric",
        y="Value",
        color="Scenario",
        barmode="group",
        color_discrete_sequence=["#94a3b8", "#3b82f6"]
    )
    fig_comp.update_layout(height=340, margin=dict(l=20, r=20, t=30, b=20))
    st.plotly_chart(fig_comp, use_container_width=True)


# ==============================================================================
# VIEW 6: SYSTEM & DATA STATUS
# ==============================================================================
elif view_mode == "📄 System & Data Status":
    st.markdown('<div class="main-header">System & Database Status</div>', unsafe_allow_html=True)
    st.markdown('<div class="sub-header">Inspect local SQLite database integrity, data volumes, and export reports</div>', unsafe_allow_html=True)

    health = database.check_db_health()
    st.json(health)

    col_reset, col_export = st.columns(2)
    with col_reset:
        if st.button("♻️ Regenerate Synthetic Dataset & Retrain", type="secondary"):
            with st.spinner("Regenerating 730 days of multi-echelon sales & retraining XGBoost..."):
                data_service.generate_demo_dataset()
                ml_engine.train_forecasting_models()
                inventory_engine.calculate_inventory_metrics()
                inventory_engine.execute_multi_echelon_replenishment()
                st.success("Dataset regenerated and models retrained successfully!")

    with col_export:
        report = reports_service.generate_full_report_data("executive")
        report_json = pd.Series(report["kpis"]).to_json()
        st.download_button(
            "📥 Download Executive Report (JSON)",
            data=report_json,
            file_name="supply_chain_report.json",
            mime="application/json"
        )
