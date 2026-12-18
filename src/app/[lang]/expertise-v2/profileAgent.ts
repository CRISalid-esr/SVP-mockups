import type { AgentOutput, AgentStep, PageAgent } from '@/app/[lang]/components/ChatWidget/pageAgent'
import {
  CURRENT_YEAR, Keyword, MERGE_SEPARATOR, ResearchProfile, ResearchTheme, ThemeSuggestion, VISIBILITY_CONFIG, VOCAB_CONFIG,
  Visibility, Vocabulary, acceptSuggestions, blankTheme, defaultSuggestions, formatPeriod, mergeSuggestions, mergeThemes,
  pendingSuggestions,
} from './types'
import {
  PUBLICATIONS, buildProposals, coverageMap, periodFromPublications, publicationById, studiedPeriodsFromPublications,
} from './mockPublications'
import { searchVocab } from './mockVocab'
import { regenerateField } from './mockFieldLlm'

// ─── Assistant du Profil recherche ───────────────────────────────────────────
// Ce que l'assistant de recherche peut faire sur la page, en deux parties :
//
// 1. Les actions (PROFILE_TOOLS) : fonctions pures sur le profil, les mêmes
//    gestes que les boutons de la page. Elles valident leurs paramètres et
//    renvoient le nouveau profil, un résultat lisible et les thèmes touchés.
//    Dans la cible, ce sont les outils « côté client » déclarés à l'agent.
// 2. L'interpréteur (planProfileRequest) : il tient lieu de modèle de langage.
//    Il reconnaît quelques formulations et les traduit en appels d'actions.
//    Dans la cible, c'est l'agent (LangGraph) qui choisit les actions, à partir
//    du message et du contexte de l'écran.

/** Ce que la page affiche, transmis avec chaque message. */
export interface ProfileScreen {
  view: 'welcome' | 'list' | 'graph' | 'expertises' | 'editor' | 'workshop'
  /** Thème ou suggestion ouvert dans l'éditeur. */
  openThemeId?: string
}

/** Où la page doit amener l'écran après une action. */
export type ProfileFocus = { view: 'list' | 'graph' | 'expertises' } | { edit: string }

export interface ProfileToolResult {
  profile: ResearchProfile
  /** Résultat rendu à l'assistant, affiché dans le chat. */
  output: Record<string, unknown>
  /** Thèmes ou suggestions touchés, mis en évidence à l'écran. */
  changed: string[]
  focus?: ProfileFocus
}

type ProfileTool = (profile: ResearchProfile, input: Record<string, unknown>) => ProfileToolResult

interface Item {
  theme: ResearchTheme
  kind: 'suggestion' | 'theme'
}

// ─── Lecture du profil ───────────────────────────────────────────────────────

function withSuggestions(profile: ResearchProfile): ResearchProfile {
  return { ...profile, suggestions: pendingSuggestions(profile) }
}

/** Ordre de l'écran : thèmes proposés d'abord, puis thèmes du profil (validés, puis brouillons). */
function items(profile: ResearchProfile): Item[] {
  const rank = (t: ResearchTheme) => (t.status === 'draft' ? 1 : 0)
  const themes = [...profile.themes].sort((a, b) => rank(a) - rank(b)
    || (a.yearTo == null ? 0 : 1) - (b.yearTo == null ? 0 : 1)
    || (b.yearFrom ?? 0) - (a.yearFrom ?? 0))
  return [
    ...pendingSuggestions(profile).map((s) => ({ theme: s.theme, kind: 'suggestion' as const })),
    ...themes.map((theme) => ({ theme, kind: 'theme' as const })),
  ]
}

function findItem(profile: ResearchProfile, id: string): Item | undefined {
  return items(profile).find((item) => item.theme.id === id)
}

function requireItem(profile: ResearchProfile, id: unknown): Item {
  const item = typeof id === 'string' ? findItem(profile, id) : undefined
  if (!item) throw new Error(`Aucun thème ni suggestion « ${String(id)} » dans le profil.`)
  return item
}

function describe(theme: ResearchTheme) {
  const publications = theme.publicationIds?.length ?? 0
  return {
    id: theme.id,
    intitulé: theme.label,
    période: formatPeriod(theme),
    ...(publications ? { publications } : {}),
  }
}

/** Remplace un thème ou une suggestion par sa nouvelle version. */
function replaceItem(profile: ResearchProfile, item: Item, next: ResearchTheme): ResearchProfile {
  const current = withSuggestions(profile)
  if (item.kind === 'suggestion') {
    return {
      ...current,
      suggestions: (current.suggestions ?? []).map((s) => (s.theme.id === item.theme.id ? { ...s, theme: next } : s)),
    }
  }
  return { ...current, themes: profile.themes.map((t) => (t.id === item.theme.id ? next : t)) }
}

// ─── Mots-clés alignés sur les référentiels ──────────────────────────────────

const ALIGNED_VOCABULARIES: Vocabulary[] = ['rameau', 'mesh', 'wikidata', 'hal']

export function normalize(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’']/g, ' ').toLowerCase()
}

/** Cherche le terme dans les référentiels ; à défaut, mot-clé libre. */
export function alignKeyword(label: string): Keyword {
  const wanted = normalize(label.trim())
  for (const vocabulary of ALIGNED_VOCABULARIES) {
    const exact = searchVocab(label, vocabulary).find((k) => normalize(k.label) === wanted)
    if (exact) return exact
  }
  return { label: label.trim(), vocabulary: 'libre' }
}

