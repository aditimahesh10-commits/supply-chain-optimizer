import io
import re
import json
from datetime import datetime
from typing import Dict, Any, List, Optional
import pandas as pd
import numpy as np
from pypdf import PdfReader
import gemini_service
import config

def analyze_csv(file_bytes: bytes, filename: str) -> Dict[str, Any]:
    """
    Performs deep statistical profiling, anomaly detection, categorical frequency,
    distribution histograms, and supply chain schema verification for uploaded CSVs.
    """
    try:
        df = pd.read_csv(io.BytesIO(file_bytes))
    except Exception as e:
        # Try latin1 or separator fallback
        try:
            df = pd.read_csv(io.BytesIO(file_bytes), encoding="latin1")
        except Exception:
            raise ValueError(f"Unable to parse CSV file: {str(e)}")

    if df.empty:
        raise ValueError("The uploaded CSV file is empty.")

    total_rows = len(df)
    total_cols = len(df.columns)
    col_names = list(df.columns)

    # 1. Column Type Inference & Missingness
    col_profiles = []
    numeric_cols = []
    categorical_cols = []
    datetime_cols = []

    for col in col_names:
        s = df[col]
        missing_count = int(s.isna().sum())
        missing_pct = round((missing_count / total_rows) * 100, 1)
        unique_count = int(s.nunique(dropna=True))

        col_type = "text"
        if pd.api.types.is_numeric_dtype(s):
            col_type = "numeric"
            numeric_cols.append(col)
        elif pd.api.types.is_datetime64_any_dtype(s):
            col_type = "datetime"
            datetime_cols.append(col)
        else:
            # Check if parseable as date
            sample_non_null = s.dropna().head(10).astype(str)
            date_matches = sum(1 for v in sample_non_null if re.match(r"^\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}", v))
            if date_matches >= 7 and len(sample_non_null) > 0:
                col_type = "datetime"
                datetime_cols.append(col)
            elif unique_count <= max(20, total_rows * 0.1):
                col_type = "categorical"
                categorical_cols.append(col)
            else:
                col_type = "text"

        col_profiles.append({
            "name": col,
            "type": col_type,
            "missing_count": missing_count,
            "missing_pct": missing_pct,
            "unique_count": unique_count
        })

    # 2. Detailed Numeric Statistics & IQR Outlier Detection
    numeric_stats = []
    all_outliers = []
    histograms = {}

    for col in numeric_cols:
        s = df[col].dropna()
        if s.empty:
            continue

        q1 = float(s.quantile(0.25))
        q2 = float(s.median())
        q3 = float(s.quantile(0.75))
        iqr = q3 - q1
        lower_bound = q1 - 1.5 * iqr
        upper_bound = q3 + 1.5 * iqr

        outlier_mask = (df[col] < lower_bound) | (df[col] > upper_bound)
        outlier_count = int(outlier_mask.sum())

        if outlier_count > 0:
            outlier_rows = df[outlier_mask].head(5).to_dict(orient="records")
            for r in outlier_rows:
                all_outliers.append({
                    "column": col,
                    "value": float(r[col]),
                    "expected_range": f"{round(lower_bound, 1)} to {round(upper_bound, 1)}",
                    "row_sample": {k: str(v) for k, v in r.items() if k != col and pd.notna(v)}
                })

        numeric_stats.append({
            "column": col,
            "mean": round(float(s.mean()), 2),
            "median": round(q2, 2),
            "std": round(float(s.std()), 2) if len(s) > 1 else 0.0,
            "min": round(float(s.min()), 2),
            "max": round(float(s.max()), 2),
            "sum": round(float(s.sum()), 2),
            "q1": round(q1, 2),
            "q3": round(q3, 2),
            "outlier_count": outlier_count,
            "outlier_pct": round((outlier_count / total_rows) * 100, 1)
        })

        # Histogram data (10 bins)
        if len(s) >= 5:
            counts, bin_edges = np.histogram(s, bins=10)
            histograms[col] = [{
                "bin": f"{round(bin_edges[i], 1)} - {round(bin_edges[i+1], 1)}",
                "count": int(counts[i])
            } for i in range(len(counts))]

    # 3. Categorical Frequencies
    categorical_breakdowns = {}
    for col in categorical_cols[:3]:
        val_counts = df[col].value_counts(dropna=False).head(8)
        categorical_breakdowns[col] = [{
            "category": str(k) if pd.notna(k) else "Missing",
            "count": int(v),
            "pct": round((int(v) / total_rows) * 100, 1)
        } for k, v in val_counts.items()]

    # 4. Supply Chain Relevance & Schema Compatibility
    lower_map = {c.lower().replace(" ", "_"): c for c in col_names}
    is_sales_compatible = all(k in lower_map for k in ["date", "product_id", "warehouse_id", "sales_quantity"])
    is_inventory_compatible = all(k in lower_map for k in ["date", "product_id", "warehouse_id", "inventory_quantity"])

    # 5. Intelligent Key Takeaways & Risks
    key_findings = []
    risks_detected = []
    recommendations = []

    # Check for missing values
    total_missing = sum(p["missing_count"] for p in col_profiles)
    if total_missing > 0:
        risks_detected.append(f"Detected {total_missing} missing cells across {sum(1 for p in col_profiles if p['missing_count'] > 0)} columns.")
        recommendations.append("Apply automated imputation or forward-fill before downstream ML inference.")
    else:
        key_findings.append("Data completeness is 100% with zero null or empty cells.")

    # Check for outliers
    total_outliers = sum(n["outlier_count"] for n in numeric_stats)
    if total_outliers > 0:
        risks_detected.append(f"Detected {total_outliers} statistical outliers using IQR filtering across numeric series.")
        recommendations.append("Audit extreme spikes to determine if they represent legitimate promotional events or sensor/entry anomalies.")
    else:
        key_findings.append("Numeric attributes exhibit normal variance with no severe IQR outliers.")

    if is_sales_compatible:
        key_findings.append("Dataset adheres to operational multi-echelon sales schema (Date, Product_ID, Warehouse_ID, Sales_Quantity).")
        recommendations.append("Dataset can be imported directly into the live forecasting model.")

    # Primary metric highlights
    if numeric_stats:
        top_metric = max(numeric_stats, key=lambda x: x["sum"])
        key_findings.append(f"Aggregate volume for '{top_metric['column']}' is {top_metric['sum']:,.0f} (Mean: {top_metric['mean']}, Max: {top_metric['max']}).")

    return {
        "file_type": "csv",
        "filename": filename,
        "summary": {
            "total_rows": total_rows,
            "total_columns": total_cols,
            "numeric_columns_count": len(numeric_cols),
            "categorical_columns_count": len(categorical_cols),
            "datetime_columns_count": len(datetime_cols),
            "total_outliers": total_outliers,
            "total_missing": total_missing,
            "is_sales_compatible": is_sales_compatible,
            "is_inventory_compatible": is_inventory_compatible
        },
        "column_profiles": col_profiles,
        "numeric_statistics": numeric_stats,
        "categorical_breakdowns": categorical_breakdowns,
        "histograms": histograms,
        "outliers_sample": all_outliers[:10],
        "key_findings": key_findings,
        "risks_detected": risks_detected,
        "recommendations": recommendations,
        "data_preview": df.head(50).fillna("").to_dict(orient="records")
    }

