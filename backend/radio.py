"""Radio stations: any user can create a station and go live from a studio, like a live stream.

A live station broadcasts what the host is playing (track + start time, so listeners can sync) and a live chat.
Audio itself plays through each listener's own Spotify; the backend only coordinates.

Collections
  radio_stations   - {station_id, owner_id, owner_name, owner_image, name, description, genre, color, created_at,
                      live, live_title, live_started_at, now_playing, queue, total_listeners}
  radio_listeners  - {station_id, user_id, seen_at}   (heartbeat; "listening" = seen in the last 30 s)
  radio_chat       - {station_id, msg_id, user_id, display_name, text, at}
"""
import time
import uuid
from datetime import datetime, timezone
from typing import List, Optional

from fastapi import APIRouter, Header, HTTPException, Query
from pydantic import BaseModel, Field

from database import db
from friends import resolve_user_id

router = APIRouter(prefix="/radio")

LISTENER_WINDOW_S = 30
GENRES = {"Pop", "Hip-Hop", "Rock", "Electronic", "R&B", "Latin", "Jazz", "Chill", "Indie", "Talk", "Other"}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


async def _uid(authorization: Optional[str]) -> str:
    if not authorization:
        raise HTTPException(status_code=401, detail="Missing bearer token")
    token = authorization.replace("Bearer ", "") if authorization.startswith("Bearer ") else authorization
    return await resolve_user_id(token)


class StationIn(BaseModel):
    name: str = Field(min_length=2, max_length=40)
    description: str = Field(default="", max_length=240)
    genre: str = "Other"
    color: str = "#B026FF"
    display_name: Optional[str] = None
    profile_image: Optional[str] = None


class StationPatch(BaseModel):
    name: Optional[str] = Field(default=None, min_length=2, max_length=40)
    description: Optional[str] = Field(default=None, max_length=240)
    genre: Optional[str] = None
    color: Optional[str] = None


class GoLiveIn(BaseModel):
    title: str = Field(min_length=1, max_length=80)


class TrackIn(BaseModel):
    track_uri: str
    name: str
    artist: Optional[str] = None
    album_cover: Optional[str] = None
    duration_ms: Optional[int] = None


class NowPlayingIn(BaseModel):
    track: Optional[TrackIn] = None  # None = silence / talk break


class QueueIn(BaseModel):
    queue: List[TrackIn] = Field(default_factory=list, max_length=50)


class ChatIn(BaseModel):
    text: str = Field(min_length=1, max_length=300)
    display_name: Optional[str] = None


async def _listener_count(station_id: str) -> int:
    return await db.radio_listeners.count_documents(
        {"station_id": station_id, "seen_at": {"$gte": time.time() - LISTENER_WINDOW_S}}
    )


async def _public(doc: dict) -> dict:
    out = {k: v for k, v in doc.items() if k != "_id"}
    out["listeners"] = await _listener_count(doc["station_id"]) if doc.get("live") else 0
    return out


