"""Lecture côté serveur d'un changelog hors GitHub (flux Atom/RSS, fichier Markdown ou page Web).

Le navigateur ne peut pas lire ces adresses (CORS) : Home Assistant les récupère.
Garde-fous : https seulement, adresses privées refusées (y compris après une redirection),
taille et durée limitées, aucun identifiant envoyé, XML sans DOCTYPE.
"""

from __future__ import annotations

import asyncio
import aiohttp
import html
import ipaddress
import re
import socket
import time
import xml.etree.ElementTree as ET
from typing import Any
from urllib.parse import urljoin, urlparse

MAX_BYTES = 1_000_000
MAX_TEXT = 20_000
MAX_ENTRIES = 12
TTL = 10800
TIMEOUT = 12
_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}

_REWRITE = (
    (re.compile(r"^(https://(?:www\.)?gitlab\.com/.+?)/-/(?:releases|tags)/?$"), r"\1/-/releases.atom"),
    (re.compile(r"^(https://codeberg\.org/[^/]+/[^/]+)/releases/?$"), r"\1/releases.rss"),
)


def normalise(url: str) -> str:
    """Adresse d'un dépôt GitLab ou Codeberg : on lit leur flux de releases."""
    url = url.strip()
    for rx, rep in _REWRITE:
        if rx.match(url):
            return rx.sub(rep, url)
    return url


async def _safe_host(host: str) -> bool:
    if not host or host == "localhost" or host.endswith((".local", ".internal", ".lan", ".home.arpa")):
        return False
    try:
        infos = await asyncio.get_running_loop().getaddrinfo(host, 443, type=socket.SOCK_STREAM)
    except OSError:
        return False
    for info in infos:
        ip = ipaddress.ip_address(info[4][0])
        if not ip.is_global:
            return False
    return bool(infos)


def _text(s: str) -> str:
    s = re.sub(r"(?is)<(script|style|head|nav|footer|svg)\b.*?</\1>", " ", s)
    s = re.sub(r"(?i)<br\s*/?>|</(p|div|li|h[1-6]|tr|pre|ul|ol)>", "\n", s)
    s = re.sub(r"(?i)<li[^>]*>", "- ", s)
    s = re.sub(r"(?i)<h([1-6])[^>]*>", lambda m: "\n" + "#" * int(m.group(1)) + " ", s)
    s = re.sub(r"<[^>]+>", "", s)
    s = html.unescape(s)
    s = re.sub(r"[ \t\r\f\v]+", " ", s)
    return re.sub(r"\n\s*\n\s*\n+", "\n\n", s).strip()


def _local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1]


def _feed(body: bytes) -> list[dict[str, str]] | None:
    head = body[:4096].lower()
    if b"<!doctype" in body[:200000].lower() or b"<!entity" in body[:200000].lower():
        return None
    if b"<feed" not in head and b"<rss" not in head and b"<rdf" not in head:
        return None
    try:
        root = ET.fromstring(body)
    except ET.ParseError:
        return None
    out: list[dict[str, str]] = []
    for el in root.iter():
        if _local(el.tag) not in ("entry", "item"):
            continue
        d = {"title": "", "updated": "", "link": "", "body": ""}
        for c in el:
            n = _local(c.tag)
            if n == "title":
                d["title"] = "".join(c.itertext()).strip()
            elif n in ("updated", "pubDate", "date", "published") and not d["updated"]:
                d["updated"] = (c.text or "").strip()
            elif n == "link":
                d["link"] = c.get("href") or (c.text or "").strip() or d["link"]
            elif n in ("content", "description", "summary", "encoded") and not d["body"]:
                d["body"] = _text("".join(c.itertext()))
        out.append({k: v[:MAX_TEXT] for k, v in d.items()})
        if len(out) >= MAX_ENTRIES:
            break
    return out or None


async def fetch(session: Any, url: str) -> dict[str, Any]:
    """Renvoie {'url', 'kind': 'feed'|'text', 'entries': [...], 'text': str} ou lève ValueError."""
    url = normalise(url)
    hit = _CACHE.get(url)
    if hit and time.time() - hit[0] < TTL:
        return hit[1]
    cur = url
    for _ in range(4):
        p = urlparse(cur)
        if p.scheme != "https" or p.username or (p.port not in (None, 443)):
            raise ValueError("adresse refusée (https sur le port 443 seulement)")
        if not await _safe_host(p.hostname or ""):
            raise ValueError("adresse refusée (réseau privé ou introuvable)")
        async with session.get(
            cur,
            allow_redirects=False,
            timeout=aiohttp.ClientTimeout(total=TIMEOUT),
            headers={"User-Agent": "MAJ-Watch (Home Assistant)", "Accept": "application/atom+xml, application/rss+xml, text/markdown, text/plain, text/html;q=0.8"},
        ) as r:
            if r.status in (301, 302, 303, 307, 308) and r.headers.get("Location"):
                cur = urljoin(cur, r.headers["Location"])
                continue
            if r.status != 200:
                raise ValueError(f"réponse {r.status}")
            body = b""
            async for chunk in r.content.iter_chunked(65536):
                body += chunk
                if len(body) > MAX_BYTES:
                    raise ValueError("page trop volumineuse")
            ctype = r.headers.get("Content-Type", "").lower()
        break
    else:
        raise ValueError("trop de redirections")
    entries = _feed(body)
    if entries:
        res = {"url": url, "kind": "feed", "entries": entries, "text": ""}
    else:
        raw = body.decode("utf-8", "replace")
        plain = "html" not in ctype and "<html" not in raw[:2000].lower()
        res = {"url": url, "kind": "text", "entries": [], "text": (raw if plain else _text(raw))[:MAX_TEXT]}
    if len(_CACHE) > 50:
        _CACHE.pop(min(_CACHE, key=lambda k: _CACHE[k][0]))
    _CACHE[url] = (time.time(), res)
    return res
