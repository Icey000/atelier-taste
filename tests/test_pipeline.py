import json
import tempfile
import unittest
from importlib.util import find_spec
from pathlib import Path
from unittest.mock import Mock, patch

import numpy as np

from pipeline.build import build, keep_existing
from pipeline.discovery import discover, shopify_products, structured
from pipeline.embed import DIM, MODEL_ID, FixtureEncoder, accepts_quantization
from pipeline.fixtures import image, rows, sample_titles
from pipeline.io import json_bytes, load_json
from pipeline.labeling import PROMPTS, classify, classify_apparel
from pipeline.net import Fetcher, Reply, SourceIssue
from pipeline.prices import price_payload, update_history
from pipeline.replay import replay
from pipeline.seeds import pick
from pipeline.validate import validate_line, validate_output
from tools.scan_private import ALLOWED_IMAGES, scan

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

    def test_title_and_image_admission(self):
        vector = np.eye(1, DIM)[0]
        apparel = np.zeros((len(PROMPTS["apparel"]), DIM))
        apparel[list(PROMPTS["apparel"]).index("footwear"), 0] = 1
        visual = {"apparel": apparel}
        for title, expected in (
            ("Porte-carte en cuir", "title/bag"), ("Drap de lit", "title/home"),
            ("Silk tie", "title/accessory"), ("Pochon cadeau", "title/bag"),
            ("Rouge à lèvres", "title/gift_or_beauty"), ("Mystery style", "image/footwear"),
        ):
            with self.subTest(title=title):
                result, reason = classify_apparel({"title": title, "line": "women"}, vector, visual, 10)
                self.assertIsNone(result)
                self.assertTrue(reason.startswith(expected))
        for title, category in (
            ("Costume Otranto", "suit"), ("Veste de costume", "blazer"), ("Pantalon de costume", "trousers"),
            ("Hall Body", "jumpsuit"), ("Combinaison en lin", "jumpsuit"), ("Plaid shirt", "shirt"),
            ("Tie-front dress", "dress"), ("Boot-cut jeans", "jeans"), ("Boxer pocket T-shirt", "tee"),
            ("Veste en drap de laine", "jacket"), ("Blanket brushed overshirt", "overshirt"),
            ("Silk halter tie top", "top"), ("Bow tie linen blouse", "blouse"), ("Robe avec écharpe", "dress"),
        ):
            with self.subTest(title=title):
                result, reason = classify_apparel({"title": title, "line": "women"}, vector, visual, 10)
                self.assertIsNone(reason)
                self.assertEqual(result[1]["category"], category)
        self.assertEqual(classify_apparel({"title": "Mystery style", "line": "men"}, vector, {}, 1),
                         (None, "no confirmed garment category"))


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

    @unittest.skipUnless(find_spec("protego"), "install protego to run robots.txt tests")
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
                self.assertGreater(detail["quantization"]["pairs"], 0)
                self.assertTrue(accepts_quantization(detail["quantization"]))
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

    def test_rejected_new_and_legacy_rows_are_excluded_and_logged(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            out, state, debug = (root / name for name in ("web", "state", "out"))
            build(("men",), [], out, state, debug, FIXTURES)
            catalog = out / "men" / "catalog.json"
            public = load_json(catalog)
            public[0]["attrs"]["category"] = "unknown"
            original_id = public[0]["id"]
            catalog.write_text(json.dumps(public), encoding="utf-8")
            fixture_rows = list(rows(FIXTURES))
            for row in fixture_rows:
                if row["id"] == original_id:
                    row["title"] = "Linen pocket square"
                    rejected = {**row, "id": f"{row['source']}:new", "title": "Tablecloth"}
                    fixture_rows.append(rejected)
                    break
            with patch("pipeline.build.offline.rows", return_value=fixture_rows), patch(
                "pipeline.build.offline.image", wraps=image
            ) as fetch:
                result = build(("men",), [], out, state, debug, FIXTURES)
            self.assertEqual((result["rejected"], result["encoded"], result["reused"]), (2, 0, 35))
            self.assertFalse(any(call.args[0]["id"] in {original_id, rejected["id"]} for call in fetch.call_args_list))
            logged = [json.loads(line) for line in (debug / "debug" / "rejected.jsonl").read_text().splitlines()]
            self.assertEqual({row["id"] for row in logged}, {original_id, rejected["id"]})
            validate_output(out, release=False)

    def test_seed_selection_requires_a_known_wearable_category(self):
        candidates = [
            ("navy tie", "shirt", True), ("style A", "unknown", True), ("editorial look", "outfit", True),
            ("silk blouse", "blouse", False), ("linen suit", "suit", True),
        ]
        rows = [{"id": title, "title": title, "brand": "Brand", "available": available,
                 "attrs": {"category": category, "color": "unknown"}}
                for title, category, available in candidates]
        self.assertEqual(pick(rows, np.eye(len(rows), DIM), {row["id"] for row in rows}), ["linen suit"])

    def test_replay_updates_the_index_and_preserves_vector_rows(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            out, state, debug = (root / name for name in ("web", "state", "out"))
            build(("men", "women"), [], out, state, debug, FIXTURES)
            catalog = out / "men" / "catalog.json"
            public = load_json(catalog)
            public[0]["title"] = "Pocket square"
            catalog.write_bytes(json_bytes(public))
            index = load_json(out / "index.json")
            index["model"]["id"] = MODEL_ID
            (out / "index.json").write_bytes(json_bytes(index))
            embedding = out / "men" / "embeddings.bin"
            remaining = embedding.read_bytes()[DIM:]
            sources = [{"id": row["source"], "optOut": False} for row in rows(FIXTURES)]

            def validate_fixture(line, catalog, payload, seeds, prices, *, release):
                self.assertTrue(release)
                validate_line(line, catalog, payload, seeds, prices)

            with patch("pipeline.replay.FashionEncoder", return_value=FixtureEncoder()), patch(
                "pipeline.replay.validate_line", side_effect=validate_fixture
            ):
                replay(out, state, debug, [debug / "observations.json"], sources)
            validate_output(out, release=False)
            self.assertEqual(load_json(out / "index.json")["lines"]["men"]["count"], 35)
            self.assertEqual(embedding.read_bytes(), remaining)

    def test_quantization_limits_are_strict(self):
        self.assertTrue(accepts_quantization({"p95": 0.00703, "max": 0.01282}))
        self.assertFalse(accepts_quantization({"p95": 0.01, "max": 0.015}))
        self.assertFalse(accepts_quantization({"p95": 0.008, "max": 0.02}))


class PrivacyTests(unittest.TestCase):
    def test_bundled_icon_allowlist_enforces_paths_and_size(self):
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            (root / "web" / "assets").mkdir(parents=True)
            for icon in ALLOWED_IMAGES:
                (root / icon).write_bytes(b"\x89PNG")
            self.assertEqual(scan(root), [])
            (root / "web/assets/icon-extra.png").write_bytes(b"\x89PNG")
            (root / "web/assets/icon-192.png").write_bytes(b"\x89PNG" + b"\x00" * 63_996)
            self.assertEqual(scan(root), [("web/assets/icon-192.png", "image file"),
                                          ("web/assets/icon-extra.png", "image file")])


if __name__ == "__main__":
    unittest.main()