async def _owned(station_id: str, uid: str) -> dict:
    doc = await db.radio_stations.find_one({"station_id": station_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Station not found")
    if doc["owner_id"] != uid:
        raise HTTPException(status_code=403, detail="Not your station")
    return doc


@router.post("/stations")
async def create_station(body: StationIn, authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    if await db.radio_stations.count_documents({"owner_id": uid}) >= 5:
        raise HTTPException(status_code=400, detail="You can have up to 5 stations")
    doc = {
        "station_id": uuid.uuid4().hex[:12],
        "owner_id": uid,
        "owner_name": body.display_name or uid,
        "owner_image": body.profile_image or "",
        "name": body.name.strip(),
        "description": body.description.strip(),
        "genre": body.genre if body.genre in GENRES else "Other",
        "color": body.color if len(body.color) == 7 and body.color.startswith("#") else "#B026FF",
        "created_at": now_iso(),
        "live": False,
        "live_title": "",
        "live_started_at": None,
        "now_playing": None,
        "queue": [],
        "total_listeners": 0,
    }
    await db.radio_stations.insert_one(dict(doc))
    return await _public(doc)


@router.get("/stations")
async def list_stations(authorization: Optional[str] = Header(None), live_only: bool = Query(False)):
    await _uid(authorization)
    query = {"live": True} if live_only else {}
    docs = await db.radio_stations.find(query).sort([("live", -1), ("live_started_at", -1), ("created_at", -1)]).to_list(100)
    return {"stations": [await _public(d) for d in docs]}


@router.get("/stations/mine")
async def my_stations(authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    docs = await db.radio_stations.find({"owner_id": uid}).sort("created_at", -1).to_list(10)
    return {"stations": [await _public(d) for d in docs]}


@router.get("/stations/{station_id}")
async def get_station(station_id: str, authorization: Optional[str] = Header(None)):
    await _uid(authorization)
    doc = await db.radio_stations.find_one({"station_id": station_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Station not found")
    return await _public(doc)


@router.patch("/stations/{station_id}")
async def update_station(station_id: str, body: StationPatch, authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    await _owned(station_id, uid)
    changes = {k: v for k, v in body.model_dump().items() if v is not None}
    if "genre" in changes and changes["genre"] not in GENRES:
        changes["genre"] = "Other"
    if changes:
        await db.radio_stations.update_one({"station_id": station_id}, {"$set": changes})
    return await _public(await db.radio_stations.find_one({"station_id": station_id}))


@router.delete("/stations/{station_id}")
async def delete_station(station_id: str, authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    await _owned(station_id, uid)
    await db.radio_stations.delete_one({"station_id": station_id})
    await db.radio_listeners.delete_many({"station_id": station_id})
    await db.radio_chat.delete_many({"station_id": station_id})
    return {"ok": True}


@router.post("/stations/{station_id}/go-live")
async def go_live(station_id: str, body: GoLiveIn, authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    await _owned(station_id, uid)
    await db.radio_chat.delete_many({"station_id": station_id})
    await db.radio_stations.update_one(
        {"station_id": station_id},
        {"$set": {"live": True, "live_title": body.title.strip(), "live_started_at": time.time(), "now_playing": None}},
    )
    return await _public(await db.radio_stations.find_one({"station_id": station_id}))


@router.post("/stations/{station_id}/end")
async def end_stream(station_id: str, authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    doc = await _owned(station_id, uid)
    listeners = await _listener_count(station_id)
    await db.radio_stations.update_one(
        {"station_id": station_id},
        {"$set": {"live": False, "now_playing": None, "live_started_at": None}, "$inc": {"total_listeners": 0}},
    )
    await db.radio_listeners.delete_many({"station_id": station_id})
    return {
        "ok": True,
        "duration_s": int(time.time() - doc["live_started_at"]) if doc.get("live_started_at") else 0,
        "listeners_at_end": listeners,
    }


@router.post("/stations/{station_id}/now-playing")
async def set_now_playing(station_id: str, body: NowPlayingIn, authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    doc = await _owned(station_id, uid)
    if not doc.get("live"):
        raise HTTPException(status_code=409, detail="Station is not live")
    np = None
    if body.track:
        np = body.track.model_dump()
        np["started_at"] = time.time()
    await db.radio_stations.update_one({"station_id": station_id}, {"$set": {"now_playing": np}})
    return {"now_playing": np}


@router.put("/stations/{station_id}/queue")
async def set_queue(station_id: str, body: QueueIn, authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    await _owned(station_id, uid)
    await db.radio_stations.update_one({"station_id": station_id}, {"$set": {"queue": [t.model_dump() for t in body.queue]}})
    return {"ok": True}


@router.post("/stations/{station_id}/tune")
async def tune(station_id: str, authorization: Optional[str] = Header(None)):
    """Listener heartbeat; returns the station state (now playing, server time for sync, listener count)."""
    uid = await _uid(authorization)
    doc = await db.radio_stations.find_one({"station_id": station_id})
    if not doc:
        raise HTTPException(status_code=404, detail="Station not found")
    if doc.get("live") and doc["owner_id"] != uid:
        await db.radio_listeners.update_one(
            {"station_id": station_id, "user_id": uid}, {"$set": {"seen_at": time.time()}}, upsert=True
        )
    out = await _public(doc)
    out["server_time"] = time.time()
    return out


@router.post("/stations/{station_id}/leave")
async def leave(station_id: str, authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    await db.radio_listeners.delete_many({"station_id": station_id, "user_id": uid})
    return {"ok": True}


@router.post("/stations/{station_id}/chat")
async def post_chat(station_id: str, body: ChatIn, authorization: Optional[str] = Header(None)):
    uid = await _uid(authorization)
    doc = await db.radio_stations.find_one({"station_id": station_id})
    if not doc or not doc.get("live"):
        raise HTTPException(status_code=409, detail="Station is not live")
    msg = {
        "station_id": station_id,
        "msg_id": uuid.uuid4().hex[:10],
        "user_id": uid,
        "display_name": body.display_name or uid,
        "is_host": uid == doc["owner_id"],
        "text": body.text.strip(),
        "at": time.time(),
    }
    await db.radio_chat.insert_one(dict(msg))
    msg.pop("_id", None)
    return msg


@router.get("/stations/{station_id}/chat")
async def get_chat(station_id: str, since: float = Query(0), authorization: Optional[str] = Header(None)):
    await _uid(authorization)
    docs = await db.radio_chat.find({"station_id": station_id, "at": {"$gt": since}}).sort("at", 1).to_list(100)
    for d in docs:
        d.pop("_id", None)
    return {"messages": docs}
