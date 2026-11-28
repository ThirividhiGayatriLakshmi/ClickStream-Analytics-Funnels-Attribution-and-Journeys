# Clickstream Analytics: Funnels, Attribution and Customer Journeys

An enterprise-grade full-stack e-commerce clickstream analytics platform built with **React.js (Vite + Tailwind CSS + Recharts)**, **FastAPI (Python + Pandas + NumPy + Scikit-learn)**, and **MongoDB (`clickstream_analytics`)**.

## Architecture

```text
ClickStream Analytics/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI entrypoint, CORS, middleware, health check
│   │   ├── config.py            # Environment-driven settings (Pydantic)
│   │   ├── database.py          # PyMongo client & index initialization (12+ collections)
│   │   ├── models/              # Collection constants & domain definitions
│   │   ├── schemas/             # Pydantic request/response contracts
│   │   ├── middleware/          # JWT authentication & RBAC (admin / analyst)
│   │   ├── routers/             # REST API endpoints (/api/auth, /dashboard, /datasets, ...)
│   │   ├── services/            # Preprocessing, funnel, journey, attribution, segmentation, recommendations
│   │   └── utils/               # Security (bcrypt + PyJWT), logging
│   ├── scripts/init_db.py       # MongoDB index & default admin initializer
│   ├── tests/                   # Pytest API, database, preprocessing & analytics tests
│   ├── requirements.txt
│   └── .env.example
├── frontend/
│   ├── src/
│   │   ├── components/          # Layout, KpiCard, DataTable, SankeyFlow, ConfirmModal, ProtectedRoute
│   │   ├── context/             # AuthContext, ThemeContext
│   │   ├── pages/               # Login, Register, Dashboard, Datasets, Funnel, Journeys, Attribution, Segmentation, Recommendations
│   │   ├── services/api.js      # Axios client with JWT interceptor
│   │   └── test/                # Vitest + React Testing Library component tests
│   ├── package.json
│   └── .env.example
└── docker-compose.yml           # Local MongoDB 7.0 container
```

## Database Initialization (MongoDB)

1. Start MongoDB locally (`mongod`), via Docker (`docker compose up -d`), or configure a **MongoDB Atlas** connection string in `backend/.env`:
   ```env
   MONGODB_URI=mongodb://localhost:27017
   MONGODB_DB_NAME=clickstream_analytics
   ```
2. Initialize indexes across all 12 collections (`users`, `products`, `orders`, `order_items`, `events`, `reviews`, `datasets`, `customer_features`, `customer_segments`, `analytics_results`, `recommendations`, `audit_logs`) plus `auth_users`:
   ```bash
   cd backend
   python scripts/init_db.py
   ```

## Backend Setup & Execution

```bash
cd backend
python -m venv venv
# Windows PowerShell:
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
uvicorn app.main:app --reload --port 8000
```

Interactive Swagger UI is available at `http://localhost:8000/docs`.

## Frontend Setup & Execution

```bash
cd frontend
npm install
copy .env.example .env
npm run dev
```

Open `http://localhost:5173`.

## Running Tests

- **Backend (Pytest)**:
  ```bash
  cd backend
  pytest -v
  ```
- **Frontend (Vitest + Build)**:
  ```bash
  cd frontend
  npm test
  npm run build
  ```

## Analytical Metric Definitions

- **Funnel Analysis**: Explicitly separates **Independent Distinct-User Participation** (`view`, `wishlist`, `cart`, `purchase`) from **Chronological Sequential Progression** (`View -> Cart -> Purchase` and pairwise `View -> Wishlist`, `View -> Cart`, `Cart -> Purchase`).
- **Attribution**: Computes **First-Touch**, **Last-Touch**, **Assisted**, **Linear Multi-Touch**, and **Position-Based (40/20/40)** descriptive touchpoint credits across pre-purchase journeys, clearly distinguished from causal marketing lift.
- **Segmentation**: Supports deterministic behavioral segmentation (`High Value Customer`, `Potential Customer`, `Browser`, `Low Engagement`) and optional **K-Means clustering** (`scikit-learn`) with **Silhouette Score**, **Davies-Bouldin Index**, and **Calinski-Harabasz Index** validation metrics.
