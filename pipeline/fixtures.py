"""Offline data with hand-labeled titles and synthetic images."""
import hashlib
from pathlib import Path

from PIL import Image, ImageDraw

from .io import load_json


def sample_titles(directory):
    return load_json(Path(directory) / "labels.json")


def rows(directory):
    examples = sample_titles(directory)
    for line in ("men", "women"):
        case = [example for example in examples if example["line"] == line]
        for n in range(36):
            index = n % len(case)
            example = case[index]
            source = f"sample-{line}-{n % 12 + 1}"
            platform_id = n + 100
            url = f"https://example.invalid/{source}/{platform_id}"
            yield {
                "id": f"{source}:{platform_id}", "source": source, "line": line,
                "brand": f"Sample {line} {n % 12 + 1}", "title": f"{example['title']} {n + 1}",
                "url": url, "images": [f"{url}.jpg"], "_type": example.get("type", ""),
                "_color": example.get("colorOption", ""),
                "price": {"amount": 35 + n * 4, "compareAt": 45 + n * 4, "currency": "EUR"},
                "available": True,
            }


def image(row):
    color = tuple(hashlib.sha256(row["id"].encode()).digest()[:3])
    thumb = Image.new("RGB", (192, 230), "#e8e4de")
    draw = ImageDraw.Draw(thumb)
    draw.polygon([(43, 42), (73, 29), (119, 29), (149, 42), (164, 77), (139, 94), (130, 77),
                  (130, 194), (62, 194), (62, 77), (53, 94), (28, 77)], fill=color)
    return thumb, row["images"][0], True
