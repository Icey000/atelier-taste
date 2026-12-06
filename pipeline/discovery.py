"""Read the same three public product surfaces used by the original discovery pipeline."""
import hashlib
import json
import math
import re
import xml.etree.ElementTree as ET
from pathlib import Path
from urllib.parse import parse_qsl, urlencode, urlsplit, urlunsplit

import yaml

from ._upstream import JsonScripts, image_urls, merchant, sitemap_links, web_url
from .net import SourceIssue

SLUG = re.compile(r"[a-z0-9]+(?:-[a-z0-9]+)*")
EXCLUDE = re.compile(
    r"\b(?:gift[ -](?:cards?|wrapping)|cartes?[ -]cadeaux?|bijoux|jewellery|jewelry|earrings?|necklaces?|bags?|"
    r"bracelets?|totes?|handbags?|pouches|wallets?|belts?|ceintures?|socks?|chaussettes?|"
    r"shoes|sneakers?|sandals?|boots?|moccasins?|loafers?|ballet flats?|espadrilles?|"
    r"hats?|caps?(?![ -]sleeve)|casquettes?|beanies?|bonnets?|"
    r"scarves|scarfs?|sunglasses|fragrance|perfume|candles?|ornaments?|stackable cup|"
    r"porte[ -]monnaie|maroquinerie|accessor(?:y|ies)|accessoires|boxers?|underpants|underwear|"
    r"bras?|bralettes?|panties|thongs?|hair[ -](?:ties?|clips?|claws?)|scrunchies?|"
    r"swimwear|bikinis?|kids|junior|baby)\b", re.I
)


EXPLICIT_LINE = {
    "men": re.compile(r"\b(?:menswear|men['’]?s|hommes?)\b", re.I),
    "women": re.compile(r"\b(?:womenswear|women['’]?s|femmes?)\b", re.I),
}


def is_excluded(title, product_type, line):
    evidence = f"{title} {product_type or ''}"
    if str(product_type).strip().casefold() == "invited brand":
        return True
    if line in EXPLICIT_LINE and not re.search(r"\bunisex\b", evidence, re.I):
        opposite = "men" if line == "women" else "women"
        if EXPLICIT_LINE[opposite].search(evidence) and not EXPLICIT_LINE[line].search(evidence):
            return True
    # Some product lines use "Boxer" as the name of a T-shirt cut.
    if re.search(r"\bboxer pocket t[ -]?shirt\b", title, re.I):
        return False
    return bool(EXCLUDE.search(evidence))


def sources_from(path):
    config = yaml.safe_load(Path(path).read_text(encoding="utf-8"))
    seen = set()
    for source in config["sources"]:
        slug, parts = source["id"], urlsplit(source["url"])
        if slug in seen or not SLUG.fullmatch(slug):
            raise ValueError(f"invalid or duplicate source identifier: {slug}")
        seen.add(slug)
        if (
            source["line"] not in {"men", "women", "unisex"}
            or not re.fullmatch(r"[A-Z]{3}", source["currency"])
            or not 1 <= source["maxItems"] <= 30
            or not isinstance(source["optOut"], bool)
            or not source["region"]
            or parts.scheme != "https" or not parts.hostname or parts.query or parts.fragment
            or parts.username is not None or parts.port is not None
        ):
            raise ValueError(f"invalid source settings for {slug}")
    return config["sources"]


def source_domains(source):
    return {merchant(source["url"]), *source.get("aliases", [])}


def img_domains(source):
    return source_domains(source) | {"cdn.shopify.com"} | set(source.get("imageHosts", []))


def shopify_feed(base, limit):
    return f"{base.rstrip('/')}/products.json?limit={limit}"


def amount(value):
    try:
        number = float(value)
        return round(number, 2) if math.isfinite(number) and number >= 0 else None
    except (ValueError, TypeError, OverflowError):
        return None


def canonical(url):
    return urlunsplit(urlsplit(url)._replace(query="", fragment=""))


def resized(url):
    parts = urlsplit(url)
    query = [(k, v) for k, v in parse_qsl(parts.query) if k != "width"]
    return urlunsplit(parts._replace(query=urlencode([*query, ("width", 800)])))


def card(source, key, title, url, images, price, old, available, product_type="", color="", currency=None):
    if not isinstance(title, str) or not title.strip() or not url.startswith("https://") or merchant(url) not in source_domains(source):
        return None
    if is_excluded(title, product_type, source["line"]) or price is None or currency not in (None, source["currency"]):
        return None
    images = list(dict.fromkeys(url for url in images if merchant(url) in img_domains(source) and url.startswith("https://")))
    if not images:
        return None
    key = str(key)
    if not re.fullmatch(r"[A-Za-z0-9._-]+", key):
        return None
    return {
        "id": f"{source['id']}:{key}", "source": source["id"], "line": source["line"],
        "brand": source["brand"], "title": title.strip(), "url": canonical(url),
        "images": images,
        "price": {"amount": price, "compareAt": old if old is not None and old > price else None, "currency": source["currency"]},
        "available": available, "_type": str(product_type or ""), "_color": str(color or ""),
    }


