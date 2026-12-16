# Journal des versions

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