def analyze_pdf(file_bytes: bytes, filename: str) -> Dict[str, Any]:
    """
    Extracts text, parses tabular lines, detects supply chain entities (POs, SKUs,
    costs, dates, quantities), flags logistics risks, and generates executive takeaways.
    """
    try:
        reader = PdfReader(io.BytesIO(file_bytes))
    except Exception as e:
        raise ValueError(f"Unable to read PDF file: {str(e)}")

    total_pages = len(reader.pages)
    if total_pages == 0:
        raise ValueError("The uploaded PDF has zero pages.")

    full_text = ""
    pages_text = []
    for i, page in enumerate(reader.pages):
        t = page.extract_text() or ""
        pages_text.append({"page": i + 1, "text": t})
        full_text += f"\n--- PAGE {i+1} ---\n" + t

    # 1. Entity Extraction via Regex
    # Currency amounts ($1,234.56)
    amounts = re.findall(r"\$\s*([0-9]{1,3}(?:,[0-9]{3})*(?:\.[0-9]{2})?)", full_text)
    num_amounts = [float(a.replace(",", "")) for a in amounts if a.replace(",", "").replace(".", "").isdigit()]

    # Purchase Orders & Invoices
    po_matches = re.findall(r"\b(?:PO|ORD|INV|SO|BOL)[-#\s]?[A-Z0-9-]{4,15}\b", full_text, re.IGNORECASE)
    unique_pos = list(dict.fromkeys([p.upper() for p in po_matches]))

    # Dates
    dates_found = re.findall(r"\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}[/-]\d{1,2}[/-]\d{2,4}|(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2},?\s+\d{4})\b", full_text, re.IGNORECASE)
    unique_dates = list(dict.fromkeys(dates_found))

    # SKUs / Products
    skus_found = re.findall(r"\b(?:P[1-9]\d{2}|SKU[-_]?[A-Z0-9]{3,8}|ITEM[-_]?[A-Z0-9]{3,8})\b", full_text, re.IGNORECASE)
    unique_skus = list(dict.fromkeys([s.upper() for s in skus_found]))

    # Quantities
    qty_matches = re.findall(r"\b(\d{1,6})\s*(?:units?|pcs?|items?|cartons?|pallets?|boxes?|cases?|pkgs?)\b", full_text, re.IGNORECASE)
    quantities = [int(q) for q in qty_matches]

    # Supply Chain Facilities / Nodes mentioned
    facilities = re.findall(r"\b(?:SUP-GLOBAL|MFR-CENTRAL|CW-01|RW-EAST|RW-WEST|RET-NY01|RET-LA01|Warehouse|Depot|Plant|Factory|Port|Hub|Terminal)\b", full_text, re.IGNORECASE)
    unique_facilities = list(dict.fromkeys([f.upper() for f in facilities]))

    # 2. Risk & Delay Term Detection
    risk_keywords = {
        "delay": "Fulfillment Delay / Shipment Lead Time Lag",
        "late": "Late Delivery Schedule",
        "shortage": "Component / Material Shortage",
        "stockout": "Inventory Stockout Event",
        "backorder": "Backordered Quantities",
        "damaged": "Damaged In-Transit Freight",
        "penalty": "Contractual Penalty / Fee",
        "customs": "Customs Port Hold / Clearance Delay",
        "disruption": "Supply Chain Network Disruption",
        "force majeure": "Force Majeure Operational Event",
        "congestion": "Port / Yard Congestion"
    }

    detected_risks = []
    for kw, desc in risk_keywords.items():
        count = len(re.findall(rf"\b{kw}[a-z]*\b", full_text, re.IGNORECASE))
        if count > 0:
            detected_risks.append({
                "keyword": kw,
                "description": desc,
                "occurrences": count,
                "severity": "High" if count >= 3 or kw in ["stockout", "shortage", "penalty"] else "Medium"
            })

    # 3. Tabular Text Extraction Heuristic
    table_rows = []
    lines = full_text.splitlines()
    for line in lines:
        line_clean = line.strip()
        # If line contains 3+ separated tokens with at least one number and one currency or SKU
        tokens = re.split(r"\s{2,}|\t|\|", line_clean)
        if len(tokens) >= 3 and any(re.search(r"\d", t) for t in tokens):
            table_rows.append({"columns": tokens[:6]})

    # 4. Summary Aggregates
    total_val = sum(num_amounts) if num_amounts else 0.0
    total_units = sum(quantities) if quantities else 0

    key_findings = []
    if unique_pos:
        key_findings.append(f"Identified Reference Orders/POs: {', '.join(unique_pos[:5])}.")
    if total_val > 0:
        key_findings.append(f"Total Monetary Amount Extracted: ${total_val:,.2f} across {len(num_amounts)} line amounts.")
    if unique_skus:
        key_findings.append(f"Referenced SKUs: {', '.join(unique_skus[:8])}.")
    if total_units > 0:
        key_findings.append(f"Quantified Physical Volume: {total_units:,} units.")

    recommendations = []
    if detected_risks:
        recommendations.append(f"Review flagged operational risk terms ({len(detected_risks)} detected) to mitigate potential supplier disruption.")
    else:
        key_findings.append("Document exhibits clean fulfillment tone with zero critical supply chain disruption keywords.")

    recommendations.append("Cross-reference extracted purchase orders against current replenishment records in the database.")

    # 5. Optional Google Gemini GenAI Multimodal / Deep Text Augmentation
    gemini_intel = None
    powered_by = "Local Heuristic Engine (Configure GEMINI_API_KEY in Settings for GenAI)"
    try:
        gemini_intel = gemini_service.analyze_document_with_gemini(full_text, filename)
        if gemini_intel:
            powered_by = gemini_intel.get("powered_by", "Google Gemini AI")
            if "strategic_recommendations" in gemini_intel and gemini_intel["strategic_recommendations"]:
                recommendations = gemini_intel["strategic_recommendations"] + recommendations
            if "summary" in gemini_intel and gemini_intel["summary"].get("executive_summary"):
                key_findings.insert(0, f"AI Executive Summary: {gemini_intel['summary']['executive_summary']}")
    except Exception as err:
        print(f"Non-fatal Gemini analysis error: {err}")

    return {
        "file_type": "pdf",
        "filename": filename,
        "powered_by": powered_by,
        "summary": {
            "total_pages": total_pages,
            "character_count": len(full_text),
            "word_count": len(full_text.split()),
            "total_amount_extracted": round(total_val, 2),
            "orders_found_count": len(unique_pos),
            "skus_found_count": len(unique_skus),
            "dates_found_count": len(unique_dates),
            "risk_flags_count": len(detected_risks)
        },
        "extracted_entities": {
            "purchase_orders": unique_pos,
            "skus": unique_skus,
            "dates": unique_dates[:10],
            "facilities": unique_facilities,
            "currency_amounts": [round(a, 2) for a in num_amounts[:15]]
        },
        "risk_analysis": detected_risks,
        "key_findings": key_findings,
        "recommendations": recommendations,
        "extracted_table_rows": table_rows[:30],
        "pages_preview": pages_text,
        "gemini_intelligence": gemini_intel
    }
