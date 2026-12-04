"""The three error shapes of spec 3.5, and the handlers that produce them."""

from typing import Any

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse


class NotFound(Exception):
    def __init__(self, kind: str):
        self.detail = f"That {kind} doesn't exist. It may have been deleted."


class Blocked(Exception):
    """409: something is in the way. Blockers are dicts of kind, id and name."""

    def __init__(self, detail: str, blockers: list[dict[str, Any]]):
        self.detail = detail
        self.blockers = blockers


class Invalid(Exception):
    """422: the input isn't valid. Errors are plain words, keyed by field."""

    def __init__(self, errors: dict[str, str], detail: str | None = None):
        self.errors = errors
        self.detail = detail or next(iter(errors.values()))


LABELS = {
    "name": "a name",
    "organization_id": "an organization",
    "contact_id": "a main contact",
    "deal_id": "a deal",
    "description": "a description",
    "stage": "a stage",
    "status": "a status",
    "type": "a type",
    "value": "a value",
    "probability": "a probability",
    "close_date": "a close date",
    "occurred_at": "when it happened",
    "follow_up_date": "a follow-up date",
    "lost_reason": "a lost reason",
    "email": "an email address",
}


def _plain(field: str, err: dict[str, Any]) -> str:
    kind = err.get("type", "")
    ctx = err.get("ctx") or {}
    label = LABELS.get(field, field.replace("_", " "))
    word = label.split(" ", 1)[-1] if label.startswith(("a ", "an ")) else label
    word = word[0].upper() + word[1:]
    if field == "email" and kind not in ("missing",):
        return "Enter an email address such as name@example.com."
    if kind == "value_error":
        message = str(ctx.get("error", err.get("msg", "")))
        return message.removeprefix("Value error, ")
    if kind in ("missing", "string_too_short", "too_short") or (kind.endswith("_type") and err.get("input") in (None, "")):
        return f"Enter {label}." if field not in ("organization_id", "contact_id", "stage", "status", "type", "lost_reason", "deal_id") else f"Choose {label}."
    if kind in ("string_too_long", "too_long"):
        return f"{word} must be {ctx.get('max_length'):,} characters or fewer."
    if kind in ("greater_than_equal", "less_than_equal"):
        if field == "probability":
            return "Probability must be between 0% and 100%."
        if field == "value":
            return "Value must be between $0 and $100,000,000."
        return f"{word} is out of range."
    if kind in ("int_parsing", "int_type", "int_from_float"):
        return f"{word} must be a whole number."
    if kind.startswith("date") or kind.startswith("datetime"):
        return f"Enter {label} as a date."
    if kind in ("literal_error", "enum"):
        return f"Choose {label}."
    return f"Check {label}."


def validation_errors(exc: RequestValidationError) -> dict[str, str]:
    errors: dict[str, str] = {}
    for err in exc.errors():
        loc = [str(part) for part in err.get("loc", ()) if part not in ("body", "query", "path")]
        field = loc[0] if loc else "request"
        errors.setdefault(field, _plain(field, err))
    return errors


def install(app: FastAPI) -> None:
    @app.exception_handler(NotFound)
    async def _not_found(_: Request, exc: NotFound):
        return JSONResponse({"detail": exc.detail}, status_code=404)

    @app.exception_handler(Blocked)
    async def _blocked(_: Request, exc: Blocked):
        return JSONResponse({"detail": exc.detail, "blockers": exc.blockers}, status_code=409)

    @app.exception_handler(Invalid)
    async def _invalid(_: Request, exc: Invalid):
        return JSONResponse({"detail": exc.detail, "errors": exc.errors}, status_code=422)

    @app.exception_handler(RequestValidationError)
    async def _request_invalid(_: Request, exc: RequestValidationError):
        errors = validation_errors(exc)
        return JSONResponse({"detail": next(iter(errors.values())), "errors": errors}, status_code=422)
