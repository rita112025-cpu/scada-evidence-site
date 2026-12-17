"""Validate data/evidence-cards.json (standard library only).

Usage:
    python tools/validate_cards.py [path/to/evidence-cards.json]

Exit code 0 = valid, 1 = errors found.

Checks:
- required top-level keys and per-card fields are present and non-empty
- card ids are unique; category ids exist
- every card cites at least one source, and every source ref exists
- status is in allowed_status (secondary sources must never be PASS/FAIL/CONFIRMED)
- redaction guard: no Windows drive paths or currency amounts in card text
"""
import json
import re
import sys
from pathlib import Path

REQUIRED_TOP = ["dataset", "intro", "tier_rule", "categories", "allowed_status", "sources", "cards"]
REQUIRED_CARD = ["id", "category", "title", "content", "source_verdict", "status",
                 "applies_when", "limits", "sources"]
FORBIDDEN_STATUS = {"PASS", "FAIL", "CONFIRMED"}
DRIVE_PATH = re.compile(r"\b[A-Za-z]:\\")
MONEY = re.compile(r"\$\s?\d|NT\$|新台幣|\d[\d,]*\s?(萬元|元)")


def card_text(card):
    parts = [card.get("title", ""), card.get("content", ""), card.get("source_verdict", ""),
             card.get("applies_when", ""), card.get("next_action", "")]
    parts += card.get("limits", [])
    for v in card.get("values", []):
        parts += [v.get("item", ""), v.get("value", ""), v.get("condition", "")]
    for s in card.get("sources", []):
        parts += [s.get("locator", ""), s.get("cited_original", "")]
    return "\n".join(parts)


def validate(data):
    errors = []
    for key in REQUIRED_TOP:
        if not data.get(key):
            errors.append(f"top-level: missing or empty '{key}'")
    if errors:
        return errors

    allowed = set(data["allowed_status"])
    bad_allowed = allowed & FORBIDDEN_STATUS
    if bad_allowed:
        errors.append(f"allowed_status must not include {sorted(bad_allowed)}")
    categories = {c["id"] for c in data["categories"]}
    source_ids = {s["id"] for s in data["sources"]}
    seen = set()

    for i, card in enumerate(data["cards"]):
        cid = card.get("id", f"#{i}")
        for key in REQUIRED_CARD:
            if not card.get(key):
                errors.append(f"{cid}: missing or empty '{key}'")
        if cid in seen:
            errors.append(f"{cid}: duplicate id")
        seen.add(cid)
        if card.get("category") not in categories:
            errors.append(f"{cid}: unknown category '{card.get('category')}'")
        if card.get("status") not in allowed:
            errors.append(f"{cid}: status '{card.get('status')}' not in allowed_status")
        for s in card.get("sources", []):
            if s.get("ref") not in source_ids:
                errors.append(f"{cid}: unknown source ref '{s.get('ref')}'")
            if not s.get("locator"):
                errors.append(f"{cid}: source '{s.get('ref')}' has no locator")
        text = card_text(card)
        if DRIVE_PATH.search(text):
            errors.append(f"{cid}: contains a local drive path")
        if MONEY.search(text):
            errors.append(f"{cid}: contains a currency amount")
    return errors


def main():
    path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).resolve().parent.parent / "data" / "evidence-cards.json"
    data = json.loads(path.read_text(encoding="utf-8"))
    errors = validate(data)
    if errors:
        print(f"FAIL {path}: {len(errors)} error(s)")
        for e in errors:
            print("  -", e)
        return 1
    counts = {}
    for c in data["cards"]:
        counts[c["category"]] = counts.get(c["category"], 0) + 1
    print(f"OK {path}: {len(data['cards'])} cards {counts}, {len(data['sources'])} sources")
    return 0


if __name__ == "__main__":
    sys.exit(main())
