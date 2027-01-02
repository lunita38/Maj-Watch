<p align="center"><img src="assets/banner.png" alt="MAJ Watch" width="720"></p>

# MAJ Watch

Intégration personnalisée Home Assistant qui interroge GitHub côté serveur,
avec un cache partagé et un quota commun, pour alimenter une vue « MAJ »
(mises à jour, pré-versions, projets abandonnés).

## Dépendances

**Home Assistant 2024.11 ou plus.** Aucune bibliothèque Python à installer.

**Facultatif, hors Home Assistant de base :**
- un jeton GitHub en lecture seule (60 à 5 000 requêtes par heure, indicateurs de dépôt) ;
- Update Manager (intégration personnalisée) pour que « Lu » déclare une mise à jour « prête », et pour lister les installations prévues avant le prochain redémarrage ;
- Spook, pour les icônes `spook:` des cartes ;
- une entité `ai_task` (Home Assistant 2025.8 ou plus) pour traduire les changelogs ;
- l'intégration Dockhand (personnalisée) pour suivre les conteneurs Docker dans l'Historique.

## Dernière version : 1.13.2

- **Applications** : tu peux choisir toi-même le dépôt du changelog d'origine, qui passe avant le lien lu dans le changelog de l'application. Correctif : le dépôt choisi pour un conteneur s'applique tout de suite.

Historique complet des versions : [CHANGELOG.md](CHANGELOG.md).

## Fonctionnalités
- Collecte en arrière-plan, sans dashboard ouvert (toutes les 30 min par défaut, réglable de 10 à 240 min).
- Éléments du marketplace et applications (add-ons) suivis ; les dépôts désinstallés sont retirés du cache.
- Cache disque persistant, requêtes conditionnelles (ETag) : un dépôt inchangé ne coûte rien.
- Quota GitHub partagé : la collecte s'arrête avant l'épuisement et garde une réserve pour les actions manuelles.
- Deux capteurs : « GitHub requêtes restantes » et « Dépôts surveillés ».
- Commandes WebSocket réservées aux administrateurs : `maj_watch/github`, `maj_watch/status`, `maj_watch/repo_info`, `maj_watch/kv_get`, `maj_watch/kv_set`, `maj_watch/kv_patch`, `maj_watch/insights`, `maj_watch/export`, `maj_watch/import` et `maj_watch/restart`.
- **Stockage côté serveur** : l'analyse des pré-versions, les notes de version, la vérification des forks et les épingles sont enregistrées dans Home Assistant (sauvegardées avec lui) et partagées entre tous tes appareils. Les données déjà présentes dans le navigateur sont reprises automatiquement au premier chargement.
- **Indicateurs GraphQL** (avec jeton) : l'état de tous les dépôts (archivé, renommé ou supprimé, dernier commit, issues ouvertes) est relevé en quelques requêtes toutes les 3 heures.

## Épingles

Chaque ligne des cartes **Mises à jour**, **Pré-versions** et **Projets abandonnés** a une punaise.
Un élément épinglé passe en tête de liste (dans son groupe pour les mises à jour) et se retrouve avec la puce de filtre « Épinglées » ou « Épinglés ».
Les épingles sont enregistrées côté serveur : elles sont les mêmes sur tous tes appareils.
La carte **Historique** repère les mises à jour qui concernent un élément épinglé : une punaise devant le nom, une puce de filtre « Épinglées » et un compteur dans le résumé. Le rapprochement se fait par l'entité de mise à jour ou par le dépôt GitHub (même élément épinglé depuis Pré-versions ou Projets abandonnés).

## Notes

Le bouton Note, dans la rangée d'actions sous la ligne (Épingler, Note, Tâche, Lu), ouvre une petite fenêtre de saisie (500 caractères). La note s'affiche sous la ligne de l'élément dans Mises à jour, Pré-versions et Projets abandonnés, et dans l'Historique pour les mises à jour du même élément. Elle est enregistrée côté serveur, donc identique sur tous tes appareils.

