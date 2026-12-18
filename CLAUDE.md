# CLAUDE.md — SVP-mockups

## Contexte du projet

Maquette interactive du projet **SoVisu+** déployée sur GitHub Pages pour permettre aux utilisateurs du consortium CRISalid de tester les nouvelles fonctionnalités avant qu'elles soient développées en production.

**Dépôt cible :** https://github.com/CRISalid-esr/SVP-mockups  
**Site déployé :** https://crisalid-esr.github.io/SVP-mockups/  

---

## Deux dépôts à ne pas confondre

| Dossier local | Remote GitHub | Site déployé | Usage |
|---|---|---|---|
| `maquettes/SoVisuPlus/` | `CRISalid-esr/SVP-mockups` | `crisalid-esr.github.io/SVP-mockups/` | **Travail en cours** |
| `maquettes/SVP/` | `guillaumegodet/SVP` | `guillaumegodet.github.io/SVP/` | Ancien mockup Figma/Vite — ne pas toucher |

---

## Comment pousser

La branche locale s'appelle `master` mais le remote attend `main` :

```bash
git push origin HEAD:main
```

---

## Règle critique : publicPath()

`next/image` avec `unoptimized: true` **n'applique pas `basePath` automatiquement**. Toute image référencée par une chaîne de caractères (dans `next/image`, MUI `Avatar`, `<img>`, ou dans des objets de config) doit passer par :

```ts
import { publicPath } from '@/utils/publicPath'
// src/app/utils/publicPath.ts → `${process.env.NEXT_PUBLIC_BASE_PATH ?? ''}${path}`

publicPath('/icons/hal.png')  // → '/SVP-mockups/icons/hal.png' en prod
```

---

## Données mock

**Fichiers :** `src/mocks/data/` (documents.json, persons.json, structures.json, concepts.json)  
**Service :** `src/mocks/mockService.ts`  
**Activation :** `NEXT_PUBLIC_USE_MOCK=true` dans le workflow CI

Les stores Zustand (`documentSlice`, `personSlice`, `researchStructureSlice`, `userSlice`) vérifient `process.env.NEXT_PUBLIC_USE_MOCK` et appellent `mockService` au lieu des API routes.

**doc-1 a 4 auteurs** (pour démo de l'onglet Auteurs) :
- Jean Dupont (rang 1) — IdHAL confirmé + ORCID + affiliation LS2N + **2 rôles** (`author`, `editor`)
- Sophie Martin (rang 2) — **ORCID** (→ "Auteur identifié") mais sans IdHAL, 3 candidats HAL, 1 affiliation non trouvée avec candidats structures
- Pierre Bernard (rang 3) — aucun identifiant (→ "Auteur non identifié"), sans candidats, sans affiliation, rôle par défaut
- Anne Leclerc (rang 4) — IdHAL confirmé + affiliation EHESS

---

## Notes par rubrique (chargées à la demande)

Le détail de chaque rubrique est dans le `CLAUDE.md` de son dossier, sous `src/app/[lang]/`. Il n’est chargé que lorsqu’on travaille dans ce dossier : le lire avant de modifier ou de décrire une rubrique.

- `documents/` : onglets Auteurs (vocabulaire à respecter), Déposer dans HAL, Compléter dans HAL, Domaines et Thématiques, fiche publication
- `expertise/` : Expertises (v1, retirée du menu)
- `expertise-v2/` : Profil recherche (thèmes, atelier, graphe, expertises, vue labo, profil d’un·e collègue)
- `dashboard/` : tableau de bord, palette des graphiques
- `components/` : assistant de recherche (chat), sélecteur de perspective, aide et visite guidée
- `rights/`, `research-structures/`, `research-activities/` (activités et responsabilités), `account/`, `appearance/`, `cv/`

---

## Refonte du design (branche `refonte-design`)

Test d'une interface plus claire, inspirée de malt.fr, en gardant le teal. Sur cette branche, ce qui suit remplace ce qui est décrit plus haut.

- **Structure :** `layouts/shell.ts` (dimensions), menu blanc `Sidebar.tsx` (Tableau de bord, Publications, Activités de recherche, Profil recherche, Structures), barre du haut `appbar/Appbar.tsx` (aide, visite, langue, thème, compte). Profil recherche v1, Chercheurs et Droits sont retirés du menu, leurs fichiers restent.
- **Thème :** police Inter, surfaces à bordure fine, jetons `navHover` / `navActive`, composants dans `theme/overrides/`. Mode clair par défaut ; le mode sombre doit seulement rester fonctionnel.
- **Listes :** `components/ListTable/` (`listTableProps`, `ListFilterBar`) est partagé par les publications et les thèmes : filtres déroulants groupés, recherche, clic sur la ligne. Seules les publications ont une colonne Action. `src/mocks/queryMockDocuments.ts` applique filtres et tri en mode maquette.
- **Publication :** `git push origin refonte-design` publie sur `crisalid-esr.github.io/SVP-mockups/refonte/`. Le workflow `deploy.yml` sert aux deux branches, avec `keep_files` ; `main` doit porter la même version, sinon sa prochaine publication efface `/refonte/`.

---

## Fonctionnalités à développer (restant)

### 🔲 Activités de recherche
Page déjà existante : `src/app/[lang]/research-activities/`.
Composants partiellement implémentés dans `research-activities/components/ActivityCard.tsx`.
Référence : `C:\Users\godet-g\Documents\GitHub\maquettes\SVP\src\` — chercher les composants liés aux activités.

---

## Points de vigilance

- **ESLint :** `no-explicit-any` et `no-unused-vars` sont en `warn` (pas `error`) pour permettre le build. Ne pas les repasser en `error`.
- **Icônes `@untitled-ui/icons-react` :** Utiliser le cast `UntitledIcon` pour les props `size`/`color` (voir `ActivityCard.tsx`). Préférer les icônes MUI (`@mui/icons-material`) pour éviter ce problème.
- **Apostrophes dans JSX :** Toujours utiliser `{`texte avec l'apostrophe`}` ou `&apos;` — jamais de `'` direct dans le texte JSX.
- **Routes statiques :** Tout nouveau segment dynamique (`[param]`) doit avoir un `generateStaticParams()` dans son `layout.tsx` (pas dans un client component).
- **Alias `@/` :** Pointe vers `src/app/` (défini dans `tsconfig.json` ET `webpack` dans `next.config.ts`).
- **`configs/`** est à la racine du projet (pas dans `src/`), accessible via l'alias `@/configs/*`.
- **Build CI (`.github/workflows/deploy.yml`) :** supprime `src/app/api`, `src/app/user`, `src/app/[lang]/[...rest]` avant le build (incompatibles avec static export)
