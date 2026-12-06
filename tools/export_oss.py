"""Extract only reviewed, reusable adapter and vector helpers from the upstream tree."""
import argparse
import ast
from pathlib import Path

ALLOWLIST = {
    "discovery.py": ("JsonScripts", "web_url", "merchant", "image_urls", "sitemap_links"),
    "ranking.py": ("unit_vector",),
}


def export(upstream, destination):
    pieces = [
        '"""Generic helpers extracted from the upstream adapters and ranking module."""\n',
        "import json",
        "import re",
        "import xml.etree.ElementTree as ET",
        "from html.parser import HTMLParser",
        "from urllib.parse import unquote, urljoin, urlsplit, urlunsplit",
        "\nimport numpy as np",
    ]
    for filename, names in ALLOWLIST.items():
        text = (upstream / "atelier_backend" / filename).read_text(encoding="utf-8-sig")
        nodes = {
            node.name: node for node in ast.parse(text).body
            if isinstance(node, (ast.ClassDef, ast.FunctionDef))
        }
        pieces.extend("\n\n" + ast.unparse(nodes[name]) for name in names)
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text("\n".join(pieces) + "\n", encoding="utf-8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("upstream", type=Path)
    parser.add_argument("--out", type=Path, default=Path("pipeline/_upstream.py"))
    args = parser.parse_args()
    export(args.upstream, args.out)
