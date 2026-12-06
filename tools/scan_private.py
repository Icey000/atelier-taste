"""Scan files intended for the repository or deployment."""
import argparse
import re
from pathlib import Path

TEXT_RULES = {
    "personal reference": re.compile(r"\u5973\u53cb|\u5979|\b[Aa][Ll][Oo]\b", re.I),
    "private votes": re.compile(r"user[_]votes", re.I),
    "email address": re.compile(r"[\w.+-]+@[\w.-]+\.[a-z]{2,}\b", re.I),
    "local Windows path": re.compile(r"\b(?:[cC]:\\Users\\|[dD]:\\)"),
}
EXCLUDED = {".git", ".venv", "__pycache__", "pipeline/out"}
FORBIDDEN_PATH = re.compile(
    r"(?:^|/)(?:user[_]votes\.[^/]+|0[^/]*\.md|inspiration[_]images|thumb[_]cache|"
    r"_backup[^/]*|_atelier[_]backups|_codex[_]work|crawl[_]state\.json|crawler[_]tasks\.json|"
    r"price[_]watch\.js|deals[_]feed\.js|\u5b9e\u65f6\u6298\u6263\u64ad\u62a5\.md|\.env)(?:$|/)",
    re.I,
)
IMAGE_SUFFIXES = {".avif", ".bmp", ".gif", ".heic", ".ico", ".jpeg", ".jpg", ".png", ".svg", ".tif", ".tiff", ".webp"}
# The app's own generated icons (a letter on a dark square) are the only images allowed in the repo.
ALLOWED_IMAGES = {"web/assets/icon.svg", "web/assets/icon-192.png", "web/assets/icon-512.png", "web/assets/icon-maskable-512.png"}
SCREENSHOT = re.compile(r"docs/screenshots/(?:phone|desktop|style)-(?:en|zh)\.jpg")


def scan(root):
    def visit(directory):
        for path in sorted(directory.iterdir()):
            rel = path.relative_to(root).as_posix()
            if rel in EXCLUDED or path.name in {"__pycache__", ".git", ".venv"}:
                continue
            if FORBIDDEN_PATH.search(rel) and rel != "tools/scan_private.py":
                yield rel, "private file path"
            if path.is_symlink():
                yield rel, "symbolic link"
            elif path.is_dir():
                yield from visit(path)
            elif path.is_file():
                if path.stat().st_size > 1_000_000:
                    yield rel, "file exceeds 1 MB"
                    continue
                body = path.read_bytes()
                if rel in ALLOWED_IMAGES and len(body) < 64_000:
                    continue
                # README screenshots of the app itself; reviewed by hand before each change.
                if SCREENSHOT.fullmatch(rel) and len(body) < 400_000:
                    continue
                if path.suffix.casefold() in IMAGE_SUFFIXES or body.startswith((b"\x89PNG", b"\xff\xd8\xff", b"GIF8")):
                    yield rel, "image file"
                if path.suffix == ".bin":
                    continue
                text = body.decode("utf-8", errors="ignore")
                for reason, pattern in TEXT_RULES.items():
                    if pattern.search(text):
                        yield rel, reason
    return list(visit(root))


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("root", nargs="?", type=Path, default=Path("."))
    hits = scan(parser.parse_args().root)
    for path, reason in hits:
        print(f"{path}: {reason}")
    print(f"Privacy scan: {len(hits)} hit(s)")
    raise SystemExit(bool(hits))
