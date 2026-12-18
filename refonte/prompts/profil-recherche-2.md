# Profil de recherche 2 — saisie simplifiée des thèmes de recherche

> **Statut des items**
> - ✅ Implémenté dans la maquette
> - 🟡 Proposition (à valider)
> - ❓ Question ouverte

---

## 1. Pourquoi une deuxième version

Les retours sur la rubrique « Profil recherche » (v1) convergent : **il y a trop de choses à saisir et trop d'écrans**. La séparation *Thèmes de recherche* / *Expertises* (fiches par public), le stepper en trois étapes, les cartes en grille et le panneau latéral étroit de la vue Relations rendent le parcours difficile à lire pour un chercheur qui vient compléter son profil une fois par an.

Cette v2 repart d'un principe : **un seul objet, le thème de recherche**, décrit une fois, daté, et dont le chercheur règle lui-même la diffusion. Tout le reste (graphe de connaissance, portail d'expertise, sollicitations presse) découle de ce thème.

Ce qui disparaît par rapport à la v1 :
- la distinction Thèmes / Expertises et la génération de fiches par public ;
- le stepper « Définir → Générer → Publier » ;
- les cartes en grille (remplacées par des lignes pleine largeur) ;
- la saisie manuelle d'une fiche par public : la déclinaison est **générée** depuis la description.

Ce qui est conservé de la v1, en option normale (toujours visible, jamais obligatoire) :
- les **repères structurés** : terrains et lieux (GeoNames), personnes et organisations (IdRef). Ils restent la matière du graphe de connaissance et de la vue laboratoire ;
- une **vue laboratoire** agrégée, repensée autour des thèmes datés.

Ce qui apparaît :
- la **période** de chaque thème (un chercheur a pu travailler un sujet il y a vingt ans puis passer à autre chose : cela manquait) ;
- la **diffusion par thème** : privé / limité à l'établissement / public ;
- les **sollicitations par thème** : accepter d'être contacté par des journalistes, accepter d'intervenir dans des événements grand public ;
- un statut **brouillon / validé** par thème ;
- une **déclinaison par public** (chercheurs, entreprises et collectivités, journalistes, grand public) générée automatiquement, retouchable ;
- un **aperçu public** qui montre exactement ce que verra le portail, pour chaque public.

**Mise à jour de décembre 2026, d'après les maquettes du graphiste** (Figma, page « maquette v2 ») :
- la rubrique a de nouveau **deux onglets**, *Thèmes de recherche* et *Expertises*. Le thème reste le seul objet saisi : l'onglet Expertises est l'ancien aperçu public, pas un second jeu de fiches ;
- le **graphe** n'est plus un onglet : c'est une autre présentation des thèmes, par une bascule *Liste / Graphe* ;
- un profil vide est **accueilli par des thèmes proposés par IA**, à accepter, modifier ou écarter (2.8) ;
- modifier une proposition ouvre un **formulaire pré-rempli**, à vérifier champ par champ (2.8).

---

## 2. Les écrans

### 2.1 Thèmes de recherche — liste pleine largeur ✅

Premier onglet et point d'entrée de la rubrique. Au bout de la barre de filtres (diffusion, statut, recherche), une bascule **Liste / Graphe** présente les mêmes thèmes en tableau ou avec leurs liens (2.3). Chaque thème occupe une ligne : intitulé, description (deux lignes), trois premiers mots-clés (+N), nombre de publications à l'appui, **période de travail** sous forme de texte (« 2017 → en cours ») et de **mini-frise** alignée sur l'étendue globale du profil, **période étudiée** (« Porte sur : Trente Glorieuses 1945 – 1975 ») quand elle existe, chip de **diffusion**, icônes de sollicitation (presse, événements), chip de **statut**.

