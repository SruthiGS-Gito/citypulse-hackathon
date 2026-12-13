"""Attraction and audio-walk content, read from MongoDB with a Redis cache-aside layer.

Cache-aside: look in Redis first; on a miss read Mongo, then store the result in Redis with
a short TTL. If Redis is down we just read Mongo. Live crowd numbers are NOT cached here:
they come straight from the worker's Redis hashes (app/crowd.py).

CONTENT_SOURCE=file reads data/*.json instead (unit tests / CI without Mongo).
"""

from __future__ import annotations

import json
import logging
from collections.abc import Callable
from functools import lru_cache
from typing import Literal

import redis
from pydantic import BaseModel, ConfigDict, Field

from app import metrics
from app.config import REPO_ROOT, get_settings

log = logging.getLogger("citypulse.content")

CACHE_KEY = "cache:attractions:v1"
CACHE_TTL_SECONDS = 60
DATA_DIR = REPO_ROOT / "data"

ATTRACTIONS = "attractions"
AUDIO_STOPS = "audio_stops"


class Location(BaseModel):
    model_config = ConfigDict(extra="forbid")
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class Tag(BaseModel):
    """A style/theme tag. Shown only because `source` (docs/SOURCES.md) supports it."""

    model_config = ConfigDict(extra="forbid")
    label: str = Field(min_length=1, max_length=40)
    kind: Literal["style", "type", "setting"]
    source: str = Field(pattern=r"^S[0-9]{1,3}$")


class AttractionContent(BaseModel):
    model_config = ConfigDict(extra="forbid")
    id: str = Field(pattern=r"^[a-z0-9-]{1,64}$")
    name: str = Field(min_length=1, max_length=120)
    category: str = Field(min_length=1, max_length=40)
    location: Location
    locationStatus: Literal["VERIFIED_APPROX", "ILLUSTRATIVE"]
    capacity: int = Field(gt=0)
    capacityStatus: Literal["VERIFIED", "ILLUSTRATIVE"]
    dwellMinutes: int = Field(default=45, gt=0, le=600)
    description: str
    descriptionStatus: Literal["PLACEHOLDER", "SOURCED_DRAFT", "HUMAN_REVIEWED"]
    sources: list[str]
    tags: list[Tag] = Field(default_factory=list, max_length=3)


def placeholder_description(name: str, category: str) -> str:
    """No sourced descriptions yet: say only what the seed file already states."""
    return (
        f"{name} ({category}), Thiruvananthapuram district. "
        "Full description pending verification from an official source."
    )


def from_seed_item(item: dict) -> AttractionContent:
    return AttractionContent(
        id=item["id"],
        name=item["name"],
        category=item["category"],
        location=item["location"],
        locationStatus=item["locationStatus"],
        capacity=item["capacity"],
        capacityStatus=item["capacityStatus"],
        dwellMinutes=item.get("dwellMinutes", 45),
        description=item.get("description")
        or placeholder_description(item["name"], item["category"]),
        descriptionStatus=item.get("descriptionStatus", "PLACEHOLDER"),
        sources=item["sources"],
        tags=item.get("tags", []),
    )


def to_mongo(a: AttractionContent) -> dict:
    doc = a.model_dump(exclude={"id", "location"})
    doc["_id"] = a.id
    doc["location"] = {"type": "Point", "coordinates": [a.location.lng, a.location.lat]}
    return doc


def from_mongo(doc: dict) -> AttractionContent:
    lng, lat = doc["location"]["coordinates"]
    fields = {k: v for k, v in doc.items() if k not in ("_id", "location", "updatedAt")}
    return AttractionContent(id=doc["_id"], location={"lat": lat, "lng": lng}, **fields)


@lru_cache(maxsize=1)
def _from_file() -> tuple[AttractionContent, ...]:
    raw = json.loads((DATA_DIR / "attractions.json").read_text(encoding="utf-8"))
    return tuple(from_seed_item(i) for i in raw["attractions"])


def _from_mongo() -> tuple[AttractionContent, ...]:
    from app.clients import mongo_db

    docs = mongo_db()[ATTRACTIONS].find({}).sort("_id", 1)
    return tuple(from_mongo(d) for d in docs)


def load_attractions(
    cache: redis.Redis | None, on_status: Callable[[str], None] | None = None
) -> tuple[AttractionContent, ...]:
    """Cache-aside read. on_status gets HIT (Redis), MISS (read from Mongo) or BYPASS (file)."""
    report = on_status or (lambda _s: None)
    if get_settings().content_source == "file":
        report("BYPASS")
        return _from_file()
    if cache is not None:
        try:
            hit = cache.get(CACHE_KEY)
            if hit:
                metrics.record_cache(cache, {"content": 1}, {})
                report("HIT")
                return tuple(AttractionContent.model_validate(x) for x in json.loads(hit))
            metrics.record_cache(cache, {}, {"content": 1})
        except redis.RedisError:
            log.warning("redis unavailable; reading attractions from mongo")
    report("MISS")
    items = _from_mongo()
    if cache is not None and items:
        try:
            cache.set(
                CACHE_KEY,
                json.dumps([a.model_dump() for a in items]),
                ex=CACHE_TTL_SECONDS,
            )
        except redis.RedisError:
            pass
    return items


# ---------- Audio walk ----------


class AudioStop(BaseModel):
    order: int
    attractionId: str
    title: str
    script: str
    textStatus: str
    lang: str
    fallbackFrom: str | None = Field(
        default=None, description="Set when the requested language wasn't reviewed yet"
    )
    audioUrl: str | None
    voice: dict | None
    location: Location
    locationStatus: str
    sources: list[str]


class Walk(BaseModel):
    id: str
    lang: str
    stops: list[AudioStop]
    version: int


SERVABLE_TEXT = frozenset({"HUMAN_REVIEWED", "MACHINE_TRANSLATED"})


def _stop_view(doc: dict, lang: str) -> AudioStop:
    """Use the requested language if it has text that is HUMAN_REVIEWED or MACHINE_TRANSLATED
    (the latter keeps its status so the app labels it "machine translated, needs review");
    otherwise fall back to English and say so in fallbackFrom."""
    content = doc["content"]
    chosen, fallback = lang, None
    entry = content.get(lang)
    if lang != "en" and (not entry or entry.get("textStatus") not in SERVABLE_TEXT):
        chosen, fallback, entry = "en", lang, content["en"]
    lng, lat = doc["location"]["coordinates"]
    audio = entry.get("audio") or {}
    return AudioStop(
        order=doc["order"],
        attractionId=doc["attractionId"],
        title=entry["title"],
        script=entry["script"],
        textStatus=entry["textStatus"],
        lang=chosen,
        fallbackFrom=fallback,
        audioUrl=audio.get("url"),
        voice=audio.get("voice"),
        location={"lat": lat, "lng": lng},
        locationStatus=doc["locationStatus"],
        sources=doc["sources"],
    )


def load_walk(walk_id: str, lang: str) -> Walk | None:
    if get_settings().content_source == "file":
        raw = json.loads((DATA_DIR / "walks.json").read_text(encoding="utf-8"))
        docs = [s for s in raw["stops"] if s["walkId"] == walk_id]
    else:
        from app.clients import mongo_db

        docs = list(mongo_db()[AUDIO_STOPS].find({"walkId": walk_id}).sort("order", 1))
    if not docs:
        return None
    docs.sort(key=lambda d: d["order"])
    return Walk(
        id=walk_id,
        lang=lang,
        stops=[_stop_view(d, lang) for d in docs],
        version=max(d.get("version", 1) for d in docs),
    )
