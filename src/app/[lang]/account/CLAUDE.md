# Mon compte — notes de maquette

## Refonte du design (branche `refonte-design`)

Sur cette branche, ce qui suit remplace ce qui est décrit plus haut.

- **Mon compte (`account/`) :** titre, menu de rubriques à gauche (Identifiants, Affiliations, Notifications, Autorisations), cartes à droite. IdRef, HAL et ORCID : ajouter, modifier, supprimer avec confirmation ; « Lier mon compte » réservé à soi (simulé). `usePersonIdentifiers` conserve les modifications en localStorage `person-identifiers-v1-{slug}`, partagées avec `PersonIdentityCard`. Le crayon du Tableau de bord ouvre `/account?perspective=…` : identifiants et affiliations de la personne, modifiables. Les anciens `myProfile/` restent dans le dépôt, inutilisés sur cette branche.
