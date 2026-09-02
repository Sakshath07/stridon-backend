"""
Client-side resource usage reporting.

Some of the resources STRIDON depends on are called straight from the browser
and never touch this backend — Groq, Gemini (browser key), Firebase Auth,
Firestore reads. The admin dashboard would show those as permanently idle
without a way for the frontend to say "I just used this". That's this
endpoint.

Deliberately unauthenticated: it's called by every signed-in student's
browser, so gating it would mean shipping another credential to the client —
the exact mistake the admin login rewrite removed. The blast radius is kept
small instead: the only accepted values are the fixed keys in
RESOURCE_CATALOG, the only effect is incrementing a counter, and nothing here
reads or returns user data. Worst case someone inflates a usage number.
"""

import os
import sys
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel

sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from usage import RESOURCE_KEYS, record_usage

router = APIRouter()


class UsageEvent(BaseModel):
    resource: str
    ok: bool = True


@router.post("/usage", tags=["System"])
def report_usage(event: UsageEvent):
    if event.resource not in RESOURCE_KEYS:
        raise HTTPException(status_code=400, detail=f"Unknown resource '{event.resource}'.")
    record_usage(event.resource, event.ok)
    return {"recorded": True}
