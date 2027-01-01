"""Commandes WebSocket utilisées par les cartes du tableau de bord."""

from __future__ import annotations

import asyncio
import time
from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant, callback

from .const import DOMAIN
from .github import is_allowed
from .const import HISTORY_MAX, TREND_MAX, VERSION
from .restart import overview
from .imageinfo import info as image_info
from .webfeed import fetch as web_fetch
from .store import KEYS, build_export, import_data


def _entry(hass: HomeAssistant) -> Any:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    return entries[0] if entries else None


def async_register_commands(hass: HomeAssistant) -> None:
    """Déclare maj_watch/github et maj_watch/status."""
    websocket_api.async_register_command(hass, ws_github)
    websocket_api.async_register_command(hass, ws_status)
    websocket_api.async_register_command(hass, ws_kv_get)
    websocket_api.async_register_command(hass, ws_kv_set)
    websocket_api.async_register_command(hass, ws_kv_patch)
    websocket_api.async_register_command(hass, ws_repo_info)
    websocket_api.async_register_command(hass, ws_insights)
    websocket_api.async_register_command(hass, ws_export)
    websocket_api.async_register_command(hass, ws_import)
    websocket_api.async_register_command(hass, ws_restart)
    websocket_api.async_register_command(hass, ws_web_changelog)
    websocket_api.async_register_command(hass, ws_image_info)


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        vol.Required("type"): "maj_watch/github",
        vol.Required("path"): str,
        vol.Optional("prio", default=2): vol.All(int, vol.Range(min=0, max=2)),
    }
)
@websocket_api.async_response
async def ws_github(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Relaie une requête GitHub autorisée, avec cache et quota communs."""
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "MAJ Watch n'est pas chargée")
        return
    if not is_allowed(msg["path"]):
        connection.send_error(msg["id"], "invalid_path", "Chemin GitHub non autorisé")
        return
    connection.send_result(msg["id"], await entry.runtime_data.client.get(msg["path"], msg["prio"]))


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "maj_watch/status"})
@websocket_api.async_response
async def ws_status(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Quota GitHub et dernier passage de la collecte."""
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "MAJ Watch n'est pas chargée")
        return
    data = entry.runtime_data
    connection.send_result(
        msg["id"],
        {
            **data.client.rate(),
            "cache": data.client.cache_size,
            "collect": data.coordinator.data or {},
            "quota": ((data.kv.get("quota") if data.kv else None) or {}).get("s", [])[-48:],
        },
    )


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "maj_watch/kv_get", vol.Required("key"): vol.In(KEYS)})
@websocket_api.async_response
async def ws_kv_get(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Lit une donnée mémorisée côté serveur (None si elle n'existe pas encore)."""
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "MAJ Watch n'est pas chargée")
        return
    connection.send_result(msg["id"], {"value": entry.runtime_data.kv.get(msg["key"])})


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): "maj_watch/kv_set", vol.Required("key"): vol.In(KEYS), vol.Required("value"): object}
)
@websocket_api.async_response
async def ws_kv_set(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Mémorise une donnée côté serveur."""
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "MAJ Watch n'est pas chargée")
        return
    if not entry.runtime_data.kv.set(msg["key"], msg["value"]):
        connection.send_error(msg["id"], "too_large", "Donnée trop volumineuse")
        return
    connection.send_result(msg["id"], {"ok": True})


PATCH_FIELDS = {"majpins": "p", "majnotes": "n", "majread": "r", "majtasks": "t", "majlinks": "l"}


@websocket_api.require_admin
@websocket_api.websocket_command(
    {
        vol.Required("type"): "maj_watch/kv_patch",
        vol.Required("key"): vol.In(tuple(PATCH_FIELDS)),
        vol.Optional("set", default={}): dict,
        vol.Optional("delete", default=[]): [str],
    }
)
@websocket_api.async_response
async def ws_kv_patch(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Modifie quelques éléments d'une donnée sans écraser ce que les autres appareils ont ajouté."""
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "MAJ Watch n'est pas chargée")
        return
    kv, field = entry.runtime_data.kv, PATCH_FIELDS[msg["key"]]
    cur = kv.get(msg["key"])
    cur = dict(cur) if isinstance(cur, dict) else {"v": 1}
    items = dict(cur.get(field) or {})
    items.update(msg["set"])
    for k in msg["delete"]:
        items.pop(k, None)
    cur[field] = items
    if not kv.set(msg["key"], cur):
        connection.send_error(msg["id"], "too_large", "Donnée trop volumineuse")
        return
    connection.send_result(msg["id"], {"value": cur})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "maj_watch/repo_info"})