def shopify_products(payload, source, base):
    products = payload.get("products") if isinstance(payload, dict) else None
    if not isinstance(products, list):
        raise SourceIssue("unsupported", "unrecognized Shopify response")
    rows = []
    seed_url = source["url"]
    for product in products[:source["maxItems"]]:
        if not isinstance(product, dict) or type(product.get("id")) is not int or not product.get("handle"):
            continue
        variants = [
            (variant, price) for variant in (product.get("variants") or [])
            if isinstance(variant, dict) and (price := amount(variant.get("price"))) is not None
        ]
        if not variants:
            continue
        in_stock = [(v, p) for v, p in variants if v.get("available") is True]
        variant, price = min(in_stock or variants, key=lambda pair: pair[1])
        options = product.get("options") or []
        color = next((
            variant.get(f"option{option['position']}")
            for option in options if isinstance(option, dict) and option.get("position")
            and str(option.get("name", "")).casefold() in {"color", "colour", "couleur", "farbe"}
        ), "")
        parts = urlsplit(base)
        shop_path = re.sub(r"/collections/[^/]+.*", "", urlsplit(seed_url).path).rstrip("/")
        url = urlunsplit((parts.scheme, parts.netloc, shop_path + "/products/" + product["handle"], "", ""))
        images = [resized(image) for image in image_urls(product.get("images"), base)]
        row = card(source, product["id"], product.get("title"), url, images, price,
                   amount(variant.get("compare_at_price")), bool(in_stock), product.get("product_type"), color)
        if row:
            rows.append(row)
    return rows


def structured(html, source, page):
    if re.search(r"<title[^>]*>\s*(?:just a moment|access denied|robot check|captcha|attention required)", html, re.I):
        raise SourceIssue("blocked", "storefront requires verification")
    parser = JsonScripts()
    parser.feed(html)
    rows, links = [], []

    def visit(node, listing=False):
        if isinstance(node, list):
            for value in node:
                visit(value, listing)
            return
        if isinstance(node, str) and listing:
            links.append(web_url(page, node))
        if not isinstance(node, dict):
            return
        if listing and isinstance(node.get("url"), str):
            links.append(web_url(page, node["url"]))
        kinds = node.get("@type", [])
        kinds = kinds if isinstance(kinds, list) else [kinds]
        if any(str(kind).rsplit("/", 1)[-1] in {"Product", "ProductGroup"} for kind in kinds):
            offers = node.get("offers", {})
            offers = offers if isinstance(offers, list) else [offers]
            options = []
            for offer in offers:
                if isinstance(offer, dict):
                    price = amount(offer.get("price", offer.get("lowPrice")))
                    state = str(offer.get("availability", "")).rsplit("/", 1)[-1]
                    if price is not None and state in {"InStock", "LimitedAvailability", "OnlineOnly", "OutOfStock", "Discontinued", "SoldOut", "BackOrder", "PreOrder", "PreSale"}:
                        options.append((state not in {"InStock", "LimitedAvailability", "OnlineOnly"}, price, offer, state))
            if options:
                unavailable, price, offer, _ = min(options, key=lambda entry: (entry[0], entry[1]))
                url = web_url(page, node.get("url") or offer.get("url") or page)
                key = node.get("productID") or node.get("productGroupID") or node.get("sku")
                if not key or not re.fullmatch(r"[A-Za-z0-9._-]+", str(key)):
                    key = "url-" + hashlib.sha256(canonical(url).encode()).hexdigest()[:20]
                item = card(source, key, node.get("name"), url, image_urls(node.get("image"), page),
                            price, None, not unavailable, node.get("category"), node.get("color"),
                            offer.get("priceCurrency"))
                if item:
                    if all(state == "Discontinued" for _, _, _, state in options):
                        item["_removed"] = True
                    rows.append(item)
        for key in ("@graph", "itemListElement", "item", "products", "mainEntity"):
            if key in node:
                visit(node[key], key in {"itemListElement", "item", "products"})

    for data in parser.scripts:
        visit(data)
    valid = (u for u in links if u and u != page and merchant(u) in source_domains(source))
    return unique(rows, source["maxItems"]), list(dict.fromkeys(valid))


def unique(rows, limit):
    return list({row["id"]: row for row in rows}.values())[:limit]


def discover(source, fetcher):
    if source["optOut"]:
        return [], {"status": "blocked", "detail": "optOut", "count": 0}
    limit = source["maxItems"]
    allowed = source_domains(source)
    landing = source["url"].rstrip("/")

    def get(url):
        return fetcher.get(url, allowed).body.decode("utf-8-sig", "replace")

    try:
        reply = fetcher.get(shopify_feed(landing, limit), allowed)
        rows = shopify_products(json.loads(reply.body), source, reply.url)
        return unique(rows, limit), {"status": "ok", "detail": "Shopify", "count": len(rows)}
    except (ValueError, SourceIssue) as exc:
        if (isinstance(exc, SourceIssue) and exc.status == "blocked") or source.get("shopifyOnly"):
            return [], {"status": getattr(exc, "status", "unsupported"), "detail": str(exc), "count": 0}

    def read_products(links, rows):
        for url in links[:limit]:
            if len(rows) >= limit:
                break
            try:
                parsed, _ = structured(get(url), source, url)
                rows = unique([*rows, *parsed], limit)
            except SourceIssue as exc:
                if exc.status == "blocked":
                    raise
        return rows

    try:
        rows, links = structured(get(landing), source, landing)
        rows = read_products(links, rows)
        if rows:
            return rows, {"status": "ok", "detail": "Structured product data", "count": len(rows)}
        parts = urlsplit(landing)
        root = f"{parts.scheme}://{parts.netloc}"
        rows = read_products(sitemap_links(landing, root, get), [])
        if rows:
            return rows, {"status": "ok", "detail": "Sitemap product pages", "count": len(rows)}
    except (SourceIssue, ET.ParseError) as exc:
        return [], {"status": getattr(exc, "status", "unsupported"), "detail": str(exc), "count": 0}
    return [], {"status": "unsupported", "detail": "No structured product data found", "count": 0}
