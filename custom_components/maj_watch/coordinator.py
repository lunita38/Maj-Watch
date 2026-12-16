"""Collecte de fond : prépare le cache GitHub pour les cartes de la vue MAJ."""

from __future__ import annotations

import json
import logging
import re
import time
from datetime import datetime, timedelta
from typing import Any

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import entity_registry as er
from homeassistant.helpers.update_coordinator import DataUpdateCoordinator

from .const import DOMAIN, STALE_AFTER
from .github import GitHubClient

_LOGGER = logging.getLogger(__name__)
_REPO = re.compile(r"github\.com/([^/\s]+/[^/#?\s]+)", re.I)


def _ts(value: Any) -> float:
    try:
        return datetime.fromisoformat(str(value).replace("Z", "+00:00")).timestamp()
    except ValueError:
        return 0.0


_BAD_OWNERS = {"yourusername", "your-username", "username", "example"}


def parse_repo(url: str) -> str | None:
    """Premier dépôt GitHub d'une URL d'application (None si absent ou modèle non rempli)."""
    m = _REPO.search(url or "")
    if not m:
        return None
    full = m.group(1)
    full = full[:-4] if full.endswith(".git") else full
    return None if full.split("/")[0].lower() in _BAD_OWNERS else full


def addon_infos(hass: HomeAssistant) -> list[dict[str, Any]]:
    """Applications installées d'après le Supervisor (liste vide hors HAOS/Supervised)."""
    try:
        from homeassistant.components.hassio import get_addons_info  # noqa: PLC0415

        info = get_addons_info(hass) or {}
    except Exception:  # noqa: BLE001
        return []
    return [{"slug": s, "name": i.get("name", s), "url": i.get("url") or ""} for s, i in info.items()]


class MajWatchCoordinator(DataUpdateCoordinator[dict[str, Any]]):
    """Parcourt les dépôts du marketplace installés et réchauffe le cache."""

    def __init__(self, hass: HomeAssistant, entry: ConfigEntry, client: GitHubClient, minutes: int, kv: Any = None) -> None:
        super().__init__(hass, _LOGGER, name=DOMAIN, config_entry=entry, update_interval=timedelta(minutes=minutes))
        self.client = client
        self.kv = kv

    def repo_info(self) -> dict[str, Any]:
        """Dernier état GraphQL des dépôts : {"t": horodatage, "data": {...}}."""
        return (self.kv.get("repo_info") if self.kv else None) or {"t": 0, "data": {}}

    def repos(self) -> dict[str, str]:
        """Dépôt GitHub -> entité de mise à jour, pour les éléments du marketplace."""
        reg = er.async_get(self.hass)
        out: dict[str, str] = {}
        for state in self.hass.states.async_all("update"):
            entry = reg.async_get(state.entity_id)
            if entry is None or entry.platform not in ("marketplace", "hacs"):
                continue
            m = _REPO.search(str(state.attributes.get("release_url") or ""))
            if m:
                full = m.group(1)
                out[full[:-4] if full.endswith(".git") else full] = state.entity_id
        return out

    def apps(self) -> list[dict[str, Any]]:
        """Applications avec leur dépôt GitHub ; `shared` si plusieurs applications le partagent."""
        rows = []
        for a in addon_infos(self.hass):
            rows.append({**a, "repo": parse_repo(a["url"])})
        count: dict[str, int] = {}
        for r in rows:
            if r["repo"]:
                count[r["repo"].lower()] = count.get(r["repo"].lower(), 0) + 1
        for r in rows:
            r["shared"] = bool(r["repo"]) and count[r["repo"].lower()] > 1
        return rows

    async def _async_update_data(self) -> dict[str, Any]:
        client = self.client
        await client.async_probe()
        repos = self.repos()
        apps = self.apps()
        solo = {a["repo"] for a in apps if a["repo"] and not a["shared"]}
        shared = {a["repo"] for a in apps if a["repo"] and a["shared"]}
        for full in solo:
            repos.setdefault(full, "")
        keep = set(repos) | shared
        purged = client.purge_unused(keep) if keep else 0
        now = time.time()
        warmed, forks, errors = 0, 0, 0
        stale: list[str] = []
        paused = False
        for full in repos:
            res = await client.get(f"repos/{full}/releases?per_page=30", 2)
            if res.get("paused") and not res.get("stale"):
                paused = True
                break
            if res["status"] != 200:
                errors += int(res["status"] not in (404,))
                continue
            warmed += 1
            try:
                lst = json.loads(res["text"] or "[]")
            except ValueError:
                lst = []
            dates = [_ts(x.get("published_at") or x.get("created_at")) for x in lst if not x.get("draft")]
            newest = max(dates, default=0.0)
            if not newest or now - newest > STALE_AFTER:
                stale.append(full)
        info_n = {"archived": 0, "renamed": 0, "gone": 0}
        if not paused and self.kv is not None and client.authenticated:
            last = self.repo_info()
            if now - float(last.get("t") or 0) > 3 * 3600:
                got = await client.graphql_repos(sorted(keep))
                if got:
                    self.kv.set("repo_info", {"t": now, "data": got})
            for v in self.repo_info()["data"].values():
                for k in info_n:
                    info_n[k] += int(bool(v.get(k)))
        if not paused:
            for full in sorted(shared):
                res = await client.get(f"repos/{full}", 2)
                if res.get("paused") and not res.get("stale"):
                    paused = True
                    break
        if not paused:
            for full in stale:
                res = await client.get(f"repos/{full}/forks?sort=stargazers&per_page=100", 2)
                if res.get("paused") and not res.get("stale"):
                    paused = True
                    break
                forks += int(res["status"] == 200)
        _LOGGER.debug("Collecte : %s dépôts, %s inactifs, %s forks, pause=%s", warmed, len(stale), forks, paused)
        return {
            "repos": len(repos),
            "apps": len(apps),
            "apps_solo": len(solo),
            "apps_shared": len(shared),
            "apps_skipped": sum(1 for a in apps if not a["repo"]),
            "app_list": [
                {"slug": a["slug"], "name": a["name"], "repo": a["repo"], "shared": a["shared"]} for a in apps
            ],
            "warmed": warmed,
            "stale": len(stale),
            "forks": forks,
            "errors": errors,
            "purged": purged,
            "graphql": bool(client.authenticated),
            "archived": info_n["archived"],
            "renamed": info_n["renamed"],
            "gone": info_n["gone"],
            "paused": paused,
            "last_run": datetime.now().astimezone().isoformat(timespec="seconds"),
        }
