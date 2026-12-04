"""POST /api/test/reset, for the end-to-end tests. The app includes it only in test mode."""

from typing import Literal

from fastapi import APIRouter, Request
from pydantic import BaseModel

from backend.seed import reset

router = APIRouter(prefix="/api/test", tags=["test"])


class ResetRequest(BaseModel):
    dataset: Literal["sample", "large", "empty"] = "sample"


@router.post("/reset", status_code=204)
def reset_data(body: ResetRequest, request: Request):
    reset(request.app.state.engine, body.dataset)
