"""Constantes de MAJ Watch."""

DOMAIN = "maj_watch"
CONF_TOKEN = "token"
CONF_INTERVAL = "interval"
CONF_NOTIFY = "notify"
DEFAULT_INTERVAL = 30  # minutes entre deux passages de collecte
STALE_AFTER = 183 * 86400  # 6 mois : au-delà, un dépôt est jugé inactif

HISTORY_MAX = 5000  # mises à jour installées conservées
TREND_MAX = 104  # relevés hebdomadaires conservés par dépôt (2 ans)
QUOTA_MAX = 336  # relevés de quota conservés

VERSION = "1.10.1.1"
CARDS_URL = "/maj_watch/maj-watch-cards.js"