- Tri : thèmes validés d'abord (en cours puis par date de début décroissante), brouillons en fin de liste.
- Bandeau orange quand un brouillon existe : « Tant qu'il n'est pas validé, il n'apparaît ni dans le graphe de connaissance ni sur les portails » + bouton *Reprendre la saisie*.
- Actions d'en-tête : **Proposer des thèmes d'après mes publications** (ouvre l'atelier décrit en 2.6) et **Ajouter un thème**.
- Un clic sur la ligne ouvre l'éditeur.

**Deux périodes, à ne pas confondre** (ajout du 15 octobre 2026) :
- la **période de travail** : quand le chercheur a travaillé sur ce thème (`yearFrom` / `yearTo`, « en cours » si non terminé). Elle raconte le parcours et pilote la frise, le graphe et le curseur d'année de la vue labo ;
- la **période étudiée** : l'époque sur laquelle porte le thème, pour un historien (la Révolution française, 1789 – 1802), un archéologue (le Néolithique, 6000 – 2200 av. J.-C.) ou un géographe travaillant sur des séries anciennes (recensements 1975 – 2006). Facultative, multiple, indépendante de la période de travail. Présente dans la v1 (caractéristique `temporal`), elle manquait à la v2.

### 2.2 Éditeur de thème — page entière ✅

Pas de modale : l'éditeur remplace la liste, avec un fil d'Ariane (*Profil de recherche 2 / Thèmes / intitulé*). Deux colonnes.

**Colonne principale**
- Intitulé.
- Description, « rédigée pour un public non spécialiste », compteur /1200.
- **Période de travail sur ce thème** : année de début, année de fin, case « Thème toujours en cours ». Quand des publications sont rattachées, une ligne indique l'étendue de leurs dates et un bouton *Reprendre les dates des publications* aligne la période dessus.
- **Période étudiée** ✅ : recherche dans un référentiel de ~40 périodes nommées et datées (Préhistoire → Pandémie de Covid-19, bornes affichées à côté du libellé ; en production PeriodO ou les autorités chronologiques RAMEAU), **ou** saisie d'une plage d'années libre avec sélecteur *ap. J.-C. / av. J.-C.* (les années avant J.-C. sont stockées en négatif). Chips beige avec icône parchemin, supprimables. Section facultative : « ce thème ne porte pas sur une époque particulière ».
- **Publications à l'appui** ✅ : liste des publications rattachées (année, titre, lien HAL, retrait) + bouton *Choisir des publications* qui ouvre le sélecteur de publications (voir 2.6) en dialogue ; les publications déjà rattachées à un autre thème y sont signalées.
- **Mots-clés** : choix du référentiel (RAMEAU, MeSH, Wikidata, Domaines HAL, Libre), recherche avec autocomplétion, option « Ajouter “…” en mot-clé libre », chips avec étiquette du vocabulaire, suggestions « d'après vos publications HAL ».
- **Lieux, personnes et organisations** ✅ : trois champs de recherche (Terrains et lieux → GeoNames ; Personnes → IdRef ; Organisations → IdRef). Chaque repère retenu est un chip dont le libellé est un lien vers la notice du référentiel ; un repère sans alignement est accepté (chip en pointillés). Les lieux cités dans l'intitulé ou la description sont proposés en un clic (« Repéré dans votre texte »). Section toujours visible, facultative.
- **Déclinaison par public** ✅ : bouton **Générer les déclinaisons** (LLM simulé, 1,4 s) qui reformule la description pour quatre publics — *Chercheurs* (approche, notions, terrains), *Entreprises et collectivités* (besoins concrets, formes de collaboration), *Journalistes* (« je peux répondre sur… » en une phrase), *Grand public* (« pourquoi c'est important », sans jargon). Quatre onglets avec un point coloré quand la version existe, texte retouchable, bouton *Régénérer*. Sans déclinaison, le portail affiche la description générale. Aucune saisie n'est demandée au chercheur.

**Colonne latérale**
- **Diffusion de ce thème** : trois cartes-radio (Privé / Limité à l'établissement / Public) avec une phrase expliquant qui voit quoi.
- **Sollicitations sur ce thème** : deux interrupteurs (journalistes, événements grand public), actifs seulement si le thème est public.
- **Relié dans votre parcours** : phrases des relations existantes + bouton *Voir le graphe des thèmes*.
- Suppression du thème (avec confirmation).

**Barre d'actions fixe** : date de dernière validation, indicateur de modifications, *Annuler*, **Enregistrer le brouillon**, **Valider ce thème**.

### 2.3 Graphe des thèmes ✅

Vue *Graphe* de l'onglet Thèmes de recherche (c'était un onglet à part jusqu'en décembre 2026). Même objectif que la vue Relations de la v1 (qualifier les liens entre thèmes), réduit à l'essentiel (la frise a été retirée, jugée peu lisible) :
- **Canevas** pleine largeur (React Flow). Les thèmes se placent du plus ancien au plus récent ; on peut les déplacer, les positions sont mémorisées et *Réorganiser* revient à la disposition automatique.
- Chaque thème n'affiche que son intitulé et sa période.
- Deux façons de relier : tirer un trait d'un thème à l'autre (poignées au survol), ou cliquer sur un thème puis choisir *Relier à un autre thème*.
- Le **panneau** n'apparaît qu'à la sélection. Sur un thème : *Modifier ce thème*, ses relations, *Relier à un autre thème*. Sur une relation : la phrase telle qu'elle sera affichée, *Nature du lien* avec suggestions (prolonge, s'appuie sur, nourrit, a conduit à, croise, méthodes partagées…), *Sens* (→, ←, ↔), *Supprimer la relation*.
- Les modifications s'enregistrent au fil de l'eau, sans bouton.
- Une relation non qualifiée porte la mention *À qualifier*.

### 2.4 Expertises (ancien aperçu public) ✅

Second onglet, avec le nombre de thèmes publics. Rendu « tel quel sur le portail » : en-tête du chercheur (nom, affiliation, badges *Accepte les sollicitations presse* / *Intervient en événements grand public* si au moins un thème public le permet), section **Thèmes de recherche** (uniquement les thèmes **publics et validés**, avec période, description, mots-clés, repères structurés, sollicitations), section **Parcours** (phrases des relations dont les deux thèmes sont publics).

**Voir le portail comme : Description générale / Chercheurs / Partenaires / Presse / Grand public** ✅ — le texte de chaque thème bascule sur sa déclinaison (mention « Version adaptée aux journalistes » ou « Description générale (pas de déclinaison pour ce public) »). En vue Presse, les thèmes qui acceptent les sollicitations presse remontent en tête ; en vue Grand public, ceux qui acceptent les événements. Le bandeau indique combien de thèmes n'ont pas de déclinaison pour le public choisi.

Allègement : chaque thème affiche son intitulé, sa période et sa description ; mots-clés, repères, période étudiée et sollicitations sont derrière *Voir le détail*. Au-dessus du portail, une seule ligne : *Voir comme* et le nombre de thèmes masqués, avec leur raison (établissement, privé, brouillon). La section Parcours disparaît s'il n'y a aucune relation entre thèmes publics.

### 2.5 Vue laboratoire ✅

Affichée quand le sélecteur de perspective global pointe sur une **structure**. Lecture seule : le laboratoire ne saisit rien, il **agrège les thèmes datés de ses membres**. Règle de remontée : un thème est visible du laboratoire s'il est **validé** et en diffusion **établissement** ou **public** ; les thèmes privés et les brouillons n'apparaissent pas (le profil connecté est traité comme un membre, et un bandeau lui rappelle combien de ses thèmes sont invisibles ici).

- **Regroupement** : deux thèmes de membres différents forment un même *sujet* s'ils partagent le même mot-clé contrôlé (RAMEAU, Wikidata, MeSH), sinon par intitulé normalisé. Un membre peut donc personnaliser l'intitulé (« Habitats partagés pour les aînés ») et rester regroupé avec « Habitat inclusif et politiques publiques ».
- **Filtres**, communs aux onglets : équipe, année (de… à…, ne garde que les thèmes travaillés sur cette plage) et recherche. L'onglet Expertises publiques ajoute *Sollicitations*.
- **Quatre indicateurs** : profils renseignés, sujets distincts, thèmes publics, membres joignables par la presse.
- **Quatre onglets**, une question chacun :
  - **Sujets** : tableau des sujets (période cumulée, équipes, nombre de membres), clic vers les membres et leurs thèmes ; graphique *Thèmes actifs par année* dessous. La frise collective a été retirée, jugée peu lisible.
  - **Terrains** : carte (fond OpenStreetMap atténué, Leaflet, un cercle par terrain, taille selon le nombre de thèmes, couleur de l'équipe) et liste des terrains ; *Organisations et personnes citées* dessous, avec le nombre de thèmes qui les citent.
  - **Expertises publiques** : annuaire (expertise, membre, période, sollicitations). Clic : détail avec *Voir comme* et *Mettre en relation* (simulé) si le thème accepte les sollicitations.
  - **Membres** : tableau de complétude (N thèmes, *Brouillon seulement*, *Profil vide*), clic vers le profil en lecture seule, *Relancer les N membres sans profil* (simulé).

Données de démonstration : laboratoire fictif « Territoires, Habitat et Sociétés (THS) », 16 membres + le profil connecté, 22 sujets de géographie sociale (`components/Lab/labMock.ts`).

### 2.6 Atelier « Proposer des thèmes d'après mes publications » ✅

Remplace l'« Import depuis HAL » de la première mouture, dont le libellé laissait croire à une copie de données HAL. La génération part bien des publications du chercheur, comme dans la v1, mais avec une ergonomie différente, à comparer avec celle de la v1 (colonne « Expertises » dans la liste des publications, puis retour dans la rubrique) :

- **Pas de détour par la liste des documents** : l'atelier s'ouvre en pleine page dans la rubrique (flèche de retour, titre, mention « Étape 1 sur 2 ») avec une barre d'actions fixe.
- **Étape 1 — Choisir les publications.** Liste **groupée par année** (case à cocher par année), avec la même barre de filtres que les autres listes (type, recherche) et trois sélections rapides : *Non rattachées*, *Toutes*, *Aucune*. Chaque ligne donne le titre, le type, la revue et, si besoin, le thème auquel la publication est déjà rattachée. Par défaut, seules les publications non rattachées sont sélectionnées.
- **Étape 2 — Relire les thèmes proposés.** Après l'analyse (LLM simulé, 1,4 s), une carte courte par proposition : case « retenir », **intitulé retouchable**, **période de travail déduite des dates** et nombre de publications. *Voir le détail* déplie la description, les mots-clés, la période étudiée et les **publications à l'appui**, retirables une à une.
- **Rattacher plutôt que dupliquer.** Quand la proposition recouvre un thème déjà décrit, la carte l'annonce toujours, sans clic : « Vous décrivez déjà ce sujet : « Mobilités résidentielles des retraités » (2009 → 2014) ». Elle propose par défaut de **rattacher** au thème, en précisant ce qui changera (période étendue, période étudiée ajoutée), ou de **créer un nouveau thème**.
- **Appliquer** : « Ajouter N thèmes en brouillon et rattacher ». Les nouveaux thèmes arrivent en brouillon dans la liste (à compléter et valider) ; les thèmes existants sont enrichis sans changer de statut. Snackbar récapitulative.

Jeu de démonstration : 28 publications (2010 → 2025) cohérentes avec le profil ; 16 sont rattachées aux 5 thèmes de démo, 12 ne le sont pas. Avec la sélection par défaut, l'atelier propose 3 nouveaux thèmes (*Précarité énergétique des ménages âgés*, *Gouvernance locale des politiques gérontologiques*, *Accès aux soins dans les campagnes vieillissantes*) et 2 rattachements (une publication de 2015 sur les Trente Glorieuses au thème de thèse, une publication de 2025 au thème *Habitat inclusif*).

### 2.7 Profil d'un·e collègue — lecture seule, copie d'un thème ✅

Quand on consulte le profil de recherche d'une autre personne, on voit ses thèmes **sans pouvoir les modifier**, mais on peut **copier un thème dans son propre profil** pour gagner du temps sur la saisie (intitulé et mots-clés alignés sur les référentiels).

- **Accès** : bouton « Consulter le profil d'un·e collègue » de l'en-tête, qui ouvre le moteur de recherche global (tous les chercheurs de la base), ou depuis la vue laboratoire (clic sur un nom dans *Complétude des profils*, bouton « Voir tous les thèmes de … » dans le dialogue de détail d'une expertise). Cliquer sur son propre nom ramène à son profil modifiable.
- **Écran** : avatar, nom, équipe, laboratoire, chip **Lecture seule** ; une ligne par thème (période de travail + mini-frise + période étudiée, intitulé, description complète, **tous les mots-clés** avec leur référentiel en infobulle, terrains / personnes / organisations, diffusion, sollicitations). Aucun élément cliquable pour modifier.
- **Ce qu'on voit** : uniquement les thèmes **validés et non privés** (même règle que la vue laboratoire). Les brouillons et thèmes privés ne sont pas affichés ; une mention discrète en donne le nombre. Un profil sans thème visible affiche un état vide.
- **Copier dans mon profil** (bouton par thème) ouvre un dialogue : intitulé retouchable, **mots-clés repris** (tous par défaut, chacun retirable, « Tout reprendre »), cases à cocher *Terrains, personnes et organisations* (cochée) et *Périodes étudiées* (cochée), *Description* (décochée : elle est rédigée à la première personne par l'autre chercheur·e). Encart : ne sont **pas repris** la période de travail, les publications, la diffusion, les sollicitations et les déclinaisons par public, propres à l'autre personne.
- **« Copier et modifier »** enregistre aussitôt la copie **en brouillon** dans son profil et ouvre l'éditeur, avec un bandeau de provenance (« Copié le … depuis le thème « … » de … »). Dans la liste, la ligne porte « Copié de … » ; dans le profil du collègue, le thème porte « Copié le … » et le bouton devient « Copier à nouveau ». Le thème d'origine n'est jamais modifié.

### 2.8 Accueil d'un nouveau profil — thèmes proposés par IA ✅

Un profil sans thème n'arrive plus sur une page vide : « **Bonjour Jean, nous avons préparé votre profil.** » Les publications ont été analysées pour proposer des thèmes, avec leur période, leurs mots-clés et les liens entre eux. Le texte dit que ces suggestions sont générées par IA et qu'il reste à en décider.

- **Thèmes proposés (N)** : une ligne par thème (intitulé, pastille *Suggéré*, période, nombre de publications liées et de mots-clés) avec trois actions : **Accepter**, **Modifier**, **Écarter**.
- **Accepter** ajoute le thème au profil, validé, avec les liens proposés vers les thèmes déjà acceptés. Accepter valide le contenu, pas la diffusion : le thème reste *limité à l'établissement* tant que la personne n'a pas choisi de le rendre public. Un thème proposé sans description arrive en brouillon.
- **Affiner par une consigne** : un champ « Vous souhaitez affiner les thèmes proposés ? » (ex. *Regrouper les thèmes proches*) et *Appliquer la consigne*. Le panneau passe à « Consigne appliquée », le thème obtenu porte la pastille *Regroupé* et rappelle les deux thèmes qu'il réunit.
- **Tout accepter** et **Partir de zéro** (qui mène à l'état vide classique : proposer des thèmes d'après ses publications, ou en ajouter un).
- Les thèmes déjà acceptés s'affichent en liste sous le panneau, qui reste tant qu'il y a des propositions à traiter.

**Formulaire pré-rempli.** *Modifier* ouvre l'éditeur (2.2) sur la proposition :
- un bandeau « Formulaire pré-rempli depuis vos publications » donne le nombre de champs à vérifier, avec *Tout accepter* et *Partir de zéro* (vide le formulaire) ;
- chaque champ rempli porte la pastille **Suggéré** : intitulé, description, période de travail, et, sur la ligne des sections repliées, publications, mots-clés, période étudiée, lieux / personnes / organisations ;
- **Accepter** retire la pastille du champ ; corriger un champ vaut décision, sans clic supplémentaire ;
- **Régénérer** propose une autre formulation de l'intitulé ou de la description ;
- valider le thème vaut acceptation de l'ensemble. Le thème n'entre au profil qu'à l'enregistrement.

Dans la maquette : menu ⋯ › *Simuler un nouveau profil* pour revoir cet accueil, *Réinitialiser la démo* pour retrouver les cinq thèmes.

### 2.9 Piloter le profil depuis l'assistant de recherche ✅

L'assistant de recherche (bouton en bas à droite) peut agir sur la page. Sur son propre profil, le chat s'ouvre à droite de l'écran, sans le masquer, avec la mention « Agit sur la page « Profil recherche » ». Les demandes faites dans le chat se répercutent aussitôt à l'écran.

- **Accueil** : *Simuler un nouveau profil* ouvre le chat, où l'assistant présente les thèmes qu'il a préparés, en même temps qu'ils s'affichent sur la page. Le bouton **Affiner avec l'assistant** de l'accueil (2.8) l'ouvre aussi.
- **Ce qu'on peut lui demander** : proposer d'autres thèmes d'après les publications non rattachées ; accepter (« accepte tout ») ou écarter des thèmes proposés ; regrouper (« regroupe le 1er et le 3e ») ; renommer ; dater le travail (« le thème sur les retraités s'est terminé en 2015 ») ; rédiger ou raccourcir une description ; proposer des mots-clés alignés sur RAMEAU, MeSH, Wikidata ou les domaines HAL, ou ajouter ceux qu'on cite ; changer la diffusion ; ouvrir un thème, afficher le graphe ou les expertises ; annuler sa dernière modification. Un thème se désigne par son rang, par son sujet, ou par « ce thème » quand sa fiche est ouverte.
- **Ce qui se voit à l'écran** : les thèmes modifiés sont mis en évidence un instant ; un bandeau « L'assistant a modifié votre profil » propose **Annuler** ; une fiche ouverte se met à jour.
- **Garde-fous** : l'assistant ne supprime jamais un thème du profil (il ouvre sa fiche, où se trouve le bouton *Supprimer*) ; il demande l'accord dans le chat, par **Appliquer / Ne pas appliquer**, avant de rendre un thème public et avant d'ajouter les mots-clés qu'il propose ; une demande que la page refuse (fin avant le début, par exemple) est expliquée dans le chat.
- **Transparence** : chaque réponse montre ce que la page a transmis de l'écran et les actions appelées, avec leurs paramètres et leur résultat.

Principe : l'assistant ne modifie rien lui-même. Il demande une action, et la page l'exécute avec les mêmes fonctions que ses boutons. L'écran reste donc utilisable sans le chat.

Non repris des maquettes du graphiste à ce stade : le sommaire latéral de l'éditeur (« 2/7 champs requis »), la carte modifiée par l'agent (demande, aperçu, appliquer ou ignorer), la section « Mes domaines de recherche », la recherche de mots-clés dans plusieurs référentiels à la fois, la diffusion et les types de collaboration réglés pour tout le profil.

---

## 3. Modèle de données

```ts
interface ResearchTheme {
  id: string
  label: string
  description: string
  yearFrom: number | null        // période de travail : début
  yearTo: number | null          // période de travail : fin, null = toujours en cours
  studiedPeriods: { label: string; yearFrom?: number; yearTo?: number }[]   // périodes étudiées, années négatives = av. J.-C.
  publicationIds?: string[]      // publications à l'appui (identifiants du corpus)
  keywords: { label: string; vocabulary: 'rameau' | 'mesh' | 'wikidata' | 'hal' | 'libre'; detail?: string; uri?: string }[]
  places: { label: string; geonamesId?: number; detail?: string }[]       // GeoNames
  persons: { label: string; ppn?: string; dates?: string }[]              // IdRef
  organizations: { label: string; ppn?: string; detail?: string }[]       // IdRef
  variants: Partial<Record<'researchers' | 'industry' | 'media' | 'public', string>>  // déclinaisons générées
  variantsGeneratedAt?: string
  visibility: 'private' | 'institution' | 'public'
  acceptsPress: boolean
  acceptsEvents: boolean
  status: 'draft' | 'validated'
  lastValidated?: string
  copiedFrom?: { memberId: string; memberName: string; themeId: string; themeLabel: string; date: string }  // provenance d'une copie
}

interface ThemeRelation {
  id: string
  source: string
  target: string
  direction: 'forward' | 'backward' | 'bidirectional'
  label: string
}
```

```ts
// Thème préparé par l'IA, en attente de décision
interface ThemeSuggestion {
  theme: ResearchTheme
  mergedFrom?: string[]          // intitulés des thèmes regroupés par une consigne
}
// ResearchProfile.suggestions : absent = jamais présentées (un profil vide les reçoit) ; vide = toutes traitées ou refusées
```

Le profil (`themes`, `relations`, `suggestions`, positions libres du graphe) est persisté en localStorage sous `research-profile-v2-default` : uniquement le profil connecté, les autres perspectives étant en lecture seule. Ce profil est pré-rempli avec cinq thèmes de géographie sociale (2009 → aujourd'hui) et quatre relations.

---

## 4. Ce que la maquette simule

- Les référentiels (RAMEAU/IdRef, MeSH, Wikidata, domaines HAL, GeoNames, IdRef personnes et organisations) sont une petite base locale filtrée côté client ; les identifiants sont ceux des référentiels réels quand ils sont connus, des valeurs de démonstration sinon.
- Le corpus de publications est local (28 publications fictives, `mockPublications.ts`) ; en production, ce serait la liste des publications de la perspective connectée telle que SoVisu+ l'affiche. Le regroupement en thèmes est déterministe (chaque publication porte un sujet caché) ; en production, un modèle de langage regrouperait les publications, proposerait intitulés, descriptions et mots-clés, et repérerait les périodes étudiées dans les titres et résumés. Les « Suggérés d'après vos publications HAL » du sélecteur de mots-clés restent des propositions fixes.
- Le référentiel de périodes nommées est une liste locale de ~40 entrées datées ; en production, PeriodO (perio.do) ou les autorités chronologiques RAMEAU.
- La déclinaison par public est produite par des gabarits à partir de l'intitulé, de la description, des mots-clés, des lieux et de la période ; en production, un modèle de langage ferait ce travail.
- Les thèmes proposés à l'accueil sont ceux du profil de démonstration ; en production, ils viendraient d'une analyse des publications de la personne. La **consigne** est simulée : quel que soit le texte saisi, deux thèmes proches sont regroupés (une ligne le dit à l'écran). **Régénérer** alterne entre la proposition d'origine et une formulation tirée des mots-clés, des lieux et des publications.
- L'assistant de la page (2.9) ne fait appel à aucun modèle de langage : un interpréteur reconnaît une quinzaine de formulations et les traduit en actions sur la page. Ce qui n'est pas compris reçoit l'aide de la page. En production, un agent (crisalid-agents) recevrait le message et l'état de l'écran, et choisirait les mêmes actions ; la page les exécuterait de la même façon.
- La vue laboratoire lit un jeu de membres fictifs ; en production, elle lirait les profils des membres de la structure dans le graphe de connaissance.
- La validation d'un thème ne déclenche aucun envoi : en production, elle alimenterait le graphe de connaissance CRISalid, et la diffusion « public » exposerait le thème sur les portails d'expertise.

---

## 5. Questions ouvertes

- ✅ Les caractéristiques structurées de la v1 (lieux, personnes, organisations) sont conservées, en option normale de l'éditeur (décision du 15 octobre 2026).
- ✅ La déclinaison par public est générée automatiquement depuis la description, sans saisie supplémentaire.
- ✅ La vue laboratoire est reprise, repensée autour des thèmes datés (frise des sujets, curseur d'année, annuaire des expertises publiques).
- ❓ Génération depuis les publications : ergonomie v1 (sélection dans la liste des publications via la colonne « Expertises », puis génération dans la rubrique) ou v2 (atelier en deux étapes dans la rubrique, publications déjà rattachées signalées, rattachement aux thèmes existants) ? Choix à faire entre les deux propositions.
- ❓ La diffusion « limité à l'établissement » doit-elle être le défaut d'un nouveau thème (choix actuel) ou « privé » ?
- ❓ La déclinaison par public doit-elle être validée séparément du thème, ou la validation du thème vaut-elle pour ses déclinaisons (choix actuel) ?
- ❓ Accepter une suggestion doit-il la rendre publique, comme dans les maquettes du graphiste, ou la laisser limitée à l'établissement (choix actuel, pour que l'IA ne décide pas de la diffusion) ?
- ❓ Diffusion et types de collaboration : par thème (choix actuel) ou pour tout le profil, avec quatre types (académique, partenariat public-privé, presse, médiation), comme dans les maquettes du graphiste ? Et quels niveaux : privé / établissement / public, ou accès restreint / accès interne / public ?
- ❓ Le graphe doit-il aussi être proposé par l'IA puis validé (« Carte générée à partir de vos publications »), et modifiable par une consigne à l'agent ?
- ❓ Que peut faire l'assistant sans accord explicite ? Choix actuel : il agit directement sur les thèmes proposés et sur le contenu des thèmes (annulable), demande l'accord pour la diffusion publique et pour ses propres mots-clés, ne supprime jamais.
- ✅ Carte des terrains du laboratoire livrée en première version (clic sur un lieu → membres concernés).
- 🟡 Pistes pour la carte : choroplèthe par département quand les terrains sont des zones, carte équivalente dans le profil chercheur (ses propres terrains), filtre inverse (clic sur un terrain → filtrer la frise des sujets).
