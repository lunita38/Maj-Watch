# Journal des versions

## 1.13.2

### Ajouté
- **Applications : choisir soi-même le dépôt du changelog d'origine.** Sous le changelog d'une application (cartes Mises à jour et Historique), une ligne indique le projet d'origine utilisé avec un lien « Changer » (ou « Choisir le dépôt » quand aucun n'est détecté). Le dépôt choisi est enregistré côté serveur (`majlinks`, entrée `up:` suivie de l'entité) et **passe avant** le lien lu dans le changelog de l'application, qui reste le repli. La version visée est celle du titre le plus récent du changelog de l'application, sinon la dernière release du projet.

- **Bandeau « Changelog non trouvé »** (cartes Mises à jour et Historique) sur les éléments dont le changelog n'est ni détecté ni désigné : une application sans note (ou avec 3 lignes au plus) et sans projet d'origine détecté ; un conteneur dont l'image ne donne ni dépôt ni numéro de version, dont le dépôt n'existe pas ou n'a publié aucune note. Il propose un lien vers la page de l'image ou de la version, et renvoie à « Choisir le dépôt » juste en dessous. Il se calcule à l'ouverture de la ligne. Les applications dont les notes sont volontairement courtes (une seule ligne « Update X to vN ») le déclenchent aussi.
- Un dépôt d'origine désigné est maintenant lu même quand l'application n'a aucune note.
- **Applications : aides pour choisir le dépôt.** Dans le formulaire « Choisir le dépôt » : une **suggestion du Superviseur** (adresse du projet déclarée par l'application, gardée si c'est un dépôt GitHub qui publie des releases) et un bouton **« Demander à l'IA »** par entité `ai_task` (seul le nom de l'application part chez elle). Les deux propositions sont vérifiées sur GitHub et rien n'est enregistré sans « Utiliser ».
- **« Ne plus signaler »** dans le bandeau « Changelog non trouvé » : masque le bandeau pour un élément (clé `nl:` + entité dans `majlinks`, même choix sur tous tes appareils). Une ligne discrète « Le réafficher » le rétablit.

### Modifié
- **Conteneurs : le repli sur le lien GitHub des notes de Dockhand (1.10.1) est retiré**, il n'a plus d'usage : ces notes ne contiennent que « Image : nom ». À la place, un élément Dockhand sans image (Dockhand lui-même) prend le dépôt du lien de sa mise à jour dans Home Assistant.

### Corrigé
- **Conteneurs : un faux dépôt lu dans la description Docker Hub n'est plus retenu** (PostgreSQL pointait vers docker/compose). Un dépôt trouvé dans la description doit maintenant ressembler au nom de l'image ; celui de l'étiquette de l'image reste prioritaire.
- **Conteneurs : le dépôt choisi s'appliquait un cran trop tard.** La carte relisait le choix avant que le serveur l'ait enregistré, donc l'ancien dépôt restait affiché jusqu'à la relecture suivante. Elle attend maintenant l'enregistrement.

## 1.13.1

### Corrigé
- **Historique : un blueprint n'apparaît plus en double.** Un même blueprint était suivi par deux entités « mise à jour » (celle de Blueprints Updater et celle de Spook, même nom) et s'affichait deux fois à quelques minutes d'écart. Les deux lignes sont maintenant fusionnées (celle de Blueprints Updater est gardée, avec la mention « Aussi vue par Spook »).

## 1.13.0