@websocket_api.async_response
async def ws_repo_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """État GraphQL des dépôts (archivé, renommé, activité, issues)."""
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "MAJ Watch n'est pas chargée")
        return
    connection.send_result(msg["id"], entry.runtime_data.coordinator.repo_info())


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "maj_watch/insights", vol.Optional("months", default=12): vol.All(int, vol.Range(min=1, max=60))})
@websocket_api.async_response
async def ws_insights(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Historique long, tendances des dépôts et consommation du quota."""
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "MAJ Watch n'est pas chargée")
        return
    data = entry.runtime_data
    hist = data.kv.get("history") or {"since": 0, "e": []}
    limit = time.time() - msg["months"] * 30.5 * 86400
    connection.send_result(
        msg["id"],
        {
            "since": hist.get("since", 0),
            "events": [e for e in hist.get("e", []) if e.get("t", 0) >= limit],
            "trend": (data.kv.get("trend") or {}).get("s", {}),
            "info": data.coordinator.repo_info(),
            "quota": (data.kv.get("quota") or {}).get("s", []),
            "now": int(time.time()),
        },
    )


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "maj_watch/export"})
@websocket_api.async_response
async def ws_export(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Exporte épingles, notes, historique et tendances."""
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "MAJ Watch n'est pas chargée")
        return
    connection.send_result(msg["id"], build_export(entry.runtime_data.kv, VERSION, time.time()))


@websocket_api.require_admin
@websocket_api.websocket_command(
    {vol.Required("type"): "maj_watch/import", vol.Required("data"): dict, vol.Optional("mode", default="merge"): vol.In(("merge", "replace"))}
)
@websocket_api.async_response
async def ws_import(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Importe un export (fusion par défaut, remplacement sur demande)."""
    entry = _entry(hass)
    if entry is None:
        connection.send_error(msg["id"], "not_loaded", "MAJ Watch n'est pas chargée")
        return
    try:
        done = import_data(entry.runtime_data.kv, msg["data"], msg["mode"], HISTORY_MAX, TREND_MAX)
    except ValueError as err:
        connection.send_error(msg["id"], "invalid_export", str(err))
        return
    await entry.runtime_data.kv.async_save()
    connection.send_result(msg["id"], {"imported": done})


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "maj_watch/restart"})
@callback
def ws_restart(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Éléments qui attendent un redémarrage et prochain redémarrage planifié."""
    connection.send_result(msg["id"], overview(hass))


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "maj_watch/web_changelog", vol.Required("url"): vol.All(str, vol.Length(max=500))})
@websocket_api.async_response
async def ws_web_changelog(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Lit le changelog d'un projet hors GitHub (flux Atom/RSS, Markdown ou page Web)."""
    from homeassistant.helpers.aiohttp_client import async_get_clientsession

    try:
        connection.send_result(msg["id"], await web_fetch(async_get_clientsession(hass), msg["url"]))
    except (ValueError, OSError, asyncio.TimeoutError) as err:
        connection.send_error(msg["id"], "fetch_failed", str(err) or err.__class__.__name__)


@websocket_api.require_admin
@websocket_api.websocket_command({vol.Required("type"): "maj_watch/image_info", vol.Required("image"): vol.All(str, vol.Length(max=300))})
@websocket_api.async_response
async def ws_image_info(hass: HomeAssistant, connection: websocket_api.ActiveConnection, msg: dict[str, Any]) -> None:
    """Dépôt du projet et derniers tags d'une image Docker (Docker Hub ou ghcr.io)."""
    from homeassistant.helpers.aiohttp_client import async_get_clientsession

    try:
        connection.send_result(msg["id"], await image_info(async_get_clientsession(hass), msg["image"]))
    except (ValueError, OSError, asyncio.TimeoutError) as err:
        connection.send_error(msg["id"], "fetch_failed", str(err) or err.__class__.__name__)
