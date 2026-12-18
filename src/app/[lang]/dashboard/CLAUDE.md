# Tableau de bord — notes de maquette

### ✅ Tableau de bord — Portage des dataviz Nantilux (`src/app/[lang]/dashboard/`)

Enrichissement du tableau de bord avec les dataviz de **Nantilux** (`C:\Users\godet-g\Documents\GitHub\nantilux`, Streamlit + Plotly, ~56 graphes / 9 onglets). Onglets Nantilux *Liste de publications* et *Correspondance auteurs* **hors périmètre**.

**Décisions :** tout en **ECharts** (pas de Plotly) · données de démo = **export Nantilux anonymisé** (sans noms d'auteurs ; réseau pseudonymisé) · onglets Équipes/Axes/Doctorants/Réseau/Par chercheur réservés aux perspectives **structure**.

⚠️ **Jeu de démo = IREENA** (`src/mocks/data/dashboard-publications.json`, 330 publis), basculé depuis LS2N en phase 3 car IREENA a un `effectifs.csv` (équipes UTR1-3 + doctorants). Tous les onglets affichent donc IREENA.

**Perspective :** la vue suit le sélecteur global (structure → Laboratoire, personne → Chercheur). Données dans `DashboardViewContext.tsx` (`DashboardDataProvider` + hook `useDashboardData`) :
- **Chercheur** : publications filtrées sur l'auteur interne le plus prolifique pour soi, un autre auteur stable pour une personne consultée ; titre = nom de la perspective ; onglets limités à *Vue d'ensemble, Collaborations internationales, Impact, Chapitres & monographies* ; Sankey/Sunburst (basés équipe) masqués dans International.
- **Laboratoire** : toutes les publications pour sa structure, un sous-ensemble stable pour une autre ; tous les onglets ; titre = nom de la structure. Le jeu reste IREENA dans tous les cas.
Tous les onglets lisent `publications`/`authors` via `useDashboardData()` (plus d'appel direct à `dashboardMockService` dans les tabs).

**Architecture à onglets** (`DashboardTabs.tsx` via `TabFilter`). Onglets des phases 2-3 présents en placeholder « À venir » + badge de phase.

**Roadmap :**
- **Phase 1 — ✅ livrée** : socle à onglets + onglet *Vue d'ensemble* = 3 viz existantes (carte d'identité, publications/an, WordStream) déplacées dans `tabs/OverviewTab.tsx` + 6 viz Nantilux (KPI cards, évolution annuelle, langues, types, accès ouvert, APC). Charts dans `components/charts/`. Données via `src/mocks/dashboardMockService.ts` + `dashboard-publications.json` (4041 publis LS2N 2020-2026). KPI doctorants = « — » (pas d'`effectifs.csv`).
- **Phase 2 — ✅ livrée** : *Collaborations internationales* (`tabs/InternationalTab.tsx` — intl/national, % intl, carte choroplèthe monde via `public/vendor/world.json`, top 20 pays, UE/hors-UE, heatmap pays×années, top organismes partenaires, **Sankey + Sunburst équipe→pays→organisme**, **carte de flux** labo→villes partenaires) + *Impact & citations* (`tabs/ImpactTab.tsx` — KPI FWCI, quartiles Scimago, Top 1%/10% par année, distribution FWCI). Agrégats : `charts/internationalAggregates.ts`, `charts/impactAggregates.ts`. Export v2 ajoute `partnerInstitutions`, `sjrQuartile`, `countryNames.json`.
- **Phase 3 — ✅ livrée (sauf Axes)** : *Ouvrages* (`BooksTab`), *Équipes* (`TeamsTab` — répartition/évolution/types par équipe + **radar disciplinaire** via `subfields`), *Par chercheur* (`ResearchersTab`), *Doctorants* (`PhdTab`), *Réseau de co-signatures* (`NetworkTab` — graphe force ECharts, auteurs **pseudonymisés**). Agrégats : `charts/structureAggregates.ts`, `charts/networkAggregates.ts`, `charts/booksAggregates.ts`. Équipe/doctorant dérivés par appariement `authors_lab`↔`effectifs.csv` (export v3 `export_ireena_v3.py`). **Axes reste placeholder** : `chosen_axe` est vide (« Autre / Non classé ») pour IREENA comme pour LS2N.

**Descriptif fonctionnel et technique (écran par écran, charts utilisés, modèle de données) :** `public/prompts/dashboard.md`

---

## Refonte du design (branche `refonte-design`)

Sur cette branche, ce qui suit remplace ce qui est décrit plus haut.

- **Tableau de bord :** une seule période pour toute la page (`DashboardPeriod.tsx` : filtre « Années » au bout des onglets, partagé par tous). Onglets courts : Vue d'ensemble, Collaborations, Impact, Équipes, Chercheurs, Doctorants, Ouvrages (quatre pour une personne). « Axes » (sans données) et « APC » (repris dans la Vue d'ensemble) sont retirés. Cartes `DashboardSectionCard` (titre `h6`), quatre indicateurs au plus (`KpiCard`, sans couleur ni icône), actions d'un graphique dans un menu ⋯ (`EChart`). Le reste est replié dans « Analyses détaillées » (`DashboardDetails`, graphiques montés à l'ouverture). Le réseau de co-signatures est passé dans Collaborations. Tests : `DashboardTabs.test.tsx`.
- **Palette des graphiques :** `dashboard/components/charts/chartPalette.ts` est la seule source des couleurs. Elle contient 7 couleurs de séries ouvertes par le sarcelle (`SERIES`, `PRIMARY_SERIES` pour une série seule ; au-delà, on regroupe en « Autres »), une échelle de rang (`ORDINAL`, quartiles), une échelle d’intensité (`SEQUENTIAL`, cartes et heatmaps) et des neutres (inconnu, fond de carte, axes). Elle a été validée avec le script du skill dataviz, en clair et en sombre. `useChartTheme` (via `EChart`, ou `ThemedChart` sans menu) applique ces couleurs et les remplace en mode sombre. Les couleurs Open Access (`OA_COLORS`) restent celles de la production. Ne plus écrire de couleur en dur dans un graphique. Tests : `chartPalette.test.ts`.
