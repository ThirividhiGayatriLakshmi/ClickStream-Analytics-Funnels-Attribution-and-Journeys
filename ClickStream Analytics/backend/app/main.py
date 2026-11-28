import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pymongo.errors import PyMongoError

from app.config import get_settings
from app.database import close_mongo_client, get_db, init_indexes, ping_db
from app.routers import (
    attribution,
    auth,
    dashboard,
    datasets,
    funnel,
    journeys,
    recommendations,
    segmentation,
)
from app.utils.logging_config import setup_logging

settings = get_settings()
setup_logging(settings.log_level)
logger = logging.getLogger("clickstream.main")


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Initialize MongoDB indexes on startup and release client on shutdown."""
    try:
        db_provider = app.dependency_overrides.get(get_db, get_db)
        db = db_provider()
        if ping_db(db):
            init_indexes(db)
        else:
            logger.warning("MongoDB was unreachable at startup; indexes will initialize once available.")
    except Exception as exc:
        logger.warning("Startup database initialization skipped: %s", exc)
    yield
    close_mongo_client()


app = FastAPI(
    title="Clickstream Analytics: Funnels, Attribution and Customer Journeys",
    description="Enterprise e-commerce clickstream analytics REST API built with FastAPI, Pandas, Scikit-learn, and MongoDB.",
    version="1.0.0",
    lifespan=lifespan,
)


@app.middleware("http")
async def security_and_logging_middleware(request: Request, call_next):
    start = time.perf_counter()
    response = await call_next(request)
    elapsed_ms = (time.perf_counter() - start) * 1000.0
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    logger.info(
        "%s %s -> %d (%.1fms)",
        request.method,
        request.url.path,
        response.status_code,
        elapsed_ms,
    )
    return response


app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(PyMongoError)
async def pymongo_exception_handler(request: Request, exc: PyMongoError):
    logger.error("Database error on %s: %s", request.url.path, exc)
    return JSONResponse(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        content={"detail": "Database service error. Please verify MongoDB connectivity."},
    )


@app.get("/api/health", tags=["Health"])
def health_check():
    """Health check endpoint verifying API and MongoDB connectivity."""
    db_ok = ping_db()
    return {
        "status": "healthy" if db_ok else "degraded",
        "database": "connected" if db_ok else "unreachable",
        "database_name": settings.mongodb_db_name,
    }


app.include_router(auth.router)
app.include_router(dashboard.router)
app.include_router(datasets.router)
app.include_router(funnel.router)
app.include_router(journeys.router)
app.include_router(attribution.router)
app.include_router(segmentation.router)
app.include_router(recommendations.router)
