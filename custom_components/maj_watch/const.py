"""Constantes de MAJ Watch."""

DOMAIN = "maj_watch"
CONF_TOKEN = "token"
CONF_INTERVAL = "interval"
DEFAULT_INTERVAL = 30  # minutes entre deux passages de collecte
STALE_AFTER = 183 * 86400  # 6 mois : au-delà, un dépôt est jugé inactif

VERSION = "1.1.0"
CARDS_URL = "/maj_watch/maj-watch-cards.js"
