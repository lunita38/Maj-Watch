"""Commandes WebSocket utilisées par les cartes du tableau de bord."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.components import websocket_api
from homeassistant.core import HomeAssistant

from .const import DOMAIN
from .github import is_allowed


def _entry(hass: HomeAssistant) -> Any:
    entries = hass.config_entries.async_loaded_entries(DOMAIN)
    return entries[0] if entries else None


def async_register_commands(hass: HomeAssistant) -> None:
    """Déclare maj_watch/github et maj_watch/status."""
    websocket_api.async_register_command(hass, ws_github)
    websocket_api.async_register_command(hass, ws_status)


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
