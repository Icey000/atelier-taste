import json
import tempfile
import unittest
from pathlib import Path
from unittest.mock import Mock, patch

import numpy as np

from pipeline.build import build, keep_existing
from pipeline.discovery import discover, shopify_products, structured
from pipeline.embed import DIM, FixtureEncoder
from pipeline.fixtures import image, rows, sample_titles
from pipeline.io import load_json
from pipeline.labeling import PROMPTS, classify
from pipeline.net import Fetcher, Reply, SourceIssue
from pipeline.prices import price_payload, update_history
from pipeline.validate import validate_output

FIXTURES = Path(__file__).with_name("fixtures")
SOURCE = {
    "id": "sample-store", "brand": "Sample Store", "url": "https://shop.example.invalid",
    "currency": "EUR", "maxItems": 30, "optOut": False, "line": "women",
}


class LabelTests(unittest.TestCase):
    def test_title_and_catalog_metadata_regression(self):
        category, color = 0, 0
        for example in sample_titles(FIXTURES):
            product = {"title": example["title"], "line": example["line"],
                       "_type": example.get("type", ""), "_color": example.get("colorOption", "")}
            _, attrs, _ = classify(product, np.zeros(DIM), {}, 1)
            category += attrs["category"] == example["category"]
            color += attrs["color"] == example["color"]
        print(f"Label regression: category {category}/20, color {color}/20")
        self.assertGreaterEqual(category, 18)
        self.assertGreaterEqual(color, 16)

    def test_title_has_priority_over_visual_and_shop_metadata(self):
        row = {"title": "Ivory zip hoodie", "line": "women", "_type": "shirt", "_color": "white"}
        vector = np.zeros(DIM)
        vector[0] = 1
        visual = {}
        for field, opposing in (("category", "shirt"), ("color", "white")):
            visual[field] = np.zeros((len(PROMPTS[field]), DIM))
            visual[field][list(PROMPTS[field]).index(opposing), 0] = 1
        _, attrs, _ = classify(row, vector, visual, 10)
        self.assertEqual((attrs["category"], attrs["color"]), ("sweatshirt", "cream"))


class DiscoveryTests(unittest.TestCase):
    def test_shopify_uses_stable_id_and_available_variant(self):
        raw = {"products": [{
            "id": 123, "title": "Striped blouse", "product_type": "Blouses", "handle": "striped-blouse",
            "images": [{"src": "https://cdn.shopify.com/product.jpg?v=2&width=100"}],
            "variants": [{"price": "40", "available": False}, {"price": "45", "available": True, "compare_at_price": "80"}],
        }]}
        item = shopify_products(raw, SOURCE, SOURCE["url"])[0]
        self.assertEqual(item["id"], "sample-store:123")
        self.assertEqual(item["price"], {"amount": 45, "compareAt": 80, "currency": "EUR"})
        self.assertEqual(item["images"], ["https://cdn.shopify.com/product.jpg?v=2&width=800"])
        self.assertTrue(item["available"])

    def test_structured_listing_and_prices(self):
        body = {"@graph": [
            {"@type": "ItemList", "itemListElement": [{"url": "/products/linen-shirt"}]},
            {"@type": "Product", "name": "Linen shirt", "sku": "AB123", "url": "/products/linen-shirt",
             "image": "/photo.jpg", "offers": {"price": 84, "priceCurrency": "EUR",
             "availability": "https://schema.org/InStock"}},
        ]}
        html = '<script type="application/ld+json">' + json.dumps(body) + '</script>'
        products, links = structured(html, SOURCE, SOURCE["url"])
        self.assertEqual(links, [SOURCE["url"] + "/products/linen-shirt"])
        self.assertEqual(products[0]["id"], "sample-store:AB123")
        self.assertTrue(products[0]["available"])

    def test_robots_and_redirects(self):
        fetcher = Fetcher()
        fetcher._request = Mock(
            return_value=(200, Reply(b"User-agent: *\nDisallow: /products.json\n", {}, SOURCE["url"]))
        )
        with self.assertRaisesRegex(SourceIssue, "disallowed by robots.txt"):
            fetcher.get(f"{SOURCE['url']}/products.json?limit=1", {"shop.example.invalid"})
        self.assertEqual(fetcher._request.call_count, 1)
        fetcher = Fetcher()
        fetcher._request = Mock(side_effect=[
            (404, Reply(b"", {}, SOURCE["url"])),
            (302, Reply(b"", {"location": "https://different.example.invalid/product"}, SOURCE["url"])),
        ])
        with self.assertRaisesRegex(SourceIssue, "outside source allowlist"):
            fetcher.get(f"{SOURCE['url']}/products.json", {"shop.example.invalid"})
        self.assertEqual(fetcher._request.call_count, 2)

    def test_sitemap_fallback_and_opt_out(self):
        base = SOURCE["url"]
        sitemap = f"<urlset><url><loc>{base}/products/linen-shirt</loc></url></urlset>"
        detail = (
            '<script type="application/ld+json">{"@type":"Product","name":"Linen shirt",'
            '"image":"/shirt.jpg","sku":"shirt-01","offers":{"price":80,"availability":"InStock"}}</script>'
        )
        fetcher = Mock()
        fetcher.get.side_effect = [
            SourceIssue("unsupported", "HTTP 404"), Reply(b"<html></html>", {}, base),
            Reply(sitemap.encode(), {}, base), Reply(detail.encode(), {}, base),
        ]
        products, status = discover(SOURCE, fetcher)
        self.assertEqual((products[0]["id"], status["detail"]), ("sample-store:shirt-01", "Sitemap product pages"))
        fetcher.reset_mock()
        products, status = discover({**SOURCE, "optOut": True}, fetcher)
        self.assertFalse(products)
        self.assertEqual(status["detail"], "optOut")
        fetcher.get.assert_not_called()