/** Mots-clés des référentiels proches de l'intitulé et de la description, absents du thème. */
export function keywordCandidates(theme: ResearchTheme, max = 4): Keyword[] {
  const present = new Set(theme.keywords.map((k) => normalize(k.label)))
  const words = tokens(`${theme.label} ${theme.description}`)
  const found: Keyword[] = []
  for (const word of words) {
    for (const vocabulary of ALIGNED_VOCABULARIES) {
      for (const k of searchVocab(word.slice(0, 6), vocabulary)) {
        const key = normalize(k.label)
        if (!present.has(key) && !found.some((f) => normalize(f.label) === key)) found.push(k)
      }
    }
  }
  return found.slice(0, max)
}

function keywordLine(k: Keyword): string {
  const vocab = VOCAB_CONFIG[k.vocabulary]?.label ?? k.vocabulary
  return `**${k.label}** (${vocab}${k.detail ? ` · ${k.detail}` : ''})`
}

// ─── Actions ─────────────────────────────────────────────────────────────────

function asIds(value: unknown): string[] {
  return Array.isArray(value) ? value.map(String) : []
}

function asYear(value: unknown, field: string): number | null {
  if (value === null) return null
  const year = Number(value)
  if (!Number.isInteger(year) || year < 1900 || year > CURRENT_YEAR) {
    throw new Error(`${field} invalide : ${String(value)} (année entre 1900 et ${CURRENT_YEAR} attendue).`)
  }
  return year
}

/** Nouveaux thèmes d'après les publications qui ne sont rattachées à aucun thème ni à aucune suggestion. */
function proposalsFromUncoveredPublications(profile: ResearchProfile): ThemeSuggestion[] {
  const covered = coverageMap([...profile.themes, ...pendingSuggestions(profile).map((s) => s.theme)])
  const uncovered = PUBLICATIONS.filter((p) => !covered[p.id]).map((p) => p.id)
  return buildProposals(uncovered, profile.themes)
    .filter((p) => !p.existingThemeId)
    .map((p) => {
      const pubs = p.publicationIds.map(publicationById).filter((x): x is NonNullable<typeof x> => Boolean(x))
      const period = periodFromPublications(pubs)
      return {
        theme: {
          ...blankTheme(),
          id: `s-${p.cluster}`,
          label: p.label,
          description: p.description,
          keywords: p.keywords,
          yearFrom: period.yearFrom ?? CURRENT_YEAR,
          yearTo: period.yearTo,
          studiedPeriods: studiedPeriodsFromPublications(pubs),
          publicationIds: p.publicationIds,
        },
      }
    })
}

