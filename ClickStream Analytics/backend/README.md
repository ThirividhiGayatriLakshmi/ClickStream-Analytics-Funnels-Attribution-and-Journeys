# Clickstream Analytics Backend (FastAPI + PyMongo)

## Quick Start

```bash
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env
python scripts/init_db.py
uvicorn app.main:app --reload
```

## API Endpoint Groups

- **Auth**: `POST /api/auth/register`, `POST /api/auth/login`, `GET /api/auth/me`
- **Dashboard**: `GET /api/dashboard/overview`, `GET /api/dashboard/events`, `GET /api/dashboard/revenue`
- **Datasets**: `POST /api/datasets/upload`, `GET /api/datasets`, `GET /api/datasets/{dataset_id}`, `DELETE /api/datasets/{dataset_id}`
- **Funnel**: `GET /api/funnel/overview`, `GET /api/funnel/sequential`, `GET /api/funnel/dropoffs`
- **Journeys**: `GET /api/journeys/{user_id}`, `GET /api/journeys/top-paths`, `GET /api/journeys/transitions`
- **Attribution**: `GET /api/attribution/first-touch`, `GET /api/attribution/last-touch`, `GET /api/attribution/assisted`, `GET /api/attribution/multi-touch`
- **Segmentation**: `POST /api/segmentation/run`, `GET /api/segmentation/overview`, `GET /api/segmentation/customers`
- **Recommendations**: `GET /api/recommendations`
- **Health**: `GET /api/health`

## Tests

```bash
pytest -v
```
