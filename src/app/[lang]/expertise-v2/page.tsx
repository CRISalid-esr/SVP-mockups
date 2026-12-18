'use client'

import dynamic from 'next/dynamic'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Alert, Box, Button, IconButton, ListItemIcon, Menu, MenuItem, Snackbar, ToggleButton, ToggleButtonGroup, Typography,
} from '@mui/material'
import {
  AccountTree, Add, AutoAwesome, MoreHoriz, PersonSearch, RestartAlt, TableRows, WavingHand,
} from '@mui/icons-material'
import { useTheme } from '@mui/material/styles'
import { TabFilter } from '@/components/TabFilter'
import * as Lingui from '@lingui/core'
import DocumentHeader from '@/app/[lang]/documents/components/DocumentHeader'
import useStore from '@/stores/global_store'
import { ExtendedLanguageCode } from '@/types/ExtendLanguageCode'
import { dashboardMockService } from '@/mocks/dashboardMockService'
import { usePerspectiveNavigation } from '@/app/[lang]/components/Perspective/usePerspectiveNavigation'
import { usePerspectiveUi } from '@/app/[lang]/components/Perspective/perspectiveUiStore'
import { demoIndex, structureLevelOf, usePerspectiveScope } from '@/app/[lang]/components/Perspective/usePerspectiveScope'
import ThemesList from './components/ThemesList'
import ThemeEditor from './components/ThemeEditor'
import PublicPreview from './components/PublicPreview'
import SuggestedProfile from './components/SuggestedProfile'
import ThemeProposalsWorkshop, { WorkshopResult } from './components/ThemeProposalsWorkshop'
import LabView from './components/Lab/LabView'
import MemberProfileView from './components/MemberProfile/MemberProfileView'
import { LAB_INFO, LabMember, memberForPerson } from './components/Lab/labMock'
import { usePageAgent } from '@/app/[lang]/components/ChatWidget/pageAgent'
import { loadProfile, resetProfile, saveProfile } from './storage'
import { ProfileScreen, ProfileToolResult, createProfileAgent, profileGreeting } from './profileAgent'
import {
  EMPTY_PROFILE, ResearchProfile, ResearchTheme, ThemeRelation, acceptSuggestions, blankTheme,
  mergeClosestSuggestions, pendingSuggestions,
} from './types'

const JourneyGraph = dynamic(() => import('./components/JourneyGraph'), {
  ssr: false,
  loading: () => (
    <Box sx={{ p: 4, textAlign: 'center' }}>
      <Typography color="text.secondary">Chargement du graphe de parcours…</Typography>
    </Box>
  ),
})

type TabKey = 'themes' | 'expertises'
/** Les thèmes se lisent en liste ou en graphe : deux présentations des mêmes données. */
type ThemesView = 'list' | 'graph'

interface EditingState {
  theme: ResearchTheme
  isNew: boolean
  /** Ouvert depuis une suggestion de l'accueil : formulaire pré-rempli à vérifier. */
  suggested?: boolean
}

