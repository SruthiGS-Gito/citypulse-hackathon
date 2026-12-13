"""Style/theme tags: every tag shown must cite a source that docs/SOURCES.md lists."""

from __future__ import annotations

import re
from pathlib import Path

from app import content

SOURCES_MD = Path(__file__).resolve().parents[2] / "docs" / "SOURCES.md"


def test_every_tag_cites_a_listed_source():
    text = SOURCES_MD.read_text(encoding="utf-8")
    listed = set(re.findall(r"^\| (S\d+)(?: / S\d+)? \|", text, re.M)) | set(
        re.findall(r"^\| S\d+ / (S\d+) \|", text, re.M)
    )
    items = content._from_file()
    assert any(a.tags for a in items)
    for a in items:
        assert 1 <= len(a.tags) <= 3, a.id
        for t in a.tags:
            assert t.source in listed, (a.id, t.label, t.source)
            assert t.source in a.sources, (a.id, t.source)


def test_tag_section_quotes_each_tag_label():
    """The tag table in SOURCES.md names every label the data uses (no unlisted tags)."""
    text = SOURCES_MD.read_text(encoding="utf-8")
    section = text.split("## Style / theme tags", 1)[1]
    for a in content._from_file():
        for t in a.tags:
            assert t.label in section, t.label


def test_tags_survive_the_mongo_round_trip():
    a = next(x for x in content._from_file() if x.tags)
    assert content.from_mongo(content.to_mongo(a)).tags == a.tags


def test_old_documents_without_tags_still_load():
    a = content._from_file()[0]
    doc = content.to_mongo(a)
    doc.pop("tags")
    assert content.from_mongo(doc).tags == []