### Ajouté
- **Historique, conteneurs : choisir soi-même la source du changelog.** Sous le changelog d'un conteneur, une ligne discrète indique le dépôt utilisé (« déduit du nom de l'image », « correction connue » ou « choisi par toi ») avec un lien « Changer » (ou « Choisir le dépôt GitHub » quand il n'y en a pas). Le choix est enregistré côté serveur (clé `majlinks`, entrée `dk:<image>`) : il vaut pour tous les appareils et pour tous les conteneurs de la même image.
- **Lecture hors GitHub** : on peut saisir l'adresse du changelog d'un projet qui n'est pas sur GitHub (flux Atom/RSS, fichier Markdown brut ou page Web). Home Assistant la lit (nouvelle commande serveur `maj_watch/web_changelog`, car le navigateur n'en a pas le droit) et la carte affiche les versions plus récentes que la tienne. Les adresses GitLab et Codeberg de releases sont converties en flux. Garde-fous : https seulement, adresses du réseau privé refusées (redirections comprises), 1 Mo et 12 s maximum, aucun identifiant envoyé, cache de 3 h. Quand rien n'est connu, un lien « Page de l'image » (Docker Hub ou registre) est proposé.
- **Dépôt trouvé tout seul** : à l'ouverture d'une ligne, Home Assistant lit l'étiquette publique de l'image (`org.opencontainers.image.source`, Docker Hub et ghcr.io) puis la description Docker Hub (nouvelle commande serveur `maj_watch/image_info`, jeton anonyme du registre, cache 6 h). Le dépôt trouvé n'est gardé que s'il existe sur GitHub et publie des releases ; la ligne dit d'où il vient (« lu dans l'image » ou « trouvé dans la description Docker Hub »). Les dépôts d'empaquetage des images officielles (docker-library) sont ignorés.
- **Derniers tags Docker Hub** quand aucun dépôt ni changelog n'est connu : nom et date des 6 derniers tags (sans notes de version).
- **Suggestion d'une IA** (entités `ai_task`, un bouton par IA, comme pour la traduction) : elle propose le dépôt ou la page d'une image. Un dépôt proposé est **vérifié sur GitHub** (il doit exister et avoir des releases) avant d'être proposé ; rien n'est enregistré sans ton appui sur « Utiliser ». Seul le nom de l'image est envoyé à l'IA.
- **Historique : alerte « Ne repart pas correctement »**. Au bout de 15 min (option `after_minutes`, de 0 à 240, 0 = désactivé), la carte vérifie la dernière installation de chaque élément : un conteneur Dockhand qui redémarre en boucle, reste créé sans démarrer, est en pause ou dont le contrôle de santé échoue (unhealthy), ou une application de Home Assistant arrêtée (capteur « en cours d'exécution » éteint, à défaut capteur de mémoire indisponible). L'alerte apparaît en rouge dans les points d'attention de la ligne et dans le filtre « Suspectes ». Elle disparaît d'elle-même quand l'élément repart. Les installations plus anciennes d'un même élément ne sont pas jugées. Pas de notification Home Assistant : choix de Luna (carte Historique seulement).

### Corrigé
- **Corrections intégrées** pour des images dont le dépôt ne se devinait pas : AdGuard Home, Portainer, Gitea, Beszel (agent), diyHue, Dockhand, Nginx Proxy Manager, Vaultwarden, Grafana.

## 1.12.1

### Ajouté
- **Historique : heure des mises à jour automatiques** (option `dock_time`, vide par défaut) pour les installations où un autre outil (Dockwatch, par exemple) installe à heure fixe et où Dockhand ne fait que détecter à une autre heure. Une mise à jour installée entre cette heure et la fin du créneau est notée « Automatique » (le détail dit « créneau de 02:00 »), même si le passage de Dockhand est à une autre heure.
- **Historique : créneau des mises à jour automatiques Dockhand** réglable (option `dock_minutes`, 10 min par défaut, de 0 à 240). Une mise à jour Dockhand installée au plus tard ce délai après la fin d'un passage planifié est notée « Automatique » ; sinon elle est notée « À la main ». À augmenter si des mises à jour faites par la planification sont notées à la main.

## 1.12.0

### Ajouté
- **Filtre « Avis demandé »** dans Mises à jour, Pré-versions et Historique : il retrouve les versions dont le changelog demande aux utilisateurs de tester ou de donner leur avis (anglais et français). Une pastille le signale sur la ligne, et le détail montre la phrase de l'auteur avec un bouton vers la bonne page GitHub (discussion ou issue citée, sinon les issues du projet). Clé de filtre `fbk`, utilisable dans `default_filter` et `hidden_filters`.
- Une demande d'avis faite pour une **pré-version** n'est plus signalée quand sa version normale est sortie. Une tâche déjà créée l'indique, sans être supprimée.
- **« Ajouter en tâche »** dans cet encart : un appui crée la tâche « Donner mon avis » avec la phrase de l'auteur, et l'encart disparaît. La tâche a deux boutons : « Ouvrir GitHub » et « Ne plus donner mon avis ».

### Corrigé
- **Historique, légende** : « Automatique » n'est plus attribué d'office à Update Manager. Le détail de chaque ligne dit qui a installé la mise à jour. Un élément dont la mise à jour automatique est activée dans Home Assistant (le Supervisor, par exemple) n'est plus noté « à la main ».

### Modifié
- **Pré-versions** : les notes sont relues une fois depuis GitHub après la mise à jour, car une demande d'avis se trouve souvent à la fin d'un long changelog, au-delà de la partie gardée en mémoire.

## 1.11.1

### Ajouté
- **Mises à jour : intégrations concernées par le redémarrage** : une seule liste, repliée par défaut, remplace les pastilles du bandeau. Elle distingue les intégrations déjà installées mais pas encore actives (coche verte) et celles qu'Update Manager installera avant le redémarrage (horloge et heure). Les cartes, applications et firmwares, qui n'ont pas besoin du redémarrage, n'y figurent pas.

## 1.11.0

### Ajouté
- **Mises à jour : prochain redémarrage de Home Assistant** : le bandeau « Redémarrage requis » indique maintenant la date du prochain redémarrage planifié, avec les intégrations qui l'attendent ; quand rien ne l'attend, la date tient sur une ligne. L'automatisation qui redémarre Home Assistant est trouvée toute seule, qu'elle soit déclenchée à une heure fixe, par une entrée date/heure ou par un planning. Sans automatisation, le bandeau le dit et propose « Planifier ». Option `show_next_restart`.
- **Blueprint « Redémarrage planifié si nécessaire »** fourni avec l'intégration : jours et heure au choix, attente de la fin des mises à jour et sauvegardes, redémarrage seulement si une intégration l'attend, conditions et actions facultatives. Il est installé au démarrage de MAJ Watch ; un exemplaire modifié ou supprimé n'est jamais remplacé.
- Commande WebSocket `maj_watch/restart` (administrateurs).

## 1.10.5

### Corrigé
- **Historique : plus de blocage au chargement (cause trouvée et reproduite)** : pour chaque ligne, la carte recalculait les paires application + intégration pour toutes les autres lignes (calcul au carré). Avec tes ~80 conteneurs Dockhand dont les versions alternent, la page ne répondait plus. Les paires sont maintenant calculées une seule fois par rendu.
- **Historique plus léger** : le détail d'une ligne n'est construit qu'à son ouverture, et 150 lignes au plus sont affichées d'un coup (bouton « Afficher plus »).

## 1.10.4

### Corrigé
- **Vue qui ralentit ou se fige à des endroits aléatoires** : la carte Mises à jour lançait en même temps des centaines de lectures de changelogs (une par mise à jour, dont tous tes conteneurs Dockhand) et, à chaque réponse, parcourait tout l'écran de Home Assistant. Elle ne fait plus que 3 lectures à la fois, ne parcourt plus que ses propres cartes et se redessine moins souvent.
- **Carte Historique vide avec le diagnostic de la 1.10.3** : le diagnostic écrivait dans le navigateur à chaque appel de fonction, ce qui ralentit énormément un téléphone (des centaines d'appels par rendu). Les fonctions très appelées n'écrivent plus qu'au plus toutes les 150 ms.

## 1.10.3

### Ajouté
- **Diagnostic de blocage (Historique)** : les fonctions de la carte Historique en cours d'exécution sont notées dans le navigateur ; si la vue se fige et que tu relances l'application, un bandeau rouge sous la carte indique dans quelle fonction le blocage a eu lieu (touche-le pour l'effacer). Aucun effet sur le fonctionnement normal.

## 1.10.2

### Corrigé
- **Gel de la vue à chaque appui sur une carte** : la détection des paires application + intégration normalisait les noms pour chaque couple (applications × mises à jour, très nombreux avec les conteneurs Dockhand), et la recherche d'une entité d'un conteneur Dockhand parcourait tout le registre à chaque appel. Les noms sont maintenant normalisés une seule fois et le registre est indexé une fois.

## 1.10.1

### Modifié
- **Historique, changelog des lignes Dockhand** : quand le nom de l'image ne permet pas de retrouver le projet, la carte lit le lien GitHub des notes que Dockhand fournit. Quand Dockhand n'annonce qu'une empreinte à la place d'un numéro de version, la version cible est celle de la dernière release du projet.

## 1.10.0

### Nouveau
- **Historique, recherche par nom** : un champ filtre la frise pendant la saisie, sans tenir compte des accents ni des majuscules. Les éléments trouvés sont proposés en pastilles, et « Voir seulement cet élément » dans une ligne dépliée n'affiche que ses mises à jour. Se combine avec les puces de filtre. Option `show_search`.
- **Historique, lignes Dockhand plus complètes** : serveur, image, durée de la coupure, santé au démarrage et maintenant, mise à jour automatique activée ou non dans Dockhand, nouvelle image en attente, liens vers Dockhand et vers la page de l'image. Le changelog est lu sur GitHub quand l'image permet de retrouver le projet.
- **Historique, mises à jour planifiées par Dockhand** : un passage raté a sa ligne « Échec » avec le message d'erreur (la même erreur répétée tient sur une ligne, avec le nombre d'essais). Si le conteneur n'existe plus, la carte propose de supprimer la planification. Filtre « Échecs » pour tous les échecs, Home Assistant compris.
- **Historique, conteneur arrêté depuis sa mise à jour** : signalé sur sa dernière ligne, en rouge s'il s'est arrêté tout seul en erreur (il compte alors dans « Suspectes »), en gris si l'arrêt était demandé ou normal.
- **Historique, automatique ou à la main pour les conteneurs** : l'icône de la frise distingue un passage planifié de Dockhand d'une mise à jour faite en dehors. Les filtres « Auto » et « Manuelles » en tiennent compte.
- **Historique, filtre Dockhand** : résumé par serveur du prochain passage, du résultat du dernier et de ses échecs.
- **Historique, images renouvelées** : une image `latest` remplacée sans changement de numéro n'apparaissait pas ; elle a maintenant sa ligne « nouvelle image ».

### Modifié
- Historique : la mise à jour d'une application de Home Assistant, du Core ou du Superviseur, vue aussi par Dockhand sur son conteneur, tient sur une seule ligne. La mention « Aussi vue par Dockhand » précise que c'est Home Assistant qui l'a installée. Elle n'est plus comptée deux fois, dans l'En-tête non plus.
- Historique : le total compte les mises à jour installées, sans les échecs.
- Historique : les conteneurs portent leur nom court, avec le serveur dessous, et une icône Docker sur la frise. Les noms longs passent à la ligne.

### Corrigé
- Historique : un conteneur dont seul l'affichage du numéro change (nom d'image remplacé par une version, par exemple) n'est plus pris pour une mise à jour.

## 1.9.1

### Modifié
- Mises à jour : quand l'application et l'intégration d'une paire annoncent la même alerte ou se demandent la même chose, un seul bandeau remplace les deux (« Application et intégration : Correctif de sécurité », « L'application et l'intégration demandent à être mises à jour ensemble »). Des alertes différentes gardent chacune leur bandeau.

## 1.9.0

### Nouveau
- **Changelog d'origine** : quand le changelog d'une application renvoie seulement aux versions d'un autre dépôt GitHub (applications alexbelgium), les cartes Mises à jour et Historique affichent aussi les notes de ce projet, pour les versions entre la tienne et la nouvelle, sous une mention discrète avec le lien. Les alertes sécurité, correctif urgent et rupture en tiennent compte, la traduction aussi. Option `show_upstream` (activée par défaut).

## 1.8.1

### Nouveau
- **Paires application + intégration dans les autres cartes** (même détection et mêmes liens manuels que la carte Mises à jour) :
  - **Historique** : l'application et l'intégration installées à moins de 6 h d'écart tiennent sur une seule ligne, avec la version et l'heure de chacune. La plus récente est à droite et fixe la place dans la frise. Dépliée, elle a un onglet par élément (deux colonnes dès 640 px), chacun avec ses points d'attention et son changelog. Option `pair_hours` (0 = ne pas regrouper).
  - **Tâches** : les tâches des deux éléments sont réunies sous un seul titre, avec les deux versions et une étiquette « Application » ou « Intégration » par tâche.
  - **Notes** : pastille « Liée », les deux versions et l'élément visé par la note.
  - **Pré-versions** : pastille « Liée », version du compagnon, et encadré quand la pré-version demande une version de l'autre ou de les mettre à jour ensemble.

### Modifié
- Historique : une icône sur la frise dit si la mise à jour a été installée à la main ou par Update Manager, à la place de la pastille « Manuelle » ou « Auto ». La légende est tout en bas de la carte.
- La pastille « Liée » est juste après le nom de la ligne, dans toutes les cartes qui montrent des éléments liés. Un nom trop long passe à la ligne au lieu d'être coupé.
- **En-tête** et **Mises à jour** : une paire compte pour 1 dans les totaux et les filtres (« 4 à installer (dont 1 paire) »).
- Pré-versions : les boutons Épingler, Note, Tâche et Lu prennent toute la largeur ; leurs libellés étaient coupés sur téléphone.

## 1.8.0

### Nouveau
- **Paires application + intégration : les détails des deux.** La ligne dépliée a maintenant un onglet par élément, chacun avec ses risques, ses prérequis, son changelog (traduction comprise) et ses boutons, même quand l'un des deux est à jour ou en attente. Dès que la place le permet (640 px), les deux s'affichent côte à côte.
- **« Agrandir »** ouvre la paire dans un popup : presque plein écran sur téléphone, deux colonnes sur grand écran.
- **Version de l'autre demandée** : quand le changelog de l'un demande une version précise de l'autre (« Requires add-on 0.6.6 or newer », « Pairs with integration 0.6.7 »), en anglais comme en français, ou de les mettre à jour ensemble, un encadré le met en valeur sur la ligne et dans les détails. Orange : rempli en installant les deux. Rouge : aucune version disponible ne convient. Vert : déjà rempli.

### Modifié
- Les boutons qui agissent sur les deux (Installer les deux, Lu pour les deux, Attendre l'autre, Délier) sont dans un cadre « Pour les deux », avec une forme et une couleur différentes des boutons propres à un élément.
- La ligne fermée d'une paire montre les deux versions, et ses alertes disent si elles viennent de l'application ou de l'intégration.
- Le filtre « Prérequis » et le tri par gravité tiennent compte de ces demandes entre les deux éléments.

## 1.7.2

### Nouveau
- **Traduction des changelogs dans toutes les cartes qui en affichent** : en plus de Mises à jour, les cartes **Pré-versions** (toutes les notes de la ligne en une seule traduction) et **Historique** ont maintenant le bouton « Traduire avec … » (une IA par bouton, confirmation avant envoi, mention « Traduction automatique », « Voir l’original », cache local). Option `show_translate` dans chacune des trois cartes, visible dans l'éditeur.

## 1.7.1

### Corrigé
- Messages d'échec d'installation : « [object Object] » remplacé par la vraie cause (message, code ou contenu de l'erreur de Home Assistant), dans toutes les cartes.

### Documentation
- README : nouvelle section **Dépendances** juste après la présentation (Home Assistant 2024.11 ou plus, et les éléments facultatifs), et mise à jour complète des fonctions des versions 1.4 à 1.7 : paires application + intégration, « Attendre l'autre », mises à jour non installables, changelogs fidèles et traduction, filtres lu / non lu, options des cartes, export des liens.

## 1.7

### Nouveau
- **Traduction des changelogs avec une IA** : dans le bloc Changelog de la carte Mises à jour, un bouton « Traduire avec … » par entité `ai_task` de Home Assistant (pas de choix par défaut, les entités « évaluation » sont ignorées). Rien n'est envoyé sans ton accord (confirmation). La consigne demande de garder tels quels les blocs de code, le code en ligne, les liens, les versions et les noms d'entités. Le résultat s'affiche avec le même rendu que les changelogs, avec la mention « Traduction automatique » et « Voir l'original ». La traduction est gardée sur l'appareil (40 au maximum) : un second appui est instantané. Langue visée : celle de Home Assistant. Option `show_translate` pour masquer la fonction.

## 1.6.1

### Nouveau
- **« Attendre l'autre »** (paires application + intégration) : quand un seul des deux a une mise à jour, ce bouton marque l'élément comme lu mais ne le met pas dans la file d'Update Manager. Sa mise à jour est ignorée dans Home Assistant et mémorisée « en attente » (côté serveur). Quand la mise à jour de l'autre arrive, la ligne indique « En attente » et propose « Lu pour les deux » : l'élément est de nouveau proposé, puis les deux sont marqués prêts dans Update Manager. « Installer les deux » fonctionne aussi dans ce cas, et « Ne plus attendre » annule l'attente.

### Corrigé
- « Lu pour les deux » envoie maintenant les deux éléments à Update Manager même si l'un d'eux était déjà lu.

## 1.6

### Nouveau
- **Application + intégration compagnon** : la carte Mises à jour repère les paires (même nom, ou même dépôt GitHub que l'intégration) et les regroupe sur une seule ligne, avec une pastille « Liée ». La ligne dépliée montre les deux versions et leur état, un bouton « Installer les deux », un bouton « Lu pour les deux » et un bouton « Délier ». Quand un seul des deux a une mise à jour, un bandeau prévient que l'autre n'est peut-être pas prête. La case à cocher et « Mettre à jour (N) » installent aussi le compagnon, dans l'ordre choisi.
- **Liens manuels** : sur une ligne sans compagnon, « Lier à une intégration » (ou à une application) propose la liste ; « Délier » mémorise le choix, la détection automatique ne remet pas la paire. Les liens sont enregistrés sur le serveur (nouvelle donnée `majlinks`, comprise dans l'export et l'import) et partagés entre appareils.
- Options de la carte : `auto_pairs` (détection automatique, activée par défaut) et `pair_order` (installer l'application ou l'intégration en premier, application par défaut).

## 1.5.1

### Nouveau
- **Filtres « Non lu / Lu » partout où la lecture est gérée** : Mises à jour (nouveau « Lues », « Non lues » existait déjà), Pré-versions, Projets abandonnés, Notes, et Dépréciations (rangée « Lecture »). Disponibles aussi comme filtre au chargement et dans la liste des filtres masquables de chaque éditeur.

## 1.5

### Modifié
- **Changelogs fidèles à l'original** : les notes de version gardent leur mise en page. Blocs de code (avec le langage, défilement horizontal), images d'illustration (à la largeur de la carte, badges en petit), liens cliquables, gras, italique, code en ligne, listes imbriquées et numérotées, cases à cocher, citations, tableaux et séparateurs. Appliqué aux cartes Mises à jour, Pré-versions et Dépréciations. Les alertes (sécurité, rupture de compatibilité, prérequis) sont toujours détectées dans le texte brut.
- **Bouton « Copier »** dans chaque bloc de code (« Copié ✓ » pendant 2 secondes ; repli automatique si le presse-papiers moderne est indisponible, par exemple en HTTP). Les images ne sont chargées qu'en https, un lien d'image non sûr est remplacé par son texte.

## 1.4.1

### Corrigé
- **Mises à jour non installables** : une mise à jour qui ne peut pas être installée depuis Home Assistant (entité sans la fonction « installer ») n'a plus de bouton « Installer » ni de case à cocher, elle est exclue de « Tout cocher » et de « Mettre à jour (N) », et « Lu » / « Tout lu » ne l'envoient plus à Update Manager. Un message « Installation manuelle » l'indique dans la ligne dépliée.

## 1.4

### Nouveau
- **Prérequis annoncés** : la carte Mises à jour repère dans le changelog les prérequis (version minimale de Home Assistant, autre composant ou application nécessaire, version minimale d'un autre composant) et les compare à ton installation. Un bandeau l'indique : rouge si non rempli, orange si à vérifier, vert si rempli. Détail avec la ligne du changelog dans la ligne dépliée, nouveau filtre « Prérequis », et les prérequis non remplis remontent dans le tri par importance.
- **Carte Notes** (`custom:maj-notes-card`) : toutes les notes avec leurs détails (élément, versions, date, épingle, lecture, tâches liées), filtres et tris. On peut y modifier ou supprimer une note, ou la transformer en tâche en choisissant la version visée.
- **Tout lu / Rien lu** : raccourci en haut des cartes Mises à jour, Pré-versions, Projets abandonnés et Dépréciations, qui marque d'un coup les éléments affichés. Dans Mises à jour, « Tout lu » demande confirmation car il déclare aussi les mises à jour « prêtes » dans Update Manager. Option `show_readall` pour le masquer.

### Modifié
- **Changelog limité à la mise à jour** : quand un changelog empile toutes les versions, seules celles qui suivent la tienne jusqu'à la dernière sont affichées (et analysées pour les alertes), avec un bouton « Tout le changelog ».
- La note d'un élément s'affiche maintenant sur toute la largeur, sous la rangée de boutons, dans la carte Mises à jour.

## 1.3.2

### Corrigé
- **« Lu » qui revenait en « non lu » dans Mises à jour** (et épingle qui se désépinglait) : sur téléphone, quand la carte mettait plus de 700 ms à se redessiner, le même appui était compté deux fois (« lu » puis « non lu »). La carte ne compte plus qu'une action par appui, quel que soit le temps de rendu.

## 1.3.1

### Modifié
- **Boutons Épingler, Note, Tâche et Lu en rangée** : ils ne sont plus mélangés aux pastilles d'info. Ils forment une rangée de boutons de 32 px avec icône et libellé, sous chaque ligne des cartes Mises à jour, Pré-versions, Projets abandonnés (Épingler, Note, Lu) et Dépréciations (Lu). Un bouton actif est plein (Épinglé, note présente, tâches en cours avec leur nombre, Lu).

### Corrigé
- Les « lu » (et aussi épingles, notes et tâches) pouvaient disparaître : chaque appareil réenregistrait toute la liste qu'il avait chargée à l'ouverture, ce qui effaçait ce qu'un autre appareil (ou un autre onglet resté ouvert) avait ajouté entre-temps. Chaque action n'envoie plus que l'élément modifié (nouvelle commande `maj_watch/kv_patch`), et les cartes relisent ces données toutes les minutes au plus.

## 1.3

### Nouveau
- **Lu** : un bouton œil sur chaque ligne des cartes Mises à jour, Pré-versions, Projets abandonnés et Dépréciations grise la ligne. Pour une mise à jour en attente, il la déclare aussi « prête maintenant » dans Update Manager pour qu'elle soit installée sans attendre son délai. Nouveau filtre « Non lues » dans Mises à jour.
- **Tâches liées à une version** : bouton presse-papiers sur les mises à jour et les pré-versions, tâches affichées sous la ligne, et nouvelle carte **Tâches des mises à jour** (`custom:maj-tasks-card`) qui les résume avec l'état de la version visée.
- **En-tête** : petit graphique des requêtes GitHub utilisées sur 24 h dans la pastille GitHub, avec le chiffre en plus petit. L'intégration renvoie les 48 derniers relevés de quota dans `maj_watch/status`.
- **Filtres au choix par carte** : chaque carte qui a des filtres propose dans son éditeur « Afficher les filtres », « Afficher le tri » et une liste de cases « Filtres à masquer », réglables carte par carte et filtre par filtre.
- **Projets abandonnés** : dans les relèves trouvées, les alternatives et forks déjà installés chez toi sont séparés des autres, surlignés en vert avec une pastille « Installé », et comptés dans une puce « relève installée ».
- Export et import : les « lu » et les tâches sont inclus.

### Modifié
- **Alertes en bandeaux** : dans Mises à jour, « Sécurité », « Urgent » et « Rupture annoncée » ne sont plus des pastilles mais des bandeaux d'une ligne sous l'élément.
- **Épingles plus visibles** dans les cartes Mises à jour, Pré-versions et Projets abandonnés : un élément épinglé affiche une pastille pleine « Épinglé » à la couleur principale du thème, et sa ligne est teintée et encadrée. Le bouton pour épingler est cerclé au lieu d'être une icône grise. Dans l'Historique, le repère d'épingle devient une pastille pleine.
- Mises à jour : `show_filters` ne masque plus que les filtres ; le tri a sa propre option `show_sort` (s'il n'est pas réglé, il suit `show_filters` comme avant).

### Corrigé
- Les fonctions annoncées en 1.2 n'étaient pas branchées dans les cartes : partie française seule des changelogs, mot « breaking change » surligné en rouge, « Breaking changes » laissé tel quel, filtre et alerte « Ruptures ». C'est maintenant le cas dans Mises à jour, Pré-versions et Historique.

## 1.2

### Nouveau
- **Ruptures annoncées** : « breaking change » (ou « rupture de compatibilité ») est surligné en rouge dans les notes de version des cartes Mises à jour, Pré-versions et Historique. La carte Mises à jour affiche en plus une puce « Rupture annoncée », un filtre « Ruptures » (aussi disponible comme filtre par défaut dans l'éditeur) et classe ces éléments plus haut dans le tri par gravité.
- **Changelogs en français uniquement** : quand une note de version est écrite en plusieurs langues dont le français (sections « English » / « Français », drapeaux, balises `<details>`, lignes préfixées `FR:` ou `[FR]`), seule la partie française est affichée. Sans partie française, la note reste intacte.

### Modifié
- « Breaking changes » n'est plus traduit en « Changements majeurs » dans les notes de version, pour que le mot d'origine reste visible et surligné.

### Corrigé
- L'intégration ne démarrait pas (« cannot import name CARDS_URL ») : le fichier des constantes avait été tronqué dans une version intermédiaire. Il est restauré et complété.

## 1.1

### Nouveau
- **Collecte GitHub côté serveur** (éléments du marketplace et applications), cache persistant avec ETag, quota partagé, deux capteurs et commandes WebSocket administrateur.
- **Les six cartes de la vue MAJ sont fournies par l'intégration** : En-tête, Mises à jour, Pré-versions, Projets abandonnés, Historique et Dépréciations. Elles se chargent toutes seules, sans ressource à ajouter.
- **Éditeur visuel pour chaque carte** : titre, filtre et tri au chargement, seuils (stable périmée, inactivité, commits d'avance, période) et affichage des blocs ou des boutons. Chaque carte applique ses propres seuils.
- **Toutes les requêtes GitHub des cartes passent par l'intégration** (quota de 5 000 requêtes par heure avec jeton) : plus aucune requête n'est faite depuis le navigateur.
- **Épingles** : épingle des éléments dans les cartes Mises à jour, Pré-versions et Projets abandonnés ; ils passent en tête et se filtrent avec une puce dédiée. Partagées entre appareils. L'Historique repère les mises à jour d'un élément épinglé (punaise, puce de filtre « Épinglées », compteur dans le résumé).
- **Notes** sur les éléments (Mises à jour, Pré-versions, Projets abandonnés), affichées aussi dans l'Historique. Stockées côté serveur.
- **Indicateurs de dépôt (GraphQL, avec jeton)** : archivé, renommé, introuvable, dernier commit, issues ouvertes, affichés dans Pré-versions et Projets abandonnés. Un dépôt archivé est listé dans Projets abandonnés même récemment mis à jour, avec une puce « Archivés ».
- **Stockage côté serveur** des données calculées par les cartes (analyse des pré-versions, notes de version, forks vérifiés, épingles, notes), sauvegardé avec Home Assistant et partagé entre appareils. Reprise automatique des données déjà stockées dans le navigateur.
- **Carte « Tendances et données »** (`custom:maj-trends-card`) : mises à jour par mois, éléments les plus mis à jour, dépôts qui ralentissent ou reprennent, courbe du quota GitHub, export et import.
- **Historique long** des mises à jour installées enregistré par l'intégration (5 000 événements), indépendant des cartes affichées.
- **Tendances d'abandon** : relevé hebdomadaire de l'activité des dépôts (avec jeton) et historique du quota.
- **Notifications** des éléments épinglés (nouvelle pré-version, archivé, renommé, mise à jour disponible) : notification persistante et événement `maj_watch_pinned`. Option dans la configuration, activée par défaut.
- **Export / import** des épingles, notes, historique et tendances, en fusion ou en remplacement.
- Nouveaux capteurs : attributs `graphql`, `archived`, `renamed` et `gone` sur « Dépôts surveillés ».
- Nouvelles commandes WebSocket (administrateurs) : `maj_watch/repo_info`, `maj_watch/kv_get`, `maj_watch/kv_set`, `maj_watch/insights`, `maj_watch/export`, `maj_watch/import`.

### Modifié
- Icône et logo de l'intégration (dossier `brand/`).
- Le manifeste dépend désormais de `http` et `frontend` (service du fichier des cartes).

### Corrigé
- Pré-versions : la puce « 7 derniers jours » affichait toujours 7 même si le réglage `recent_days` était différent.
- Projets abandonnés : changer « Inactif depuis plus de » n'exige plus d'attendre l'expiration du cache. La fenêtre de dates des forks est appliquée à l'affichage, pas à la collecte.
- La collecte en arrière-plan (carte absente de l'écran) utilise les derniers réglages enregistrés au lieu des valeurs par défaut (Pré-versions, Projets abandonnés, Historique).

### Migration depuis les cartes en ressources inline
1. Installe l'intégration et redémarre Home Assistant.
2. Supprime les anciennes ressources de tableau de bord (cartes `maj-*` et collecteur) : deux définitions de la même carte se gêneraient.
3. Dans l'application mobile, réinitialise le cache du frontend.

Les cartes gardent le même type (`custom:maj-…-card`) : les vues existantes n'ont pas besoin d'être modifiées.
