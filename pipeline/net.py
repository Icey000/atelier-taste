"""Policy-aware HTTP client for the explicit source list."""
from dataclasses import dataclass
from threading import Lock, local
from time import monotonic, sleep
from urllib.parse import urljoin, urlsplit

import requests

from ._upstream import merchant

BOT = "atelier-taste-bot"
USER_AGENT = f"{BOT}/0.1 (+https://github.com/Icey000/atelier-taste)"
DENIED = {401, 403, 429, 451}
REDIRECTS = {301, 302, 303, 307, 308}


class SourceIssue(Exception):
    def __init__(self, status, message):
        super().__init__(message)
        self.status = status


@dataclass
class Reply:
    body: bytes
    headers: dict
    url: str


class Fetcher:
    def __init__(self):
        self._threads = local()
        self._mutex = Lock()
        self._locks = {}
        self._last_request = {}
        self._robots = {}

    def _lock(self, key):
        with self._mutex:
            return self._locks.setdefault(key, Lock())

    def _session(self):
        if not hasattr(self._threads, "session"):
            self._threads.session = requests.Session()
            self._threads.session.headers["User-Agent"] = USER_AGENT
        return self._threads.session

    def _checked_url(self, url, allowed):
        parts = urlsplit(url)
        if (
            parts.scheme != "https" or parts.username is not None
            or parts.port is not None or merchant(url) not in allowed
        ):
            raise SourceIssue("blocked", "URL outside source allowlist")
        return parts

    def _request(self, url, limit, delay):
        host = merchant(url)
        try:
            with self._lock(("request", host)):
                elapsed = monotonic() - self._last_request.get(host, 0)
                sleep(max(0, delay - elapsed))
                self._last_request[host] = monotonic()
                with self._session().get(url, stream=True, timeout=(5, 10), allow_redirects=False) as response:
                    headers = {k.lower(): v for k, v in response.headers.items()}
                    code = response.status_code
                    if code in REDIRECTS or code >= 400:
                        return code, Reply(b"", headers, url)
                    body = bytearray()
                    for chunk in response.iter_content(64 * 1024):
                        body.extend(chunk)
                        if len(body) > limit:
                            raise SourceIssue("unsupported", "response exceeds byte limit")
                    return code, Reply(bytes(body), headers, url)
        except requests.RequestException as exc:
            raise SourceIssue("blocked", f"request failed ({type(exc).__name__})") from exc

    def _robots_for(self, parts, allowed):
        from protego import Protego

        origin = f"{parts.scheme}://{parts.netloc}"
        with self._lock(("robots", origin)):
            if origin not in self._robots:
                try:
                    url = origin + "/robots.txt"
                    for _ in range(5):
                        self._checked_url(url, allowed)
                        code, reply = self._request(url, 512 * 1024, 1)
                        if code not in REDIRECTS:
                            break
                        url = urljoin(url, reply.headers.get("location", ""))
                    if code in {404, 410}:
                        policy = Protego.parse("")
                    elif code == 200 and not reply.body.lstrip().startswith(b"<"):
                        policy = Protego.parse(reply.body.decode("utf-8-sig", "replace"))
                    else:
                        raise SourceIssue("blocked", f"robots.txt HTTP {code}")
                    self._robots[origin] = policy
                except SourceIssue as exc:
                    self._robots[origin] = exc
            result = self._robots[origin]
            if isinstance(result, SourceIssue):
                raise result
            return result

    def get(self, url, allowed, limit=6 * 1024 * 1024):
        for _ in range(5):
            parts = self._checked_url(url, allowed)
            rules = self._robots_for(parts, allowed)
            if not rules.can_fetch(url, BOT):
                raise SourceIssue("blocked", "disallowed by robots.txt")
            delay = max(1, rules.crawl_delay(BOT) or 0)
            rate = rules.request_rate(BOT)
            if rate and rate.requests:
                delay = max(delay, rate.seconds / rate.requests)
            if delay > 30:
                raise SourceIssue("blocked", "robots.txt requires a delay beyond the run budget")
            code, reply = self._request(url, limit, delay)
            if code in REDIRECTS:
                url = urljoin(url, reply.headers.get("location", ""))
                continue
            if code in DENIED or code >= 500:
                raise SourceIssue("blocked", f"HTTP {code}")
            if code != 200:
                raise SourceIssue("unsupported", f"HTTP {code}")
            return reply
        raise SourceIssue("blocked", "redirect limit exceeded")
