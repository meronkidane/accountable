"""The FastAPI app. `uvicorn backend.main:app` serves it."""

from fastapi import FastAPI
from pydantic import BaseModel
from datetime import date

from backend.core import errors, settings
from backend.core.clock import today
from backend.core.db import make_engine, metadata
from backend.sales import activities, contacts, dashboard, deals, organizations, pipeline, search, timeline


class Health(BaseModel):
    status: str
    today: date


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable", version="0.1.0")
    path = settings.db_path()
    is_new = not path.exists()
    engine = make_engine(path)
    metadata.create_all(engine)
    if is_new:
        from backend.seed import reset

        reset(engine, "sample")
    app.state.engine = engine

    errors.install(app)

    @app.get("/api/health", response_model=Health, tags=["health"])
    def health():
        return {"status": "ok", "today": today()}

    for module in (dashboard, activities, search, organizations, contacts, deals, timeline, pipeline):
        app.include_router(module.router)

    if settings.test_mode():
        from backend import test_mode

        app.include_router(test_mode.router)
    return app


def openapi_app() -> FastAPI:
    """The app without touching any database, for writing the schema."""
    app = FastAPI(title="Accountable", version="0.1.0")
    errors.install(app)

    @app.get("/api/health", response_model=Health, tags=["health"])
    def health():
        return {"status": "ok", "today": today()}

    for module in (dashboard, activities, search, organizations, contacts, deals, timeline, pipeline):
        app.include_router(module.router)
    return app


def __getattr__(name: str):
    # `uvicorn backend.main:app` builds the app on first use, so importing this module has no side effects.
    if name == "app":
        global app
        app = create_app()
        return app
    raise AttributeError(name)
