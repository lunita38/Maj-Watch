"""Capteurs d'état de la collecte."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from homeassistant.components.sensor import SensorEntity, SensorStateClass
from homeassistant.core import HomeAssistant
from homeassistant.helpers.device_registry import DeviceEntryType, DeviceInfo
from homeassistant.helpers.entity_platform import AddEntitiesCallback
from homeassistant.helpers.update_coordinator import CoordinatorEntity

from .const import DOMAIN


async def async_setup_entry(hass: HomeAssistant, entry: Any, async_add_entities: AddEntitiesCallback) -> None:
    """Crée les deux capteurs."""
    coordinator = entry.runtime_data.coordinator
    async_add_entities([RemainingSensor(entry), ReposSensor(entry)])


class _Base(CoordinatorEntity):
    _attr_has_entity_name = True

    def __init__(self, entry: Any) -> None:
        super().__init__(entry.runtime_data.coordinator)
        self._client = entry.runtime_data.client
        self._attr_device_info = DeviceInfo(
            identifiers={(DOMAIN, entry.entry_id)}, name="MAJ Watch", entry_type=DeviceEntryType.SERVICE
        )


class RemainingSensor(_Base, SensorEntity):
    """Requêtes GitHub encore disponibles cette heure."""

    _attr_name = "GitHub requêtes restantes"
    _attr_icon = "mdi:github"
    _attr_state_class = SensorStateClass.MEASUREMENT

    def __init__(self, entry: Any) -> None:
        super().__init__(entry)
        self._attr_unique_id = f"{entry.entry_id}_remaining"

    @property
    def native_value(self) -> int | None:
        return self._client.remaining

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        c = self._client
        reset = datetime.fromtimestamp(c.reset, timezone.utc).isoformat() if c.reset else None
        return {"limite": c.limit, "remise_a_zero": reset, "jeton": c.authenticated, "en_pause": c.paused(2)}


class ReposSensor(_Base, SensorEntity):
    """Dépôts du marketplace suivis par la collecte."""

    _attr_name = "Dépôts surveillés"
    _attr_icon = "mdi:source-repository-multiple"

    def __init__(self, entry: Any) -> None:
        super().__init__(entry)
        self._attr_unique_id = f"{entry.entry_id}_repos"

    @property
    def native_value(self) -> int | None:
        return (self.coordinator.data or {}).get("repos")

    @property
    def extra_state_attributes(self) -> dict[str, Any]:
        d = self.coordinator.data or {}
        return {k: d.get(k) for k in ("apps", "apps_solo", "apps_shared", "apps_skipped", "graphql", "archived", "renamed", "gone", "warmed", "stale", "forks", "errors", "purged", "paused", "last_run")}
