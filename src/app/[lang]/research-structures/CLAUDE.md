# Structures — notes de maquette

## Refonte du design (branche `refonte-design`)

Sur cette branche, ce qui suit remplace ce qui est décrit plus haut.

- **Structures (`research-structures/`) :** liste au style des listes (`listTableProps`, `ListFilterBar` Type / Tutelles / recherche, clic sur la ligne), bascule Liste / Arborescence en bout de barre (`data-tour=structures-tabs`) ; en arborescence, une recherche garde les parents des structures trouvées. Fiche : en-tête comme la fiche publication (flèche, fil de rattachement, ligne type · mission · tutelles), quatre indicateurs `KpiCardGrid` du tableau de bord, onglets `TabFilter` ; membres en table filtrable (statut, recherche), équipes et structures rattachées en `StructureTable` ; le graphique des publications passe dans l’onglet Publications avec les liens vers les publications et le tableau de bord de la structure. Tests : `research-structures/page.test.tsx`.

L’onglet « Responsabilités » de la fiche d’une structure est décrit dans `research-activities/CLAUDE.md`.
