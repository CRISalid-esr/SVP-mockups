# Fiche publication — notes de maquette

### ✅ Onglet Auteurs (`documents/[uid]/components/Authors/Authors.tsx`)
Interface complète d'identification des auteurs et affiliations dans HAL :
- Bannière d'état : "Retrouvez les auteurs et les affiliations HAL manquants"
- Barre de progression alignés/total
- Bouton "Aligner toutes les meilleures correspondances" (auto-confirme les candidats ≥ 85%)
- Layout 2 colonnes : info auteur (gauche) + affiliations (droite)
- Statut auteur : "Auteur identifié" (vert) ou "Auteur non identifié" (orange)
- Panneau candidats HAL avec avatars colorés, score de correspondance, bouton Confirmer
- Affiliations alignées (chip ROR) ou manquantes (texte importé + candidats structures)
- "Ajouter une affiliation HAL" en accordéon
- **Rôles multivalués** : `AuthorState.roles: string[]` — sélecteur `<Select multiple>` avec rendu en chips ; rôle par défaut "Contributeur" si aucun rôle en source (bordure orange + avertissement)
- **Statut "Auteur identifié"** : basé sur `orcid || idref || idhal` (pas Scopus). Le panneau de recherche IdHAL s'affiche quand `!idhal`, en style neutre si déjà identifié via ORCID/IdRef, en orange sinon.
- **Rangs — sauvegarde** : si le toggle "Rangs définis" est désactivé à la sauvegarde, les rangs sont supprimés (`rank: undefined` sur toutes les contributions). Le toggle s'initialise sur `contributions.some(c => c.rank != null)`.
- Bannière "Modifications non enregistrées" discrète (liseré gauche, texte gris, boutons texte)
- Barre du bas : Ajouter un auteur | Annuler | Enregistrer

**Vocabulaire à maintenir (simplifié pour les utilisateurs non-experts) :**
- ❌ "AureHAL", "alignement", "IdHAL obligatoire"
- ✅ "HAL", "Auteur identifié", "Auteur non identifié", "Retrouvez les auteurs manquants"

---

### ✅ Dépôt dans HAL (`src/app/[lang]/documents/[uid]/components/HalDeposit/HalDeposit.tsx`)

Onglet "Déposer dans HAL" dans la fiche document, visible uniquement si la publication n'est pas encore dans HAL.

**Flux en 3 étapes :** formulaire → récapitulatif → upload animé → état de dépôt

**Formulaire :** type de document, domaines HAL, langue, date, licence, champs contextuels (revue / congrès / institution / thèse), fichier PDF principal obligatoire + fichiers complémentaires optionnels. Titre, résumé et auteurs sont injectés en lecture seule depuis les autres onglets.

**Validation :** type + domaines + fichier PDF obligatoires ; champs supplémentaires selon le type (revue pour ART, congrès pour COMM/POSTER/PRESCONF, etc.).

**États de dépôt (persistés en localStorage par UID de document — clé `hal-deposit-status-{uid}`) :**

| État | Déclencheur | Couleur | Ce qu'on affiche |
|---|---|---|---|
| `moderation` | Upload avec fichier PDF | Amber | Identifiant HAL temporaire cliquable, date de soumission, délai estimé |
| `accepted` | Upload sans fichier (notice) ou simulation | Vert | Lien `hal.science/hal-XXXXXXX` |
| `rejected` | Simulation | Rouge | Motif du rejet + bouton "Déposer à nouveau" |
| `changes_requested` | Simulation | Orange | Commentaire du modérateur + bouton "Modifier et déposer à nouveau" |

"Déposer à nouveau" / "Modifier et déposer à nouveau" efface le statut localStorage et remet le formulaire vierge.

**Zone démo :** chaque écran de statut affiche une ligne de boutons discrets (ligne pointillée) pour basculer entre les 4 états sans re-soumettre + bouton "Réinitialiser".

**Badge dans la liste des documents (`HalStatusCellBadge`) :** quand `step === 'moderation'`, la colonne HAL affiche un chip amber `color="warning"` + icône `HourglassEmpty` ("En cours de modération") à la place du rouge "Hors HAL". `HalStatusCell` lit le localStorage au montage via `useEffect`.

**Descriptif complet :** `public/prompts/hal-deposit.md`

---

### ✅ Compléter dans HAL (`src/app/[lang]/documents/[uid]/components/HalUpdate/`)

Onglet `hal_update`, à la place de « Déposer dans HAL » quand la publication a une notice HAL. L'utilisateur coche ce que HAL n'a pas, et seuls ces éléments sont envoyés (simulé).

**Décisions (nov. 2026) :** ajouts uniquement, les différences (« À vérifier ») sont visibles sans être envoyables · un·e documentaliste peut agir pour le propriétaire · fichiers hors parcours (renvoi vers HAL).