La carte **Notes** (`custom:maj-notes-card`) réunit toutes les notes : élément, version installée et disponible, date de la note, épingle, lecture et tâches liées, avec des filtres (à installer, mises à jour, dépôts, épinglées, avec ou sans tâche, élément absent) et trois tris. Depuis la carte, tu peux **modifier** ou **supprimer** une note, ou la **transformer en tâche** : tu choisis la version visée (disponible, installée ou autre), le texte est repris de la note, et la note peut être supprimée dans la foulée.

## Lu

Le bouton œil marque une ligne comme lue : elle est grisée. Dans **Mises à jour**, marquer une mise à jour lue la déclare aussi « prête maintenant » dans Update Manager (`update_manager/force_ready`), qui la planifie sans attendre son délai. Dans **Pré-versions**, **Projets abandonnés** et **Dépréciations**, « lu » ne fait que griser la ligne. Le « lu » d'une mise à jour ou d'une pré-version vaut pour une version : une nouvelle version redevient non lue. Repasser une ligne en non lu ne retire pas l'état « prête » dans Update Manager. Les filtres **Non lues** et **Lues** existent dans toutes les cartes qui gèrent la lecture (Mises à jour, Pré-versions, Projets abandonnés, Notes ; Dépréciations a une rangée « Lecture »).

En haut des cartes **Mises à jour**, **Pré-versions**, **Projets abandonnés** et **Dépréciations**, le raccourci **Tout lu** / **Rien lu** marque d'un coup les éléments affichés (après filtre). Dans Mises à jour, « Tout lu » demande confirmation, car il déclare aussi chaque mise à jour « prête » dans Update Manager.

## Tâches

Le bouton presse-papiers d'une mise à jour ou d'une pré-version ajoute une tâche liée à une version précise (préremplie, modifiable). Les tâches en cours s'affichent sous la ligne, avec une case pour les terminer. La carte **Tâches des mises à jour** les regroupe par élément et indique si la version visée est installée, à installer ou dépassée.

## Notifications des éléments épinglés

Chaque heure de collecte, l'intégration compare l'état des éléments épinglés avec le dernier connu. Elle crée une notification persistante et déclenche l'événement `maj_watch_pinned` (utilisable dans une automatisation) quand :
- un dépôt épinglé est archivé ou renommé ;
- un dépôt épinglé reçoit une nouvelle pré-version ;
- un élément épinglé a une mise à jour disponible.

La première observation d'un élément sert de référence et ne notifie pas. L'option « Notifications des éléments épinglés » se règle dans la configuration de l'intégration.

## À la main ou automatique

Dans la carte **Historique**, une icône posée sur la frise dit comment chaque mise à jour a été installée : personnage bleu pour « à la main », robot violet pour « automatique ». Le détail de la ligne dit par qui : Update Manager, un passage planifié de Dockhand, ou Home Assistant quand la mise à jour automatique est activée sur l'élément (le Supervisor, par exemple). Une installation sans trace automatique est considérée comme faite à la main. Une paire dont un élément a été installé à la main et l'autre automatiquement a les deux icônes. La légende est tout en bas de la carte.

## Recherche dans l'Historique

Le champ en haut de la carte **Historique** filtre la frise par nom, sans tenir compte des accents ni des majuscules. Une paire est trouvée par le nom de l'un ou de l'autre élément, et une application par celui de son conteneur. Quand plusieurs éléments correspondent, des pastilles permettent d'en choisir un. Dans une ligne dépliée, « Voir seulement cet élément » n'affiche que ses mises à jour (visible s'il y en a d'autres). La recherche se combine avec les puces de filtre et porte sur la période de la carte (`days`). Option `show_search` pour la masquer.

## Conteneurs Dockhand dans l'Historique

Avec l'intégration Dockhand, la carte **Historique** affiche aussi les conteneurs mis à jour, avec leur nom court et leur serveur. Une ligne dépliée montre, selon ce que Dockhand fournit :
- l'image, la durée de la coupure et la santé au démarrage (d'après l'entité « Événement Docker ») ;
- l'état actuel, la mise à jour automatique activée ou non dans Dockhand, une nouvelle image en attente ;
- le changelog lu sur GitHub, si l'image permet de deviner le projet (`ghcr.io/auteur/projet`, linuxserver, ou même nom sur Docker Hub) et si elle donne un numéro de version. Option `show_upstream` ;
- les liens vers Dockhand et vers la page de l'image.

