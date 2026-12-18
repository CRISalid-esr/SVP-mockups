# Expertises (v1) — notes de maquette

### ✅ Expertises (`src/app/[lang]/expertise/`)
**Réorganisation septembre 2026 — Liste = surface unique, Carte = vue avancée :**
- Onglet **Thèmes de recherche** : toggle **Liste (défaut) / Relations (avancé)**. La vue Liste (`FlatView`) est l'unique point d'entrée du parcours (scope publications, prompt IA, thèmes, caractéristiques) ; la vue Relations (`MindMapView`) sert uniquement à dessiner des liens entre thèmes existants — elle ne propose plus de génération.
- Onglet **Expertises** : les fiches par public (ex-"Fiches publics"), chip "générées depuis vos thèmes"
- **Stepper de parcours** sous les onglets : ① Définir mes thèmes → ② Générer mes expertises → ③ Publier (compteurs + coches, cliquable)
- Vue agrégée labo quand la perspective est une structure (voir Sélecteur de perspective)

**Architecture (Option A) :** le graphe reste la source de vérité. Vue liste et fiches expertises sont des projections des nœuds. Vocabulaire : "thème de recherche" (saisie) vs "expertise" (fiche par public) — ne plus dire "domaine".

**Parcours de génération :** `GenerationPanel.tsx` (composant partagé) — bloc publications + bloc prompt IA affichés ensemble, sans étape intermédiaire. Rendu dans `FlatView` : en `variant="empty"` (carte centrée) quand `entries.length === 0`, en `variant="inline"` (dans un `Accordion` replié "Ajuster le périmètre ou régénérer des thèmes") une fois des thèmes définis. Après génération : bannière verte de revue dans `FlatView` (prop `onThemesGenerated` remontée jusqu'à `page.tsx`) → encart "Étape suivante" → onglet Expertises → bouton **"Générer les fiches"** (actif, `mockCardsLlm.ts`, 1,6 s) : une fiche par public et par thème manquant, statut À valider, bascule sur le sous-onglet "À valider" + barre "Tout valider" + action "Valider cette fiche" dans le menu ⋮ des cartes.

**Vue Laboratoire (`components/Lab/`) :** lecture seule, données mock `labMock.ts` (18 membres, 3 équipes, 14 fiches). KPI (complétude 15/18…), treemap ECharts des thèmes agrégés (clic → dialog membres, filtre par équipe), annuaire des fiches (recherche + filtres par public, clic → dialog détail). Regroupement des thèmes par vocabulaire contrôlé (RAMEAU/Wikidata).

**Isolation par perspective :**
- Helpers partagés dans `expertise/storage.ts` : `getPerspective()`, `loadStoredGraph()`/`saveStoredGraph()`, `loadSelectedPublications()`, `loadHistory()`/`appendHistoryEntry()`, clés `CARDS_KEY`, `FAMILIES_KEY`
- Clés localStorage suffixées par `?perspective=` : `expertise-graph-v2-{p}`, `expertise-selected-publications-{p}`, `expertise-history-{p}` ; fiches et familles non suffixées (`expertise-cards-v1`, `expertise-families-v1`). En pratique, le graphe éditable est celui de `default` : les autres personnes s'affichent en lecture seule (`ConsultationView`)
- Un profil sans graphe enregistré voit l'empty state (fallback `EMPTY_GRAPH` ; `INITIAL_GRAPH` réservé à la perspective `default`)
- L'historique (`appendHistoryEntry`) est mutualisé : alimenté aussi bien par une génération IA depuis `FlatView` que par un Enregistrer manuel depuis `MindMapView`. `HistoryDialog` reste donc cohérent quelle que soit la vue d'origine.

**Flux de premier accès et mise à jour — unifiés dans `GenerationPanel.tsx` :**
- Bloc publications : badge du nombre sélectionné (lu via `loadSelectedPublications()`), bouton "Sélectionner des publications →" (navigue vers `/documents?perspective=…`), bouton "Générer mes thèmes de recherche" / "Recalculer à partir des publications" selon que des thèmes existent déjà
- Séparateur "ou" + bloc prompt IA (textarea + chips d'exemples de profils en `variant="empty"`) → "Générer le graphe"
- Les deux blocs sont toujours affichés ensemble (plus de bascule "ou → décrire manuellement")
- La colonne "Expertises" dans la liste des publications (icône `Psychology` toggleable, teal = incluse) persiste en localStorage par perspective

**Versionnement du graphe :**
- Max 10 snapshots dans `expertise-history-{perspective}` ; sauvegarde automatique à chaque Enregistrer / Générer
- Bouton `History` (icône) dans le Panel top-right → `HistoryDialog.tsx` : chronologie, chips nœuds/liens/version, bouton Restaurer

**Un seul type de nœud : `expertise` (teal)**

**Relations — modèle atelier-first :**
- Direction : `forward` (A→B) · `backward` (A←B) · `bidirectional` (A↔B)
- Label texte libre ; pointillés gris si absent

**Caractéristiques par nœud (saisie inline dans le panneau, chips supprimables) :**
- `temporal` — **Slider MUI** (0–2030, double poignée, stocke `yearFrom`/`yearTo`) OU **Autocomplete** de ~40 périodes nommées (Révolution française, Moyen Âge, etc.)
- `geographic` — Autocomplete GeoNames mock (~70 lieux) ; chips cliquables → dialog carte Google Maps + liens OpenStreetMap/GeoNames
- `persons` / `organizations` — Autocomplete IdRef mock (25 personnes, 20 organismes) ; chips avec PPN → lien `https://www.idref.fr/{ppn}`
- `concepts` — texte libre + vocabulaire contrôlé optionnel (RAMEAU, MeSH, Wikidata, JEL, AMS, MSC, LCSH, libre)

**Fichiers clés :**
- `types.ts` — `ExpertiseNodeData`, `HistoryEntry`, `TemporalRef`, `GeoRef`, `PersonRef`, `OrgRef`
- `storage.ts` — helpers localStorage partagés (perspective, graphe, publications sélectionnées, historique, clés fiches/familles)
- `ThemeGeneration/GenerationPanel.tsx` — composant partagé de génération (publications + prompt IA), `variant: 'empty' | 'inline'`, utilisé uniquement par `FlatView`
- `FlatView/FlatView.tsx` — point d'entrée unique du step 1 (défaut, y compris à vide), props `onGoToMindMap`/`onGoToExpertises`/`justGenerated`/`onThemesGenerated`
- `MindMap/MindMapView.tsx` — vue "Relations (avancé)" : édition des nœuds/liens du graphe existant uniquement (plus de génération), prop `onBackToList`
- `ImpactCards/ImpactCardsView.tsx` — onglet Expertises (génération + revue)
- `ImpactCards/mockCardsLlm.ts` — `generateCardsFromGraph(nodes, families, cards)`
- `Lab/LabView.tsx` · `Lab/labMock.ts` — vue laboratoire agrégée
- `MindMap/mockLlm.ts` — `generateGraphFromPrompt()` + `generateGraphFromPublications(count)`, appelés depuis `GenerationPanel.tsx`
- `MindMap/mockIdRef.ts` — `searchIdRefPersons()`, `searchIdRefOrganizations()`, `GEONAMES_MOCK`, `NAMED_PERIODS`
- `MindMap/HistoryDialog.tsx` — dialog chronologique des versions
- `MindMap/ExpertiseNode.tsx` · `MindMap/RelationEdge.tsx`

**Descriptif complet :** `public/prompts/expertises.md`
