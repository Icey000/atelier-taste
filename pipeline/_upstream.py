"""Generic helpers extracted from the upstream adapters and ranking module."""

import json
import re
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from urllib.parse import unquote, urljoin, urlsplit, urlunsplit

import numpy as np


class JsonScripts(HTMLParser):

    def __init__(self):
        super().__init__()
        self.active = False
        self.scripts = []

    def handle_starttag(self, tag, attrs):
        if tag == 'script':
            attrs = dict(attrs)
            self.active = (attrs.get('type') or '').split(';')[0].lower() in {'application/ld+json', 'application/json'} or attrs.get('id') == '__NEXT_DATA__'

    def handle_endtag(self, tag):
        if tag == 'script':
            self.active = False

    def handle_data(self, data):
        if self.active:
            try:
                self.scripts.append(json.loads(data))
            except ValueError:
                pass


def web_url(base, path):
    if not isinstance(path, str) or not path.strip():
        return ''
    parsed = urlsplit(urljoin(base, path))
    if parsed.scheme not in {'https', 'http'} or not parsed.hostname:
        return ''
    return urlunsplit(parsed._replace(fragment=''))


def merchant(url):
    return (urlsplit(url).hostname or '').lower().removeprefix('www.')


def image_urls(value, base):
    urls = []
    for entry in value if isinstance(value, list) else [value]:
        if isinstance(entry, dict):
            entry = entry.get('url') or entry.get('src') or entry.get('contentUrl')
        if (url := web_url(base, entry)):
            urls.append(url)
    return urls[:4]


def sitemap_links(task_url, root, get):
    terms = set(re.findall('[a-z0-9À-ž]{3,}', unquote(urlsplit(task_url).path).lower()))
    terms -= {'men', 'man', 'mode', 'homme', 'collections', 'collection', 'html', 'designers', 'products', 'www'}

    def entries(url):
        tree = ET.fromstring(get(url))
        links = [web_url(url, el.text) for el in tree.findall('./*/{*}loc')]
        return (tree.tag.split('}')[-1], [link for link in links if link and merchant(link) == merchant(task_url)])
    (kind, links) = entries(root + '/sitemap.xml')
    if kind == 'sitemapindex':
        maps = [link for link in links if re.search('product|produit|artikel', link, re.I)]
        links = []
        for url in maps[:2]:
            links.extend(entries(url)[1])
    matches = []
    for url in links:
        path = unquote(urlsplit(url).path).lower()
        tokens = set(re.findall('[a-z0-9À-ž]+', path))
        if url.rstrip('/') != task_url.rstrip('/') and (terms & tokens or (not terms and re.search('/(?:product[s]?|produit|p)/', path))):
            matches.append((len(terms & tokens), url))
    return [url for (_, url) in sorted(matches, key=lambda pair: -pair[0])]


def unit_vector(vector):
    vector = np.asarray(vector, dtype=np.float32)
    norm = np.linalg.norm(vector)
    return vector / norm if norm > 0 and np.isfinite(norm) else None
