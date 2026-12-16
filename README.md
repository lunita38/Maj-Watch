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
- Commandes WebSocket réservées aux administrateurs : `maj_watch/github`, `maj_watch/status`, `maj_watch/repo_info`, `maj_watch/kv_get` et `maj_watch/kv_set`.
- **Stockage côté serveur** : l'analyse des pré-versions, les notes de version, la vérification des forks et les épingles sont enregistrées dans Home Assistant (sauvegardées avec lui) et partagées entre tous tes appareils. Les données déjà présentes dans le navigateur sont reprises automatiquement au premier chargement.
- **Indicateurs GraphQL** (avec jeton) : l'état de tous les dépôts (archivé, renommé ou supprimé, dernier commit, issues ouvertes) est relevé en quelques requêtes toutes les 3 heures.

## Épingles

Chaque ligne des cartes **Mises à jour**, **Pré-versions** et **Projets abandonnés** a une punaise.
Un élément épinglé passe en tête de liste (dans son groupe pour les mises à jour) et se retrouve avec la puce de filtre « Épinglées » ou « Épinglés ».
Les épingles sont enregistrées côté serveur : elles sont les mêmes sur tous tes appareils.
La carte **Historique** repère les mises à jour qui concernent un élément épinglé : une punaise devant le nom, une puce de filtre « Épinglées » et un compteur dans le résumé. Le rapprochement se fait par l'entité de mise à jour ou par le dépôt GitHub (même élément épinglé depuis Pré-versions ou Projets abandonnés).

## Indicateurs de dépôt

Avec un jeton GitHub, les cartes **Pré-versions** et **Projets abandonnés** affichent pour chaque dépôt : *Archivé*, *Renommé : nouveau nom*, *Dépôt introuvable*, le dernier commit et le nombre d'issues ouvertes.
Un dépôt archivé apparaît dans « Projets abandonnés » même s'il a été mis à jour récemment (puce « Archivés »).
Sans jeton, ces indicateurs ne sont pas relevés.

## Installation
1. Marketplace (HACS) : ajoute ce dépôt comme dépôt personnalisé, catégorie « Intégration », puis installe-le.
2. Redémarre Home Assistant.
3. Paramètres → Appareils et services → Ajouter une intégration → « MAJ Watch ».
4. Dans l'application mobile : Paramètres de l'app → Réinitialiser le cache du frontend, pour charger les cartes.

## Configuration
- **Jeton GitHub (facultatif, recommandé)** : un jeton en lecture seule, sans aucune permission cochée.
  Il porte la limite de 60 à 5 000 requêtes par heure.
  Saisis-le uniquement dans le formulaire de l'intégration.
- **Intervalle de collecte** : 10 à 240 minutes.

## Cartes du tableau de bord

Les six cartes sont fournies par l'intégration et chargées automatiquement (aucune ressource à ajouter).
Elles apparaissent dans le sélecteur de cartes sous « MAJ » et se règlent depuis l'éditeur visuel (ou en YAML).
Elles fonctionnent en thème clair comme en thème sombre.

| Carte | Type | Rôle |
|---|---|---|
| En-tête | `custom:maj-header-card` | Résumé, accès rapide aux autres cartes, actualiser, purger les mémoires, redémarrer HA (configuration vérifiée avant), quota GitHub. |
| Mises à jour | `custom:maj-updates-card` | Mises à jour en attente classées par catégorie, avec icônes de risque (redémarrage, application coupée, changement majeur), filtres, tris, installation groupée. |
| Pré-versions | `custom:maj-prerelease-card` | Pré-versions du marketplace non proposées dans les mises à jour, avec filtres par type et tris. Signale les projets dont la stable est périmée. |
| Projets abandonnés | `custom:maj-fork-card` | Éléments sans mise à jour depuis longtemps, avec alternatives du marketplace ou forks GitHub réellement modifiés. |
| Historique | `custom:maj-histo-card` | Mises à jour installées sur les derniers jours : manuelles ou automatiques, suspectes, répétées. |
| Dépréciations | `custom:maj-deprec-card` | Éléments dépréciés, échéance de suppression et correctif à faire. |

### Options (éditeur visuel ou YAML)

| Carte | Option | Défaut | Effet |
|---|---|---|---|
| Toutes | `title` | titre d'origine | Remplace le titre. |
| En-tête | `show_quota`, `show_refresh`, `show_purge`, `show_restart` | `true` | Affiche ou masque la pastille GitHub et chaque bouton. |
| En-tête | `confirm_restart` | `true` | Demande confirmation avant le redémarrage. |
| Mises à jour | `default_filter`, `default_sort` | `all`, `grp` | Filtre et tri au chargement. |
| Mises à jour | `show_filters`, `show_plan`, `show_skipped` | `true` | Filtres et tri, bloc « À prévoir », mises à jour ignorées. |
| Pré-versions | `default_filter`, `default_sort` | `all`, `rec` | Filtre et tri au chargement. |
| Pré-versions | `old_months` | `6` | Au-delà de cet écart, la stable est dite périmée. |
| Pré-versions | `recent_days` | `7` | Fenêtre du filtre « Récentes ». |
| Projets abandonnés | `inactive_months` | `6` | Inactif depuis plus de N mois. |
| Projets abandonnés | `min_commits` | `3` | Commits d'avance minimum d'un fork. |
| Projets abandonnés | `default_filter`, `default_sort` | `rel`, `age` | Filtre et tri au chargement. |
| Historique | `days` | `7` | Période affichée (1 à 90 jours). |
| Historique | `default_filter` | `all` | Filtre au chargement. |
| Dépréciations | `default_filter` | tous | Correctif affiché au chargement. |

Exemple :

```yaml
type: custom:maj-fork-card
title: Projets à surveiller
inactive_months: 9
min_commits: 5
```

Les filtres et tris que tu choisis sur les puces sont mémorisés et restent prioritaires sur les valeurs par défaut.
Les seuils (`old_months`, `recent_days`, `inactive_months`, `min_commits`) sont propres à chaque carte : deux cartes du même type peuvent avoir des réglages différents sans se perturber.
La collecte en arrière-plan (carte absente de l'écran) reprend les derniers réglages enregistrés par la carte, mémorisés dans le navigateur.
Les filtres et tris choisis sur les puces de la carte « Mises à jour » sont partagés entre plusieurs exemplaires de cette carte.

## Limites connues
- Les applications qui partagent un même dépôt ne sont suivies que par les infos du dépôt (pas de versions ni de forks).
- Les applications sans dépôt GitHub sont ignorées.
- Les cartes s'actualisent via les entités `update` de HA et le marketplace : sans l'intégration chargée, elles passent par le navigateur et le quota GitHub public (60 requêtes par heure).

## Licence
À choisir (MIT par défaut conseillé).
