"""Client GitHub : cache persistant, requêtes conditionnelles (ETag) et plafond commun.

Ne dépend que de la bibliothèque standard : la session HTTP et le stockage sont fournis
par Home Assistant.
"""

from __future__ import annotations

import asyncio
import json
import re
import time
from typing import Any, Callable

try:  # yarl accompagne aiohttp dans Home Assistant
    from yarl import URL
except ImportError:  # pragma: no cover
    URL = None

API = "https://api.github.com/"
MAX_ENTRIES = 1500
TTL_REPO = 86400
TTL_DEFAULT = 900
_TTL_RULES = (
    (re.compile(r"/releases\?"), 10800),  # liste des versions : 3 h
    (re.compile(r"/releases/tags/"), 2592000),  # changelog d'une version : 30 j
    (re.compile(r"/forks\?"), 259200),  # forks : 3 j
    (re.compile(r"/compare/"), 259200),  # comparaison : 3 j
)

# Chemins autorisés (rien d'autre n'est relayé vers GitHub)
ALLOWED = tuple(
    re.compile(p)
    for p in (
        r"^repos/[\w.-]+/[\w.-]+$",
        r"^repos/[\w.-]+/[\w.-]+/releases\?per_page=\d{1,3}$",
        r"^repos/[\w.-]+/[\w.-]+/releases/tags/[^/?#\s]+$",
        r"^repos/[\w.-]+/[\w.-]+/forks\?sort=(stargazers|newest)&per_page=\d{1,3}$",
        r"^repos/[\w.-]+/[\w.-]+/compare/[^?#\s]+$",
    )
)


def is_allowed(path: str) -> bool:
    """Indique si le chemin fait partie de la liste blanche."""
    return any(r.match(path) for r in ALLOWED)


def ttl_for(path: str) -> int:
    """Durée de validité du cache pour ce chemin."""
    for rx, ttl in _TTL_RULES:
        if rx.search(path):
            return ttl
    if re.match(r"^repos/[\w.-]+/[\w.-]+$", path):
        return TTL_REPO
    return TTL_DEFAULT


def reduce_payload(path: str, text: str) -> str:
    """Ne garde que les champs utiles pour limiter la taille du cache."""
    try:
        data = json.loads(text)
    except ValueError:
        return ""
    out: Any = data
    if "/releases?" in path and isinstance(data, list):
        out = [
            {
                "tag_name": x.get("tag_name"),
                "name": x.get("name"),
                "published_at": x.get("published_at"),
                "created_at": x.get("created_at"),
                "prerelease": bool(x.get("prerelease")),
                "draft": bool(x.get("draft")),
                "body": (x.get("body") or "")[:3000] if i < 8 else "",
            }
            for i, x in enumerate(data)
            if isinstance(x, dict)
        ]
    elif "/releases/tags/" in path and isinstance(data, dict):
        out = {"tag_name": data.get("tag_name"), "name": data.get("name"), "body": (data.get("body") or "")[:10000]}
    elif "/forks?" in path and isinstance(data, list):
        out = [
            {
                "full_name": x.get("full_name"),
                "pushed_at": x.get("pushed_at"),
                "created_at": x.get("created_at"),
                "stargazers_count": x.get("stargazers_count", 0),
                "default_branch": x.get("default_branch"),
                "archived": bool(x.get("archived")),
            }
            for x in data
            if isinstance(x, dict)
        ]
    elif "/compare/" in path and isinstance(data, dict):
        out = {"ahead_by": data.get("ahead_by"), "behind_by": data.get("behind_by"), "status": data.get("status")}
    elif isinstance(data, dict):
        out = {
            k: data.get(k)
            for k in ("full_name", "pushed_at", "stargazers_count", "archived", "default_branch", "fork")
        }
    return json.dumps(out, separators=(",", ":"), ensure_ascii=False)


