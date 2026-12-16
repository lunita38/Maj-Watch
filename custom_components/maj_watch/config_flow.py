"""Configuration de MAJ Watch."""

from __future__ import annotations

from typing import Any

import voluptuous as vol

from homeassistant.config_entries import ConfigFlow, ConfigFlowResult, OptionsFlow
from homeassistant.core import callback
from homeassistant.helpers.aiohttp_client import async_get_clientsession
from homeassistant.helpers.selector import (
    BooleanSelector,
    NumberSelector,
    NumberSelectorConfig,
    NumberSelectorMode,
    TextSelector,
    TextSelectorConfig,
    TextSelectorType,
)

from .const import CONF_INTERVAL, CONF_NOTIFY, CONF_TOKEN, DEFAULT_INTERVAL, DOMAIN


def _schema(token: str = "", interval: int = DEFAULT_INTERVAL, notify: bool = True) -> vol.Schema:
    return vol.Schema(
        {
            vol.Optional(CONF_TOKEN, default=token): TextSelector(TextSelectorConfig(type=TextSelectorType.PASSWORD)),
            vol.Required(CONF_NOTIFY, default=notify): BooleanSelector(),
            vol.Required(CONF_INTERVAL, default=interval): NumberSelector(
                NumberSelectorConfig(min=10, max=240, step=5, unit_of_measurement="min", mode=NumberSelectorMode.BOX)
            ),
        }
    )


async def _check_token(hass: Any, token: str) -> str | None:
    """Teste le jeton ; retourne le code d'erreur ou None."""
    if not token:
        return None
    try:
        resp = await async_get_clientsession(hass).get(
            "https://api.github.com/rate_limit",
            headers={"Authorization": "Bearer " + token, "Accept": "application/vnd.github+json", "User-Agent": "maj-watch"},
        )
        status = resp.status
        resp.release()
    except Exception:  # noqa: BLE001
        return "cannot_connect"
    return "invalid_auth" if status == 401 else (None if status == 200 else "cannot_connect")


class MajWatchConfigFlow(ConfigFlow, domain=DOMAIN):
    """Étape de configuration unique."""

    VERSION = 1

    async def async_step_user(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        errors: dict[str, str] = {}
        if user_input is not None:
            token = (user_input.get(CONF_TOKEN) or "").strip()
            err = await _check_token(self.hass, token)
            if err is None:
                return self.async_create_entry(
                    title="MAJ Watch",
                    data={CONF_TOKEN: token},
                    options={CONF_TOKEN: token, CONF_INTERVAL: int(user_input[CONF_INTERVAL]), CONF_NOTIFY: bool(user_input[CONF_NOTIFY])},
                )
            errors["base"] = err
        return self.async_show_form(step_id="user", data_schema=_schema(), errors=errors)

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: Any) -> OptionsFlow:
        return MajWatchOptionsFlow()


class MajWatchOptionsFlow(OptionsFlow):
    """Modifier le jeton ou l'intervalle."""

    async def async_step_init(self, user_input: dict[str, Any] | None = None) -> ConfigFlowResult:
        errors: dict[str, str] = {}
        entry = self.config_entry
        if user_input is not None:
            token = (user_input.get(CONF_TOKEN) or "").strip()
            err = await _check_token(self.hass, token)
            if err is None:
                return self.async_create_entry(data={CONF_TOKEN: token, CONF_INTERVAL: int(user_input[CONF_INTERVAL]), CONF_NOTIFY: bool(user_input[CONF_NOTIFY])})
            errors["base"] = err
        token = entry.options.get(CONF_TOKEN, entry.data.get(CONF_TOKEN, "")) or ""
        interval = int(entry.options.get(CONF_INTERVAL, DEFAULT_INTERVAL))
        return self.async_show_form(
            step_id="init", data_schema=_schema(token, interval, bool(entry.options.get(CONF_NOTIFY, True))), errors=errors
        )