export const PROFILE_TOOLS: Record<string, ProfileTool> = {
  /** Propose des thèmes d'après les publications : ceux du profil de démonstration, puis les publications non couvertes. */
  propose_themes(profile) {
    const current = withSuggestions(profile)
    const pending = current.suggestions ?? []
    const taken = new Set([...profile.themes, ...pending.map((s) => s.theme)].flatMap((t) => t.id.split(MERGE_SEPARATOR)))
    const fromDemo = profile.themes.length === 0 ? defaultSuggestions().filter((s) => !taken.has(s.theme.id)) : []
    const fresh = [...fromDemo, ...proposalsFromUncoveredPublications({ ...current, suggestions: [...pending, ...fromDemo] })]
      .filter((s) => !taken.has(s.theme.id))
    return {
      profile: { ...current, suggestions: [...pending, ...fresh] },
      output: {
        nouveaux_thèmes: fresh.map((s) => describe(s.theme)),
        déjà_proposés: pending.length,
      },
      changed: fresh.map((s) => s.theme.id),
      focus: { view: 'list' },
    }
  },

  accept_themes(profile, input) {
    const current = withSuggestions(profile)
    const pendingIds = (current.suggestions ?? []).map((s) => s.theme.id)
    const ids = input.all === true ? pendingIds : asIds(input.ids).filter((id) => pendingIds.includes(id))
    if (ids.length === 0) throw new Error('Aucune suggestion à accepter.')
    const next = acceptSuggestions(current, ids)
    return {
      profile: next,
      output: {
        ajoutés_au_profil: next.themes.filter((t) => ids.includes(t.id)).map((t) => t.label),
        diffusion: VISIBILITY_CONFIG.institution.label,
      },
      changed: ids,
      focus: { view: 'list' },
    }
  },

  dismiss_themes(profile, input) {
    const current = withSuggestions(profile)
    const ids = asIds(input.ids)
    const dismissed = (current.suggestions ?? []).filter((s) => ids.includes(s.theme.id))
    if (dismissed.length === 0) throw new Error('Seules les suggestions peuvent être écartées.')
    return {
      profile: { ...current, suggestions: (current.suggestions ?? []).filter((s) => !ids.includes(s.theme.id)) },
      output: { écartés: dismissed.map((s) => s.theme.label) },
      changed: [],
    }
  },

  /** Regroupe deux thèmes : deux suggestions restent une suggestion, sinon le regroupement entre au profil en brouillon. */
  merge_themes(profile, input) {
    const [firstId, secondId] = asIds(input.ids)
    const first = requireItem(profile, firstId)
    const second = requireItem(profile, secondId)
    if (first.theme.id === second.theme.id) throw new Error('Il faut deux thèmes différents pour un regroupement.')
    const label = typeof input.label === 'string' ? input.label : undefined
    const current = withSuggestions(profile)
    if (first.kind === 'suggestion' && second.kind === 'suggestion') {
      const suggestions = mergeSuggestions(current.suggestions ?? [], first.theme.id, second.theme.id, label)
      const merged = suggestions.find((s) => s.mergedFrom && s.theme.id.startsWith(first.theme.id))
      return {
        profile: { ...current, suggestions },
        output: { regroupement: merged ? describe(merged.theme) : null, à_partir_de: [first.theme.label, second.theme.label] },
        changed: merged ? [merged.theme.id] : [],
        focus: { view: 'list' },
      }
    }
    const merged: ResearchTheme = { ...mergeThemes(first.theme, second.theme, label), status: 'draft', lastValidated: undefined }
    const gone = [first.theme.id, second.theme.id]
    const relations = current.relations
      .map((r) => ({ ...r, source: gone.includes(r.source) ? merged.id : r.source, target: gone.includes(r.target) ? merged.id : r.target }))
      .filter((r, i, all) => r.source !== r.target
        && all.findIndex((o) => o.source === r.source && o.target === r.target) === i)
    const positions = Object.fromEntries(Object.entries(current.positions ?? {}).filter(([id]) => !gone.includes(id)))
    return {
      profile: {
        ...current,
        themes: [...current.themes.filter((t) => !gone.includes(t.id)), merged],
        suggestions: (current.suggestions ?? []).filter((s) => !gone.includes(s.theme.id)),
        relations,
        positions,
      },
      output: {
        regroupement: describe(merged),
        à_partir_de: [first.theme.label, second.theme.label],
        statut: 'Brouillon, à relire puis valider',
      },
      changed: [merged.id],
      focus: { view: 'list' },
    }
  },

  update_theme(profile, input) {
    const item = requireItem(profile, input.id)
    const changes = (input.changes ?? {}) as Record<string, unknown>
    const next: ResearchTheme = { ...item.theme }
    const done: Record<string, unknown> = {}
    if (typeof changes.label === 'string') {
      if (!changes.label.trim()) throw new Error('L’intitulé ne peut pas être vide.')
      next.label = changes.label.trim()
      done.intitulé = next.label
    }
    if (typeof changes.description === 'string') {
      next.description = changes.description
      done.description = next.description
    }
    if ('yearFrom' in changes) next.yearFrom = asYear(changes.yearFrom, 'Année de début')
    if ('yearTo' in changes) next.yearTo = asYear(changes.yearTo, 'Année de fin')
    if ('yearFrom' in changes || 'yearTo' in changes) {
      if (next.yearFrom != null && next.yearTo != null && next.yearTo < next.yearFrom) {
        throw new Error(`La fin (${next.yearTo}) précède le début (${next.yearFrom}).`)
      }
      done.période = formatPeriod(next)
    }
    if (typeof changes.visibility === 'string') {
      if (!(changes.visibility in VISIBILITY_CONFIG)) throw new Error(`Diffusion inconnue : ${changes.visibility}.`)
      if (item.kind === 'suggestion') throw new Error('Acceptez d’abord la suggestion : sa diffusion se règle ensuite.')
      next.visibility = changes.visibility as Visibility
      if (next.visibility !== 'public') {
        next.acceptsPress = false
        next.acceptsEvents = false
      }
      done.diffusion = VISIBILITY_CONFIG[next.visibility].label
    }
    if (Object.keys(done).length === 0) throw new Error('Aucune modification reconnue.')
    return {
      profile: replaceItem(profile, item, next),
      output: { thème: next.label, modifié: done },
      changed: [next.id],
    }
  },

  add_keywords(profile, input) {
    const item = requireItem(profile, input.id)
    const wanted = (Array.isArray(input.keywords) ? input.keywords : []) as Keyword[]
    const fresh = wanted.filter((k) => k?.label && !item.theme.keywords.some((e) => normalize(e.label) === normalize(k.label)))
    if (fresh.length === 0) throw new Error('Ces mots-clés sont déjà sur le thème.')
    return {
      profile: replaceItem(profile, item, { ...item.theme, keywords: [...item.theme.keywords, ...fresh] }),
      output: { thème: item.theme.label, ajoutés: fresh.map((k) => `${k.label} (${VOCAB_CONFIG[k.vocabulary]?.label ?? k.vocabulary})`) },
      changed: [item.theme.id],
    }
  },

  remove_keywords(profile, input) {
    const item = requireItem(profile, input.id)
    const labels = asIds(input.labels).map(normalize)
    const kept = item.theme.keywords.filter((k) => !labels.includes(normalize(k.label)))
    if (kept.length === item.theme.keywords.length) throw new Error('Ce mot-clé n’est pas sur le thème.')
    return {
      profile: replaceItem(profile, item, { ...item.theme, keywords: kept }),
      output: { thème: item.theme.label, retirés: item.theme.keywords.filter((k) => !kept.includes(k)).map((k) => k.label) },
      changed: [item.theme.id],
    }
  },

  /** Nouveau thème en brouillon, ouvert dans l'éditeur. */
  add_theme(profile, input) {
    const label = typeof input.label === 'string' ? input.label.trim() : ''
    if (!label) throw new Error('Il faut un intitulé pour créer un thème.')
    const keywords = (Array.isArray(input.keywords) ? input.keywords : []) as Keyword[]
    const theme: ResearchTheme = { ...blankTheme(), label, keywords }
    return {
      profile: { ...withSuggestions(profile), themes: [...profile.themes, theme] },
      output: { créé: describe(theme), statut: 'Brouillon' },
      changed: [theme.id],
      focus: { edit: theme.id },
    }
  },

  open_theme(profile, input) {
    const item = requireItem(profile, input.id)
    return { profile, output: { ouvert: item.theme.label }, changed: [], focus: { edit: item.theme.id } }
  },

  show_view(profile, input) {
    const view = input.view === 'graph' || input.view === 'expertises' ? input.view : 'list'
    const labels = { list: 'Liste des thèmes', graph: 'Graphe des thèmes', expertises: 'Expertises' }
    return { profile, output: { affiché: labels[view] }, changed: [], focus: { view } }
  },
}

// ─── Contexte de l'écran ─────────────────────────────────────────────────────

const VIEW_LABELS: Record<ProfileScreen['view'], string> = {
  welcome: 'Accueil d’un nouveau profil (thèmes proposés)',
  list: 'Liste des thèmes',
  graph: 'Graphe des thèmes',
  expertises: 'Expertises',
  editor: 'Fiche d’un thème',
  workshop: 'Atelier « d’après mes publications »',
}

