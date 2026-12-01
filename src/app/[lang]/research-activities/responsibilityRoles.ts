import structuresData from '@/mocks/data/structures.json'

/**
 * Référentiel de fonctions pour les responsabilités (maquette).
 *
 * Modélisation reprise de la discussion CERIF-Core n° 40 (EuroCRIS) : une
 * responsabilité relie une personne à une structure, avec une fonction
 * (libellé + code, la `Position` de CERIF) et sa propre période. Elle est
 * distincte de l'appartenance à la structure (dix ans membre du laboratoire,
 * deux ans à sa direction) et de l'emploi (une présidente d'université reste
 * professeure, parfois d'un autre établissement).
 *
 * Les codes sont ceux de la maquette : la liste de référence reste à choisir
 * (question 4 de l'issue, publication en SKOS).
 */
export interface ResponsibilityRole {
  code: string
  label: string
  family: string
  /** Nature proposée quand la fonction est choisie. */
  category: string
  /** Échelle proposée. */
  scope?: string
  /** Mode de désignation proposé. */
  appointment?: string
}

export const RESPONSIBILITY_CATEGORIES = [
  'Direction ou gouvernance',
  'Mission ou fonction de référent',
  'Conseil, commission ou groupe de travail',
  'Instance d’évaluation (CNU, CoNRS, HCERES…)',
  'Jury (thèse, HDR, recrutement)',
  'Expertise de projets',
  'Comité de programme ou organisation d’événement',
  'Société savante ou réseau',
]

export const APPOINTMENTS = ['Élection', 'Nomination', 'Volontariat']

const DIRECTION = 'Direction d’une structure'
const GOVERNANCE = 'Gouvernance de l’établissement'
const MISSION = 'Mission ou référent'
const GROUP = 'Conseil, commission ou groupe'
const JURY = 'Jury et évaluation'

