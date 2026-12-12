"""Seed MongoDB from data/attractions.json and data/walks.json. Safe to re-run (upserts).

Run:  cd bff && ../hackathon-env/Scripts/python -m app.seed_mongo

The seed file's static `crowd` values are NOT copied: crowd levels come only from live
(or labelled-simulated) gate scans via the worker.
"""

from __future__ import annotations

import json
from datetime import UTC, datetime

from pymongo import ASCENDING, GEOSPHERE

from app.clients import mongo_db, redis_client
from app.content import ATTRACTIONS, AUDIO_STOPS, CACHE_KEY, DATA_DIR, from_seed_item, to_mongo


def main() -> None:
    db = mongo_db()
    now = datetime.now(UTC)

    raw = json.loads((DATA_DIR / "attractions.json").read_text(encoding="utf-8"))
    attractions = [from_seed_item(i) for i in raw["attractions"]]
    for a in attractions:
        doc = to_mongo(a) | {"updatedAt": now}
        db[ATTRACTIONS].replace_one({"_id": a.id}, doc, upsert=True)
    db[ATTRACTIONS].create_index([("location", GEOSPHERE)])

    walks = json.loads((DATA_DIR / "walks.json").read_text(encoding="utf-8"))
    for stop in walks["stops"]:
        db[AUDIO_STOPS].replace_one({"_id": stop["_id"]}, stop | {"updatedAt": now}, upsert=True)
    db[AUDIO_STOPS].create_index([("walkId", ASCENDING), ("order", ASCENDING)], unique=True)
    db[AUDIO_STOPS].create_index([("location", GEOSPHERE)])

    redis_client().delete(CACHE_KEY)  # cache-aside: drop the old copy after a write
    print(
        f"seeded {db[ATTRACTIONS].count_documents({})} attractions, "
        f"{db[AUDIO_STOPS].count_documents({})} audio stops"
    )


if __name__ == "__main__":
    main()