Une image `latest` remplacée sans changer de numéro apparaît comme « nouvelle image ».

**Mises à jour planifiées** (planifications « conteneur » et « serveur » de Dockhand) :
- un passage raté a une ligne « Échec » avec l'erreur ; la même erreur répétée tient sur une seule ligne, avec le nombre d'essais. Si le conteneur n'existe plus, la carte propose de supprimer la planification ;
- une mise à jour faite pendant un passage est marquée automatique (robot), les autres à la main (personnage). C'est une déduction par l'heure : une mise à jour lancée par un autre outil est donc marquée à la main ;
- le filtre « Dockhand » affiche en haut, par serveur, le prochain passage, le résultat du dernier et ses échecs.

**Conteneur arrêté** : si un conteneur ne tourne plus, sa dernière mise à jour porte « Arrêté depuis », en rouge s'il s'est arrêté tout seul en erreur, en gris si l'arrêt était demandé ou normal. Un conteneur arrêté sans mise à jour sur la période n'apparaît pas.

**Applications de Home Assistant** : Dockhand voit aussi leurs conteneurs, ainsi que ceux du Core et du Superviseur, alors que c'est Home Assistant qui les met à jour. Il n'y a donc qu'une ligne, celle de l'application, avec la mention « Aussi vue par Dockhand ». Le rapprochement se fait par le nom du conteneur, à 48 h d'écart au plus si la version est la même, 2 h sinon. Les autres conteneurs de Home Assistant (DNS, audio…) gardent leur ligne, car rien d'autre ne les signale.

### Source du changelog d'un conteneur

Le dépôt est cherché dans cet ordre : ton choix, la petite table de corrections intégrée, puis ce que Home Assistant lit dans l'image (étiquette `org.opencontainers.image.source` et description Docker Hub, via `maj_watch/image_info`, Docker Hub et ghcr.io seulement, sans identifiant, cache 6 h ; le dépôt doit exister sur GitHub avec des releases), ensuite le nom de l'image (`ghcr.io/x/y`, `x/y`, `lscr.io/linuxserver/y`) et, pour un élément Dockhand sans image, le lien GitHub de sa mise à jour. Un dépôt lu dans la description Docker Hub n'est gardé que si son nom ressemble à celui de l'image. Sans dépôt, la ligne affiche les derniers tags Docker Hub avec leur date. Quand ce n'est pas le bon, ou qu'il n'y en a pas, la ligne sous le changelog permet de :

- **saisir** le dépôt (`owner/nom` ou son adresse GitHub) ou, pour un projet hors GitHub, l'adresse de son changelog (flux Atom/RSS, fichier Markdown ou page Web), que Home Assistant lit pour la carte (commande `maj_watch/web_changelog` : https seulement, réseau privé refusé, 1 Mo et 12 s maximum, cache de 3 h) ;
- **demander à une IA** (un bouton par entité `ai_task`) : seul le nom de l'image part chez elle, le dépôt proposé est vérifié sur GitHub, et rien n'est gardé sans « Utiliser » ;
- **retirer** ton choix pour revenir à la déduction automatique.

Le choix est enregistré côté serveur (`majlinks`, entrée `dk:<image>`) : même résultat sur tous tes appareils et pour tous les conteneurs de la même image.

## Historique long, tendances et quota

