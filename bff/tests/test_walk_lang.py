"""Audio walk languages: which text is served for each language (no services needed)."""

import json

from app.content import DATA_DIR, _stop_view


def _stops():
    return json.loads((DATA_DIR / "walks.json").read_text("utf-8"))["stops"]


def test_malayalam_is_served_and_labelled_machine_translated():
    for doc in _stops():
        v = _stop_view(doc, "ml")
        assert v.lang == "ml" and v.fallbackFrom is None
        assert v.textStatus == "MACHINE_TRANSLATED"
        assert v.script and v.script != doc["content"]["en"]["script"]
        assert doc["content"]["ml"]["reviewNote"] == "machine translated, needs review"


def test_hindi_falls_back_to_english_and_says_so():
    for doc in _stops():
        v = _stop_view(doc, "hi")
        assert v.lang == "en" and v.fallbackFrom == "hi"
        assert v.script == doc["content"]["en"]["script"]


def test_unreviewed_draft_status_is_not_served():
    doc = _stops()[0]
    doc["content"]["ml"]["textStatus"] = "MISSING"
    v = _stop_view(doc, "ml")
    assert v.lang == "en" and v.fallbackFrom == "ml"


def test_malayalam_keeps_the_english_numbers():
    """Same facts only: every number in the English script appears in the Malayalam one."""
    import re

    for doc in _stops():
        en_nums = set(re.findall(r"\d[\d,]*", doc["content"]["en"]["script"]))
        ml_nums = set(re.findall(r"\d[\d,]*", doc["content"]["ml"]["script"]))
        assert en_nums <= ml_nums, (doc["attractionId"], en_nums - ml_nums)
