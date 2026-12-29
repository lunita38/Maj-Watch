"""MAJ Watch : collecte GitHub côté serveur pour la vue MAJ du tableau de bord."""

from __future__ import annotations

import asyncio
import logging
from dataclasses import dataclass
from pathlib import Path

from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.http import StaticPathConfig
from homeassistant.config_entries import ConfigEntry
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.storage import Store
from homeassistant.helpers.typing import ConfigType

from .const import CARDS_URL, CONF_INTERVAL, CONF_TOKEN, DEFAULT_INTERVAL, DOMAIN, VERSION
from .coordinator import MajWatchCoordinator
from .history import async_start_history
from .restart import async_install_blueprint
from .store import MajKV
from .github import GitHubClient
from .websocket import async_register_commands

_LOGGER = logging.getLogger(__name__)
PLATFORMS = ["sensor"]
CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)


@dataclass
class MajWatchData:
    """Objets partagés de l'intégration."""

    client: GitHubClient
    coordinator: MajWatchCoordinator
    kv: MajKV


type MajWatchConfigEntry = ConfigEntry[MajWatchData]


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Enregistre les commandes WebSocket et sert les cartes du tableau de bord."""
    async_register_commands(hass)
    js = Path(__file__).parent / "www" / "maj-watch-cards.js"
    if js.is_file():
        await hass.http.async_register_static_paths([StaticPathConfig(CARDS_URL, str(js), False)])
        add_extra_js_url(hass, f"{CARDS_URL}?v={VERSION}")
    return True


async def async_setup_entry(hass: HomeAssistant, entry: MajWatchConfigEntry) -> bool:
    """Démarre le client GitHub et la collecte de fond."""
    token = (entry.options.get(CONF_TOKEN, entry.data.get(CONF_TOKEN)) or "").strip() or None
    minutes = int(entry.options.get(CONF_INTERVAL, DEFAULT_INTERVAL))
    client = GitHubClient(async_get_clientsession(hass), token, Store(hass, 1, f"{DOMAIN}.cache"))
    await client.async_load()
    kv = MajKV(Store(hass, 1, f"{DOMAIN}.data"))
    await kv.async_load()
    try:
        await async_install_blueprint(hass, kv)
    except OSError as err:  # le blueprint est facultatif : ne bloque jamais l'intégration
        _LOGGER.warning("Blueprint non installé : %s", err)
    coordinator = MajWatchCoordinator(hass, entry, client, minutes, kv)
    coordinator.async_set_updated_data({})
    entry.runtime_data = MajWatchData(client, coordinator, kv)
    entry.async_on_unload(async_start_history(hass, kv))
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
        await entry.runtime_data.kv.async_save()
    return ok


async def _async_reload(hass: HomeAssistant, entry: MajWatchConfigEntry) -> None:
    await hass.config_entries.async_reload(entry.entry_id)
