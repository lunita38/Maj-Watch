"""Enregistre chaque mise à jour installée (au-delà de la durée de conservation de l'historique de HA)."""

from __future__ import annotations

import time
from typing import Any

from homeassistant.const import EVENT_STATE_CHANGED
from homeassistant.core import Event, HomeAssistant, callback

from .const import HISTORY_MAX
from .store import MajKV


@callback
def async_start_history(hass: HomeAssistant, kv: MajKV):
    """Écoute les entités `update` ; retourne la fonction qui arrête l'écoute."""

    @callback
    def _changed(event: Event) -> None:
        eid = str(event.data.get("entity_id", ""))
        if not eid.startswith("update."):
            return
        old, new = event.data.get("old_state"), event.data.get("new_state")
        if old is None or new is None:
            return
        before = old.attributes.get("installed_version")
        after = new.attributes.get("installed_version")
        if not before or not after or before == after:
            return
        rec = kv.get("history") or {"v": 1, "since": int(time.time()), "e": []}
        events: list[dict[str, Any]] = rec.get("e", [])
        events.append(
            {
                "id": eid,
                "n": str(new.attributes.get("title") or new.attributes.get("friendly_name") or eid),
                "f": str(before),
                "v": str(after),
                "t": int(time.time()),
                "u": str(new.attributes.get("release_url") or ""),
            }
        )
        rec["e"] = events[-HISTORY_MAX:]
        kv.set("history", rec)

    return hass.bus.async_listen(EVENT_STATE_CHANGED, _changed)
