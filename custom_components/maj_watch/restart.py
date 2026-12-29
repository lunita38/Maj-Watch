"""Redémarrages de Home Assistant : ce qui en attend un, prochain passage planifié, blueprint fourni."""

from __future__ import annotations

from datetime import datetime, time, timedelta
import hashlib
import json
from pathlib import Path
from typing import Any

from homeassistant.core import HomeAssistant, callback
from homeassistant.helpers import issue_registry as ir
from homeassistant.util import dt as dt_util

BLUEPRINT = "redemarrage_planifie.yaml"
BLUEPRINT_KEY = "blueprint_restart"  # empreinte de la dernière version installée par l'intégration
RESTART_ACTIONS = ("homeassistant.restart", "hassio.host_reboot")
DAYS = ("mon", "tue", "wed", "thu", "fri", "sat", "sun")


def _list(v: Any) -> list[Any]:
    if v is None:
        return []
    return list(v) if isinstance(v, (list, tuple)) else [v]


def _get(conf: dict[str, Any], *keys: str) -> Any:
    """Première clé présente (anciens et nouveaux noms : trigger/triggers, platform/trigger…)."""
    return next((conf[k] for k in keys if k in conf), None)


# --- Ce qui attend un redémarrage ---------------------------------------------
@callback
def pending(hass: HomeAssistant) -> list[str]:
    """Noms des éléments dont une réparation « redémarrage requis » est active (marketplace, HACS)."""
    out: list[str] = []
    for issue in ir.async_get(hass).issues.values():
        if not issue.active or not issue.issue_id.startswith("restart_required"):
            continue
        name = (issue.translation_placeholders or {}).get("name") or issue.issue_domain or issue.domain
        if name not in out:
            out.append(name)
    return sorted(out, key=str.casefold)


# --- Prochain redémarrage planifié --------------------------------------------
def _restarts(node: Any) -> bool:
    """La séquence contient-elle une action de redémarrage active ?"""
    if isinstance(node, (list, tuple)):
        return any(_restarts(x) for x in node)
    if not isinstance(node, dict) or node.get("enabled") is False:
        return False
    if _get(node, "action", "service") in RESTART_ACTIONS:
        return True
    return any(_restarts(v) for v in node.values() if isinstance(v, (dict, list, tuple)))


def _weekdays(node: dict[str, Any]) -> set[str]:
    days = _list(node.get("weekday"))
    return {str(d) for d in days} if days else set(DAYS)


def _clock(hass: HomeAssistant, at: Any) -> tuple[time | None, datetime | None]:
    """Heure quotidienne ou date précise visée par un déclencheur horaire."""
    if isinstance(at, dict):
        if at.get("offset"):
            return None, None  # décalage : trop rare pour être deviné
        at = at.get("entity_id")
    if not isinstance(at, str):
        return None, None
    if (state := hass.states.get(at)) is not None:
        if at.startswith("input_datetime."):
            if state.attributes.get("has_date"):
                moment = dt_util.parse_datetime(state.state)
                if moment and moment.tzinfo is None:
                    moment = moment.replace(tzinfo=dt_util.get_default_time_zone())
                return None, moment
            return dt_util.parse_time(state.state), None
        return None, dt_util.parse_datetime(state.state)
    return dt_util.parse_time(at), None


def _next_time(hass: HomeAssistant, trig: dict[str, Any], days: set[str], now: datetime) -> list[datetime]:
    days = days & _weekdays(trig)
    out: list[datetime] = []
    for at in _list(trig.get("at")):
        clock, moment = _clock(hass, at)
        if clock is not None:
            for i in range(8):
                day = (now + timedelta(days=i)).date()
                when = datetime.combine(day, clock, tzinfo=now.tzinfo)
                if when > now and DAYS[day.weekday()] in days:
                    out.append(when)
                    break
        elif moment is not None:
            moment = dt_util.as_local(moment)
            if moment > now and DAYS[moment.weekday()] in days:
                out.append(moment)
    return out


