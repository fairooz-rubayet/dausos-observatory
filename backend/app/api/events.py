from fastapi import APIRouter, Query
from app.services.events import list_events, record_event

router = APIRouter(tags=["events"])


@router.get("/events")
def get_events(limit: int = Query(100, ge=1, le=500)):
    return {"events": list_events(limit=limit)}


@router.post("/events/test")
def create_test_event():
    # Safe convenience endpoint for local UI testing; no secrets.
    ev = record_event("test_event", "Manual test event created from UI/API.", severity="info", source="ui", details={"test": True})
    return {"ok": True, "event": ev}
