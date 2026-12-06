"""Build v2 static merchandise data from public sources or offline fixtures."""
import argparse
import gzip
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from pathlib import Path
from time import perf_counter

import numpy as np
from filelock import FileLock

from . import fixtures as offline
from .discovery import sources_from
from .embed import (
    DIM, FIXTURE_ID, MODEL_ID, FashionEncoder, FixtureEncoder, accepts_quantization, batched,
    quantization_audit, quantize,
)
from .images import fetch_image
from .io import json_bytes, load_json, write_file
from .labeling import classify_apparel, is_wearable, labels, text_rejection
from .prices import LINES, OUT, STATE, crawl, now, price_payload, read_history, update_history, write_history
from .seeds import contact_sheet, pick
from .validate import validate_line


def load_existing(out, lines, model_id):
    existing = {}
    index = load_json(out / "index.json")
    if not index:
        return {}, {}
    if index["model"] != {"id": model_id, "dim": DIM, "quant": "int8"}:
        raise ValueError("Existing output uses another model; choose a different output directory")
    for line in lines:
        if line not in index["lines"]:
            continue
        data = index["lines"][line]
        rows = load_json(out / data["catalog"])
        payload = np.frombuffer((out / data["embeddings"]).read_bytes(), dtype=np.int8).reshape((-1, DIM))
        if len(payload) != len(rows):
            raise ValueError(f"{line}: current data is inconsistent")
        existing.update((row["id"], (row, vector)) for row, vector in zip(rows, payload))
    return existing, index["lines"]


def keep_existing(existing, observed, configured, timestamp, fixture):
    newer = {}
    cutoff = (date.fromisoformat(timestamp[:10]) - timedelta(days=14)).isoformat()
    for key, (row, vector) in existing.items():
        current = observed.get(key)
        if not fixture and row["source"] not in configured:
            continue
        if current:
            if not current.get("_removed"):
                newer[key] = ({**row, "price": current["price"], "available": current["available"],
                               "lastSeen": timestamp[:10]}, vector)
        elif row["lastSeen"] > cutoff:
            newer[key] = (row, vector)
    return newer


def write_rejections(debug, rejected):
    report = b"".join(json_bytes({"id": key, "line": row["line"], "title": row["title"], "reason": reason})
                      for key, (row, reason) in sorted(rejected.items()))
    write_file(debug / "debug" / "rejected.jsonl", report)


def assemble(lines, observed, existing, fetch, timestamp, fixture, rejected):
    day = timestamp[:10]
    encoded, pictures, originals, quantized = {}, {}, {k: [] for k in lines}, {k: [] for k in lines}
    candidates = [
        row for key, row in sorted(observed.items())
        if key not in existing and key not in rejected and row["available"] and not row.get("_removed")
        and row["line"] in {*lines, "unisex"}
    ]
    broken = {}
    if not candidates:
        return encoded, pictures, {}, broken
    encoder = None

    def download(row):
        return row, fetch(row, alternatives=True)

    print(f"Checking images for {len(candidates)} new in-stock products", flush=True)
    with ThreadPoolExecutor(max_workers=12) as pool:
        for batch in batched(pool.map(download, candidates), 16):
            ready = []
            for row, picture in batch:
                if picture:
                    ready.append((row, picture[0]))
                    pictures[row["id"]] = picture
                else:
                    source = row["source"]
                    broken[source] = broken.get(source, 0) + 1
            if not ready:
                continue
            if encoder is None:
                encoder = FixtureEncoder() if fixture else FashionEncoder()
            for (row, _), vector in zip(ready, encoder.encode(ready)):
                result, reason = classify_apparel(row, vector, encoder.prototypes, encoder.scale)
                if reason:
                    rejected[row["id"]] = (row, reason)
                    continue
                line, attrs, conf = result
                if line not in lines:
                    continue
                _, url, cors = pictures[row["id"]]
                if url != row["images"][0]:
                    row = {**row, "images": [url, *(image for image in row["images"] if image != url)]}
                catalog = {key: value for key, value in row.items() if not key.startswith("_")}
                catalog.update(line=line, attrs=attrs, conf=conf, firstSeen=day, lastSeen=day)
                if cors:
                    catalog["imagesCors"] = True
                binary = quantize(vector)
                encoded[row["id"]] = (catalog, binary)
                originals[line].append(vector)
                quantized[line].append(binary)
            print(f"Encoded {len(encoded)} new catalog products", flush=True)
    audits = {line: quantization_audit(originals[line], quantized[line]) for line in lines}
    return encoded, pictures, audits, broken