def _schedules(trig: dict[str, Any], kind: str) -> list[str]:
    """Plannings (schedule.*) dont le début déclenche l'automatisation."""
    if kind == "state":
        if "to" in trig and "on" not in _list(trig["to"]):
            return []
        ids = _list(trig.get("entity_id"))
    elif kind == "schedule.turned_on":
        ids = _list((trig.get("target") or {}).get("entity_id"))
    else:
        return []
    return [e for e in ids if isinstance(e, str) and e.startswith("schedule.")]


def _plan(hass: HomeAssistant, conf: dict[str, Any], now: datetime) -> tuple[bool, datetime | None]:
    """(planifié ?, prochaine date) d'une automatisation qui redémarre Home Assistant."""
    days = set(DAYS)
    for cond in _list(_get(conf, "conditions", "condition")):
        if isinstance(cond, dict) and cond.get("condition") == "time" and cond.get("enabled") is not False:
            days &= _weekdays(cond)
    planned, dates = False, []
    for trig in _list(_get(conf, "triggers", "trigger")):
        if not isinstance(trig, dict) or trig.get("enabled") is False:
            continue
        kind = str(_get(trig, "trigger", "platform") or "")
        if kind == "time":
            found = _next_time(hass, trig, days, now)
            planned = planned or bool(found)
            dates += found
        for entity_id in _schedules(trig, kind):
            state = hass.states.get(entity_id)
            if state is None:
                continue
            planned = True
            # « next_event » est le prochain début seulement quand le planning est inactif
            when = state.attributes.get("next_event")
            if isinstance(when, str):
                when = dt_util.parse_datetime(when)
            if state.state == "off" and isinstance(when, datetime):
                when = dt_util.as_local(when)
                if when > now and DAYS[when.weekday()] in days:
                    dates.append(when)
    return planned, min(dates, default=None)


def _conditional(conf: dict[str, Any]) -> bool:
    """L'automatisation vérifie-t-elle qu'un redémarrage est attendu ?"""
    if (conf.get("variables") or {}).get("si_necessaire") is False:
        return False
    text = json.dumps([_get(conf, "conditions", "condition"), _get(conf, "actions", "action")], default=str)
    return "restart_required" in text


@callback
def overview(hass: HomeAssistant) -> dict[str, Any]:
    """Résumé pour la carte Mises à jour."""
    now = dt_util.now()
    best: dict[str, Any] | None = None
    when: datetime | None = None
    component = hass.data.get("automation")
    for auto in component.entities if component else ():
        conf = getattr(auto, "raw_config", None)
        if not conf or not auto.is_on or not _restarts(_get(conf, "actions", "action")):
            continue
        planned, date = _plan(hass, conf, now)
        if not planned:
            continue
        if best is None or (date is not None and (when is None or date < when)):
            when = date
            best = {"entity_id": auto.entity_id, "name": auto.name, "conditional": _conditional(conf)}
    return {"pending": pending(hass), "next": when.isoformat() if when else None, "automation": best}


# --- Blueprint ----------------------------------------------------------------
def install_blueprint(target_dir: str, known: str | None) -> str | None:
    """Copie le blueprint ; retourne son empreinte s'il a été écrit.

    Un fichier modifié ou supprimé par l'utilisateur n'est jamais remplacé.
    """
    source = (Path(__file__).parent / "blueprints" / "automation" / BLUEPRINT).read_bytes()
    digest = hashlib.sha256(source).hexdigest()
    target = Path(target_dir) / BLUEPRINT
    if target.is_file():
        current = hashlib.sha256(target.read_bytes()).hexdigest()
        if current == digest:
            return digest if known != digest else None
        if current != known:
            return None
    elif known:
        return None
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_bytes(source)
    return digest


async def async_install_blueprint(hass: HomeAssistant, kv: Any) -> None:
    """Rend le blueprint disponible dans Paramètres → Automatisations → Blueprints."""
    folder = hass.config.path("blueprints", "automation", "maj_watch")
    digest = await hass.async_add_executor_job(install_blueprint, folder, kv.get(BLUEPRINT_KEY))
    if digest:
        kv.set(BLUEPRINT_KEY, digest)