export default function ExpertiseV2Page() {
  const muiTheme = useTheme()
  const { currentPerspective, connectedUser } = useStore((state) => state.user)
  const lang = Lingui.i18n.locale as ExtendedLanguageCode
  const displayName = currentPerspective?.getDisplayName(lang) || 'Jean Dupont'
  const ownName = connectedUser?.person?.getDisplayName(lang) || displayName
  const labName = dashboardMockService.getLab().name
  const scope = usePerspectiveScope()
  const { goHome } = usePerspectiveNavigation()
  const openPicker = usePerspectiveUi((state) => state.openPicker)
  const slug = currentPerspective?.slug ?? ''

  // Toujours le profil de la personne connectée : c'est le seul modifiable.
  const [profile, setProfile] = useState<ResearchProfile>(EMPTY_PROFILE)
  const [mounted, setMounted] = useState(false)
  const [tab, setTab] = useState<TabKey>('themes')
  const [view, setView] = useState<ThemesView>('list')
  const [editing, setEditing] = useState<EditingState | null>(null)
  const [workshopOpen, setWorkshopOpen] = useState(false)
  const [snackbar, setSnackbar] = useState('')
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null)
  /** Membre ouvert depuis la vue laboratoire, en lecture seule. */
  const [labMember, setLabMember] = useState<LabMember | null>(null)
  /** Thèmes que l'assistant vient de modifier, mis en évidence un instant. */
  const [flashIds, setFlashIds] = useState<string[]>([])
  /** La notification en cours propose d'annuler la modification de l'assistant. */
  const [undoable, setUndoable] = useState(false)
  /** Change quand l'assistant modifie la fiche ouverte : l'éditeur repart de la nouvelle version. */
  const [editorKey, setEditorKey] = useState(0)
  const registerAgent = usePageAgent((state) => state.register)
  const announce = usePageAgent((state) => state.announce)
  const setAssistantOpen = usePageAgent((state) => state.setOpen)

  // Copie en attente : l'éditeur ne s'ouvre qu'une fois revenu dans son propre espace.
  const pendingEdit = useRef<ResearchTheme | null>(null)

  // Changer d'espace referme ce qui était ouvert dans le précédent.
  useEffect(() => {
    setLabMember(null)
    if (scope !== 'own') {
      setEditing(null)
      setWorkshopOpen(false)
    } else if (pendingEdit.current) {
      setEditing({ theme: pendingEdit.current, isNew: false })
      pendingEdit.current = null
    }
  }, [slug, scope])

  // Personne consultée depuis le sélecteur d'espace.
  const consultedPerson = useMemo(() => {
    if (scope !== 'person' || !currentPerspective) return null
    const affiliation = currentPerspective.membershipAcronyms[0] ?? ''
    return memberForPerson(displayName, slug, affiliation)
  }, [scope, currentPerspective, displayName, slug])

  const isMyStructure = scope === 'structure' && Boolean(
    connectedUser?.person?.memberships?.some((m) => m.researchStructure.uid === currentPerspective?.uid),
  )

  useEffect(() => {
    setProfile(loadProfile())
    setMounted(true)
  }, [])

  const commit = useCallback((next: ResearchProfile) => setProfile(saveProfile(next)), [])

  // L'assistant lit et modifie le profil entre deux rendus : il passe par ces références.
  const profileRef = useRef(profile)
  profileRef.current = profile
  const editingRef = useRef(editing)
  editingRef.current = editing
  /** Versions du profil avant chaque modification de l'assistant, pour « Annuler ». */
  const undoStack = useRef<ResearchProfile[]>([])
  const greeted = useRef(false)
  const flashTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(flashTimer.current), [])

  // Thèmes préparés par l'IA, encore à accepter. Les figer avec le profil évite
  // qu'ils disparaissent dès qu'un premier thème est ajouté autrement.
  const firstName = ownName.trim().split(/\s+/)[0]
  const suggestions = pendingSuggestions(profile)
  const current: ResearchProfile = { ...profile, suggestions }

  const upsertTheme = (theme: ResearchTheme, message: string) => {
    if (suggestions.some((s) => s.theme.id === theme.id)) {
      // Suggestion retouchée dans l'éditeur : elle entre au profil avec ses liens.
      commit(acceptSuggestions(current, [theme.id], theme))
    } else {
      const exists = profile.themes.some((t) => t.id === theme.id)
      commit({
        ...current,
        themes: exists ? profile.themes.map((t) => (t.id === theme.id ? theme : t)) : [...profile.themes, theme],
      })
    }
    setEditing(null)
    setSnackbar(message)
  }

  const acceptAll = () => {
    commit(acceptSuggestions(current, suggestions.map((s) => s.theme.id)))
    setSnackbar(`${suggestions.length} thème${suggestions.length > 1 ? 's' : ''} ajouté${suggestions.length > 1 ? 's' : ''} à votre profil`)
  }

  const refineSuggestions = (): string[] | null => {
    const merged = mergeClosestSuggestions(suggestions)
    if (!merged) return null
    commit({ ...current, suggestions: merged })
    return merged.find((s) => !suggestions.includes(s))?.mergedFrom ?? null
  }

  /** Démo : repartir d'un profil vide pour revoir l'accueil et ses suggestions. */
  const simulateNewProfile = () => {
    const empty = { ...EMPTY_PROFILE }
    commit(empty)
    setEditing(null)
    setWorkshopOpen(false)
    setTab('themes')
    setView('list')
    // Les thèmes proposés sont aussi présentés par l'assistant, qui s'ouvre à côté de la page.
    undoStack.current = []
    greeted.current = true
    announce(profileGreeting(firstName, empty))
  }

  const openAssistant = () => {
    if (greeted.current) { setAssistantOpen(true); return }
    greeted.current = true
    announce(profileGreeting(firstName, current))
  }

  // ─── Actions demandées par l'assistant ─────────────────────────────────────

  /** Thème du profil ou suggestion, tel qu'il est maintenant. */
  const findAny = (p: ResearchProfile, id: string): { theme: ResearchTheme; suggested: boolean } | null => {
    const theme = p.themes.find((t) => t.id === id)
    if (theme) return { theme, suggested: false }
    const suggestion = pendingSuggestions(p).find((s) => s.theme.id === id)
    return suggestion ? { theme: suggestion.theme, suggested: true } : null
  }

  const showList = (target: 'list' | 'graph' | 'expertises' = 'list') => {
    setEditing(null)
    setWorkshopOpen(false)
    setLabMember(null)
    setTab(target === 'expertises' ? 'expertises' : 'themes')
    if (target !== 'expertises') setView(target)
  }

  /** La fiche ouverte suit les modifications de l'assistant ; elle se ferme si le thème a disparu. */
  const syncEditor = (p: ResearchProfile) => {
    const open = editingRef.current
    if (!open) return
    const found = findAny(p, open.theme.id)
    if (!found) { setEditing(null); return }
    setEditing({ theme: found.theme, isNew: open.isNew, suggested: open.suggested })
    setEditorKey((k) => k + 1)
  }

  const applyAgentResult = (result: ProfileToolResult) => {
    const before = profileRef.current
    const changedProfile = result.profile !== before
    if (changedProfile) {
      undoStack.current = [...undoStack.current.slice(-9), before]
      const saved = saveProfile(result.profile)
      profileRef.current = saved
      setProfile(saved)
      setSnackbar('L’assistant a modifié votre profil')
      setUndoable(true)
    }
    clearTimeout(flashTimer.current)
    setFlashIds(result.changed)
    flashTimer.current = setTimeout(() => setFlashIds([]), 2600)

    const focus = result.focus
    const open = editingRef.current
    if (focus && 'edit' in focus) {
      const found = findAny(profileRef.current, focus.edit)
      if (found) {
        setWorkshopOpen(false)
        setTab('themes')
        setEditing({ theme: found.theme, isNew: found.suggested, suggested: found.suggested })
        setEditorKey((k) => k + 1)
      }
    } else if (focus) {
      showList(focus.view)
    } else if (open && result.changed.includes(open.theme.id)) {
      syncEditor(profileRef.current)
    } else if (result.changed.length && (open || workshopOpen || tab !== 'themes')) {
      // Le changement doit se voir : retour à la liste.
      showList()
    }
  }

  const undoAgentChange = (): string | null => {
    const previous = undoStack.current.pop()
    if (!previous) return null
    const saved = saveProfile(previous)
    profileRef.current = saved
    setProfile(saved)
    syncEditor(saved)
    setFlashIds([])
    setSnackbar('Modification de l’assistant annulée')
    setUndoable(false)
    return 'C’est annulé : votre profil est revenu à l’état précédent.'
  }

  const screen: ProfileScreen = {
    view: workshopOpen ? 'workshop' : editing ? 'editor' : tab === 'expertises' ? 'expertises'
      : profile.themes.length === 0 && suggestions.length > 0 ? 'welcome' : view === 'graph' ? 'graph' : 'list',
    openThemeId: editing?.theme.id,
  }
  const agentHandlers = useRef({ apply: applyAgentResult, undo: undoAgentChange, screen })
  agentHandlers.current = { apply: applyAgentResult, undo: undoAgentChange, screen }

  // Sur son propre profil, la page se branche sur l'assistant de recherche.
  useEffect(() => {
    if (!mounted || scope !== 'own') return undefined
    return registerAgent(createProfileAgent({
      getProfile: () => profileRef.current,
      getScreen: () => agentHandlers.current.screen,
      apply: (result) => agentHandlers.current.apply(result),
      undo: () => agentHandlers.current.undo(),
    }))
  }, [mounted, scope, registerAgent])

  const deleteTheme = (id: string) => {
    const { [id]: _removed, ...positions } = profile.positions ?? {}
    const themes = profile.themes.filter((t) => t.id !== id)
    commit({
      ...profile,
      themes,
      relations: profile.relations.filter((r) => r.source !== id && r.target !== id),
      positions,
      // Un profil redevenu vide retrouve l'accueil et ses suggestions.
      suggestions: themes.length ? suggestions : undefined,
    })
    setEditing(null)
    setSnackbar('Thème supprimé')
  }

  /** Résultat de l'atelier : nouveaux thèmes en brouillon + publications rattachées à des thèmes existants. */
  const applyWorkshop = ({ newThemes, attachments }: WorkshopResult) => {
    const themes = profile.themes.map((t) => {
      const a = attachments.find((x) => x.themeId === t.id)
      if (!a) return t
      const yearFrom = t.yearFrom == null ? a.yearFrom : a.yearFrom == null ? t.yearFrom : Math.min(t.yearFrom, a.yearFrom)
      const yearTo = t.yearTo == null || a.yearTo == null ? null : Math.max(t.yearTo, a.yearTo)
      return {
        ...t,
        yearFrom,
        yearTo,
        publicationIds: [...new Set([...(t.publicationIds ?? []), ...a.publicationIds])],
        studiedPeriods: [...t.studiedPeriods, ...a.studiedPeriods.filter((s) => !t.studiedPeriods.some((e) => e.label === s.label))],
      }
    })
    commit({ ...current, themes: [...themes, ...newThemes] })
    setWorkshopOpen(false)
    const parts = [
      newThemes.length ? `${newThemes.length} thème${newThemes.length > 1 ? 's' : ''} ajouté${newThemes.length > 1 ? 's' : ''} en brouillon` : null,
      attachments.length ? `${attachments.length} thème${attachments.length > 1 ? 's' : ''} existant${attachments.length > 1 ? 's' : ''} enrichi${attachments.length > 1 ? 's' : ''}` : null,
    ].filter(Boolean)
    setSnackbar(`${parts.join(' · ')} — relisez les brouillons puis validez-les`)
  }

  const openMember = (member: LabMember) => {
    if (member.id === 'me') { setLabMember(null); setTab('themes'); goHome(); return }
    setLabMember(member)
  }

  /** Copie d'un thème d'un·e collègue : enregistrée en brouillon dans son profil, puis ouverte dans l'éditeur. */
  const applyCopy = (copy: ResearchTheme) => {
    commit({ ...current, themes: [...profile.themes, copy] })
    setLabMember(null)
    setTab('themes')
    if (scope !== 'own') goHome()
    pendingEdit.current = copy
    setSnackbar(`« ${copy.label} » copié dans votre profil en brouillon — adaptez-le puis validez-le`)
  }

  const openEditor = (id: string) => {
    const theme = profile.themes.find((t) => t.id === id)
    if (theme) setEditing({ theme, isNew: false })
  }

  const handleReset = () => {
    resetProfile()
    setProfile(loadProfile())
    setEditing(null)
    setWorkshopOpen(false)
    setTab('themes')
    setView('list')
    setSnackbar('Profil de démonstration réinitialisé')
  }

  const themeCount = profile.themes.length
  const publicCount = profile.themes.filter((t) => t.visibility === 'public' && t.status === 'validated').length

  const viewToggle = (
    <ToggleButtonGroup
      size="small"
      exclusive
      value={view}
      onChange={(_e, value: ThemesView | null) => value && setView(value)}
      aria-label="Présentation des thèmes"
      sx={{ ml: 1 }}
    >
      <ToggleButton value="list" aria-label="Liste">
        <TableRows fontSize="small" sx={{ mr: 0.5 }} />
        Liste
      </ToggleButton>
      <ToggleButton value="graph" aria-label="Graphe">
        <AccountTree fontSize="small" sx={{ mr: 0.5 }} />
        Graphe
      </ToggleButton>
    </ToggleButtonGroup>
  )

  return (
    <Box sx={{ display: 'flex', flexDirection: 'column', height: '100%' }}>
      {/* Le thème ouvert et l'atelier ont leur propre en-tête. */}
      {!editing && !workshopOpen && (
        <DocumentHeader perspectiveName={labMember ? labMember.name : displayName} pageName="Profil recherche">
          {scope === 'own' ? (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
              {tab === 'themes' && mounted && (themeCount > 0 || suggestions.length > 0) && (
                <>
                  <Button variant="outlined" startIcon={<AutoAwesome />} onClick={() => setWorkshopOpen(true)}>
                    Proposer des thèmes d’après mes publications
                  </Button>
                  <Button variant="contained" startIcon={<Add />} onClick={() => setEditing({ theme: blankTheme(), isNew: true })}>
                    Ajouter un thème
                  </Button>
                </>
              )}
              <IconButton aria-label="Plus d’actions" onClick={(e) => setMenuAnchor(e.currentTarget)} sx={{ color: 'text.primary' }}>
                <MoreHoriz />
              </IconButton>
              <Menu
                anchorEl={menuAnchor}
                open={Boolean(menuAnchor)}
                onClose={() => setMenuAnchor(null)}
                anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
                transformOrigin={{ vertical: 'top', horizontal: 'right' }}
              >
                {/* Même moteur de recherche que le sélecteur d'espace. */}
                <MenuItem onClick={() => { if (menuAnchor) openPicker(menuAnchor); setMenuAnchor(null) }}>
                  <ListItemIcon><PersonSearch fontSize="small" /></ListItemIcon>
                  Consulter le profil d’un·e collègue
                </MenuItem>
                <MenuItem onClick={() => { setMenuAnchor(null); simulateNewProfile() }}>
                  <ListItemIcon><WavingHand fontSize="small" /></ListItemIcon>
                  Simuler un nouveau profil
                </MenuItem>
                <MenuItem onClick={() => { setMenuAnchor(null); handleReset() }}>
                  <ListItemIcon><RestartAlt fontSize="small" /></ListItemIcon>
                  Réinitialiser la démo
                </MenuItem>
              </Menu>
            </Box>
          ) : (
            <Button variant="outlined" startIcon={<PersonSearch />} onClick={(e) => openPicker(e.currentTarget)} sx={{ whiteSpace: 'nowrap' }}>
              Consulter le profil d’un·e collègue
            </Button>
          )}
        </DocumentHeader>
      )}

      {consultedPerson && mounted && (
        <Box sx={{ flex: 1, overflow: 'auto' }}>
          <MemberProfileView member={consultedPerson} ownProfile={profile} labLine={consultedPerson.team} onCopy={applyCopy} />
        </Box>
      )}

      {labMember && mounted && (
        <Box sx={{ flex: 1, overflow: 'auto' }}>
          <MemberProfileView
            member={labMember}
            ownProfile={profile}
            backLabel="Retour au laboratoire"
            onBack={() => setLabMember(null)}
            onCopy={applyCopy}
          />
        </Box>
      )}

      {!labMember && scope === 'structure' && mounted && (
        <Box sx={{ flex: 1, overflow: 'auto' }}>
          <LabView
            key={slug}
            initialTeam={structureLevelOf(currentPerspective?.uid) === 'team' ? LAB_INFO.teams[demoIndex(slug, LAB_INFO.teams.length)] : 'all'}
            researcherName={ownName}
            ownProfile={profile}
            includeOwn={isMyStructure}
            onOpenMember={openMember}
          />
        </Box>
      )}

      {scope === 'own' && !editing && !workshopOpen && (
        <TabFilter
          tourId='profile-tabs'
          selectedValue={tab}
          onTabChange={(value) => setTab(value as TabKey)}
          tabsData={[
            { label: 'Thèmes de recherche', value: 'themes', numberOfItems: mounted ? themeCount : undefined, color: muiTheme.palette.primary.main },
            { label: 'Expertises', value: 'expertises', numberOfItems: mounted ? publicCount : undefined, color: muiTheme.palette.primary.main },
          ]}
        />
      )}

      {scope === 'own' && <Box sx={{ flex: 1, overflow: editing || workshopOpen ? 'visible' : 'auto' }}>
        {!mounted ? null : workshopOpen ? (
          <ThemeProposalsWorkshop profile={profile} onBack={() => setWorkshopOpen(false)} onApply={applyWorkshop} />
        ) : editing ? (
          <ThemeEditor
            key={`${editing.theme.id}-${editorKey}`}
            theme={editing.theme}
            isNew={editing.isNew}
            suggested={editing.suggested}
            allThemes={profile.themes}
            relations={profile.relations}
            onBack={() => setEditing(null)}
            onSaveDraft={(t) => upsertTheme(t, `Brouillon « ${t.label} » enregistré`)}
            onValidate={(t) => upsertTheme(t, `Thème « ${t.label} » validé`)}
            onDelete={deleteTheme}
            onOpenGraph={() => { setEditing(null); setTab('themes'); setView('graph') }}
          />
        ) : tab === 'themes' ? (
          <>
            {suggestions.length > 0 && (
              <SuggestedProfile
                firstName={firstName}
                suggestions={suggestions}
                onAccept={(id) => commit(acceptSuggestions(current, [id]))}
                onAcceptAll={acceptAll}
                onEdit={(id) => {
                  const suggestion = suggestions.find((s) => s.theme.id === id)
                  if (suggestion) setEditing({ theme: suggestion.theme, isNew: true, suggested: true })
                }}
                onDismiss={(id) => commit({ ...current, suggestions: suggestions.filter((s) => s.theme.id !== id) })}
                onStartFromScratch={() => commit({ ...current, suggestions: [] })}
                onRefine={refineSuggestions}
                onOpenAssistant={openAssistant}
                highlightIds={flashIds}
              />
            )}
            {/* Tant qu'il reste des suggestions, un profil vide n'affiche qu'elles. */}
            {themeCount === 0 && suggestions.length > 0 ? null : view === 'list' || themeCount === 0 ? (
              <ThemesList
                profile={profile}
                onEdit={openEditor}
                onAdd={() => setEditing({ theme: blankTheme(), isNew: true })}
                onPropose={() => setWorkshopOpen(true)}
                endActions={viewToggle}
                highlightIds={flashIds}
              />
            ) : (
              <>
                <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 2, mb: 2 }}>
                  <Typography variant="body1" color="text.secondary" sx={{ flex: 1, minWidth: 240 }}>
                    Les mêmes thèmes, présentés avec les liens qui les unissent.
                  </Typography>
                  {viewToggle}
                </Box>
                <JourneyGraph
                  profile={profile}
                  onChangeRelations={(relations: ThemeRelation[]) => commit({ ...profile, relations })}
                  onChangePositions={(positions) => commit({ ...profile, positions })}
                  onEditTheme={openEditor}
                />
              </>
            )}
          </>
        ) : (
          <PublicPreview
            profile={profile}
            researcherName={displayName}
            affiliation={labName}
          />
        )}
      </Box>}

      <Snackbar open={Boolean(snackbar)} autoHideDuration={undoable ? 6000 : 3500}
        onClose={() => { setSnackbar(''); setUndoable(false) }}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}>
        <Alert
          severity="success"
          onClose={() => { setSnackbar(''); setUndoable(false) }}
          action={undoable ? (
            <Button color="inherit" size="small" onClick={() => undoAgentChange()}>Annuler</Button>
          ) : undefined}
          sx={{ width: '100%' }}
        >
          {snackbar}
        </Alert>
      </Snackbar>
    </Box>
  )
}