class GitHubClient:
    """Accès GitHub partagé par la collecte de fond et par les cartes du tableau de bord."""

    def __init__(self, session: Any, token: str | None, store: Any = None, now: Callable[[], float] = time.time) -> None:
        self._session = session
        self._token = token or None
        self._store = store
        self._now = now
        self._cache: dict[str, dict[str, Any]] = {}
        self._lock = asyncio.Lock()
        self._lock_until = 0.0
        self.remaining: int | None = None
        self.limit: int | None = None
        self.reset = 0.0

    # --- persistance -----------------------------------------------------
    async def async_load(self) -> None:
        if self._store is None:
            return
        data = await self._store.async_load()
        if isinstance(data, dict):
            self._cache = data

    def _dirty(self) -> None:
        if self._store is not None:
            self._store.async_delay_save(lambda: self._cache, 120)

    async def async_save(self) -> None:
        if self._store is not None:
            await self._store.async_save(self._cache)

    def purge_unused(self, keep: set[str]) -> int:
        """Supprime du cache les dépôts qui ne sont plus installés (casse ignorée)."""
        low = {k.lower() for k in keep}
        drop = [k for k in self._cache if k.startswith("repos/") and k.split("/")[1].lower() + "/" + k.split("/")[2].split("?")[0].lower() not in low]
        for k in drop:
            del self._cache[k]
        if drop:
            self._dirty()
        return len(drop)

    def _trim(self) -> None:
        extra = len(self._cache) - MAX_ENTRIES
        if extra > 0:
            for k in sorted(self._cache, key=lambda k: self._cache[k]["t"])[:extra]:
                del self._cache[k]

    @property
    def cache_size(self) -> int:
        return len(self._cache)

    # --- quota -------------------------------------------------------------
    @property
    def authenticated(self) -> bool:
        return self._token is not None

    def reserve(self) -> int:
        """Requêtes gardées pour les actions manuelles (10 % du quota, 12 au minimum)."""
        return max(12, int((self.limit or 60) * 0.1))

    def paused(self, prio: int = 2) -> bool:
        now = self._now()
        if self._lock_until > now:
            return True
        if self.remaining is not None and self.reset > now:
            return self.remaining <= (2 if prio == 0 else self.reserve())
        return False

    def rate(self) -> dict[str, Any]:
        return {
            "remaining": self.remaining,
            "limit": self.limit,
            "reset": self.reset,
            "authenticated": self.authenticated,
            "paused": self.paused(2),
            "reserve": self.reserve(),
        }

    def _update_rate(self, headers: Any) -> None:
        try:
            rem = headers.get("x-ratelimit-remaining")
            if rem not in (None, ""):
                self.remaining = int(rem)
                self.limit = int(headers.get("x-ratelimit-limit") or self.limit or 0) or self.limit
                self.reset = float(headers.get("x-ratelimit-reset") or self.reset)
        except (TypeError, ValueError):
            pass

    # --- requêtes ----------------------------------------------------------
    def _url(self, path: str) -> Any:
        url = API + path
        return URL(url, encoded=True) if URL is not None else url

    def _headers(self) -> dict[str, str]:
        h = {"Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28", "User-Agent": "maj-watch"}
        if self._token:
            h["Authorization"] = "Bearer " + self._token
        return h

    def _out(self, ent: dict[str, Any], cached: bool, stale: bool = False) -> dict[str, Any]:
        return {
            "status": ent["status"],
            "text": ent["text"],
            "cached": cached,
            "stale": stale,
            "age": int(self._now() - ent["t"]),
            "rate": self.rate(),
        }

    async def async_probe(self) -> None:
        """Lit le quota restant (cette route ne consomme rien)."""
        try:
            async with asyncio.timeout(15):
                async with self._session.get(API + "rate_limit", headers=self._headers()) as resp:
                    self._update_rate(resp.headers)
                    if resp.status == 200:
                        core = (await resp.json()).get("resources", {}).get("core", {})
                        if "remaining" in core:
                            self.remaining = int(core["remaining"])
                            self.limit = int(core.get("limit") or self.limit or 0) or self.limit
                            self.reset = float(core.get("reset") or self.reset)
        except Exception:  # noqa: BLE001 - réseau indisponible : on garde les dernières valeurs
            pass

    def cached_text(self, path: str) -> str | None:
        """Contenu en cache d'une route (None si absente ou en erreur), sans requête."""
        ent = self._cache.get(path)
        return ent["text"] if ent and ent.get("status") == 200 else None

    async def graphql_repos(self, names: list[str]) -> dict[str, dict[str, Any]]:
        """État de nombreux dépôts en peu de requêtes (GraphQL, jeton obligatoire).

        Retourne {nom demandé: infos}. Un dépôt supprimé ou devenu privé vaut {"gone": True}.
        """
        if not self._token or not names or self.paused(2):
            return {}
        out: dict[str, dict[str, Any]] = {}
        safe = [n for n in names if re.fullmatch(r"[\w.-]+/[\w.-]+", n)]
        for i in range(0, len(safe), 40):
            chunk = safe[i : i + 40]
            parts = []
            for k, full in enumerate(chunk):
                owner, repo = full.split("/", 1)
                parts.append(
                    f'r{k}: repository(owner: "{owner}", name: "{repo}") {{ nameWithOwner isArchived isFork '
                    "pushedAt stargazerCount issues(states: OPEN) { totalCount } "
                    "latestRelease { tagName publishedAt isPrerelease } "
                    "defaultBranchRef { target { ... on Commit { committedDate } } } }"
                )
            body = {"query": "query { " + " ".join(parts) + " }"}
            try:
                async with asyncio.timeout(40):
                    async with self._session.post(API + "graphql", headers=self._headers(), json=body) as resp:
                        if resp.status != 200:
                            if resp.status in (401, 403):
                                self._lock_until = max(self._lock_until, self._now() + 600) if resp.status == 403 else self._lock_until
                            break
                        data = await resp.json()
            except Exception:  # noqa: BLE001
                break
            res = (data or {}).get("data") or {}
            for k, full in enumerate(chunk):
                node = res.get(f"r{k}")
                if node is None:
                    out[full] = {"gone": True}
                    continue
                commit = (((node.get("defaultBranchRef") or {}).get("target")) or {}).get("committedDate")
                rel = node.get("latestRelease") or {}
                out[full] = {
                    "name": node.get("nameWithOwner"),
                    "renamed": str(node.get("nameWithOwner", full)).lower() != full.lower(),
                    "archived": bool(node.get("isArchived")),
                    "fork": bool(node.get("isFork")),
                    "pushed": node.get("pushedAt"),
                    "commit": commit,
                    "stars": node.get("stargazerCount"),
                    "issues": (node.get("issues") or {}).get("totalCount"),
                    "release": rel.get("tagName"),
                    "release_at": rel.get("publishedAt"),
                    "release_pre": bool(rel.get("isPrerelease")),
                }
        return out

    async def get(self, path: str, prio: int = 2) -> dict[str, Any]:
        """Retourne la réponse GitHub (cache, requête conditionnelle ou requête réelle)."""
        ttl = ttl_for(path)
        ent = self._cache.get(path)
        if ent and self._now() - ent["t"] < ttl:
            return self._out(ent, True)
        if self.paused(prio):
            return self._out(ent, True, True) if ent else {"status": 429, "text": "", "paused": True, "rate": self.rate()}
        async with self._lock:
            now = self._now()
            ent = self._cache.get(path)
            if ent and now - ent["t"] < ttl:  # une autre demande vient de remplir le cache
                return self._out(ent, True)
            if self.paused(prio):
                return self._out(ent, True, True) if ent else {"status": 429, "text": "", "paused": True, "rate": self.rate()}
            headers = self._headers()
            if ent and ent.get("etag") and ent["status"] == 200:
                headers["If-None-Match"] = ent["etag"]
            try:
                async with asyncio.timeout(25):
                    async with self._session.get(self._url(path), headers=headers) as resp:
                        self._update_rate(resp.headers)
                        status = resp.status
                        text = await resp.text() if status == 200 else ""
                        etag = resp.headers.get("ETag")
                        retry = resp.headers.get("Retry-After")
            except Exception as err:  # noqa: BLE001
                return {"status": 0, "text": "", "error": str(err), "rate": self.rate()}
            if status == 304 and ent:
                ent["t"] = now
                self._dirty()
                return self._out(ent, True)
            if status == 200:
                ent = {"t": now, "etag": etag, "status": 200, "text": reduce_payload(path, text)}
            elif status == 404:
                ent = {"t": now, "etag": None, "status": 404, "text": ""}
            else:
                limited = status == 429 or retry is not None or (self.remaining is not None and self.remaining <= 0)
                if limited:
                    wait = float(retry) if retry and retry.isdigit() else None
                    self._lock_until = now + wait if wait else (self.reset if self.reset > now else now + 600)
                return {"status": status, "text": "", "paused": limited, "rate": self.rate()}
            self._cache[path] = ent
            self._trim()
            self._dirty()
            await asyncio.sleep(0.15)
            return self._out(ent, False)