def get_seeds(rows, vectors, pictures, fetch):
    available = {row["id"] for row in rows}
    by_id = {row["id"]: row for row in rows}
    while True:
        ids = pick(rows, vectors, available)
        pending = [key for key in ids if key not in pictures]
        if not pending:
            return ids
        for key in pending:
            row = by_id[key]
            result = fetch(row, alternatives=False)
            if result:
                pictures[key] = result
                if result[2]:
                    row["imagesCors"] = True
                elif "imagesCors" in row:
                    row.pop("imagesCors")
            else:
                available.discard(key)


def build(lines, sources, out, state, debug, fixture_dir=None):
    start = perf_counter()
    model_id = FIXTURE_ID if fixture_dir else MODEL_ID
    previous, seen_lines = load_existing(out, lines, model_id)
    if fixture_dir:
        observed = {row["id"]: row for row in offline.rows(fixture_dir) if row["line"] in lines}
        statuses = {}
        configured, excluded = set(), set()

        def fetch(row, *, alternatives):
            return offline.image(row)
    else:
        source_map = {source["id"]: source for source in sources}
        configured = {key for key, source in source_map.items() if not source["optOut"]}
        excluded = set(source_map) - configured
        active = [source for source in sources if source["line"] in {*lines, "unisex"}]
        observed, statuses, fetcher = crawl(active)
        for key, value in statuses.items():
            print(f"{key}: {value['status']} ({value['count']}) {value['detail']}", flush=True)

        def fetch(row, *, alternatives):
            return fetch_image(row, source_map[row["source"]], fetcher, alternatives=alternatives)
    timestamp = now()
    if not fixture_dir and not any(value["status"] == "ok" for value in statuses.values()):
        write_file(debug / "build-summary.json", json_bytes({"sources": statuses, "error": "all configured sources failed"}))
        raise RuntimeError("All configured sources failed")
    rejected = {}
    for key, row in observed.items():
        reason = text_rejection(row)
        if reason:
            rejected[key] = (row, reason)
    reusable = {}
    for key, (row, vector) in previous.items():
        if key in rejected:
            continue
        if row["source"] in excluded:
            rejected[key] = (row, "source excluded")
        elif is_wearable(row):
            reusable[key] = (row, vector)
        elif not observed.get(key, {}).get("available"):
            rejected[key] = (row, text_rejection(row) or "no confirmed garment category")
    kept = keep_existing(reusable, observed, configured, timestamp, fixture_dir)
    new, pictures, audits, broken = assemble(lines, observed, reusable, fetch, timestamp, fixture_dir, rejected)
    write_rejections(debug, rejected)
    for line, audit in audits.items():
        if not accepts_quantization(audit):
            raise RuntimeError(f"{line}: quantization audit failed: {audit}")
    final = {**kept, **new}
    history = {key: events for key, events in read_history(state).items() if key not in rejected}
    history = update_history(history, {key: observed[key] for key in final.keys() & observed.keys()}, timestamp, excluded)
    outputs = {}
    stats = {}
    index = {
        "schema": 2, "generatedAt": timestamp,
        "model": {"id": model_id, "dim": DIM, "quant": "int8"},
        "lines": dict(seen_lines), "labels": "labels.json",
    }
    for line in lines:
        rows, vectors = [], []
        for _, (row, vector) in sorted(final.items()):
            if row["line"] == line:
                rows.append(row)
                vectors.append(vector)
        if not rows:
            raise RuntimeError(f"No usable rows for {line}")
        data = b"".join(vector.tobytes() for vector in vectors)
        chosen = get_seeds(rows, vectors, pictures, fetch)
        seeds = {"ids": chosen, "method": "farthest-point", "generatedAt": timestamp}
        prices = price_payload(rows, observed, history, timestamp, excluded)
        validate_line(line, rows, data, seeds, prices)
        blobs = {
            "catalog": ("catalog.json", json_bytes(rows)), "embeddings": ("embeddings.bin", data),
            "seeds": ("seeds.json", json_bytes(seeds)), "prices": ("prices.json", json_bytes(prices)),
        }
        paths = {key: f"{line}/{name}" for key, (name, _) in blobs.items()}
        outputs.update({paths[key]: blob for key, (_, blob) in blobs.items()})
        index["lines"][line] = {"count": len(rows), **paths}
        contact_sheet(chosen, {key: pictures[key][0] for key in chosen}, debug / f"seeds_{line}.jpg")
        stats[line] = {
            "count": len(rows), "inStock": sum(row["available"] for row in rows),
            "seeds": len(chosen), "corsSeeds": sum(pictures[key][2] for key in chosen),
            "categories": sorted({row["attrs"]["category"] for row in rows if row["id"] in chosen}),
            "colors": sorted({row["attrs"]["color"] for row in rows if row["id"] in chosen}),
            "eurRange": [
                fn((row["price"]["amount"] for row in rows if row["price"]["currency"] == "EUR"), default=None)
                for fn in (min, max)
            ],
            "rawBytes": sum(len(blob) for _, blob in blobs.values()),
            "gzipBytes": sum(len(gzip.compress(blob, mtime=0)) for _, blob in blobs.values()),
            "quantization": audits.get(line),
        }
    for relative, blob in outputs.items():
        write_file(out / relative, blob)
    write_file(out / "labels.json", json_bytes(labels()))
    write_history(state, history)
    write_file(out / "index.json", json_bytes(index))
    write_file(debug / "observations.json", json_bytes({"checkedAt": timestamp, "items": observed}))
    summary = {
        "sources": statuses, "imagesFailed": broken, "line": stats, "encoded": len(new),
        "reused": len(kept), "removed": len(previous) - len(kept), "rejected": len(rejected),
        "seconds": round(perf_counter() - start, 2),
    }
    write_file(debug / "build-summary.json", json_bytes(summary))
    print(json_bytes(summary).decode(), end="", flush=True)
    return summary


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--line", choices=(*LINES, "all"), required=True)
    parser.add_argument("--sources", type=Path, default=Path("pipeline/sources.yaml"))
    parser.add_argument("--out", type=Path)
    parser.add_argument("--state", type=Path)
    parser.add_argument("--debug", type=Path, default=Path("pipeline/out"))
    parser.add_argument("--fixtures", type=Path)
    args = parser.parse_args()
    lines = LINES if args.line == "all" else (args.line,)
    out = args.out or (args.debug / "fixtures" if args.fixtures else OUT)
    state = args.state or (args.debug / "fixtures-state" if args.fixtures else STATE)
    if args.fixtures and (out.resolve() == OUT.resolve() or state.resolve() == STATE.resolve()):
        parser.error("fixture output and history must be separate from public data")
    sources = [] if args.fixtures else sources_from(args.sources)
    debug = args.debug / "fixture-debug" if args.fixtures else args.debug
    state.mkdir(parents=True, exist_ok=True)
    with FileLock(state / ".run.lock", timeout=0):
        build(lines, sources, out, state, debug, args.fixtures)


if __name__ == "__main__":
    main()
