"""Read images in memory and verify the share-card CORS flag."""
from io import BytesIO

from PIL import Image, ImageOps, UnidentifiedImageError

from .discovery import img_domains
from .net import SourceIssue


def fetch_image(row, source, fetcher, *, alternatives):
    images = row["images"] if alternatives else row["images"][:1]
    for url in images:
        try:
            reply = fetcher.get(url, img_domains(source))
            if not reply.headers.get("content-type", "").casefold().startswith("image/"):
                continue
            with Image.open(BytesIO(reply.body)) as image:
                thumbnail = ImageOps.exif_transpose(image).convert("RGB")
                thumbnail.thumbnail((400, 400), Image.Resampling.LANCZOS)
                return thumbnail, url, reply.headers.get("access-control-allow-origin", "").strip() == "*"
        except (SourceIssue, OSError, ValueError, UnidentifiedImageError, Image.DecompressionBombError):
            continue
    return None
