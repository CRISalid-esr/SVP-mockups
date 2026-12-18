'use client'

import { useEffect, useRef, useState } from 'react'
import { Avatar, Box, Button, Card, Chip, CircularProgress, TextField, Typography } from '@mui/material'
import { AutoAwesome, ForumOutlined } from '@mui/icons-material'
import { ThemeSuggestion, formatPeriod } from '../types'

interface Props {
  firstName: string
  suggestions: ThemeSuggestion[]
  onAccept: (id: string) => void
  onAcceptAll: () => void
  /** Ouvre la suggestion dans l'éditeur ; elle n'entre au profil qu'une fois enregistrée. */
  onEdit: (id: string) => void
  onDismiss: (id: string) => void
  onStartFromScratch: () => void
  /** Applique une consigne ; renvoie les intitulés regroupés, ou null si rien n'a changé. */
  onRefine: (instruction: string) => string[] | null
  /** Ouvre l'assistant de recherche, qui agit sur ces propositions. */
  onOpenAssistant?: () => void
  /** Propositions que l'assistant vient de modifier. */
  highlightIds?: string[]
}

const REFINE_DELAY = 1200

type Outcome = { instruction: string; merged: string[] | null }

/** Accueil d'un profil vide : des thèmes préparés par l'IA, à accepter, retoucher ou écarter. */
export default function SuggestedProfile({
  firstName, suggestions, onAccept, onAcceptAll, onEdit, onDismiss, onStartFromScratch, onRefine, onOpenAssistant,
  highlightIds = [],
}: Props) {
  const [instruction, setInstruction] = useState('')
  const [refining, setRefining] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)

  useEffect(() => () => clearTimeout(timer.current), [])

  const refine = () => {
    const text = instruction.trim()
    if (!text) return
    setRefining(true)
    timer.current = setTimeout(() => {
      setOutcome({ instruction: text, merged: onRefine(text) })
      setInstruction('')
      setRefining(false)
    }, REFINE_DELAY)
  }

  const count = suggestions.length
  const title = outcome ? 'Consigne appliquée' : `Bonjour ${firstName}, nous avons préparé votre profil.`
  const body = !outcome
    ? 'Nous avons analysé vos publications pour vous proposer des thèmes de recherche, avec leur période, '
      + 'leurs mots-clés et les liens entre eux. Ces suggestions sont générées par IA : il vous reste à les '
      + 'accepter, les modifier ou les écarter.'
    : outcome.merged
      ? `Deux thèmes ont été regroupés selon votre consigne « ${outcome.instruction} ». Vérifiez les propositions avant de les accepter.`
      : `Votre consigne « ${outcome.instruction} » n’a rien changé : il ne reste pas deux thèmes à regrouper.`

  return (
    <Box
      component="section"
      aria-label="Thèmes proposés"
      sx={{ p: { xs: 2, sm: 3 }, mb: 3, borderRadius: 4, border: '1px solid', borderColor: 'primary.main', bgcolor: 'navActive' }}
    >
      <Box sx={{ display: 'flex', gap: 2, alignItems: 'flex-start' }}>
        <Avatar sx={{ bgcolor: 'primary.main', width: 40, height: 40 }} aria-hidden>
          <AutoAwesome fontSize="small" />
        </Avatar>
        <Box sx={{ minWidth: 0 }} aria-live="polite">
          <Typography variant="h5" component="h2">{title}</Typography>
          <Typography variant="body1" color="text.secondary" sx={{ mt: 0.5, maxWidth: 760 }}>{body}</Typography>
        </Box>
      </Box>

      <Card sx={{ mt: 2.5, px: { xs: 2, sm: 3 }, py: 1 }}>
        <Box sx={{ display: 'flex', alignItems: 'center', gap: 1, py: 1.5 }}>
          <Typography variant="h6" component="h3" sx={{ flex: 1 }}>
            {`Thèmes proposés (${count})`}
          </Typography>
        </Box>
        {suggestions.map(({ theme, mergedFrom }) => {
          const publications = theme.publicationIds?.length ?? 0
          const facts = [
            formatPeriod(theme),
            publications ? `${publications} publication${publications > 1 ? 's' : ''} liée${publications > 1 ? 's' : ''}` : null,
            theme.keywords.length ? `${theme.keywords.length} mot${theme.keywords.length > 1 ? 's' : ''}-clé${theme.keywords.length > 1 ? 's' : ''}` : null,
          ].filter(Boolean).join(' · ')
          return (
            <Box
              key={theme.id}
              data-highlighted={highlightIds.includes(theme.id) || undefined}
              sx={{
                py: 2, px: 1, mx: -1, borderTop: '1px solid', borderColor: 'divider', borderRadius: 1,
                transition: 'background-color 0.6s ease',
                bgcolor: highlightIds.includes(theme.id) ? 'action.selected' : 'transparent',
              }}
            >
              <Box sx={{ display: 'flex', alignItems: 'flex-start', gap: 1 }}>
                <Typography variant="body1" fontWeight={600} sx={{ flex: 1, minWidth: 0 }}>{theme.label}</Typography>
                <Chip size="small" color={mergedFrom ? 'primary' : 'warning'} variant="outlined" label={mergedFrom ? 'Regroupé' : 'Suggéré'} />
              </Box>
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.25 }}>
                {mergedFrom ? `Regroupe « ${mergedFrom.join(' » et « ')} » · ${facts}` : facts}
              </Typography>
              <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mt: 1.5 }}>
                <Button size="small" variant="contained" aria-label={`Accepter le thème ${theme.label}`} onClick={() => onAccept(theme.id)}>
                  Accepter
                </Button>
                <Button size="small" variant="outlined" aria-label={`Modifier le thème proposé ${theme.label}`} onClick={() => onEdit(theme.id)}>
                  Modifier
                </Button>
                <Button size="small" aria-label={`Écarter le thème ${theme.label}`} onClick={() => onDismiss(theme.id)} sx={{ color: 'text.secondary' }}>
                  Écarter
                </Button>
              </Box>
            </Box>
          )
        })}
      </Card>

      <Typography component="label" htmlFor="suggestions-instruction" variant="body1" fontWeight={600} sx={{ display: 'block', mt: 2.5, mb: 1 }}>
        {outcome ? 'Vous souhaitez affiner davantage les thèmes proposés ?' : 'Vous souhaitez affiner les thèmes proposés ?'}
      </Typography>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <TextField
          id="suggestions-instruction"
          size="small"
          placeholder="Ex. : Regrouper les thèmes proches"
          value={instruction}
          disabled={refining}
          onChange={(e) => setInstruction(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') refine() }}
          sx={{ flex: 1, minWidth: 240, '& .MuiInputBase-root': { bgcolor: 'background.paper' } }}
        />
        <Button
          variant="outlined"
          disabled={refining || !instruction.trim()}
          startIcon={refining ? <CircularProgress size={16} color="inherit" /> : undefined}
          onClick={refine}
          sx={{ bgcolor: 'background.paper' }}
        >
          Appliquer la consigne
        </Button>
      </Box>
      <Typography variant="body2" color="text.secondary" sx={{ mt: 0.75 }}>
        Maquette : quelle que soit la consigne, les deux thèmes les plus proches sont regroupés.
      </Typography>
      {onOpenAssistant && (
        <Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 1, mt: 1.5 }}>
          <Button variant="text" startIcon={<ForumOutlined />} onClick={onOpenAssistant}>
            Affiner avec l’assistant
          </Button>
          <Typography variant="body2" color="text.secondary">
            Regrouper, renommer, dater, trouver des mots-clés : vos demandes s’appliquent à la page.
          </Typography>
        </Box>
      )}

      <Box sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 1, mt: 2.5 }}>
        <Button variant="contained" onClick={onAcceptAll}>Tout accepter</Button>
        <Button variant="outlined" onClick={onStartFromScratch} sx={{ bgcolor: 'background.paper' }}>Partir de zéro</Button>
      </Box>
    </Box>
  )
}