**Parcours :** comparaison → vérification → envoi → « Envoyé, en attente de mise à jour » → comparaison actualisée. Non propriétaire : demande de partage de propriété (en attente / acceptée / refusée). Dépôt modifié entre-temps : rien n'est envoyé, nouvelle comparaison. « Ne plus proposer » est mémorisé. Zone « Simuler » pour changer de situation.

**Données :** `halUpdateMock.ts` (propositions écrites à la main, `doc-1` propriétaire et `doc-6` non propriétaire) · état en localStorage `hal-update-state-{uid}` · `documents.json` : sources Scopus/OpenAlex et mots-clés ajoutés sur ces deux documents, date HAL de `doc-1` différente pour la démo. « Enregistrer » dans l'onglet Auteurs précise que HAL n'a pas été modifié et mène à cet onglet. Pas de « ? » : pas encore de page d'aide. Tests : `HalUpdate.test.tsx`.

**Questions au CCSD et descriptif complet :** `public/prompts/hal-update.md`

---

### ✅ Onglet Domaines (`src/app/[lang]/documents/[uid]/components/Domains/`)

Classification OpenAlex sur 4 niveaux (OpenAlex en lecture seule ; propositions à valider ou écarter ; saisie au niveau du sujet) et domaines HAL (moissonnés en lecture seule ; attribués, repris au dépôt pour une publication hors HAL). Zone « Simuler » : droits, document figé, panne de génération.

**Données :** `domainsMock.ts` (échantillon réel de la classification, traductions et scores de maquette, un scénario par document de `doc-1` à `doc-6`) · état en localStorage `document-domains-v1-{uid}` · `halDomains.ts` partagé avec `HalDeposit.tsx`, pré-rempli via `getDepositDomains()`. `documents.json` : notice OpenAlex ajoutée à `doc-1`, résumé retiré de `doc-4` (cas du titre seul). Vocabulaire à l'écran : pas de « taxi », dire « Proposé » et « Générer ». Pas de « ? » : pas encore de page d'aide. Tests : `Domains.test.tsx`.

**Descriptif et questions ouvertes :** `public/prompts/domaines.md`

---

## Refonte du design (branche `refonte-design`)

Sur cette branche, ce qui suit remplace ce qui est décrit plus haut.

- **Fiche publication :** flèche + titre + statuts (`DocumentMeta`), carte Auteurs et Sources à partir de `xl` (`DocumentSummaryCard`). Onglets : Informations bibliographiques, Auteurs, **Thématiques** (`Themes/` = mots-clés + classification OpenAlex + domaines HAL ; les anciens `?tab=keywords` et `?tab=domains` y mènent), Sources, HAL. Le premier onglet récapitule la notice sans les auteurs (titre, type, date, **Paru dans** = revue + ISSN + éditeur, résumé replié s’il est long, identifiants, sources) et se termine par deux raccourcis « Modifier les auteurs » / « Modifier les thématiques ». Sections en cartes `DocumentSection`. Onglet Auteurs : carte d’en-tête (compteurs, « N à compléter » + « Les afficher », interrupteur « Ordre des auteurs défini », Ajouter un auteur), puis une ligne par auteur (rang, initiales, nom, identifiants, fonctions, affiliations, pastille Identifié / Non identifié) dont le détail s’ouvre au clic (Identité + HAL, Fonctions, Affiliations) ; monter, descendre, insérer, retirer dans le menu ⋯ ; barre d’enregistrement collante seulement s’il y a des modifications ; couleurs du thème. Tests : `Authors.test.tsx`. Déposer dans HAL : « Étape 1 sur 2 » en trois cartes (Repris de la notice avec liens Modifier, Description, Fichiers), revue pré-remplie depuis « Paru dans », barre collante qui compte et liste les champs obligatoires manquants (avant, le bouton ne faisait rien), « Étape 2 sur 2 » en récapitulatif libellé / valeur, statuts sur un modèle unique (`STATUS_VIEWS`). Tests : `HalDeposit.test.tsx`. Domaines : couleurs du thème. Mots-clés en maquette (`NEXT_PUBLIC_USE_MOCK`) : `VocabularyKeywordPicker` (choix de vocabulaires JEL, AAT, ACM CCS, ELSST, Pactols, EuroSciVoc, recherche dans ceux cochés ou dans tous, mot-clé libre) sur `mockVocabularies.ts` ; ajouts et retraits en localStorage `document-keywords-v1-{uid}` ; hors maquette, l’ancien parcours (`/api/vocabs`) reste. Tableaux de comparaison partagés `CompareTable` (+ pastille `CompareStatus` Concordant / Diffère) : onglet Sources = liste des notices sources (actions dans un menu ⋯, simulées) + comparaison champ par champ, différences en tête ; Compléter dans HAL = tableaux « À ajouter » (cases à cocher) et « À vérifier » (Dans HAL / Dans SoVisu+).
