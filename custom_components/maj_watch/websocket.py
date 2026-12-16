"""Commandes WebSocket utilisées par les cartes du tableau de bord."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .github import is_allowed
from .store import KEYS


def _entry(hass: HomeAssistant) -> Any:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    return entries[0] if entries else None


def async_register_commands(hass: HomeAssistant) -> None:
    """Déclare maj_watch/github et maj_watch/status."""
    websocket_api.async_register_command(hass, ws_github)
    websocket_api.async_register_command(hass, ws_status)
    websocket_api.async_register_command(hass, ws_kv_get)
    websocket_api.async_register_command(hass, ws_kv_set)
    websocket_api.async_register_command(hass, ws_repo_info)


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
        {**data.client.rate(), "cache": data.client.cache_size, "collect": data.coordinator.data or {}},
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
