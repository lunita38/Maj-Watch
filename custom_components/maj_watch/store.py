"""Stockage durable des données calculées par les cartes (partagé entre tous les appareils)."""

from __future__ import annotations

import json
from typing import Any

# Clés que les cartes peuvent lire et écrire
KEYS = ("majh_store", "majp_store", "majf_store", "majpins")
MAX_BYTES = 3_000_000


class MajKV:
    """Petit dictionnaire clé -> valeur JSON, sauvegardé avec les données de Home Assistant."""

    def __init__(self, store: Any) -> None:
        self._store = store
        self._data: dict[str, Any] = {}

    async def async_load(self) -> None:
        data = await self._store.async_load()
        if isinstance(data, dict):
            self._data = data

    def get(self, key: str) -> Any:
        return self._data.get(key)

    def set(self, key: str, value: Any) -> bool:
        """False si la valeur dépasse la taille maximale."""
        if len(json.dumps(value, ensure_ascii=False)) > MAX_BYTES:
            return False
        self._data[key] = value
        self._store.async_delay_save(lambda: self._data, 30)
        return True

    async def async_save(self) -> None:
        await self._store.async_save(self._data)
