# Journal des versions

## 1.4.0 — 2026-12-16

### Nouveau
- **Notes** sur les éléments (Mises à jour, Pré-versions, Projets abandonnés), affichées aussi dans l'Historique. Stockées côté serveur.
- **Carte « Tendances et données »** (`custom:maj-trends-card`) : mises à jour par mois, éléments les plus mis à jour, dépôts qui ralentissent ou reprennent, courbe du quota GitHub, export et import.
- **Historique long** des mises à jour installées enregistré par l'intégration (5 000 événements), indépendant des cartes affichées.
- **Tendances d'abandon** : relevé hebdomadaire de l'activité des dépôts (avec jeton) et historique du quota.
- **Notifications** des éléments épinglés (nouvelle pré-version, archivé, renommé, mise à jour disponible) : notification persistante et événement `maj_watch_pinned`. Option dans la configuration.
- **Export / import** des épingles, notes, historique et tendances, en fusion ou en remplacement.
- Nouvelles commandes WebSocket : `maj_watch/insights`, `maj_watch/export`, `maj_watch/import` (administrateurs).

### Mise à jour
Installe la 1.4.0, redémarre Home Assistant, puis réinitialise le cache du frontend. Aucun réglage à refaire ; l'option de notifications est activée par défaut.

## 1.3.0 — 2026-12-16

### Nouveau
- **Historique : éléments épinglés.** Les mises à jour d'un élément épinglé portent une punaise, avec une puce de filtre « Épinglées » et un compteur dans le résumé. Le rapprochement fonctionne par entité ou par dépôt GitHub, donc un élément épinglé depuis Pré-versions ou Projets abandonnés est aussi repéré.

## 1.2.0 — 2026-12-16

### Nouveau
- **Épingles** : épingle des éléments dans les cartes Mises à jour, Pré-versions et Projets abandonnés ; ils passent en tête et se filtrent avec une puce dédiée. Partagées entre appareils.
- **Indicateurs de dépôt (GraphQL, avec jeton)** : archivé, renommé, introuvable, dernier commit, issues ouvertes, affichés dans Pré-versions et Projets abandonnés. Un dépôt archivé est listé dans Projets abandonnés même récemment mis à jour, avec une puce « Archivés ».
- **Stockage côté serveur** des données calculées par les cartes (analyse des pré-versions, notes de version, forks vérifiés, épingles), sauvegardé avec Home Assistant et partagé entre appareils. Reprise automatique des données déjà stockées dans le navigateur.
- Nouveaux capteurs : attributs `graphql`, `archived`, `renamed` et `gone` sur « Dépôts surveillés ».
- Nouvelles commandes WebSocket : `maj_watch/repo_info`, `maj_watch/kv_get`, `maj_watch/kv_set` (administrateurs).

### Corrigé
- Pré-versions : la puce « 7 derniers jours » affichait toujours 7 même si le réglage `recent_days` était différent.

### Mise à jour
Installe la 1.2.0, redémarre Home Assistant, puis réinitialise le cache du frontend. Aucun réglage à refaire.

## 1.1.1 — 2026-12-16

### Corrigé
- Les seuils des cartes Pré-versions et Projets abandonnés étaient partagés entre toutes les cartes : deux cartes avec des réglages différents se perturbaient. Chaque carte applique maintenant ses propres seuils.
- Projets abandonnés : changer « Inactif depuis plus de » n'exigeait plus d'attendre l'expiration du cache. La fenêtre de dates des forks est appliquée à l'affichage, pas à la collecte.
- La collecte en arrière-plan (carte absente de l'écran) utilise les derniers réglages enregistrés au lieu des valeurs par défaut (Pré-versions, Projets abandonnés, Historique).

## 1.1.0 — 2026-12-16

### Nouveau
- **Les six cartes de la vue MAJ sont maintenant fournies par l'intégration** : En-tête, Mises à jour, Pré-versions, Projets abandonnés, Historique et Dépréciations. Elles se chargent toutes seules, sans ressource à ajouter.
- **Éditeur visuel pour chaque carte** : titre, filtre et tri au chargement, seuils (stable périmée, inactivité, commits d'avance, période) et affichage des blocs ou des boutons.
- Les cartes utilisent automatiquement le serveur pour GitHub dès que l'intégration est chargée (quota de 5 000 requêtes par heure avec jeton).

### Modifié
- Le manifeste dépend désormais de `http` et `frontend` (service du fichier des cartes).

### Migration depuis les cartes en ressources inline
1. Installe la version 1.1.0 et redémarre Home Assistant.
2. Supprime les anciennes ressources de tableau de bord (cartes `maj-*` et collecteur) : deux définitions de la même carte se gêneraient.
3. Dans l'application mobile, réinitialise le cache du frontend.
Les cartes gardent le même type (`custom:maj-…-card`) : les vues existantes n'ont pas besoin d'être modifiées.

## 1.0.0 — 2026-12-16
- Collecte GitHub côté serveur (éléments du marketplace et applications), cache persistant avec ETag, quota partagé, deux capteurs et commandes WebSocket administrateur.