L'intégration enregistre chaque mise à jour installée (jusqu'à 5 000 événements), même quand aucun tableau de bord n'est ouvert. Avec un jeton, elle relève aussi une fois par semaine l'activité de chaque dépôt (jusqu'à 2 ans) et conserve l'historique du quota GitHub. La carte **Tendances et données** en tire :
- le nombre de mises à jour par mois et les éléments les plus souvent mis à jour ;
- les dépôts qui **ralentissent** (actifs puis sans commit depuis plus de 3 mois) ou qui **reprennent** ;
- la courbe du quota restant.
L'historique commence à l'installation de la version 1.1 ; les tendances demandent au moins 8 semaines de relevés.

## Export et import

Dans la carte **Tendances et données**, « Exporter » télécharge (et copie) un fichier JSON contenant épingles, notes, « lu », tâches, liens application + intégration, historique et tendances. « Importer » accepte ce fichier ou son contenu collé, en mode **Fusionner** (les épingles sont réunies, la note la plus récente gagne, l'historique est dédoublonné) ou **Remplacer**. Un fichier qui n'a pas été produit par MAJ Watch est refusé. Les mêmes opérations existent en commandes WebSocket (`maj_watch/export`, `maj_watch/import`).

## Application + intégration compagnon

Beaucoup d'applications ont une intégration compagnon, mises à jour ensemble. La carte Mises à jour repère ces paires (même nom, ou même dépôt GitHub que l'intégration, sans ambiguïté) et les regroupe sur une seule ligne, avec une pastille « Liée ». La ligne fermée montre les deux versions, et chaque alerte dit si elle vient de l'application ou de l'intégration. Quand les deux annoncent la même chose, un seul bandeau la montre (« Application et intégration : Correctif de sécurité »).

La ligne dépliée a deux parties :
- un cadre **Pour les deux**, avec les boutons qui agissent sur la paire (voir plus bas) ;
- un **onglet par élément** : risques, versions, prérequis, changelog avec traduction et boutons propres à cet élément, même s'il est déjà à jour ou en attente. Quand la carte fait au moins 640 px de large, les deux s'affichent côte à côte.

**Agrandir** ouvre la paire dans un popup, en deux colonnes sur grand écran.

**Version de l'autre demandée.** Si le changelog de l'un demande une version de l'autre (« Requires add-on 0.6.6 or newer », « Pairs with integration 0.6.7 », « add-on versions older than 2.3.0 are no longer supported ») ou de les mettre à jour ensemble, un encadré l'annonce : orange si installer les deux suffit, rouge si aucune version disponible ne convient, vert si c'est déjà rempli. La phrase du changelog est citée. Si les deux se demandent la même chose, un seul encadré le dit et cite les deux phrases. La détection repose sur des phrases courantes, d'abord en anglais (la langue de la plupart des changelogs), puis en français, sans traduction préalable : une formulation inhabituelle peut passer inaperçue.

Boutons du cadre « Pour les deux » :
- **Installer les deux** : l'application d'abord, puis l'intégration (réglable avec `pair_order`). Cocher la ligne et « Mettre à jour (N) » installent aussi le compagnon.
- **Lu pour les deux** : marque les deux comme lus et les déclare « prêts » dans Update Manager.
- **Attendre l'autre** : quand un seul des deux a une mise à jour, marque l'élément comme lu mais ne l'envoie pas à Update Manager. Sa mise à jour est ignorée dans Home Assistant jusqu'à l'arrivée de celle de l'autre ; « Lu pour les deux » les envoie alors ensemble (« Ne plus attendre » annule).
- **Lier / Délier** : sur une ligne sans compagnon, « Lier à… » propose la liste ; « Délier » est mémorisé et la détection ne remet pas la paire. Les liens sont enregistrés côté serveur (clé `majlinks`), partagés entre appareils et inclus dans l'export. Option `auto_pairs` pour désactiver la détection.

### Les paires dans les autres cartes

La détection et les liens manuels de la carte Mises à jour (option `auto_pairs` comprise) servent aussi aux autres cartes :
- **En-tête** : une paire compte pour 1 mise à jour en attente, comme dans la carte Mises à jour.
- **Historique** : l'application et l'intégration installées à moins de 6 h d'écart (`pair_hours`) sont sur une seule ligne, avec un onglet par élément, ou deux colonnes dès 640 px. Chaque élément a son heure ; la plus récente, à droite, fixe la place dans la frise. Les totaux comptent toujours chaque installation. Un filtre garde la ligne si l'un des deux correspond.
- **Tâches** : les tâches des deux éléments sont réunies, chacune avec l'étiquette « Application » ou « Intégration ».
- **Notes** : pastille « Liée », versions des deux et élément visé par la note.
- **Pré-versions** : version du compagnon, et encadré si la pré-version demande une version de l'autre. Seuls les éléments du marketplace sont analysés : les pré-versions des applications ne sont pas recherchées. Deux éléments du marketplace liés à la main se suivent dans la liste, sauf avec les tris Catégories et Maturité.

Projets abandonnés, Dépréciations et Tendances gardent un élément par ligne.

## Prochain redémarrage

Une intégration installée ou mise à jour n'est active qu'après un redémarrage de Home Assistant.
La carte Mises à jour indique, dans son bandeau de redémarrage, **quand aura lieu le prochain redémarrage** et **ce qui l'attend**
(réparations « redémarrage requis » du marketplace ou de HACS). Quand rien ne l'attend, la date tient sur une ligne discrète.

Rien à régler : MAJ Watch cherche les automatisations actives qui redémarrent Home Assistant et calcule leur prochain passage.
Déclencheurs reconnus : une heure fixe (avec ses jours), une entrée date/heure, le début d'un planning (`schedule`).
Les autres déclencheurs (une température, par exemple) n'ont pas de date prévisible et sont ignorés.
Si rien n'est planifié alors qu'un redémarrage est requis, le bandeau le dit et propose « Planifier ».
Un appui sur le bandeau ouvre la liste des intégrations concernées : **installées** mais pas encore actives (coche verte) et,
avec Update Manager, **prévues avant ce redémarrage** (horloge et heure). Les mises à jour qui n'ont pas besoin du redémarrage n'y figurent pas.
L'option `show_next_restart` masque la date et les intégrations prévues (le bandeau « Redémarrage requis » reste).

### Blueprint « Redémarrage planifié si nécessaire »

Pour regrouper les redémarrages au lieu d'en faire un par mise à jour, l'intégration installe un modèle d'automatisation :
Paramètres → Automatisations et scènes → Blueprints → « Redémarrage planifié si nécessaire (MAJ Watch) » → Créer une automatisation
(ou le bouton « Planifier » du bandeau).

| Réglage | Défaut | Effet |
|---|---|---|
| Jours | mardi, jeudi, samedi | Jours où Home Assistant peut redémarrer. |
| Heure | 4 h 30 | Heure du redémarrage. |
| Seulement si nécessaire | oui | Ne redémarre que si une intégration l'attend. |
| Attente maximale | 30 min | Temps laissé aux mises à jour et sauvegardes en cours ; au-delà, le redémarrage est reporté au prochain jour choisi. |
| Conditions supplémentaires | aucune | Par exemple, personne à la maison. |
| Actions avant le redémarrage | aucune | Par exemple, une notification. |

Si tu modifies ou supprimes le fichier du blueprint, MAJ Watch n'y touche plus. Pour le récupérer, ou pour l'utiliser sans l'intégration :

[![Importer le blueprint](https://my.home-assistant.io/badges/blueprint_import.svg)](https://my.home-assistant.io/redirect/blueprint_import/?blueprint_url=https%3A%2F%2Fgithub.com%2Flunita38%2FMaj-Watch%2Fblob%2Fmain%2Fcustom_components%2Fmaj_watch%2Fblueprints%2Fautomation%2Fredemarrage_planifie.yaml)

## Mises à jour non installables

Une entité de mise à jour sans la fonction « installer » (installation manuelle) n'a ni bouton Installer ni case à cocher, est exclue de l'installation groupée et n'est jamais envoyée à Update Manager. Un message « Installation manuelle » l'indique.

## Changelogs fidèles et traduction

Les notes de version gardent leur mise en page : blocs de code (langage, défilement horizontal, bouton **Copier**), images d'illustration (https uniquement, badges en petit), liens, gras, italique, listes imbriquées et numérotées, tableaux et citations. Tout le texte est échappé (aucun HTML ni script exécuté) ; seuls les liens `http(s)` sont acceptés. Une image externe révèle à son hébergeur que tu ouvres le changelog.

Le bouton **Traduire avec …** (une entité `ai_task` par bouton, sans choix par défaut) est présent dans toutes les cartes qui affichent un changelog : **Mises à jour**, **Pré-versions** (toutes les notes de la ligne en une seule traduction) et **Historique**. Il traduit le changelog dans la langue de Home Assistant, après confirmation : le texte (15 000 caractères au plus) part chez le fournisseur de l'IA et peut consommer ton quota. Le code, les liens et les versions sont conservés, la mention « Traduction automatique » s'affiche avec « Voir l'original », et la traduction est gardée sur l'appareil (40 au plus). Option `show_translate`.

## Changelogs en français

Quand une note de version contient plusieurs langues (sections « English » et « Français », drapeaux, balises `<details>`, ou lignes préfixées `FR:` / `[FR]`), les cartes n'affichent que la partie française. Sans partie française, la note est affichée telle quelle.

## Changelog limité à ta mise à jour

Quand le changelog d'une mise à jour empile toutes les versions (la dernière en haut), la carte Mises à jour n'affiche que celles qui te concernent : de la version qui suit la tienne jusqu'à la dernière. Une ligne indique « 3 versions sur 25 » et un bouton « Tout le changelog » affiche le reste. Les alertes (sécurité, rupture, prérequis) ne regardent que ces versions.

## Changelog d'origine

Certaines applications (dépôt alexbelgium, par exemple) écrivent seulement « Update to latest version from auteur/projet (changelog : https://github.com/auteur/projet/releases) ». Les cartes Mises à jour et Historique lisent alors aussi les notes du projet cité et les affichent à la suite, sous une ligne discrète « Changelog d'origine, repris de auteur/projet » avec le lien.

- Versions affichées : celles du projet d'origine comprises entre la tienne et la nouvelle (6 au plus, un lien pour les autres). Une seule publication par version ; une pré-version n'est prise que si la version visée n'existe pas en stable.
- Les alertes sécurité, correctif urgent et rupture tiennent compte de ces notes, pas les prérequis (ils visent rarement Home Assistant). La traduction les inclut.
- Les requêtes passent par l'intégration (cache et quota communs). Si la version est introuvable ou GitHub injoignable, une ligne le dit et donne le lien.
- Seuls les liens vers GitHub sont suivis. Option `show_upstream` pour désactiver.
- **Dépôt choisi à la main** : sous le changelog d'une application, « Changer » ou « Choisir le dépôt » enregistre le projet d'origine (`majlinks`, entrée `up:` + entité). Il passe avant le lien lu dans le changelog de l'application, qui reste le repli ; « Retirer mon choix » revient au lien lu. Quand ni l'application ni l'image ne donnent de changelog exploitable, un bandeau « Changelog non trouvé » le dit en haut de la ligne ouverte (à chercher à la main ou à désigner), avec un lien vers la page de la version ou de l'image. Le formulaire « Choisir le dépôt » d'une application propose le projet déclaré par le Superviseur et un bouton « Demander à l'IA » (proposition vérifiée sur GitHub, à valider avec « Utiliser »). « Ne plus signaler » masque le bandeau pour un élément (« Le réafficher » le rétablit). La version visée est celle du titre le plus récent du changelog de l'application, sinon la dernière release du projet.

## Prérequis annoncés

La carte Mises à jour lit le changelog à la recherche de prérequis : version minimale de Home Assistant (« requires Home Assistant 2026.11 », « minimum HA 2026.12 »), autre composant ou application nécessaire (« requires the Zigbee2MQTT add-on »), version minimale d'un autre composant (« requires Music Assistant 2.4.0 »). Chaque prérequis est comparé à ton installation et un bandeau l'indique : rouge si non rempli (« HA ≥ 2027.1, tu as 2026.12.3 »), orange si à vérifier (composant non retrouvé ou version non lisible), vert si rempli. Le détail, avec la ligne du changelog, est dans la ligne dépliée. Un filtre « Prérequis » liste les mises à jour à vérifier, et celles dont un prérequis n'est pas rempli remontent dans le tri par importance. La détection repose sur des phrases courantes (anglais et français) : une formulation inhabituelle peut passer inaperçue.

## Ruptures annoncées

Le mot « breaking change » (et « rupture de compatibilité ») est surligné en rouge dans les notes de version. La carte Mises à jour ajoute une puce « Rupture annoncée » sur la ligne concernée, un filtre « Ruptures » et classe ces éléments plus haut.

## Avis demandé par l'auteur

Certains changelogs demandent aux utilisateurs de tester ou de donner leur avis sur GitHub (« please test and report any feedback », « feedback is welcome in #37 », « n'hésitez pas à signaler »). Les cartes **Mises à jour**, **Pré-versions** et **Historique** les repèrent : une pastille « Avis demandé » sur la ligne, un filtre du même nom, et dans le détail la phrase de l'auteur avec un bouton qui ouvre la bonne page GitHub (la discussion citée, sinon les issues du projet). Dans l'Historique, le filtre retrouve ce que tu viens d'installer et que l'auteur aimerait te voir commenter.

À côté, **Ajouter en tâche** crée en un appui une tâche « Donner mon avis » liée à cette version. L'encart disparaît alors : la tâche le remplace, avec ses boutons « Ouvrir GitHub » et « Ne plus donner mon avis » (la tâche est retirée et l'encart revient). Une fois la tâche cochée, l'encart reste masqué.

La détection repose sur des phrases courantes, en anglais et en français : une formulation inhabituelle peut passer inaperçue. Une demande faite pour une pré-version disparaît quand la version normale est sortie ; si tu l'avais mise en tâche, la carte Tâches indique qu'elle n'est plus utile, sans la supprimer. Un simple remerciement (« thanks for the report ») n'est pas compté. Les conteneurs Dockhand ne sont pas analysés.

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

Les neuf cartes sont fournies par l'intégration et chargées automatiquement (aucune ressource à ajouter).
Elles apparaissent dans le sélecteur de cartes sous « MAJ » et se règlent depuis l'éditeur visuel (ou en YAML).
Elles fonctionnent en thème clair comme en thème sombre.

| Carte | Type | Rôle |
|---|---|---|
| En-tête | `custom:maj-header-card` | Résumé, accès rapide aux autres cartes, actualiser, purger les mémoires, redémarrer HA (configuration vérifiée avant), quota GitHub avec un petit graphique des requêtes utilisées sur 24 h. |
| Mises à jour | `custom:maj-updates-card` | Mises à jour en attente classées par catégorie, avec icônes de risque (redémarrage, application coupée, changement majeur, rupture annoncée), avis demandé par l'auteur, filtres, tris, installation groupée. Prochain redémarrage planifié et ce qui l'attend. |
| Pré-versions | `custom:maj-prerelease-card` | Pré-versions du marketplace non proposées dans les mises à jour, avec filtres par type et tris. Signale les projets dont la stable est périmée. |
| Projets abandonnés | `custom:maj-fork-card` | Éléments sans mise à jour depuis longtemps, avec alternatives du marketplace ou forks GitHub réellement modifiés. |
| Historique | `custom:maj-histo-card` | Mises à jour installées sur les derniers jours : manuelles ou automatiques, suspectes, répétées. Application et intégration liées sur une seule ligne, recherche par nom, conteneurs Dockhand. |
| Dépréciations | `custom:maj-deprec-card` | Éléments dépréciés, échéance de suppression et correctif à faire. |
| Tâches des mises à jour | `custom:maj-tasks-card` | Tâches liées à une version, regroupées par élément, avec leur état (installée, à installer). |
| Notes | `custom:maj-notes-card` | Toutes les notes avec leurs détails et filtres ; modifier, supprimer, transformer en tâche avec choix de la version. |
| Tendances et données | `custom:maj-trends-card` | Historique long, tendances des dépôts, quota GitHub, export et import. |

### Options (éditeur visuel ou YAML)

| Carte | Option | Défaut | Effet |
|---|---|---|---|
| Toutes | `title` | titre d'origine | Remplace le titre. |
| En-tête | `show_quota`, `show_refresh`, `show_purge`, `show_restart` | `true` | Affiche ou masque la pastille GitHub et chaque bouton. |
| En-tête | `confirm_restart` | `true` | Demande confirmation avant le redémarrage. |
| Mises à jour | `default_filter`, `default_sort` | `all`, `grp` | Filtre et tri au chargement. Filtres possibles : `all`, `pin`, `unread`, `read`, `maj`, `brk` (ruptures annoncées), `prq` (prérequis non remplis ou à vérifier), `sec`, `fix`, `fbk` (avis demandé), `rst`, `pre`, `app`, `sch`. |
| Mises à jour | `show_plan`, `show_skipped` | `true` | Bloc « À prévoir », mises à jour ignorées. |
| Mises à jour | `show_next_restart` | `true` | Affiche la date du prochain redémarrage planifié. |
| Mises à jour | `auto_pairs` | `true` | Détection automatique des paires application + intégration. |
| Mises à jour | `pair_order` | `app` | Ordre de « Installer les deux » : `app` (application d'abord) ou `integration`. |
| Mises à jour, Pré-versions, Historique | `show_translate` | `true` | Boutons de traduction des changelogs (entités `ai_task`). |
| Mises à jour, Historique | `show_upstream` | `true` | Affiche aussi le changelog du projet d'origine quand celui de l'application y renvoie, et celui des conteneurs Dockhand dans l'Historique. |
| Mises à jour, Pré-versions, Projets abandonnés, Historique, Dépréciations, Tâches, Notes | `show_filters` | `true` | Affiche les puces de filtre. |
| Mises à jour, Pré-versions, Projets abandonnés, Notes | `show_sort` | `true` | Affiche le tri. |
| Mises à jour, Pré-versions, Projets abandonnés, Historique, Dépréciations, Tâches, Notes | `hidden_filters` | aucun | Liste des puces de filtre à masquer sur cette carte seulement (cases à cocher dans l'éditeur). |
| Notes | `default_filter`, `default_sort` | `all`, `rec` | Filtre (`all`, `pend`, `upd`, `repo`, `pin`, `unread`, `read`, `task`, `notask`, `gone`) et tri (`rec`, `old`, `az`) au chargement. |
| Mises à jour, Pré-versions, Projets abandonnés, Dépréciations | `show_readall` | `true` | Affiche le raccourci « Tout lu / Rien lu ». |
| Tâches | `default_filter`, `show_clear` | `open`, `true` | Filtre au chargement (`open`, `done`, `all`), bouton « Effacer les tâches terminées ». |
| Pré-versions | `default_filter`, `default_sort` | `all`, `rec` | Filtre et tri au chargement (le filtre accepte aussi `unread`, `read` et `fbk`, avis demandé). |
| Pré-versions | `old_months` | `6` | Au-delà de cet écart, la stable est dite périmée. |
| Pré-versions | `recent_days` | `7` | Fenêtre du filtre « Récentes ». |
| Projets abandonnés | `inactive_months` | `6` | Inactif depuis plus de N mois. |
| Projets abandonnés | `min_commits` | `3` | Commits d'avance minimum d'un fork. |
| Projets abandonnés | `default_filter`, `default_sort` | `rel`, `age` | Filtre et tri au chargement (le filtre accepte aussi `unread` et `read`). |
| Historique | `days` | `7` | Période affichée (1 à 90 jours). |
| Historique | `show_search` | `true` | Affiche la recherche par nom. |
| Historique | `default_filter` | `all` | Filtre au chargement (dont `fbk`, avis demandé). |
| Historique | `pair_hours` | `6` | Écart maximum, en heures (0 à 48), pour regrouper l'application et son intégration. `0` : ne pas regrouper. |
| Historique | `dock_time` | vide | Heure (ex. `02:00`) à laquelle un autre outil, comme Dockwatch, installe les mises à jour Dockhand. Une installation entre cette heure et le créneau `dock_minutes` est notée « Automatique ». Vide : on se fie aux passages planifiés de Dockhand. |
| Historique | `after_minutes` | 15 | Délai après une installation avant de vérifier que le conteneur Dockhand ou l'application repart correctement (en marche, en bonne santé). Sinon : alerte « Ne repart pas correctement », classée « Suspecte ». 0 = pas de vérification. |
| Historique | `dock_minutes` | `10` | Créneau, en minutes (0 à 240), après la fin d'un passage planifié Dockhand pendant lequel une mise à jour est notée « Automatique ». |
| Dépréciations | `default_filter` | tous | Correctif affiché au chargement. La rangée « Lecture » (Non lues, Lues) se masque avec `hidden_filters` (`unread`, `read`). |
| Tendances | `months` | `12` | Période de l'historique (1 à 60 mois). |
| Tendances | `top` | `5` | Éléments par liste (3 à 20). |
| Tendances | `show_history`, `show_trends`, `show_quota`, `show_data` | `true` | Affiche ou masque chaque bloc. |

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
- Toutes les requêtes GitHub passent par l'intégration : si elle n'est pas chargée, les cartes n'interrogent plus GitHub (les données de Home Assistant, comme les entités `update`, restent affichées).

## Licence
À choisir (MIT par défaut conseillé).
