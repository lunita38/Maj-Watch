<p align="center"><img src="assets/banner.png" alt="MAJ Watch" width="720"></p>

# MAJ Watch

Intégration personnalisée Home Assistant qui interroge GitHub côté serveur,
avec un cache partagé et un quota commun, pour alimenter une vue « MAJ »
(mises à jour, pré-versions, projets abandonnés).

## Fonctionnalités
- Collecte en arrière-plan, sans dashboard ouvert (toutes les 30 min par défaut, réglable de 10 à 240 min).
- Éléments du marketplace et applications (add-ons) suivis ; les dépôts désinstallés sont retirés du cache.
- Cache disque persistant, requêtes conditionnelles (ETag) : un dépôt inchangé ne coûte rien.
- Quota GitHub partagé : la collecte s'arrête avant l'épuisement et garde une réserve pour les actions manuelles.
- Deux capteurs : « GitHub requêtes restantes » et « Dépôts surveillés ».
- Commandes WebSocket réservées aux administrateurs : `maj_watch/github` et `maj_watch/status`.

## Installation
1. Marketplace (HACS) : ajoute ce dépôt comme dépôt personnalisé, catégorie « Intégration », puis installe-le.
2. Redémarre Home Assistant.
3. Paramètres → Appareils et services → Ajouter une intégration → « MAJ Watch ».

## Configuration
- **Jeton GitHub (facultatif, recommandé)** : un jeton en lecture seule, sans aucune permission cochée.
  Il porte la limite de 60 à 5 000 requêtes par heure.
  Saisis-le uniquement dans le formulaire de l'intégration.
- **Intervalle de collecte** : 10 à 240 minutes.

## Limites connues
- Les applications qui partagent un même dépôt ne sont suivies que par les infos du dépôt (pas de versions ni de forks).
- Les applications sans dépôt GitHub sont ignorées.
- Les cartes de la vue MAJ ne sont pas incluses dans ce dépôt.

## Licence
À choisir (MIT par défaut conseillé).
