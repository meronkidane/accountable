import os
from collections.abc import AsyncGenerator, Mapping
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request
from fastapi.concurrency import run_in_threadpool
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.trustedhost import TrustedHostMiddleware
from fastapi.responses import FileResponse, JSONResponse

from accountable import auth, cli, db
from accountable.crm import schemas
from accountable.crm.routers import activities, contacts, dashboard, deals, meta, organizations, search

# Built by npm run build. Served when it's there, as on Render.
FRONTEND = db.ROOT / "frontend" / "dist"


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None]:
    db.prepare_database(cli.fill_sample)
    auth.warm()
    yield
    db.dispose()


def allowed_hosts(environment: Mapping[str, str]) -> list[str]:
    """The local machine, and the service's own onrender.com address when Render names it."""
    render_host = environment.get("RENDER_EXTERNAL_HOSTNAME")
    return ["localhost", "127.0.0.1", *([render_host] if render_host else [])]


def is_api(path: str) -> bool:
    return path == "/api" or path.startswith("/api/")


app = FastAPI(title="Accountable", docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)


# The middleware added last runs first: the host check, then the sign-in, then the JSON-only check.


@app.middleware("http")
async def json_only(request: Request, call_next):
    if request.method in ("POST", "PUT", "PATCH"):
        content_type = request.headers.get("content-type", "").split(";")[0].strip().lower()
        if content_type != "application/json":
            return JSONResponse({"detail": "Send JSON."}, status_code=415)
    return await call_next(request)


@app.middleware("http")
async def signed_in(request: Request, call_next):
    """Every /api address, a missing one included, needs a sign-in before anything else
    is checked, so a signed-out request gets 401 and never a 415, 404 or 422."""
    if is_api(request.url.path):
        try:
            request.state.person = await run_in_threadpool(auth.check, request)
        except auth.SignedOut:
            return JSONResponse({"detail": auth.SIGNED_OUT}, status_code=401, headers={"WWW-Authenticate": "Bearer"})
    return await call_next(request)


# No cross-origin middleware is added, so other websites can't read the replies.
app.add_middleware(TrustedHostMiddleware, allowed_hosts=allowed_hosts(os.environ))


@app.exception_handler(RequestValidationError)
async def invalid_request(request: Request, error: RequestValidationError):
    fields = schemas.field_messages(error.errors())
    return JSONResponse({"detail": "Check the form.", "fields": fields}, status_code=422)


@app.exception_handler(schemas.FieldError)
async def invalid_field(request: Request, error: schemas.FieldError):
    return JSONResponse({"detail": "Check the form.", "fields": error.fields}, status_code=422)


@app.exception_handler(Exception)
async def unexpected_error(request: Request, error: Exception):
    # Always JSON, so the frontend can tell this from the proxy's empty reply
    # when the backend isn't there at all.
    return JSONResponse({"detail": "Something went wrong."}, status_code=500)


for router in (meta, organizations, contacts, deals, activities, dashboard, search):
    app.include_router(router.router, prefix="/api")


ANY_METHOD = ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]


@app.api_route("/api", methods=ANY_METHOD, include_in_schema=False)
@app.api_route("/api/{rest:path}", methods=ANY_METHOD, include_in_schema=False)
def no_such_api_address() -> None:
    """Any /api address no router answers is missing, whatever the method, and never gets the app's page."""
    raise HTTPException(404)


@app.get("/{address:path}", include_in_schema=False)
def frontend(address: str) -> FileResponse:
    """A built file, or the app's page for any other address outside /api, so the
    frontend's own addresses work after a refresh. These need no sign-in, because the
    sign-in screen is part of them."""
    page = FRONTEND / "index.html"
    if not page.is_file():
        raise HTTPException(404)
    built = (FRONTEND / address).resolve()
    if address and built.is_file() and built.is_relative_to(FRONTEND.resolve()):
        return FileResponse(built)
    # Never kept, so a new deploy's page is picked up straight away.
    return FileResponse(page, headers={"Cache-Control": "no-cache"})
