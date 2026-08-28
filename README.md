# LogiPulse AI: Demand Forecasting & Inventory Optimization in a Multi-Echelon Supply Chain using XGBoost

An enterprise-grade, decision-support platform designed for academic capstone/major projects and real-world supply chain optimization.

---

## 🌟 Key Features

1. **AI Demand Forecasting (XGBoost 3.4)**
   - Autoregressive feature engineering with lag demands (1, 2, 3, 7, 14, 28 days), rolling statistics (7, 14, 28 days), calendar attributes, and promotional indicators.
   - Chronological 70/15/15 train/val/test split avoiding data leakage.
   - Baseline benchmark comparison (Naive, Moving Average, Linear Regression vs. XGBoost) with MAE, RMSE, safe MAPE, and $R^2$.
   - Forward forecasting horizons: 7, 14, 30, 60, and 90 days with 95% confidence intervals.
   - Model explainability waterfall decomposition of key demand drivers.

2. **Multi-Echelon Inventory Optimization**
   - Dynamic Safety Stock ($SS = Z 	imes \sigma_d 	imes \sqrt{L}$) across 90%–99% service levels.
   - Reorder Point ($ROP = d_{	ext{daily}} 	imes L + SS$) and Economic Order Quantity (EOQ).
   - ABC Pareto Analysis with cumulative consumption curves.
   - Financial cost modeling (Holding, Ordering, Stockout Risk, Total Supply Chain Cost).

3. **Cascading Multi-Echelon Replenishment Engine**
   - 5-Tier hierarchical network: **Supplier → Manufacturer → Central Warehouse → Regional Warehouse → Retail Store**.
   - Recursive upstream deficit propagation with visual cascade trace logging and capacity constraints.

4. **Interactive What-If Scenario Simulation**
   - Real-time adjustment of demand shocks (±50%), lead time changes, service levels, and promotion lifts with Before vs. After comparative delta analytics.

5. **Document & Data Analyzer (PDF & CSV Support)**
   - **PDF Manifests**: Parses purchase orders, bills of lading, and freight invoices using `pypdf`, extracting PO numbers, SKUs, monetary amounts, and flagging logistics risk keywords.
   - **CSV Datasets**: In-depth tabular profiling, IQR-based anomaly/outlier detection, and 1-click database ingestion.

6. **11 Enterprise Analytics Views with Role-Based Access Control (RBAC)**
   - 1-click role switcher between **Admin** and **Analyst** modes.
   - Executive Cockpit with 8 KPI cards, dynamic intelligent alerts, and 8 interactive charts.
   - Printable PDF/CSV audit reports.

---

## 🚀 Quick Start (Local Run)

### Prerequisites
- Python 3.10+
- Node.js 18+ (only needed if building frontend from source)

### Installation & Run

1. Clone or navigate to the project directory:
   ```bash
   cd supply-chain-optimizer
   ```

2. Install Python dependencies:
   ```bash
   pip install -r requirements.txt
   ```

3. Launch the application:
   ```bash
   python run.py
   ```

4. Open your browser at:
   ```
   http://127.0.0.1:8000
   ```

### Default Credentials
- **Admin**: `admin@supplychain.ai` / `admin123`
- **Analyst**: `analyst@supplychain.ai` / `analyst123`

---

## 🌐 Publishing to Cloud (Free & Production Options)

### Option 1: Deploy with Docker (Recommended)
Build and run the multi-stage Docker container locally or on any cloud server:
```bash
docker build -t supply-chain-optimizer .
docker run -p 8000:8000 supply-chain-optimizer
```

Or using Docker Compose:
```bash
docker-compose up -d
```

### Option 2: Render.com (Free 1-Click Deploy)
1. Push this repository to GitHub.
2. Go to [Render.com](https://render.com) and click **New Web Service**.
3. Connect your GitHub repository.
4. Select **Docker** environment (or Python using the included `render.yaml`).
5. Click **Create Web Service**. Your live URL will be active in minutes.

### Option 3: Railway.app / Koyeb
1. Connect your GitHub repository to [Railway.app](https://railway.app).
2. Railway will automatically detect the `Dockerfile` or `Procfile` and deploy the service.

### Option 4: Instant Public URL with Cloudflare Tunnel or Ngrok (No Cloud Account Needed)
To share your running local application with a professor or team immediately:
```bash
# Using Cloudflare Tunnel (Free, no login required):
npx cloudflared tunnel --url http://127.0.0.1:8000

# Or using Ngrok:
ngrok http 8000
```
This will generate a secure public HTTPS URL (e.g. `https://random-subdomain.trycloudflare.com`) accessible from any device or phone worldwide!

---

## 📁 Repository Structure

```
supply-chain-optimizer/
├── backend/
│   ├── main.py               # FastAPI application & route endpoints
│   ├── database.py           # SQLite relational schemas & connection pool
│   ├── ml_engine.py          # XGBoost feature engineering, training & forecasting
│   ├── inventory_engine.py   # Multi-echelon safety stock, ROP, EOQ & cascade
│   ├── doc_analyzer.py       # PDF & CSV parsing, entity extraction & anomaly detection
│   ├── data_service.py       # Data ingestion, profiling & demo telemetry generator
│   ├── reports_service.py    # Structured report generation
│   ├── auth.py               # Authentication & RBAC role guards
│   └── models.py             # Pydantic schemas & DTOs
├── frontend/
│   ├── src/
│   │   ├── components/       # Navbar, Sidebar, KPICard, StatusBadge
│   │   ├── views/            # 11 interactive full-page views
│   │   ├── api.js            # Centralized API client
│   │   └── App.jsx           # Main application shell
│   ├── dist/                 # Production static bundle served by FastAPI
│   └── package.json
├── data/                     # SQLite database & trained XGBoost models
├── Dockerfile                # Multi-stage production container
├── docker-compose.yml        # Docker orchestration file
├── requirements.txt          # Python dependencies
├── run.py                    # Root entrypoint launcher
└── README.md                 # Complete documentation
```
