"""Farthest-point selection with color and category coverage."""
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageOps

from ._upstream import unit_vector


def pick(rows, vectors, available, limit=24):
    candidates = [
        i for i, row in enumerate(rows)
        if row["available"] and row["id"] in available and row["attrs"]["category"] not in {"outfit", "unknown"}
    ]
    if not candidates:
        return []
    matrix = np.asarray([unit_vector(vectors[i]) for i in candidates])
    center = unit_vector(matrix.mean(axis=0))
    distance = 1 - matrix @ center if center is not None else np.ones(len(candidates))
    brands, categories, colors = Counter(), set(), set()
    selected, used = [], set()
    for _ in range(limit):
        scores = []
        for n, i in enumerate(candidates):
            row = rows[i]
            if n in used or brands[row["brand"].casefold()] >= 3:
                continue
            category, color = row["attrs"]["category"], row["attrs"]["color"]
            score = (
                float(distance[n]) + 0.35 * (category != "unknown" and category not in categories)
                + 0.20 * (color != "unknown" and color not in colors)
                + 0.12 * row.get("imagesCors", False)
            )
            scores.append((score, -n))
        if not scores:
            break
        n = -max(scores)[1]
        item = rows[candidates[n]]
        selected.append(item["id"])
        used.add(n)
        brands[item["brand"].casefold()] += 1
        categories.add(item["attrs"]["category"])
        colors.add(item["attrs"]["color"])
        to_seed = 1 - matrix @ matrix[n]
        distance = to_seed if len(selected) == 1 else np.minimum(distance, to_seed)
    return selected


def contact_sheet(ids, images, destination):
    width, height, columns = 190, 195, 6
    canvas = Image.new("RGB", (columns * width, 4 * height), "#e8e4de")
    draw = ImageDraw.Draw(canvas)
    for n, product_id in enumerate(ids):
        x, y = (n % columns) * width, (n // columns) * height
        image = ImageOps.contain(images[product_id], (width - 10, height - 23))
        canvas.paste(image, (x + (width - image.width) // 2, y + 3))
        draw.text((x + 5, y + height - 17), f"{n + 1}. {product_id.split(':')[0][:24]}", fill="#27231f")
    destination = Path(destination)
    destination.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(destination, format="JPEG", quality=86)
