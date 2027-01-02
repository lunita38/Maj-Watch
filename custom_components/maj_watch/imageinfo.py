"""Informations publiques d'une image Docker : dépôt du projet (étiquette OCI, description Docker Hub) et derniers tags.

Seuls Docker Hub et ghcr.io sont interrogés, sans identifiant (jeton anonyme du registre).
"""

from __future__ import annotations

import re
import time
from typing import Any
from urllib.parse import urljoin, urlparse

from .webfeed import _safe_host

TTL = 21600
TIMEOUT = 12
_CACHE: dict[str, tuple[float, dict[str, Any]]] = {}
_GH = re.compile(r"github\.com/([A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+?)(?:\.git)?(?=$|[/#?\s)\]>\"'`,;])")
_GENERIC = {"docker-library/official-images", "docker-library/docs", "docker/docs", "docker/hub-feedback", "docker/roadmap"}
_ACCEPT = ", ".join(
    (
        "application/vnd.oci.image.index.v1+json",
        "application/vnd.docker.distribution.manifest.list.v2+json",
        "application/vnd.oci.image.manifest.v1+json",
        "application/vnd.docker.distribution.manifest.v2+json",
    )
)
_HEAD = {"User-Agent": "MAJ-Watch (Home Assistant)"}


def parse_image(image: str) -> tuple[str, str, str]:
    """(registre, chemin, étiquette) ; lève ValueError si l'image n'est pas prise en charge."""
    img = image.strip().split("@", 1)[0]
    tag = "latest"
    last = img.rsplit("/", 1)[-1]
    if ":" in last:
        img, tag = img.rsplit(":", 1)
    parts = [p for p in img.split("/") if p]
    if not parts:
        raise ValueError("image vide")
    reg = "docker.io"
    if len(parts) > 1 and re.search(r"[.:]", parts[0]):
        reg = parts.pop(0)
    if reg == "lscr.io":
        reg = "ghcr.io"
    if reg not in ("docker.io", "ghcr.io"):
        raise ValueError("registre non pris en charge")
    if reg == "docker.io" and len(parts) == 1:
        parts.insert(0, "library")
    return reg, "/".join(parts), tag


def _repo_from(text: str) -> str:
    for m in _GH.finditer(text or ""):
        r = m.group(1)
        if r.lower() not in _GENERIC and not r.lower().startswith("docker-library/"):
            return r
    return ""


async def _get(session: Any, url: str, headers: dict[str, str], *, as_json: bool = True, auth_host: str = "") -> Any:
    """GET avec redirections contrôlées (le jeton n'est envoyé qu'à l'hôte d'origine)."""
    cur = url
    for _ in range(4):
        p = urlparse(cur)
        if p.scheme != "https" or not await _safe_host(p.hostname or ""):
            raise ValueError("adresse refusée")
        h = dict(_HEAD)
        h.update({k: v for k, v in headers.items() if k != "Authorization" or p.hostname == auth_host})
        async with session.get(cur, allow_redirects=False, headers=h, timeout=_timeout()) as r:
            if r.status in (301, 302, 303, 307, 308) and r.headers.get("Location"):
                cur = urljoin(cur, r.headers["Location"])
                continue
            if r.status != 200:
                raise ValueError(f"réponse {r.status}")
            data = b""
            async for chunk in r.content.iter_chunked(65536):
                data += chunk
                if len(data) > 2_000_000:
                    raise ValueError("réponse trop volumineuse")
            if not as_json:
                return data
            import json

            return json.loads(data.decode("utf-8", "replace"))
    raise ValueError("trop de redirections")


def _timeout() -> Any:
    import aiohttp

    return aiohttp.ClientTimeout(total=TIMEOUT)


async def _labels(session: Any, reg: str, path: str, tag: str) -> dict[str, str]:
    host, tok = (
        ("registry-1.docker.io", f"https://auth.docker.io/token?service=registry.docker.io&scope=repository:{path}:pull")
        if reg == "docker.io"
        else ("ghcr.io", f"https://ghcr.io/token?scope=repository:{path}:pull")
    )
    token = (await _get(session, tok, {})).get("token") or ""
    hd = {"Authorization": f"Bearer {token}", "Accept": _ACCEPT}
    base = f"https://{host}/v2/{path}"
    m = await _get(session, f"{base}/manifests/{tag}", hd, auth_host=host)
    if "manifests" in m:
        pick = next(
            (x for x in m["manifests"] if (x.get("platform") or {}).get("os") == "linux" and (x.get("platform") or {}).get("architecture") == "amd64"),
            None,
        )
        if not pick:
            return {}
        m = await _get(session, f"{base}/manifests/{pick['digest']}", hd, auth_host=host)
    cfg = (m.get("config") or {}).get("digest")
    if not cfg:
        return {}
    blob = await _get(session, f"{base}/blobs/{cfg}", {"Authorization": f"Bearer {token}"}, auth_host=host)
    lab = ((blob.get("config") or {}).get("Labels")) or {}
    return {k: str(v) for k, v in lab.items() if isinstance(k, str) and k.startswith("org.opencontainers.image.")}


async def info(session: Any, image: str) -> dict[str, Any]:
    """{'repo', 'how': 'label'|'description'|'', 'page', 'desc', 'tags': [{'name','at'}]}"""
    reg, path, tag = parse_image(image)
    key = f"{reg}/{path}:{tag}"
    hit = _CACHE.get(key)
    if hit and time.time() - hit[0] < TTL:
        return hit[1]
    out: dict[str, Any] = {"repo": "", "how": "", "page": "", "desc": "", "tags": []}
    try:
        lab = await _labels(session, reg, path, tag)
        for k in ("org.opencontainers.image.source", "org.opencontainers.image.url", "org.opencontainers.image.documentation"):
            r = _repo_from(lab.get(k, ""))
            if r:
                out["repo"], out["how"] = r, "label"
                break
    except (ValueError, OSError, KeyError, TypeError, AttributeError):
        pass
    if reg == "docker.io":
        ns, name = path.split("/", 1)
        out["page"] = f"https://hub.docker.com/{'_' if ns == 'library' else 'r/' + ns}/{name}"
        try:
            d = await _get(session, f"https://hub.docker.com/v2/repositories/{ns}/{name}/", {})
            out["desc"] = str(d.get("description") or "")[:300]
            if not out["repo"]:
                r = _repo_from(str(d.get("full_description") or ""))
                # la description cite souvent d'autres projets (docker/compose, watchtower…) : on ne garde que
                # un dépôt dont le nom ressemble à celui de l'image
                nm = re.sub(r"[^a-z0-9]", "", name.lower())
                rn = re.sub(r"[^a-z0-9]", "", r.split("/")[-1].lower()) if r else ""
                if r and nm and rn and (nm in rn or rn in nm):
                    out["repo"], out["how"] = r, "description"
        except (ValueError, OSError, KeyError, TypeError, AttributeError):
            pass
        try:
            t = await _get(session, f"https://hub.docker.com/v2/repositories/{ns}/{name}/tags?page_size=8&ordering=last_updated", {})
            out["tags"] = [{"name": str(x.get("name", "")), "at": str(x.get("last_updated") or "")} for x in (t.get("results") or [])][:8]
        except (ValueError, OSError, KeyError, TypeError, AttributeError):
            pass
    else:
        out["page"] = f"https://ghcr.io/{path}"
    if len(_CACHE) > 80:
        _CACHE.pop(min(_CACHE, key=lambda k: _CACHE[k][0]))
    _CACHE[key] = (time.time(), out)
    return out
