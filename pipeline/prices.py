"""Refresh static price files and persist a rolling history of observations."""
import argparse
import json
from concurrent.futures import ThreadPoolExecutor
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

from filelock import FileLock

from .discovery import discover, sources_from
from .io import json_bytes, load_json, write_file
from .net import Fetcher

LINES = ("men", "women")
STATE = Path("pipeline/state")
OUT = Path("web/data")


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")


def crawl(sources):
    fetcher = Fetcher()

    def get(source):
        return discover(source, fetcher)

    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(pool.map(get, sources))
    rows = {item["id"]: item for products, _ in results for item in products}
    statuses = {source["id"]: result[1] for source, result in zip(sources, results)}
    return rows, statuses, fetcher


def read_history(state):
    path = state / "price_history.jsonl"
    if not path.exists():
        return {}
    with path.open(encoding="utf-8") as stream:
        return {key: events for line in stream if line.strip() for key, events in [json.loads(line)]}


def update_history(history, observed, timestamp, excluded):
    day = timestamp[:10]
    cutoff = (date.fromisoformat(day) - timedelta(days=29)).isoformat()
    result = {
        key: [[max(start, cutoff), end, currency, amount] for start, end, currency, amount in events if end >= cutoff]
        for key, events in history.items() if key.split(":")[0] not in excluded
    }
    for key, row in observed.items():
        if row["source"] in excluded or row.get("_removed"):
            continue
        price = row["price"]
        events = result.setdefault(key, [])
        if events and events[-1][2:] == [price["currency"], price["amount"]]:
            events[-1][1] = max(events[-1][1], day)
        else:
            events.append([day, day, price["currency"], price["amount"]])
    return {key: events for key, events in result.items() if events}


def write_history(state, history):
    content = b"".join(json_bytes([key, events]) for key, events in sorted(history.items()))
    write_file(state / "price_history.jsonl", content)


def price_payload(rows, observed, history, timestamp, excluded, previous=None):
    prior = (previous or {}).get("items", {})
    items = {}
    for row in rows:
        key = row["id"]
        if row["source"] in excluded:
            continue
        current = observed.get(key)
        previous_item = prior.get(key)
        if current:
            price, available = current["price"], current["available"]
        elif previous_item:
            price = {**row["price"], "amount": previous_item["amount"], "compareAt": previous_item["compareAt"]}
            available = previous_item["available"]
        else:
            price, available = row["price"], row["available"]
        amounts = [event[3] for event in history.get(key, ()) if event[2] == price["currency"]]
        items[key] = {"amount": price["amount"], "compareAt": price["compareAt"],
                      "available": available, "low30": min(amounts, default=None)}
    return {"checkedAt": timestamp, "items": items}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--line", choices=(*LINES, "all"), required=True)
    parser.add_argument("--sources", type=Path, default=Path("pipeline/sources.yaml"))
    parser.add_argument("--out", type=Path, default=OUT)
    parser.add_argument("--state", type=Path, default=STATE)
    parser.add_argument("--observations", type=Path, help="Reuse a successful build's observations without crawling again")
    args = parser.parse_args()
    args.state.mkdir(parents=True, exist_ok=True)
    with FileLock(args.state / ".run.lock", timeout=0):
        refresh(parser, args)


def refresh(parser, args):
    lines = LINES if args.line == "all" else (args.line,)
    index = load_json(args.out / "index.json")
    if not index:
        parser.error("build a catalog first")
    if not all(line in index["lines"] for line in lines):
        parser.error("requested catalog lines must be built first")
    sources = sources_from(args.sources)
    excluded = {source["id"] for source in sources if source["optOut"]}
    if args.observations:
        cached = load_json(args.observations)
        observed, timestamp = cached["items"], cached["checkedAt"]
        if index["generatedAt"] != timestamp:
            parser.error("observations belong to a different build")
    else:
        active = [source for source in sources if source["line"] in {*lines, "unisex"}]
        observed, statuses, _ = crawl(active)
        for key, value in statuses.items():
            print(f"{key}: {value['status']} ({value['count']}) {value['detail']}")
        if not any(result["status"] == "ok" for result in statuses.values()):
            parser.error("all configured sources failed")
        timestamp = now()
    catalogs = {line: load_json(args.out / line / "catalog.json") for line in lines}
    ids = {row["id"] for catalog in catalogs.values() for row in catalog}
    history = update_history(read_history(args.state), {key: observed[key] for key in ids & observed.keys()},
                             timestamp, excluded)
    for line, catalog in catalogs.items():
        folder = args.out / line
        previous = load_json(folder / "prices.json")
        payload = price_payload(catalog, observed, history, timestamp, excluded, previous)
        write_file(folder / "prices.json", json_bytes(payload))
    write_history(args.state, history)


if __name__ == "__main__":
    main()
