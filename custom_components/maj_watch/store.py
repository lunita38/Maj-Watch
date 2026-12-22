"""Stockage durable des données calculées par les cartes (partagé entre tous les appareils)."""

from __future__ import annotations

import json
from typing import Any

# Clés que les cartes peuvent lire et écrire
KEYS = ("majh_store", "majp_store", "majf_store", "majpins", "majnotes", "majread", "majtasks", "majlinks")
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


# --- Export / import ---------------------------------------------------------
EXPORT_KEYS = ("majpins", "majnotes", "majread", "majtasks", "majlinks", "history", "trend")
FORMAT = 1


def build_export(kv: MajKV, version: str, now: float) -> dict[str, Any]:
    """Données de l'utilisateur (épingles, notes, historique, tendances) ; les caches sont exclus."""
    return {
        "app": "maj_watch",
        "format": FORMAT,
        "version": version,
        "exported_at": int(now),
        "data": {k: kv.get(k) for k in EXPORT_KEYS if kv.get(k) is not None},
    }


def _valid(key: str, v: Any) -> bool:
    if not isinstance(v, dict):
        return False
    if key == "majpins":
        return isinstance(v.get("p", {}), dict)
    if key == "majnotes":
        return isinstance(v.get("n", {}), dict) and all(isinstance(x, dict) for x in v.get("n", {}).values())
    if key == "majread":
        return isinstance(v.get("r", {}), dict)
    if key == "majtasks":
        return isinstance(v.get("t", {}), dict) and all(isinstance(x, dict) for x in v.get("t", {}).values())
    if key == "majlinks":
        return isinstance(v.get("l", {}), dict) and all(isinstance(x, str) for x in v.get("l", {}).values())
    if key == "history":
        return isinstance(v.get("e", []), list) and all(
            isinstance(x, dict) and isinstance(x.get("id"), str) and isinstance(x.get("t"), (int, float))
            for x in v.get("e", [])
        )
    if key == "trend":
        s = v.get("s", {})
        return isinstance(s, dict) and all(isinstance(x, list) for x in s.values())
    return False


def merge_value(key: str, cur: Any, new: dict[str, Any], history_max: int, trend_max: int) -> dict[str, Any]:
    """Fusionne une valeur importée avec l'existante (sans rien perdre)."""
    cur = cur if isinstance(cur, dict) else {}
    if key == "majpins":
        return {"v": 1, "p": {**cur.get("p", {}), **new.get("p", {})}}
    if key == "majnotes":
        out = dict(cur.get("n", {}))
        for k, n in new.get("n", {}).items():
            if k not in out or float(n.get("at") or 0) >= float(out[k].get("at") or 0):
                out[k] = n
        return {"v": 1, "n": out}
    if key == "majread":
        return {"v": 1, "r": {**cur.get("r", {}), **new.get("r", {})}}
    if key == "majtasks":
        return {"v": 1, "t": {**cur.get("t", {}), **new.get("t", {})}}
    if key == "majlinks":
        return {"v": 1, "l": {**cur.get("l", {}), **new.get("l", {})}}
    if key == "history":
        seen = {(e["id"], e["t"], e.get("v")): e for e in cur.get("e", [])}
        for e in new.get("e", []):
            seen.setdefault((e["id"], e["t"], e.get("v")), e)
        ev = sorted(seen.values(), key=lambda e: e["t"])[-history_max:]
        since = min([x for x in (cur.get("since"), new.get("since")) if x] or [ev[0]["t"] if ev else 0])
        return {"v": 1, "since": since, "e": ev}
    if key == "trend":
        out = {k: list(v) for k, v in cur.get("s", {}).items()}
        for repo, samples in new.get("s", {}).items():
            days = {int(x[0]): x for x in out.get(repo, []) if x}
            for x in samples:
                if x:
                    days.setdefault(int(x[0]), x)
            out[repo] = [days[d] for d in sorted(days)][-trend_max:]
        return {"v": 1, "s": out}
    return new


def import_data(kv: MajKV, payload: dict[str, Any], mode: str, history_max: int, trend_max: int) -> list[str]:
    """Importe un export ; retourne les clés importées. Lève ValueError si le fichier est invalide."""
    if payload.get("app") != "maj_watch" or payload.get("format") != FORMAT:
        raise ValueError("Fichier d'export MAJ Watch non reconnu")
    data = payload.get("data")
    if not isinstance(data, dict):
        raise ValueError("Export sans données")
    done = []
    for key, val in data.items():
        if key not in EXPORT_KEYS:
            continue
        if not _valid(key, val):
            raise ValueError(f"Données invalides : {key}")
    for key, val in data.items():
        if key not in EXPORT_KEYS:
            continue
        merged = val if mode == "replace" else merge_value(key, kv.get(key), val, history_max, trend_max)
        if not kv.set(key, merged):
            raise ValueError(f"Données trop volumineuses : {key}")
        done.append(key)
    return done
