# Composants transverses — notes de maquette

### ✅ Assistant de Recherche CRISalid (widget de chat)

Widget flottant global (bouton en bas à droite, panneau dépliable) simulant le **CRISalid Graph Agent** (https://github.com/CRISalid-esr/crisalid-agents). Monté dans `MainLayout.tsx`, visible sur toutes les pages authentifiées.

**Composant :** `@mui/x-chat` (`ChatBox`, v9 alpha) — ⚠️ peer dep officielle = MUI v7.3+, mais fonctionne avec le MUI v6 du projet (il n'importe que `IconButton`, `Button`, `Tooltip`, `styled`, `useThemeProps`). Installé avec `--legacy-peer-deps` (le CI utilise déjà `npm ci --legacy-peer-deps`). Ne pas monter la version de `@mui/material` pour autant.

⚠️ **Compat thème v6** : le paquet appelle `theme.alpha()` (méthode ajoutée au thème en MUI v7) dans le rendu des bulles d'outils et des erreurs → crash « 500 » (ErrorBoundary). Corrigé par `withChatThemeCompat` dans `ChatWidget.tsx` : un `ThemeProvider` local étend le thème ambiant avec `alpha()`. Test de régression : `ChatWidget.test.tsx` (déroule le scénario LPPL complet).

**Fichiers :**
- `src/app/[lang]/components/ChatWidget/ChatWidget.tsx` — Fab + panneau (Paper 400×640), entête (logo `crisalid.png`, titre "Assistant de Recherche CRISalid", reset, fermer), `ChatBox` avec `localeText` FR, bandeau "Maquette — réponses simulées"
- `src/app/[lang]/components/ChatWidget/mockAgent.ts` — `createCrisalidMockAdapter()` : adapter `sendMessage` retournant un `ReadableStream<ChatMessageChunk>` (chunks `start` → `tool-input-*`/`tool-output-available` → `text-delta` mot à mot → `finish`)

**Comportement mock :** 4 scénarios scriptés déclenchés par mots-clés (capacités de l'agent, domaines du LPPL, copublications CRCI2NA–Belgique, experts batteries) + fallback qui rappelle les questions de démo. Chaque scénario simule 1-2 appels d'outils sur le graphe (`search_structures`, `get_research_themes`, `find_copublications`, `search_experts`) rendus en accordéons natifs par ChatBox. Suggestions cliquables (`suggestionsAutoSubmit`) dans l'empty state. Conversation persistée en `sessionStorage` (`crisalid-chat-messages`, 40 derniers messages).

---

### ✅ Sélecteur de perspective (`src/app/[lang]/components/Perspective/`)

Remplace le champ « Chercher » (`SearchInput`, supprimé). **Une seule commande pilote la perspective** (`?perspective=`) ; les bascules Chercheur / Laboratoire et le champ « collègue » des pages ont été retirés. **Deux options cohabitent pour comparaison**, via la commande de maquette « A · Barre / B · Titre » en bas de la barre latérale (`PerspectiveVariantSwitch`, localStorage `svp-perspective-variant`, à retirer une fois le choix fait) :
- **A — barre latérale :** `PerspectiveSwitcher` (bouton en tête de Sidebar) + `PerspectiveBanner` (bandeau quand on n'est pas chez soi).
- **B — titre :** `PerspectiveTitle`, rendu par `DocumentHeader` : le nom du titre ouvre le menu, lien « Revenir à mon espace » dessous. Pas de commande sur les pages sans `DocumentHeader` (Droits, annuaires).

Moteur commun `PerspectivePicker` : couvre tous les chercheurs de la base et toutes les structures, regroupées par niveau (Établissements / Unités de recherche / Autres structures / Équipes, `structureLevelOf()`). Pas de « Mes structures » : sans saisie, il présente mon espace, les récents puis toute la base. Navigation `usePerspectiveNavigation` (récents en localStorage `svp-recent-perspectives`, page non compatible → tableau de bord, fiche document → liste).

**Exemples de structures :** établissement `nantes-universite`, unité `labo-x` (jeu complet du tableau de bord, Jean Dupont en est membre), équipe `labo-x-equipe-2` (`dashboardTeam` : vraies publications de l'Équipe 2). Les autres structures affichent un sous-ensemble stable ; l'établissement affiche le même jeu que Labo X, faute de données propres.

**`usePerspectiveScope()` décide ce qu'affichent les pages** : `own` (édition), `person` (lecture seule), `structure` (vue agrégée). `demoIndex(slug, n)` attribue des données de démo stables à une perspective.
- **Tableau de bord :** `DashboardDataProvider` reçoit `demoKey` (personne ou structure autre que soi/sa structure → sous-ensemble stable du jeu IREENA) et `isOwn` (libellés à la 1re personne).
- **Profil recherche (v1) :** `structure` → `LabView` ; `person` → `ConsultationView` (lecture seule, membre fictif de `labMock.ts`).
- **Profil de recherche 2 :** bouton « Consulter le profil d'un·e collègue » dans l'en-tête, qui ouvre le même moteur ; `structure` → `LabView` (`labName`, `includeOwn` selon l'appartenance, `initialTeam` au niveau équipe) ; `person` → `MemberProfileView` (`memberForPerson()`, copie de thème conservée : retour à son espace puis éditeur).

⚠️ Hors de son propre espace, rien n'est modifiable sur ces pages. L'empty state d'onboarding n'est donc plus accessible via `?perspective=` : il s'obtient en supprimant ses thèmes. La question de l'édition selon les rôles (écran Gestion des droits) reste ouverte. Tests : `Perspective.test.tsx`.

---

### ✅ Aide contextuelle et visite guidée

**Liens d'aide (`components/HelpLink/`) :** `HelpLink` affiche un « ? » qui ouvre la page du centre d'aide ([sovisuplus-aide](https://github.com/guillaumegodet/sovisuplus-aide)) dans un nouvel onglet, en `/en/` si l'interface est en anglais. `HELP_PAGES` associe chaque sujet à une page ; `NEXT_PUBLIC_HELP_BASE_URL` remplace l'adresse de base. `DocumentHeader` prend `helpTopic`, `TabFilter` prend `action`. **Pas de « ? » pour une rubrique sans page d'aide** (Profil recherche, Profil de recherche 2, Activités, Droits, Chercheurs, onglet Domaines) : à ajouter quand la page existera.

**Visite guidée (`components/Onboarding/`) :** `OnboardingTour`, monté dans `MainLayout`, se lance à la première visite (localStorage `svp-onboarding-v1`, à incrémenter pour la reproposer après une refonte). 11 étapes définies dans `tourSteps.ts`, qui changent de page (`path`) et mettent en avant l'élément portant `data-tour="<target>"` ; une zone absente laisse la carte centrée, sans bloquer. Elle présente son propre espace (quitte `?perspective=`) et le seul Profil de recherche 2. Passer ou Échap ferme et mémorise ; l'icône à côté d'**Aide** dans la barre latérale relance. Sur mobile : une seule carte d'accueil. Composant maison sur `Modal` MUI, sans dépendance. Tests : `Onboarding.test.tsx`.

**Assistant branché sur une page (`ChatWidget/pageAgent.ts`, décembre 2026) :** une page peut confier son écran à l'assistant. Elle s'enregistre dans le store zustand `usePageAgent` (`register()` renvoie la fonction de débranchement) avec : `getContext()` (résumé de l'écran, montré dans le chat comme appel `read_page` en tête de chaque réponse), `plan(message)` (étapes `tool` / `text` ; null = demande hors page, renvoyée aux scénarios généraux), `tools` (actions exécutées par la page), `suggestions`, `helperText`, `help`. Dans la cible, `plan` est l'agent LangGraph et `tools` les outils « côté client » ; dans la maquette, `plan` est un interpréteur à règles. Une étape `confirm: true` passe par `tool-approval-request` de `@mui/x-chat` : boutons **Appliquer / Ne pas appliquer** dans le fil, le stream attend la réponse (`addToolApprovalResponse` de l'adaptateur). `announce(text)` fait parler l'assistant à l'initiative de la page (ouvre le chat ; livré par `adapter.subscribe` → `message-added`). Quand une page est branchée, le panneau s'ancre à droite (`CHAT_DOCK_WIDTH` = 400 px, `MainLayout` décale le contenu) au lieu de flotter ; sur mobile, il reste flottant. Les demandes d'accord restées ouvertes au rechargement sont fermées (`closeInterruptedApprovals`).