export function profileContext(profile: ResearchProfile, screen: ProfileScreen): Record<string, unknown> {
  const open = screen.openThemeId ? findItem(profile, screen.openThemeId) : undefined
  return {
    écran: VIEW_LABELS[screen.view],
    ...(open ? { thème_ouvert: open.theme.label } : {}),
    thèmes_proposés: pendingSuggestions(profile).map((s) => ({ id: s.theme.id, intitulé: s.theme.label })),
    thèmes_du_profil: profile.themes.map((t) => ({
      id: t.id,
      intitulé: t.label,
      période: formatPeriod(t),
      statut: t.status === 'validated' ? 'validé' : 'brouillon',
      diffusion: VISIBILITY_CONFIG[t.visibility].short,
    })),
  }
}

// ─── Interpréteur (tient lieu de modèle de langage) ──────────────────────────

const STOP_WORDS = new Set([
  'theme', 'themes', 'sujet', 'sujets', 'pour', 'avec', 'dans', 'mots', 'cles', 'ajoute', 'ajouter', 'propose',
  'proposer', 'suggere', 'suggerer', 'regroupe', 'regrouper', 'fusionne', 'fusionner', 'renomme', 'renommer', 'celui',
  'celle', 'sont', 'etre', 'plus', 'tous', 'toutes', 'tout', 'mais', 'leur', 'leurs', 'votre', 'notre', 'cette', 'deux',
  'premier', 'premiere', 'deuxieme', 'troisieme', 'quatrieme', 'cinquieme', 'dernier', 'second', 'seconde', 'faire',
  'fais', 'peux', 'peut', 'merci', 'plutot', 'raccourcis', 'raccourcir', 'reformule', 'reformuler', 'simplifie', 'rends',
  'mets', 'passe', 'change', 'modifie', 'corrige', 'date', 'dates', 'depuis', 'jusqu', 'entre', 'annee', 'annees',
  'commence', 'termine', 'travail', 'travaille', 'periode', 'description', 'intitule', 'public', 'publique', 'prive',
  'privee', 'accepte', 'accepter', 'ecarte', 'ecarter', 'garde', 'garder', 'retire', 'retirer', 'supprime', 'supprimer',
  'ouvre', 'ouvrir', 'montre', 'affiche', 'redige', 'rediger', 'appelle', 'nouveau', 'nouvel', 'nouvelle', 'autres',
  'encore', 'aussi', 'moins', 'trop', 'long', 'longue', 'courte', 'court', 'dernier', 'derniere', 'quels', 'quelles',
  'trouve', 'profil', 'proches', 'proche', 'cours', 'toujours', 'fini', 'arrete', 'avant', 'apres', 'ceux', 'celles',
  'enleve', 'oublie', 'valide', 'conserve', 'retiens', 'rassemble', 'reunis', 'combine', 'publications',
])

export function tokens(text: string): string[] {
  return [...new Set(normalize(text).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !STOP_WORDS.has(w)))]
}

const stem = (word: string) => word.slice(0, 5)

/** Proximité entre une demande et un thème : mots de l'intitulé (×2), des mots-clés et des lieux. */
function score(text: string, theme: ResearchTheme): number {
  const wanted = tokens(text).map(stem)
  if (wanted.length === 0) return 0
  const label = new Set(tokens(theme.label).map(stem))
  const other = new Set(tokens([...theme.keywords, ...theme.places].map((k) => k.label).join(' ')).map(stem))
  return wanted.reduce((sum, w) => sum + (label.has(w) ? 2 : other.has(w) ? 1 : 0), 0)
}

function best(text: string, pool: Item[], exclude: string[] = []): Item | undefined {
  let found: Item | undefined
  let top = 0
  for (const item of pool) {
    if (exclude.includes(item.theme.id)) continue
    const s = score(text, item.theme)
    if (s > top) { top = s; found = item }
  }
  return found
}

const ORDINALS: Array<[RegExp, number]> = [
  [/\b(premier|premiere|1er|1re)\b/g, 0],
  [/\b(deuxieme|2e|2eme|second|seconde)\b/g, 1],
  [/\b(troisieme|3e|3eme)\b/g, 2],
  [/\b(quatrieme|4e|4eme)\b/g, 3],
  [/\b(cinquieme|5e|5eme)\b/g, 4],
  [/\b(dernier|derniere)\b/g, -1],
]

