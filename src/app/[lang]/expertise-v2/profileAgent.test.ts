import {
  PROFILE_TOOLS, ProfileScreen, alignKeyword, keywordCandidates, parsePeriod, planProfileRequest, profileContext,
} from './profileAgent'
import { DEMO_PROFILE, EMPTY_PROFILE, ResearchProfile } from './types'

const LIST: ProfileScreen = { view: 'list' }
const WELCOME: ProfileScreen = { view: 'welcome' }
const NEW_PROFILE: ResearchProfile = { ...EMPTY_PROFILE }

/** Étapes d'action d'un plan (sans le texte). */
const toolSteps = (profile: ResearchProfile, message: string, screen: ProfileScreen = LIST) =>
  (planProfileRequest(message, profile, screen) ?? []).flatMap((s) => (s.type === 'tool' ? [s] : []))

describe('interpréteur du Profil recherche', () => {
  it('comprend les périodes dites en français', () => {
    expect(parsePeriod('de 2012 à 2018')).toEqual({ yearFrom: 2012, yearTo: 2018 })
    expect(parsePeriod('j’y travaille depuis 2015')).toEqual({ yearFrom: 2015, yearTo: null })
    expect(parsePeriod('le thème sur les retraités s’est terminé en 2015')).toEqual({ yearTo: 2015 })
    expect(parsePeriod('il a commencé en 2019 et il est toujours en cours')).toEqual({ yearFrom: 2019, yearTo: null })
    expect(parsePeriod('regroupe les thèmes proches')).toBeNull()
  })

  it('désigne les thèmes par leur rang, leurs mots ou la fiche ouverte', () => {
    expect(toolSteps(NEW_PROFILE, 'Regroupe le 1er et le 3e', WELCOME)[0].input).toEqual({ ids: ['t1', 't3'] })
    expect(toolSteps(NEW_PROFILE, 'Fusionne la méthode participative avec les retraités', WELCOME)[0].input)
      .toEqual({ ids: ['t2', 't4'] })
    expect(toolSteps(DEMO_PROFILE, 'Le thème sur le climat a commencé en 2019')[0].input)
      .toEqual({ id: 't5', changes: { yearFrom: 2019 } })
    expect(toolSteps(DEMO_PROFILE, 'Rédige la description de ce thème', { view: 'editor', openThemeId: 't5' })[0].input)
      .toMatchObject({ id: 't5' })
  })

  it('demande l’accord avant de rendre un thème public, pas pour le reste', () => {
    const [publish] = toolSteps(DEMO_PROFILE, 'Rends le thème sur les retraités public')
    expect(publish).toMatchObject({ name: 'update_theme', confirm: true, input: { id: 't4', changes: { visibility: 'public' } } })
    const [rename] = toolSteps(DEMO_PROFILE, 'Renomme le thème sur le climat en « Habiter avec la chaleur »')
    expect(rename).toMatchObject({ name: 'update_theme', input: { id: 't5', changes: { label: 'Habiter avec la chaleur' } } })
    expect(rename.confirm).toBeFalsy()
    const [plain] = toolSteps(NEW_PROFILE, 'Renomme le 2e en Cartographies habitantes', WELCOME)
    expect(plain.input).toEqual({ id: 't2', changes: { label: 'Cartographies habitantes' } })
  })

  it('propose des mots-clés alignés à confirmer dans le chat, et aligne ceux qu’on cite', () => {
    const [suggest] = toolSteps(DEMO_PROFILE, 'Propose des mots-clés pour le thème sur le climat')
    expect(suggest).toMatchObject({ name: 'add_keywords', confirm: true, input: { id: 't5' } })
    expect((suggest.input.keywords as unknown[]).length).toBeGreaterThan(0)

    const [add] = toolSteps(DEMO_PROFILE, 'Ajoute le mot-clé « Îlot de chaleur urbain » au thème sur le climat')
    expect(add).toMatchObject({ name: 'add_keywords', input: { id: 't5', keywords: [{ label: 'Îlot de chaleur urbain', vocabulary: 'wikidata' }] } })
    expect(add.confirm).toBeFalsy()
    expect(alignKeyword('pratiques habitantes')).toEqual({ label: 'pratiques habitantes', vocabulary: 'libre' })
  })

  it('ne supprime jamais un thème du profil : il l’ouvre', () => {
    const steps = toolSteps(DEMO_PROFILE, 'Supprime le thème sur les retraités')
    expect(steps.map((s) => s.name)).toEqual(['open_theme'])
    expect(toolSteps(NEW_PROFILE, 'Écarte le thème sur les retraités', WELCOME).map((s) => s.name)).toEqual(['dismiss_themes'])
  })

  it('laisse les questions générales au reste de l’assistant', () => {
    expect(planProfileRequest('Qui travaille sur les batteries du futur ?', DEMO_PROFILE, LIST)).toBeNull()
  })

  it('résume l’écran dans le contexte joint aux messages', () => {
    const context = profileContext(NEW_PROFILE, WELCOME)
    expect(context.écran).toMatch(/Accueil/)
    expect(context.thèmes_proposés).toHaveLength(5)
    expect(context.thèmes_du_profil).toEqual([])
  })
})

describe('actions du Profil recherche', () => {
  it('propose de nouveaux thèmes d’après les publications non couvertes', () => {
    const result = PROFILE_TOOLS.propose_themes(DEMO_PROFILE, {})
    const fresh = result.output.nouveaux_thèmes as Array<{ id: string; intitulé: string }>
    expect(fresh.length).toBeGreaterThan(0)
    expect(fresh.every((t) => t.id.startsWith('s-'))).toBe(true)
    expect(result.profile.suggestions).toHaveLength(fresh.length)
    // Une seconde demande ne repropose pas les mêmes
    expect(PROFILE_TOOLS.propose_themes(result.profile, {}).output.nouveaux_thèmes).toEqual([])
  })

  it('regroupe deux thèmes du profil en brouillon et reporte leurs liens', () => {
    const { profile, changed } = PROFILE_TOOLS.merge_themes(DEMO_PROFILE, { ids: ['t1', 't3'] })
    const merged = profile.themes.find((t) => t.id === changed[0])
    expect(merged).toMatchObject({ id: 't1+t3', label: 'Habitat inclusif, vieillissement et territoires', status: 'draft' })
    expect(profile.themes.map((t) => t.id)).not.toContain('t1')
    expect(profile.relations.some((r) => r.source === r.target)).toBe(false)
    expect(profile.relations.some((r) => r.source === 't1+t3' || r.target === 't1+t3')).toBe(true)
  })

  it('refuse une période incohérente et une diffusion sur une suggestion', () => {
    expect(() => PROFILE_TOOLS.update_theme(DEMO_PROFILE, { id: 't4', changes: { yearTo: 2001 } })).toThrow(/précède le début/)
    expect(() => PROFILE_TOOLS.update_theme(NEW_PROFILE, { id: 't4', changes: { visibility: 'public' } })).toThrow(/Acceptez d’abord/)
  })

  it('ajoute des mots-clés sans doublon', () => {
    const theme = DEMO_PROFILE.themes.find((t) => t.id === 't5')!
    const candidates = keywordCandidates(theme)
    const { profile } = PROFILE_TOOLS.add_keywords(DEMO_PROFILE, { id: 't5', keywords: candidates })
    expect(profile.themes.find((t) => t.id === 't5')!.keywords).toHaveLength(theme.keywords.length + candidates.length)
    expect(() => PROFILE_TOOLS.add_keywords(profile, { id: 't5', keywords: candidates })).toThrow(/déjà/)
  })
})
