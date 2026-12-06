"""Relabel the published catalog using saved observations and its existing image vectors."""
import argparse
from collections import Counter
from pathlib import Path

from filelock import FileLock

from ._upstream import unit_vector
from .build import load_existing, write_rejections
from .discovery import sources_from
from .embed import MODEL_ID, FashionEncoder
from .io import json_bytes, load_json, write_file
from .labeling import classify_apparel, labels, text_rejection
from .prices import LINES, OUT, STATE, read_history, write_history
from .seeds import pick
from .validate import validate_line


def replay(out, state, debug, observations, sources):
    index = load_json(out / "index.json")
    if not index or set(index["lines"]) != set(LINES):
        raise ValueError("Replay requires a published catalog with both product lines")
    previous, _ = load_existing(out, LINES, MODEL_ID)
    snapshots = sorted((load_json(path) for path in observations), key=lambda doc: doc["checkedAt"])
    if snapshots[-1]["checkedAt"] != index["generatedAt"]:
        raise ValueError("Latest observations must match the published catalog timestamp")
    observed = {key: row for doc in snapshots for key, row in doc["items"].items()}
    allowed = {source["id"] for source in sources if not source["optOut"]}
    encoder = FashionEncoder(local_files_only=True)
    rejected = {}
    report, outputs = {}, {}
    for line, entry in index["lines"].items():
        rows, vectors = [], []
        for key, (row, vector) in previous.items():
            if row["line"] != line:
                continue
            evidence = {**observed.get(key, {}), "title": row["title"], "line": line}
            reason = text_rejection(evidence)
            if not reason and row["source"] not in allowed:
                reason = "source excluded"
            if not reason:
                result, reason = classify_apparel(evidence, unit_vector(vector), encoder.prototypes, encoder.scale)
            if reason:
                rejected[key] = (row, reason)
                continue
            _, attrs, conf = result
            rows.append({**row, "attrs": attrs, "conf": conf})
            vectors.append(vector)
        ids = {row["id"] for row in rows}
        prices = load_json(out / entry["prices"])
        prices["items"] = {key: item for key, item in prices["items"].items() if key in ids}
        seeds = load_json(out / entry["seeds"])
        verified = set(seeds["ids"]) | {row["id"] for row in rows if row.get("imagesCors")}
        seeds["ids"] = pick(rows, vectors, verified)
        payload = b"".join(vector.tobytes() for vector in vectors)
        validate_line(line, rows, payload, seeds, prices, release=True)
        entry["count"] = len(rows)
        outputs.update({entry["catalog"]: json_bytes(rows), entry["embeddings"]: payload,
                        entry["seeds"]: json_bytes(seeds), entry["prices"]: json_bytes(prices)})
        report[line] = {
            "count": len(rows), "inStock": sum(row["available"] for row in rows), "seeds": len(seeds["ids"]),
            "categories": dict(sorted(Counter(row["attrs"]["category"] for row in rows).items())),
        }
    write_rejections(debug, rejected)
    for relative, blob in outputs.items():
        write_file(out / relative, blob)
    write_file(out / index["labels"], json_bytes(labels()))
    history = {key: events for key, events in read_history(state).items()
               if key not in rejected and key.split(":", 1)[0] in allowed
               and not text_rejection(observed.get(key, {}))}
    write_history(state, history)
    write_file(out / "index.json", json_bytes(index))
    summary = {"line": report, "rejected": len(rejected), "previous": len(previous),
               "matchedObservations": len(previous.keys() & observed.keys())}
    write_file(debug / "replay-summary.json", json_bytes(summary))
    print(json_bytes(summary).decode(), end="", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--observations", type=Path, nargs="+", required=True)
    parser.add_argument("--out", type=Path, default=OUT)
    parser.add_argument("--state", type=Path, default=STATE)
    parser.add_argument("--debug", type=Path, default=Path("pipeline/out"))
    parser.add_argument("--sources", type=Path, default=Path("pipeline/sources.yaml"))
    args = parser.parse_args()
    args.state.mkdir(parents=True, exist_ok=True)
    with FileLock(args.state / ".run.lock", timeout=0):
        replay(args.out, args.state, args.debug, args.observations, sources_from(args.sources))