class BuildTests(unittest.TestCase):
    def test_fixture_end_to_end_and_incremental_without_a_connection(self):
        with tempfile.TemporaryDirectory() as temporary, patch(
            "pipeline.net.Fetcher.get", side_effect=AssertionError("network used by fixture build")
        ):
            root = Path(temporary)
            out, state, debug = (root / name for name in ("web", "state", "out"))
            first = build(("men", "women"), [], out, state, debug, FIXTURES)
            validate_output(out, release=False)
            self.assertEqual(first["encoded"], 72)
            for line, detail in first["line"].items():
                self.assertEqual(detail["seeds"], 24)
                self.assertLess(detail["quantization"]["max"], 0.01)
                self.assertTrue((debug / f"seeds_{line}.jpg").exists())
            binaries = {line: (out / line / "embeddings.bin").read_bytes() for line in ("men", "women")}
            with patch.object(FixtureEncoder, "encode", side_effect=AssertionError("existing vector re-encoded")):
                second = build(("men", "women"), [], out, state, debug, FIXTURES)
            self.assertEqual((second["encoded"], second["reused"]), (0, 72))
            self.assertEqual(len(load_json(out / "men" / "prices.json")["items"]), 36)
            for line, data in binaries.items():
                self.assertEqual(data, (out / line / "embeddings.bin").read_bytes())

    def test_expired_discontinued_and_opted_out_products_are_removed(self):
        row = next(rows(FIXTURES))
        row["lastSeen"] = "2026-11-22"
        vector = np.zeros(DIM, dtype=np.int8)
        prior = {row["id"]: (row, vector)}
        timestamp = "2026-12-06T03:00:00Z"
        self.assertEqual(keep_existing(prior, {}, {row["source"]}, timestamp, False), {})
        row["lastSeen"] = "2026-12-05"
        self.assertEqual(keep_existing(prior, {row["id"]: {**row, "available": False, "_removed": True}},
                                      {row["source"]}, timestamp, False), {})
        sold_out = keep_existing(prior, {row["id"]: {**row, "available": False}},
                                 {row["source"]}, timestamp, False)
        self.assertFalse(sold_out[row["id"]][0]["available"])
        self.assertEqual(keep_existing(prior, {}, set(), timestamp, False), {})

    def test_rolling_window_tracks_low_and_source_removal(self):
        row = next(rows(FIXTURES))
        key = row["id"]
        yesterday = "2026-12-05"
        today = "2026-12-06T03:00:00Z"
        history = {key: [["2026-10-25", "2026-10-26", "EUR", 15], [yesterday, yesterday, "EUR", 24]]}
        updated = update_history(history, {key: row}, today, set())
        prices = price_payload([row], {key: row}, updated, today, set())["items"][key]
        self.assertEqual(prices["low30"], 24)
        self.assertEqual(prices["amount"], 35)
        self.assertEqual(update_history(updated, {key: row}, today, {row["source"]}), {})


if __name__ == "__main__":
    unittest.main()
