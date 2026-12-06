"""Validate catalog schema and cross-file v2 invariants."""
import argparse
from collections import Counter
from pathlib import Path

from jsonschema import Draft202012Validator, FormatChecker

from .embed import DIM, FIXTURE_ID, MODEL_ID
from .io import load_json
from .labeling import TERMS, is_wearable

SCHEMA_FILE = Path(__file__).with_name("schema") / "catalog.v2.json"


def validate_rows(rows):
    schema = load_json(SCHEMA_FILE)
    Draft202012Validator(schema, format_checker=FormatChecker()).validate(rows)
    for row in rows:
        if not row["id"].startswith(row["source"] + ":") or row["firstSeen"] > row["lastSeen"]:
            raise ValueError(f"invalid identity or dates for {row['id']}")
        if any(value != "unknown" and value not in TERMS[field] for field, value in row["attrs"].items()):
            raise ValueError(f"invalid label for {row['id']}")


def validate_line(line, rows, payload, seeds, prices, *, release=False):
    validate_rows(rows)
    by_id = {row["id"]: row for row in rows}
    if len(by_id) != len(rows) or any(row["line"] != line for row in rows):
        raise ValueError(f"{line}: catalog IDs must be unique and under the correct line")
    if len(payload) != len(rows) * DIM:
        raise ValueError(f"{line}: invalid binary row count")
    if not set(prices["items"]) <= set(by_id) or (release and set(prices["items"]) != set(by_id)):
        raise ValueError(f"{line}: price IDs disagree with the catalog")
    chosen = seeds["ids"]
    if len(set(chosen)) != len(chosen) or len(chosen) > 24 or not set(chosen) <= set(by_id):
        raise ValueError(f"{line}: invalid seed IDs")
    if any(not by_id[key]["available"] or not is_wearable(by_id[key]) for key in chosen):
        raise ValueError(f"{line}: seed eligibility failure")
    if any(not is_wearable(row) for row in rows):
        raise ValueError(f"{line}: catalog contains a product without a wearable category")
    if max(Counter(by_id[key]["brand"].casefold() for key in chosen).values(), default=0) > 3:
        raise ValueError(f"{line}: too many seeds per brand")
    if release and (len(chosen) != 24 or sum(row["available"] for row in rows) < 300):
        raise ValueError(f"{line}: release needs 24 seeds and at least 300 in-stock products")


def validate_output(root, release):
    index = load_json(root / "index.json")
    model = index["model"]
    if index["schema"] != 2 or model["dim"] != DIM or model["quant"] != "int8":
        raise ValueError("invalid index")
    if model["id"] not in ({MODEL_ID} if release else {MODEL_ID, FIXTURE_ID}):
        raise ValueError("invalid model for this validation mode")
    if release and set(index["lines"]) != {"men", "women"}:
        raise ValueError("expected two published lines")
    labels = load_json(root / index["labels"])
    if not labels or set(labels) != set(TERMS):
        raise ValueError("missing labels")
    for line, entry in index["lines"].items():
        rows = load_json(root / entry["catalog"])
        if entry["count"] != len(rows):
            raise ValueError(f"{line}: index count disagrees with catalog")
        validate_line(line, rows, (root / entry["embeddings"]).read_bytes(),
                      load_json(root / entry["seeds"]), load_json(root / entry["prices"]), release=release)
        print(f"{line}: {len(rows)} catalog rows validated")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", type=Path, default=Path("web/data"))
    parser.add_argument("--release", action="store_true")
    args = parser.parse_args()
    validate_output(args.out, args.release)