export const RESPONSIBILITY_ROLES: ResponsibilityRole[] = [
  { code: 'DIR-UNIT', label: 'Directeur·rice d’unité de recherche', family: DIRECTION, category: RESPONSIBILITY_CATEGORIES[0], scope: 'Laboratoire', appointment: 'Nomination' },
  { code: 'DIR-ADJ-UNIT', label: 'Directeur·rice adjoint·e d’unité de recherche', family: DIRECTION, category: RESPONSIBILITY_CATEGORIES[0], scope: 'Laboratoire', appointment: 'Nomination' },
  { code: 'RESP-EQUIPE', label: 'Responsable d’équipe', family: DIRECTION, category: RESPONSIBILITY_CATEGORIES[0], scope: 'Laboratoire' },
  { code: 'DIR-COMP', label: 'Directeur·rice de composante (UFR, école, institut)', family: DIRECTION, category: RESPONSIBILITY_CATEGORIES[0], scope: 'Établissement', appointment: 'Élection' },
  { code: 'DIR-ED', label: 'Directeur·rice d’école doctorale', family: DIRECTION, category: RESPONSIBILITY_CATEGORIES[0], scope: 'Établissement', appointment: 'Nomination' },
  { code: 'RESP-PLATEFORME', label: 'Responsable de plateforme ou de service', family: DIRECTION, category: RESPONSIBILITY_CATEGORIES[0], scope: 'Laboratoire' },

  { code: 'PRES', label: 'Président·e d’université', family: GOVERNANCE, category: RESPONSIBILITY_CATEGORIES[0], scope: 'Établissement', appointment: 'Élection' },
  { code: 'VP', label: 'Vice-président·e', family: GOVERNANCE, category: RESPONSIBILITY_CATEGORIES[0], scope: 'Établissement', appointment: 'Élection' },
  { code: 'CHARGE-MISSION', label: 'Chargé·e de mission', family: GOVERNANCE, category: RESPONSIBILITY_CATEGORIES[1], scope: 'Établissement', appointment: 'Nomination' },

  { code: 'REF-SO', label: 'Référent·e science ouverte', family: MISSION, category: RESPONSIBILITY_CATEGORIES[1], appointment: 'Nomination' },
  { code: 'REF-INTEGRITE', label: 'Référent·e intégrité scientifique', family: MISSION, category: RESPONSIBILITY_CATEGORIES[1], appointment: 'Nomination' },
  { code: 'REF-DONNEES', label: 'Référent·e données de la recherche', family: MISSION, category: RESPONSIBILITY_CATEGORIES[1], appointment: 'Nomination' },
  { code: 'REF-EGALITE', label: 'Référent·e égalité', family: MISSION, category: RESPONSIBILITY_CATEGORIES[1], appointment: 'Nomination' },
  { code: 'CORRESP-VALO', label: 'Correspondant·e valorisation', family: MISSION, category: RESPONSIBILITY_CATEGORIES[1], appointment: 'Nomination' },

  { code: 'MEMBRE-ELU', label: 'Membre élu·e d’un conseil', family: GROUP, category: RESPONSIBILITY_CATEGORIES[2], appointment: 'Élection' },
  { code: 'MEMBRE-NOMME', label: 'Membre nommé·e d’un conseil', family: GROUP, category: RESPONSIBILITY_CATEGORIES[2], appointment: 'Nomination' },
  { code: 'PRES-INSTANCE', label: 'Président·e d’un conseil ou d’une commission', family: GROUP, category: RESPONSIBILITY_CATEGORIES[2] },
  { code: 'MEMBRE-GT', label: 'Membre d’un groupe de travail', family: GROUP, category: RESPONSIBILITY_CATEGORIES[2], appointment: 'Volontariat' },
  { code: 'ANIM-GT', label: 'Animateur·rice d’un groupe ou d’un réseau', family: GROUP, category: RESPONSIBILITY_CATEGORIES[2] },
  { code: 'MEMBRE-COMITE', label: 'Membre d’un comité (sélection, suivi)', family: GROUP, category: RESPONSIBILITY_CATEGORIES[2], appointment: 'Nomination' },

  { code: 'RAPPORTEUR', label: 'Rapporteur·rice', family: JURY, category: RESPONSIBILITY_CATEGORIES[4] },
  { code: 'EXAMINATEUR', label: 'Examinateur·rice', family: JURY, category: RESPONSIBILITY_CATEGORIES[4] },
  { code: 'PRES-JURY', label: 'Président·e de jury', family: JURY, category: RESPONSIBILITY_CATEGORIES[4] },
  { code: 'EXPERT', label: 'Expert·e évaluateur·rice', family: JURY, category: RESPONSIBILITY_CATEGORIES[5] },
]

export const roleByLabel = (label: string) => RESPONSIBILITY_ROLES.find((role) => role.label === label)

export interface StructureOption {
  uid: string
  label: string
  /** Niveau, pour regrouper la liste. */
  level: string
  scope: string
}

type RawStructure = { uid: string; acronym?: string | null; generic_type?: string; short_labels?: { value: string }[] }

const LEVELS: Record<string, { level: string; scope: string }> = {
  institution: { level: 'Établissements', scope: 'Établissement' },
  team: { level: 'Équipes', scope: 'Laboratoire' },
}

/** Structures de la base : la responsabilité y est rattachée, comme dans le graphe. */
export const STRUCTURE_OPTIONS: StructureOption[] = (structuresData as RawStructure[]).map((structure) => {
  const name = structure.short_labels?.[0]?.value ?? structure.acronym ?? structure.uid
  const isLab = structure.uid.startsWith('lab-')
  const { level, scope } = LEVELS[structure.generic_type ?? '']
    ?? (isLab ? { level: 'Unités de recherche', scope: 'Laboratoire' } : { level: 'Autres structures', scope: 'Établissement' })
  return { uid: structure.uid, label: name, level, scope }
})

export const structureByLabel = (label: string) => STRUCTURE_OPTIONS.find((structure) => structure.label === label)

/** Intitulé proposé : « Référent·e science ouverte, LS2N ». */
export const composeTitle = (role?: string, body?: string) => [role, body].filter(Boolean).join(', ')
