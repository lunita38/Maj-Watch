"""MAJ Watch : collecte GitHub côté serveur pour la vue MAJ du tableau de bord."""

from __future__ import annotations

import asyncio
from dataclasses import dataclass

from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType

from .const import CONF_INTERVAL, CONF_TOKEN, DEFAULT_INTERVAL, DOMAIN
from .coordinator import MajWatchCoordinator
from .github import GitHubClient
from .websocket import async_register_commands

PLATFORMS = ["sensor"]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


@dataclass
class MajWatchData:
    """Objets partagés de l'intégration."""

    client: GitHubClient
    coordinator: MajWatchCoordinator


type MajWatchConfigEntry = ConfigEntry[MajWatchData]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Enregistre les commandes WebSocket utilisées par les cartes."""
    async_register_commands(hass)
    return True


async def async_setup_entry(hass: HomeAssistant, entry: MajWatchConfigEntry) -> bool:
    """Démarre le client GitHub et la collecte de fond."""
    token = (entry.options.get(CONF_TOKEN, entry.data.get(CONF_TOKEN)) or "").strip() or None
    minutes = int(entry.options.get(CONF_INTERVAL, DEFAULT_INTERVAL))
    client = GitHubClient(async_get_clientsession(hass), token, Store(hass, 1, f"{DOMAIN}.cache"))
    await client.async_load()
    coordinator = MajWatchCoordinator(hass, entry, client, minutes)
    coordinator.async_set_updated_data({})
    entry.runtime_data = MajWatchData(client, coordinator)
    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    entry.async_on_unload(entry.add_update_listener(_async_reload))

    async def _first_run() -> None:
        await asyncio.sleep(45)  # laisse Home Assistant finir de démarrer
        await coordinator.async_refresh()

    entry.async_create_background_task(hass, _first_run(), "maj_watch_first_run")
    return True


async def async_unload_entry(hass: HomeAssistant, entry: MajWatchConfigEntry) -> bool:
    """Arrête la collecte et sauvegarde le cache."""
    ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    if ok:
        await entry.runtime_data.client.async_save()
    return ok


async def _async_reload(hass: HomeAssistant, entry: MajWatchConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)