/** Quotes « … », “…” ou "…" de la demande. */
function quoted(text: string): string[] {
  return [...text.matchAll(/[«“"]\s*([^»”"]+?)\s*[»”"]/g)].map((m) => m[1])
}

/**
 * Thèmes désignés par la demande, dans l'ordre où ils sont cités : par leur rang
 * à l'écran, par « ce thème » (celui qui est ouvert), ou par leurs mots.
 */
function resolveRefs(text: string, profile: ResearchProfile, screen: ProfileScreen): Item[] {
  const all = items(profile)
  const suggestions = all.filter((i) => i.kind === 'suggestion')
  const ranked = suggestions.length ? suggestions : all
  // Une citation qui n'est pas un intitulé (nouveau nom, mot-clé) ne désigne pas de thème.
  const cited = quoted(text).filter((q) => !all.some((i) => normalize(i.theme.label) === normalize(q)))
  const n = normalize(cited.reduce((rest, q) => rest.replace(q, ' '), text))
  const found: Array<{ at: number; item: Item }> = []
  const push = (at: number, item?: Item) => {
    if (item && !found.some((f) => f.item.theme.id === item.theme.id)) found.push({ at, item })
  }
  for (const [pattern, index] of ORDINALS) {
    for (const m of n.matchAll(pattern)) push(m.index ?? 0, index < 0 ? ranked[ranked.length - 1] : ranked[index])
  }
  if (/\b(ce theme|cette fiche|celui-ci|ce sujet|ce brouillon|cette suggestion)\b/.test(n) && screen.openThemeId) {
    push(n.search(/\b(ce theme|cette fiche|celui-ci|ce sujet|ce brouillon|cette suggestion)\b/), findItem(profile, screen.openThemeId))
  }
  for (const label of quoted(text)) {
    const exact = all.find((i) => normalize(i.theme.label) === normalize(label))
    if (exact) push(n.indexOf(normalize(label)), exact)
  }
  // Les segments ne relisent pas les intitulés cités en entier.
  let rest = n
  for (const { item } of found) rest = rest.replace(normalize(item.theme.label), ' ')
  // Une désignation par segment : « regroupe l'habitat inclusif et le vieillissement rural ».
  let offset = 0
  for (const segment of rest.split(/\s+et\s+|,|\s+avec\s+|\s+puis\s+/)) {
    const at = rest.indexOf(segment, offset)
    offset = at + segment.length
    push(at, best(segment, all, found.map((f) => f.item.theme.id)))
  }
  return found.sort((a, b) => a.at - b.at).map((f) => f.item)
}

function themeList(themes: ResearchTheme[]): string {
  return themes.map((t, i) => {
    const pubs = t.publicationIds?.length ?? 0
    return `${i + 1}. **${t.label}** — ${formatPeriod(t)}${pubs ? ` · ${pubs} publication${pubs > 1 ? 's' : ''}` : ''}`
  }).join('\n')
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1)

/** Première ou deux premières phrases, 220 caractères au plus. */
function shorten(text: string): string {
  const sentences = text.match(/[^.!?]+[.!?]+/g) ?? [text]
  let out = sentences[0].trim()
  if (sentences[1] && out.length + sentences[1].length < 220) out = `${out} ${sentences[1].trim()}`
  return out
}

interface Period { yearFrom?: number; yearTo?: number | null }

/** Période dite en français : « de 2012 à 2018 », « depuis 2015 », « terminé en 2019 », « toujours en cours ». */
export function parsePeriod(text: string): Period | null {
  const n = normalize(text)
  const range = n.match(/(?:\bde|\bentre)\s+(\d{4})\s+(?:a|et|jusqu en)\s+(\d{4})/) ?? n.match(/\b(\d{4})\s*(?:-|–|→|a)\s*(\d{4})\b/)
  if (range) return { yearFrom: Number(range[1]), yearTo: Number(range[2]) }
  const period: Period = {}
  const since = n.match(/\bdepuis\s+(\d{4})/)
  if (since) { period.yearFrom = Number(since[1]); period.yearTo = null }
  const start = n.match(/\b(?:commence|debute|demarre|debut|a partir de|des)\w*\s+(?:en\s+)?(\d{4})/)
  if (start) period.yearFrom = Number(start[1])
  const end = n.match(/\b(?:termine|fini|arrete|acheve|cesse|fin|jusqu en|jusqu a)\w*\s+(?:en\s+)?(\d{4})/)
  if (end) period.yearTo = Number(end[1])
  if (/\b(toujours en cours|encore en cours|en cours|toujours actif|pas termine|continue)\b/.test(n) && !end) period.yearTo = null
  return Object.keys(period).length ? period : null
}

/** Mots-clés cités : « … » ou ce qui suit « mot-clé » jusqu'à « à / au / pour / sur ». */
function citedKeywords(text: string): string[] {
  const inQuotes = quoted(text)
  if (inQuotes.length) return inQuotes
  const m = text.match(/mots?[- ]?cl[ée]s?\s*:?\s*(.+?)(?:\s+(?:à|au|aux|pour|sur|dans|du)\s+(?:th[èe]me|la fiche|ce|cette|celui).*)?$/i)
  if (!m) return []
  return m[1].split(/\s*,\s*|\s+et\s+/).map((s) => s.replace(/^(le|la|les|l’|l')\s*/i, '').trim()).filter(Boolean)
}

const ask = (text: string): AgentStep[] => [{ type: 'text', text }]

function lastOutput(outputs: AgentOutput[]): AgentOutput | undefined {
  return outputs[outputs.length - 1]
}

/** Texte de conclusion selon l'issue de la dernière action. */
function afterTool(ok: (output: Record<string, unknown>) => string, denied = 'D’accord, je ne change rien.'): AgentStep {
  return {
    type: 'text',
    text: (outputs) => {
      const last = lastOutput(outputs)
      if (!last) return 'Je n’ai rien pu faire.'
      if (last.denied) return denied
      if (last.error) return `Je n’ai pas pu le faire : ${last.error}`
      return ok((last.output ?? {}) as Record<string, unknown>)
    },
  }
}

export const PROFILE_HELP = [
  'Sur cette page, je peux agir directement sur votre profil :',
  '',
  '- **proposer des thèmes** d’après vos publications ;',
  '- **regrouper** deux thèmes (« regroupe le 1er et le 3e ») ;',
  '- **accepter** ou **écarter** des thèmes proposés ;',
  '- **renommer** un thème, **dater** le travail (« le thème sur le climat a commencé en 2019 ») ;',
  '- **proposer des mots-clés** alignés sur RAMEAU, MeSH, Wikidata ou les domaines HAL, ou ajouter ceux que vous citez ;',
  '- **raccourcir** ou **rédiger** une description, changer la **diffusion** d’un thème ;',
  '- **ouvrir** un thème, afficher le graphe ; **annuler** ma dernière modification.',
  '',
  'Chaque changement apparaît aussitôt à l’écran. Je ne supprime jamais un thème de votre profil, et je vous demande votre accord avant de rendre un thème public.',
].join('\n')

/** Accueil d'un nouveau profil, dit par l'assistant. */
export function profileGreeting(firstName: string, profile: ResearchProfile): string {
  const suggestions = pendingSuggestions(profile).map((s) => s.theme)
  return [
    `Bonjour ${firstName} ! J’ai lu vos ${PUBLICATIONS.length} publications et préparé **${suggestions.length} thèmes de recherche**. Ils s’affichent sur la page :`,
    '',
    themeList(suggestions),
    '',
    'Dites-moi ce qu’il faut changer, par exemple « regroupe le 1er et le 3e », « le 4e s’est terminé en 2015 », « propose des mots-clés pour le dernier » ou « accepte tout ».',
  ].join('\n')
}

export function planProfileRequest(message: string, profile: ResearchProfile, screen: ProfileScreen): AgentStep[] | null {
  const n = normalize(message)
  const refs = () => resolveRefs(message, profile, screen)
  const open = screen.openThemeId ? findItem(profile, screen.openThemeId) : undefined
  /** Le thème désigné, ou à défaut celui qui est ouvert. */
  const target = () => refs()[0] ?? open
  const suggestions = pendingSuggestions(profile)

  // Annuler
  if (/\b(annule|annuler|defais|reviens en arriere|retour en arriere)\b/.test(n)) {
    return [{ type: 'tool', name: 'undo_last_change', input: {} }, afterTool((o) => String(o.message ?? 'C’est annulé.'))]
  }

  // Aide
  if (/(que sais|que peux|qu est-ce que tu|comment ca marche|capacites|\baide\b)/.test(n)) return ask(PROFILE_HELP)

  // Résumé du profil
  if (/((resume|recapitule).*profil|ou en suis|ou j en suis|que vois-tu|que vois tu)/.test(n)) {
    const drafts = profile.themes.filter((t) => t.status === 'draft').length
    const publicCount = profile.themes.filter((t) => t.visibility === 'public' && t.status === 'validated').length
    return ask([
      `Votre profil compte **${profile.themes.length} thème${profile.themes.length > 1 ? 's' : ''}**`
        + `${drafts ? `, dont ${drafts} brouillon${drafts > 1 ? 's' : ''} à valider` : ''}`
        + ` ; ${publicCount} figure${publicCount > 1 ? 'nt' : ''} sur le portail.`,
      suggestions.length ? `\n${suggestions.length} thème${suggestions.length > 1 ? 's proposés attendent' : ' proposé attend'} votre décision :\n\n${themeList(suggestions.map((s) => s.theme))}` : '',
    ].join(''))
  }

  // Mots-clés
  if (/\bmots?[ -]?cles?\b/.test(n)) {
    const theme = target()
    if (!theme) return ask('Pour quel thème ? Citez-le, donnez son rang (« le 2e ») ou ouvrez sa fiche.')
    if (/\b(retire|enleve|supprime|ote)\b/.test(n)) {
      const labels = citedKeywords(message)
      if (!labels.length) return ask(`Quel mot-clé faut-il retirer de « ${theme.theme.label} » ? Mettez-le entre guillemets.`)
      return [
        { type: 'tool', name: 'remove_keywords', input: { id: theme.theme.id, labels } },
        afterTool((o) => `C’est retiré de « ${theme.theme.label} » : ${(o.retirés as string[]).join(', ')}.`),
      ]
    }
    const cited = /\b(ajoute|rajoute|mets|ajouter)\b/.test(n) ? citedKeywords(message) : []
    if (cited.length) {
      const keywords = cited.map(alignKeyword)
      return [
        { type: 'tool', name: 'add_keywords', input: { id: theme.theme.id, keywords } },
        afterTool(() => {
          const lines = keywords.map((k) => (k.vocabulary === 'libre'
            ? `- **${k.label}** : absent des référentiels, ajouté en mot-clé libre ;`
            : `- ${keywordLine(k)} ;`))
          return `C’est ajouté à « ${theme.theme.label} » :\n\n${lines.join('\n')}`
        }),
      ]
    }
    const candidates = keywordCandidates(theme.theme)
    if (!candidates.length) {
      return ask(`Je ne trouve pas d’autre mot-clé des référentiels pour « ${theme.theme.label} ». Citez ceux que vous voulez, entre guillemets.`)
    }
    return [
      {
        type: 'text',
        text: `Pour « ${theme.theme.label} », je propose ces mots-clés alignés sur les référentiels :\n\n${candidates.map((k) => `- ${keywordLine(k)}`).join('\n')}\n\nJe les ajoute ?`,
      },
      { type: 'tool', name: 'add_keywords', input: { id: theme.theme.id, keywords: candidates }, confirm: true },
      afterTool(() => 'C’est fait : ils sont sur le thème, à l’écran.', 'Je n’ajoute rien. Vous pouvez aussi en citer d’autres, entre guillemets.'),
    ]
  }

  // Proposer des thèmes
  if (/\b(propose|proposer|suggere|suggerer|prepare|genere|detecte|analyse|trouve)\b/.test(n) && /\b(themes?|publications?|sujets?)\b/.test(n)) {
    return [
      { type: 'tool', name: 'propose_themes', input: { source: 'publications' } },
      afterTool((o) => {
        const fresh = (o.nouveaux_thèmes ?? []) as Array<{ intitulé: string; période: string; publications?: number }>
        if (!fresh.length) {
          return 'Toutes vos publications sont déjà rattachées à un thème ou à une proposition : je n’ai rien de nouveau à proposer.'
        }
        const lines = fresh.map((t, i) => `${i + 1}. **${t.intitulé}** — ${t.période}${t.publications ? ` · ${t.publications} publication${t.publications > 1 ? 's' : ''}` : ''}`)
        return `D’après vos publications, je propose ${fresh.length} thème${fresh.length > 1 ? 's' : ''} :\n\n${lines.join('\n')}\n\nIls sont affichés en tête de page. Dites-moi lesquels garder, regrouper ou renommer.`
      }),
    ]
  }

  // Regrouper
  if (/\b(regroupe|regrouper|fusionne|fusionner|rassemble|reunis|combine)\b/.test(n)) {
    let pair = refs().slice(0, 2)
    if (pair.length < 2) {
      // « Regroupe les thèmes proches » : la paire la plus proche parmi les suggestions.
      const singles = suggestions.filter((s) => !s.mergedFrom)
      const preferred = ['t1', 't3'].map((id) => singles.find((s) => s.theme.id === id))
      const fallback = preferred[0] && preferred[1] ? preferred : singles.slice(0, 2)
      if (fallback.length < 2 || !fallback[0] || !fallback[1]) return ask('Quels thèmes faut-il regrouper ? Donnez leur rang (« le 1er et le 3e ») ou leurs sujets.')
      pair = fallback.map((s) => ({ theme: s!.theme, kind: 'suggestion' as const }))
    }
    const label = quoted(message).find((q) => !items(profile).some((i) => normalize(i.theme.label) === normalize(q)))
    return [
      { type: 'tool', name: 'merge_themes', input: { ids: pair.map((p) => p.theme.id), ...(label ? { label } : {}) } },
      afterTool((o) => {
        const merged = o.regroupement as { intitulé: string; période: string } | null
        const inProfile = o.statut ? ' Il entre dans votre profil en brouillon : relisez-le avant de le valider.' : ''
        return `J’ai regroupé « ${pair[0].theme.label} » et « ${pair[1].theme.label} » en **${merged?.intitulé}** (${merged?.période}).${inProfile} Voulez-vous lui donner un autre intitulé ?`
      }),
    ]
  }

  // Accepter
  if (/\b(accepte|accepter|garde|garder|retiens|conserve|valide|ok pour)\b/.test(n)) {
    if (!suggestions.length) return ask('Il n’y a pas de thème proposé en attente. Les thèmes de votre profil se valident depuis leur fiche.')
    if (/\b(tout|tous|toutes|l ensemble)\b/.test(n)) {
      return [
        { type: 'tool', name: 'accept_themes', input: { all: true } },
        afterTool((o) => `C’est fait : ${(o.ajoutés_au_profil as string[]).length} thèmes ajoutés à votre profil, visibles par l’établissement. Ouvrez-en un pour le rendre public ou compléter ses repères.`),
      ]
    }
    const chosen = refs().filter((i) => i.kind === 'suggestion')
    if (!chosen.length) return ask('Quels thèmes faut-il accepter ? Donnez leur rang, leur sujet, ou dites « accepte tout ».')
    return [
      { type: 'tool', name: 'accept_themes', input: { ids: chosen.map((c) => c.theme.id) } },
      afterTool((o) => `Ajouté${chosen.length > 1 ? 's' : ''} à votre profil : ${(o.ajoutés_au_profil as string[]).map((l) => `« ${l} »`).join(', ')}.`),
    ]
  }

  // Écarter (jamais de suppression d'un thème du profil)
  if (/\b(ecarte|ecarter|retire|enleve|supprime|supprimer|oublie|elimine|refuse)\b/.test(n)) {
    const chosen = refs()
    if (!chosen.length) return ask('Quel thème faut-il écarter ? Donnez son rang ou son sujet.')
    const fromProfile = chosen.find((c) => c.kind === 'theme')
    if (fromProfile) {
      return [
        { type: 'tool', name: 'open_theme', input: { id: fromProfile.theme.id } },
        {
          type: 'text',
          text: `« ${fromProfile.theme.label} » fait partie de votre profil : je ne supprime pas un thème moi-même. Je l’ai ouvert ; le bouton **Supprimer** est en bas de la fiche.`,
        },
      ]
    }
    return [
      { type: 'tool', name: 'dismiss_themes', input: { ids: chosen.map((c) => c.theme.id) } },
      afterTool((o) => `Écarté${chosen.length > 1 ? 's' : ''} : ${(o.écartés as string[]).map((l) => `« ${l} »`).join(', ')}.`),
    ]
  }

  // Nouveau thème
  if (/\b(ajoute|cree|creer|nouveau|nouvel)\b.*\btheme\b/.test(n)) {
    const label = quoted(message)[0] ?? message.replace(/^.*?th[èe]me\s*(?:sur|:|intitulé)?\s*/i, '').trim()
    if (!label || label.length < 3) return ask('Quel est l’intitulé du nouveau thème ? Mettez-le entre guillemets.')
    const intitule = label.charAt(0).toUpperCase() + label.slice(1)
    return [
      { type: 'tool', name: 'add_theme', input: { label: intitule } },
      afterTool(() => `J’ai créé le brouillon « ${intitule} » et ouvert sa fiche : ajoutez une description et la période, ou demandez-moi des mots-clés.`),
    ]
  }

  // Renommer
  if (/\b(renomme|renommer|rebaptise|intitule|appelle|appeler)\b|change (le |l )?(titre|nom|intitule)/.test(n)) {
    const parts = message.split(/\s+(?:en|par)\s+/i)
    const before = quoted(message).length || parts.length < 2 ? message : parts.slice(0, -1).join(' en ')
    const theme = resolveRefs(before, profile, screen)[0] ?? open
    if (!theme) return ask('Quel thème faut-il renommer ?')
    const label = quoted(message).find((q) => normalize(q) !== normalize(theme.theme.label))
      ?? message.split(/\s+(?:en|par)\s+/i).pop()?.replace(/[.!]+$/, '').trim()
    if (!label || normalize(label) === n) return ask('Quel nouvel intitulé ? Mettez-le entre guillemets.')
    return [
      { type: 'tool', name: 'update_theme', input: { id: theme.theme.id, changes: { label } } },
      afterTool(() => `C’est renommé : **${label}**.`),
    ]
  }

  // Afficher une vue
  if (/\b(apercu|expertises|portail)\b/.test(n)) {
    return [{ type: 'tool', name: 'show_view', input: { view: 'expertises' } }, afterTool(() => 'Voici vos expertises, telles que le portail les montre.')]
  }
  if (/\bgraphe\b/.test(n)) {
    return [{ type: 'tool', name: 'show_view', input: { view: 'graph' } }, afterTool(() => 'Voici le graphe de vos thèmes et de leurs liens.')]
  }

  // Diffusion
  const visibility: Visibility | null = /\b(public|publique|publie|publier|en ligne)\b/.test(n) ? 'public'
    : /\b(prive|privee|que moi|confidentiel)\b/.test(n) ? 'private'
      : /\b(etablissement|interne)\b/.test(n) ? 'institution' : null
  if (visibility) {
    const theme = target()
    if (!theme) return ask('Pour quel thème faut-il changer la diffusion ?')
    const label = VISIBILITY_CONFIG[visibility].label
    return [
      ...(visibility === 'public'
        ? [{ type: 'text' as const, text: `Rendre « ${theme.theme.label} » public l’affiche sur le portail, visible de tous. Vous confirmez ?` }]
        : []),
      { type: 'tool', name: 'update_theme', input: { id: theme.theme.id, changes: { visibility } }, confirm: visibility === 'public' },
      afterTool(() => `C’est fait : « ${theme.theme.label} » est désormais en diffusion **${lowerFirst(label)}**.`),
    ]
  }

  // Description
  if (/\b(description|reformule|reformuler|raccourcis|raccourcir|simplifie|simplifier|redige|rediger|reecris|reecrire)\b/.test(n)) {
    const theme = target()
    if (!theme) return ask('La description de quel thème ?')
    const current = theme.theme.description.trim()
    const short = /\b(raccourcis|raccourcir|plus court|plus courte|simplifie|simplifier|trop long|trop longue|resume)\b/.test(n)
    if (short && !current) return ask(`« ${theme.theme.label} » n’a pas encore de description. Voulez-vous que j’en rédige une ?`)
    const description = short ? shorten(current) : regenerateField('description', theme.theme, current)
    return [
      { type: 'tool', name: 'update_theme', input: { id: theme.theme.id, changes: { description } } },
      afterTool(() => `Nouvelle description de « ${theme.theme.label} » :\n\n> ${description}\n\nRetouchez-la dans la fiche si besoin, ou dites « annule ».`),
    ]
  }

  // Période
  const period = parsePeriod(message)
  if (period) {
    const theme = target()
    if (!theme) return ask('Pour quel thème ? Citez-le ou donnez son rang.')
    return [
      { type: 'tool', name: 'update_theme', input: { id: theme.theme.id, changes: period } },
      afterTool((o) => `C’est noté : « ${theme.theme.label} », ${String((o.modifié as Record<string, unknown>).période)}.`),
    ]
  }

  // Ouvrir
  if (/\b(ouvre|ouvrir|montre|affiche|voir|consulte)\b/.test(n)) {
    if (/\bliste\b/.test(n)) return [{ type: 'tool', name: 'show_view', input: { view: 'list' } }, afterTool(() => 'Voici la liste de vos thèmes.')]
    const theme = refs()[0]
    if (!theme) return ask('Quel thème faut-il ouvrir ?')
    return [{ type: 'tool', name: 'open_theme', input: { id: theme.theme.id } }, afterTool(() => `J’ai ouvert « ${theme.theme.label} ».`)]
  }

  // Un thème cité sans consigne
  const cited = refs()[0]
  if (cited) {
    return ask(`Que faut-il faire de « ${cited.theme.label} » ? Je peux le renommer, le dater, lui proposer des mots-clés, le regrouper avec un autre${cited.kind === 'suggestion' ? ', l’accepter ou l’écarter' : ' ou l’ouvrir'}.`)
  }
  return null
}

// ─── Branchement sur la page ─────────────────────────────────────────────────

export interface ProfileAgentDeps {
  getProfile: () => ResearchProfile
  getScreen: () => ProfileScreen
  /** Enregistre le résultat d'une action, met l'écran à jour, garde de quoi annuler. */
  apply: (result: ProfileToolResult) => void
  /** Annule la dernière modification faite par l'assistant ; null s'il n'y en a pas. */
  undo: () => string | null
}

export const PROFILE_SUGGESTIONS = [
  'Propose-moi des thèmes d’après mes publications',
  'Regroupe les thèmes proches',
  'Propose des mots-clés pour le thème sur le climat',
  'Le thème sur les retraités s’est terminé en 2015',
]

export function createProfileAgent(deps: ProfileAgentDeps): PageAgent {
  const tools: PageAgent['tools'] = Object.fromEntries(
    Object.entries(PROFILE_TOOLS).map(([name, tool]) => [
      name,
      (input: Record<string, unknown>) => {
        const result = tool(deps.getProfile(), input)
        deps.apply(result)
        return result.output
      },
    ]),
  )
  tools.undo_last_change = () => {
    const message = deps.undo()
    if (!message) throw new Error('Je n’ai rien modifié qui puisse être annulé.')
    return { message }
  }
  return {
    id: 'research-profile',
    title: 'Profil recherche',
    helperText: 'Je peux proposer, regrouper, renommer ou dater vos thèmes, et leur trouver des mots-clés : vos demandes s’appliquent directement à la page.',
    suggestions: PROFILE_SUGGESTIONS,
    help: PROFILE_HELP,
    getContext: () => profileContext(deps.getProfile(), deps.getScreen()),
    plan: (message) => planProfileRequest(message, deps.getProfile(), deps.getScreen()),
    tools,
  }
}
